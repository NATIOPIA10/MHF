import crypto from 'node:crypto';
import type { Request } from 'express';
import { and, asc, desc, eq, getTableColumns, inArray, isNull, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  activityLog,
  ads,
  companyProfile,
  estimatorTradeMaterials,
  estimatorTrades,
  faqs,
  inquiries,
  inquiryNotes,
  inquiryTrades,
  materialCategories,
  materialPrices,
  materials,
  media,
  notificationLog,
  partners,
  priceHistory,
  priceImports,
  projectImages,
  projects,
  properties,
  propertyFeatures,
  propertyImages,
  services,
  settings,
  socialPosts,
  suppliers,
  teamMembers,
  users,
} from '../db/schema.ts';
import {
  ensureDatabaseSeeded,
  seedCompanyBaseline,
  syncPostgresSequences,
} from '../db/seed.ts';
import { restorePreviewSnapshotTx } from './previewRestore.ts';
import {
  authenticateBearerHeader,
  HttpError,
  requireAdminActor,
  requireOwnerRole,
  type AdminActor,
} from '../middleware/auth.ts';
import {
  checkRateLimit,
  getClientIp,
  getMediaUrlMap,
  logActivity,
  parseNumericId,
  resolveMediaId,
  toIso,
  truncateStr,
} from './helpers.ts';

function isAdLiveNow(ad: typeof ads.$inferSelect, nowMs: number): boolean {
  if (!ad.isActive || ad.deletedAt !== null) return false;
  if (ad.startsAt && ad.startsAt.getTime() > nowMs) return false;
  if (ad.endsAt && ad.endsAt.getTime() < nowMs) return false;
  return true;
}

async function loadSiteSettingsPayload(): Promise<Record<string, any>> {
  const [sRows, profRows, tmRows] = await Promise.all([
    db.select().from(settings).where(isNull(settings.deletedAt)),
    db.select().from(companyProfile).where(isNull(companyProfile.deletedAt)).limit(1),
    db
      .select()
      .from(teamMembers)
      .where(isNull(teamMembers.deletedAt))
      .orderBy(asc(teamMembers.sortOrder), asc(teamMembers.id)),
  ]);

  const sMap = new Map<string, string>();
  let latestSettingUpdate: Date | null = null;
  for (const row of sRows) {
    sMap.set(row.settingKey, (row.settingValue ?? '').trim());
    if (!latestSettingUpdate || row.updatedAt > latestSettingUpdate) {
      latestSettingUpdate = row.updatedAt;
    }
  }

  const prof = profRows[0];
  const brandLogoSetting = sMap.get('brand_logo') || '';
  const brandLogoNum = /^\d+$/.test(brandLogoSetting) ? Number(brandLogoSetting) : null;
  const mediaMap = await getMediaUrlMap([
    prof?.logoMediaId,
    brandLogoNum,
    ...tmRows.map((t) => t.photoId),
  ]);

  const logoUrl =
    (prof?.logoMediaId ? mediaMap.get(prof.logoMediaId) : undefined) ??
    (brandLogoNum ? mediaMap.get(brandLogoNum) : undefined) ??
    (brandLogoSetting && !brandLogoNum ? brandLogoSetting : undefined);

  const platforms = ['tiktok', 'telegram', 'instagram', 'facebook', 'youtube'] as const;
  const socialLinks = platforms.map((plt) => ({
    id: plt,
    enabled: (sMap.get(`social_${plt}_enabled`) ?? '1') === '1',
    url: sMap.get(`social_${plt}_url`) || '',
  }));

  return {
    phone: sMap.get('contact_phone') || '',
    email: sMap.get('contact_email') || '',
    address: {
      en: sMap.get('office_address_en') || '',
      am: sMap.get('office_address_am') || '',
    },
    workingHours: {
      en: sMap.get('working_hours_en') || '',
      am: sMap.get('working_hours_am') || '',
    },
    heroHeadline: {
      en: sMap.get('hero_headline_en') || 'Modern Home Finishing',
      am: sMap.get('hero_headline_am') || 'ሞደርን ሆም ፊኒሺንግ',
    },
    heroSubtitle: {
      en: sMap.get('hero_subtitle_en') || '',
      am: sMap.get('hero_subtitle_am') || '',
    },
    licenseName: sMap.get('license_name') || '',
    establishedEc: sMap.get('established_ec') || '',
    logo: logoUrl,
    socialLinks,
    companyProfile: {
      story: { en: prof?.storyEn || '', am: prof?.storyAm || '' },
      mission: { en: prof?.missionEn || '', am: prof?.missionAm || '' },
      vision: { en: prof?.visionEn || '', am: prof?.visionAm || '' },
      yearsExperience: prof?.yearsExperience ?? 18,
      stats: [
        {
          id: 'years',
          value: `${prof?.yearsExperience ?? 18}+`,
          label: { en: 'Years Experience', am: 'የሥራ ልምድ ዓመታት' },
        },
        {
          id: 'projects',
          value: String(prof?.projectsCompleted ?? 120),
          label: { en: 'Projects Completed', am: 'የተጠናቀቁ ፕሮጀክቶች' },
        },
        {
          id: 'clients',
          value: String(prof?.happyClients ?? 110),
          label: { en: 'Happy Clients', am: 'ደስተኛ ደንበኞች' },
        },
      ],
      team: tmRows.map((tm) => ({
        id: String(tm.id),
        name: { en: tm.name, am: tm.name },
        role: { en: tm.roleEn, am: tm.roleAm || tm.roleEn },
        photo: tm.photoId ? mediaMap.get(tm.photoId) ?? undefined : undefined,
      })),
      values: [
        {
          id: 'quality',
          title: {
            en: sMap.get('value_quality_title_en') || 'High Quality',
            am: sMap.get('value_quality_title_am') || 'ከፍተኛ ጥራት',
          },
          description: {
            en: sMap.get('value_quality_desc_en') || '',
            am: sMap.get('value_quality_desc_am') || '',
          },
        },
        {
          id: 'punctuality',
          title: {
            en: sMap.get('value_punctuality_title_en') || 'Punctuality',
            am: sMap.get('value_punctuality_title_am') || 'ሰዓት አክባሪነት',
          },
          description: {
            en: sMap.get('value_punctuality_desc_en') || '',
            am: sMap.get('value_punctuality_desc_am') || '',
          },
        },
      ],
      trackRecord: {
        en: sMap.get('track_record_en') || '',
        am: sMap.get('track_record_am') || '',
      },
      realEstateProjects: sMap.get('real_estate_projects') || '',
      addisAreas: sMap.get('addis_areas') || '',
      regionalCities: sMap.get('regional_cities') || '',
    },
    notifications: {
      alertRecipientEmail: sMap.get('alert_recipient_email') || '',
      fromMailboxName: sMap.get('alert_from_name') || 'Modern Home Finishing',
    },
    updatedAt:
      toIso(prof?.updatedAt ?? latestSettingUpdate) ?? new Date().toISOString(),
  };
}

async function mapInquiryRows(rows: Array<typeof inquiries.$inferSelect>) {
  if (rows.length === 0) return [];
  const inqIds = rows.map((r) => r.id);

  const [tradeRows, noteRows, matRows, supRows, propRows, userRows] = await Promise.all([
    db.select().from(inquiryTrades).where(inArray(inquiryTrades.inquiryId, inqIds)),
    db
      .select()
      .from(inquiryNotes)
      .where(inArray(inquiryNotes.inquiryId, inqIds))
      .orderBy(asc(inquiryNotes.createdAt), asc(inquiryNotes.id)),
    db.select({ id: materials.id, nameEn: materials.nameEn }).from(materials),
    db.select({ id: suppliers.id, nameEn: suppliers.nameEn }).from(suppliers),
    db.select({ id: properties.id, titleEn: properties.titleEn }).from(properties),
    db.select({ id: users.id, name: users.name }).from(users),
  ]);

  const tradesByInq = new Map<number, string[]>();
  for (const t of tradeRows) {
    const arr = tradesByInq.get(t.inquiryId) ?? [];
    arr.push(t.trade);
    tradesByInq.set(t.inquiryId, arr);
  }

  const userNameMap = new Map(userRows.map((u) => [u.id, u.name]));
  const notesByInq = new Map<number, Array<Record<string, any>>>();
  for (const n of noteRows) {
    const arr = notesByInq.get(n.inquiryId) ?? [];
    arr.push({
      id: String(n.id),
      authorId: n.userId ? String(n.userId) : 'system',
      authorName: (n.userId && userNameMap.get(n.userId)) || 'Admin Staff',
      text: n.note,
      createdAt: toIso(n.createdAt) ?? new Date().toISOString(),
    });
    notesByInq.set(n.inquiryId, arr);
  }

  const matNameMap = new Map(matRows.map((m) => [m.id, m.nameEn]));
  const supNameMap = new Map(supRows.map((s) => [s.id, s.nameEn]));
  const propTitleMap = new Map(propRows.map((p) => [p.id, p.titleEn]));

  return rows.map((r) => ({
    id: String(r.id),
    referenceCode: r.referenceCode,
    type: r.type,
    status: r.status,
    read: r.isRead,
    customerName: r.customerName,
    phone: r.phone,
    email: r.email || '',
    trades: tradesByInq.get(r.id) ?? [],
    propertyType: r.propertyType || 'Apartment',
    areaSqm: r.areaSqm ?? undefined,
    message: r.message,
    materialId: r.materialId ? String(r.materialId) : undefined,
    materialName: r.materialId ? matNameMap.get(r.materialId) : undefined,
    supplierId: r.supplierId ? String(r.supplierId) : undefined,
    supplierName: r.supplierId ? supNameMap.get(r.supplierId) : undefined,
    quotedPriceETB: r.quotedPrice ?? undefined,
    propertyId: r.propertyId ? String(r.propertyId) : undefined,
    propertyTitle: r.propertyId ? propTitleMap.get(r.propertyId) : undefined,
    notes: notesByInq.get(r.id) ?? [],
    createdAt: toIso(r.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
    deletedAt: toIso(r.deletedAt),
  }));
}

export async function handleOpsRoute(
  req: Request,
  root: string,
  idStr: string | null,
  sub: string | null,
): Promise<{ status: number; body: unknown } | null> {
  const opsRoots = new Set([
    'auth',
    'dashboard',
    'inquiries',
    'notifications',
    'activity',
    'settings',
    'users',
    'system',
  ]);

  if (!opsRoots.has(root)) {
    return null;
  }

  await ensureDatabaseSeeded();
  const method = req.method.toUpperCase();
  const ip = getClientIp(req);
  const b = (req.body ?? {}) as Record<string, any>;

  // ---------------------------------------------------------------------------
  // AUTH (/auth/me, /auth/logout)
  // ---------------------------------------------------------------------------
  if (root === 'auth') {
    if (idStr === 'me' && method === 'GET') {
      try {
        const actor = await authenticateBearerHeader(req.headers.authorization);
        if (!actor) {
          return { status: 200, body: { user: null } };
        }
        return {
          status: 200,
          body: {
            user: {
              id: actor.idStr,
              name: actor.name,
              email: actor.email,
              role: actor.role,
              active: actor.active,
              lastLoginAt: actor.lastLoginAt,
              createdAt: actor.createdAt,
              updatedAt: actor.updatedAt,
            },
          },
        };
      } catch (err) {
        if (err instanceof HttpError) {
          if (err.status === 401) {
            return { status: 200, body: { user: null } };
          }
          throw err;
        }
        throw err;
      }
    }

    if (idStr === 'logout' && method === 'POST') {
      const actor = await authenticateBearerHeader(req.headers.authorization).catch(() => null);
      if (actor) {
        await logActivity(actor.id, 'logout', 'auth', actor.idStr, 'Signed out of admin portal', ip);
      }
      return { status: 200, body: { ok: true } };
    }

    throw new HttpError(400, 'Please use Google Sign-In to authenticate.');
  }

  // ---------------------------------------------------------------------------
  // PUBLIC OR ADMIN POST /inquiries
  // ---------------------------------------------------------------------------
  if (root === 'inquiries' && method === 'POST' && !idStr) {
    const optionalActor = await authenticateBearerHeader(req.headers.authorization).catch(() => null);
    if (!optionalActor) {
      const allowed = await checkRateLimit(`inq:${ip}`, 15, 3600);
      if (!allowed) {
        throw new HttpError(429, 'Too many inquiry requests submitted recently. Please try again later.');
      }
    }

    const customerName = String(b.customerName ?? '').trim();
    const phone = String(b.phone ?? '').trim();
    const email = String(b.email ?? '').trim();
    const message = String(b.message ?? '').trim();

    if (!customerName || !phone || !message) {
      throw new HttpError(400, 'Customer name, phone number, and message are required.');
    }

    const type = ['quote', 'material_price', 'property', 'general'].includes(b.type)
      ? b.type
      : 'quote';
    const status =
      optionalActor && ['new', 'contacted', 'quoted', 'won', 'closed'].includes(b.status)
        ? b.status
        : 'new';

    const parseOptionalFk = (raw: unknown): number | null =>
      raw && /^\d+$/.test(String(raw)) ? Number.parseInt(String(raw), 10) : null;

    const matId = parseOptionalFk(b.materialId);
    const supId = parseOptionalFk(b.supplierId);
    const propId = parseOptionalFk(b.propertyId);

    const createdInq = await db.transaction(async (tx) => {
      const yr = new Date().getFullYear();
      const randSuffix = crypto.randomInt(1000, 9999);
      const countRes = await tx.select({ count: sql<number>`count(*)::int` }).from(inquiries);
      const nextNum = (countRes[0]?.count ?? 0) + 1;
      const referenceCode = `MF-${yr}-${String(nextNum).padStart(4, '0')}`;

      let finalRef = referenceCode;
      const dup = await tx
        .select({ id: inquiries.id })
        .from(inquiries)
        .where(eq(inquiries.referenceCode, finalRef))
        .limit(1);
      if (dup.length > 0) {
        finalRef = `MF-${yr}-${String(nextNum).padStart(4, '0')}-${randSuffix}`;
      }

      const inserted = await tx
        .insert(inquiries)
        .values({
          referenceCode: finalRef,
          type,
          status,
          isRead: optionalActor ? Boolean(b.read) : false,
          customerName: truncateStr(customerName, 160),
          phone: truncateStr(phone, 40),
          email: email ? truncateStr(email, 191) : null,
          propertyType: b.propertyType ? truncateStr(String(b.propertyType), 80) : null,
          areaSqm: b.areaSqm ? truncateStr(String(b.areaSqm), 40) : null,
          message,
          materialId: matId,
          supplierId: supId,
          quotedPrice:
            b.quotedPriceETB !== undefined && b.quotedPriceETB !== null
              ? Number(b.quotedPriceETB)
              : null,
          propertyId: propId,
          sourcePage: b.sourcePage ? truncateStr(String(b.sourcePage), 191) : null,
          ipAddress: ip,
          createdBy: optionalActor?.id ?? null,
          updatedBy: optionalActor?.id ?? null,
        })
        .returning();

      const inqRow = inserted[0];
      const tradesList = Array.isArray(b.trades) ? b.trades : [];
      const seenTrades = new Set<string>();
      for (const tr of tradesList) {
        const cleanTr = truncateStr(String(tr ?? ''), 80);
        if (cleanTr && !seenTrades.has(cleanTr)) {
          seenTrades.add(cleanTr);
          await tx
            .insert(inquiryTrades)
            .values({ inquiryId: inqRow.id, trade: cleanTr })
            .onConflictDoNothing();
        }
      }

      const recipientSetting = await tx
        .select({ value: settings.settingValue })
        .from(settings)
        .where(eq(settings.settingKey, 'alert_recipient_email'))
        .limit(1);
      const alertTo = recipientSetting[0]?.value?.trim() || 'Modernhomefinishing27@gmail.com';

      await tx.insert(notificationLog).values({
        inquiryId: inqRow.id,
        toEmail: truncateStr(alertTo, 191),
        subject: truncateStr(`[New ${type}] ${customerName} (${finalRef})`, 255),
        status: 'sent',
      });

      return inqRow;
    });

    if (optionalActor) {
      await logActivity(
        optionalActor.id,
        'create',
        'inquiries',
        String(createdInq.id),
        `Created inquiry ${createdInq.referenceCode}`,
        ip,
      );
    }

    const mapped = (await mapInquiryRows([createdInq]))[0];
    return { status: 201, body: mapped };
  }

  // All remaining routes require verified Firebase admin authentication
  const actor: AdminActor = await requireAdminActor(req);
  const uid = actor.id;

  // ---------------------------------------------------------------------------
  // DASHBOARD
  // ---------------------------------------------------------------------------
  if (root === 'dashboard' && method === 'GET') {
    const staleDays = Math.max(1, Number.parseInt(String(req.query.staleDays ?? '14'), 10) || 14);
    const nowMs = Date.now();

    const [
      inqRows,
      propRows,
      projRows,
      matRows,
      supRows,
      ptrRows,
      socRows,
      priceRows,
      adRows,
      profRows,
      actRows,
      userRows,
    ] = await Promise.all([
      db.select().from(inquiries).where(isNull(inquiries.deletedAt)).orderBy(desc(inquiries.createdAt)),
      db.select().from(properties).where(isNull(properties.deletedAt)),
      db.select().from(projects).where(isNull(projects.deletedAt)),
      db.select().from(materials).where(isNull(materials.deletedAt)),
      db.select().from(suppliers).where(isNull(suppliers.deletedAt)),
      db.select().from(partners).where(isNull(partners.deletedAt)),
      db.select().from(socialPosts).where(isNull(socialPosts.deletedAt)),
      db.select().from(materialPrices).where(isNull(materialPrices.deletedAt)),
      db.select().from(ads).where(isNull(ads.deletedAt)),
      db.select().from(companyProfile).where(isNull(companyProfile.deletedAt)).limit(1),
      db.select().from(activityLog).orderBy(desc(activityLog.createdAt)).limit(8),
      db.select({ id: users.id, name: users.name, role: users.role }).from(users),
    ]);

    const newInquiriesCount = inqRows.filter((i) => i.status === 'new').length;
    const unreadInquiriesCount = inqRows.filter((i) => !i.isRead).length;
    const unansweredOver24hCount = inqRows.filter(
      (i) => i.status === 'new' && nowMs - i.createdAt.getTime() > 24 * 3600 * 1000,
    ).length;

    const inquiriesByStatus = {
      new: newInquiriesCount,
      contacted: inqRows.filter((i) => i.status === 'contacted').length,
      quoted: inqRows.filter((i) => i.status === 'quoted').length,
      won: inqRows.filter((i) => i.status === 'won').length,
      closed: inqRows.filter((i) => i.status === 'closed').length,
    };

    const inquiriesByType = {
      quote: inqRows.filter((i) => i.type === 'quote').length,
      property: inqRows.filter((i) => i.type === 'property').length,
      material_price: inqRows.filter((i) => i.type === 'material_price').length,
      general: inqRows.filter((i) => i.type === 'general').length,
    };

    const availablePropertiesCount = propRows.filter((p) => p.status === 'available').length;
    const reservedPropertiesCount = propRows.filter((p) => p.status === 'reserved').length;
    const soldPropertiesCount = propRows.filter((p) => p.status === 'sold').length;
    const activeListingsCount = availablePropertiesCount + reservedPropertiesCount;
    const activePropertyPortfolioETB = propRows
      .filter((p) => p.status === 'available' || p.status === 'reserved')
      .reduce((sum, p) => sum + (Number.isFinite(p.priceEtb) ? p.priceEtb : 0), 0);

    const activeMatIds = new Set(matRows.map((m) => m.id));
    const activeSupIds = new Set(supRows.map((s) => s.id));
    const validPrices = priceRows.filter(
      (p) => activeMatIds.has(p.materialId) && activeSupIds.has(p.supplierId),
    );
    const stalePricesCount = validPrices.filter(
      (p) => Math.floor((nowMs - p.priceUpdatedAt.getTime()) / 86400000) >= staleDays,
    ).length;

    const weeklyBuckets = [
      { label: 'W-5', min: 35, max: 42 },
      { label: 'W-4', min: 28, max: 35 },
      { label: 'W-3', min: 21, max: 28 },
      { label: 'W-2', min: 14, max: 21 },
      { label: 'Last wk', min: 7, max: 14 },
      { label: 'This wk', min: 0, max: 7 },
    ];
    const weeklyInquiries = weeklyBuckets.map((bkt) => ({
      label: bkt.label,
      count: inqRows.filter((i) => {
        const ageDays = (nowMs - i.createdAt.getTime()) / 86400000;
        return ageDays >= bkt.min && ageDays < bkt.max;
      }).length,
    }));

    const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    const dailyInquiries = Array.from({ length: 7 }, (_, idx) => {
      const offset = 6 - idx;
      const dayStart = new Date(nowMs);
      dayStart.setHours(0, 0, 0, 0);
      dayStart.setDate(dayStart.getDate() - offset);
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);
      const count = inqRows.filter((i) => {
        const ts = i.createdAt.getTime();
        return ts >= dayStart.getTime() && ts < dayEnd.getTime();
      }).length;
      return { label: monthFmt.format(dayStart), count };
    });

    const userMap = new Map(userRows.map((u) => [u.id, u]));
    const latestInquiries = await mapInquiryRows(inqRows.slice(0, 5));
    const recentActivity = actRows.map((a) => {
      const u = a.userId ? userMap.get(a.userId) : undefined;
      return {
        id: String(a.id),
        actorId: a.userId ? String(a.userId) : 'system',
        actorName: u?.name ?? 'System',
        actorRole: u?.role === 'owner' ? 'owner' : 'editor',
        action: a.action === 'setting' ? 'setting_change' : a.action,
        module: a.module,
        targetId: a.recordId ?? '',
        summary: a.summary,
        createdAt: toIso(a.createdAt) ?? new Date().toISOString(),
      };
    });

    const prof = profRows[0];
    return {
      status: 200,
      body: {
        newInquiriesCount,
        unreadInquiriesCount,
        unansweredOver24hCount,
        totalInquiriesCount: inqRows.length,
        inquiriesByStatus,
        inquiriesByType,
        activeListingsCount,
        availablePropertiesCount,
        reservedPropertiesCount,
        soldPropertiesCount,
        activePropertyPortfolioETB,
        publishedProjectsCount: projRows.filter((p) => p.status === 'published').length,
        draftProjectsCount: projRows.filter((p) => p.status === 'draft').length,
        publishedMaterialsCount: matRows.filter((m) => m.status === 'published').length,
        activePricesCount: validPrices.length,
        stalePricesCount,
        publishedSuppliersCount: supRows.filter((s) => s.status === 'published').length,
        publishedPartnersCount: ptrRows.filter((p) => p.status === 'published').length,
        publishedSocialPostsCount: socRows.filter((s) => s.status === 'published').length,
        activeAdsCount: adRows.filter((a) => isAdLiveNow(a, nowMs)).length,
        companyStats: {
          yearsExperience: prof?.yearsExperience ?? 18,
          projectsCompleted: prof?.projectsCompleted ?? 120,
          happyClients: prof?.happyClients ?? 110,
        },
        weeklyInquiries,
        dailyInquiries,
        latestInquiries,
        recentActivity,
        generatedAt: new Date().toISOString(),
      },
    };
  }

  // ---------------------------------------------------------------------------
  // INQUIRIES (ADMIN READ/UPDATE/DELETE)
  // ---------------------------------------------------------------------------
  if (root === 'inquiries') {
    const includeDeleted = String(req.query.includeDeleted ?? '0') === '1';

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(inquiries).orderBy(desc(inquiries.createdAt))
        : await db
            .select()
            .from(inquiries)
            .where(isNull(inquiries.deletedAt))
            .orderBy(desc(inquiries.createdAt));
      return { status: 200, body: await mapInquiryRows(rows) };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'GET' && !sub) {
      const rows = await db.select().from(inquiries).where(eq(inquiries.id, id)).limit(1);
      if (rows.length === 0) return { status: 200, body: null };
      return { status: 200, body: (await mapInquiryRows(rows))[0] };
    }

    if (method === 'PATCH' && sub === 'status') {
      const status = ['new', 'contacted', 'quoted', 'won', 'closed'].includes(b.status)
        ? b.status
        : 'new';
      const updated = await db
        .update(inquiries)
        .set({ status, updatedBy: uid, updatedAt: new Date() })
        .where(eq(inquiries.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Inquiry not found.');
      await logActivity(uid, 'update', 'inquiries', String(id), `Updated inquiry status to ${status}`, ip);
      return { status: 200, body: (await mapInquiryRows(updated))[0] };
    }

    if (method === 'PATCH' && sub === 'read') {
      const isRead = Boolean(b.read);
      const updated = await db
        .update(inquiries)
        .set({ isRead, updatedBy: uid, updatedAt: new Date() })
        .where(eq(inquiries.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Inquiry not found.');
      return { status: 200, body: (await mapInquiryRows(updated))[0] };
    }

    if (method === 'POST' && sub === 'notes') {
      const text = String(b.text ?? '').trim();
      if (!text) throw new HttpError(400, 'Note text is required.');
      await db.insert(inquiryNotes).values({
        inquiryId: id,
        userId: uid,
        note: text,
      });
      const updated = await db
        .update(inquiries)
        .set({ updatedBy: uid, updatedAt: new Date() })
        .where(eq(inquiries.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Inquiry not found.');
      await logActivity(uid, 'update', 'inquiries', String(id), 'Added follow-up note to inquiry', ip);
      return { status: 201, body: (await mapInquiryRows(updated))[0] };
    }

    if (method === 'DELETE' && !sub) {
      await db
        .update(inquiries)
        .set({ deletedAt: new Date(), updatedBy: uid, updatedAt: new Date() })
        .where(eq(inquiries.id, id));
      await logActivity(uid, 'delete', 'inquiries', String(id), 'Archived inquiry', ip);
      return { status: 200, body: { ok: true } };
    }

    if (method === 'POST' && sub === 'restore') {
      const updated = await db
        .update(inquiries)
        .set({ deletedAt: null, updatedBy: uid, updatedAt: new Date() })
        .where(eq(inquiries.id, id))
        .returning();
      if (updated.length === 0) throw new HttpError(404, 'Inquiry not found.');
      await logActivity(uid, 'restore', 'inquiries', String(id), 'Restored inquiry', ip);
      return { status: 200, body: (await mapInquiryRows(updated))[0] };
    }

    if (method === 'DELETE' && sub === 'hard') {
      requireOwnerRole(actor);
      await db.delete(inquiries).where(eq(inquiries.id, id));
      await logActivity(uid, 'delete', 'inquiries', String(id), 'Permanently deleted inquiry', ip);
      return { status: 200, body: { ok: true } };
    }
  }

  // ---------------------------------------------------------------------------
  // NOTIFICATIONS
  // ---------------------------------------------------------------------------
  if (root === 'notifications') {
    const fromNameRow = await db
      .select({ value: settings.settingValue })
      .from(settings)
      .where(eq(settings.settingKey, 'alert_from_name'))
      .limit(1);
    const fromName = fromNameRow[0]?.value?.trim() || 'Modern Home Finishing';

    if (method === 'GET' && !idStr) {
      const rows = await db
        .select()
        .from(notificationLog)
        .orderBy(desc(notificationLog.createdAt))
        .limit(100);
      return {
        status: 200,
        body: rows.map((r) => ({
          id: String(r.id),
          to: r.toEmail,
          fromName,
          subject: r.subject,
          sentAt: toIso(r.createdAt) ?? new Date().toISOString(),
          status: r.status === 'failed' ? 'Failed' : 'Sent',
          inquiryId: r.inquiryId ? String(r.inquiryId) : undefined,
          simulated: true,
        })),
      };
    }

    if (method === 'POST' && idStr === 'test') {
      const toRow = await db
        .select({ value: settings.settingValue })
        .from(settings)
        .where(eq(settings.settingKey, 'alert_recipient_email'))
        .limit(1);
      const toEmail = toRow[0]?.value?.trim() || actor.email;

      const inserted = await db
        .insert(notificationLog)
        .values({
          toEmail: truncateStr(toEmail, 191),
          subject: 'MHF Admin Test Notification',
          status: 'sent',
        })
        .returning();

      return {
        status: 201,
        body: {
          id: String(inserted[0].id),
          to: inserted[0].toEmail,
          fromName,
          subject: inserted[0].subject,
          sentAt: toIso(inserted[0].createdAt) ?? new Date().toISOString(),
          status: 'Sent',
          simulated: true,
        },
      };
    }
  }

  // ---------------------------------------------------------------------------
  // ACTIVITY LOG
  // ---------------------------------------------------------------------------
  if (root === 'activity' && method === 'GET') {
    requireOwnerRole(actor);
    const [actRows, userRows] = await Promise.all([
      db.select().from(activityLog).orderBy(desc(activityLog.createdAt)).limit(250),
      db.select({ id: users.id, name: users.name, role: users.role }).from(users),
    ]);
    const userMap = new Map(userRows.map((u) => [u.id, u]));

    return {
      status: 200,
      body: actRows.map((a) => {
        const u = a.userId ? userMap.get(a.userId) : undefined;
        return {
          id: String(a.id),
          actorId: a.userId ? String(a.userId) : 'system',
          actorName: u?.name ?? 'System',
          actorRole: u?.role === 'owner' ? 'owner' : 'editor',
          action: a.action === 'setting' ? 'setting_change' : a.action,
          module: a.module,
          targetId: a.recordId ?? '',
          summary: a.summary,
          createdAt: toIso(a.createdAt) ?? new Date().toISOString(),
        };
      }),
    };
  }

  // ---------------------------------------------------------------------------
  // SETTINGS
  // ---------------------------------------------------------------------------
  if (root === 'settings') {
    if (method === 'GET') {
      return { status: 200, body: await loadSiteSettingsPayload() };
    }

    if (method === 'PUT') {
      requireOwnerRole(actor);
      const now = new Date();
      const upsertKv = async (key: string, value: string, group: string) => {
        await db
          .insert(settings)
          .values({
            settingKey: key,
            settingValue: value,
            settingGroup: group,
            createdBy: uid,
            updatedBy: uid,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: settings.settingKey,
            set: {
              settingValue: value,
              settingGroup: group,
              deletedAt: null,
              updatedBy: uid,
              updatedAt: now,
            },
          });
      };

      if (b.phone !== undefined) await upsertKv('contact_phone', String(b.phone).trim(), 'contact');
      if (b.email !== undefined) await upsertKv('contact_email', String(b.email).trim(), 'contact');
      if (b.address?.en !== undefined) await upsertKv('office_address_en', String(b.address.en).trim(), 'contact');
      if (b.address?.am !== undefined) await upsertKv('office_address_am', String(b.address.am).trim(), 'contact');
      if (b.workingHours?.en !== undefined) await upsertKv('working_hours_en', String(b.workingHours.en).trim(), 'contact');
      if (b.workingHours?.am !== undefined) await upsertKv('working_hours_am', String(b.workingHours.am).trim(), 'contact');
      if (b.heroHeadline?.en !== undefined) await upsertKv('hero_headline_en', String(b.heroHeadline.en).trim(), 'hero');
      if (b.heroHeadline?.am !== undefined) await upsertKv('hero_headline_am', String(b.heroHeadline.am).trim(), 'hero');
      if (b.heroSubtitle?.en !== undefined) await upsertKv('hero_subtitle_en', String(b.heroSubtitle.en).trim(), 'hero');
      if (b.heroSubtitle?.am !== undefined) await upsertKv('hero_subtitle_am', String(b.heroSubtitle.am).trim(), 'hero');
      if (b.licenseName !== undefined) await upsertKv('license_name', String(b.licenseName).trim(), 'general');
      if (b.establishedEc !== undefined) await upsertKv('established_ec', String(b.establishedEc).trim(), 'general');

      if (Array.isArray(b.socialLinks)) {
        for (const s of b.socialLinks) {
          const sid = String(s?.id ?? '').trim().toLowerCase();
          if (!['tiktok', 'telegram', 'instagram', 'facebook', 'youtube'].includes(sid)) continue;
          await upsertKv(`social_${sid}_url`, String(s.url ?? '').trim(), 'social');
          await upsertKv(`social_${sid}_enabled`, s.enabled ? '1' : '0', 'social');
        }
      }

      if (b.notifications) {
        if (b.notifications.alertRecipientEmail !== undefined) {
          await upsertKv(
            'alert_recipient_email',
            String(b.notifications.alertRecipientEmail).trim(),
            'notifications',
          );
        }
        if (b.notifications.fromMailboxName !== undefined) {
          await upsertKv(
            'alert_from_name',
            String(b.notifications.fromMailboxName).trim(),
            'notifications',
          );
        }
      }

      let logoMediaId: number | null | undefined = undefined;
      if ('logo' in b) {
        logoMediaId = await resolveMediaId(typeof b.logo === 'string' ? b.logo : null, uid);
        await upsertKv('brand_logo', logoMediaId ? String(logoMediaId) : '', 'general');
      }

      if (b.companyProfile && typeof b.companyProfile === 'object') {
        const cp = b.companyProfile;
        if (cp.trackRecord?.en !== undefined) await upsertKv('track_record_en', String(cp.trackRecord.en).trim(), 'profile');
        if (cp.trackRecord?.am !== undefined) await upsertKv('track_record_am', String(cp.trackRecord.am).trim(), 'profile');
        if (cp.realEstateProjects !== undefined) await upsertKv('real_estate_projects', String(cp.realEstateProjects).trim(), 'profile');
        if (cp.addisAreas !== undefined) await upsertKv('addis_areas', String(cp.addisAreas).trim(), 'profile');
        if (cp.regionalCities !== undefined) await upsertKv('regional_cities', String(cp.regionalCities).trim(), 'profile');

        if (Array.isArray(cp.values)) {
          for (const v of cp.values) {
            if (v?.id === 'quality') {
              if (v.title?.en !== undefined) await upsertKv('value_quality_title_en', String(v.title.en).trim(), 'profile');
              if (v.title?.am !== undefined) await upsertKv('value_quality_title_am', String(v.title.am).trim(), 'profile');
              if (v.description?.en !== undefined) await upsertKv('value_quality_desc_en', String(v.description.en).trim(), 'profile');
              if (v.description?.am !== undefined) await upsertKv('value_quality_desc_am', String(v.description.am).trim(), 'profile');
            } else if (v?.id === 'punctuality') {
              if (v.title?.en !== undefined) await upsertKv('value_punctuality_title_en', String(v.title.en).trim(), 'profile');
              if (v.title?.am !== undefined) await upsertKv('value_punctuality_title_am', String(v.title.am).trim(), 'profile');
              if (v.description?.en !== undefined) await upsertKv('value_punctuality_desc_en', String(v.description.en).trim(), 'profile');
              if (v.description?.am !== undefined) await upsertKv('value_punctuality_desc_am', String(v.description.am).trim(), 'profile');
            }
          }
        }

        const profPatch: Partial<typeof companyProfile.$inferInsert> = {
          updatedBy: uid,
          updatedAt: now,
        };
        if (cp.story?.en !== undefined) profPatch.storyEn = String(cp.story.en).trim();
        if (cp.story?.am !== undefined) profPatch.storyAm = String(cp.story.am).trim() || null;
        if (cp.mission?.en !== undefined) profPatch.missionEn = String(cp.mission.en).trim();
        if (cp.mission?.am !== undefined) profPatch.missionAm = String(cp.mission.am).trim() || null;
        if (cp.vision?.en !== undefined) profPatch.visionEn = String(cp.vision.en).trim();
        if (cp.vision?.am !== undefined) profPatch.visionAm = String(cp.vision.am).trim() || null;
        if (cp.yearsExperience !== undefined) {
          profPatch.yearsExperience = Math.max(0, Number.parseInt(String(cp.yearsExperience), 10) || 0);
        }
        if (logoMediaId !== undefined) {
          profPatch.logoMediaId = logoMediaId;
        }
        if (Array.isArray(cp.stats)) {
          for (const st of cp.stats) {
            const num = Number.parseInt(String(st?.value ?? '').replace(/[^0-9]/g, ''), 10);
            if (!Number.isFinite(num)) continue;
            if (st?.id === 'projects') profPatch.projectsCompleted = num;
            if (st?.id === 'clients') profPatch.happyClients = num;
            if (st?.id === 'years' && cp.yearsExperience === undefined) profPatch.yearsExperience = num;
          }
        }

        const existingProf = await db.select({ id: companyProfile.id }).from(companyProfile).limit(1);
        if (existingProf.length > 0) {
          await db
            .update(companyProfile)
            .set(profPatch)
            .where(eq(companyProfile.id, existingProf[0].id));
        } else {
          await db.insert(companyProfile).values({
            storyEn: profPatch.storyEn || '',
            storyAm: profPatch.storyAm ?? null,
            missionEn: profPatch.missionEn || '',
            missionAm: profPatch.missionAm ?? null,
            visionEn: profPatch.visionEn || '',
            visionAm: profPatch.visionAm ?? null,
            yearsExperience: profPatch.yearsExperience ?? 18,
            projectsCompleted: profPatch.projectsCompleted ?? 120,
            happyClients: profPatch.happyClients ?? 110,
            logoMediaId: logoMediaId ?? null,
            createdBy: uid,
            updatedBy: uid,
          });
        }

        if (Array.isArray(cp.team)) {
          const retainedIds: number[] = [];
          for (let idx = 0; idx < cp.team.length; idx += 1) {
            const tm = cp.team[idx];
            const tName = String(tm?.name?.en ?? '').trim();
            if (!tName) continue;
            const roleEn = String(tm?.role?.en ?? '').trim() || 'Team Member';
            const roleAm = String(tm?.role?.am ?? '').trim() || roleEn;
            const photoId = await resolveMediaId(
              typeof tm?.photo === 'string' ? tm.photo : null,
              uid,
            );
            const rawId = String(tm?.id ?? '');
            if (/^\d+$/.test(rawId)) {
              const tId = Number.parseInt(rawId, 10);
              await db
                .update(teamMembers)
                .set({
                  name: truncateStr(tName, 120),
                  roleEn: truncateStr(roleEn, 120),
                  roleAm: truncateStr(roleAm, 120),
                  photoId,
                  sortOrder: idx + 1,
                  deletedAt: null,
                  updatedBy: uid,
                  updatedAt: now,
                })
                .where(eq(teamMembers.id, tId));
              retainedIds.push(tId);
            } else {
              const insTm = await db
                .insert(teamMembers)
                .values({
                  name: truncateStr(tName, 120),
                  roleEn: truncateStr(roleEn, 120),
                  roleAm: truncateStr(roleAm, 120),
                  photoId,
                  sortOrder: idx + 1,
                  isPublished: true,
                  createdBy: uid,
                  updatedBy: uid,
                })
                .returning({ id: teamMembers.id });
              retainedIds.push(insTm[0].id);
            }
          }

          const allActiveTm = await db
            .select({ id: teamMembers.id })
            .from(teamMembers)
            .where(isNull(teamMembers.deletedAt));
          for (const existingTm of allActiveTm) {
            if (!retainedIds.includes(existingTm.id)) {
              await db
                .update(teamMembers)
                .set({ deletedAt: now, updatedBy: uid, updatedAt: now })
                .where(eq(teamMembers.id, existingTm.id));
            }
          }
        }
      }

      await logActivity(uid, 'setting', 'settings', 'site-settings', 'Updated site settings', ip);
      return { status: 200, body: await loadSiteSettingsPayload() };
    }
  }

  // ---------------------------------------------------------------------------
  // USERS (RBAC + GOOGLE INVITE)
  // ---------------------------------------------------------------------------
  if (root === 'users') {
    requireOwnerRole(actor);
    const includeDeleted = String(req.query.includeDeleted ?? '0') === '1';

    const mapUser = (u: typeof users.$inferSelect) => ({
      id: String(u.id),
      name: u.name,
      email: u.email,
      role: u.role === 'owner' ? 'owner' : 'editor',
      active: u.isActive,
      lastLoginAt: toIso(u.lastLoginAt),
      createdAt: toIso(u.createdAt) ?? new Date().toISOString(),
      updatedAt: toIso(u.updatedAt) ?? new Date().toISOString(),
    });

    if (method === 'GET' && !idStr) {
      const rows = includeDeleted
        ? await db.select().from(users).orderBy(asc(users.id))
        : await db.select().from(users).where(isNull(users.deletedAt)).orderBy(asc(users.id));
      return { status: 200, body: rows.map(mapUser) };
    }

    if (method === 'POST' && !idStr) {
      const name = String(b.name ?? '').trim();
      const email = String(b.email ?? '').trim().toLowerCase();
      if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new HttpError(400, 'A valid display name and Google email address are required.');
      }

      const existing = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      const role = b.role === 'owner' ? 'owner' : 'editor';
      const active = b.active !== false;

      if (existing.length > 0 && existing[0].deletedAt === null) {
        throw new HttpError(409, 'An admin user with this email already exists.');
      }

      const saved =
        existing.length > 0
          ? await db
              .update(users)
              .set({
                name: truncateStr(name, 120),
                role,
                isActive: active,
                deletedAt: null,
                updatedBy: uid,
                updatedAt: new Date(),
              })
              .where(eq(users.id, existing[0].id))
              .returning()
          : await db
              .insert(users)
              .values({
                name: truncateStr(name, 120),
                email: truncateStr(email, 191),
                passwordHash: 'firebase-google-auth',
                role,
                isActive: active,
                createdBy: uid,
                updatedBy: uid,
              })
              .returning();

      await logActivity(uid, 'create', 'users', String(saved[0].id), `Invited admin user ${email}`, ip);
      return { status: 201, body: mapUser(saved[0]) };
    }

    const id = parseNumericId(idStr ?? '');

    if (method === 'PATCH') {
      const existing = await db.select().from(users).where(eq(users.id, id)).limit(1);
      if (existing.length === 0) throw new HttpError(404, 'Admin user not found.');

      const patch: Partial<typeof users.$inferInsert> = {
        updatedBy: uid,
        updatedAt: new Date(),
      };
      if (b.name !== undefined) patch.name = truncateStr(String(b.name), 120);
      if (b.email !== undefined) {
        const em = String(b.email).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
          throw new HttpError(400, 'Please enter a valid email address.');
        }
        patch.email = truncateStr(em, 191);
      }
      if (b.role === 'owner' || b.role === 'editor') {
        if (id === uid && b.role !== 'owner') {
          throw new HttpError(400, 'You cannot downgrade your own Owner role.');
        }
        patch.role = b.role;
      }
      if ('active' in b) {
        if (id === uid && b.active === false) {
          throw new HttpError(400, 'You cannot deactivate your own active session.');
        }
        patch.isActive = Boolean(b.active);
      }

      const updated = await db.update(users).set(patch).where(eq(users.id, id)).returning();
      await logActivity(uid, 'update', 'users', String(id), 'Updated admin user', ip);
      return { status: 200, body: mapUser(updated[0]) };
    }

    if (method === 'DELETE') {
      if (id === uid) {
        throw new HttpError(400, 'You cannot delete your own account.');
      }
      const now = new Date();
      await db
        .update(users)
        .set({ deletedAt: now, isActive: false, updatedBy: uid, updatedAt: now })
        .where(eq(users.id, id));
      await logActivity(uid, 'delete', 'users', String(id), 'Removed admin user', ip);
      return { status: 200, body: { ok: true } };
    }
  }

  // ---------------------------------------------------------------------------
  // SYSTEM BACKUP / RESTORE / RESET
  // ---------------------------------------------------------------------------
  if (root === 'system') {
    requireOwnerRole(actor);

    if (idStr === 'backup' && method === 'GET') {
      const [
        mediaRows,
        settingsRows,
        profileRows,
        teamRows,
        serviceRows,
        projectRows,
        projImgRows,
        supRows,
        ptrRows,
        catRows,
        matRows,
        priceRows,
        phRows,
        piRows,
        propRows,
        pfRows,
        pImgRows,
        adRows,
        socRows,
        faqRows,
        etRows,
        etmRows,
        inqRows,
        itRows,
        inRows,
        nlRows,
      ] = await Promise.all([
        db.select().from(media).orderBy(asc(media.id)),
        db.select().from(settings).orderBy(asc(settings.id)),
        db.select().from(companyProfile).orderBy(asc(companyProfile.id)),
        db.select().from(teamMembers).orderBy(asc(teamMembers.id)),
        db.select().from(services).orderBy(asc(services.id)),
        db.select().from(projects).orderBy(asc(projects.id)),
        db.select().from(projectImages).orderBy(asc(projectImages.id)),
        db.select().from(suppliers).orderBy(asc(suppliers.id)),
        db.select().from(partners).orderBy(asc(partners.id)),
        db.select().from(materialCategories).orderBy(asc(materialCategories.id)),
        db.select().from(materials).orderBy(asc(materials.id)),
        db.select().from(materialPrices).orderBy(asc(materialPrices.id)),
        db.select().from(priceHistory).orderBy(asc(priceHistory.id)),
        db.select().from(priceImports).orderBy(asc(priceImports.id)),
        db.select().from(properties).orderBy(asc(properties.id)),
        db.select().from(propertyFeatures).orderBy(asc(propertyFeatures.id)),
        db.select().from(propertyImages).orderBy(asc(propertyImages.id)),
        db.select().from(ads).orderBy(asc(ads.id)),
        db.select().from(socialPosts).orderBy(asc(socialPosts.id)),
        db.select().from(faqs).orderBy(asc(faqs.id)),
        db.select().from(estimatorTrades).orderBy(asc(estimatorTrades.id)),
        db.select().from(estimatorTradeMaterials).orderBy(asc(estimatorTradeMaterials.id)),
        db.select().from(inquiries).orderBy(asc(inquiries.id)),
        db.select().from(inquiryTrades).orderBy(asc(inquiryTrades.id)),
        db.select().from(inquiryNotes).orderBy(asc(inquiryNotes.id)),
        db.select().from(notificationLog).orderBy(asc(notificationLog.id)),
      ]);

      const tables: Record<string, unknown[]> = {
        media: mediaRows,
        settings: settingsRows,
        company_profile: profileRows,
        team_members: teamRows,
        services: serviceRows,
        projects: projectRows,
        project_images: projImgRows,
        suppliers: supRows,
        partners: ptrRows,
        material_categories: catRows,
        materials: matRows,
        material_prices: priceRows,
        price_history: phRows,
        price_imports: piRows,
        properties: propRows,
        property_features: pfRows,
        property_images: pImgRows,
        ads: adRows,
        social_posts: socRows,
        faqs: faqRows,
        estimator_trades: etRows,
        estimator_trade_materials: etmRows,
        inquiries: inqRows,
        inquiry_trades: itRows,
        inquiry_notes: inRows,
        notification_log: nlRows,
      };

      const counts: Record<string, number> = {};
      for (const [k, arr] of Object.entries(tables)) {
        counts[k] = arr.length;
      }

      await logActivity(uid, 'setting', 'system', 'backup', 'Exported Cloud SQL database backup JSON', ip);

      return {
        status: 200,
        body: {
          format: 'mhf-backup-v1',
          source: 'postgresql',
          exportedAt: new Date().toISOString(),
          exportedBy: {
            id: actor.idStr,
            name: actor.name,
            email: actor.email,
            role: actor.role,
          },
          counts,
          tables,
        },
      };
    }

    if (idStr === 'restore' && method === 'POST') {
      if (b.format !== 'mhf-backup-v1' || typeof b.format !== 'string') {
        throw new HttpError(400, 'Invalid backup file format.');
      }
      const isMysqlImport = b.source === 'mysql';
      const isPreviewImport = b.source === 'preview';
      if (b.source !== 'postgresql' && !isMysqlImport && !isPreviewImport) {
        throw new HttpError(
          400,
          'This backup snapshot must originate from Cloud SQL PostgreSQL, Laragon MySQL, or Browser Preview.',
        );
      }
      if (isPreviewImport && (!b.previewSnapshot || typeof b.previewSnapshot !== 'object')) {
        throw new HttpError(400, 'Invalid preview backup file: missing previewSnapshot.');
      }
      if (!isPreviewImport && (!b.tables || typeof b.tables !== 'object')) {
        throw new HttpError(400, 'Invalid backup file format: missing tables.');
      }

      const tblMap = b.tables as Record<string, any[]>;
      const existingUsers = await db.select({ id: users.id }).from(users);
      const validUserIds = new Set(existingUsers.map((u) => u.id));
      const userFkCols = new Set([
        'createdBy',
        'updatedBy',
        'uploadedBy',
        'assignedTo',
        'changedBy',
        'importedBy',
        'userId',
      ]);
      const boolCols = new Set([
        'isActive',
        'isPublished',
        'isFeatured',
        'showOnBanner',
        'inStock',
        'priceNegotiable',
        'finishedByMhf',
        'isRead',
      ]);
      const seenMediaKeys = new Set<string>();

      const snakeToCamel = (s: string) =>
        s.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase());

      const normalizeRow = (
        tableName: string,
        tableRef: any,
        rawRow: Record<string, any>,
      ): Record<string, any> => {
        const tableCols = getTableColumns(tableRef) as Record<string, { dataType?: string; notNull?: boolean }>;
        const copy: Record<string, any> = {};

        for (const [rawKey, rawVal] of Object.entries(rawRow)) {
          const camelKey = isMysqlImport ? snakeToCamel(rawKey) : rawKey;
          const colMeta = tableCols[camelKey];
          if (!colMeta) continue;

          if (rawVal === undefined) continue;

          if (rawVal === null || (rawVal === '' && !colMeta.notNull)) {
            copy[camelKey] = null;
            continue;
          }

          if (userFkCols.has(camelKey)) {
            const numId = Number(rawVal);
            copy[camelKey] = Number.isInteger(numId) && validUserIds.has(numId) ? numId : null;
            continue;
          }

          if (boolCols.has(camelKey) || colMeta.dataType === 'boolean') {
            copy[camelKey] = rawVal === true || rawVal === 1 || rawVal === '1';
            continue;
          }

          if (colMeta.dataType === 'number') {
            const numVal = Number(rawVal);
            if (Number.isFinite(numVal)) {
              copy[camelKey] = numVal;
              continue;
            }
          }

          if (
            typeof rawVal === 'string' &&
            (/(At|_at)$/.test(camelKey) || colMeta.dataType === 'date')
          ) {
            const normalizedTs = rawVal.includes(' ') && !rawVal.includes('T')
              ? `${rawVal.replace(' ', 'T')}Z`
              : rawVal;
            const parsedMs = Date.parse(normalizedTs);
            if (!Number.isNaN(parsedMs)) {
              copy[camelKey] = new Date(parsedMs);
              continue;
            }
          }

          copy[camelKey] = rawVal;
        }

        if (tableName === 'media' && !copy.storedKey) {
          const storedName = String(copy.storedName ?? '');
          let baseKey = storedName.startsWith('data:')
            ? `hash:${crypto.createHash('sha256').update(storedName).digest('hex')}`
            : storedName.slice(0, 175) || `media-${copy.id ?? crypto.randomUUID()}`;
          if (seenMediaKeys.has(baseKey)) {
            baseKey = `${baseKey.slice(0, 170)}-${copy.id ?? crypto.randomUUID().slice(0, 8)}`;
          }
          seenMediaKeys.add(baseKey);
          copy.storedKey = baseKey;
        }

        return copy;
      };

      const restoredCounts = await db.transaction(async (tx) => {
        // Clear in dependency-safe order (keep users intact)
        await tx.delete(notificationLog);
        await tx.delete(inquiryNotes);
        await tx.delete(inquiryTrades);
        await tx.delete(inquiries);
        await tx.delete(estimatorTradeMaterials);
        await tx.delete(estimatorTrades);
        await tx.delete(faqs);
        await tx.delete(socialPosts);
        await tx.delete(ads);
        await tx.delete(propertyImages);
        await tx.delete(propertyFeatures);
        await tx.delete(properties);
        await tx.delete(priceImports);
        await tx.delete(priceHistory);
        await tx.delete(materialPrices);
        await tx.delete(materials);
        await tx.delete(materialCategories);
        await tx.delete(partners);
        await tx.delete(suppliers);
        await tx.delete(projectImages);
        await tx.delete(projects);
        await tx.delete(services);
        await tx.delete(teamMembers);
        await tx.delete(companyProfile);
        await tx.delete(settings);
        await tx.delete(media);

        let counts: Record<string, number> = {};
        if (isPreviewImport) {
          counts = await restorePreviewSnapshotTx(tx, b.previewSnapshot as any, uid);
        } else {
          const restoreOrdered: Array<[string, any]> = [
            ['media', media],
            ['settings', settings],
            ['company_profile', companyProfile],
            ['team_members', teamMembers],
            ['services', services],
            ['projects', projects],
            ['project_images', projectImages],
            ['suppliers', suppliers],
            ['partners', partners],
            ['material_categories', materialCategories],
            ['materials', materials],
            ['material_prices', materialPrices],
            ['price_history', priceHistory],
            ['price_imports', priceImports],
            ['properties', properties],
            ['property_features', propertyFeatures],
            ['property_images', propertyImages],
            ['ads', ads],
            ['social_posts', socialPosts],
            ['faqs', faqs],
            ['estimator_trades', estimatorTrades],
            ['estimator_trade_materials', estimatorTradeMaterials],
            ['inquiries', inquiries],
            ['inquiry_trades', inquiryTrades],
            ['inquiry_notes', inquiryNotes],
            ['notification_log', notificationLog],
          ];

          for (const [name, tableRef] of restoreOrdered) {
            const rows = Array.isArray(tblMap[name]) ? tblMap[name] : [];
            if (rows.length > 0) {
              await tx.insert(tableRef).values(rows.map((r) => normalizeRow(name, tableRef, r)));
            }
            counts[name] = rows.length;
          }
        }

        await syncPostgresSequences(tx);
        return counts;
      });

      await logActivity(
        uid,
        'restore',
        'system',
        'restore',
        isMysqlImport
          ? 'Imported Laragon MySQL backup JSON into Cloud SQL database'
          : isPreviewImport
            ? 'Imported Browser Preview backup JSON into Cloud SQL database'
            : 'Restored Cloud SQL database from backup JSON',
        ip,
      );
      return {
        status: 200,
        body: {
          ok: true,
          restoredCounts,
          restoredAt: new Date().toISOString(),
        },
      };
    }

    if (idStr === 'reset' && method === 'POST') {
      const mode = b.mode === 'company_baseline' ? 'company_baseline' : 'clean_slate';
      const confirm = String(b.confirm ?? '').trim().toUpperCase();
      if (confirm !== 'RESET') {
        throw new HttpError(400, 'Please type RESET to confirm database reset.');
      }

      await db.transaction(async (tx) => {
        await tx.delete(notificationLog);
        await tx.delete(inquiryNotes);
        await tx.delete(inquiryTrades);
        await tx.delete(inquiries);
        await tx.delete(estimatorTradeMaterials);
        await tx.delete(estimatorTrades);
        await tx.delete(faqs);
        await tx.delete(socialPosts);
        await tx.delete(ads);
        await tx.delete(propertyImages);
        await tx.delete(propertyFeatures);
        await tx.delete(properties);
        await tx.delete(priceImports);
        await tx.delete(priceHistory);
        await tx.delete(materialPrices);
        await tx.delete(materials);
        await tx.delete(partners);
        await tx.delete(suppliers);
        await tx.delete(projectImages);
        await tx.delete(projects);
        await tx.delete(services);
        await tx.delete(teamMembers);
        await tx.delete(companyProfile);
        await tx.delete(settings);
        await tx.delete(media);
        await tx.delete(activityLog);

        if (mode === 'company_baseline') {
          await seedCompanyBaseline(tx, uid, { includeShowcase: false });
        } else {
          // Ensure clean empty company profile row + standard material categories
          await tx.insert(companyProfile).values({
            storyEn: '',
            missionEn: '',
            visionEn: '',
            yearsExperience: 0,
            projectsCompleted: 0,
            happyClients: 0,
            createdBy: uid,
            updatedBy: uid,
          });
          await syncPostgresSequences(tx);
        }
      });

      await logActivity(
        uid,
        'setting',
        'system',
        'reset',
        `Executed system database reset (${mode})`,
        ip,
      );

      return {
        status: 200,
        body: {
          ok: true,
          mode,
          resetAt: new Date().toISOString(),
        },
      };
    }
  }

  return null;
}
