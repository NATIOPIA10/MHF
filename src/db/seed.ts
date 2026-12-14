import crypto from 'node:crypto';
import path from 'node:path';
import { eq, sql } from 'drizzle-orm';
import {
  BRAND_INFO,
  COMPANY_PROFILE,
  DEFAULT_ESTIMATOR_CONFIG,
  DEFAULT_FAQS,
  PROJECTS,
  SOCIAL_LINKS,
  SUPPLIERS,
  TIKTOK_REELS,
} from '../data/finishingData.ts';
import { MATERIAL_CATEGORIES, MATERIALS, SUPPLIER_PRICES } from '../data/materialsData.ts';
import { PROPERTIES } from '../data/propertiesData.ts';
import { db } from './index.ts';
import {
  activityLog,
  ads,
  companyProfile,
  estimatorTradeMaterials,
  estimatorTrades,
  faqs,
  inquiries,
  inquiryTrades,
  materialCategories,
  materialPrices,
  materials,
  media,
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
  users,
} from './schema.ts';

export const DEFAULT_OWNER_EMAIL = 'natnaeltsedeke63@gmail.com';

type DbExecutor = Pick<
  typeof db,
  'select' | 'insert' | 'update' | 'delete' | 'execute'
>;

let seedPromise: Promise<void> | null = null;

function makeStoredKey(rawValue: string): string {
  if (rawValue.length <= 180 && !rawValue.startsWith('data:')) {
    return rawValue;
  }
  const digest = crypto.createHash('sha256').update(rawValue).digest('hex');
  return `hash:${digest}`;
}

export async function getOrCreateMediaSeed(
  executor: DbExecutor,
  urlPath: string,
  altEn?: string | null,
  altAm?: string | null,
  uploadedBy: number | null = null,
): Promise<number> {
  const trimmed = urlPath.trim();
  const storedKey = makeStoredKey(trimmed);

  const existing = await executor
    .select({ id: media.id })
    .from(media)
    .where(eq(media.storedKey, storedKey))
    .limit(1);

  if (existing.length > 0) {
    return existing[0].id;
  }

  const ext = path.extname(trimmed).toLowerCase();
  const mimeType =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : ext === '.mp4'
          ? 'video/mp4'
          : 'image/jpeg';

  const inserted = await executor
    .insert(media)
    .values({
      originalName: path.basename(trimmed) || 'image.jpg',
      storedKey,
      storedName: trimmed,
      mimeType,
      sizeBytes: 0,
      altEn: altEn ?? null,
      altAm: altAm ?? null,
      uploadedBy,
    })
    .returning({ id: media.id });

  return inserted[0].id;
}

export async function syncPostgresSequences(executor: DbExecutor): Promise<void> {
  const tableNames = [
    'users',
    'rate_limits',
    'activity_log',
    'media',
    'settings',
    'company_profile',
    'team_members',
    'services',
    'projects',
    'project_images',
    'suppliers',
    'partners',
    'material_categories',
    'materials',
    'material_prices',
    'price_history',
    'price_imports',
    'properties',
    'property_features',
    'property_images',
    'ads',
    'social_posts',
    'faqs',
    'estimator_trades',
    'estimator_trade_materials',
    'inquiries',
    'inquiry_trades',
    'inquiry_notes',
    'notification_log',
  ];

  for (const tbl of tableNames) {
    await executor.execute(
      sql.raw(
        `SELECT setval(pg_get_serial_sequence('${tbl}', 'id'), COALESCE((SELECT MAX(id) FROM "${tbl}"), 1), COALESCE((SELECT COUNT(*) > 0 FROM "${tbl}"), false));`,
      ),
    );
  }
}

export async function seedCompanyBaseline(
  executor: DbExecutor,
  actorId: number | null,
  options: { includeShowcase?: boolean } = {},
): Promise<void> {
  const includeShowcase = options.includeShowcase ?? false;

  // 1. Settings
  const settingRows: Array<{ key: string; value: string; group: string }> = [
    { key: 'contact_phone', value: BRAND_INFO.phoneDisplay, group: 'contact' },
    { key: 'contact_email', value: BRAND_INFO.email, group: 'contact' },
    { key: 'office_address_en', value: BRAND_INFO.officeAddressEn, group: 'contact' },
    { key: 'office_address_am', value: BRAND_INFO.officeAddressAm, group: 'contact' },
    { key: 'working_hours_en', value: BRAND_INFO.officeHoursEn, group: 'contact' },
    { key: 'working_hours_am', value: BRAND_INFO.officeHoursAm, group: 'contact' },
    { key: 'hero_headline_en', value: 'Modern Home Finishing', group: 'hero' },
    { key: 'hero_headline_am', value: 'ሞደርን ሆም ፊኒሺንግ', group: 'hero' },
    {
      key: 'hero_subtitle_en',
      value: 'Building, Interior & Exterior Finishing Works',
      group: 'hero',
    },
    {
      key: 'hero_subtitle_am',
      value: 'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች',
      group: 'hero',
    },
    { key: 'license_name', value: BRAND_INFO.licenseName, group: 'general' },
    { key: 'established_ec', value: BRAND_INFO.establishedEc, group: 'general' },
    { key: 'value_quality_title_en', value: 'High Quality', group: 'profile' },
    { key: 'value_quality_title_am', value: 'ከፍተኛ ጥራት', group: 'profile' },
    {
      key: 'value_quality_desc_en',
      value:
        'We deliver all our work with great care, ensuring that high quality standards are maintained.',
      group: 'profile',
    },
    {
      key: 'value_quality_desc_am',
      value:
        'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
      group: 'profile',
    },
    { key: 'value_punctuality_title_en', value: 'Punctuality', group: 'profile' },
    { key: 'value_punctuality_title_am', value: 'ሰዓት አክባሪነት', group: 'profile' },
    {
      key: 'value_punctuality_desc_en',
      value:
        'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.',
      group: 'profile',
    },
    {
      key: 'value_punctuality_desc_am',
      value:
        'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
      group: 'profile',
    },
    { key: 'track_record_en', value: COMPANY_PROFILE.trackRecordEn, group: 'profile' },
    { key: 'track_record_am', value: COMPANY_PROFILE.trackRecordAm, group: 'profile' },
    {
      key: 'real_estate_projects',
      value: COMPANY_PROFILE.realEstateProjects.join(', '),
      group: 'profile',
    },
    {
      key: 'addis_areas',
      value: COMPANY_PROFILE.addisAreas.join(', '),
      group: 'profile',
    },
    {
      key: 'regional_cities',
      value: COMPANY_PROFILE.regionalCities.join(', '),
      group: 'profile',
    },
    { key: 'alert_recipient_email', value: BRAND_INFO.email, group: 'notifications' },
    {
      key: 'alert_from_name',
      value: 'Modern Home Finishing — Tilahun Building Contractor',
      group: 'notifications',
    },
    {
      key: 'estimator_property_multipliers',
      value: JSON.stringify(DEFAULT_ESTIMATOR_CONFIG.propertyMultipliers),
      group: 'estimator',
    },
    {
      key: 'estimator_tier_multipliers',
      value: JSON.stringify(DEFAULT_ESTIMATOR_CONFIG.tierMultipliers),
      group: 'estimator',
    },
  ];

  for (const s of SOCIAL_LINKS) {
    settingRows.push({ key: `social_${s.id}_url`, value: s.url, group: 'social' });
    settingRows.push({
      key: `social_${s.id}_enabled`,
      value: s.enabled ? '1' : '0',
      group: 'social',
    });
  }

  for (const row of settingRows) {
    await executor
      .insert(settings)
      .values({
        settingKey: row.key,
        settingValue: row.value,
        settingGroup: row.group,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .onConflictDoNothing({ target: settings.settingKey });
  }

  // 2. Company Profile (id: 1)
  const existingProfile = await executor
    .select({ id: companyProfile.id })
    .from(companyProfile)
    .where(eq(companyProfile.id, 1))
    .limit(1);

  if (existingProfile.length === 0) {
    await executor.insert(companyProfile).values({
      id: 1,
      storyEn: COMPANY_PROFILE.overviewEn,
      storyAm: COMPANY_PROFILE.overviewAm,
      missionEn: COMPANY_PROFILE.missionEn,
      missionAm: COMPANY_PROFILE.missionAm,
      visionEn: COMPANY_PROFILE.visionEn,
      visionAm: COMPANY_PROFILE.visionAm,
      yearsExperience: 18,
      projectsCompleted: 120,
      happyClients: 110,
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  // 3. General Manager (Team Member)
  const existingTeam = await executor.select({ id: teamMembers.id }).from(teamMembers).limit(1);
  if (existingTeam.length === 0) {
    const gmMediaId = await getOrCreateMediaSeed(
      executor,
      '/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg',
      'Engineer Tilahun Geremew, General Manager of Modern Home Finishing',
      'ኢንጂነር ጥላሁን ገረመው፣ የሞደርን ሆም ፊኒሺንግ ዋና ስራ አስኪያጅ',
      actorId,
    );
    await executor.insert(teamMembers).values({
      name: BRAND_INFO.generalManagerEn,
      roleEn: 'General Manager',
      roleAm: 'ዋና ስራ አስኪያጅ',
      bioEn:
        'Over 18 years of extensive experience in the construction and building finishing sector, leading Modern Home Finishing (Tilahun Building Contractor, est. 2010 E.C.).',
      bioAm:
        'በግንባታ እና በህንፃ ማጠናቀቂያ ዘርፍ ከ18 ዓመት በላይ ሰፊ ልምድ ያላቸው የሞደርን ሆም ፊኒሺንግ (ጥላሁን የህንፃ ስራ ተቋራጭ) ዋና ስራ አስኪያጅ።',
      photoId: gmMediaId,
      sortOrder: 1,
      isPublished: true,
      createdBy: actorId,
      updatedBy: actorId,
    });
  }

  // 4. Official 6 Services
  const officialServices = [
    {
      slug: 'aluminum-metal-works',
      titleEn: 'Aluminum and Metal Works',
      titleAm: 'የአልሙኒየም እና የብረታ ብረት ሥራዎች',
      descriptionEn:
        'Modern Aluminum Windows and Doors; Various Metal Works and Security-Related Installations.',
      descriptionAm:
        'ዘመናዊ የአልሙኒየም መስኮቶችና በሮች እንዲሁም የተለያዩ የብረታ ብረት እና የደህንነት ሥራዎች።',
      sortOrder: 1,
    },
    {
      slug: 'painting-decorative-works',
      titleEn: 'Painting and Decorative Works',
      titleAm: 'የቀለም እና የማስዋቢያ ሥራዎች',
      descriptionEn:
        'Interior Paints: Turkish and Italian decorative paints. Exterior Paints: Contextra, Jotun, Granite Finish & Quartz Paint.',
      descriptionAm:
        'የውስጥ ቀለሞች (የቱርክና የጣሊያን ዲኮሬቲቭ) እና የውጭ ቀለሞች (ኮንቴክስትራ፣ ጆቱን፣ ግራናይት ፊኒሽ እና ኳርትዝ)።',
      sortOrder: 2,
    },
    {
      slug: 'cornice-gypsum-works',
      titleEn: 'Cornice and Gypsum Works',
      titleAm: 'የኮርኒስ እና የጂፕሰም ሥራዎች',
      descriptionEn:
        'Installation and finishing of modern gypsum designs; works involving integrated lighting.',
      descriptionAm:
        'ዘመናዊ የጂፕሰም ዲዛይኖችን እና ኮርኒሶችን ከተቀናጀ መብራት ጋር መግጠምና ማጠናቀቅ።',
      sortOrder: 3,
    },
    {
      slug: 'electrical-lighting-installation',
      titleEn: 'Electrical and Lighting Installation',
      titleAm: 'የኤሌክትሪክ እና የመብራት ገጠማ',
      descriptionEn:
        'Complete electrical wiring; spotlights, LED strips, and chandeliers installation.',
      descriptionAm:
        'ሙሉ የኤሌክትሪክ ዝርጋታ፣ ስፖትላይቶች፣ የኤልኢዲ ስትሪፖች እና ቻንድለር መብራቶች ገጠማ።',
      sortOrder: 4,
    },
    {
      slug: 'plumbing-water-line-works',
      titleEn: 'Plumbing and Water Line Works',
      titleAm: 'የቧንቧ እና የውሃ መስመር ሥራዎች',
      descriptionEn:
        'Plumbing installation for modern bathrooms and kitchens; installation and repair of sanitary fixtures.',
      descriptionAm:
        'ለዘመናዊ መታጠቢያ ቤቶች እና ኩሽናዎች የቧንቧ ዝርጋታ እና የሳኒተሪ ዕቃዎች ገጠማና ጥገና።',
      sortOrder: 5,
    },
    {
      slug: 'floor-wall-tiling',
      titleEn: 'Floor and Wall Tiling',
      titleAm: 'የወለል እና የግድግዳ ንጣፍ ሥራዎች',
      descriptionEn: 'Ceramic and Granite Tiling Works; Parquet Flooring Works.',
      descriptionAm: 'የሴራሚክ እና የግራናይት ንጣፍ ሥራዎች እንዲሁም የፓርኬ ወለል ንጣፍ ሥራዎች።',
      sortOrder: 6,
    },
  ];

  for (const svc of officialServices) {
    await executor
      .insert(services)
      .values({
        ...svc,
        isPublished: true,
        createdBy: actorId,
        updatedBy: actorId,
      })
      .onConflictDoNothing({ target: services.slug });
  }

  // 5. Material Categories (8 standard categories)
  const categoryIdBySlug = new Map<string, number>();
  for (let i = 0; i < MATERIAL_CATEGORIES.length; i += 1) {
    const cat = MATERIAL_CATEGORIES[i];
    const existing = await executor
      .select({ id: materialCategories.id })
      .from(materialCategories)
      .where(eq(materialCategories.slug, cat.id))
      .limit(1);

    if (existing.length > 0) {
      categoryIdBySlug.set(cat.id, existing[0].id);
    } else {
      const inserted = await executor
        .insert(materialCategories)
        .values({
          slug: cat.id,
          nameEn: cat.name.en,
          nameAm: cat.name.am,
          icon: cat.icon,
          sortOrder: i + 1,
          createdBy: actorId,
          updatedBy: actorId,
        })
        .returning({ id: materialCategories.id });
      categoryIdBySlug.set(cat.id, inserted[0].id);
    }
  }

  // 6. Real Estate Partners (5 verified real estate developers)
  const existingPartners = await executor.select({ id: partners.id }).from(partners).limit(1);
  if (existingPartners.length === 0) {
    const partnerRows = [
      {
        nameEn: 'Trakon Real Estate',
        nameAm: 'ትራኮን ሪል እስቴት',
        descriptionEn:
          'Real estate development partner for Modern Home Finishing residential apartment and finishing project handovers in Addis Ababa.',
        descriptionAm:
          'ከሞደርን ሆም ፊኒሺንግ ጋር በአዲስ አበባ የመኖሪያ አፓርትመንቶች እና የፊኒሺንግ ሥራዎች አጋር የሆነ የሪል እስቴት ልማት ድርጅት።',
      },
      {
        nameEn: 'Noh Real Estate',
        nameAm: 'ኖህ ሪል እስቴት',
        descriptionEn:
          'Real estate development partner collaborating with Modern Home Finishing on residential apartments, condominiums, and turnkey finishing works.',
        descriptionAm:
          'ከሞደርን ሆም ፊኒሺንግ ጋር በአፓርትመንቶች፣ ኮንዶሚኒየሞች እና የፊኒሺንግ ሥራዎች ላይ በጋራ የሚሰራ የሪል እስቴት አልሚ ድርጅት።',
      },
      {
        nameEn: 'Reality Real Estate',
        nameAm: 'ሪያሊቲ ሪል እስቴት',
        descriptionEn:
          'Real estate development partner for multi-story residential finishing and interior completion packages across Addis Ababa.',
        descriptionAm:
          'ከሞደርን ሆም ፊኒሺንግ ጋር በባለብዙ ፎቅ የመኖሪያ ቤቶች ፊኒሺንግ እና የውስጥ ማጠናቀቂያ ሥራዎች ላይ አጋር የሆነ የሪል እስቴት ድርጅት።',
      },
      {
        nameEn: 'Palm Real Estate',
        nameAm: 'ፓልም ሪል እስቴት',
        descriptionEn:
          'Real estate development partner engaged on residential building finishing, interior design, and handover projects in Addis Ababa.',
        descriptionAm:
          'ከሞደርን ሆም ፊኒሺንግ ጋር በመኖሪያ ህንፃዎች ፊኒሺንግ፣ የውስጥ ዲዛይን እና ርክክብ ሥራዎች ላይ አጋር የሆነ የሪል እስቴት ድርጅት።',
      },
      {
        nameEn: 'Hosea Real Estate',
        nameAm: 'ሆሴዕ ሪል እስቴት',
        descriptionEn:
          'Real estate development partner for Modern Home Finishing interior, exterior, and building completion works across Addis Ababa.',
        descriptionAm:
          'ከሞደርን ሆም ፊኒሺንግ ጋር በአዲስ አበባ የውስጥ፣ የውጭ እና የህንፃ ማጠናቀቂያ ሥራዎች አጋር የሆነ የሪል እስቴት ድርጅት።',
      },
    ];

    for (const prt of partnerRows) {
      await executor.insert(partners).values({
        nameEn: prt.nameEn,
        nameAm: prt.nameAm,
        descriptionEn: prt.descriptionEn,
        descriptionAm: prt.descriptionAm,
        category: 'Real Estate Development',
        linkType: 'partner',
        phone: '',
        email: '',
        addressEn: 'Addis Ababa, Ethiopia',
        addressAm: 'አዲስ አበባ፣ ኢትዮጵያ',
        isFeatured: true,
        status: 'published',
        createdBy: actorId,
        updatedBy: actorId,
      });
    }
  }

  // 7. FAQs (6 official FAQs)
  const existingFaqs = await executor.select({ id: faqs.id }).from(faqs).limit(1);
  if (existingFaqs.length === 0) {
    for (const faq of DEFAULT_FAQS) {
      await executor.insert(faqs).values({
        category: faq.category,
        questionEn: faq.questionEn,
        questionAm: faq.questionAm,
        answerEn: faq.answerEn,
        answerAm: faq.answerAm,
        highlightEn: faq.highlightEn,
        highlightAm: faq.highlightAm,
        actionType: faq.actionType,
        sortOrder: faq.sortOrder,
        isPublished: true,
        createdBy: actorId,
        updatedBy: actorId,
      });
    }
  }

  if (!includeShowcase) {
    // Baseline estimator trades without starter material catalog links if showcase is omitted
    const existingTrades = await executor
      .select({ id: estimatorTrades.id })
      .from(estimatorTrades)
      .limit(1);
    if (existingTrades.length === 0) {
      for (const trade of DEFAULT_ESTIMATOR_CONFIG.trades) {
        const insertedTrade = await executor
          .insert(estimatorTrades)
          .values({
            tradeKey: trade.id,
            labelEn: trade.labelEn,
            labelAm: trade.labelAm,
            laborMinPerDay: trade.laborMinPerDay,
            laborMaxPerDay: trade.laborMaxPerDay,
            baseDays: trade.baseDays,
            crewSize: trade.crewSize,
            laborMinPerSqm: trade.laborMinPerSqm,
            laborMaxPerSqm: trade.laborMaxPerSqm,
            laborBillingMode: trade.laborBillingMode,
            sortOrder: trade.sortOrder,
            isActive: trade.active,
            createdBy: actorId,
            updatedBy: actorId,
          })
          .returning({ id: estimatorTrades.id });

        for (let mIdx = 0; mIdx < trade.materials.length; mIdx += 1) {
          const mat = trade.materials[mIdx];
          await executor.insert(estimatorTradeMaterials).values({
            estimatorTradeId: insertedTrade[0].id,
            materialId: null,
            categoryFallback: mat.categoryFallback,
            unitsPerSqm: mat.unitsPerSqm,
            sortOrder: mIdx + 1,
          });
        }
      }
    }
    await syncPostgresSequences(executor);
    return;
  }

  // 8. Showcase: Projects (including current/ongoing hero project)
  const existingProjects = await executor.select({ id: projects.id }).from(projects).limit(1);
  if (existingProjects.length === 0) {
    for (let idx = 0; idx < PROJECTS.length; idx += 1) {
      const p = PROJECTS[idx];
      const coverId = await getOrCreateMediaSeed(executor, p.image, p.title, p.titleAm, actorId);
      const insertedProj = await executor
        .insert(projects)
        .values({
          titleEn: p.title,
          titleAm: p.titleAm,
          descriptionEn: p.summary,
          descriptionAm: p.summaryAm,
          trade: p.category,
          location: p.location,
          areaSqm: Number.parseFloat(p.area) || 120,
          year: Number.parseInt(p.year, 10) || 2026,
          status: 'published',
          workStatus: p.workStatus ?? 'completed',
          progressPct: p.progressPct ?? null,
          currentPhaseEn: p.currentPhase ?? null,
          currentPhaseAm: p.currentPhaseAm ?? null,
          isFeatured: Boolean(p.featured),
          showOnBanner: p.showOnBanner ?? true,
          sortOrder: idx + 1,
          coverMediaId: coverId,
          createdBy: actorId,
          updatedBy: actorId,
        })
        .returning({ id: projects.id });

      const imgs = p.images && p.images.length > 0 ? p.images : [p.image];
      for (let imgIdx = 0; imgIdx < imgs.length; imgIdx += 1) {
        const mId =
          imgs[imgIdx] === p.image
            ? coverId
            : await getOrCreateMediaSeed(executor, imgs[imgIdx], p.title, p.titleAm, actorId);
        await executor
          .insert(projectImages)
          .values({
            projectId: insertedProj[0].id,
            mediaId: mId,
            sortOrder: imgIdx,
          })
          .onConflictDoNothing();
      }
    }
  }

  // 9. Showcase: Suppliers
  const supplierIdByKey = new Map<string, number>();
  const existingSuppliers = await executor.select({ id: suppliers.id }).from(suppliers).limit(1);
  if (existingSuppliers.length === 0) {
    for (const s of SUPPLIERS) {
      const inserted = await executor
        .insert(suppliers)
        .values({
          nameEn: s.name.en,
          nameAm: s.name.am,
          descriptionEn: s.description.en,
          descriptionAm: s.description.am,
          category: s.category,
          linkType: s.linkType,
          phone: s.phone,
          email: s.email,
          website: s.website ?? null,
          addressEn: s.address.en,
          addressAm: s.address.am,
          linkedSince: s.since || null,
          isFeatured: s.featured,
          status: 'published',
          createdBy: actorId,
          updatedBy: actorId,
        })
        .returning({ id: suppliers.id });
      supplierIdByKey.set(s.id, inserted[0].id);
    }
  }

  // 10. Showcase: Materials
  const materialIdByKey = new Map<string, number>();
  const existingMaterials = await executor.select({ id: materials.id }).from(materials).limit(1);
  if (existingMaterials.length === 0) {
    for (const m of MATERIALS) {
      const catId = categoryIdBySlug.get(m.categoryId) ?? categoryIdBySlug.values().next().value!;
      const inserted = await executor
        .insert(materials)
        .values({
          categoryId: catId,
          sku: m.id,
          nameEn: m.name.en,
          nameAm: m.name.am,
          brand: m.brand,
          specEn: m.spec.en,
          specAm: m.spec.am,
          unitEn: m.unit.en,
          unitAm: m.unit.am,
          descriptionEn: m.description.en,
          descriptionAm: m.description.am,
          imageInitials: m.imageInitials,
          status: 'published',
          createdBy: actorId,
          updatedBy: actorId,
        })
        .returning({ id: materials.id });
      materialIdByKey.set(m.id, inserted[0].id);
    }
  }

  // 11. Showcase: Material Prices & History
  const existingPrices = await executor
    .select({ id: materialPrices.id })
    .from(materialPrices)
    .limit(1);
  if (existingPrices.length === 0 && materialIdByKey.size > 0 && supplierIdByKey.size > 0) {
    for (let idx = 0; idx < SUPPLIER_PRICES.length; idx += 1) {
      const sp = SUPPLIER_PRICES[idx];
      const matId = materialIdByKey.get(sp.materialId);
      const supId = supplierIdByKey.get(sp.supplierId);
      if (!matId || !supId) continue;

      const updatedDate = sp.updatedAt ? new Date(sp.updatedAt) : new Date();
      await executor
        .insert(materialPrices)
        .values({
          materialId: matId,
          supplierId: supId,
          priceEtb: sp.priceETB,
          inStock: sp.inStock,
          minOrder: sp.minOrder,
          priceUpdatedAt: Number.isNaN(updatedDate.getTime()) ? new Date() : updatedDate,
          createdBy: actorId,
          updatedBy: actorId,
        })
        .onConflictDoNothing();

      if (idx < 10) {
        await executor.insert(priceHistory).values({
          materialId: matId,
          supplierId: supId,
          oldPrice: Math.round(sp.priceETB * 0.94),
          newPrice: sp.priceETB,
          changedBy: actorId,
          source: 'manual',
        });
      }
    }
  }

  // 12. Showcase: Estimator Trades & Linked Recipes
  const existingTrades = await executor
    .select({ id: estimatorTrades.id })
    .from(estimatorTrades)
    .limit(1);
  if (existingTrades.length === 0) {
    for (const trade of DEFAULT_ESTIMATOR_CONFIG.trades) {
      const insertedTrade = await executor
        .insert(estimatorTrades)
        .values({
          tradeKey: trade.id,
          labelEn: trade.labelEn,
          labelAm: trade.labelAm,
          laborMinPerDay: trade.laborMinPerDay,
          laborMaxPerDay: trade.laborMaxPerDay,
          baseDays: trade.baseDays,
          crewSize: trade.crewSize,
          laborMinPerSqm: trade.laborMinPerSqm,
          laborMaxPerSqm: trade.laborMaxPerSqm,
          laborBillingMode: trade.laborBillingMode,
          sortOrder: trade.sortOrder,
          isActive: trade.active,
          createdBy: actorId,
          updatedBy: actorId,
        })
        .returning({ id: estimatorTrades.id });

      for (let mIdx = 0; mIdx < trade.materials.length; mIdx += 1) {
        const recipe = trade.materials[mIdx];
        const linkedMatId = materialIdByKey.get(recipe.materialId) ?? null;
        await executor.insert(estimatorTradeMaterials).values({
          estimatorTradeId: insertedTrade[0].id,
          materialId: linkedMatId,
          categoryFallback: recipe.categoryFallback,
          unitsPerSqm: recipe.unitsPerSqm,
          sortOrder: mIdx + 1,
        });
      }
    }
  }

  // 13. Showcase: Properties
  const existingProperties = await executor.select({ id: properties.id }).from(properties).limit(1);
  let firstPropertyId: number | null = null;
  if (existingProperties.length === 0) {
    for (const prop of PROPERTIES) {
      const insertedProp = await executor
        .insert(properties)
        .values({
          titleEn: prop.title.en,
          titleAm: prop.title.am,
          type: prop.type,
          status: prop.status,
          priceEtb: prop.priceETB,
          priceNegotiable: prop.priceNegotiable,
          area: prop.location.area,
          city: prop.location.city,
          addressEn: prop.address.en,
          addressAm: prop.address.am,
          bedrooms: prop.bedrooms,
          bathrooms: prop.bathrooms,
          areaSqm: prop.areaSqm,
          plotSqm: prop.plotSqm ?? null,
          floors: prop.floors,
          parking: prop.parking,
          yearBuilt: prop.yearBuilt,
          finishLevel: prop.finishLevel,
          finishedByMhf: prop.finishedByMHF,
          descriptionEn: prop.description.en,
          descriptionAm: prop.description.am,
          isFeatured: prop.featured,
          listedAt: new Date(prop.listedAt),
          createdBy: actorId,
          updatedBy: actorId,
        })
        .returning({ id: properties.id });

      const propId = insertedProp[0].id;
      if (firstPropertyId === null) {
        firstPropertyId = propId;
      }

      const maxFeat = Math.max(prop.features.en.length, prop.features.am.length);
      for (let fIdx = 0; fIdx < maxFeat; fIdx += 1) {
        await executor.insert(propertyFeatures).values({
          propertyId: propId,
          featureEn: prop.features.en[fIdx] ?? prop.features.am[fIdx] ?? '',
          featureAm: prop.features.am[fIdx] ?? prop.features.en[fIdx] ?? '',
          sortOrder: fIdx,
        });
      }

      for (let iIdx = 0; iIdx < prop.images.length; iIdx += 1) {
        const mId = await getOrCreateMediaSeed(
          executor,
          prop.images[iIdx],
          prop.title.en,
          prop.title.am,
          actorId,
        );
        await executor
          .insert(propertyImages)
          .values({
            propertyId: propId,
            mediaId: mId,
            sortOrder: iIdx,
          })
          .onConflictDoNothing();
      }
    }
  }

  // 14. Showcase: Ads
  const existingAds = await executor.select({ id: ads.id }).from(ads).limit(1);
  if (existingAds.length === 0) {
    const now = Date.now();
    const adSeeds = [
      {
        titleEn: 'Free Gypsum Ceiling 3D Sketch With Full Home Packages',
        titleAm: 'ሙሉ የቤት ፊኒሺንግ ለሚያሰሩ ነጻ የ3D ጂፕሰም ዲዛይን',
        textEn:
          'Book an on-site measurement in Bole, CMC, or Summit this month and receive complimentary lighting layout advice.',
        textAm:
          'በቦሌ፣ ሲኤምሲ እና ሰሚት በዚህ ወር የቦታ ልኬት ያስይዙና ነጻ የመብራት ዲዛይን ምክር ያግኙ።',
        img: '/src/assets/images/hero_modern_living_1796114248612.jpg',
        linkUrl: '/#contact',
        placement: 'home_banner',
        startsAt: new Date(now - 5 * 86400000),
        endsAt: new Date(now + 60 * 86400000),
      },
      {
        titleEn: 'Direct Kality & Bole Supplier Bulk Rates',
        titleAm: 'ከቃሊቲና ቦሌ አቅራቢዎች የጅምላ የቁሳቁስ ዋጋ',
        textEn:
          'Compare verified ceramic, cement, and LED material quotes before ordering for your site.',
        textAm:
          'ለግንባታዎ ከማዘዝዎ በፊት የተረጋገጡ የሴራሚክ፣ የሲሚንቶ እና የመብራት ዋጋዎችን ያነጻጽሩ።',
        img: '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
        linkUrl: '/materials',
        placement: 'materials_page',
        startsAt: new Date(now - 5 * 86400000),
        endsAt: new Date(now + 90 * 86400000),
      },
      {
        titleEn: 'Turnkey Villa Showcase — Summit, Bole & Ayat',
        titleAm: 'በሰሚት፣ ቦሌና አያት የተጠናቀቁ ቪላዎች ጉብኝት',
        textEn:
          'Schedule an open-house walkthrough for newly finished G+1 and G+2 residences across Addis Ababa.',
        textAm: 'በአዲስ አበባ አዲስ የተጠናቀቁ ዘመናዊ ቪላዎችን የቦታ ጉብኝት ያስይዙ።',
        img: '/src/assets/images/gallery_exterior_facade_1796234340737.jpg',
        linkUrl: '/properties',
        placement: 'between_sections',
        startsAt: new Date(now - 2 * 86400000),
        endsAt: new Date(now + 75 * 86400000),
      },
    ];

    for (const adItem of adSeeds) {
      const mId = await getOrCreateMediaSeed(executor, adItem.img, adItem.titleEn, adItem.titleAm, actorId);
      await executor.insert(ads).values({
        titleEn: adItem.titleEn,
        titleAm: adItem.titleAm,
        textEn: adItem.textEn,
        textAm: adItem.textAm,
        imageMediaId: mId,
        linkUrl: adItem.linkUrl,
        placement: adItem.placement,
        startsAt: adItem.startsAt,
        endsAt: adItem.endsAt,
        isActive: true,
        createdBy: actorId,
        updatedBy: actorId,
      });
    }
  }

  // 15. Showcase: Social Posts (TikTok reels)
  const existingSocial = await executor.select({ id: socialPosts.id }).from(socialPosts).limit(1);
  if (existingSocial.length === 0) {
    for (let idx = 0; idx < TIKTOK_REELS.length; idx += 1) {
      const reel = TIKTOK_REELS[idx];
      const posterId = reel.posterImage
        ? await getOrCreateMediaSeed(executor, reel.posterImage, reel.title, reel.titleAm, actorId)
        : null;
      await executor.insert(socialPosts).values({
        platform: reel.platform ?? 'tiktok',
        url: reel.url,
        externalId: reel.id,
        posterMediaId: posterId,
        captionEn: reel.title,
        captionAm: reel.titleAm,
        isFeatured: idx < 2,
        sortOrder: idx + 1,
        status: 'published',
        createdBy: actorId,
        updatedBy: actorId,
      });
    }
  }

  // 16. Starter Inquiries (for initial Admin Portal overview)
  const existingInquiries = await executor.select({ id: inquiries.id }).from(inquiries).limit(1);
  if (existingInquiries.length === 0) {
    const firstInq = await executor
      .insert(inquiries)
      .values({
        referenceCode: 'MF-2026-0001',
        type: 'quote',
        status: 'new',
        isRead: false,
        customerName: 'Selamawit Kebede',
        phone: '+251 911 223 344',
        email: 'selam.k@example.com',
        propertyType: 'Apartment',
        areaSqm: '145',
        message:
          'Need modern curved gypsum ceiling with warm LED cove illumination for our Bole Bulbula 3-bedroom apartment.',
        sourcePage: '/#contact',
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: inquiries.id });

    await executor
      .insert(inquiryTrades)
      .values([
        { inquiryId: firstInq[0].id, trade: 'Cornice & Gypsum' },
        { inquiryId: firstInq[0].id, trade: 'Electrical & Lighting' },
      ])
      .onConflictDoNothing();

    const secondInq = await executor
      .insert(inquiries)
      .values({
        referenceCode: 'MF-2026-0002',
        type: 'property',
        status: 'contacted',
        isRead: true,
        customerName: 'Yonas Alemu',
        phone: '+251 912 445 566',
        email: 'yonas.alemu@example.com',
        propertyType: 'Villa',
        areaSqm: '340',
        propertyId: firstPropertyId,
        quotedPrice: 48500000,
        message: 'Interested in scheduling a weekend site tour for the Bole Medhanialem Villa.',
        sourcePage: '/properties',
        createdBy: actorId,
        updatedBy: actorId,
      })
      .returning({ id: inquiries.id });

    await executor
      .insert(inquiryTrades)
      .values({ inquiryId: secondInq[0].id, trade: 'Full Turnkey Finishing' })
      .onConflictDoNothing();
  }

  await syncPostgresSequences(executor);
}

async function runLazySeed(): Promise<void> {
  // Check whether settings OR users need initial setup
  const existingUsers = await db.select({ id: users.id }).from(users).limit(1);
  let ownerId: number | null = existingUsers.length > 0 ? existingUsers[0].id : null;

  if (existingUsers.length === 0) {
    const insertedOwner = await db
      .insert(users)
      .values({
        name: 'Natnael Tsedeke (Owner)',
        email: DEFAULT_OWNER_EMAIL,
        passwordHash: 'firebase-google-auth',
        role: 'owner',
        isActive: true,
      })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id });

    if (insertedOwner.length > 0) {
      ownerId = insertedOwner[0].id;
    } else {
      const fallback = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, DEFAULT_OWNER_EMAIL))
        .limit(1);
      ownerId = fallback.length > 0 ? fallback[0].id : null;
    }
  }

  const existingSettings = await db.select({ id: settings.id }).from(settings).limit(1);
  if (existingSettings.length === 0) {
    await seedCompanyBaseline(db, ownerId, { includeShowcase: true });
    await db.insert(activityLog).values({
      userId: ownerId,
      action: 'setting',
      module: 'system',
      recordId: 'bootstrap',
      summary: 'Initialized Cloud SQL PostgreSQL database with MHF baseline & showcase data',
    });
  }
}

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runLazySeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
