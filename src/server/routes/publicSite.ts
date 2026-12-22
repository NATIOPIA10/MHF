import type {RowDataPacket} from 'mysql2/promise';
import {queryOne, queryRows} from '../db';
import {
  apiError,
  findLocalUploadFile,
  formatPublicMediaUrl,
  isSafeLinkUrl,
  normalizeSupplierCategory,
  parseNumericId,
  parseProjectTrades,
  supplierCategoryLabels,
  toIsoDate,
} from '../helpers';

async function prioritizeAvailableUploads(urls: string[]): Promise<string[]> {
  if (urls.length <= 1) return urls;
  const available: string[] = [];
  const missing: string[] = [];
  for (const url of urls) {
    if (url.startsWith('/uploads/')) {
      if (findLocalUploadFile(url)) {
        available.push(url);
      } else {
        try {
          const blob = await queryOne<RowDataPacket>(
            'SELECT 1 FROM media_blobs WHERE stored_name = ? LIMIT 1',
            [url.split('?')[0]],
          );
          if (blob) available.push(url);
          else missing.push(url);
        } catch {
          missing.push(url);
        }
      }
    } else {
      available.push(url);
    }
  }
  return [...available, ...missing];
}

function normalizeMaterialIcon(icon: string): string {
  switch (icon.trim()) {
    case 'Layers':
    case 'Package':
    case 'Boxes':
      return 'Layers';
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

export async function mapPublicPropertyRow(r: RowDataPacket) {
  const pid = Number(r.id);
  const fRows = await queryRows<RowDataPacket>(
    'SELECT feature_en, feature_am FROM property_features WHERE property_id = ? ORDER BY sort_order ASC, id ASC',
    [pid],
  );
  const featuresEn = fRows.map((f) => String(f.feature_en));
  const featuresAm = fRows.map((f) => String(f.feature_am || f.feature_en));

  const imgRows = await queryRows<RowDataPacket>(
    'SELECT m.stored_name FROM property_images pi INNER JOIN media m ON m.id = pi.media_id WHERE pi.property_id = ? AND m.deleted_at IS NULL ORDER BY pi.sort_order ASC, pi.id ASC',
    [pid],
  );
  const rawImages = imgRows
    .map((ir) => formatPublicMediaUrl(String(ir.stored_name ?? '')))
    .filter((u): u is string => u !== null);
  const images = await prioritizeAvailableUploads(rawImages);

  const validTypes = ['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'];
  const validStatuses = ['available', 'reserved', 'sold'];
  const validFinish = ['basic', 'standard', 'premium'];

  return {
    id: String(r.id),
    title: {
      en: String(r.title_en),
      am: String(r.title_am || r.title_en),
    },
    type: validTypes.includes(String(r.type)) ? String(r.type) : 'villa',
    status: validStatuses.includes(String(r.status)) ? String(r.status) : 'available',
    priceETB: Number(r.price_etb),
    priceNegotiable: Number(r.price_negotiable) === 1,
    location: {
      area: String(r.area),
      city: String(r.city ?? 'Addis Ababa'),
    },
    address: {
      en: String(r.address_en),
      am: String(r.address_am || r.address_en),
    },
    bedrooms: Number(r.bedrooms),
    bathrooms: Number(r.bathrooms),
    areaSqm: Number(r.area_sqm),
    plotSqm: r.plot_sqm !== null && r.plot_sqm !== undefined ? Number(r.plot_sqm) : null,
    floors: Number(r.floors),
    parking: Number(r.parking),
    yearBuilt: r.year_built !== null && r.year_built !== undefined ? Number(r.year_built) : 0,
    finishLevel: validFinish.includes(String(r.finish_level)) ? String(r.finish_level) : 'standard',
    finishedByMHF: Number(r.finished_by_mhf) === 1,
    features: {en: featuresEn, am: featuresAm},
    description: {
      en: String(r.description_en),
      am: String(r.description_am || r.description_en),
    },
    images,
    featured: Number(r.is_featured) === 1,
    listedAt: toIsoDate(r.listed_at ?? r.created_at) ?? new Date().toISOString(),
  };
}

async function loadPublicSettings() {
  const allowedKeys = [
    'contact_phone',
    'contact_email',
    'office_address_en',
    'office_address_am',
    'working_hours_en',
    'working_hours_am',
    'hero_headline_en',
    'hero_headline_am',
    'hero_subtitle_en',
    'hero_subtitle_am',
    'license_name',
    'established_ec',
    'alert_from_name',
    'brand_logo',
    'social_tiktok_url',
    'social_tiktok_enabled',
    'social_youtube_url',
    'social_youtube_enabled',
    'social_facebook_url',
    'social_facebook_enabled',
    'social_telegram_url',
    'social_telegram_enabled',
    'social_instagram_url',
    'social_instagram_enabled',
    'page_properties_enabled',
    'page_materials_enabled',
    'page_partners_enabled',
  ];
  const ph = allowedKeys.map(() => '?').join(', ');
  const rows = await queryRows<RowDataPacket>(
    `SELECT setting_key, setting_value FROM settings WHERE deleted_at IS NULL AND setting_key IN (${ph})`,
    allowedKeys,
  );
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[String(r.setting_key)] = String(r.setting_value ?? '').trim();
  }

  let licenseName = map.license_name ?? '';
  let establishedEc = map.established_ec ?? '';
  let phone = map.contact_phone ?? '';
  let email = map.contact_email ?? '';
  let officeAddressEn = map.office_address_en ?? '';
  let officeAddressAm = map.office_address_am ?? '';
  let workingHoursEn = map.working_hours_en ?? '';
  let workingHoursAm = map.working_hours_am ?? '';

  if (!licenseName || !establishedEc || !phone || !email || !officeAddressEn || !workingHoursEn) {
    const cpRow = await queryOne<RowDataPacket>(
      'SELECT story_en FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1',
    );
    const storyEn = String(cpRow?.story_en ?? '').trim();
    if (!establishedEc && !('established_ec' in map)) {
      const m = storyEn.match(/\b(19|20)\d{2}\s*E\.C\./i);
      if (m) establishedEc = m[0].replace(/\s+/g, ' ').trim().toUpperCase();
    }
    if (!licenseName && !('license_name' in map)) {
      if (
        storyEn.toLowerCase().includes('tilahun building contractor') ||
        (map.alert_from_name ?? '').toLowerCase().includes('tilahun building contractor')
      ) {
        licenseName = 'TILAHUN BUILDING CONTRACTOR';
      }
    }
    if (cpRow) {
      if (!phone) phone = '+251 960 131 020';
      if (!email && storyEn) email = 'Modernhomefinishing27@gmail.com';
      if (!officeAddressEn) officeAddressEn = 'Addis Ababa, opposite Lebu Medhane Alem';
      if (!officeAddressAm) officeAddressAm = 'አዲስ አበባ፣ ለቡ መድኃኔዓለም ፊት ለፊት';
      if (!workingHoursEn) workingHoursEn = 'Mon – Sat · 8:30 AM – 6:00 PM';
      if (!workingHoursAm) workingHoursAm = 'ሰኞ – ቅዳሜ · ከጠዋቱ 2:30 – ምሽቱ 12:00';
    }
  }

  const socialLinks = ['tiktok', 'telegram', 'youtube', 'facebook', 'instagram'].map((platform) => {
    const rawUrl = map[`social_${platform}_url`] ?? '';
    const isSafe = Boolean(rawUrl) && isSafeLinkUrl(rawUrl, false) && rawUrl.toLowerCase().startsWith('https://');
    const enabledFlag = (map[`social_${platform}_enabled`] ?? '0') === '1';
    return {
      id: platform,
      url: isSafe ? rawUrl : '',
      enabled: enabledFlag && isSafe,
    };
  });

  return {
    phone,
    email,
    officeAddressEn,
    officeAddressAm,
    workingHoursEn,
    workingHoursAm,
    heroHeadlineEn: map.hero_headline_en ?? '',
    heroHeadlineAm: map.hero_headline_am ?? '',
    heroSubtitleEn: map.hero_subtitle_en ?? '',
    heroSubtitleAm: map.hero_subtitle_am ?? '',
    licenseName,
    establishedEc,
    logo: formatPublicMediaUrl(map.brand_logo ?? '') ?? '',
    socialLinks,
    pageVisibility: {
      properties: (map.page_properties_enabled ?? '1') !== '0',
      materials: (map.page_materials_enabled ?? '1') !== '0',
      partners: (map.page_partners_enabled ?? '1') !== '0',
    },
  };
}

async function loadPublicCompanyProfile() {
  const profile =
    (await queryOne<RowDataPacket>(
      'SELECT story_en, story_am, mission_en, mission_am, vision_en, vision_am, years_experience, projects_completed, happy_clients FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1',
    )) ?? ({} as RowDataPacket);

  const gmRow =
    (await queryOne<RowDataPacket>(
      'SELECT t.name, t.role_en, t.role_am, m.stored_name AS photo_path FROM team_members t LEFT JOIN media m ON m.id = t.photo_id AND m.deleted_at IS NULL WHERE t.deleted_at IS NULL AND t.is_published = 1 ORDER BY t.sort_order ASC, t.id ASC LIMIT 1',
    )) ?? ({} as RowDataPacket);

  const valKeys = [
    'value_quality_title_en',
    'value_quality_title_am',
    'value_quality_desc_en',
    'value_quality_desc_am',
    'value_punctuality_title_en',
    'value_punctuality_title_am',
    'value_punctuality_desc_en',
    'value_punctuality_desc_am',
    'track_record_en',
    'track_record_am',
    'real_estate_projects',
    'addis_areas',
    'regional_cities',
  ];
  const valRows = await queryRows<RowDataPacket>(
    `SELECT setting_key, setting_value FROM settings WHERE deleted_at IS NULL AND setting_key IN (${valKeys.map(() => '?').join(', ')})`,
    valKeys,
  );
  const valMap: Record<string, string> = {};
  for (const vr of valRows) {
    valMap[String(vr.setting_key)] = String(vr.setting_value ?? '').trim();
  }

  const hasCompanyData = Object.keys(profile).length > 0;
  const values: Array<{id: string; titleEn: string; titleAm: string; descriptionEn: string; descriptionAm: string}> = [];

  const qTitleEn =
    'value_quality_title_en' in valMap ? valMap.value_quality_title_en : hasCompanyData ? 'High Quality' : '';
  const qDescEn =
    'value_quality_desc_en' in valMap
      ? valMap.value_quality_desc_en
      : hasCompanyData
        ? 'We deliver all our work with great care, ensuring that high quality standards are maintained.'
        : '';
  if (qTitleEn || qDescEn) {
    values.push({
      id: 'quality',
      titleEn: qTitleEn || 'High Quality',
      titleAm: valMap.value_quality_title_am || 'ከፍተኛ ጥራት',
      descriptionEn: qDescEn,
      descriptionAm:
        valMap.value_quality_desc_am || 'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
    });
  }

  const pTitleEn =
    'value_punctuality_title_en' in valMap ? valMap.value_punctuality_title_en : hasCompanyData ? 'Punctuality' : '';
  const pDescEn =
    'value_punctuality_desc_en' in valMap
      ? valMap.value_punctuality_desc_en
      : hasCompanyData
        ? 'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.'
        : '';
  if (pTitleEn || pDescEn) {
    values.push({
      id: 'punctuality',
      titleEn: pTitleEn || 'Punctuality',
      titleAm: valMap.value_punctuality_title_am || 'ሰዓት አክባሪነት',
      descriptionEn: pDescEn,
      descriptionAm: valMap.value_punctuality_desc_am || 'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
    });
  }

  const parseList = (raw: string) =>
    raw
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

  return {
    storyEn: String(profile.story_en ?? ''),
    storyAm: String(profile.story_am ?? ''),
    missionEn: String(profile.mission_en ?? ''),
    missionAm: String(profile.mission_am ?? ''),
    visionEn: String(profile.vision_en ?? ''),
    visionAm: String(profile.vision_am ?? ''),
    trackRecordEn:
      'track_record_en' in valMap
        ? valMap.track_record_en
        : hasCompanyData
          ? 'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.'
          : '',
    trackRecordAm:
      'track_record_am' in valMap
        ? valMap.track_record_am
        : hasCompanyData
          ? 'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።'
          : '',
    yearsExperience: Number(profile.years_experience ?? 0),
    projectsCompleted: Number(profile.projects_completed ?? 0),
    happyClients: Number(profile.happy_clients ?? 0),
    generalManagerEn: String(gmRow.name ?? ''),
    generalManagerAm: String(gmRow.name ?? ''),
    generalManagerRoleEn: String(gmRow.role_en ?? ''),
    generalManagerRoleAm: String(gmRow.role_am ?? ''),
    generalManagerPhoto: formatPublicMediaUrl(String(gmRow.photo_path ?? '')) ?? '',
    values,
    realEstateProjects:
      'real_estate_projects' in valMap
        ? parseList(valMap.real_estate_projects)
        : hasCompanyData
          ? ['Trakon Real Estate', 'Noh Real Estate', 'Reality Real Estate', 'Palm Real Estate', 'Hosea Real Estate']
          : [],
    addisAreas:
      'addis_areas' in valMap
        ? parseList(valMap.addis_areas)
        : hasCompanyData
          ? [
              'Lebu',
              'Jemo',
              'Likanda',
              'Bulbula',
              'Bole',
              'Gerji',
              'Ayat',
              'Haile Garment',
              'Enkulal Fabrika',
              'Piazza',
              'Arat Kilo',
              'Alem Bank',
              'Legetafo',
            ]
          : [],
    regionalCities:
      'regional_cities' in valMap
        ? parseList(valMap.regional_cities)
        : hasCompanyData
          ? ['Adama', 'Ambo', 'Welenchiti', 'Harar', 'Dire Dawa']
          : [],
  };
}

async function loadPublicServices() {
  const rows = await queryRows<RowDataPacket>(
    'SELECT id, slug, title_en, title_am, description_en, description_am, price_from, price_to, unit, sort_order FROM services WHERE deleted_at IS NULL AND is_published = 1 ORDER BY sort_order ASC, id ASC',
  );
  return rows
    .filter((r) => String(r.title_en ?? '').trim() !== '')
    .map((r, idx) => {
      const titleEn = String(r.title_en).trim();
      const titleAm = String(r.title_am ?? '').trim();
      const descEn = String(r.description_en ?? '').trim();
      const descAm = String(r.description_am ?? '').trim();
      const unit = String(r.unit ?? '').trim();
      return {
        id: String(r.id),
        number: String(idx + 1).padStart(2, '0'),
        key: String(r.slug ?? 'gypsum'),
        title: titleEn,
        titleAm: titleAm || titleEn,
        description: descEn,
        descriptionAm: descAm || descEn,
        deliverables: [],
        priceFrom: r.price_from !== null ? Number(r.price_from) : null,
        priceTo: r.price_to !== null ? Number(r.price_to) : null,
        unit: unit || null,
      };
    });
}

async function loadPublicProjects() {
  const rows = await queryRows<RowDataPacket>(
    "SELECT * FROM projects WHERE deleted_at IS NULL AND status = 'published' ORDER BY sort_order ASC, id DESC",
  );
  const projects = [];
  for (const r of rows) {
    const pid = Number(r.id);
    const parsedTrade = parseProjectTrades(String(r.trade ?? 'gypsum'));

    let coverUrl: string | null = null;
    if (r.cover_media_id !== null && r.cover_media_id !== undefined) {
      const cov = await queryOne<RowDataPacket>(
        'SELECT stored_name FROM media WHERE id = ? AND deleted_at IS NULL LIMIT 1',
        [Number(r.cover_media_id)],
      );
      if (cov) coverUrl = formatPublicMediaUrl(String(cov.stored_name ?? ''));
    }

    const imgRows = await queryRows<RowDataPacket>(
      'SELECT m.stored_name FROM project_images pi INNER JOIN media m ON m.id = pi.media_id WHERE pi.project_id = ? AND m.deleted_at IS NULL ORDER BY pi.sort_order ASC, pi.id ASC',
      [pid],
    );
    const rawGalleryImages: string[] = [];
    if (coverUrl) rawGalleryImages.push(coverUrl);
    for (const ir of imgRows) {
      const cand = formatPublicMediaUrl(String(ir.stored_name ?? ''));
      if (cand && !rawGalleryImages.includes(cand)) rawGalleryImages.push(cand);
    }
    const galleryImages = await prioritizeAvailableUploads(rawGalleryImages);

    const areaFloat = Number(r.area_sqm ?? 0);
    const areaText = areaFloat > 0 ? `${parseFloat(areaFloat.toFixed(2))} m²` : '—';
    const workStatus = String(r.work_status ?? 'completed') === 'ongoing' ? 'ongoing' : 'completed';
    const progressPct =
      r.progress_pct !== null && r.progress_pct !== undefined
        ? Math.max(0, Math.min(100, Number(r.progress_pct)))
        : null;
    const phaseEn = String(r.current_phase_en ?? '').trim();
    const phaseAm = String(r.current_phase_am ?? '').trim() || phaseEn;

    projects.push({
      id: String(r.id),
      title: String(r.title_en),
      titleAm: String(r.title_am || r.title_en),
      category: parsedTrade.category,
      filterCategories: parsedTrade.filterCategories,
      categoryLabel: parsedTrade.labelEn,
      categoryLabelAm: parsedTrade.labelAm,
      location: String(r.location),
      year: r.year !== null && r.year !== undefined ? String(r.year) : '',
      area: areaText,
      image: galleryImages[0] ?? '',
      images: galleryImages,
      featured: Number(r.is_featured) === 1,
      workStatus,
      progressPct,
      currentPhase: phaseEn,
      currentPhaseAm: phaseAm,
      showOnBanner: r.show_on_banner === undefined ? true : Number(r.show_on_banner) === 1,
      summary: String(r.description_en),
      summaryAm: String(r.description_am || r.description_en),
      trades: parsedTrade.tradesEn,
      tradesAm: parsedTrade.tradesAm,
    });
  }
  return projects;
}

async function loadPublicSuppliers() {
  const rows = await queryRows<RowDataPacket>(
    "SELECT s.*, m.stored_name AS logo_path FROM suppliers s LEFT JOIN media m ON m.id = s.logo_media_id AND m.deleted_at IS NULL WHERE s.deleted_at IS NULL AND s.status = 'published' ORDER BY s.is_featured DESC, s.name_en ASC",
  );
  const suppliers = [];
  for (const r of rows) {
    const sid = Number(r.id);
    const category = normalizeSupplierCategory(String(r.category ?? 'cement'));
    const catLabels = supplierCategoryLabels(category);
    const linkType = ['supplier', 'subcontractor', 'partner'].includes(String(r.link_type))
      ? String(r.link_type)
      : 'supplier';
    const matRows = await queryRows<RowDataPacket>(
      "SELECT DISTINCT m.id, m.name_en, m.name_am FROM material_prices mp INNER JOIN materials m ON m.id = mp.material_id WHERE mp.supplier_id = ? AND mp.deleted_at IS NULL AND m.deleted_at IS NULL AND m.status = 'published' ORDER BY m.id ASC LIMIT 12",
      [sid],
    );
    const matEn: string[] = [];
    const matAm: string[] = [];
    for (const mr of matRows) {
      const en = String(mr.name_en ?? '').trim();
      const am = String(mr.name_am ?? '').trim();
      if (en) {
        matEn.push(en);
        matAm.push(am || en);
      }
    }
    if (!matEn.length) {
      matEn.push(catLabels.en);
      matAm.push(catLabels.am);
    }
    const rawWebsite = String(r.website ?? '').trim();
    const website =
      rawWebsite && isSafeLinkUrl(rawWebsite, true) && /^https?:\/\//i.test(rawWebsite) ? rawWebsite : null;
    const sinceRaw = r.linked_since !== null && r.linked_since !== undefined ? Number(r.linked_since) : 0;

    suppliers.push({
      id: String(r.id),
      name: {en: String(r.name_en), am: String(r.name_am || r.name_en)},
      category,
      description: {
        en: String(r.description_en ?? ''),
        am: String(r.description_am || r.description_en || ''),
      },
      materials: {en: matEn, am: matAm},
      linkType,
      phone: String(r.phone ?? '').trim(),
      email: String(r.email ?? '').trim(),
      website,
      logo: formatPublicMediaUrl(String(r.logo_path ?? '')),
      address: {
        en: String(r.address_en ?? ''),
        am: String(r.address_am || r.address_en || ''),
      },
      since: sinceRaw >= 1901 && sinceRaw <= 2155 ? sinceRaw : 0,
      featured: Number(r.is_featured) === 1,
    });
  }
  return suppliers;
}

async function loadPublicPartners() {
  const rows = await queryRows<RowDataPacket>(
    "SELECT p.*, m.stored_name AS logo_path FROM partners p LEFT JOIN media m ON m.id = p.logo_media_id AND m.deleted_at IS NULL WHERE p.deleted_at IS NULL AND p.status = 'published' ORDER BY p.is_featured DESC, p.name_en ASC",
  );
  return rows.map((r) => {
    const rawWebsite = String(r.website ?? '').trim();
    const website =
      rawWebsite && isSafeLinkUrl(rawWebsite, true) && /^https?:\/\//i.test(rawWebsite) ? rawWebsite : null;
    const linkType = ['partner', 'subcontractor', 'consultant'].includes(String(r.link_type))
      ? String(r.link_type)
      : 'partner';
    const sinceRaw = r.linked_since !== null && r.linked_since !== undefined ? Number(r.linked_since) : 0;
    return {
      id: String(r.id),
      name: {en: String(r.name_en), am: String(r.name_am || r.name_en)},
      description: {
        en: String(r.description_en ?? ''),
        am: String(r.description_am || r.description_en || ''),
      },
      specialty: String(r.category ?? ''),
      linkType,
      phone: String(r.phone ?? '').trim(),
      email: String(r.email ?? '').trim(),
      website,
      logo: formatPublicMediaUrl(String(r.logo_path ?? '')),
      address: {
        en: String(r.address_en ?? ''),
        am: String(r.address_am || r.address_en || ''),
      },
      since: sinceRaw >= 1901 && sinceRaw <= 2155 ? sinceRaw : 0,
      featured: Number(r.is_featured) === 1,
    };
  });
}

async function loadPublicMaterialsCatalog() {
  const catRows = await queryRows<RowDataPacket>(
    'SELECT id, slug, name_en, name_am, icon, sort_order FROM material_categories WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC',
  );
  const categories = catRows.map((cr) => ({
    id: normalizeSupplierCategory(String(cr.slug ?? 'cement')),
    name: {en: String(cr.name_en), am: String(cr.name_am || cr.name_en)},
    icon: normalizeMaterialIcon(String(cr.icon ?? 'Layers')),
  }));

  const matRows = await queryRows<RowDataPacket>(
    "SELECT m.id, mc.slug AS category_slug, m.name_en, m.name_am, m.brand, m.spec_en, m.spec_am, m.unit_en, m.unit_am, m.description_en, m.description_am, m.image_initials, med.stored_name AS image_path FROM materials m INNER JOIN material_categories mc ON mc.id = m.category_id LEFT JOIN media med ON med.id = m.image_media_id AND med.deleted_at IS NULL WHERE m.deleted_at IS NULL AND m.status = 'published' AND mc.deleted_at IS NULL ORDER BY m.id ASC",
  );
  const materials = matRows.map((r) => ({
    id: String(r.id),
    categoryId: normalizeSupplierCategory(String(r.category_slug ?? 'cement')),
    name: {en: String(r.name_en), am: String(r.name_am || r.name_en)},
    brand: String(r.brand),
    spec: {en: String(r.spec_en), am: String(r.spec_am || r.spec_en)},
    unit: {en: String(r.unit_en), am: String(r.unit_am || r.unit_en)},
    description: {
      en: String(r.description_en ?? ''),
      am: String(r.description_am || r.description_en || ''),
    },
    imageInitials: String(r.image_initials || 'MT'),
    image: r.image_path ? formatPublicMediaUrl(String(r.image_path)) ?? undefined : undefined,
  }));

  const priceRows = await queryRows<RowDataPacket>(
    "SELECT mp.material_id, mp.supplier_id, mp.price_etb, mp.in_stock, mp.min_order, mp.price_updated_at FROM material_prices mp INNER JOIN materials m ON m.id = mp.material_id INNER JOIN material_categories mc ON mc.id = m.category_id INNER JOIN suppliers s ON s.id = mp.supplier_id WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND m.status = 'published' AND mc.deleted_at IS NULL AND s.deleted_at IS NULL AND s.status = 'published' ORDER BY mp.id ASC",
  );
  const prices = priceRows.map((r) => ({
    materialId: String(r.material_id),
    supplierId: String(r.supplier_id),
    priceETB: Number(r.price_etb),
    inStock: Number(r.in_stock) === 1,
    minOrder: Number(r.min_order),
    updatedAt: toIsoDate(r.price_updated_at) ?? new Date().toISOString(),
  }));

  return {categories, materials, prices};
}

async function loadPublicAds() {
  const rows = await queryRows<RowDataPacket>(
    "SELECT a.id, a.title_en, a.title_am, a.text_en, a.text_am, a.image_media_id, a.link_url, a.placement, a.starts_at, a.ends_at, m.stored_name AS image_path FROM ads a LEFT JOIN media m ON m.id = a.image_media_id AND m.deleted_at IS NULL WHERE a.deleted_at IS NULL AND a.is_active = 1 AND a.placement IN ('announcement_bar', 'home_banner', 'between_sections', 'materials_page') AND (a.starts_at IS NULL OR a.starts_at <= NOW()) AND (a.ends_at IS NULL OR a.ends_at >= NOW()) ORDER BY a.id DESC",
  );
  const total = rows.length;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);

  return rows
    .filter((r) => {
      const tEn = String(r.title_en ?? '').trim();
      const tAm = String(r.title_am ?? '').trim();
      const xEn = String(r.text_en ?? '').trim();
      const xAm = String(r.text_am ?? '').trim();
      return Boolean(tEn || tAm || xEn || xAm);
    })
    .map((r, idx) => {
      const titleEn = String(r.title_en ?? '').trim();
      const titleAm = String(r.title_am ?? '').trim();
      const textEn = String(r.text_en ?? '').trim();
      const textAm = String(r.text_am ?? '').trim();
      const rawUrl = String(r.link_url ?? '').trim();
      const rawStart = String(r.starts_at ?? '').trim().slice(0, 10);
      const rawEnd = String(r.ends_at ?? '').trim().slice(0, 10);
      return {
        id: `ad-${r.id}`,
        title: {en: titleEn, am: titleAm || titleEn},
        text: {en: textEn, am: textAm || textEn},
        ctaLabel: {en: 'Learn More', am: 'ተጨማሪ ይመልከቱ'},
        linkUrl: isSafeLinkUrl(rawUrl, false) ? rawUrl : '#contact',
        image: formatPublicMediaUrl(String(r.image_path ?? '')) ?? '',
        placement: String(r.placement),
        startsAt: /^\d{4}-\d{2}-\d{2}$/.test(rawStart) ? `${rawStart}T00:00:00` : `${yesterday}T00:00:00`,
        endsAt: /^\d{4}-\d{2}-\d{2}$/.test(rawEnd) ? `${rawEnd}T23:59:59` : `${nextYear}T23:59:59`,
        isActive: true,
        priority: Math.max(1, (total - idx) * 10),
      };
    });
}

async function loadPublicSocialPosts() {
  let rows: RowDataPacket[];
  try {
    rows = await queryRows<RowDataPacket>(
      "SELECT s.id, s.platform, s.url, s.external_id, s.caption_en, s.caption_am, s.is_featured, s.sort_order, m.stored_name AS poster_path FROM social_posts s LEFT JOIN media m ON m.id = s.poster_media_id AND m.deleted_at IS NULL WHERE s.deleted_at IS NULL AND s.status = 'published' ORDER BY s.sort_order ASC, s.id DESC",
    );
  } catch {
    rows = await queryRows<RowDataPacket>(
      "SELECT id, platform, url, external_id, caption_en, caption_am, is_featured, sort_order FROM social_posts WHERE deleted_at IS NULL AND status = 'published' ORDER BY sort_order ASC, id DESC",
    );
  }
  const posts = [];
  for (const r of rows) {
    const platform = String(r.platform ?? 'tiktok');
    const rawUrl = String(r.url ?? '').trim();
    if (!rawUrl || !isSafeLinkUrl(rawUrl, false)) continue;
    if (platform !== 'direct' && !rawUrl.toLowerCase().startsWith('https://')) continue;
    const url = platform === 'direct' ? formatPublicMediaUrl(rawUrl) ?? rawUrl : rawUrl;
    posts.push({
      id: String(r.id),
      platform,
      url,
      videoId: r.external_id && String(r.external_id).trim() ? String(r.external_id).trim() : null,
      thumbnailUrl: r.poster_path ? formatPublicMediaUrl(String(r.poster_path)) : null,
      caption: {
        en: String(r.caption_en),
        am: String(r.caption_am || r.caption_en),
      },
      featured: Number(r.is_featured) === 1,
      sortOrder: Number(r.sort_order ?? 0),
    });
  }
  return posts;
}

async function loadPublicFaqs() {
  try {
    const rows = await queryRows<RowDataPacket>(
      'SELECT id, category, question_en, question_am, answer_en, answer_am, highlight_en, highlight_am, action_type, sort_order FROM faqs WHERE deleted_at IS NULL AND is_published = 1 ORDER BY sort_order ASC, id ASC',
    );
    return rows
      .filter((r) => String(r.question_en ?? '').trim() && String(r.answer_en ?? '').trim())
      .map((r) => {
        const qEn = String(r.question_en).trim();
        const aEn = String(r.answer_en).trim();
        const hEn = String(r.highlight_en ?? '').trim();
        const cat = ['timelines', 'materials', 'payment'].includes(String(r.category))
          ? String(r.category)
          : 'timelines';
        const actionType = ['none', 'contact', 'materials'].includes(String(r.action_type))
          ? String(r.action_type)
          : 'none';
        return {
          id: String(r.id),
          category: cat,
          questionEn: qEn,
          questionAm: String(r.question_am ?? '').trim() || qEn,
          answerEn: aEn,
          answerAm: String(r.answer_am ?? '').trim() || aEn,
          highlightEn: hEn,
          highlightAm: String(r.highlight_am ?? '').trim() || hEn,
          actionType,
          sortOrder: Number(r.sort_order ?? 0),
        };
      });
  } catch {
    return [];
  }
}

export function defaultPropertyMultipliers() {
  return [
    {id: 'Apartment', labelEn: 'Apartment / Condo', labelAm: 'አፓርትመንት / ኮንዶሚኒየም', multiplier: 1.0},
    {id: 'Villa', labelEn: 'Private Villa', labelAm: 'ቪላ / የግል መኖሪያ', multiplier: 1.08},
    {id: 'Commercial', labelEn: 'Commercial / G+', labelAm: 'የንግድ ህንፃ / G+', multiplier: 1.12},
  ];
}

export function defaultTierMultipliers() {
  return [
    {
      id: 'standard',
      labelEn: 'Standard',
      labelAm: 'መደበኛ (Standard)',
      descEn: 'Clean local/regional grades',
      descAm: 'ጥራት ያለው መደበኛ ደረጃ',
      multiplier: 1.0,
    },
    {
      id: 'modern',
      labelEn: 'Modern Plus',
      labelAm: 'ዘመናዊ (Modern Plus)',
      descEn: 'Decorative paint & LED coves',
      descAm: 'ዲኮሬቲቭ ቀለም እና የውስጥ መብራት',
      multiplier: 1.32,
    },
    {
      id: 'executive',
      labelEn: 'Executive',
      labelAm: 'ልዩ (Executive)',
      descEn: 'Imported stone & custom joinery',
      descAm: 'የውጭ እብነበረድ እና ልዩ ዲዛይን',
      multiplier: 1.72,
    },
  ];
}

async function loadPublicEstimatorConfig() {
  let tradeRows: RowDataPacket[];
  try {
    tradeRows = await queryRows<RowDataPacket>(
      'SELECT id, trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, sort_order, is_active FROM estimator_trades WHERE deleted_at IS NULL AND is_active = 1 ORDER BY sort_order ASC, id ASC',
    );
  } catch {
    return null;
  }
  if (!tradeRows.length) return null;

  const trades = [];
  for (let idx = 0; idx < tradeRows.length; idx++) {
    const r = tradeRows[idx];
    const tid = Number(r.id);
    const recRows = await queryRows<RowDataPacket>(
      'SELECT etm.material_id, etm.category_fallback, etm.units_per_sqm, m.name_en AS material_name_en, m.name_am AS material_name_am FROM estimator_trade_materials etm LEFT JOIN materials m ON m.id = etm.material_id AND m.deleted_at IS NULL WHERE etm.estimator_trade_id = ? ORDER BY etm.sort_order ASC, etm.id ASC',
      [tid],
    );

    let itemRows: RowDataPacket[] = [];
    try {
      itemRows = await queryRows<RowDataPacket>(
        'SELECT item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active FROM estimator_trade_items WHERE estimator_trade_id = ? AND is_active = 1 ORDER BY sort_order ASC, id ASC',
        [tid],
      );
    } catch {
      itemRows = [];
    }

    const items = itemRows.map((it, itemIdx) => {
      let variants: unknown = undefined;
      if (it.variants_json) {
        try {
          const parsed = JSON.parse(String(it.variants_json));
          if (Array.isArray(parsed) && parsed.length > 0) variants = parsed;
        } catch {
          variants = undefined;
        }
      }
      return {
        id: String(it.item_key),
        sectionCode: String(it.section_code ?? ''),
        labelEn: String(it.label_en),
        labelAm: String(it.label_am || it.label_en),
        unitType: String(it.unit_type || 'sqm'),
        defaultQtyPer100Sqm: Number(it.default_qty_per_100_sqm ?? 0),
        minQty: Math.max(1, Number(it.min_qty ?? 1)),
        pricingMode: String(it.pricing_mode) === 'quality_quote' ? 'quality_quote' : 'etb_range',
        materialMinPerUnit: Number(it.material_min_per_unit ?? 0),
        materialMaxPerUnit: Number(it.material_max_per_unit ?? 0),
        laborMinPerUnit: Number(it.labor_min_per_unit ?? 0),
        laborMaxPerUnit: Number(it.labor_max_per_unit ?? 0),
        variants,
        qualityNotesEn: it.quality_notes_en ? String(it.quality_notes_en) : undefined,
        qualityNotesAm: it.quality_notes_am ? String(it.quality_notes_am) : undefined,
        sortOrder: Number(it.sort_order ?? itemIdx + 1),
        active: Number(it.is_active ?? 1) === 1,
      };
    });

    const sortOrder = Number(r.sort_order || idx + 1);
    trades.push({
      id: String(r.trade_key),
      numberCode: String(sortOrder).padStart(2, '0'),
      labelEn: String(r.label_en),
      labelAm: String(r.label_am || r.label_en),
      laborMinPerDay: Number(r.labor_min_per_day),
      laborMaxPerDay: Number(r.labor_max_per_day),
      baseDays: Math.max(1, Number(r.base_days)),
      crewSize: Math.max(1, Number(r.crew_size)),
      laborMinPerSqm: Number(r.labor_min_per_sqm),
      laborMaxPerSqm: Number(r.labor_max_per_sqm),
      laborBillingMode: String(r.labor_billing_mode) === 'per_sqm' ? 'per_sqm' : 'per_day',
      active: Number(r.is_active) === 1,
      sortOrder,
      materials: recRows.map((mr) => ({
        materialId: mr.material_id !== null ? String(mr.material_id) : '',
        categoryFallback: normalizeSupplierCategory(String(mr.category_fallback ?? 'cement')),
        unitsPerSqm: Number(mr.units_per_sqm),
        labelEn: String(mr.material_name_en ?? ''),
        labelAm: String(mr.material_name_am || mr.material_name_en || ''),
      })),
      items,
    });
  }

  let propertyMultipliers = defaultPropertyMultipliers();
  let tierMultipliers = defaultTierMultipliers();
  try {
    const sRows = await queryRows<RowDataPacket>(
      "SELECT setting_key, setting_value FROM settings WHERE deleted_at IS NULL AND setting_key IN ('estimator_property_multipliers', 'estimator_tier_multipliers')",
    );
    for (const sr of sRows) {
      const parsed = JSON.parse(String(sr.setting_value ?? ''));
      if (!Array.isArray(parsed) || !parsed.length) continue;
      if (sr.setting_key === 'estimator_property_multipliers') propertyMultipliers = parsed;
      if (sr.setting_key === 'estimator_tier_multipliers') tierMultipliers = parsed;
    }
  } catch {
    // Keep defaults
  }

  return {trades, propertyMultipliers, tierMultipliers};
}

export async function handlePublicSiteRoute(method: string, segments: string[]) {
  if (segments[0] !== 'public') return undefined;
  if (method !== 'GET') apiError(405, 'Method not allowed on public endpoints.');

  const sub = segments[1] ?? '';
  if (sub === 'bootstrap' && !segments[2]) {
    const [
      settings,
      companyProfile,
      services,
      projects,
      suppliers,
      partners,
      catalog,
      propRows,
      ads,
      socialPosts,
      faqs,
      estimatorConfig,
    ] = await Promise.all([
      loadPublicSettings(),
      loadPublicCompanyProfile(),
      loadPublicServices(),
      loadPublicProjects(),
      loadPublicSuppliers(),
      loadPublicPartners(),
      loadPublicMaterialsCatalog(),
      queryRows<RowDataPacket>('SELECT * FROM properties WHERE deleted_at IS NULL ORDER BY is_featured DESC, listed_at DESC'),
      loadPublicAds(),
      loadPublicSocialPosts(),
      loadPublicFaqs(),
      loadPublicEstimatorConfig(),
    ]);
    const properties = await Promise.all(propRows.map((r) => mapPublicPropertyRow(r)));
    return {
      status: 200,
      body: {
        settings,
        companyProfile,
        services,
        projects,
        suppliers,
        partners,
        materialCategories: catalog.categories,
        materials: catalog.materials,
        prices: catalog.prices,
        properties,
        ads,
        socialPosts,
        faqs,
        estimatorConfig,
      },
    };
  }

  if (sub === 'properties' && segments[2] && !segments[3]) {
    const id = parseNumericId(segments[2]);
    const row = await queryOne<RowDataPacket>(
      'SELECT * FROM properties WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id],
    );
    if (!row) apiError(404, 'Property not found.');
    return {status: 200, body: await mapPublicPropertyRow(row)};
  }

  apiError(404, 'Public endpoint not found.');
}
