import crypto from 'node:crypto';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import { BRAND_INFO, SERVICES } from '../data/finishingData.ts';
import type { AdminDatabase } from '../admin/types.ts';
import {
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
} from '../db/schema.ts';
import {
  normalizeSlug,
  truncateStr,
  validateImageSource,
} from './helpers.ts';

type PreviewSnapshot = Omit<AdminDatabase, 'users'>;

function toDate(value: unknown, fallback = new Date()): Date {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed);
    }
  }
  return fallback;
}

function toNullableDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value;
  }
  if (typeof value === 'string' && value.trim()) {
    const parsed = Date.parse(value);
    if (!Number.isNaN(parsed)) {
      return new Date(parsed);
    }
  }
  return null;
}

function makeMediaKey(rawValue: string): string {
  if (rawValue.length <= 180 && !rawValue.startsWith('data:')) {
    return rawValue;
  }
  const digest = crypto.createHash('sha256').update(rawValue).digest('hex');
  return `hash:${digest}`;
}

export async function restorePreviewSnapshotTx(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx: any,
  snap: PreviewSnapshot,
  actorId: number | null,
): Promise<Record<string, number>> {
  const mediaCache = new Map<string, number>();

  const resolveMediaTx = async (rawUrl: string | null | undefined): Promise<number | null> => {
    const trimmed = (rawUrl ?? '').trim();
    if (!trimmed) return null;

    const check = validateImageSource(trimmed);
    if (!check.valid) {
      return null;
    }

    const storedKey = makeMediaKey(trimmed);
    const cached = mediaCache.get(storedKey);
    if (cached !== undefined) {
      return cached;
    }

    const existing = await tx
      .select({ id: media.id })
      .from(media)
      .where(eq(media.storedKey, storedKey))
      .limit(1);

    if (existing.length > 0) {
      mediaCache.set(storedKey, existing[0].id);
      return existing[0].id;
    }

    let mimeType = 'image/jpeg';
    let sizeBytes = 0;
    let originalName = 'image.jpg';

    if (check.isDataUrl) {
      const m = trimmed.match(/^data:(image\/[a-z]+);base64,(.+)$/i);
      if (m) {
        mimeType = m[1].toLowerCase();
        sizeBytes = Math.floor((m[2].length * 3) / 4);
        const ext = mimeType.split('/')[1] || 'jpg';
        originalName = `upload.${ext === 'jpeg' ? 'jpg' : ext}`;
      }
    } else {
      originalName = path.basename(trimmed.split('?')[0]) || 'image.jpg';
      const ext = path.extname(originalName).toLowerCase();
      mimeType =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.mp4'
              ? 'video/mp4'
              : ext === '.webm'
                ? 'video/webm'
                : 'image/jpeg';
    }

    const inserted = await tx
      .insert(media)
      .values({
        originalName: truncateStr(originalName, 255),
        storedKey,
        storedName: trimmed,
        mimeType,
        sizeBytes,
        uploadedBy: actorId,
      })
      .returning({ id: media.id });

    mediaCache.set(storedKey, inserted[0].id);
    return inserted[0].id;
  };

  // 1. Settings & Estimator Multipliers
  const siteSettings = snap.settings;
  const values = siteSettings?.companyProfile?.values ?? [];
  const qualityVal = values.find((v) => v.id === 'quality');
  const punctVal = values.find((v) => v.id === 'punctuality');

  const settingRows: Array<{ key: string; value: string; group: string }> = [
    { key: 'contact_phone', value: siteSettings?.phone ?? '', group: 'contact' },
    { key: 'contact_email', value: siteSettings?.email ?? '', group: 'contact' },
    { key: 'office_address_en', value: siteSettings?.address?.en ?? '', group: 'contact' },
    { key: 'office_address_am', value: siteSettings?.address?.am ?? '', group: 'contact' },
    { key: 'working_hours_en', value: siteSettings?.workingHours?.en ?? '', group: 'contact' },
    { key: 'working_hours_am', value: siteSettings?.workingHours?.am ?? '', group: 'contact' },
    { key: 'hero_headline_en', value: siteSettings?.heroHeadline?.en ?? 'Modern Home Finishing', group: 'hero' },
    { key: 'hero_headline_am', value: siteSettings?.heroHeadline?.am ?? '', group: 'hero' },
    { key: 'hero_subtitle_en', value: siteSettings?.heroSubtitle?.en ?? '', group: 'hero' },
    { key: 'hero_subtitle_am', value: siteSettings?.heroSubtitle?.am ?? '', group: 'hero' },
    { key: 'license_name', value: siteSettings?.licenseName ?? BRAND_INFO.licenseName, group: 'general' },
    { key: 'established_ec', value: siteSettings?.establishedEc ?? BRAND_INFO.establishedEc, group: 'general' },
    { key: 'value_quality_title_en', value: qualityVal?.title?.en ?? 'High Quality', group: 'profile' },
    { key: 'value_quality_title_am', value: qualityVal?.title?.am ?? '', group: 'profile' },
    { key: 'value_quality_desc_en', value: qualityVal?.description?.en ?? '', group: 'profile' },
    { key: 'value_quality_desc_am', value: qualityVal?.description?.am ?? '', group: 'profile' },
    { key: 'value_punctuality_title_en', value: punctVal?.title?.en ?? 'Punctuality', group: 'profile' },
    { key: 'value_punctuality_title_am', value: punctVal?.title?.am ?? '', group: 'profile' },
    { key: 'value_punctuality_desc_en', value: punctVal?.description?.en ?? '', group: 'profile' },
    { key: 'value_punctuality_desc_am', value: punctVal?.description?.am ?? '', group: 'profile' },
    { key: 'track_record_en', value: siteSettings?.companyProfile?.trackRecord?.en ?? '', group: 'profile' },
    { key: 'track_record_am', value: siteSettings?.companyProfile?.trackRecord?.am ?? '', group: 'profile' },
    { key: 'real_estate_projects', value: siteSettings?.companyProfile?.realEstateProjects ?? '', group: 'profile' },
    { key: 'addis_areas', value: siteSettings?.companyProfile?.addisAreas ?? '', group: 'profile' },
    { key: 'regional_cities', value: siteSettings?.companyProfile?.regionalCities ?? '', group: 'profile' },
    { key: 'alert_recipient_email', value: siteSettings?.notifications?.alertRecipientEmail ?? '', group: 'notifications' },
    { key: 'alert_from_name', value: siteSettings?.notifications?.fromMailboxName ?? 'Modern Home Finishing', group: 'notifications' },
    {
      key: 'estimator_property_multipliers',
      value: JSON.stringify(snap.estimatorConfig?.propertyMultipliers ?? {}),
      group: 'estimator',
    },
    {
      key: 'estimator_tier_multipliers',
      value: JSON.stringify(snap.estimatorConfig?.tierMultipliers ?? {}),
      group: 'estimator',
    },
  ];

  for (const s of siteSettings?.socialLinks ?? []) {
    settingRows.push({ key: `social_${s.id}_url`, value: s.url ?? '', group: 'social' });
    settingRows.push({ key: `social_${s.id}_enabled`, value: s.enabled ? '1' : '0', group: 'social' });
  }

  for (const row of settingRows) {
    await tx
      .insert(settings)
      .values({
        settingKey: truncateStr(row.key, 120),
        settingValue: row.value,
        settingGroup: truncateStr(row.group, 60),
        createdBy: actorId,
        updatedBy: actorId,
      })
      .onConflictDoUpdate({
        target: settings.settingKey,
        set: {
          settingValue: row.value,
          settingGroup: truncateStr(row.group, 60),
          updatedBy: actorId,
          updatedAt: new Date(),
        },
      });
  }

  // 2. Company Profile & Team
  const logoMediaId = await resolveMediaTx(siteSettings?.logo);
  const stats = siteSettings?.companyProfile?.stats ?? [];
  const parseStatNum = (val: string | undefined, fallback: number) => {
    const n = Number.parseInt((val ?? '').replace(/[^0-9]/g, ''), 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  await tx.insert(companyProfile).values({
    id: 1,
    storyEn: siteSettings?.companyProfile?.story?.en ?? '',
    storyAm: siteSettings?.companyProfile?.story?.am ?? null,
    missionEn: siteSettings?.companyProfile?.mission?.en ?? '',
    missionAm: siteSettings?.companyProfile?.mission?.am ?? null,
    visionEn: siteSettings?.companyProfile?.vision?.en ?? '',
    visionAm: siteSettings?.companyProfile?.vision?.am ?? null,
    yearsExperience: siteSettings?.companyProfile?.yearsExperience ?? 18,
    projectsCompleted: parseStatNum(stats[1]?.value, 120),
    happyClients: parseStatNum(stats[2]?.value, 110),
    logoMediaId,
    createdBy: actorId,
    updatedBy: actorId,
  });

  const team = siteSettings?.companyProfile?.team ?? [];
  for (let i = 0; i < team.length; i += 1) {
    const tm = team[i];
    const photoId = await resolveMediaTx(tm.photo);
    await tx.insert(teamMembers).values({
      name: truncateStr(tm.name?.en || tm.name?.am || 'Team Member', 120),
      roleEn: truncateStr(tm.role?.en || 'Specialist', 120),
      roleAm: tm.role?.am ? truncateStr(tm.role.am, 120) : null,
      photoId,
      sortOrder: i + 1,
      isPublished: true,
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  // Official services baseline so public site services section remains populated
  for (let i = 0; i < SERVICES.length; i += 1) {
    const svc = SERVICES[i];
    await tx
      .insert(services)
      .values({
        slug: truncateStr(String(svc.id || svc.key || `service-${i + 1}`), 80),
        titleEn: truncateStr(svc.title, 160),
        titleAm: svc.titleAm ? truncateStr(svc.titleAm, 160) : null,
        descriptionEn: svc.description,
        descriptionAm: svc.descriptionAm ?? null,
        isPublished: true,
        sortOrder: i + 1,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .onConflictDoNothing({ target: services.slug });
  }

  // 3. Material Categories
  const categoryIdMap = new Map<string, number>();
  const usedCatSlugs = new Set<string>();
  let fallbackCategoryId: number | null = null;

  for (let i = 0; i < (snap.materialCategories ?? []).length; i += 1) {
    const cat = snap.materialCategories[i];
    let slug = normalizeSlug(cat.slug || cat.name?.en || `cat-${i + 1}`) || `cat-${i + 1}`;
    if (usedCatSlugs.has(slug)) {
      slug = `${slug.slice(0, 50)}-${i + 1}`;
    }
    usedCatSlugs.add(slug);

    const inserted = await tx
      .insert(materialCategories)
      .values({
        slug,
        nameEn: truncateStr(cat.name?.en || slug, 120),
        nameAm: cat.name?.am ? truncateStr(cat.name.am, 120) : null,
        icon: truncateStr(cat.icon || 'Boxes', 60),
        sortOrder: Number.isFinite(cat.sortOrder) ? cat.sortOrder : i + 1,
        createdAt: toDate(cat.createdAt),
        updatedAt: toDate(cat.updatedAt),
        deletedAt: toNullableDate(cat.deletedAt),
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: materialCategories.id });

    categoryIdMap.set(cat.id, inserted[0].id);
    if (cat.slug) categoryIdMap.set(cat.slug, inserted[0].id);
    if (fallbackCategoryId === null) fallbackCategoryId = inserted[0].id;
  }

  if (fallbackCategoryId === null) {
    const insertedDefault = await tx
      .insert(materialCategories)
      .values({
        slug: 'general',
        nameEn: 'General Materials',
        nameAm: 'አጠቃላይ ቁሳቁሶች',
        icon: 'Boxes',
        sortOrder: 1,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: materialCategories.id });
    fallbackCategoryId = insertedDefault[0].id;
  }

  // 4. Suppliers
  const supplierIdMap = new Map<string, number>();
  for (const s of snap.suppliers ?? []) {
    const supLogoId = await resolveMediaTx(s.logo);
    const inserted = await tx
      .insert(suppliers)
      .values({
        nameEn: truncateStr(s.name?.en || 'Supplier', 180),
        nameAm: s.name?.am ? truncateStr(s.name.am, 180) : null,
        descriptionEn: s.description?.en ?? null,
        descriptionAm: s.description?.am ?? null,
        category: truncateStr(s.category || 'cement', 60),
        linkType: truncateStr(s.linkType || 'supplier', 30),
        phone: truncateStr(s.phone || '', 40),
        email: s.email ? truncateStr(s.email, 191) : null,
        website: s.website ? truncateStr(s.website, 255) : null,
        addressEn: s.address?.en ? truncateStr(s.address.en, 255) : null,
        addressAm: s.address?.am ? truncateStr(s.address.am, 255) : null,
        linkedSince: Number.isFinite(s.since) ? s.since : null,
        isFeatured: Boolean(s.featured),
        logoMediaId: supLogoId,
        status: s.status === 'draft' ? 'draft' : 'published',
        createdAt: toDate(s.createdAt),
        updatedAt: toDate(s.updatedAt),
        deletedAt: toNullableDate(s.deletedAt),
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: suppliers.id });
    supplierIdMap.set(s.id, inserted[0].id);
  }

  // 5. Partners
  for (const p of snap.partners ?? []) {
    const ptrLogoId = await resolveMediaTx(p.logo);
    await tx.insert(partners).values({
      nameEn: truncateStr(p.name?.en || 'Partner', 180),
      nameAm: p.name?.am ? truncateStr(p.name.am, 180) : null,
      descriptionEn: p.description?.en ?? null,
      descriptionAm: p.description?.am ?? null,
      category: truncateStr(p.specialty || 'Real Estate Development', 80),
      linkType: truncateStr(p.linkType || 'partner', 30),
      phone: truncateStr(p.phone || '', 40),
      email: p.email ? truncateStr(p.email, 191) : null,
      website: p.website ? truncateStr(p.website, 255) : null,
      addressEn: p.address?.en ? truncateStr(p.address.en, 255) : null,
      addressAm: p.address?.am ? truncateStr(p.address.am, 255) : null,
      linkedSince: Number.isFinite(p.since) ? p.since : null,
      isFeatured: Boolean(p.featured),
      logoMediaId: ptrLogoId,
      status: p.status === 'draft' ? 'draft' : 'published',
      createdAt: toDate(p.createdAt),
      updatedAt: toDate(p.updatedAt),
      deletedAt: toNullableDate(p.deletedAt),
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  // 6. Materials
  const materialIdMap = new Map<string, number>();
  for (let i = 0; i < (snap.materials ?? []).length; i += 1) {
    const m = snap.materials[i];
    const imageMediaId = await resolveMediaTx(m.image);
    const catId = categoryIdMap.get(m.categoryId) ?? fallbackCategoryId;
    const inserted = await tx
      .insert(materials)
      .values({
        categoryId: catId,
        sku: `IMP-${i + 1}-${crypto.randomBytes(2).toString('hex')}`,
        nameEn: truncateStr(m.name?.en || 'Material', 180),
        nameAm: m.name?.am ? truncateStr(m.name.am, 180) : null,
        brand: truncateStr(m.brand || 'Standard', 120),
        specEn: truncateStr(m.spec?.en || '-', 180),
        specAm: m.spec?.am ? truncateStr(m.spec.am, 180) : null,
        unitEn: truncateStr(m.unit?.en || 'pcs', 40),
        unitAm: m.unit?.am ? truncateStr(m.unit.am, 40) : null,
        descriptionEn: m.description?.en ?? null,
        descriptionAm: m.description?.am ?? null,
        imageInitials: truncateStr(m.imageInitials || 'MT', 4),
        imageMediaId,
        status: m.status === 'draft' ? 'draft' : 'published',
        createdAt: toDate(m.createdAt),
        updatedAt: toDate(m.updatedAt),
        deletedAt: toNullableDate(m.deletedAt),
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: materials.id });
    materialIdMap.set(m.id, inserted[0].id);
  }

  // 7. Material Prices & Price History
  const seenPricePairs = new Set<string>();
  let pricesCount = 0;
  for (const pr of snap.prices ?? []) {
    const matId = materialIdMap.get(pr.materialId);
    const supId = supplierIdMap.get(pr.supplierId);
    if (!matId || !supId) continue;
    const pairKey = `${matId}:${supId}`;
    if (seenPricePairs.has(pairKey)) continue;
    seenPricePairs.add(pairKey);

    await tx.insert(materialPrices).values({
      materialId: matId,
      supplierId: supId,
      priceEtb: Number.isFinite(pr.priceETB) ? pr.priceETB : 0,
      inStock: Boolean(pr.inStock),
      minOrder: Math.max(1, Math.round(Number(pr.minOrder) || 1)),
      priceUpdatedAt: toDate(pr.updatedAt),
      createdAt: toDate(pr.createdAt),
      updatedAt: toDate(pr.updatedAt),
      deletedAt: toNullableDate(pr.deletedAt),
      createdBy: actorId,
      updatedBy: actorId,
    });
    pricesCount += 1;
  }

  let historyCount = 0;
  for (const ph of snap.priceHistory ?? []) {
    const matId = materialIdMap.get(ph.materialId);
    const supId = supplierIdMap.get(ph.supplierId);
    if (!matId || !supId) continue;
    await tx.insert(priceHistory).values({
      materialId: matId,
      supplierId: supId,
      oldPrice: ph.oldPriceETB !== null && Number.isFinite(ph.oldPriceETB) ? ph.oldPriceETB : null,
      newPrice: Number.isFinite(ph.newPriceETB) ? ph.newPriceETB : 0,
      changedBy: actorId,
      changedAt: toDate(ph.changedAt),
      source: ph.source === 'csv_import' ? 'import' : 'manual',
    });
    historyCount += 1;
  }

  // 8. Projects & Images
  for (let i = 0; i < (snap.projects ?? []).length; i += 1) {
    const p = snap.projects[i];
    const resolvedIds: number[] = [];
    const seenIds = new Set<number>();
    for (const img of p.images ?? []) {
      const mId = await resolveMediaTx(img);
      if (mId && !seenIds.has(mId)) {
        seenIds.add(mId);
        resolvedIds.push(mId);
      }
    }
    const coverMediaId = resolvedIds[p.coverIndex] ?? resolvedIds[0] ?? null;
    const parsedYear = Number.parseInt(String(p.year ?? ''), 10);

    const inserted = await tx
      .insert(projects)
      .values({
        titleEn: truncateStr(p.title?.en || 'Project', 200),
        titleAm: p.title?.am ? truncateStr(p.title.am, 200) : null,
        descriptionEn: p.description?.en ?? '',
        descriptionAm: p.description?.am ?? null,
        trade: truncateStr(p.trade || 'gypsum', 120),
        location: truncateStr(p.location || 'Addis Ababa', 160),
        areaSqm: Number.isFinite(p.areaSqm) ? p.areaSqm : null,
        year: Number.isFinite(parsedYear) ? parsedYear : null,
        status: p.status === 'draft' ? 'draft' : 'published',
        workStatus: p.workStatus === 'ongoing' ? 'ongoing' : 'completed',
        progressPct:
          p.progressPct !== null && p.progressPct !== undefined && Number.isFinite(Number(p.progressPct))
            ? Math.max(0, Math.min(100, Math.round(Number(p.progressPct))))
            : null,
        currentPhaseEn: p.currentPhase?.en ? truncateStr(p.currentPhase.en, 160) : null,
        currentPhaseAm: p.currentPhase?.am ? truncateStr(p.currentPhase.am, 160) : null,
        isFeatured: Boolean(p.featured),
        showOnBanner: p.showOnBanner !== undefined ? Boolean(p.showOnBanner) : true,
        sortOrder: Number.isFinite(p.galleryOrder) ? p.galleryOrder : i + 1,
        coverMediaId,
        createdAt: toDate(p.createdAt),
        updatedAt: toDate(p.updatedAt),
        deletedAt: toNullableDate(p.deletedAt),
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: projects.id });

    for (let j = 0; j < resolvedIds.length; j += 1) {
      await tx.insert(projectImages).values({
        projectId: inserted[0].id,
        mediaId: resolvedIds[j],
        sortOrder: j + 1,
      });
    }
  }

  // 9. Properties, Features & Images
  const propertyIdMap = new Map<string, number>();
  for (const prop of snap.properties ?? []) {
    const inserted = await tx
      .insert(properties)
      .values({
        titleEn: truncateStr(prop.title?.en || 'Property', 220),
        titleAm: prop.title?.am ? truncateStr(prop.title.am, 220) : null,
        type: truncateStr(prop.type || 'apartment', 30),
        status: truncateStr(prop.status || 'available', 20),
        priceEtb: Number.isFinite(prop.priceETB) ? prop.priceETB : 0,
        priceNegotiable: Boolean(prop.priceNegotiable),
        area: truncateStr(prop.area || 'Addis Ababa', 100),
        city: truncateStr(prop.city || 'Addis Ababa', 80),
        addressEn: truncateStr(prop.address?.en || 'Addis Ababa', 255),
        addressAm: prop.address?.am ? truncateStr(prop.address.am, 255) : null,
        bedrooms: Math.max(0, Math.round(Number(prop.bedrooms) || 0)),
        bathrooms: Math.max(0, Math.round(Number(prop.bathrooms) || 0)),
        areaSqm: Number.isFinite(prop.areaSqm) ? prop.areaSqm : 0,
        plotSqm: prop.plotSqm !== undefined && Number.isFinite(prop.plotSqm) ? prop.plotSqm : null,
        floors: Math.max(1, Math.round(Number(prop.floors) || 1)),
        parking: Math.max(0, Math.round(Number(prop.parking) || 0)),
        yearBuilt: Number.isFinite(prop.yearBuilt) ? prop.yearBuilt : null,
        finishLevel: truncateStr(prop.finishLevel || 'standard', 20),
        finishedByMhf: Boolean(prop.finishedByMHF),
        descriptionEn: prop.description?.en ?? '',
        descriptionAm: prop.description?.am ?? null,
        isFeatured: Boolean(prop.featured),
        listedAt: toDate(prop.createdAt),
        createdAt: toDate(prop.createdAt),
        updatedAt: toDate(prop.updatedAt),
        deletedAt: toNullableDate(prop.deletedAt),
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: properties.id });

    const propDbId = inserted[0].id;
    propertyIdMap.set(prop.id, propDbId);

    const featEn = prop.features?.en ?? [];
    const featAm = prop.features?.am ?? [];
    const maxFeats = Math.max(featEn.length, featAm.length);
    for (let fIdx = 0; fIdx < maxFeats; fIdx += 1) {
      const enVal = (featEn[fIdx] ?? '').trim();
      const amVal = (featAm[fIdx] ?? '').trim();
      if (!enVal && !amVal) continue;
      await tx.insert(propertyFeatures).values({
        propertyId: propDbId,
        featureEn: truncateStr(enVal || amVal, 180),
        featureAm: amVal ? truncateStr(amVal, 180) : null,
        sortOrder: fIdx + 1,
      });
    }

    const seenPropMedia = new Set<number>();
    let imgIdx = 0;
    for (const img of prop.images ?? []) {
      const mId = await resolveMediaTx(img);
      if (mId && !seenPropMedia.has(mId)) {
        seenPropMedia.add(mId);
        imgIdx += 1;
        await tx.insert(propertyImages).values({
          propertyId: propDbId,
          mediaId: mId,
          sortOrder: imgIdx,
        });
      }
    }
  }

  // 10. Ads
  for (const ad of snap.ads ?? []) {
    const adImgId = await resolveMediaTx(ad.image);
    await tx.insert(ads).values({
      titleEn: truncateStr(ad.title?.en || 'Promotion', 180),
      titleAm: ad.title?.am ? truncateStr(ad.title.am, 180) : null,
      textEn: ad.body?.en ?? '',
      textAm: ad.body?.am ?? null,
      imageMediaId: adImgId,
      linkUrl: truncateStr(ad.linkUrl || '/#contact', 500),
      placement: truncateStr(ad.placement || 'home_banner', 40),
      startsAt: toNullableDate(ad.startDate),
      endsAt: toNullableDate(ad.endDate),
      isActive: Boolean(ad.active),
      createdAt: toDate(ad.createdAt),
      updatedAt: toDate(ad.updatedAt),
      deletedAt: toNullableDate(ad.deletedAt),
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  // 11. Social Posts
  for (let i = 0; i < (snap.socialPosts ?? []).length; i += 1) {
    const post = snap.socialPosts[i];
    const posterMediaId = await resolveMediaTx(post.thumbnailUrl);
    await tx.insert(socialPosts).values({
      platform: truncateStr(post.platform || 'tiktok', 20),
      url: truncateStr(post.url || '', 500),
      externalId: post.videoId ? truncateStr(post.videoId, 120) : null,
      posterMediaId,
      captionEn: truncateStr(post.caption?.en || '', 300),
      captionAm: post.caption?.am ? truncateStr(post.caption.am, 300) : null,
      isFeatured: Boolean(post.featured),
      sortOrder: Number.isFinite(post.sortOrder) ? post.sortOrder : i + 1,
      status: post.status === 'draft' ? 'draft' : 'published',
      createdAt: toDate(post.createdAt),
      updatedAt: toDate(post.updatedAt),
      deletedAt: toNullableDate(post.deletedAt),
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  // 12. FAQs
  for (let i = 0; i < (snap.faqs ?? []).length; i += 1) {
    const f = snap.faqs[i];
    await tx.insert(faqs).values({
      category: truncateStr(f.category || 'timelines', 30),
      questionEn: truncateStr(f.question?.en || '', 500),
      questionAm: truncateStr(f.question?.am || f.question?.en || '', 500),
      answerEn: f.answer?.en ?? '',
      answerAm: f.answer?.am ?? f.answer?.en ?? '',
      highlightEn: truncateStr(f.highlight?.en || '', 300),
      highlightAm: truncateStr(f.highlight?.am || '', 300),
      actionType: truncateStr(f.actionType || 'none', 30),
      sortOrder: Number.isFinite(f.sortOrder) ? f.sortOrder : i + 1,
      isPublished: f.status !== 'draft',
      createdAt: toDate(f.createdAt),
      updatedAt: toDate(f.updatedAt),
      deletedAt: toNullableDate(f.deletedAt),
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  // 13. Estimator Trades & Recipes
  const trades = snap.estimatorConfig?.trades ?? [];
  for (let i = 0; i < trades.length; i += 1) {
    const tr = trades[i];
    const insertedTrade = await tx
      .insert(estimatorTrades)
      .values({
        tradeKey: truncateStr(tr.id || `trade-${i + 1}`, 100),
        labelEn: truncateStr(tr.labelEn || tr.id || `Trade ${i + 1}`, 160),
        labelAm: truncateStr(tr.labelAm || tr.labelEn || '', 160),
        laborMinPerDay: Number.isFinite(tr.laborMinPerDay) ? tr.laborMinPerDay : 600,
        laborMaxPerDay: Number.isFinite(tr.laborMaxPerDay) ? tr.laborMaxPerDay : 1000,
        baseDays: Math.max(1, Math.round(Number(tr.baseDays) || 10)),
        crewSize: Math.max(1, Math.round(Number(tr.crewSize) || 3)),
        laborMinPerSqm: Number.isFinite(tr.laborMinPerSqm) ? tr.laborMinPerSqm : 500,
        laborMaxPerSqm: Number.isFinite(tr.laborMaxPerSqm) ? tr.laborMaxPerSqm : 800,
        laborBillingMode: tr.laborBillingMode === 'per_sqm' ? 'per_sqm' : 'per_day',
        sortOrder: Number.isFinite(tr.sortOrder) ? tr.sortOrder : i + 1,
        isActive: tr.active !== undefined ? Boolean(tr.active) : true,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: estimatorTrades.id });

    for (let j = 0; j < (tr.materials ?? []).length; j += 1) {
      const rec = tr.materials[j];
      const matDbId = materialIdMap.get(rec.materialId) ?? null;
      await tx.insert(estimatorTradeMaterials).values({
        estimatorTradeId: insertedTrade[0].id,
        materialId: matDbId,
        categoryFallback: truncateStr(rec.categoryFallback || 'cement', 40),
        unitsPerSqm: Number.isFinite(rec.unitsPerSqm) ? rec.unitsPerSqm : 1,
        sortOrder: j + 1,
      });
    }
  }

  // 14. Inquiries, Trades, Notes & Notifications
  const inquiryIdMap = new Map<string, number>();
  for (let i = 0; i < (snap.inquiries ?? []).length; i += 1) {
    const inq = snap.inquiries[i];
    const refCode = truncateStr(`MF-IMP-${i + 1}-${crypto.randomBytes(2).toString('hex')}`, 32);
    const insertedInq = await tx
      .insert(inquiries)
      .values({
        referenceCode: refCode,
        type: truncateStr(inq.type || 'quote', 30),
        status: truncateStr(inq.status || 'new', 20),
        isRead: Boolean(inq.read),
        customerName: truncateStr(inq.customerName || 'Customer', 160),
        phone: truncateStr(inq.phone || '', 40),
        email: inq.email ? truncateStr(inq.email, 191) : null,
        propertyType: inq.propertyType ? truncateStr(inq.propertyType, 80) : null,
        areaSqm: inq.areaSqm ? truncateStr(inq.areaSqm, 40) : null,
        message: inq.message ?? '',
        materialId: inq.materialId ? (materialIdMap.get(inq.materialId) ?? null) : null,
        supplierId: inq.supplierId ? (supplierIdMap.get(inq.supplierId) ?? null) : null,
        quotedPrice:
          inq.quotedPriceETB !== undefined && Number.isFinite(inq.quotedPriceETB)
            ? inq.quotedPriceETB
            : null,
        propertyId: inq.propertyId ? (propertyIdMap.get(inq.propertyId) ?? null) : null,
        createdAt: toDate(inq.createdAt),
        updatedAt: toDate(inq.updatedAt),
        deletedAt: toNullableDate(inq.deletedAt),
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: inquiries.id });

    const inqDbId = insertedInq[0].id;
    inquiryIdMap.set(inq.id, inqDbId);

    const seenTrades = new Set<string>();
    for (const tr of inq.trades ?? []) {
      const cleanTr = truncateStr(tr, 80);
      if (cleanTr && !seenTrades.has(cleanTr)) {
        seenTrades.add(cleanTr);
        await tx.insert(inquiryTrades).values({
          inquiryId: inqDbId,
          trade: cleanTr,
        });
      }
    }

    for (const nt of inq.notes ?? []) {
      if (!nt.text?.trim()) continue;
      await tx.insert(inquiryNotes).values({
        inquiryId: inqDbId,
        userId: actorId,
        note: nt.text,
        createdAt: toDate(nt.createdAt),
      });
    }
  }

  for (const n of snap.notifications ?? []) {
    await tx.insert(notificationLog).values({
      inquiryId: n.inquiryId ? (inquiryIdMap.get(n.inquiryId) ?? null) : null,
      toEmail: truncateStr(n.to || '', 191),
      subject: truncateStr(n.subject || '', 255),
      status: n.status === 'Failed' ? 'failed' : 'sent',
      createdAt: toDate(n.sentAt),
    });
  }

  return {
    settings: settingRows.length,
    material_categories: (snap.materialCategories ?? []).length,
    suppliers: (snap.suppliers ?? []).length,
    partners: (snap.partners ?? []).length,
    materials: (snap.materials ?? []).length,
    material_prices: pricesCount,
    price_history: historyCount,
    projects: (snap.projects ?? []).length,
    properties: (snap.properties ?? []).length,
    ads: (snap.ads ?? []).length,
    social_posts: (snap.socialPosts ?? []).length,
    faqs: (snap.faqs ?? []).length,
    estimator_trades: trades.length,
    inquiries: (snap.inquiries ?? []).length,
    notification_log: (snap.notifications ?? []).length,
  };
}
