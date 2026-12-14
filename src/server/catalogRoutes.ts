import type { Request } from 'express';
import { and, asc, desc, eq, isNull, lt, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  ads,
  estimatorTradeMaterials,
  estimatorTrades,
  faqs,
  materialCategories,
  materialPrices,
  materials,
  partners,
  priceHistory,
  priceImports,
  projectImages,
  projects,
  properties,
  propertyFeatures,
  propertyImages,
  settings,
  socialPosts,
  suppliers,
} from '../db/schema.ts';
import { ensureDatabaseSeeded } from '../db/seed.ts';
import { DEFAULT_ESTIMATOR_CONFIG } from '../data/finishingData.ts';
import {
  HttpError,
  requireAdminActor,
  requireOwnerRole,
  type AdminActor,
} from '../middleware/auth.ts';
import {
  getClientIp,
  getMediaUrlMap,
  handleVideoUploadRequest,
  isSafeLinkUrl,
  logActivity,
  normalizeSlug,
  parseNumericId,
  resolveMediaId,
  toIso,
  truncateStr,
} from './helpers.ts';

function validateOptionalWebsite(raw: unknown): string | null {
  const web = String(raw ?? '').trim();
  if (!web) return null;
  if (web.length > 255 || !isSafeLinkUrl(web, false) || !/^https?:\/\//i.test(web)) {
    throw new HttpError(
      400,
      'Website URL must start with http:// or https:// and be 255 characters or fewer.',
    );
  }
  return web;
}

function normalizeSinceYear(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const yr = Number(raw);
  return Number.isInteger(yr) && yr >= 1901 && yr <= 2155 ? yr : null;
}

function normalizeAdDate(raw: unknown, endOfDay = false): Date | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return new Date(`${s}T${endOfDay ? '23:59:59' : '00:00:00'}Z`);
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export async function handleCatalogRoute(
  req: Request,
  root: string,
  idStr: string | null,
  sub: string | null,
): Promise<{ status: number; body: unknown } | null> {
  const catalogRoots = new Set([
    'media',
    'projects',
    'suppliers',
    'partners',
    'material-categories',
    'materials',
    'prices',
    'properties',
    'ads',
    'social-posts',
    'faqs',
    'estimator-config',
  ]);

  if (!catalogRoots.has(root)) {
    return null;
  }

  await ensureDatabaseSeeded();
  const actor: AdminActor = await requireAdminActor(req);
  const uid = actor.id;
  const ip = getClientIp(req);
  const method = req.method.toUpperCase();
  const includeDeleted = String(req.query.includeDeleted ?? '0') === '1';
  const b = (req.body ?? {}) as Record<string, any>;

  // ---------------------------------------------------------------------------
  // POST /media/upload-video
  // ---------------------------------------------------------------------------
  if (root === 'media' && idStr === 'upload-video' && method === 'POST') {
    const uploaded = await handleVideoUploadRequest(req, uid);
    await logActivity(uid, 'create', 'media', uploaded.id, `Uploaded video ${uploaded.url}`, ip);
    return { status: 201, body: uploaded };
  }

  // ---------------------------------------------------------------------------
  // PROJECTS
  // ---------------------------------------------------------------------------
  if (root === 'projects') {
    const mapProjectRows = async (rows: Array<typeof projects.$inferSelect>) => {
      if (rows.length === 0) return [];
      const imgRows = await db
        .select()
        .from(projectImages)
        .orderBy(asc(projectImages.sortOrder), asc(projectImages.id));
      const mediaIds: Array<number | null> = [];
      for (const r of rows) mediaIds.push(r.coverMediaId);
      for (const im of imgRows) mediaIds.push(im.mediaId);
      const mediaMap = await getMediaUrlMap(mediaIds);

      const imgsByProj = new Map<number, number[]>();
      for (const im of imgRows) {
        const list = imgsByProj.get(im.projectId) ?? [];
        list.push(im.mediaId);
        imgsByProj.set(im.projectId, list);
      }

      return rows.map((r) => {
        const orderedMediaIds = imgsByProj.get(r.id) ?? [];
        const imgs = orderedMediaIds
          .map((mid) => mediaMap.get(mid))
          .filter((u): u is string => Boolean(u));
        const coverUrl = r.coverMediaId ? mediaMap.get(r.coverMediaId) ?? null : null;
        if (imgs.length === 0 && coverUrl) imgs.push(coverUrl);
        let coverIndex = 0;
        if (coverUrl) {
          const foundIdx = imgs.indexOf(coverUrl);
          if (foundIdx >= 0) coverIndex = foundIdx;
        }
        return {
          id: String(r.id),
          title: { en: r.titleEn, am: r.titleAm || r.titleEn },
          description: { en: r.descriptionEn, am: r.descriptionAm || r.descriptionEn },
          trade: r.trade,
          location: r.location,
          areaSqm: r.areaSqm ?? 0,
          year: r.year ? String(r.year) : '',
          status: r.status === 'published' ? 'published' : 'draft',
          workStatus: r.workStatus === 'ongoing' ? 'ongoing' : 'completed',
          progressPct: r.progressPct ?? null,
          currentPhase: {
            en: r.currentPhaseEn || '',
            am: r.currentPhaseAm || r.currentPhaseEn || '',
          },
          featured: r.isFeatured,
          showOnBanner: r.showOnBanner,
          images: imgs,
          coverIndex,
          galleryOrder: r.sortOrder,
          createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
          updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
          deletedAt: toIso(r.deletedAt),
        };
      });
    };

    const syncProjectMedia = async (
      projId: number,
      imagesInput: unknown,
      coverIndexInput: unknown,
    ) => {
      if (!Array.isArray(imagesInput)) return;
      const mediaIds: number[] = [];
      for (const raw of imagesInput) {
        if (typeof raw === 'string' && raw.trim()) {
          const mid = await resolveMediaId(raw, uid);
          if (mid && !mediaIds.includes(mid)) mediaIds.push(mid);
        }
      }
      await db.delete(projectImages).where(eq(projectImages.projectId, projId));
      for (let i = 0; i < mediaIds.length; i += 1) {
        await db.insert(projectImages).values({
          projectId: projId,
          mediaId: mediaIds[i],
          sortOrder: i,
        });
      }
      const coverIdx = Math.max(0, Math.min(Math.max(0, mediaIds.length - 1), Number(coverIndexInput ?? 0) || 0));
      const coverMediaId = mediaIds[coverIdx] ?? mediaIds[0] ?? null;
      await db
        .update(projects)
        .set({ coverMediaId, updatedAt: new Date() })
        .where(eq(projects.id, projId));
    };

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(projects).orderBy(asc(projects.sortOrder), desc(projects.id))
        : await db
            .select()
            .from(projects)
            .where(isNull(projects.deletedAt))
            .orderBy(asc(projects.sortOrder), desc(projects.id));
      return { status: 200, body: await mapProjectRows(rows) };
    }

    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
      if (rows.length === 0) return { status: 200, body: null };
      const mapped = await mapProjectRows(rows);
      return { status: 200, body: mapped[0] };
    }

    if (method === 'POST' && !idStr) {
      const titleEn = String(b.title?.en ?? '').trim();
      if (!titleEn) throw new HttpError(400, 'English project title is required.');
      const workStatus = b.workStatus === 'ongoing' ? 'ongoing' : 'completed';
      const progressPct =
        b.progressPct === null || b.progressPct === undefined || b.progressPct === ''
          ? workStatus === 'ongoing'
            ? 50
            : null
          : Math.max(0, Math.min(100, Math.round(Number(b.progressPct))));

      const inserted = await db
        .insert(projects)
        .values({
          titleEn: truncateStr(titleEn, 200),
          titleAm: truncateStr(String(b.title?.am ?? ''), 200) || null,
          descriptionEn: String(b.description?.en ?? '').trim(),
          descriptionAm: String(b.description?.am ?? '').trim() || null,
          trade: truncateStr(String(b.trade ?? 'gypsum'), 120) || 'gypsum',
          location: truncateStr(String(b.location ?? ''), 160),
          areaSqm: Number(b.areaSqm) || 0,
          year: Number.parseInt(String(b.year ?? new Date().getFullYear()), 10) || new Date().getFullYear(),
          status: b.status === 'published' ? 'published' : 'draft',
          workStatus,
          progressPct,
          currentPhaseEn: truncateStr(String(b.currentPhase?.en ?? ''), 160) || null,
          currentPhaseAm: truncateStr(String(b.currentPhase?.am ?? ''), 160) || null,
          isFeatured: Boolean(b.featured),
          showOnBanner: b.showOnBanner !== undefined ? Boolean(b.showOnBanner) : true,
          sortOrder: Number(b.galleryOrder ?? 0) || 0,
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      const createdId = inserted[0].id;
      await syncProjectMedia(createdId, b.images, b.coverIndex);
      await logActivity(uid, 'create', 'projects', String(createdId), `Created project "${titleEn}"`, ip);
      const reloaded = await db.select().from(projects).where(eq(projects.id, createdId)).limit(1);
      return { status: 201, body: (await mapProjectRows(reloaded))[0] };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const existing = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
      if (existing.length === 0) throw new HttpError(404, 'Project not found.');

      const patch: Partial<typeof projects.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (b.title?.en !== undefined) patch.titleEn = truncateStr(String(b.title.en), 200);
      if (b.title?.am !== undefined) patch.titleAm = truncateStr(String(b.title.am), 200) || null;
      if (b.description?.en !== undefined) patch.descriptionEn = String(b.description.en).trim();
      if (b.description?.am !== undefined) patch.descriptionAm = String(b.description.am).trim() || null;
      if (b.trade !== undefined) patch.trade = truncateStr(String(b.trade), 120);
      if (b.location !== undefined) patch.location = truncateStr(String(b.location), 160);
      if (b.areaSqm !== undefined) patch.areaSqm = Number(b.areaSqm) || 0;
      if (b.year !== undefined) patch.year = Number.parseInt(String(b.year), 10) || new Date().getFullYear();
      if (b.status !== undefined) patch.status = b.status === 'published' ? 'published' : 'draft';
      if (b.workStatus !== undefined) patch.workStatus = b.workStatus === 'ongoing' ? 'ongoing' : 'completed';
      if ('progressPct' in b) {
        patch.progressPct =
          b.progressPct === null || b.progressPct === ''
            ? null
            : Math.max(0, Math.min(100, Math.round(Number(b.progressPct))));
      }
      if (b.currentPhase?.en !== undefined) {
        patch.currentPhaseEn = truncateStr(String(b.currentPhase.en), 160) || null;
      }
      if (b.currentPhase?.am !== undefined) {
        patch.currentPhaseAm = truncateStr(String(b.currentPhase.am), 160) || null;
      }
      if ('featured' in b) patch.isFeatured = Boolean(b.featured);
      if ('showOnBanner' in b) patch.showOnBanner = Boolean(b.showOnBanner);
      if (b.galleryOrder !== undefined) patch.sortOrder = Number(b.galleryOrder) || 0;

      await db.update(projects).set(patch).where(eq(projects.id, id));
      if (Array.isArray(b.images)) {
        await syncProjectMedia(id, b.images, b.coverIndex);
      } else if (b.coverIndex !== undefined) {
        const imgs = await db
          .select()
          .from(projectImages)
          .where(eq(projectImages.projectId, id))
          .orderBy(asc(projectImages.sortOrder), asc(projectImages.id));
        const coverIdx = Math.max(0, Math.min(Math.max(0, imgs.length - 1), Number(b.coverIndex) || 0));
        if (imgs[coverIdx]) {
          await db
            .update(projects)
            .set({ coverMediaId: imgs[coverIdx].mediaId, updatedAt: new Date() })
            .where(eq(projects.id, id));
        }
      }

      await logActivity(uid, 'update', 'projects', String(id), 'Updated project', ip);
      const reloaded = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
      return { status: 200, body: (await mapProjectRows(reloaded))[0] };
    }

    if (method === 'DELETE' && !sub) {
      await db
        .update(projects)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(projects.id, id));
      await logActivity(uid, 'delete', 'projects', String(id), 'Archived project', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      await db
        .update(projects)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(projects.id, id));
      await logActivity(uid, 'restore', 'projects', String(id), 'Restored project', ip);
      const reloaded = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
      if (reloaded.length === 0) throw new HttpError(404, 'Project not found.');
      return { status: 200, body: (await mapProjectRows(reloaded))[0] };
    }
  }

  // ---------------------------------------------------------------------------
  // SUPPLIERS
  // ---------------------------------------------------------------------------
  if (root === 'suppliers') {
    const mapSupplierRows = async (rows: Array<typeof suppliers.$inferSelect>) => {
      const mediaMap = await getMediaUrlMap(rows.map((r) => r.logoMediaId));
      return rows.map((r) => ({
        id: String(r.id),
        name: { en: r.nameEn, am: r.nameAm || r.nameEn },
        description: { en: r.descriptionEn || '', am: r.descriptionAm || '' },
        category: r.category,
        linkType: r.linkType,
        phone: r.phone,
        email: r.email || '',
        website: r.website ?? null,
        address: { en: r.addressEn || '', am: r.addressAm || '' },
        since: r.linkedSince && r.linkedSince >= 1901 ? r.linkedSince : 0,
        featured: r.isFeatured,
        logo: r.logoMediaId ? mediaMap.get(r.logoMediaId) ?? null : null,
        status: r.status === 'draft' ? 'draft' : 'published',
        createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
        updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
        deletedAt: toIso(r.deletedAt),
      }));
    };

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(suppliers).orderBy(desc(suppliers.isFeatured), asc(suppliers.nameEn))
        : await db
            .select()
            .from(suppliers)
            .where(isNull(suppliers.deletedAt))
            .orderBy(desc(suppliers.isFeatured), asc(suppliers.nameEn));
      return { status: 200, body: await mapSupplierRows(rows) };
    }

    if (method === 'GET' && idStr && sub === 'price-count') {
      const id = parseNumericId(idStr);
      const countRows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(materialPrices)
        .where(and(eq(materialPrices.supplierId, id), isNull(materialPrices.deletedAt)));
      return { status: 200, body: { count: countRows[0]?.count ?? 0 } };
    }

    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const rows = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
      if (rows.length === 0) return { status: 200, body: null };
      return { status: 200, body: (await mapSupplierRows(rows))[0] };
    }

    if (method === 'POST' && !idStr) {
      const nameEn = String(b.name?.en ?? '').trim();
      if (!nameEn) throw new HttpError(400, 'Supplier English name is required.');
      const website = validateOptionalWebsite(b.website);
      const since = normalizeSinceYear(b.since);
      const logoId = await resolveMediaId(typeof b.logo === 'string' ? b.logo : null, uid);
      const linkType = ['supplier', 'subcontractor', 'partner'].includes(b.linkType)
        ? b.linkType
        : 'supplier';

      const inserted = await db
        .insert(suppliers)
        .values({
          nameEn: truncateStr(nameEn, 180),
          nameAm: truncateStr(String(b.name?.am ?? ''), 180) || null,
          descriptionEn: String(b.description?.en ?? '').trim() || null,
          descriptionAm: String(b.description?.am ?? '').trim() || null,
          category: truncateStr(String(b.category ?? 'cement'), 60) || 'cement',
          linkType,
          phone: truncateStr(String(b.phone ?? ''), 40),
          email: truncateStr(String(b.email ?? ''), 191) || null,
          website,
          addressEn: truncateStr(String(b.address?.en ?? ''), 255) || null,
          addressAm: truncateStr(String(b.address?.am ?? ''), 255) || null,
          linkedSince: since,
          isFeatured: Boolean(b.featured),
          logoMediaId: logoId,
          status: b.status === 'draft' ? 'draft' : 'published',
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      await logActivity(uid, 'create', 'suppliers', String(inserted[0].id), `Created supplier "${nameEn}"`, ip);
      return { status: 201, body: (await mapSupplierRows(inserted))[0] };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const existing = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
      if (existing.length === 0) throw new HttpError(404, 'Supplier not found.');

      const patch: Partial<typeof suppliers.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (b.name?.en !== undefined) {
        const nen = String(b.name.en).trim();
        if (!nen) throw new HttpError(400, 'Supplier English name cannot be empty.');
        patch.nameEn = truncateStr(nen, 180);
      }
      if (b.name?.am !== undefined) patch.nameAm = truncateStr(String(b.name.am), 180) || null;
      if (b.description?.en !== undefined) patch.descriptionEn = String(b.description.en).trim() || null;
      if (b.description?.am !== undefined) patch.descriptionAm = String(b.description.am).trim() || null;
      if (b.category !== undefined) patch.category = truncateStr(String(b.category), 60);
      if (b.linkType !== undefined && ['supplier', 'subcontractor', 'partner'].includes(b.linkType)) {
        patch.linkType = b.linkType;
      }
      if (b.phone !== undefined) patch.phone = truncateStr(String(b.phone), 40);
      if (b.email !== undefined) patch.email = truncateStr(String(b.email), 191) || null;
      if ('website' in b) patch.website = validateOptionalWebsite(b.website);
      if (b.address?.en !== undefined) patch.addressEn = truncateStr(String(b.address.en), 255) || null;
      if (b.address?.am !== undefined) patch.addressAm = truncateStr(String(b.address.am), 255) || null;
      if ('since' in b) patch.linkedSince = normalizeSinceYear(b.since);
      if ('featured' in b) patch.isFeatured = Boolean(b.featured);
      if ('logo' in b) {
        patch.logoMediaId = await resolveMediaId(typeof b.logo === 'string' ? b.logo : null, uid);
      }
      if (b.status !== undefined) patch.status = b.status === 'draft' ? 'draft' : 'published';

      const updated = await db.update(suppliers).set(patch).where(eq(suppliers.id, id)).returning();
      await logActivity(uid, 'update', 'suppliers', String(id), 'Updated supplier', ip);
      return { status: 200, body: (await mapSupplierRows(updated))[0] };
    }

    if (method === 'DELETE' && !sub) {
      requireOwnerRole(actor);
      const updated = await db
        .update(suppliers)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(suppliers.id, id))
        .returning({ id: suppliers.id });
      if (updated.length === 0) throw new HttpError(404, 'Supplier not found.');
      await logActivity(uid, 'delete', 'suppliers', String(id), 'Archived supplier', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(suppliers)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(suppliers.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Supplier not found.');
      await logActivity(uid, 'restore', 'suppliers', String(id), 'Restored supplier', ip);
      return { status: 200, body: (await mapSupplierRows(updated))[0] };
    }
  }

  // ---------------------------------------------------------------------------
  // PARTNERS
  // ---------------------------------------------------------------------------
  if (root === 'partners') {
    const mapPartnerRows = async (rows: Array<typeof partners.$inferSelect>) => {
      const mediaMap = await getMediaUrlMap(rows.map((r) => r.logoMediaId));
      return rows.map((r) => ({
        id: String(r.id),
        name: { en: r.nameEn, am: r.nameAm || r.nameEn },
        description: { en: r.descriptionEn || '', am: r.descriptionAm || '' },
        specialty: r.category,
        linkType: r.linkType,
        phone: r.phone,
        email: r.email || '',
        website: r.website ?? null,
        address: { en: r.addressEn || '', am: r.addressAm || '' },
        since: r.linkedSince && r.linkedSince >= 1901 ? r.linkedSince : 0,
        featured: r.isFeatured,
        logo: r.logoMediaId ? mediaMap.get(r.logoMediaId) ?? null : null,
        status: r.status === 'draft' ? 'draft' : 'published',
        createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
        updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
        deletedAt: toIso(r.deletedAt),
      }));
    };

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(partners).orderBy(desc(partners.isFeatured), asc(partners.nameEn))
        : await db
            .select()
            .from(partners)
            .where(isNull(partners.deletedAt))
            .orderBy(desc(partners.isFeatured), asc(partners.nameEn));
      return { status: 200, body: await mapPartnerRows(rows) };
    }

    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const rows = await db.select().from(partners).where(eq(partners.id, id)).limit(1);
      if (rows.length === 0) return { status: 200, body: null };
      return { status: 200, body: (await mapPartnerRows(rows))[0] };
    }

    if (method === 'POST' && !idStr) {
      const nameEn = String(b.name?.en ?? '').trim();
      const specialty = String(b.specialty ?? '').trim();
      if (!nameEn || !specialty) {
        throw new HttpError(400, 'Partner English name and specialty are required.');
      }
      const website = validateOptionalWebsite(b.website);
      const since = normalizeSinceYear(b.since);
      const logoId = await resolveMediaId(typeof b.logo === 'string' ? b.logo : null, uid);
      const linkType = ['partner', 'subcontractor', 'consultant'].includes(b.linkType)
        ? b.linkType
        : 'partner';

      const inserted = await db
        .insert(partners)
        .values({
          nameEn: truncateStr(nameEn, 180),
          nameAm: truncateStr(String(b.name?.am ?? ''), 180) || null,
          descriptionEn: String(b.description?.en ?? '').trim() || null,
          descriptionAm: String(b.description?.am ?? '').trim() || null,
          category: truncateStr(specialty, 80),
          linkType,
          phone: truncateStr(String(b.phone ?? ''), 40),
          email: truncateStr(String(b.email ?? ''), 191) || null,
          website,
          addressEn: truncateStr(String(b.address?.en ?? ''), 255) || null,
          addressAm: truncateStr(String(b.address?.am ?? ''), 255) || null,
          linkedSince: since,
          isFeatured: Boolean(b.featured),
          logoMediaId: logoId,
          status: b.status === 'draft' ? 'draft' : 'published',
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      await logActivity(uid, 'create', 'partners', String(inserted[0].id), `Created partner "${nameEn}"`, ip);
      return { status: 201, body: (await mapPartnerRows(inserted))[0] };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const existing = await db.select().from(partners).where(eq(partners.id, id)).limit(1);
      if (existing.length === 0) throw new HttpError(404, 'Partner company not found.');

      const patch: Partial<typeof partners.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (b.name?.en !== undefined) {
        const nen = String(b.name.en).trim();
        if (!nen) throw new HttpError(400, 'Partner English name cannot be empty.');
        patch.nameEn = truncateStr(nen, 180);
      }
      if (b.name?.am !== undefined) patch.nameAm = truncateStr(String(b.name.am), 180) || null;
      if (b.description?.en !== undefined) patch.descriptionEn = String(b.description.en).trim() || null;
      if (b.description?.am !== undefined) patch.descriptionAm = String(b.description.am).trim() || null;
      if (b.specialty !== undefined) {
        const cat = String(b.specialty).trim();
        if (!cat) throw new HttpError(400, 'Partner specialty cannot be empty.');
        patch.category = truncateStr(cat, 80);
      }
      if (b.linkType !== undefined && ['partner', 'subcontractor', 'consultant'].includes(b.linkType)) {
        patch.linkType = b.linkType;
      }
      if (b.phone !== undefined) patch.phone = truncateStr(String(b.phone), 40);
      if (b.email !== undefined) patch.email = truncateStr(String(b.email), 191) || null;
      if ('website' in b) patch.website = validateOptionalWebsite(b.website);
      if (b.address?.en !== undefined) patch.addressEn = truncateStr(String(b.address.en), 255) || null;
      if (b.address?.am !== undefined) patch.addressAm = truncateStr(String(b.address.am), 255) || null;
      if ('since' in b) patch.linkedSince = normalizeSinceYear(b.since);
      if ('featured' in b) patch.isFeatured = Boolean(b.featured);
      if ('logo' in b) {
        patch.logoMediaId = await resolveMediaId(typeof b.logo === 'string' ? b.logo : null, uid);
      }
      if (b.status !== undefined) patch.status = b.status === 'draft' ? 'draft' : 'published';

      const updated = await db.update(partners).set(patch).where(eq(partners.id, id)).returning();
      await logActivity(uid, 'update', 'partners', String(id), 'Updated partner', ip);
      return { status: 200, body: (await mapPartnerRows(updated))[0] };
    }

    if (method === 'DELETE' && !sub) {
      const updated = await db
        .update(partners)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(partners.id, id))
        .returning({ id: partners.id });
      if (updated.length === 0) throw new HttpError(404, 'Partner company not found.');
      await logActivity(uid, 'delete', 'partners', String(id), 'Archived partner', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(partners)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(partners.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Partner company not found.');
      await logActivity(uid, 'restore', 'partners', String(id), 'Restored partner', ip);
      return { status: 200, body: (await mapPartnerRows(updated))[0] };
    }
  }

  // ---------------------------------------------------------------------------
  // MATERIAL CATEGORIES
  // ---------------------------------------------------------------------------
  if (root === 'material-categories') {
    const mapCat = (r: typeof materialCategories.$inferSelect) => ({
      id: String(r.id),
      slug: r.slug,
      name: { en: r.nameEn, am: r.nameAm || r.nameEn },
      icon: r.icon,
      sortOrder: r.sortOrder,
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
      updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
      deletedAt: toIso(r.deletedAt),
    });

    if (method === 'GET') {
      const rows = await db
        .select()
        .from(materialCategories)
        .where(isNull(materialCategories.deletedAt))
        .orderBy(asc(materialCategories.sortOrder), asc(materialCategories.id));
      return { status: 200, body: rows.map(mapCat) };
    }

    if (method === 'POST' && idStr === 'reorder') {
      const orderedIds = Array.isArray(b.orderedIds) ? b.orderedIds : [];
      for (let idx = 0; idx < orderedIds.length; idx += 1) {
        const rawCid = String(orderedIds[idx] ?? '');
        if (/^\d+$/.test(rawCid)) {
          await db
            .update(materialCategories)
            .set({ sortOrder: idx + 1, updatedBy: uid, updatedAt: new Date() })
            .where(eq(materialCategories.id, Number.parseInt(rawCid, 10)));
        }
      }
      const rows = await db
        .select()
        .from(materialCategories)
        .where(isNull(materialCategories.deletedAt))
        .orderBy(asc(materialCategories.sortOrder), asc(materialCategories.id));
      return { status: 200, body: rows.map(mapCat) };
    }

    if (method === 'POST' && !idStr) {
      const nameEn = String(b.name?.en ?? '').trim();
      const slug = normalizeSlug(String(b.slug ?? nameEn));
      if (!nameEn || !slug) throw new HttpError(400, 'Category English name and slug are required.');

      const inserted = await db
        .insert(materialCategories)
        .values({
          slug,
          nameEn: truncateStr(nameEn, 120),
          nameAm: truncateStr(String(b.name?.am ?? ''), 120) || null,
          icon: truncateStr(String(b.icon ?? 'Layers'), 60) || 'Layers',
          sortOrder: Number(b.sortOrder ?? 0) || 0,
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();
      return { status: 201, body: mapCat(inserted[0]) };
    }

    if (method === 'PATCH' && idStr) {
      const id = parseNumericId(idStr);
      const patch: Partial<typeof materialCategories.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (b.slug !== undefined) patch.slug = normalizeSlug(String(b.slug));
      if (b.name?.en !== undefined) patch.nameEn = truncateStr(String(b.name.en), 120);
      if (b.name?.am !== undefined) patch.nameAm = truncateStr(String(b.name.am), 120) || null;
      if (b.icon !== undefined) patch.icon = truncateStr(String(b.icon), 60);
      if (b.sortOrder !== undefined) patch.sortOrder = Number(b.sortOrder) || 0;

      const updated = await db
        .update(materialCategories)
        .set(patch)
        .where(eq(materialCategories.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Material category not found.');
      return { status: 200, body: mapCat(updated[0]) };
    }
  }

  // ---------------------------------------------------------------------------
  // MATERIALS
  // ---------------------------------------------------------------------------
  if (root === 'materials') {
    const resolveCategoryId = async (rawCategoryId: unknown): Promise<number> => {
      const str = String(rawCategoryId ?? '').trim();
      if (/^\d+$/.test(str)) {
        const n = Number.parseInt(str, 10);
        const found = await db
          .select({ id: materialCategories.id })
          .from(materialCategories)
          .where(eq(materialCategories.id, n))
          .limit(1);
        if (found.length > 0) return found[0].id;
      }
      if (str) {
        const bySlug = await db
          .select({ id: materialCategories.id })
          .from(materialCategories)
          .where(eq(materialCategories.slug, str))
          .limit(1);
        if (bySlug.length > 0) return bySlug[0].id;
      }
      const fallback = await db.select({ id: materialCategories.id }).from(materialCategories).limit(1);
      if (fallback.length === 0) throw new HttpError(400, 'No material category exists.');
      return fallback[0].id;
    };

    const mapMaterialRows = async (rows: Array<typeof materials.$inferSelect>) => {
      const mediaMap = await getMediaUrlMap(rows.map((r) => r.imageMediaId));
      return rows.map((r) => ({
        id: String(r.id),
        categoryId: String(r.categoryId),
        name: { en: r.nameEn, am: r.nameAm || r.nameEn },
        brand: r.brand,
        spec: { en: r.specEn, am: r.specAm || r.specEn },
        unit: { en: r.unitEn, am: r.unitAm || r.unitEn },
        description: { en: r.descriptionEn || '', am: r.descriptionAm || '' },
        image: r.imageMediaId ? mediaMap.get(r.imageMediaId) ?? null : null,
        imageInitials: r.imageInitials || 'MT',
        status: r.status === 'draft' ? 'draft' : 'published',
        createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
        updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
        deletedAt: toIso(r.deletedAt),
      }));
    };

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(materials).orderBy(asc(materials.id))
        : await db.select().from(materials).where(isNull(materials.deletedAt)).orderBy(asc(materials.id));
      return { status: 200, body: await mapMaterialRows(rows) };
    }

    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const rows = await db.select().from(materials).where(eq(materials.id, id)).limit(1);
      if (rows.length === 0) return { status: 200, body: null };
      return { status: 200, body: (await mapMaterialRows(rows))[0] };
    }

    if (method === 'POST' && !idStr) {
      const nameEn = String(b.name?.en ?? '').trim();
      if (!nameEn) throw new HttpError(400, 'Material English name is required.');
      const catId = await resolveCategoryId(b.categoryId);
      const imgId = await resolveMediaId(typeof b.image === 'string' ? b.image : null, uid);

      const inserted = await db
        .insert(materials)
        .values({
          categoryId: catId,
          nameEn: truncateStr(nameEn, 180),
          nameAm: truncateStr(String(b.name?.am ?? ''), 180) || null,
          brand: truncateStr(String(b.brand ?? ''), 120),
          specEn: truncateStr(String(b.spec?.en ?? ''), 180),
          specAm: truncateStr(String(b.spec?.am ?? ''), 180) || null,
          unitEn: truncateStr(String(b.unit?.en ?? ''), 40),
          unitAm: truncateStr(String(b.unit?.am ?? ''), 40) || null,
          descriptionEn: String(b.description?.en ?? '').trim() || null,
          descriptionAm: String(b.description?.am ?? '').trim() || null,
          imageInitials: truncateStr(String(b.imageInitials ?? 'MT').toUpperCase(), 4) || 'MT',
          imageMediaId: imgId,
          status: b.status === 'draft' ? 'draft' : 'published',
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      await logActivity(uid, 'create', 'materials', String(inserted[0].id), `Created material "${nameEn}"`, ip);
      return { status: 201, body: (await mapMaterialRows(inserted))[0] };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const patch: Partial<typeof materials.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (b.categoryId !== undefined) patch.categoryId = await resolveCategoryId(b.categoryId);
      if (b.name?.en !== undefined) patch.nameEn = truncateStr(String(b.name.en), 180);
      if (b.name?.am !== undefined) patch.nameAm = truncateStr(String(b.name.am), 180) || null;
      if (b.brand !== undefined) patch.brand = truncateStr(String(b.brand), 120);
      if (b.spec?.en !== undefined) patch.specEn = truncateStr(String(b.spec.en), 180);
      if (b.spec?.am !== undefined) patch.specAm = truncateStr(String(b.spec.am), 180) || null;
      if (b.unit?.en !== undefined) patch.unitEn = truncateStr(String(b.unit.en), 40);
      if (b.unit?.am !== undefined) patch.unitAm = truncateStr(String(b.unit.am), 40) || null;
      if (b.description?.en !== undefined) patch.descriptionEn = String(b.description.en).trim() || null;
      if (b.description?.am !== undefined) patch.descriptionAm = String(b.description.am).trim() || null;
      if (b.imageInitials !== undefined) {
        patch.imageInitials = truncateStr(String(b.imageInitials).toUpperCase(), 4);
      }
      if ('image' in b) {
        patch.imageMediaId = await resolveMediaId(typeof b.image === 'string' ? b.image : null, uid);
      }
      if (b.status !== undefined) patch.status = b.status === 'draft' ? 'draft' : 'published';

      const updated = await db.update(materials).set(patch).where(eq(materials.id, id)).returning();
      if (updated.length === 0) throw new HttpError(404, 'Material not found.');
      await logActivity(uid, 'update', 'materials', String(id), 'Updated material', ip);
      return { status: 200, body: (await mapMaterialRows(updated))[0] };
    }

    if (method === 'DELETE' && !sub) {
      await db
        .update(materials)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(materials.id, id));
      await logActivity(uid, 'delete', 'materials', String(id), 'Archived material', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(materials)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(materials.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Material not found.');
      await logActivity(uid, 'restore', 'materials', String(id), 'Restored material', ip);
      return { status: 200, body: (await mapMaterialRows(updated))[0] };
    }
  }

  // ---------------------------------------------------------------------------
  // PRICES
  // ---------------------------------------------------------------------------
  if (root === 'prices') {
    const mapPrice = (r: typeof materialPrices.$inferSelect) => ({
      id: String(r.id),
      materialId: String(r.materialId),
      supplierId: String(r.supplierId),
      priceETB: r.priceEtb,
      inStock: r.inStock,
      minOrder: r.minOrder,
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
      updatedAt: toIso(r.priceUpdatedAt ?? r.updatedAt) ?? new Date().toISOString(),
      deletedAt: toIso(r.deletedAt),
    });

    if (method === 'GET' && idStr === 'stale') {
      const days = Math.max(1, Number.parseInt(String(req.query.days ?? '14'), 10) || 14);
      const cutoff = new Date(Date.now() - days * 86400 * 1000);
      const [stalePriceRows, matRows, supRows] = await Promise.all([
        db
          .select()
          .from(materialPrices)
          .where(and(isNull(materialPrices.deletedAt), lt(materialPrices.priceUpdatedAt, cutoff)))
          .orderBy(asc(materialPrices.priceUpdatedAt)),
        db.select().from(materials).where(isNull(materials.deletedAt)),
        db.select().from(suppliers).where(isNull(suppliers.deletedAt)),
      ]);
      const matMap = new Map(matRows.map((m) => [m.id, m]));
      const supMap = new Map(supRows.map((s) => [s.id, s]));
      const mediaMap = await getMediaUrlMap([
        ...matRows.map((m) => m.imageMediaId),
        ...supRows.map((s) => s.logoMediaId),
      ]);

      const nowMs = Date.now();
      const result = [];
      for (const p of stalePriceRows) {
        const m = matMap.get(p.materialId);
        const s = supMap.get(p.supplierId);
        if (!m || !s) continue;
        result.push({
          price: mapPrice(p),
          material: {
            id: String(m.id),
            categoryId: String(m.categoryId),
            name: { en: m.nameEn, am: m.nameAm || m.nameEn },
            brand: m.brand,
            spec: { en: m.specEn, am: m.specAm || m.specEn },
            unit: { en: m.unitEn, am: m.unitAm || m.unitEn },
            description: { en: m.descriptionEn || '', am: m.descriptionAm || '' },
            image: m.imageMediaId ? mediaMap.get(m.imageMediaId) ?? undefined : undefined,
            imageInitials: m.imageInitials || 'MT',
            status: m.status === 'draft' ? 'draft' : 'published',
            createdAt: toIso(m.createdAt) ?? new Date().toISOString(),
            updatedAt: toIso(m.updatedAt) ?? new Date().toISOString(),
            deletedAt: toIso(m.deletedAt),
          },
          supplier: {
            id: String(s.id),
            name: { en: s.nameEn, am: s.nameAm || s.nameEn },
            description: { en: s.descriptionEn || '', am: s.descriptionAm || '' },
            category: s.category,
            linkType: s.linkType,
            phone: s.phone,
            email: s.email || '',
            website: s.website ?? undefined,
            address: { en: s.addressEn || '', am: s.addressAm || '' },
            since: s.linkedSince ?? 0,
            featured: s.isFeatured,
            logo: s.logoMediaId ? mediaMap.get(s.logoMediaId) ?? undefined : undefined,
            status: s.status === 'draft' ? 'draft' : 'published',
            createdAt: toIso(s.createdAt) ?? new Date().toISOString(),
            updatedAt: toIso(s.updatedAt) ?? new Date().toISOString(),
            deletedAt: toIso(s.deletedAt),
          },
          ageDays: Math.max(0, Math.floor((nowMs - p.priceUpdatedAt.getTime()) / 86400000)),
        });
      }
      return { status: 200, body: result };
    }

    if (method === 'GET' && idStr === 'history') {
      const matId = req.query.materialId ? parseNumericId(String(req.query.materialId)) : null;
      const supId = req.query.supplierId ? parseNumericId(String(req.query.supplierId)) : null;

      const conds = [];
      if (matId) conds.push(eq(priceHistory.materialId, matId));
      if (supId) conds.push(eq(priceHistory.supplierId, supId));

      const rows = await db
        .select()
        .from(priceHistory)
        .where(conds.length > 0 ? and(...conds) : undefined)
        .orderBy(desc(priceHistory.changedAt))
        .limit(250);

      return {
        status: 200,
        body: rows.map((r) => ({
          id: String(r.id),
          materialId: String(r.materialId),
          supplierId: String(r.supplierId),
          oldPriceETB: r.oldPrice ?? null,
          newPriceETB: r.newPrice,
          changedById: r.changedBy ? String(r.changedBy) : '',
          changedByName: actor.name,
          changedAt: toIso(r.changedAt) ?? new Date().toISOString(),
          source: r.source === 'import' ? 'csv_import' : 'manual',
        })),
      };
    }

    if (method === 'GET' && !idStr) {
      const supId = req.query.supplierId ? parseNumericId(String(req.query.supplierId)) : null;
      const rows = supId
        ? await db
            .select()
            .from(materialPrices)
            .where(and(isNull(materialPrices.deletedAt), eq(materialPrices.supplierId, supId)))
            .orderBy(desc(materialPrices.priceUpdatedAt))
        : await db
            .select()
            .from(materialPrices)
            .where(isNull(materialPrices.deletedAt))
            .orderBy(desc(materialPrices.priceUpdatedAt));
      return { status: 200, body: rows.map(mapPrice) };
    }

    if (method === 'PUT' && !idStr) {
      const matId = parseNumericId(String(b.materialId ?? ''));
      const supId = parseNumericId(String(b.supplierId ?? ''));
      const priceETB = Math.max(0, Number(b.priceETB ?? 0));
      const inStock = b.inStock !== false;
      const minOrder = Math.max(1, Number.parseInt(String(b.minOrder ?? 1), 10) || 1);

      const savedRow = await db.transaction(async (tx) => {
        const now = new Date();
        const existing = await tx
          .select()
          .from(materialPrices)
          .where(and(eq(materialPrices.materialId, matId), eq(materialPrices.supplierId, supId)))
          .limit(1);

        const oldPrice = existing.length > 0 ? existing[0].priceEtb : null;
        let row;
        if (existing.length > 0) {
          const upd = await tx
            .update(materialPrices)
            .set({
              priceEtb: priceETB,
              inStock,
              minOrder,
              priceUpdatedAt: now,
              updatedAt: now,
              updatedBy: uid,
              deletedAt: null,
            })
            .where(eq(materialPrices.id, existing[0].id))
            .returning();
          row = upd[0];
        } else {
          const ins = await tx
            .insert(materialPrices)
            .values({
              materialId: matId,
              supplierId: supId,
              priceEtb: priceETB,
              inStock,
              minOrder,
              priceUpdatedAt: now,
              createdBy: uid,
              updatedBy: uid,
            })
            .returning();
          row = ins[0];
        }

        if (oldPrice === null || Math.abs(oldPrice - priceETB) > 0.001) {
          await tx.insert(priceHistory).values({
            materialId: matId,
            supplierId: supId,
            oldPrice,
            newPrice: priceETB,
            changedBy: uid,
            source: 'manual',
          });
        }
        return row;
      });

      await logActivity(
        uid,
        'update',
        'prices',
        String(savedRow.id),
        `Updated price (${priceETB} ETB) for material #${matId}`,
        ip,
      );
      return { status: 200, body: mapPrice(savedRow) };
    }

    if (method === 'POST' && idStr === 'import-apply') {
      const supId = parseNumericId(String(b.supplierId ?? ''));
      const rowsInput = Array.isArray(b.rows) ? b.rows : [];

      const summary = await db.transaction(async (tx) => {
        let updatedCount = 0;
        let createdCount = 0;
        let skippedCount = 0;
        const now = new Date();

        for (const r of rowsInput) {
          if (r?.matchStatus !== 'matched' || !r?.materialId || r?.newPriceETB === undefined) {
            skippedCount += 1;
            continue;
          }
          const matId = parseNumericId(String(r.materialId));
          const newPrice = Math.max(0, Number(r.newPriceETB));
          const inStock = r.inStock !== false;
          const minOrder = Math.max(1, Number.parseInt(String(r.minOrder ?? 1), 10) || 1);

          const existing = await tx
            .select()
            .from(materialPrices)
            .where(and(eq(materialPrices.materialId, matId), eq(materialPrices.supplierId, supId)))
            .limit(1);

          const oldPrice = existing.length > 0 ? existing[0].priceEtb : null;
          if (existing.length > 0) {
            await tx
              .update(materialPrices)
              .set({
                priceEtb: newPrice,
                inStock,
                minOrder,
                priceUpdatedAt: now,
                updatedAt: now,
                updatedBy: uid,
                deletedAt: null,
              })
              .where(eq(materialPrices.id, existing[0].id));
            updatedCount += 1;
          } else {
            await tx.insert(materialPrices).values({
              materialId: matId,
              supplierId: supId,
              priceEtb: newPrice,
              inStock,
              minOrder,
              priceUpdatedAt: now,
              createdBy: uid,
              updatedBy: uid,
            });
            createdCount += 1;
          }

          await tx.insert(priceHistory).values({
            materialId: matId,
            supplierId: supId,
            oldPrice,
            newPrice,
            changedBy: uid,
            source: 'import',
          });
        }

        await tx.insert(priceImports).values({
          supplierId: supId,
          filename: 'csv-import.csv',
          rowsTotal: rowsInput.length,
          rowsApplied: updatedCount + createdCount,
          rowsRejected: skippedCount,
          importedBy: uid,
        });

        return { updatedCount, createdCount, skippedCount };
      });

      await logActivity(
        uid,
        'import',
        'prices',
        String(supId),
        `Imported CSV prices (${summary.updatedCount} updated, ${summary.createdCount} created)`,
        ip,
      );
      return { status: 200, body: summary };
    }
  }

  // ---------------------------------------------------------------------------
  // PROPERTIES
  // ---------------------------------------------------------------------------
  if (root === 'properties') {
    const mapPropertyRows = async (rows: Array<typeof properties.$inferSelect>) => {
      if (rows.length === 0) return [];
      const [featRows, imgRows] = await Promise.all([
        db
          .select()
          .from(propertyFeatures)
          .orderBy(asc(propertyFeatures.sortOrder), asc(propertyFeatures.id)),
        db
          .select()
          .from(propertyImages)
          .orderBy(asc(propertyImages.sortOrder), asc(propertyImages.id)),
      ]);
      const mediaMap = await getMediaUrlMap(imgRows.map((i) => i.mediaId));

      const featByPid = new Map<number, { en: string[]; am: string[] }>();
      for (const f of featRows) {
        const entry = featByPid.get(f.propertyId) ?? { en: [], am: [] };
        entry.en.push(f.featureEn);
        entry.am.push(f.featureAm || f.featureEn);
        featByPid.set(f.propertyId, entry);
      }

      const imgsByPid = new Map<number, string[]>();
      for (const im of imgRows) {
        const url = mediaMap.get(im.mediaId);
        if (!url) continue;
        const list = imgsByPid.get(im.propertyId) ?? [];
        list.push(url);
        imgsByPid.set(im.propertyId, list);
      }

      return rows.map((r) => ({
        id: String(r.id),
        title: { en: r.titleEn, am: r.titleAm || r.titleEn },
        type: r.type,
        status: r.status,
        priceETB: r.priceEtb,
        priceNegotiable: r.priceNegotiable,
        area: r.area,
        city: r.city,
        address: { en: r.addressEn, am: r.addressAm || r.addressEn },
        bedrooms: r.bedrooms,
        bathrooms: r.bathrooms,
        areaSqm: r.areaSqm,
        plotSqm: r.plotSqm ?? undefined,
        floors: r.floors,
        parking: r.parking,
        yearBuilt: r.yearBuilt ?? 0,
        finishLevel: r.finishLevel,
        finishedByMHF: r.finishedByMhf,
        features: featByPid.get(r.id) ?? { en: [], am: [] },
        description: { en: r.descriptionEn, am: r.descriptionAm || r.descriptionEn },
        images: imgsByPid.get(r.id) ?? [],
        featured: r.isFeatured,
        createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
        updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
        deletedAt: toIso(r.deletedAt),
      }));
    };

    const syncPropChildren = async (propId: number, featuresInput: unknown, imagesInput: unknown) => {
      if (featuresInput && typeof featuresInput === 'object') {
        const feats = featuresInput as { en?: string[]; am?: string[] };
        const enList = Array.isArray(feats.en) ? feats.en : [];
        const amList = Array.isArray(feats.am) ? feats.am : [];
        const count = Math.max(enList.length, amList.length);
        await db.delete(propertyFeatures).where(eq(propertyFeatures.propertyId, propId));
        for (let i = 0; i < count; i += 1) {
          const fen = String(enList[i] ?? amList[i] ?? '').trim();
          const fam = String(amList[i] ?? enList[i] ?? '').trim();
          if (!fen) continue;
          await db.insert(propertyFeatures).values({
            propertyId: propId,
            featureEn: truncateStr(fen, 180),
            featureAm: truncateStr(fam, 180),
            sortOrder: i,
          });
        }
      }
      if (Array.isArray(imagesInput)) {
        await db.delete(propertyImages).where(eq(propertyImages.propertyId, propId));
        const seen = new Set<number>();
        for (let i = 0; i < imagesInput.length; i += 1) {
          const raw = imagesInput[i];
          if (typeof raw !== 'string' || !raw.trim()) continue;
          const mid = await resolveMediaId(raw, uid);
          if (mid && !seen.has(mid)) {
            seen.add(mid);
            await db.insert(propertyImages).values({
              propertyId: propId,
              mediaId: mid,
              sortOrder: i,
            });
          }
        }
      }
    };

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(properties).orderBy(desc(properties.isFeatured), desc(properties.listedAt))
        : await db
            .select()
            .from(properties)
            .where(isNull(properties.deletedAt))
            .orderBy(desc(properties.isFeatured), desc(properties.listedAt));
      return { status: 200, body: await mapPropertyRows(rows) };
    }

    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const rows = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
      if (rows.length === 0) return { status: 200, body: null };
      return { status: 200, body: (await mapPropertyRows(rows))[0] };
    }

    if (method === 'POST' && !idStr) {
      const titleEn = String(b.title?.en ?? '').trim();
      if (!titleEn) throw new HttpError(400, 'Property English title is required.');
      const inserted = await db
        .insert(properties)
        .values({
          titleEn: truncateStr(titleEn, 220),
          titleAm: truncateStr(String(b.title?.am ?? ''), 220) || null,
          type: truncateStr(String(b.type ?? 'apartment'), 30),
          status: ['available', 'reserved', 'sold'].includes(b.status) ? b.status : 'available',
          priceEtb: Math.max(0, Number(b.priceETB ?? 0)),
          priceNegotiable: Boolean(b.priceNegotiable),
          area: truncateStr(String(b.area ?? ''), 100),
          city: truncateStr(String(b.city ?? 'Addis Ababa'), 80),
          addressEn: truncateStr(String(b.address?.en ?? ''), 255),
          addressAm: truncateStr(String(b.address?.am ?? ''), 255) || null,
          bedrooms: Math.max(0, Number.parseInt(String(b.bedrooms ?? 0), 10) || 0),
          bathrooms: Math.max(0, Number.parseInt(String(b.bathrooms ?? 0), 10) || 0),
          areaSqm: Math.max(0, Number(b.areaSqm ?? 0)),
          plotSqm: b.plotSqm ? Math.max(0, Number(b.plotSqm)) : null,
          floors: Math.max(1, Number.parseInt(String(b.floors ?? 1), 10) || 1),
          parking: Math.max(0, Number.parseInt(String(b.parking ?? 0), 10) || 0),
          yearBuilt: b.yearBuilt ? Number.parseInt(String(b.yearBuilt), 10) : null,
          finishLevel: ['basic', 'standard', 'premium'].includes(b.finishLevel)
            ? b.finishLevel
            : 'standard',
          finishedByMhf: Boolean(b.finishedByMHF),
          descriptionEn: String(b.description?.en ?? '').trim(),
          descriptionAm: String(b.description?.am ?? '').trim() || null,
          isFeatured: Boolean(b.featured),
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      await syncPropChildren(inserted[0].id, b.features, b.images);
      await logActivity(uid, 'create', 'properties', String(inserted[0].id), `Created property "${titleEn}"`, ip);
      const reloaded = await db.select().from(properties).where(eq(properties.id, inserted[0].id)).limit(1);
      return { status: 201, body: (await mapPropertyRows(reloaded))[0] };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH' && sub === 'status') {
      const status = ['available', 'reserved', 'sold'].includes(b.status) ? b.status : 'available';
      const updated = await db
        .update(properties)
        .set({ status, updatedBy: uid, updatedAt: new Date() })
        .where(eq(properties.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Property not found.');
      await logActivity(uid, 'update', 'properties', String(id), `Set property status to ${status}`, ip);
      return { status: 200, body: (await mapPropertyRows(updated))[0] };
    }

    if (method === 'PATCH' && !sub) {
      const patch: Partial<typeof properties.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (b.title?.en !== undefined) patch.titleEn = truncateStr(String(b.title.en), 220);
      if (b.title?.am !== undefined) patch.titleAm = truncateStr(String(b.title.am), 220) || null;
      if (b.type !== undefined) patch.type = truncateStr(String(b.type), 30);
      if (b.status !== undefined && ['available', 'reserved', 'sold'].includes(b.status)) {
        patch.status = b.status;
      }
      if (b.priceETB !== undefined) patch.priceEtb = Math.max(0, Number(b.priceETB));
      if ('priceNegotiable' in b) patch.priceNegotiable = Boolean(b.priceNegotiable);
      if (b.area !== undefined) patch.area = truncateStr(String(b.area), 100);
      if (b.city !== undefined) patch.city = truncateStr(String(b.city), 80);
      if (b.address?.en !== undefined) patch.addressEn = truncateStr(String(b.address.en), 255);
      if (b.address?.am !== undefined) patch.addressAm = truncateStr(String(b.address.am), 255) || null;
      if (b.bedrooms !== undefined) patch.bedrooms = Math.max(0, Number(b.bedrooms) || 0);
      if (b.bathrooms !== undefined) patch.bathrooms = Math.max(0, Number(b.bathrooms) || 0);
      if (b.areaSqm !== undefined) patch.areaSqm = Math.max(0, Number(b.areaSqm) || 0);
      if ('plotSqm' in b) patch.plotSqm = b.plotSqm ? Math.max(0, Number(b.plotSqm)) : null;
      if (b.floors !== undefined) patch.floors = Math.max(1, Number(b.floors) || 1);
      if (b.parking !== undefined) patch.parking = Math.max(0, Number(b.parking) || 0);
      if ('yearBuilt' in b) patch.yearBuilt = b.yearBuilt ? Number(b.yearBuilt) : null;
      if (b.finishLevel !== undefined && ['basic', 'standard', 'premium'].includes(b.finishLevel)) {
        patch.finishLevel = b.finishLevel;
      }
      if ('finishedByMHF' in b) patch.finishedByMhf = Boolean(b.finishedByMHF);
      if (b.description?.en !== undefined) patch.descriptionEn = String(b.description.en).trim();
      if (b.description?.am !== undefined) patch.descriptionAm = String(b.description.am).trim() || null;
      if ('featured' in b) patch.isFeatured = Boolean(b.featured);

      const updated = await db.update(properties).set(patch).where(eq(properties.id, id)).returning();
      if (updated.length === 0) throw new HttpError(404, 'Property not found.');
      await syncPropChildren(id, b.features, b.images);
      await logActivity(uid, 'update', 'properties', String(id), 'Updated property', ip);
      const reloaded = await db.select().from(properties).where(eq(properties.id, id)).limit(1);
      return { status: 200, body: (await mapPropertyRows(reloaded))[0] };
    }

    if (method === 'DELETE' && !sub) {
      await db
        .update(properties)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(properties.id, id));
      await logActivity(uid, 'delete', 'properties', String(id), 'Archived property', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(properties)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(properties.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Property not found.');
      await logActivity(uid, 'restore', 'properties', String(id), 'Restored property', ip);
      return { status: 200, body: (await mapPropertyRows(updated))[0] };
    }
  }

  // ---------------------------------------------------------------------------
  // ADS
  // ---------------------------------------------------------------------------
  if (root === 'ads') {
    const mapAdRows = async (rows: Array<typeof ads.$inferSelect>) => {
      const mediaMap = await getMediaUrlMap(rows.map((r) => r.imageMediaId));
      return rows.map((r) => ({
        id: String(r.id),
        title: { en: r.titleEn, am: r.titleAm || r.titleEn },
        body: { en: r.textEn, am: r.textAm || r.textEn },
        image: r.imageMediaId ? mediaMap.get(r.imageMediaId) ?? undefined : undefined,
        linkUrl: r.linkUrl,
        placement: r.placement,
        startDate: toIso(r.startsAt)?.slice(0, 10) ?? '',
        endDate: toIso(r.endsAt)?.slice(0, 10) ?? '',
        active: r.isActive,
        createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
        updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
        deletedAt: toIso(r.deletedAt),
      }));
    };

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(ads).orderBy(desc(ads.id))
        : await db.select().from(ads).where(isNull(ads.deletedAt)).orderBy(desc(ads.id));
      return { status: 200, body: await mapAdRows(rows) };
    }

    if (method === 'POST' && !idStr) {
      const titleEn = String(b.title?.en ?? '').trim();
      if (!titleEn) throw new HttpError(400, 'Ad English title is required.');
      const linkUrl = String(b.linkUrl ?? '/#contact').trim() || '/#contact';
      if (!isSafeLinkUrl(linkUrl, true)) throw new HttpError(400, 'Invalid destination URL.');
      const imgId = await resolveMediaId(typeof b.image === 'string' ? b.image : null, uid);

      const inserted = await db
        .insert(ads)
        .values({
          titleEn: truncateStr(titleEn, 180),
          titleAm: truncateStr(String(b.title?.am ?? ''), 180) || null,
          textEn: String(b.body?.en ?? '').trim(),
          textAm: String(b.body?.am ?? '').trim() || null,
          imageMediaId: imgId,
          linkUrl: truncateStr(linkUrl, 500),
          placement: ['home_banner', 'materials_page', 'between_sections'].includes(b.placement)
            ? b.placement
            : 'home_banner',
          startsAt: normalizeAdDate(b.startDate, false),
          endsAt: normalizeAdDate(b.endDate, true),
          isActive: b.active !== false,
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      await logActivity(uid, 'create', 'ads', String(inserted[0].id), `Created promotion "${titleEn}"`, ip);
      return { status: 201, body: (await mapAdRows(inserted))[0] };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const patch: Partial<typeof ads.$inferInsert> = { updatedBy: uid, updatedAt: new Date() };
      if (b.title?.en !== undefined) patch.titleEn = truncateStr(String(b.title.en), 180);
      if (b.title?.am !== undefined) patch.titleAm = truncateStr(String(b.title.am), 180) || null;
      if (b.body?.en !== undefined) patch.textEn = String(b.body.en).trim();
      if (b.body?.am !== undefined) patch.textAm = String(b.body.am).trim() || null;
      if (b.linkUrl !== undefined) {
        const lu = String(b.linkUrl).trim() || '/#contact';
        if (!isSafeLinkUrl(lu, true)) throw new HttpError(400, 'Invalid destination URL.');
        patch.linkUrl = truncateStr(lu, 500);
      }
      if (b.placement !== undefined) patch.placement = truncateStr(String(b.placement), 40);
      if ('startDate' in b) patch.startsAt = normalizeAdDate(b.startDate, false);
      if ('endDate' in b) patch.endsAt = normalizeAdDate(b.endDate, true);
      if ('active' in b) patch.isActive = Boolean(b.active);
      if ('image' in b) {
        patch.imageMediaId = await resolveMediaId(typeof b.image === 'string' ? b.image : null, uid);
      }

      const updated = await db.update(ads).set(patch).where(eq(ads.id, id)).returning();
      if (updated.length === 0) throw new HttpError(404, 'Promotion not found.');
      await logActivity(uid, 'update', 'ads', String(id), 'Updated promotion', ip);
      return { status: 200, body: (await mapAdRows(updated))[0] };
    }

    if (method === 'DELETE' && !sub) {
      await db
        .update(ads)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(ads.id, id));
      await logActivity(uid, 'delete', 'ads', String(id), 'Archived promotion', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(ads)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(ads.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Promotion not found.');
      await logActivity(uid, 'restore', 'ads', String(id), 'Restored promotion', ip);
      return { status: 200, body: (await mapAdRows(updated))[0] };
    }
  }

  // ---------------------------------------------------------------------------
  // SOCIAL POSTS
  // ---------------------------------------------------------------------------
  if (root === 'social-posts') {
    const validateVideoUrl = (platform: string, rawUrl: string): string => {
      const trimmed = rawUrl.trim();
      if (platform === 'direct') {
        if (
          /^\/uploads\/mhf_vid_[a-f0-9]{32}\.(mp4|webm|mov|m4v)$/i.test(trimmed) ||
          (/^https:\/\//i.test(trimmed) && isSafeLinkUrl(trimmed, false))
        ) {
          return trimmed;
        }
        throw new HttpError(
          400,
          'Direct video must be uploaded through the video uploader or use a valid https:// video URL.',
        );
      }
      if (!/^https:\/\//i.test(trimmed) || !isSafeLinkUrl(trimmed, false)) {
        throw new HttpError(400, 'Social post URL must start with https://');
      }
      return trimmed;
    };

    const mapSocialRows = async (rows: Array<typeof socialPosts.$inferSelect>) => {
      const mediaMap = await getMediaUrlMap(rows.map((r) => r.posterMediaId));
      return rows.map((r) => ({
        id: String(r.id),
        platform: r.platform,
        url: r.url,
        videoId: r.externalId ?? undefined,
        thumbnailUrl: r.posterMediaId ? mediaMap.get(r.posterMediaId) ?? undefined : undefined,
        caption: { en: r.captionEn, am: r.captionAm || r.captionEn },
        featured: r.isFeatured,
        sortOrder: r.sortOrder,
        status: r.status === 'draft' ? 'draft' : 'published',
        createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
        updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
        deletedAt: toIso(r.deletedAt),
      }));
    };

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(socialPosts).orderBy(asc(socialPosts.sortOrder), desc(socialPosts.id))
        : await db
            .select()
            .from(socialPosts)
            .where(isNull(socialPosts.deletedAt))
            .orderBy(asc(socialPosts.sortOrder), desc(socialPosts.id));
      return { status: 200, body: await mapSocialRows(rows) };
    }

    if (method === 'POST' && !idStr) {
      const platform = ['tiktok', 'youtube', 'facebook', 'direct'].includes(b.platform)
        ? b.platform
        : 'tiktok';
      const url = validateVideoUrl(platform, String(b.url ?? ''));
      const posterId = await resolveMediaId(
        typeof b.thumbnailUrl === 'string' ? b.thumbnailUrl : null,
        uid,
      );

      const inserted = await db
        .insert(socialPosts)
        .values({
          platform,
          url: truncateStr(url, 500),
          externalId: b.videoId ? truncateStr(String(b.videoId), 120) : null,
          posterMediaId: posterId,
          captionEn: truncateStr(String(b.caption?.en ?? ''), 300),
          captionAm: truncateStr(String(b.caption?.am ?? ''), 300) || null,
          isFeatured: Boolean(b.featured),
          sortOrder: Number(b.sortOrder ?? 0) || 0,
          status: b.status === 'draft' ? 'draft' : 'published',
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      await logActivity(uid, 'create', 'social', String(inserted[0].id), 'Created video post', ip);
      return { status: 201, body: (await mapSocialRows(inserted))[0] };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const existing = await db.select().from(socialPosts).where(eq(socialPosts.id, id)).limit(1);
      if (existing.length === 0) throw new HttpError(404, 'Video post not found.');
      const effectivePlatform = ['tiktok', 'youtube', 'facebook', 'direct'].includes(b.platform)
        ? b.platform
        : existing[0].platform;

      const patch: Partial<typeof socialPosts.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (['tiktok', 'youtube', 'facebook', 'direct'].includes(b.platform)) {
        patch.platform = b.platform;
      }
      if (b.url !== undefined) {
        patch.url = truncateStr(validateVideoUrl(effectivePlatform, String(b.url)), 500);
      }
      if ('videoId' in b) {
        patch.externalId = b.videoId ? truncateStr(String(b.videoId), 120) : null;
      }
      if ('thumbnailUrl' in b) {
        patch.posterMediaId = await resolveMediaId(
          typeof b.thumbnailUrl === 'string' ? b.thumbnailUrl : null,
          uid,
        );
      }
      if (b.caption?.en !== undefined) patch.captionEn = truncateStr(String(b.caption.en), 300);
      if (b.caption?.am !== undefined) patch.captionAm = truncateStr(String(b.caption.am), 300) || null;
      if ('featured' in b) patch.isFeatured = Boolean(b.featured);
      if (b.sortOrder !== undefined) patch.sortOrder = Number(b.sortOrder) || 0;
      if (b.status !== undefined) patch.status = b.status === 'draft' ? 'draft' : 'published';

      const updated = await db
        .update(socialPosts)
        .set(patch)
        .where(eq(socialPosts.id, id))
        .returning();
      await logActivity(uid, 'update', 'social', String(id), 'Updated video post', ip);
      return { status: 200, body: (await mapSocialRows(updated))[0] };
    }

    if (method === 'DELETE' && !sub) {
      await db
        .update(socialPosts)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(socialPosts.id, id));
      await logActivity(uid, 'delete', 'social', String(id), 'Archived video post', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(socialPosts)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(socialPosts.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Video post not found.');
      await logActivity(uid, 'restore', 'social', String(id), 'Restored video post', ip);
      return { status: 200, body: (await mapSocialRows(updated))[0] };
    }
  }

  // ---------------------------------------------------------------------------
  // FAQS
  // ---------------------------------------------------------------------------
  if (root === 'faqs') {
    const mapFaq = (r: typeof faqs.$inferSelect) => ({
      id: String(r.id),
      category: ['timelines', 'materials', 'payment'].includes(r.category) ? r.category : 'timelines',
      question: { en: r.questionEn, am: r.questionAm || r.questionEn },
      answer: { en: r.answerEn, am: r.answerAm || r.answerEn },
      highlight: { en: r.highlightEn || '', am: r.highlightAm || '' },
      actionType: ['none', 'contact', 'materials'].includes(r.actionType) ? r.actionType : 'none',
      sortOrder: r.sortOrder,
      status: r.isPublished ? 'published' : 'draft',
      createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
      updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
      deletedAt: toIso(r.deletedAt),
    });

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(faqs).orderBy(asc(faqs.sortOrder), asc(faqs.id))
        : await db.select().from(faqs).where(isNull(faqs.deletedAt)).orderBy(asc(faqs.sortOrder), asc(faqs.id));
      return { status: 200, body: rows.map(mapFaq) };
    }

    if (method === 'POST' && !idStr) {
      const qEn = String(b.question?.en ?? '').trim();
      const aEn = String(b.answer?.en ?? '').trim();
      if (!qEn || !aEn) throw new HttpError(400, 'English question and answer are required.');
      const qAm = String(b.question?.am ?? '').trim() || qEn;
      const aAm = String(b.answer?.am ?? '').trim() || aEn;

      const inserted = await db
        .insert(faqs)
        .values({
          category: ['timelines', 'materials', 'payment'].includes(b.category) ? b.category : 'timelines',
          questionEn: truncateStr(qEn, 500),
          questionAm: truncateStr(qAm, 500),
          answerEn: aEn,
          answerAm: aAm,
          highlightEn: truncateStr(String(b.highlight?.en ?? ''), 300),
          highlightAm: truncateStr(String(b.highlight?.am ?? ''), 300),
          actionType: ['none', 'contact', 'materials'].includes(b.actionType) ? b.actionType : 'none',
          sortOrder: Number(b.sortOrder ?? 0) || 0,
          isPublished: b.status !== 'draft',
          createdBy: uid,
          updatedBy: uid,
        })
        .returning();

      await logActivity(uid, 'create', 'faqs', String(inserted[0].id), 'Created FAQ item', ip);
      return { status: 201, body: mapFaq(inserted[0]) };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const patch: Partial<typeof faqs.$inferInsert> = { updatedBy: uid, updatedAt: new Date() };
      if (['timelines', 'materials', 'payment'].includes(b.category)) patch.category = b.category;
      if (['none', 'contact', 'materials'].includes(b.actionType)) patch.actionType = b.actionType;
      if (b.question?.en !== undefined) {
        const qEn = String(b.question.en).trim();
        if (!qEn) throw new HttpError(400, 'English question cannot be empty.');
        patch.questionEn = truncateStr(qEn, 500);
      }
      if (b.question?.am !== undefined) patch.questionAm = truncateStr(String(b.question.am), 500);
      if (b.answer?.en !== undefined) {
        const aEn = String(b.answer.en).trim();
        if (!aEn) throw new HttpError(400, 'English answer cannot be empty.');
        patch.answerEn = aEn;
      }
      if (b.answer?.am !== undefined) patch.answerAm = String(b.answer.am).trim();
      if (b.highlight?.en !== undefined) patch.highlightEn = truncateStr(String(b.highlight.en), 300);
      if (b.highlight?.am !== undefined) patch.highlightAm = truncateStr(String(b.highlight.am), 300);
      if (b.sortOrder !== undefined) patch.sortOrder = Number(b.sortOrder) || 0;
      if (b.status !== undefined) patch.isPublished = b.status !== 'draft';

      const updated = await db.update(faqs).set(patch).where(eq(faqs.id, id)).returning();
      if (updated.length === 0) throw new HttpError(404, 'FAQ item not found.');
      await logActivity(uid, 'update', 'faqs', String(id), 'Updated FAQ item', ip);
      return { status: 200, body: mapFaq(updated[0]) };
    }

    if (method === 'DELETE' && !sub) {
      await db
        .update(faqs)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(faqs.id, id));
      await logActivity(uid, 'delete', 'faqs', String(id), 'Archived FAQ item', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(faqs)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(faqs.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'FAQ item not found.');
      await logActivity(uid, 'restore', 'faqs', String(id), 'Restored FAQ item', ip);
      return { status: 200, body: mapFaq(updated[0]) };
    }
  }

  // ---------------------------------------------------------------------------
  // ESTIMATOR CONFIG
  // ---------------------------------------------------------------------------
  if (root === 'estimator-config') {
    const readFullConfig = async () => {
      const [tradeRows, recipeRows, matRows, settingRows] = await Promise.all([
        db
          .select()
          .from(estimatorTrades)
          .where(isNull(estimatorTrades.deletedAt))
          .orderBy(asc(estimatorTrades.sortOrder), asc(estimatorTrades.id)),
        db
          .select()
          .from(estimatorTradeMaterials)
          .orderBy(asc(estimatorTradeMaterials.sortOrder), asc(estimatorTradeMaterials.id)),
        db.select().from(materials).where(isNull(materials.deletedAt)),
        db.select().from(settings).where(isNull(settings.deletedAt)),
      ]);

      const matMap = new Map(matRows.map((m) => [m.id, m]));
      const recByTrade = new Map<number, typeof recipeRows>();
      for (const r of recipeRows) {
        const list = recByTrade.get(r.estimatorTradeId) ?? [];
        list.push(r);
        recByTrade.set(r.estimatorTradeId, list);
      }

      const sMap = new Map(settingRows.map((s) => [s.settingKey, s.settingValue ?? '']));
      let propertyMultipliers = DEFAULT_ESTIMATOR_CONFIG.propertyMultipliers;
      let tierMultipliers = DEFAULT_ESTIMATOR_CONFIG.tierMultipliers;
      try {
        if (sMap.get('estimator_property_multipliers')) {
          propertyMultipliers = JSON.parse(sMap.get('estimator_property_multipliers')!);
        }
      } catch {
        // default
      }
      try {
        if (sMap.get('estimator_tier_multipliers')) {
          tierMultipliers = JSON.parse(sMap.get('estimator_tier_multipliers')!);
        }
      } catch {
        // default
      }

      return {
        trades: tradeRows.map((t) => ({
          id: t.tradeKey,
          labelEn: t.labelEn,
          labelAm: t.labelAm,
          laborMinPerDay: t.laborMinPerDay,
          laborMaxPerDay: t.laborMaxPerDay,
          baseDays: t.baseDays,
          crewSize: t.crewSize,
          laborMinPerSqm: t.laborMinPerSqm,
          laborMaxPerSqm: t.laborMaxPerSqm,
          laborBillingMode: t.laborBillingMode === 'per_sqm' ? 'per_sqm' : 'per_day',
          active: t.isActive,
          sortOrder: t.sortOrder,
          materials: (recByTrade.get(t.id) ?? []).map((rec) => {
            const m = rec.materialId ? matMap.get(rec.materialId) : undefined;
            return {
              materialId: rec.materialId ? String(rec.materialId) : '',
              categoryFallback: rec.categoryFallback || 'cement',
              unitsPerSqm: rec.unitsPerSqm,
              labelEn: m?.nameEn ?? '',
              labelAm: m?.nameAm ?? m?.nameEn ?? '',
            };
          }),
        })),
        propertyMultipliers,
        tierMultipliers,
        updatedAt: new Date().toISOString(),
      };
    };

    if (method === 'GET' && !idStr) {
      return { status: 200, body: await readFullConfig() };
    }

    if (method === 'PUT' && !idStr) {
      requireOwnerRole(actor);
      const tradesInput = Array.isArray(b.trades) ? b.trades : [];
      if (tradesInput.length === 0) {
        throw new HttpError(400, 'At least one estimator trade configuration is required.');
      }

      await db.transaction(async (tx) => {
        const now = new Date();
        for (let idx = 0; idx < tradesInput.length; idx += 1) {
          const t = tradesInput[idx];
          const tradeKey = truncateStr(String(t.id ?? ''), 100);
          const labelEn = truncateStr(String(t.labelEn ?? tradeKey), 160);
          const labelAm = truncateStr(String(t.labelAm ?? labelEn), 160);
          if (!tradeKey || !labelEn) {
            throw new HttpError(400, 'Every estimator trade must have an ID and English label.');
          }
          const lMinD = Math.max(0, Number(t.laborMinPerDay ?? 600));
          const lMaxD = Math.max(lMinD, Number(t.laborMaxPerDay ?? Math.max(lMinD, 1000)));
          const lMinS = Math.max(0, Number(t.laborMinPerSqm ?? 500));
          const lMaxS = Math.max(lMinS, Number(t.laborMaxPerSqm ?? Math.max(lMinS, 800)));

          const upserted = await tx
            .insert(estimatorTrades)
            .values({
              tradeKey,
              labelEn,
              labelAm,
              laborMinPerDay: lMinD,
              laborMaxPerDay: lMaxD,
              baseDays: Math.max(1, Math.min(365, Math.round(Number(t.baseDays ?? 10)))),
              crewSize: Math.max(1, Math.min(50, Math.round(Number(t.crewSize ?? 3)))),
              laborMinPerSqm: lMinS,
              laborMaxPerSqm: lMaxS,
              laborBillingMode: t.laborBillingMode === 'per_sqm' ? 'per_sqm' : 'per_day',
              sortOrder: t.sortOrder !== undefined ? Number(t.sortOrder) : idx + 1,
              isActive: t.active !== false,
              deletedAt: null,
              createdBy: uid,
              updatedBy: uid,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: estimatorTrades.tradeKey,
              set: {
                labelEn,
                labelAm,
                laborMinPerDay: lMinD,
                laborMaxPerDay: lMaxD,
                baseDays: Math.max(1, Math.min(365, Math.round(Number(t.baseDays ?? 10)))),
                crewSize: Math.max(1, Math.min(50, Math.round(Number(t.crewSize ?? 3)))),
                laborMinPerSqm: lMinS,
                laborMaxPerSqm: lMaxS,
                laborBillingMode: t.laborBillingMode === 'per_sqm' ? 'per_sqm' : 'per_day',
                sortOrder: t.sortOrder !== undefined ? Number(t.sortOrder) : idx + 1,
                isActive: t.active !== false,
                deletedAt: null,
                updatedBy: uid,
                updatedAt: now,
              },
            })
            .returning({ id: estimatorTrades.id });

          const tradeId = upserted[0].id;
          await tx
            .delete(estimatorTradeMaterials)
            .where(eq(estimatorTradeMaterials.estimatorTradeId, tradeId));

          const recipes = Array.isArray(t.materials) ? t.materials : [];
          for (let rIdx = 0; rIdx < recipes.length; rIdx += 1) {
            const rec = recipes[rIdx];
            let matId: number | null = null;
            if (rec?.materialId && /^\d+$/.test(String(rec.materialId))) {
              const cand = Number.parseInt(String(rec.materialId), 10);
              const found = await tx
                .select({ id: materials.id })
                .from(materials)
                .where(eq(materials.id, cand))
                .limit(1);
              if (found.length > 0) matId = cand;
            }
            await tx.insert(estimatorTradeMaterials).values({
              estimatorTradeId: tradeId,
              materialId: matId,
              categoryFallback: truncateStr(String(rec?.categoryFallback ?? 'cement'), 40),
              unitsPerSqm: Math.max(0, Number(rec?.unitsPerSqm ?? 1)),
              sortOrder: rIdx + 1,
            });
          }
        }

        const upsertSetting = async (key: string, val: string) => {
          await tx
            .insert(settings)
            .values({
              settingKey: key,
              settingValue: val,
              settingGroup: 'estimator',
              createdBy: uid,
              updatedBy: uid,
              updatedAt: now,
            })
            .onConflictDoUpdate({
              target: settings.settingKey,
              set: { settingValue: val, deletedAt: null, updatedBy: uid, updatedAt: now },
            });
        };

        if (Array.isArray(b.propertyMultipliers)) {
          await upsertSetting('estimator_property_multipliers', JSON.stringify(b.propertyMultipliers));
        }
        if (Array.isArray(b.tierMultipliers)) {
          await upsertSetting('estimator_tier_multipliers', JSON.stringify(b.tierMultipliers));
        }
      });

      await logActivity(uid, 'setting', 'estimator', 'estimator-config', 'Updated estimator rates and recipes', ip);
      return { status: 200, body: await readFullConfig() };
    }
  }

  return null;
}
