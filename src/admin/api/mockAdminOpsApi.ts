import {sha256Hex} from '../auth/crypto';
import {assertPermission} from '../auth/permissions';
import type {
  AdminDatabase,
  MediaAuditSummary,
  MediaFilesUploadSummary,
  MediaUploadFilePayload,
  SystemBackupEnvelope,
  SystemResetSummary,
  SystemRestoreSummary,
} from '../types';
import type {AdminApi} from './AdminApi';
import {saveLocalVideoBlob, validateVideoFileSignature} from './localVideoStore';
import {
  cloneResult,
  loadDb,
  makeId,
  nowIso,
  persistDb,
  pushActivity,
  pushSimulatedNotification,
  resetDb,
  simulateDelay,
  toPublicUser,
} from './mockDb';
import {createSeedDatabase} from './seedData';

function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeAdState(
  ad: {active: boolean; startDate: string; endDate: string},
  now = new Date(),
): 'Scheduled' | 'Live' | 'Expired' | 'Paused' {
  if (!ad.active || !ad.startDate || !ad.endDate) return 'Paused';
  const today = formatLocalIsoDate(now);
  if (today < ad.startDate) return 'Scheduled';
  if (today > ad.endDate) return 'Expired';
  return 'Live';
}

export function createMockAdminOpsApi(): Omit<
  AdminApi,
  'projects' | 'suppliers' | 'partners' | 'materialCategories' | 'materials' | 'prices'
> {
  return {
    auth: {
      async login({email, password}) {
        await simulateDelay(220, 380);
        const db = loadDb();
        const normalized = email.trim().toLowerCase();
        const user = db.users.find((u) => !u.deletedAt && u.email.toLowerCase() === normalized);
        if (!user) throw new Error('Invalid email or password.');
        if (!user.active) throw new Error('This account has been deactivated by the owner.');
        const hash = await sha256Hex(password);
        if (hash !== user.passwordHash) throw new Error('Invalid email or password.');
        user.lastLoginAt = nowIso();
        user.updatedAt = user.lastLoginAt;
        const pub = toPublicUser(user);
        pushActivity(db, pub, 'login', 'auth', user.id, 'Signed into admin portal');
        persistDb(db);
        return cloneResult(pub);
      },
      async loginDemoAccount(actorId) {
        await simulateDelay(200, 300);
        const db = loadDb();
        const user = db.users.find((u) => !u.deletedAt && u.id === actorId);
        if (!user || !user.active) throw new Error('Demo account unavailable.');
        user.lastLoginAt = nowIso();
        user.updatedAt = user.lastLoginAt;
        const pub = toPublicUser(user);
        pushActivity(db, pub, 'login', 'auth', user.id, 'Signed in via demo account selector');
        persistDb(db);
        return cloneResult(pub);
      },
      async logout(actor) {
        await simulateDelay(100, 180);
        const db = loadDb();
        pushActivity(db, actor, 'logout', 'auth', actor.id, 'Signed out of admin portal');
        persistDb(db);
      },
    },

    dashboard: {
      async getSummary(actor, staleDaysThreshold = 14) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        const db = loadDb();
        const nowMs = Date.now();

        const activeInquiries = db.inquiries.filter((i) => !i.deletedAt);
        const newInquiriesCount = activeInquiries.filter((i) => i.status === 'new').length;
        const unreadInquiriesCount = activeInquiries.filter((i) => !i.read).length;
        const unansweredOver24hCount = activeInquiries.filter(
          (i) => i.status === 'new' && nowMs - Date.parse(i.createdAt) > 24 * 3600 * 1000,
        ).length;

        const inquiriesByStatus = {
          new: newInquiriesCount,
          contacted: activeInquiries.filter((i) => i.status === 'contacted').length,
          quoted: activeInquiries.filter((i) => i.status === 'quoted').length,
          won: activeInquiries.filter((i) => i.status === 'won').length,
          closed: activeInquiries.filter((i) => i.status === 'closed').length,
        };

        const inquiriesByType = {
          quote: activeInquiries.filter((i) => i.type === 'quote').length,
          property: activeInquiries.filter((i) => i.type === 'property').length,
          material_price: activeInquiries.filter((i) => i.type === 'material_price').length,
          general: activeInquiries.filter((i) => i.type === 'general').length,
        };

        const activeProps = db.properties.filter((p) => !p.deletedAt);
        const availablePropertiesCount = activeProps.filter((p) => p.status === 'available').length;
        const reservedPropertiesCount = activeProps.filter((p) => p.status === 'reserved').length;
        const soldPropertiesCount = activeProps.filter((p) => p.status === 'sold').length;
        const activeListingsCount = availablePropertiesCount + reservedPropertiesCount;
        const activePropertyPortfolioETB = activeProps
          .filter((p) => p.status === 'available' || p.status === 'reserved')
          .reduce((sum, p) => sum + (Number.isFinite(p.priceETB) ? p.priceETB : 0), 0);

        const activeProjects = db.projects.filter((p) => !p.deletedAt);
        const publishedProjectsCount = activeProjects.filter((p) => p.status === 'published').length;
        const draftProjectsCount = activeProjects.filter((p) => p.status === 'draft').length;

        const activeMaterialIds = new Set(db.materials.filter((m) => !m.deletedAt).map((m) => m.id));
        const activeSupplierIds = new Set(db.suppliers.filter((s) => !s.deletedAt).map((s) => s.id));

        const publishedMaterialsCount = db.materials.filter(
          (m) => !m.deletedAt && m.status === 'published',
        ).length;
        const activePrices = db.prices.filter(
          (p) => !p.deletedAt && activeMaterialIds.has(p.materialId) && activeSupplierIds.has(p.supplierId),
        );
        const activePricesCount = activePrices.length;
        const stalePricesCount = activePrices.filter((p) => {
          const ageDays = Math.floor((nowMs - Date.parse(p.updatedAt)) / 86400000);
          return ageDays >= staleDaysThreshold;
        }).length;

        const publishedSuppliersCount = db.suppliers.filter(
          (s) => !s.deletedAt && s.status === 'published',
        ).length;
        const publishedPartnersCount = db.partners.filter(
          (p) => !p.deletedAt && p.status === 'published',
        ).length;
        const publishedSocialPostsCount = db.socialPosts.filter(
          (s) => !s.deletedAt && s.status === 'published',
        ).length;

        const activeAdsCount = db.ads.filter(
          (a) => !a.deletedAt && computeAdState(a) === 'Live',
        ).length;

        const weeklyBuckets = [
          {label: 'W-5', min: 35, max: 42},
          {label: 'W-4', min: 28, max: 35},
          {label: 'W-3', min: 21, max: 28},
          {label: 'W-2', min: 14, max: 21},
          {label: 'Last wk', min: 7, max: 14},
          {label: 'This wk', min: 0, max: 7},
        ];

        const weeklyInquiries = weeklyBuckets.map((bucket) => ({
          label: bucket.label,
          count: activeInquiries.filter((inq) => {
            const ageDays = (nowMs - Date.parse(inq.createdAt)) / 86400000;
            return ageDays >= bucket.min && ageDays < bucket.max;
          }).length,
        }));

        const monthFmt = new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric'});
        const dailyInquiries = Array.from({length: 7}, (_, idx) => {
          const offset = 6 - idx;
          const dayStart = new Date(nowMs);
          dayStart.setHours(0, 0, 0, 0);
          dayStart.setDate(dayStart.getDate() - offset);
          const dayEnd = new Date(dayStart);
          dayEnd.setDate(dayEnd.getDate() + 1);
          const count = activeInquiries.filter((inq) => {
            const ts = Date.parse(inq.createdAt);
            return ts >= dayStart.getTime() && ts < dayEnd.getTime();
          }).length;
          return {label: monthFmt.format(dayStart), count};
        });

        const latestInquiries = cloneResult(
          [...activeInquiries]
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
            .slice(0, 5),
        );

        const recentActivity = cloneResult(db.activityLog.slice(0, 8));

        return {
          newInquiriesCount,
          unreadInquiriesCount,
          unansweredOver24hCount,
          totalInquiriesCount: activeInquiries.length,
          inquiriesByStatus,
          inquiriesByType,
          activeListingsCount,
          availablePropertiesCount,
          reservedPropertiesCount,
          soldPropertiesCount,
          activePropertyPortfolioETB,
          publishedProjectsCount,
          draftProjectsCount,
          publishedMaterialsCount,
          activePricesCount,
          stalePricesCount,
          publishedSuppliersCount,
          publishedPartnersCount,
          publishedSocialPostsCount,
          activeAdsCount,
          companyStats: {
            yearsExperience: db.settings.companyProfile.yearsExperience,
            projectsCompleted: 120,
            happyClients: 110,
          },
          weeklyInquiries,
          dailyInquiries,
          latestInquiries,
          recentActivity,
          generatedAt: nowIso(),
        };
      },
    },

    inquiries: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'inquiries:read');
        await simulateDelay();
        return cloneResult(
          loadDb()
            .inquiries.filter((i) => includeDeleted || !i.deletedAt)
            .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
        );
      },
      async get(actor, id) {
        assertPermission(actor, 'inquiries:read');
        await simulateDelay();
        return cloneResult(loadDb().inquiries.find((i) => i.id === id) ?? null);
      },
      async create(actor, input) {
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {
          ...cloneResult(input),
          id: makeId('inq'),
          notes: [],
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.inquiries.unshift(created);
        pushSimulatedNotification(
          db,
          `[New ${created.type.replace('_', ' ')}] ${created.customerName}`,
          created.id,
          'Sent',
        );
        if (actor) {
          pushActivity(db, actor, 'create', 'inquiries', created.id, `Added inquiry from ${created.customerName}`);
        }
        persistDb(db);
        return cloneResult(created);
      },
      async updateStatus(actor, id, status) {
        assertPermission(actor, 'inquiries:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.inquiries.find((i) => i.id === id);
        if (!item) throw new Error('Inquiry not found.');
        item.status = status;
        item.read = true;
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'update', 'inquiries', id, `Changed inquiry ${id} status to ${status}`);
        persistDb(db);
        return cloneResult(item);
      },
      async markRead(actor, id, read) {
        assertPermission(actor, 'inquiries:write');
        await simulateDelay(140, 240);
        const db = loadDb();
        const item = db.inquiries.find((i) => i.id === id);
        if (!item) throw new Error('Inquiry not found.');
        item.read = read;
        item.updatedAt = nowIso();
        persistDb(db);
        return cloneResult(item);
      },
      async addNote(actor, id, text) {
        assertPermission(actor, 'inquiries:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.inquiries.find((i) => i.id === id);
        if (!item) throw new Error('Inquiry not found.');
        item.notes.push({
          id: makeId('note'),
          authorId: actor.id,
          authorName: actor.name,
          text: text.trim(),
          createdAt: nowIso(),
        });
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'update', 'inquiries', id, `Added internal note on inquiry ${id}`);
        persistDb(db);
        return cloneResult(item);
      },
      async remove(actor, id) {
        assertPermission(actor, 'inquiries:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.inquiries.find((i) => i.id === id);
        if (!item) throw new Error('Inquiry not found.');
        item.deletedAt = nowIso();
        item.updatedAt = item.deletedAt;
        pushActivity(db, actor, 'delete', 'inquiries', id, `Archived inquiry from ${item.customerName}`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'inquiries:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.inquiries.find((i) => i.id === id);
        if (!item) throw new Error('Inquiry not found.');
        item.deletedAt = null;
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'inquiries', id, `Restored inquiry from ${item.customerName}`);
        persistDb(db);
        return cloneResult(item);
      },
      async hardDelete(actor, id) {
        assertPermission(actor, 'inquiries:delete_permanent');
        await simulateDelay();
        const db = loadDb();
        const idx = db.inquiries.findIndex((i) => i.id === id);
        if (idx === -1) throw new Error('Inquiry not found.');
        const customer = db.inquiries[idx].customerName;
        db.inquiries.splice(idx, 1);
        pushActivity(db, actor, 'delete', 'inquiries', id, `Permanently deleted inquiry from ${customer}`);
        persistDb(db);
      },
    },

    notifications: {
      async list(actor) {
        assertPermission(actor, 'settings:manage');
        await simulateDelay(150, 260);
        return cloneResult(loadDb().notifications);
      },
      async sendTestEmail(actor) {
        assertPermission(actor, 'settings:manage');
        await simulateDelay();
        const db = loadDb();
        const entry = pushSimulatedNotification(
          db,
          `[Test Alert] Modern Home Finishing Admin (${actor.name})`,
          undefined,
          'Sent',
        );
        pushActivity(db, actor, 'setting_change', 'notifications', entry.id, 'Triggered simulated test inquiry email');
        persistDb(db);
        return cloneResult(entry);
      },
    },

    activity: {
      async list(actor) {
        assertPermission(actor, 'activity:view');
        await simulateDelay();
        return cloneResult(loadDb().activityLog);
      },
    },

    properties: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().properties.filter((p) => includeDeleted || !p.deletedAt));
      },
      async get(actor, id) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().properties.find((p) => p.id === id) ?? null);
      },
      async create(actor, input) {
        assertPermission(actor, 'properties:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {...cloneResult(input), id: makeId('prop'), createdAt: ts, updatedAt: ts, deletedAt: null};
        db.properties.unshift(created);
        pushActivity(db, actor, 'create', 'properties', created.id, `Created property "${created.title.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'properties:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.properties.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error('Property not found.');
        db.properties[idx] = {...db.properties[idx], ...cloneResult(patch), updatedAt: nowIso()};
        pushActivity(db, actor, 'update', 'properties', id, `Updated property "${db.properties[idx].title.en}"`);
        persistDb(db);
        return cloneResult(db.properties[idx]);
      },
      async quickSetStatus(actor, id, status) {
        assertPermission(actor, 'properties:write');
        await simulateDelay(150, 260);
        const db = loadDb();
        const item = db.properties.find((p) => p.id === id);
        if (!item) throw new Error('Property not found.');
        item.status = status;
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'update', 'properties', id, `Changed "${item.title.en}" status to ${status}`);
        persistDb(db);
        return cloneResult(item);
      },
      async remove(actor, id) {
        assertPermission(actor, 'properties:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.properties.find((p) => p.id === id);
        if (!item) throw new Error('Property not found.');
        item.deletedAt = nowIso();
        item.updatedAt = item.deletedAt;
        pushActivity(db, actor, 'delete', 'properties', id, `Soft-deleted property "${item.title.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'properties:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.properties.find((p) => p.id === id);
        if (!item) throw new Error('Property not found.');
        item.deletedAt = null;
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'properties', id, `Restored property "${item.title.en}"`);
        persistDb(db);
        return cloneResult(item);
      },
    },

    ads: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(loadDb().ads.filter((a) => includeDeleted || !a.deletedAt));
      },
      async create(actor, input) {
        assertPermission(actor, 'ads:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const cloned = cloneResult(input);
        const created = {
          ...cloned,
          image: cloned.image ? cloned.image : undefined,
          id: makeId('ad'),
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.ads.unshift(created);
        pushActivity(db, actor, 'create', 'ads', created.id, `Created ad "${created.title.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'ads:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.ads.findIndex((a) => a.id === id);
        if (idx === -1) throw new Error('Ad not found.');
        const clonedPatch = cloneResult(patch);
        const nextImage =
          'image' in clonedPatch
            ? clonedPatch.image || undefined
            : db.ads[idx].image;
        db.ads[idx] = {
          ...db.ads[idx],
          ...clonedPatch,
          image: nextImage,
          updatedAt: nowIso(),
        };
        pushActivity(db, actor, 'update', 'ads', id, `Updated ad "${db.ads[idx].title.en}"`);
        persistDb(db);
        return cloneResult(db.ads[idx]);
      },
      async remove(actor, id) {
        assertPermission(actor, 'ads:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.ads.find((a) => a.id === id);
        if (!item) throw new Error('Ad not found.');
        item.deletedAt = nowIso();
        item.updatedAt = item.deletedAt;
        pushActivity(db, actor, 'delete', 'ads', id, `Soft-deleted ad "${item.title.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'ads:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.ads.find((a) => a.id === id);
        if (!item) throw new Error('Ad not found.');
        item.deletedAt = null;
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'ads', id, `Restored ad "${item.title.en}"`);
        persistDb(db);
        return cloneResult(item);
      },
    },

    socialPosts: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'dashboard:view');
        await simulateDelay();
        return cloneResult(
          loadDb()
            .socialPosts.filter((p) => includeDeleted || !p.deletedAt)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        );
      },
      async create(actor, input) {
        assertPermission(actor, 'social:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {...cloneResult(input), id: makeId('soc'), createdAt: ts, updatedAt: ts, deletedAt: null};
        db.socialPosts.push(created);
        pushActivity(db, actor, 'create', 'social', created.id, `Added ${created.platform} post "${created.caption.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'social:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.socialPosts.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error('Social post not found.');
        db.socialPosts[idx] = {...db.socialPosts[idx], ...cloneResult(patch), updatedAt: nowIso()};
        pushActivity(db, actor, 'update', 'social', id, `Updated social post "${db.socialPosts[idx].caption.en}"`);
        persistDb(db);
        return cloneResult(db.socialPosts[idx]);
      },
      async remove(actor, id) {
        assertPermission(actor, 'social:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.socialPosts.find((p) => p.id === id);
        if (!item) throw new Error('Social post not found.');
        item.deletedAt = nowIso();
        item.updatedAt = item.deletedAt;
        pushActivity(db, actor, 'delete', 'social', id, `Soft-deleted social post "${item.caption.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'social:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.socialPosts.find((p) => p.id === id);
        if (!item) throw new Error('Social post not found.');
        item.deletedAt = null;
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'social', id, `Restored social post "${item.caption.en}"`);
        persistDb(db);
        return cloneResult(item);
      },
      async uploadVideo(actor, file) {
        assertPermission(actor, 'social:write');
        const sig = await validateVideoFileSignature(file);
        const url = await saveLocalVideoBlob(file);
        return {
          url,
          mimeType: sig.mimeType,
          sizeBytes: file.size,
        };
      },
    },

    faqs: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        return cloneResult(
          loadDb()
            .faqs.filter((f) => includeDeleted || !f.deletedAt)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        );
      },
      async create(actor, input) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const ts = nowIso();
        const created = {
          ...cloneResult(input),
          id: makeId('faq'),
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.faqs.push(created);
        pushActivity(db, actor, 'create', 'faqs', created.id, `Created FAQ "${created.question.en}"`);
        persistDb(db);
        return cloneResult(created);
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const idx = db.faqs.findIndex((f) => f.id === id);
        if (idx === -1) throw new Error('FAQ item not found.');
        db.faqs[idx] = {
          ...db.faqs[idx],
          ...cloneResult(patch),
          id,
          updatedAt: nowIso(),
        };
        pushActivity(db, actor, 'update', 'faqs', id, `Updated FAQ "${db.faqs[idx].question.en}"`);
        persistDb(db);
        return cloneResult(db.faqs[idx]);
      },
      async remove(actor, id) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.faqs.find((f) => f.id === id);
        if (!item) throw new Error('FAQ item not found.');
        item.deletedAt = nowIso();
        item.updatedAt = item.deletedAt;
        pushActivity(db, actor, 'delete', 'faqs', id, `Archived FAQ "${item.question.en}"`);
        persistDb(db);
      },
      async restore(actor, id) {
        assertPermission(actor, 'projects:write');
        await simulateDelay();
        const db = loadDb();
        const item = db.faqs.find((f) => f.id === id);
        if (!item) throw new Error('FAQ item not found.');
        item.deletedAt = null;
        item.updatedAt = nowIso();
        pushActivity(db, actor, 'restore', 'faqs', id, `Restored FAQ "${item.question.en}"`);
        persistDb(db);
        return cloneResult(item);
      },
    },

    settings: {
      async get(actor) {
        assertPermission(actor, 'settings:manage');
        await simulateDelay();
        return cloneResult(loadDb().settings);
      },
      async update(actor, patch) {
        assertPermission(actor, 'settings:manage');
        await simulateDelay();
        const db = loadDb();
        db.settings = {...db.settings, ...cloneResult(patch), updatedAt: nowIso()};
        pushActivity(db, actor, 'setting_change', 'settings', 'site-settings', 'Updated site settings & configuration');
        persistDb(db);
        return cloneResult(db.settings);
      },
    },

    estimator: {
      async getConfig(actor) {
        assertPermission(actor, 'prices:write');
        await simulateDelay();
        return cloneResult(loadDb().estimatorConfig);
      },
      async updateConfig(actor, config) {
        assertPermission(actor, 'prices:write');
        await simulateDelay();
        const db = loadDb();
        db.estimatorConfig = {
          ...cloneResult(config),
          updatedAt: nowIso(),
        };
        pushActivity(
          db,
          actor,
          'setting_change',
          'estimator',
          'estimator-config',
          'Updated estimator labor base rates and material recipes',
        );
        persistDb(db);
        return cloneResult(db.estimatorConfig);
      },
    },

    users: {
      async list(actor, includeDeleted = false) {
        assertPermission(actor, 'users:manage');
        await simulateDelay();
        return cloneResult(loadDb().users.filter((u) => includeDeleted || !u.deletedAt).map(toPublicUser));
      },
      async listDemoPreviews() {
        await simulateDelay(80, 140);
        return loadDb()
          .users.filter((u) => !u.deletedAt && u.active)
          .slice(0, 3)
          .map((u) => ({id: u.id, name: u.name, email: u.email, role: u.role}));
      },
      async create(actor, input) {
        assertPermission(actor, 'users:manage');
        await simulateDelay();
        const db = loadDb();
        if (db.users.some((u) => !u.deletedAt && u.email.toLowerCase() === input.email.trim().toLowerCase())) {
          throw new Error('An account with this email already exists.');
        }
        const ts = nowIso();
        const passwordHash = await sha256Hex(input.password);
        const created = {
          id: makeId('usr'),
          name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          role: input.role,
          active: input.active,
          passwordHash,
          lastLoginAt: null,
          createdAt: ts,
          updatedAt: ts,
          deletedAt: null,
        };
        db.users.push(created);
        pushActivity(db, actor, 'create', 'users', created.id, `Created ${created.role} account ${created.email}`);
        persistDb(db);
        return cloneResult(toPublicUser(created));
      },
      async update(actor, id, patch) {
        assertPermission(actor, 'users:manage');
        await simulateDelay();
        const db = loadDb();
        const user = db.users.find((u) => u.id === id);
        if (!user) throw new Error('User not found.');
        if (patch.name !== undefined) user.name = patch.name.trim();
        if (patch.email !== undefined) user.email = patch.email.trim().toLowerCase();
        if (patch.role !== undefined) user.role = patch.role;
        if (patch.active !== undefined) user.active = patch.active;
        if (patch.newPassword && patch.newPassword.trim().length > 0) {
          user.passwordHash = await sha256Hex(patch.newPassword);
        }
        user.updatedAt = nowIso();
        pushActivity(db, actor, 'update', 'users', id, `Updated user ${user.email}`);
        persistDb(db);
        return cloneResult(toPublicUser(user));
      },
      async remove(actor, id) {
        assertPermission(actor, 'users:manage');
        await simulateDelay();
        if (actor.id === id) throw new Error('You cannot deactivate your own active session.');
        const db = loadDb();
        const user = db.users.find((u) => u.id === id);
        if (!user) throw new Error('User not found.');
        user.deletedAt = nowIso();
        user.active = false;
        user.updatedAt = user.deletedAt;
        pushActivity(db, actor, 'delete', 'users', id, `Removed user ${user.email}`);
        persistDb(db);
      },
    },

    system: {
      async exportBackup(actor): Promise<SystemBackupEnvelope> {
        assertPermission(actor, 'settings:manage');
        await simulateDelay();
        const db = loadDb();
        const snapshot: Omit<AdminDatabase, 'users'> = cloneResult({
          inquiries: db.inquiries,
          notifications: db.notifications,
          activityLog: db.activityLog,
          projects: db.projects,
          suppliers: db.suppliers,
          partners: db.partners,
          materialCategories: db.materialCategories,
          materials: db.materials,
          prices: db.prices,
          priceHistory: db.priceHistory,
          properties: db.properties,
          ads: db.ads,
          socialPosts: db.socialPosts,
          faqs: db.faqs,
          settings: db.settings,
          estimatorConfig: db.estimatorConfig,
        });
        const counts: Record<string, number> = {
          inquiries: snapshot.inquiries.length,
          projects: snapshot.projects.length,
          suppliers: snapshot.suppliers.length,
          partners: snapshot.partners.length,
          material_categories: snapshot.materialCategories.length,
          materials: snapshot.materials.length,
          material_prices: snapshot.prices.length,
          price_history: snapshot.priceHistory.length,
          properties: snapshot.properties.length,
          ads: snapshot.ads.length,
          social_posts: snapshot.socialPosts.length,
          faqs: snapshot.faqs.length,
          estimator_trades: snapshot.estimatorConfig.trades.length,
          estimator_trade_items: snapshot.estimatorConfig.trades.reduce(
            (sum, tr) => sum + (tr.items?.length ?? 0),
            0,
          ),
          notification_log: snapshot.notifications.length,
          activity_log: snapshot.activityLog.length,
        };
        pushActivity(db, actor, 'setting_change', 'system', 'backup', 'Exported browser preview backup JSON');
        persistDb(db);
        return {
          format: 'mhf-backup-v1',
          source: 'preview',
          exportedAt: nowIso(),
          exportedBy: {
            id: actor.id,
            name: actor.name,
            email: actor.email,
            role: actor.role,
          },
          counts,
          tables: {},
          previewSnapshot: snapshot,
        };
      },

      async restoreBackup(actor, backup): Promise<SystemRestoreSummary> {
        assertPermission(actor, 'settings:manage');
        await simulateDelay();
        if (!backup || backup.format !== 'mhf-backup-v1') {
          throw new Error('Unsupported backup format. Please select a valid mhf-backup-v1 JSON file.');
        }
        if (backup.source !== 'preview' || !backup.previewSnapshot) {
          throw new Error('This backup was exported from MySQL and cannot be restored directly into browser preview storage.');
        }
        const snap = backup.previewSnapshot;
        const requiredArrays: Array<keyof Omit<AdminDatabase, 'users' | 'settings' | 'estimatorConfig'>> = [
          'inquiries',
          'notifications',
          'activityLog',
          'projects',
          'suppliers',
          'partners',
          'materialCategories',
          'materials',
          'prices',
          'priceHistory',
          'properties',
          'ads',
          'socialPosts',
          'faqs',
        ];
        for (const key of requiredArrays) {
          if (!Array.isArray(snap[key])) {
            throw new Error(`Backup file is missing a valid "${key}" list.`);
          }
        }
        if (!snap.settings || typeof snap.settings !== 'object' || !snap.estimatorConfig || !Array.isArray(snap.estimatorConfig.trades)) {
          throw new Error('Backup file is missing valid settings or estimator configuration.');
        }

        const currentDb = loadDb();
        const restoredDb: AdminDatabase = {
          users: cloneResult(currentDb.users),
          inquiries: cloneResult(snap.inquiries),
          notifications: cloneResult(snap.notifications),
          activityLog: cloneResult(snap.activityLog),
          projects: cloneResult(snap.projects),
          suppliers: cloneResult(snap.suppliers),
          partners: cloneResult(snap.partners),
          materialCategories: cloneResult(snap.materialCategories),
          materials: cloneResult(snap.materials),
          prices: cloneResult(snap.prices),
          priceHistory: cloneResult(snap.priceHistory),
          properties: cloneResult(snap.properties),
          ads: cloneResult(snap.ads),
          socialPosts: cloneResult(snap.socialPosts),
          faqs: cloneResult(snap.faqs),
          settings: cloneResult(snap.settings),
          estimatorConfig: cloneResult(snap.estimatorConfig),
        };
        pushActivity(restoredDb, actor, 'restore', 'system', 'backup', 'Restored browser preview backup JSON');
        persistDb(restoredDb);

        return {
          ok: true,
          restoredCounts: {
            inquiries: restoredDb.inquiries.length,
            projects: restoredDb.projects.length,
            suppliers: restoredDb.suppliers.length,
            partners: restoredDb.partners.length,
            materials: restoredDb.materials.length,
            material_prices: restoredDb.prices.length,
            properties: restoredDb.properties.length,
            ads: restoredDb.ads.length,
            social_posts: restoredDb.socialPosts.length,
            faqs: restoredDb.faqs.length,
          },
          restoredAt: nowIso(),
        };
      },

      async resetAllData(actor, mode, confirmText): Promise<SystemResetSummary> {
        assertPermission(actor, 'settings:manage');
        await simulateDelay();
        if (confirmText.trim().toUpperCase() !== 'RESET') {
          throw new Error('Please type RESET to confirm resetting all data.');
        }

        const currentDb = loadDb();
        if (mode === 'company_baseline') {
          const fresh = resetDb();
          fresh.users = cloneResult(currentDb.users);
          pushActivity(fresh, actor, 'setting_change', 'system', 'reset-baseline', 'Reset preview database back to initial seed baseline');
          persistDb(fresh);
        } else {
          const seed = createSeedDatabase();
          const blankDb: AdminDatabase = {
            users: cloneResult(currentDb.users),
            inquiries: [],
            notifications: [],
            activityLog: [],
            projects: [],
            suppliers: [],
            partners: [],
            materialCategories: cloneResult(seed.materialCategories),
            materials: [],
            prices: [],
            priceHistory: [],
            properties: [],
            ads: [],
            socialPosts: [],
            faqs: [],
            settings: {
              ...cloneResult(seed.settings),
              phone: '',
              email: '',
              heroSubtitle: {en: '', am: ''},
              logo: undefined,
              socialLinks: seed.settings.socialLinks.map((s) => ({...s, enabled: false, url: ''})),
              companyProfile: {
                story: {en: '', am: ''},
                mission: {en: '', am: ''},
                vision: {en: '', am: ''},
                yearsExperience: 0,
                stats: [],
                team: [],
              },
              notifications: {
                alertRecipientEmail: '',
                fromMailboxName: 'Modern Home Finishing',
              },
              updatedAt: nowIso(),
            },
            estimatorConfig: cloneResult(seed.estimatorConfig),
          };
          pushActivity(blankDb, actor, 'setting_change', 'system', 'reset-clean', 'Cleared all business & site data to a clean empty baseline');
          persistDb(blankDb);
        }

        return {
          ok: true,
          mode,
          resetAt: nowIso(),
        };
      },

      async getMediaAudit(actor): Promise<MediaAuditSummary> {
        assertPermission(actor, 'settings:manage');
        await simulateDelay(80, 150);
        return {
          totalUploads: 0,
          presentCount: 0,
          missingCount: 0,
          missingFiles: [],
        };
      },

      async uploadMediaFiles(actor, files: MediaUploadFilePayload[]): Promise<MediaFilesUploadSummary> {
        assertPermission(actor, 'settings:manage');
        await simulateDelay(120, 220);
        return {
          ok: true,
          uploadedCount: files.length,
          matchedMissingCount: 0,
          savedFilenames: files.map((f) => f.filename),
        };
      },
    },

    async resetDemoData(actor) {
      assertPermission(actor, 'settings:manage');
      await simulateDelay();
      const fresh = resetDb();
      pushActivity(fresh, actor, 'setting_change', 'settings', 'reset-demo', 'Reset all demo data back to initial seed');
      persistDb(fresh);
    },
  };
}
