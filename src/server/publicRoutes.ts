import { asc, desc, eq, isNull, and, lte, gte, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  ads,
  companyProfile,
  estimatorTradeMaterials,
  estimatorTrades,
  faqs,
  materialCategories,
  materialPrices,
  materials,
  partners,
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
import { ensureDatabaseSeeded } from '../db/seed.ts';
import { DEFAULT_ESTIMATOR_CONFIG, parseProjectTrades } from '../data/finishingData.ts';
import { HttpError } from '../middleware/auth.ts';
import { getMediaUrlMap, isSafeLinkUrl, parseNumericId, toIso } from './helpers.ts';

function splitCsvSetting(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function normalizeMaterialIcon(icon: string | null | undefined): string {
  switch ((icon ?? '').trim()) {
    case 'Grid2x2':
    case 'Grid3x3':
      return 'Grid2x2';
    case 'Paintbrush':
      return 'Paintbrush';
    case 'Sparkles':
      return 'Sparkles';
    case 'Zap':
      return 'Zap';
    case 'Droplets':
      return 'Droplets';
    case 'Trees':
      return 'Trees';
    case 'Wrench':
      return 'Wrench';
    default:
      return 'Layers';
  }
}

export async function getPublicBootstrapPayload() {
  await ensureDatabaseSeeded();

  const [
    settingRows,
    profileRows,
    teamRows,
    serviceRows,
    projectRows,
    projectImgRows,
    supplierRows,
    partnerRows,
    categoryRows,
    materialRows,
    priceRows,
    propertyRows,
    featureRows,
    propertyImgRows,
    adRows,
    socialRows,
    faqRows,
    tradeRows,
    recipeRows,
  ] = await Promise.all([
    db.select().from(settings).where(isNull(settings.deletedAt)),
    db.select().from(companyProfile).where(isNull(companyProfile.deletedAt)).limit(1),
    db
      .select()
      .from(teamMembers)
      .where(and(isNull(teamMembers.deletedAt), eq(teamMembers.isPublished, true)))
      .orderBy(asc(teamMembers.sortOrder), asc(teamMembers.id)),
    db
      .select()
      .from(services)
      .where(and(isNull(services.deletedAt), eq(services.isPublished, true)))
      .orderBy(asc(services.sortOrder), asc(services.id)),
    db
      .select()
      .from(projects)
      .where(and(isNull(projects.deletedAt), eq(projects.status, 'published')))
      .orderBy(asc(projects.sortOrder), desc(projects.id)),
    db
      .select()
      .from(projectImages)
      .orderBy(asc(projectImages.sortOrder), asc(projectImages.id)),
    db
      .select()
      .from(suppliers)
      .where(and(isNull(suppliers.deletedAt), eq(suppliers.status, 'published')))
      .orderBy(desc(suppliers.isFeatured), asc(suppliers.nameEn)),
    db
      .select()
      .from(partners)
      .where(and(isNull(partners.deletedAt), eq(partners.status, 'published')))
      .orderBy(desc(partners.isFeatured), asc(partners.nameEn)),
    db
      .select()
      .from(materialCategories)
      .where(isNull(materialCategories.deletedAt))
      .orderBy(asc(materialCategories.sortOrder), asc(materialCategories.id)),
    db
      .select()
      .from(materials)
      .where(and(isNull(materials.deletedAt), eq(materials.status, 'published')))
      .orderBy(asc(materials.id)),
    db.select().from(materialPrices).where(isNull(materialPrices.deletedAt)),
    db
      .select()
      .from(properties)
      .where(isNull(properties.deletedAt))
      .orderBy(desc(properties.isFeatured), desc(properties.listedAt)),
    db
      .select()
      .from(propertyFeatures)
      .orderBy(asc(propertyFeatures.sortOrder), asc(propertyFeatures.id)),
    db
      .select()
      .from(propertyImages)
      .orderBy(asc(propertyImages.sortOrder), asc(propertyImages.id)),
    db
      .select()
      .from(ads)
      .where(and(isNull(ads.deletedAt), eq(ads.isActive, true)))
      .orderBy(desc(ads.id)),
    db
      .select()
      .from(socialPosts)
      .where(and(isNull(socialPosts.deletedAt), eq(socialPosts.status, 'published')))
      .orderBy(asc(socialPosts.sortOrder), desc(socialPosts.id)),
    db
      .select()
      .from(faqs)
      .where(and(isNull(faqs.deletedAt), eq(faqs.isPublished, true)))
      .orderBy(asc(faqs.sortOrder), asc(faqs.id)),
    db
      .select()
      .from(estimatorTrades)
      .where(and(isNull(estimatorTrades.deletedAt), eq(estimatorTrades.isActive, true)))
      .orderBy(asc(estimatorTrades.sortOrder), asc(estimatorTrades.id)),
    db
      .select()
      .from(estimatorTradeMaterials)
      .orderBy(asc(estimatorTradeMaterials.sortOrder), asc(estimatorTradeMaterials.id)),
  ]);

  const sMap = new Map<string, string>();
  for (const row of settingRows) {
    sMap.set(row.settingKey, (row.settingValue ?? '').trim());
  }

  // Batch collect all referenced media IDs
  const mediaIds: Array<number | null | undefined> = [];
  for (const prof of profileRows) mediaIds.push(prof.logoMediaId);
  for (const tm of teamRows) mediaIds.push(tm.photoId);
  for (const pr of projectRows) mediaIds.push(pr.coverMediaId);
  for (const pi of projectImgRows) mediaIds.push(pi.mediaId);
  for (const sup of supplierRows) mediaIds.push(sup.logoMediaId);
  for (const ptr of partnerRows) mediaIds.push(ptr.logoMediaId);
  for (const mat of materialRows) mediaIds.push(mat.imageMediaId);
  for (const pim of propertyImgRows) mediaIds.push(pim.mediaId);
  for (const ad of adRows) mediaIds.push(ad.imageMediaId);
  for (const soc of socialRows) mediaIds.push(soc.posterMediaId);

  const brandLogoSetting = sMap.get('brand_logo');
  const brandLogoNumeric =
    brandLogoSetting && /^\d+$/.test(brandLogoSetting) ? Number(brandLogoSetting) : null;
  if (brandLogoNumeric) mediaIds.push(brandLogoNumeric);

  const mediaMap = await getMediaUrlMap(mediaIds);

  const socialPlatforms = ['tiktok', 'telegram', 'instagram', 'facebook', 'youtube'] as const;
  const socialLinks = socialPlatforms.map((plt) => ({
    id: plt,
    url: sMap.get(`social_${plt}_url`) || '',
    enabled: (sMap.get(`social_${plt}_enabled`) ?? '1') === '1',
  }));

  const profileRow = profileRows[0];
  const gm = teamRows[0];
  const logoFromSetting = brandLogoNumeric
    ? mediaMap.get(brandLogoNumeric) ?? null
    : brandLogoSetting || null;
  const logoFromProfile = profileRow?.logoMediaId ? mediaMap.get(profileRow.logoMediaId) ?? null : null;

  const settingsPayload = {
    phone: sMap.get('contact_phone') || '',
    email: sMap.get('contact_email') || '',
    officeAddressEn: sMap.get('office_address_en') || '',
    officeAddressAm: sMap.get('office_address_am') || '',
    workingHoursEn: sMap.get('working_hours_en') || '',
    workingHoursAm: sMap.get('working_hours_am') || '',
    heroHeadlineEn: sMap.get('hero_headline_en') || 'Modern Home Finishing',
    heroHeadlineAm: sMap.get('hero_headline_am') || 'ሞደርን ሆም ፊኒሺንግ',
    heroSubtitleEn: sMap.get('hero_subtitle_en') || '',
    heroSubtitleAm: sMap.get('hero_subtitle_am') || '',
    licenseName: sMap.get('license_name') || '',
    establishedEc: sMap.get('established_ec') || '',
    logo: logoFromProfile ?? logoFromSetting,
    socialLinks,
  };

  const companyProfilePayload = {
    storyEn: profileRow?.storyEn || '',
    storyAm: profileRow?.storyAm || profileRow?.storyEn || '',
    missionEn: profileRow?.missionEn || '',
    missionAm: profileRow?.missionAm || profileRow?.missionEn || '',
    visionEn: profileRow?.visionEn || '',
    visionAm: profileRow?.visionAm || profileRow?.visionEn || '',
    yearsExperience: profileRow?.yearsExperience ?? 18,
    projectsCompleted: profileRow?.projectsCompleted ?? 120,
    happyClients: profileRow?.happyClients ?? 110,
    generalManagerEn: gm?.name || '',
    generalManagerAm: gm?.name || '',
    generalManagerRoleEn: gm?.roleEn || '',
    generalManagerRoleAm: gm?.roleAm || '',
    generalManagerPhoto: gm?.photoId ? mediaMap.get(gm.photoId) ?? null : null,
    values: [
      {
        id: 'quality',
        titleEn: sMap.get('value_quality_title_en') || 'High Quality',
        titleAm: sMap.get('value_quality_title_am') || 'ከፍተኛ ጥራት',
        descriptionEn: sMap.get('value_quality_desc_en') || '',
        descriptionAm: sMap.get('value_quality_desc_am') || '',
      },
      {
        id: 'punctuality',
        titleEn: sMap.get('value_punctuality_title_en') || 'Punctuality',
        titleAm: sMap.get('value_punctuality_title_am') || 'ሰዓት አክባሪነት',
        descriptionEn: sMap.get('value_punctuality_desc_en') || '',
        descriptionAm: sMap.get('value_punctuality_desc_am') || '',
      },
    ],
    trackRecordEn: sMap.get('track_record_en') || '',
    trackRecordAm: sMap.get('track_record_am') || '',
    realEstateProjects: splitCsvSetting(sMap.get('real_estate_projects')),
    addisAreas: splitCsvSetting(sMap.get('addis_areas')),
    regionalCities: splitCsvSetting(sMap.get('regional_cities')),
  };

  // Map project images
  const projImgByPid = new Map<number, string[]>();
  for (const pi of projectImgRows) {
    const url = mediaMap.get(pi.mediaId);
    if (!url) continue;
    const list = projImgByPid.get(pi.projectId) ?? [];
    list.push(url);
    projImgByPid.set(pi.projectId, list);
  }

  const mappedProjects = projectRows.map((p) => {
    const parsedTrade = parseProjectTrades(p.trade);
    const coverUrl = p.coverMediaId ? mediaMap.get(p.coverMediaId) ?? null : null;
    const gallery: string[] = [];
    if (coverUrl) gallery.push(coverUrl);
    for (const url of projImgByPid.get(p.id) ?? []) {
      if (!gallery.includes(url)) gallery.push(url);
    }

    const areaVal = p.areaSqm ?? 0;
    const areaText = areaVal > 0 ? `${Number(areaVal.toFixed(2))} m²` : '—';

    return {
      id: String(p.id),
      title: p.titleEn,
      titleAm: p.titleAm || p.titleEn,
      category: parsedTrade.category,
      filterCategories: parsedTrade.filterCategories,
      categoryLabel: parsedTrade.labelEn,
      categoryLabelAm: parsedTrade.labelAm,
      location: p.location,
      year: p.year ? String(p.year) : '',
      area: areaText,
      image: gallery[0] ?? '',
      images: gallery,
      featured: p.isFeatured,
      workStatus: p.workStatus === 'ongoing' ? 'ongoing' : 'completed',
      progressPct: p.progressPct ?? null,
      currentPhase: p.currentPhaseEn || '',
      currentPhaseAm: p.currentPhaseAm || p.currentPhaseEn || '',
      showOnBanner: p.showOnBanner,
      summary: p.descriptionEn,
      summaryAm: p.descriptionAm || p.descriptionEn,
      trades: parsedTrade.tradesEn,
      tradesAm: parsedTrade.tradesAm,
    };
  });

  const catIdToSlug = new Map<number, string>();
  const mappedCategories = categoryRows.map((c) => {
    catIdToSlug.set(c.id, c.slug);
    return {
      id: c.slug,
      name: { en: c.nameEn, am: c.nameAm || c.nameEn },
      icon: normalizeMaterialIcon(c.icon),
    };
  });

  const materialMap = new Map<number, typeof materialRows[number]>();
  for (const m of materialRows) materialMap.set(m.id, m);

  const publishedMatIdsBySupplier = new Map<number, { en: string[]; am: string[] }>();
  for (const pr of priceRows) {
    const mat = materialMap.get(pr.materialId);
    if (!mat) continue;
    const entry = publishedMatIdsBySupplier.get(pr.supplierId) ?? { en: [], am: [] };
    if (entry.en.length < 12 && !entry.en.includes(mat.nameEn)) {
      entry.en.push(mat.nameEn);
      entry.am.push(mat.nameAm || mat.nameEn);
    }
    publishedMatIdsBySupplier.set(pr.supplierId, entry);
  }

  const mappedSuppliers = supplierRows.map((s) => {
    const mats = publishedMatIdsBySupplier.get(s.id);
    const cat = s.category || 'cement';
    return {
      id: String(s.id),
      name: { en: s.nameEn, am: s.nameAm || s.nameEn },
      category: cat,
      description: { en: s.descriptionEn || '', am: s.descriptionAm || s.descriptionEn || '' },
      materials: mats && mats.en.length > 0 ? mats : { en: [cat], am: [cat] },
      linkType: s.linkType,
      phone: s.phone,
      email: s.email || '',
      website: s.website && isSafeLinkUrl(s.website, false) ? s.website : null,
      logo: s.logoMediaId ? mediaMap.get(s.logoMediaId) ?? null : null,
      address: { en: s.addressEn || '', am: s.addressAm || s.addressEn || '' },
      since: s.linkedSince ?? 0,
      featured: s.isFeatured,
    };
  });

  const mappedPartners = partnerRows.map((ptr) => ({
    id: String(ptr.id),
    name: { en: ptr.nameEn, am: ptr.nameAm || ptr.nameEn },
    description: {
      en: ptr.descriptionEn || '',
      am: ptr.descriptionAm || ptr.descriptionEn || '',
    },
    specialty: ptr.category,
    linkType: ptr.linkType,
    phone: ptr.phone,
    email: ptr.email || '',
    website: ptr.website && isSafeLinkUrl(ptr.website, false) ? ptr.website : null,
    logo: ptr.logoMediaId ? mediaMap.get(ptr.logoMediaId) ?? null : null,
    address: { en: ptr.addressEn || '', am: ptr.addressAm || ptr.addressEn || '' },
    since: ptr.linkedSince ?? 0,
    featured: ptr.isFeatured,
  }));

  const mappedMaterials = materialRows.map((m) => ({
    id: String(m.id),
    categoryId: catIdToSlug.get(m.categoryId) || 'cement',
    name: { en: m.nameEn, am: m.nameAm || m.nameEn },
    brand: m.brand,
    spec: { en: m.specEn, am: m.specAm || m.specEn },
    unit: { en: m.unitEn, am: m.unitAm || m.unitEn },
    description: { en: m.descriptionEn || '', am: m.descriptionAm || m.descriptionEn || '' },
    image: m.imageMediaId ? mediaMap.get(m.imageMediaId) ?? undefined : undefined,
    imageInitials: m.imageInitials || 'MT',
  }));

  const activeSupplierIds = new Set(supplierRows.map((s) => s.id));
  const mappedPrices = priceRows
    .filter((pr) => materialMap.has(pr.materialId) && activeSupplierIds.has(pr.supplierId))
    .map((pr) => ({
      materialId: String(pr.materialId),
      supplierId: String(pr.supplierId),
      priceETB: pr.priceEtb,
      inStock: pr.inStock,
      minOrder: pr.minOrder,
      updatedAt: toIso(pr.priceUpdatedAt ?? pr.updatedAt) ?? new Date().toISOString(),
    }));

  const featByPid = new Map<number, { en: string[]; am: string[] }>();
  for (const f of featureRows) {
    const entry = featByPid.get(f.propertyId) ?? { en: [], am: [] };
    entry.en.push(f.featureEn);
    entry.am.push(f.featureAm || f.featureEn);
    featByPid.set(f.propertyId, entry);
  }

  const propImgByPid = new Map<number, string[]>();
  for (const pim of propertyImgRows) {
    const url = mediaMap.get(pim.mediaId);
    if (!url) continue;
    const list = propImgByPid.get(pim.propertyId) ?? [];
    list.push(url);
    propImgByPid.set(pim.propertyId, list);
  }

  const mappedProperties = propertyRows.map((prop) => ({
    id: String(prop.id),
    title: { en: prop.titleEn, am: prop.titleAm || prop.titleEn },
    type: prop.type,
    status: prop.status,
    priceETB: prop.priceEtb,
    priceNegotiable: prop.priceNegotiable,
    location: { area: prop.area, city: prop.city },
    address: { en: prop.addressEn, am: prop.addressAm || prop.addressEn },
    bedrooms: prop.bedrooms,
    bathrooms: prop.bathrooms,
    areaSqm: prop.areaSqm,
    plotSqm: prop.plotSqm ?? null,
    floors: prop.floors,
    parking: prop.parking,
    yearBuilt: prop.yearBuilt ?? 0,
    finishLevel: prop.finishLevel,
    finishedByMHF: prop.finishedByMhf,
    features: featByPid.get(prop.id) ?? { en: [], am: [] },
    description: { en: prop.descriptionEn, am: prop.descriptionAm || prop.descriptionEn },
    images: propImgByPid.get(prop.id) ?? [],
    featured: prop.isFeatured,
    listedAt: toIso(prop.listedAt ?? prop.createdAt) ?? new Date().toISOString(),
  }));

  const nowMs = Date.now();
  const mappedAds = adRows
    .filter((a) => {
      if (a.startsAt && a.startsAt.getTime() > nowMs) return false;
      if (a.endsAt && a.endsAt.getTime() < nowMs) return false;
      return true;
    })
    .map((a) => ({
      id: String(a.id),
      title: { en: a.titleEn, am: a.titleAm || a.titleEn },
      text: { en: a.textEn, am: a.textAm || a.textEn },
      image: a.imageMediaId ? mediaMap.get(a.imageMediaId) ?? undefined : undefined,
      linkUrl: a.linkUrl || '/#contact',
      placement: a.placement,
      active: a.isActive,
      startDate: toIso(a.startsAt) ?? undefined,
      endDate: toIso(a.endsAt) ?? undefined,
    }));

  const mappedSocial = socialRows.map((soc) => ({
    id: String(soc.id),
    platform: soc.platform,
    url: soc.url,
    videoId: soc.externalId ?? null,
    thumbnailUrl: soc.posterMediaId ? mediaMap.get(soc.posterMediaId) ?? null : null,
    caption: { en: soc.captionEn, am: soc.captionAm || soc.captionEn },
    featured: soc.isFeatured,
    sortOrder: soc.sortOrder,
  }));

  const mappedFaqs = faqRows.map((f) => ({
    id: String(f.id),
    category: f.category,
    questionEn: f.questionEn,
    questionAm: f.questionAm || f.questionEn,
    answerEn: f.answerEn,
    answerAm: f.answerAm || f.answerEn,
    highlightEn: f.highlightEn || '',
    highlightAm: f.highlightAm || '',
    actionType: f.actionType || 'none',
    sortOrder: f.sortOrder,
  }));

  const mappedServices = serviceRows.map((svc, idx) => ({
    id: String(svc.id),
    number: String(idx + 1).padStart(2, '0'),
    key: svc.slug,
    title: svc.titleEn,
    titleAm: svc.titleAm || svc.titleEn,
    description: svc.descriptionEn,
    descriptionAm: svc.descriptionAm || svc.descriptionEn,
    deliverables: [],
    priceFrom: svc.priceFrom ?? null,
    priceTo: svc.priceTo ?? null,
    unit: svc.unit ?? null,
  }));

  const recipesByTradeId = new Map<number, typeof recipeRows>();
  for (const rec of recipeRows) {
    const arr = recipesByTradeId.get(rec.estimatorTradeId) ?? [];
    arr.push(rec);
    recipesByTradeId.set(rec.estimatorTradeId, arr);
  }

  let propertyMultipliers = DEFAULT_ESTIMATOR_CONFIG.propertyMultipliers;
  let tierMultipliers = DEFAULT_ESTIMATOR_CONFIG.tierMultipliers;
  try {
    const rawProp = sMap.get('estimator_property_multipliers');
    if (rawProp) propertyMultipliers = JSON.parse(rawProp);
  } catch {
    // keep default
  }
  try {
    const rawTier = sMap.get('estimator_tier_multipliers');
    if (rawTier) tierMultipliers = JSON.parse(rawTier);
  } catch {
    // keep default
  }

  const estimatorConfig = {
    trades:
      tradeRows.length > 0
        ? tradeRows.map((t) => ({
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
            materials: (recipesByTradeId.get(t.id) ?? []).map((rec) => {
              const linkedMat = rec.materialId ? materialMap.get(rec.materialId) : undefined;
              return {
                materialId: rec.materialId ? String(rec.materialId) : '',
                categoryFallback: rec.categoryFallback || 'cement',
                unitsPerSqm: rec.unitsPerSqm,
                labelEn: linkedMat?.nameEn,
                labelAm: linkedMat?.nameAm ?? linkedMat?.nameEn,
              };
            }),
          }))
        : DEFAULT_ESTIMATOR_CONFIG.trades,
    propertyMultipliers,
    tierMultipliers,
    updatedAt: new Date().toISOString(),
  };

  return {
    settings: settingsPayload,
    companyProfile: companyProfilePayload,
    services: mappedServices,
    projects: mappedProjects,
    suppliers: mappedSuppliers,
    partners: mappedPartners,
    materialCategories: mappedCategories,
    materials: mappedMaterials,
    prices: mappedPrices,
    properties: mappedProperties,
    ads: mappedAds,
    socialPosts: mappedSocial,
    faqs: mappedFaqs,
    estimatorConfig,
  };
}

export async function getPublicPropertyById(rawId: string) {
  await ensureDatabaseSeeded();
  const id = parseNumericId(rawId);

  const rows = await db
    .select()
    .from(properties)
    .where(and(eq(properties.id, id), isNull(properties.deletedAt)))
    .limit(1);

  if (rows.length === 0) {
    throw new HttpError(404, 'Property not found.');
  }

  const prop = rows[0];
  const [featRows, imgRows] = await Promise.all([
    db
      .select()
      .from(propertyFeatures)
      .where(eq(propertyFeatures.propertyId, id))
      .orderBy(asc(propertyFeatures.sortOrder), asc(propertyFeatures.id)),
    db
      .select()
      .from(propertyImages)
      .where(eq(propertyImages.propertyId, id))
      .orderBy(asc(propertyImages.sortOrder), asc(propertyImages.id)),
  ]);

  const mediaMap = await getMediaUrlMap(imgRows.map((i) => i.mediaId));

  return {
    id: String(prop.id),
    title: { en: prop.titleEn, am: prop.titleAm || prop.titleEn },
    type: prop.type,
    status: prop.status,
    priceETB: prop.priceEtb,
    priceNegotiable: prop.priceNegotiable,
    location: { area: prop.area, city: prop.city },
    address: { en: prop.addressEn, am: prop.addressAm || prop.addressEn },
    bedrooms: prop.bedrooms,
    bathrooms: prop.bathrooms,
    areaSqm: prop.areaSqm,
    plotSqm: prop.plotSqm ?? null,
    floors: prop.floors,
    parking: prop.parking,
    yearBuilt: prop.yearBuilt ?? 0,
    finishLevel: prop.finishLevel,
    finishedByMHF: prop.finishedByMhf,
    features: {
      en: featRows.map((f) => f.featureEn),
      am: featRows.map((f) => f.featureAm || f.featureEn),
    },
    description: { en: prop.descriptionEn, am: prop.descriptionAm || prop.descriptionEn },
    images: imgRows
      .map((im) => mediaMap.get(im.mediaId))
      .filter((u): u is string => Boolean(u)),
    featured: prop.isFeatured,
    listedAt: toIso(prop.listedAt ?? prop.createdAt) ?? new Date().toISOString(),
  };
}
