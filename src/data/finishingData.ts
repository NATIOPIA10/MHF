export type ServiceCategory =
  | 'all'
  | 'gypsum'
  | 'ceramic'
  | 'furniture'
  | 'paint-electrical';

export type ProjectSingleTrade =
  | 'gypsum'
  | 'ceramic'
  | 'furniture'
  | 'paint-electrical'
  | 'plumbing'
  | 'aluminum';

export interface ProjectTradeOption {
  slug: ProjectSingleTrade;
  labelEn: string;
  labelAm: string;
  galleryCategory: Exclude<ServiceCategory, 'all'>;
}

export const PROJECT_TRADE_OPTIONS: readonly ProjectTradeOption[] = [
  {
    slug: 'gypsum',
    labelEn: 'Gypsum & Ceilings',
    labelAm: 'የጂፕሰም ቦርድ እና ጣሪያ',
    galleryCategory: 'gypsum',
  },
  {
    slug: 'ceramic',
    labelEn: 'Ceramic & Stone',
    labelAm: 'ሴራሚክ እና የድንጋይ ንጣፍ',
    galleryCategory: 'ceramic',
  },
  {
    slug: 'furniture',
    labelEn: 'Custom Furniture',
    labelAm: 'ፈርኒቸር እና ካቢኔት',
    galleryCategory: 'furniture',
  },
  {
    slug: 'paint-electrical',
    labelEn: 'Paint & Electrical',
    labelAm: 'ቀለም እና ኤሌክትሪክ',
    galleryCategory: 'paint-electrical',
  },
  {
    slug: 'plumbing',
    labelEn: 'Plumbing & Water Lines',
    labelAm: 'ቧንቧ እና የውሃ መስመር',
    galleryCategory: 'ceramic',
  },
  {
    slug: 'aluminum',
    labelEn: 'Aluminum & Metal Works',
    labelAm: 'አልሙኒየም እና ብረታ ብረት',
    galleryCategory: 'furniture',
  },
];

const PROJECT_TRADE_MAP = new Map<ProjectSingleTrade, ProjectTradeOption>(
  PROJECT_TRADE_OPTIONS.map((opt) => [opt.slug, opt]),
);

export function serializeProjectTrades(
  slugs: readonly ProjectSingleTrade[],
  forceAll = false,
): string {
  const unique: ProjectSingleTrade[] = [];
  for (const slug of slugs) {
    if (PROJECT_TRADE_MAP.has(slug) && !unique.includes(slug)) {
      unique.push(slug);
    }
  }
  if (forceAll || unique.length >= PROJECT_TRADE_OPTIONS.length) {
    return 'all';
  }
  if (unique.length === 0) {
    return 'gypsum';
  }
  return unique.join(',');
}

export function parseProjectTrades(rawTrade: string | undefined | null): {
  isAll: boolean;
  slugs: ProjectSingleTrade[];
  category: ServiceCategory;
  filterCategories: Exclude<ServiceCategory, 'all'>[];
  labelEn: string;
  labelAm: string;
  tradesEn: string[];
  tradesAm: string[];
} {
  const cleaned = (rawTrade ?? '').trim().toLowerCase();
  const tokens = cleaned
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  if (cleaned === 'all' || tokens.includes('all')) {
    return {
      isAll: true,
      slugs: PROJECT_TRADE_OPTIONS.map((o) => o.slug),
      category: 'all',
      filterCategories: ['gypsum', 'ceramic', 'furniture', 'paint-electrical'],
      labelEn: 'All Services (Full Finishing)',
      labelAm: 'ሁሉም አገልግሎቶች (ሙሉ ፊኒሺንግ)',
      tradesEn: PROJECT_TRADE_OPTIONS.map((o) => o.labelEn),
      tradesAm: PROJECT_TRADE_OPTIONS.map((o) => o.labelAm),
    };
  }

  const validSlugs: ProjectSingleTrade[] = [];
  for (const token of tokens) {
    if (PROJECT_TRADE_MAP.has(token as ProjectSingleTrade)) {
      const slug = token as ProjectSingleTrade;
      if (!validSlugs.includes(slug)) {
        validSlugs.push(slug);
      }
    }
  }

  if (validSlugs.length >= PROJECT_TRADE_OPTIONS.length) {
    return {
      isAll: true,
      slugs: PROJECT_TRADE_OPTIONS.map((o) => o.slug),
      category: 'all',
      filterCategories: ['gypsum', 'ceramic', 'furniture', 'paint-electrical'],
      labelEn: 'All Services (Full Finishing)',
      labelAm: 'ሁሉም አገልግሎቶች (ሙሉ ፊኒሺንግ)',
      tradesEn: PROJECT_TRADE_OPTIONS.map((o) => o.labelEn),
      tradesAm: PROJECT_TRADE_OPTIONS.map((o) => o.labelAm),
    };
  }

  if (validSlugs.length === 0) {
    validSlugs.push('gypsum');
  }

  const options = validSlugs.map((s) => PROJECT_TRADE_MAP.get(s)!);
  const filterCategories = Array.from(new Set(options.map((o) => o.galleryCategory)));

  if (options.length === 1) {
    const single = options[0];
    return {
      isAll: false,
      slugs: validSlugs,
      category: single.galleryCategory,
      filterCategories,
      labelEn: single.labelEn,
      labelAm: single.labelAm,
      tradesEn: [single.labelEn],
      tradesAm: [single.labelAm],
    };
  }

  return {
    isAll: false,
    slugs: validSlugs,
    category: 'all',
    filterCategories,
    labelEn: `${options.length} Finishing Services`,
    labelAm: `${options.length} የፊኒሺንግ ስራዎች`,
    tradesEn: options.map((o) => o.labelEn),
    tradesAm: options.map((o) => o.labelAm),
  };
}

export interface ProjectItem {
  id: string;
  title: string;
  titleAm: string;
  category: ServiceCategory;
  filterCategories?: Exclude<ServiceCategory, 'all'>[];
  categoryLabel: string;
  categoryLabelAm: string;
  location: string;
  year: string;
  area: string;
  image: string;
  images?: string[];
  featured?: boolean;
  workStatus?: 'completed' | 'ongoing';
  progressPct?: number | null;
  currentPhase?: string;
  currentPhaseAm?: string;
  showOnBanner?: boolean;
  summary: string;
  summaryAm: string;
  trades: string[];
  tradesAm?: string[];
}

export interface TikTokReel {
  id: string;
  index: string;
  platform?: 'tiktok' | 'youtube' | 'facebook' | 'direct';
  title: string;
  titleAm: string;
  category: string;
  categoryAm: string;
  location: string;
  description: string;
  descriptionAm: string;
  url: string;
  embedUrl: string;
  posterImage: string;
  isChannelCard?: boolean;
}

export interface ServiceOffering {
  id?: string;
  number: string;
  key: Exclude<ServiceCategory, 'all'> | 'plumbing' | 'aluminum' | string;
  title: string;
  titleAm: string;
  description: string;
  descriptionAm: string;
  deliverables: string[];
  priceFrom?: number | null;
  priceTo?: number | null;
  unit?: string | null;
}

export interface CompanyValue {
  id: 'quality' | 'punctuality';
  titleEn: string;
  titleAm: string;
  descriptionEn: string;
  descriptionAm: string;
}

export interface CompanyProfileContent {
  overviewEn: string;
  overviewAm: string;
  visionEn: string;
  visionAm: string;
  missionEn: string;
  missionAm: string;
  trackRecordEn: string;
  trackRecordAm: string;
  yearsExperience?: number;
  projectsCompleted?: number;
  happyClients?: number;
  values: CompanyValue[];
  realEstateProjects: string[];
  addisAreas: string[];
  regionalCities: string[];
}

export type FaqCategoryId = 'timelines' | 'materials' | 'payment';
export type FaqActionType = 'none' | 'contact' | 'materials';

export interface FaqItem {
  id: string;
  category: FaqCategoryId;
  questionEn: string;
  questionAm: string;
  answerEn: string;
  answerAm: string;
  highlightEn: string;
  highlightAm: string;
  actionType: FaqActionType;
  sortOrder: number;
}

export const BRAND_INFO = {
  name: 'Modern Home Finishing',
  shortName: 'Modern Home Finishing',
  licenseName: 'TILAHUN BUILDING CONTRACTOR',
  amharicTagline: 'ሞደርን ሆም ፊኒሺንግ · ጥላሁን የህንፃ ስራ ተቋራጭ',
  establishedEc: '2010 E.C.',
  generalManagerEn: 'Engineer Tilahun Geremew',
  generalManagerAm: 'ኢንጂነር ጥላሁን ገረመው',
  experienceYears: '18+',
  sectorEn: 'Building, interior, and exterior finishing works',
  sectorAm: 'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች',
  handle: '@modernfinishing2026',
  tiktokProfileUrl: 'https://www.tiktok.com/@modernfinishing2026',
  telegramChannelUrl: 'https://t.me/Homefinishing',
  telegramDisplay: 't.me/Homefinishing',
  instagramProfileUrl: 'https://www.instagram.com/modernfinishing2026/',
  facebookPageUrl: 'https://www.facebook.com/modernfinishing2026',
  youtubeChannelUrl: 'https://www.youtube.com/@modernfinishing2026',
  phoneDisplay: '+251 960 131 020',
  phoneRaw: '+251960131020',
  email: 'Modernhomefinishing27@gmail.com',
  officeAddressEn: 'Addis Ababa, opposite Lebu Medhane Alem',
  officeAddressAm: 'አዲስ አበባ፣ ለቡ መድኃኔዓለም ፊት ለፊት',
  officeHoursEn: 'Mon – Sat · 8:30 AM – 6:00 PM',
  officeHoursAm: 'ሰኞ – ቅዳሜ · ከጠዋቱ 2:30 – ምሽቱ 12:00',
  followers: '29.6K',
  likes: '180.5K',
};

export const COMPANY_PROFILE: CompanyProfileContent = {
  overviewEn:
    'Established in 2010 E.C., Modern Home Finishing (Tilahun Building Contractor) is a leading firm specializing in building finishing, interior design, and decoration. Renowned for completing residential homes, apartments, villas, and modern commercial buildings to a high standard, the firm is led by General Manager Engineer Tilahun Geremew—bringing over 18 years of extensive construction and finishing experience. By combining high-quality materials, modern technologies, and skilled craftsmanship, we turn our clients’ dreams into reality.',
  overviewAm:
    'በ2010 ዓ.ም. የተመሰረተው ሞደርን ሆም ፊኒሺንግ (ጥላሁን የህንፃ ስራ ተቋራጭ) በህንፃ ማጠናቀቂያ፣ የውስጥ ዲዛይን እና ማስዋብ ሥራዎች ላይ የተሰማራ ግንባር ቀደም ድርጅት ነው። የመኖሪያ ቤቶችን፣ አፓርትመንቶችን፣ ቪላዎችን እና ዘመናዊ የንግድ ህንፃዎችን በከፍተኛ ጥራትና ውበት በማጠናቀቅ ይታወቃል። በዘርፉ ከ18 ዓመት በላይ ሰፊ ልምድ ባላቸው ዋና ስራ አስኪያጅ ኢንጂነር ጥላሁን ገረመው እየተመራ፣ ጥራት ያላቸውን ቁሳቁሶች፣ ዘመናዊ ቴክኖሎጂዎችን እና የባለሙያዎቻችንን ክህሎት በማቀናጀት የደንበኞቻችንን ህልም እውን እናደርጋለን።',
  visionEn:
    'To become a leading and highly-regarded institution in Ethiopia and East Africa, recognized for excellence and quality in building finishing and interior design works.',
  visionAm:
    'በህንፃ ማጠናቀቂያ እና የውስጥ ዲዛይን ሥራዎች በላቀ ጥራትና ብቃት የሚታወቅ፣ በኢትዮጵያና በምስራቅ አፍሪካ ግንባር ቀደም እና ተመራጭ ተቋም መሆን።',
  missionEn:
    'To provide our clients with modern, reliable, and high-quality finishing services at an affordable price.',
  missionAm:
    'ለደንበኞቻችን ዘመናዊ፣ አስተማማኝ እና ከፍተኛ ጥራት ያለው የማጠናቀቂያ አገልግሎት በተመጣጣኝ ዋጋ ማቅረብ።',
  trackRecordEn:
    'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.',
  trackRecordAm:
    'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።',
  values: [
    {
      id: 'quality',
      titleEn: 'High Quality',
      titleAm: 'ከፍተኛ ጥራት',
      descriptionEn: 'We deliver all our work with great care, ensuring that high quality standards are maintained.',
      descriptionAm: 'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
    },
    {
      id: 'punctuality',
      titleEn: 'Punctuality',
      titleAm: 'ሰዓት አክባሪነት',
      descriptionEn: 'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.',
      descriptionAm: 'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
    },
  ],
  realEstateProjects: [
    'Trakon Real Estate',
    'Noh Real Estate',
    'Reality Real Estate',
    'Palm Real Estate',
    'Hosea Real Estate',
  ],
  addisAreas: [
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
  ],
  regionalCities: ['Adama', 'Ambo', 'Welenchiti', 'Harar', 'Dire Dawa'],
};

export type SocialPlatformId =
  | 'tiktok'
  | 'youtube'
  | 'facebook'
  | 'telegram'
  | 'instagram';

export interface SocialLink {
  id: SocialPlatformId;
  label: {en: string; am: string};
  url: string;
  enabled: boolean;
}

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'tiktok',
    label: {
      en: `Visit our TikTok page (${BRAND_INFO.handle})`,
      am: `የTikTok ገጻችንን ይጎብኙ (${BRAND_INFO.handle})`,
    },
    url: BRAND_INFO.tiktokProfileUrl,
    enabled: true,
  },
  {
    id: 'telegram',
    label: {
      en: `Join our Telegram channel (${BRAND_INFO.telegramDisplay})`,
      am: `የTelegram ቻናላችንን ይቀላቀሉ (${BRAND_INFO.telegramDisplay})`,
    },
    url: BRAND_INFO.telegramChannelUrl,
    enabled: true,
  },
  {
    id: 'instagram',
    label: {
      en: 'Visit our Instagram profile (@modernfinishing2026)',
      am: 'የInstagram ገጻችንን ይጎብኙ (@modernfinishing2026)',
    },
    url: BRAND_INFO.instagramProfileUrl,
    enabled: true,
  },
  {
    id: 'facebook',
    label: {
      en: 'Visit our Facebook page (Modern Home Finishing)',
      am: 'የFacebook ገጻችንን ይጎብኙ (Modern Home Finishing)',
    },
    url: BRAND_INFO.facebookPageUrl,
    enabled: true,
  },
  {
    id: 'youtube',
    label: {
      en: 'Visit our YouTube channel (@modernfinishing2026)',
      am: 'የYouTube ቻናላችንን ይጎብኙ (@modernfinishing2026)',
    },
    url: BRAND_INFO.youtubeChannelUrl,
    enabled: true,
  },
];

export const PROJECTS: ProjectItem[] = [
  {
    id: 'bole-residence-living',
    title: 'Sculpted Gypsum & Walnut Living Suite',
    titleAm: 'ዘመናዊ የጂፕሰም ጣሪያ እና የሳሎን ፈርኒቸር',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'Bole Medhanialem',
    year: '2026',
    area: '185 m²',
    image: '/src/assets/images/hero_modern_living_1796114248612.jpg',
    featured: true,
    workStatus: 'ongoing',
    progressPct: 75,
    currentPhase: 'Concealed LED lighting & walnut cabinetry fitting',
    currentPhaseAm: 'የተደበቀ የኤልኢዲ መብራት እና የሳሎን ካቢኔት ስራ',
    showOnBanner: true,
    summary:
      'Multi-tier curved gypsum board ceiling with concealed warm LED cove illumination, travertine porcelain flooring, and floor-to-ceiling custom walnut media cabinetry.',
    summaryAm:
      'ዘመናዊ ባለብዙ ደረጃ የጂፕሰም ቦርድ ጣሪያ ከውስጥ የኤልኢዲ መብራት ጋር፣ የሴራሚክ ወለል እና በትዕዛዝ የተሰራ የሳሎን ፈርኒቸር።',
    trades: ['Gypsum Board', 'Concealed LED', 'Porcelain Tiling', 'Custom Cabinetry'],
  },
  {
    id: 'calacatta-tv-feature-wall',
    title: 'Bookmatched Porcelain & Fluted Walnut Wall',
    titleAm: 'የማርብል ሴራሚክ እና የእንጨት ቲቪ ግድግዳ',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'Bole Atlas',
    year: '2026',
    area: '110 m²',
    image: '/src/assets/images/gallery_tv_feature_wall_1796234339468.jpg',
    featured: true,
    summary:
      'Bookmatched large-format Calacatta porcelain slab framed by vertical walnut timber slats, floating media console, and warm perimeter cove lighting.',
    summaryAm:
      'ትልቅ የማርብል ሴራሚክ ከእንጨት ማስዋቢያ ፓኔል፣ ተንጠልጣይ የቲቪ ካቢኔት እና የተደበቀ የጂፕሰም መብራት ጋር።',
    trades: ['Porcelain Slabs', 'Fluted Joinery', 'Gypsum Cove', 'LED Backlighting'],
  },
  {
    id: 'architectural-linear-ceiling',
    title: 'Linear Shadow-Gap Ceiling Architecture',
    titleAm: 'ሊኒየር የጂፕሰም ጣሪያና የመብራት ዲዛይን',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'CMC Residence',
    year: '2026',
    area: '140 m²',
    image: '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
    summary:
      'Crisp geometric suspended gypsum planes engineered with recessed linear profiles, shadow-gap perimeters, and acoustic plaster smoothing.',
    summaryAm:
      'በጥንቃቄ የተሰራ ባለዘመናዊ ዲዛይን የጂፕሰም ጣሪያ ከተደበቀ የኤልኢዲ መብራት እና ለስላሳ የቀለም ፊኒሺንግ ጋር።',
    trades: ['Gypsum Framing', 'Linear Lighting', 'Satin Plaster Paint'],
  },
  {
    id: 'master-suite-gypsum',
    title: 'Cove-Lit Master Bedroom & Headboard',
    titleAm: 'ዘመናዊ የመኝታ ቤት ጂፕሰም እና ቁምሳጥን',
    category: 'gypsum',
    categoryLabel: 'Gypsum & Ceilings',
    categoryLabelAm: 'የጂፕሰም ቦርድ ስራ',
    location: 'Sarbet Villa',
    year: '2026',
    area: '58 m²',
    image: '/src/assets/images/gallery_master_bedroom_1796234338215.jpg',
    summary:
      'Organic curved gypsum ceiling, vertical timber headboard paneling with warm sconce wiring, limewash matte walls, and fitted bedroom wardrobes.',
    summaryAm:
      'ክብ ቅርጽ ያለው የጂፕሰም ጣሪያ፣ የእንጨት አልጋ ጀርባ ማስዋቢያ፣ ለስላሳ የግድግዳ ቀለም እና ሙሉ ቁምሳጥን።',
    trades: ['Curved Gypsum', 'Wall Sconce Wiring', 'Matte Limewash', 'Built-In Closets'],
  },
  {
    id: 'marble-ceramic-bath',
    title: 'Large-Format Porcelain & Concealed Bath',
    titleAm: 'የሴራሚክ እና የቧንቧ መታጠቢያ ቤት ስራ',
    category: 'ceramic',
    categoryLabel: 'Ceramic & Bath',
    categoryLabelAm: 'የሴራሚክና ቧንቧ ስራ',
    location: 'Old Airport',
    year: '2026',
    area: '28 m²',
    image: '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
    summary:
      'Full wet-area waterproofing, laser-leveled large-format stone ceramic slabs, concealed matte-black plumbing valves, and backlit vanity mirror wiring.',
    summaryAm:
      'ውሃ የማያስገባ መከላከያ፣ ትላልቅ የሴራሚክ ንጣፎች፣ የተደበቁ ዘመናዊ የቧንቧ መስመሮች እና የመታጠቢያ ካቢኔት ስራ።',
    trades: ['Ceramic Tiling', 'Concealed Plumbing', 'Floating Oak Vanity', 'Backlit Mirror'],
  },
  {
    id: 'travertine-staircase-foyer',
    title: 'Honed Travertine Staircase & Glass Foyer',
    titleAm: 'የደረጃ ድንጋይ ንጣፍ እና የመብራት ስራ',
    category: 'ceramic',
    categoryLabel: 'Ceramic & Bath',
    categoryLabelAm: 'የሴራሚክና ቧንቧ ስራ',
    location: 'Bole Bulbula',
    year: '2026',
    area: '74 m²',
    image: '/src/assets/images/gallery_staircase_marble_1796234339579.jpg',
    summary:
      'Precision-cut natural travertine stair treads with recessed under-step warm LED strips, frameless glass balustrades, and double-height plaster finish.',
    summaryAm:
      'በጥንቃቄ የተነጠፉ የትራቨርቲን ደረጃዎች ከተደበቀ የእርከን መብራት እና የመስታወት መደገፊያ ጋር።',
    trades: ['Travertine Steps', 'Under-Step LED', 'Glass Balustrade', 'Skim Coat Plaster'],
  },
  {
    id: 'walnut-graphite-kitchen',
    title: 'Walnut & Graphite Fitted Kitchen',
    titleAm: 'ዘመናዊ የኪችን ካቢኔት እና ፈርኒቸር',
    category: 'furniture',
    categoryLabel: 'Kitchen & Furniture',
    categoryLabelAm: 'የፈርኒቸርና ካቢኔት ስራ',
    location: 'Summit Villa',
    year: '2025',
    area: '42 m²',
    image: '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
    summary:
      'Bespoke soft-close kitchen cabinetry in matte graphite and warm walnut veneer, integrated appliance housing, quartz worktops, and under-cabinet LED task lighting.',
    summaryAm:
      'በጥራት የተሰሩ የኪችን ካቢኔቶች፣ የድንጋይ ጠረጴዛ፣ የሴራሚክ ግድግዳ ንጣፍ እና የኤሌክትሪክ መብራት ዝርጋታ።',
    trades: ['Custom Furniture', 'Stone Countertop', 'Backsplash Tiling', 'Electrical'],
  },
  {
    id: 'smoked-glass-wardrobe',
    title: 'Walnut & Fluted-Glass Walk-In Closet',
    titleAm: 'የልብስ መለወጫ ክፍል እና ዘመናዊ ቁምሳጥን',
    category: 'furniture',
    categoryLabel: 'Kitchen & Furniture',
    categoryLabelAm: 'የፈርኒቸርና ካቢኔት ስራ',
    location: 'Ayat Regency',
    year: '2026',
    area: '34 m²',
    image: '/src/assets/images/gallery_walkin_wardrobe_1796234339184.jpg',
    summary:
      'Custom walk-in wardrobe system featuring fluted bronze-glass doors, integrated vertical shelf lighting, marble-topped center island, and glossy floor porcelain.',
    summaryAm:
      'በትዕዛዝ የተሰራ የልብስ መለወጫ ክፍል በመስታወት በሮች፣ የውስጥ ኤልኢዲ መብራት እና የመሃል ካቢኔት።',
    trades: ['Walk-In Cabinetry', 'Internal Shelf LED', 'Stone Island', 'Porcelain Flooring'],
  },
  {
    id: 'foyer-timber-lighting',
    title: 'Decorative Paint, Timber Slats & Lighting',
    titleAm: 'የቀለም፣ የእንጨት ፓኔል እና የኤሌክትሪክ ስራ',
    category: 'paint-electrical',
    categoryLabel: 'Paint & Electrical',
    categoryLabelAm: 'የቀለምና ኤሌክትሪክ ስራ',
    location: 'Kazanchis Penthouse',
    year: '2025',
    area: '96 m²',
    image: '/src/assets/images/project_lighting_paint_1796114249306.jpg',
    summary:
      'Charcoal matte wall finishing, custom vertical oak divider slats, recessed anti-glare electrical downlights, and mirror-gloss porcelain floor installation.',
    summaryAm:
      'ዘመናዊ የግድግዳ ቀለም፣ የእንጨት ማስዋቢያ፣ የተመጣጠነ የኤሌክትሪክ ስፖትላይት ዝርጋታ እና የሚያብረቀርቅ የሴራሚክ ወለል።',
    trades: ['Interior Painting', 'Electrical Wiring', 'Timber Joinery', 'Floor Tiling'],
  },
  {
    id: 'villa-exterior-facade',
    title: 'Weather-Shield Facade & Stone Cladding',
    titleAm: 'የውጭ ግድግዳ ቀለም፣ ድንጋይ ንጣፍ እና መብራት',
    category: 'paint-electrical',
    categoryLabel: 'Paint & Electrical',
    categoryLabelAm: 'የቀለምና ኤሌክትሪክ ስራ',
    location: 'CMC Michael',
    year: '2026',
    area: '320 m²',
    image: '/src/assets/images/gallery_exterior_facade_1796234340737.jpg',
    summary:
      'Complete exterior villa finishing with weather-resistant smooth plaster paint, natural travertine column cladding, architectural wall sconces, and balcony glass.',
    summaryAm:
      'የውጭ ግድግዳ ዘመናዊ ቀለም፣ የተፈጥሮ ድንጋይ ንጣፍ፣ የውጭ የግድግዳ መብራቶች እና የበረንዳ መስታወት ስራ።',
    trades: ['Exterior Paint', 'Travertine Cladding', 'Facade Sconces', 'Terrace Glass'],
  },
];

export const TIKTOK_REELS: TikTokReel[] = [
  {
    id: '7714012297848540434',
    index: '01',
    title: 'Gypsum & Cove Lighting Reveal',
    titleAm: 'የጂፕሰም ቦርድና የመብራት ስራ ቪዲዮ',
    category: 'Gypsum & Lighting',
    categoryAm: 'ጂፕሰም እና መብራት',
    location: 'Bole Medhanialem, Addis Ababa',
    description:
      'Step inside a freshly completed multi-tier gypsum ceiling installation featuring recessed warm LED coves and satin plaster finishing.',
    descriptionAm:
      'ዘመናዊ ባለብዙ ደረጃ የጂፕሰም ጣሪያ ከውስጥ የኤልኢዲ መብራት እና ለስላሳ የቀለም ፊኒሺንግ ጋር በቦሌ።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7714012297848540434?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7714012297848540434?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
  },
  {
    id: '7713648979119983878',
    index: '02',
    title: 'Ceramic & Modern Bath Finish',
    titleAm: 'የሴራሚክና የመታጠቢያ ቤት ፊኒሺንግ',
    category: 'Ceramic & Plumbing',
    categoryAm: 'ሴራሚክ እና ቧንቧ',
    location: 'Old Airport, Addis Ababa',
    description:
      'Laser-leveled large-format porcelain wall slabs, concealed matte-black sanitary mixers, and floating vanity detailing.',
    descriptionAm:
      'በትክክለኛ ልኬት የተነጠፉ የሴራሚክ ንጣፎች፣ የተደበቁ የቧንቧ መስመሮች እና ዘመናዊ የመታጠቢያ ካቢኔት።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7713648979119983878?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7713648979119983878?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
  },
  {
    id: '7504332906156788998',
    index: '03',
    title: 'Custom Kitchen & Joinery',
    titleAm: 'የፈርኒቸር እና የኪችን ካቢኔት ስራ',
    category: 'Custom Furniture',
    categoryAm: 'የፈርኒቸር ስራ',
    location: 'Summit Villa, Addis Ababa',
    description:
      'Tailored walnut and matte-graphite kitchen cabinetry with soft-close hardware, stone countertops, and under-cabinet LED strips.',
    descriptionAm:
      'በትዕዛዝ የተሰሩ ዘመናዊ የኪችን ካቢኔቶች፣ የድንጋይ ጠረጴዛ እና የውስጥ ኤልኢዲ መብራት ገጠማ።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7504332906156788998?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7504332906156788998?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
  },
  {
    id: '7701747716820454664',
    index: '04',
    title: 'Turnkey Paint & Electrical',
    titleAm: 'የቀለምና የኤሌክትሪክ አጠቃላይ ስራ',
    category: 'Paint & Electrical',
    categoryAm: 'ቀለም እና ኤሌክትሪክ',
    location: 'Kazanchis, Addis Ababa',
    description:
      'Full living space transformation pairing washable charcoal wall paint, vertical timber slats, and precision recessed spotlights.',
    descriptionAm:
      'የውስጥ ግድግዳ ቀለም፣ የእንጨት ማስዋቢያ ፓኔል እና የተመጣጠነ የኤሌክትሪክ ስፖትላይት ዝርጋታ።',
    url: 'https://www.tiktok.com/@modernfinishing2026/video/7701747716820454664?is_from_webapp=1&sender_device=pc&web_id=7714248263184647700',
    embedUrl: 'https://www.tiktok.com/player/v1/7701747716820454664?music_info=1&description=1&autoplay=1',
    posterImage: '/src/assets/images/project_lighting_paint_1796114249306.jpg',
  },
  {
    id: 'channel-modernfinishing2026',
    index: '05',
    title: '@modernfinishing2026 Feed',
    titleAm: 'ሙሉ የቲክቶክ ቻናላችንን ይጎብኙ',
    category: '29.6K Followers · 180.5K Likes',
    categoryAm: '29.6K ተከታዮች · 180.5K ላይክ',
    location: 'Lebu Medhane Alem, Addis Ababa',
    description:
      'Watch daily site walkthroughs, material comparisons, and before-and-after home finishing reveals from our Addis Ababa crew.',
    descriptionAm:
      'በየቀኑ የሚለቀቁ የስራ ቦታ ቪዲዮዎችን እና የፊኒሺንግ ለውጦችን በኦፊሴላዊ የቲክቶክ ገጻችን ይመልከቱ።',
    url: 'https://www.tiktok.com/@modernfinishing2026',
    embedUrl: '',
    posterImage: '/src/assets/images/hero_modern_living_1796114248612.jpg',
    isChannelCard: true,
  },
];

export const SERVICES: ServiceOffering[] = [
  {
    number: '01',
    key: 'gypsum-board',
    title: 'Gypsum Board',
    titleAm: 'የጂፕሰም ቦርድ ሥራዎች',
    description:
      'China Board, Local Board, and structural Gypsum Frame (ፍሬም) installation for architectural ceilings and interior partitions.',
    descriptionAm:
      'የቻይና ጂፕሰም ቦርድ፣ የሀገር ውስጥ ጂፕሰም ቦርድ እና የጂፕሰም ፍሬም (ፍሬም) ሥራዎች።',
    deliverables: ['1. China Board (/m²)', '1.1 Local Board (/m²)', '1.2 Gypsum Frame — ፍሬም (/m)'],
    priceFrom: 600,
    priceTo: 2300,
    unit: 'm² / m',
  },
  {
    number: '02',
    key: 'gypsum-chack',
    title: 'Gypsum Chack (Wall & Cornice)',
    titleAm: 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)',
    description:
      'Fine gypsum chack wall smoothing and cornice finishing prepared cleanly for interior decorative coats.',
    descriptionAm:
      'ለውስጥ ግድግዳ እና ኮርኒስ የሚሰራ የጂፕሰም ቻክ ማስተካከያ እና ፊኒሺንግ ሥራ።',
    deliverables: ['Wall Leveling & Smoothing', 'Cornice Finishing (ግድግዳ እና ኮርኒስ)'],
    priceFrom: 580,
    priceTo: 940,
    unit: 'm²',
  },
  {
    number: '03',
    key: 'ceramic-skirting',
    title: 'Ceramic Works with Skirting',
    titleAm: 'የሴራሚክ እና ስከርቲንግ ሥራዎች',
    description:
      'Precision-leveled ceramic floor and wall tiling with matching skirting in Local, Indian, or China ceramic grades.',
    descriptionAm:
      'በሀገር ውስጥ፣ በህንድ ወይም በቻይና ሴራሚክ የሚሰራ የወለልና ግድግዳ ንጣፍ ከስከርቲንግ ጋር።',
    deliverables: ['Local Ceramic (/m²)', 'Indian Ceramic (/m²)', 'China Ceramic (/m²)'],
    priceFrom: 2100,
    priceTo: 5350,
    unit: 'm²',
  },
  {
    number: '04',
    key: 'electrical-fitting',
    title: 'Electrical Installation & Fitting',
    titleAm: 'የኤሌክትሪክ ዝርጋታ እና ገጠማ',
    description:
      '4.1 Wire points (socket, switch, lighting); 4.2 Gypsum magnetic, aluminium, spot & shadow lights; 4.3 Main light, socket, switch & breaker fitting (depends on material quality).',
    descriptionAm:
      '4.1 የሽቦ ዝርጋታ፣ 4.2 ለጂፕሰም ቦርድ ማግኔቲክ/አልሙኒየም/ስፖት/ሻዶው መብራቶች፣ 4.3 ዋና መብራትና ብሬከር ገጠማ (በእቃ ጥራት የሚወሰን)።',
    deliverables: [
      '4.1 Wire Points (/point)',
      '4.2 Magnetic · Aluminium · Spot · Shadow Lights',
      '4.3 Main Fittings · Depends on Material Quality',
    ],
    priceFrom: 800,
    priceTo: 3900,
    unit: 'point / m',
  },
  {
    number: '05',
    key: 'sanitary-work',
    title: 'Sanitary Work (ቧንቧ ስራ)',
    titleAm: 'የቧንቧ እና ሳኒተሪ ሥራዎች',
    description:
      '5.1 PPR water line installation and pressure testing; 5.2 Fitting of WC, hand washbasin (HW), floor drain (FD), shower & accessories (depends on material quality).',
    descriptionAm:
      '5.1 የPPR ቧንቧ መስመር ዝርጋታ፣ 5.2 የWC፣ HW፣ FD፣ ሻወር እና ሁሉም መለዋወጫዎች ገጠማ (በእቃ ጥራት የሚወሰን)።',
    deliverables: [
      '5.1 PPR Water Line (/m)',
      '5.2 WC · HW · FD · Shower & Accessories · Depends on Material Quality',
    ],
    priceFrom: 1050,
    priceTo: 1850,
    unit: 'm / set',
  },
  {
    number: '06',
    key: 'aluminium-window-door',
    title: 'Aluminium Window & Door',
    titleAm: 'የአልሙኒየም መስኮት እና በር',
    description:
      'Custom fabricated sliding and casement aluminium windows & doors finished in Silver, Black, or Brown profiles.',
    descriptionAm:
      'በሲልቨር፣ በጥቁር እና በቡናማ አልሙኒየም የሚዘጋጁ ዘመናዊ መስኮቶች እና በሮች።',
    deliverables: ['Silver Profile (/m²)', 'Black Profile (/m²)', 'Brown Profile (/m²)'],
    priceFrom: 9000,
    priceTo: 14000,
    unit: 'm²',
  },
  {
    number: '07',
    key: 'internal-painting',
    title: 'Internal Painting',
    titleAm: 'የውስጥ ቀለም ሥራዎች',
    description:
      'Smooth multi-coat interior wall & ceiling painting executed with Jotun, SILCOT, or vetted Local products.',
    descriptionAm:
      'በጆቱን፣ በሲልኮት ወይም በሀገር ውስጥ ምርቶች የሚሰራ የውስጥ ግድግዳ እና ጣሪያ ቀለም።',
    deliverables: ['Jotun (/m²)', 'SILCOT (/m²)', 'Local Product (/m²)'],
    priceFrom: 460,
    priceTo: 1200,
    unit: 'm²',
  },
  {
    number: '08',
    key: 'external-painting',
    title: 'External Painting',
    titleAm: 'የውጭ ቀለም ሥራዎች',
    description:
      'Weather-shield exterior facade painting and textured coatings using Jotun Exterior, Contextra, or Quartz systems.',
    descriptionAm:
      'በጆቱን፣ በኮንቴክስትራ እና በኳርትዝ የሚሰራ የውጭ ግድግዳ መከላከያ ቀለም።',
    deliverables: ['Jotun Exterior (/m²)', 'Contextra (/m²)', 'Quartz (/m²)'],
    priceFrom: 970,
    priceTo: 1850,
    unit: 'm²',
  },
  {
    number: '09',
    key: 'special-painting',
    title: 'Special Painting',
    titleAm: 'ልዩ ዲኮሬቲቭ ቀለሞች',
    description:
      'Imported signature decorative wall finishes crafted with authentic SILCOT (Turkey) and ADOLIS (Italy) textures.',
    descriptionAm:
      'ልዩ የቱርክ ሲልኮት (SILCOT Turkey) እና የጣሊያን አዶሊስ (ADOLIS Italy) ዲኮሬቲቭ ቀለሞች።',
    deliverables: ['SILCOT Turkey (/m²)', 'ADOLIS Italy (/m²)'],
    priceFrom: 1900,
    priceTo: 3900,
    unit: 'm²',
  },
  {
    number: '10',
    key: 'other-decoration',
    title: 'Other Decoration Work',
    titleAm: 'ሌሎች የማስዋቢያ ሥራዎች',
    description:
      'Bespoke architectural wall paneling, custom TV units, timber slatting, and specialty decor quoted after design & material review.',
    descriptionAm:
      'ልዩ የግድግዳ ማስዋቢያዎች፣ የቲቪ ፓኔሎች እና በዲዛይንና የእቃ ጥራት ጥናት የሚወሰኑ ሥራዎች።',
    deliverables: ['Custom Design & Joinery', 'Quoted by Material Quality'],
    priceFrom: null,
    priceTo: null,
    unit: 'quote',
  },
];

export type SupplierCategory =
  | 'cement'
  | 'tiles'
  | 'paint'
  | 'gypsum'
  | 'electrical'
  | 'plumbing'
  | 'wood'
  | 'hardware';

export interface Supplier {
  id: string;
  name: {en: string; am: string};
  category: SupplierCategory;
  description: {en: string; am: string};
  materials: {en: string[]; am: string[]};
  linkType: 'supplier' | 'subcontractor' | 'partner';
  phone: string;
  email: string;
  website?: string;
  logo?: string;
  address: {en: string; am: string};
  since: number;
  featured: boolean;
}

// SAMPLE DATA - replace with real suppliers from the company owner
export const SUPPLIERS: Supplier[] = [
  {
    id: 'sample-cement-plc',
    name: {
      en: 'Sample Sheba Cement PLC',
      am: 'ሳምፕል ሸባ ሲሚንቶ ኃ.የተ.የግ.ማ',
    },
    category: 'cement',
    description: {
      en: 'Bulk and bagged structural cement, finishing mortars, and self-leveling floor screeds delivered directly to active Addis Ababa project sites.',
      am: 'ለአዲስ አበባ የግንባታ እና የፊኒሺንግ ቦታዎች ጥራት ያለው ሲሚንቶ፣ የወለል ማስተካከያ ሞርታር እና የሴራሚክ ማጣበቂያ የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        'OPC 42.5 Structural Cement',
        'PPC Finishing Cement',
        'Dry-Mix Tile Adhesive',
        'Self-Leveling Screed',
      ],
      am: [
        'OPC 42.5 ሲሚንቶ',
        'PPC የፊኒሺንግ ሲሚንቶ',
        'ደረቅ የሴራሚክ ማጣበቂያ',
        'የወለል ማስተካከያ ሞርታር',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 001',
    email: 'sales@samplecement.example',
    website: 'https://samplecement.example',
    address: {
      en: 'Kality Industrial Zone, Addis Ababa',
      am: 'ቃሊቲ ኢንዱስትሪ መንደር፣ አዲስ አበባ',
    },
    since: 2021,
    featured: true,
  },
  {
    id: 'sample-abyssinia-ceramics',
    name: {
      en: 'Sample Abyssinia Ceramics',
      am: 'ሳምፕል አቢሲኒያ ሴራሚክስ',
    },
    category: 'tiles',
    description: {
      en: 'Architectural porcelain slabs, bookmatched marble-look wall tiles, and natural travertine stair treads curated for modern residential interiors.',
      am: 'ዘመናዊ ትላልቅ የፖርሴሊን ንጣፎች፣ የግድግዳ ሴራሚኮች እና የተፈጥሮ ትራቨርቲን የደረጃ ድንጋዮችን የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        'Large-Format Porcelain Slabs',
        'Calacatta Matte Wall Tiles',
        'Travertine Stair Treads',
        'Epoxy Grout & Spacers',
      ],
      am: [
        'ትላልቅ የፖርሴሊን ንጣፎች',
        'ካላካታ የግድግዳ ሴራሚክ',
        'የትራቨርቲን ደረጃ ድንጋይ',
        'ኢፖክሲ ግራውትና ማስተካከያ',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 002',
    email: 'orders@sampleceramics.example',
    website: 'https://sampleceramics.example',
    address: {
      en: 'Bole Medhanialem, Addis Ababa',
      am: 'ቦሌ መድኃኔዓለም፣ አዲስ አበባ',
    },
    since: 2020,
    featured: true,
  },
  {
    id: 'sample-chromatic-paints',
    name: {
      en: 'Sample Chromatic Paints PLC',
      am: 'ሳምፕል ክሮማቲክ ቀለም ፋብሪካ',
    },
    category: 'paint',
    description: {
      en: 'Custom-tinted washable interior emulsions, fine acrylic wall putty, and weather-resistant exterior coatings formulated for Ethiopian highland climates.',
      am: 'የሚታጠቡ ዘመናዊ የውስጥ ቀለሞች፣ ለስላሳ የግድግዳ ፑቲ እና የውጭ ግድግዳ መከላከያ ቀለሞችን የሚያመርት አጋር ድርጅት።',
    },
    materials: {
      en: [
        'Washable Satin Interior Paint',
        'Weather-Shield Exterior Coat',
        'Fine Acrylic Wall Putty',
        'Limewash Decorative Texture',
      ],
      am: [
        'የሚታጠብ የውስጥ ቀለም',
        'የውጭ ግድግዳ መከላከያ ቀለም',
        'ለስላሳ የግድግዳ ፑቲ',
        'ዲኮሬቲቭ ቀለም',
      ],
    },
    linkType: 'partner',
    phone: '+251 900 000 003',
    email: 'hello@samplepaints.example',
    website: 'https://samplepaints.example',
    address: {
      en: 'Gurd Shola, Addis Ababa',
      am: 'ጉርድ ሾላ፣ አዲስ አበባ',
    },
    since: 2022,
    featured: true,
  },
  {
    id: 'sample-highland-gypsum',
    name: {
      en: 'Sample Highland Gypsum Systems',
      am: 'ሳምፕል ሃይላንድ ጂፕሰም',
    },
    category: 'gypsum',
    description: {
      en: 'Specialist framing partner supplying moisture-resistant gypsum boards, galvanized channels, and shadow-gap trims for multi-tier ceiling installations.',
      am: 'ውሃ የሚቋቋሙ የጂፕሰም ቦርዶችን፣ የጣሪያ ብረት ፕሮፋይሎችን እና የሻዶው-ጋፕ አልሙኒየም ጠርዞችን የሚያቀርብና የሚተባበር ድርጅት።',
    },
    materials: {
      en: [
        'Moisture-Resistant Gypsum Board',
        'Galvanized Steel Profiles',
        'Shadow-Gap Aluminum Trim',
        'Joint Compound & Fiber Tape',
      ],
      am: [
        'ውሃ መቋቋም የሚችል ጂፕሰም ቦርድ',
        'የጣሪያ ብረት ፕሮፋይሎች',
        'የሻዶው-ጋፕ አልሙኒየም ጠርዝ',
        'የጂፕሰም መገጣጠሚያ ፕላስተር',
      ],
    },
    linkType: 'subcontractor',
    phone: '+251 900 000 004',
    email: 'desk@samplegypsum.example',
    website: 'https://samplegypsum.example',
    address: {
      en: 'CMC Michael, Addis Ababa',
      am: 'ሲኤምሲ ሚካኤል፣ አዲስ አበባ',
    },
    since: 2021,
    featured: true,
  },
  {
    id: 'sample-lumina-electrical',
    name: {
      en: 'Sample Lumina Electrical Trading',
      am: 'ሳምፕል ሉሚና ኤሌክትሪክ',
    },
    category: 'electrical',
    description: {
      en: 'Architectural cove LED strips, anti-glare recessed spotlights, and certified distribution breaker panels for safe residential wiring.',
      am: 'የተደበቁ የኤልኢዲ ስትሪፕ መብራቶች፣ የጣሪያ ስፖትላይቶች እና ደህንነታቸው የተረጋገጠ የኤሌክትሪክ ብሬከር ሳጥኖችን የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        '2700K Recessed LED Coves',
        'Anti-Glare Ceiling Spotlights',
        'Distribution Breaker Panels',
        'Fire-Retardant Copper Conduit',
      ],
      am: [
        'የተደበቀ ኤልኢዲ ስትሪፕ መብራት',
        'ስፖትላይት አምፖሎች',
        'ዋና የኤሌክትሪክ ብሬከር ሳጥን',
        'ጥራት ያለው የመዳብ ሽቦ',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 005',
    email: 'lighting@sampleelectrical.example',
    website: 'https://sampleelectrical.example',
    address: {
      en: 'Kazanchis, Addis Ababa',
      am: 'ካዛንቺስ፣ አዲስ አበባ',
    },
    since: 2023,
    featured: true,
  },
  {
    id: 'sample-hydroflow-plumbing',
    name: {
      en: 'Sample HydroFlow Sanitary',
      am: 'ሳምፕል ሃይድሮፍሎው ሳኒተሪ',
    },
    category: 'plumbing',
    description: {
      en: 'Concealed sanitary valve systems, thermal PPR piping, and wet-area waterproofing teams supporting MHF bathroom and kitchen installations.',
      am: 'የተደበቁ የመታጠቢያ ቤት ቫልቮችን፣ የፒፒአር የውሃ ቧንቧዎችን እና ውሃ የማያስገባ መከላከያ ስራዎችን የሚያቀርብ ባለሙያ ድርጅት።',
    },
    materials: {
      en: [
        'PPR Thermal Water Piping',
        'Concealed Cistern & Valves',
        'Matte-Black Basin Mixers',
        'Liquid Wet-Area Membrane',
      ],
      am: [
        'የሙቅና ቀዝቃዛ ውሃ ፒፒአር ቧንቧ',
        'የተደበቁ የመታጠቢያ ቫልቮች',
        'ዘመናዊ የቧንቧ ቀዳዳዎች',
        'ውሃ የማያስገባ መከላከያ',
      ],
    },
    linkType: 'subcontractor',
    phone: '+251 900 000 006',
    email: 'support@sampleplumbing.example',
    address: {
      en: 'Megenagna, Addis Ababa',
      am: 'መገናኛ፣ አዲስ አበባ',
    },
    since: 2022,
    featured: true,
  },
  {
    id: 'sample-entoto-wood',
    name: {
      en: 'Sample Entoto Timber & Veneer',
      am: 'ሳምፕል እንጦጦ እንጨት እና ቬኒር',
    },
    category: 'wood',
    description: {
      en: 'Kiln-dried walnut veneers, moisture-resistant MDF boards, and precision-milled fluted oak wall slats for bespoke kitchens and wardrobes.',
      am: 'የደረቁ የዋልነት እንጨት ቬኒሮች፣ ውሃ የሚቋቋሙ ኤምዲኤፍ ቦርዶች እና የግድግዳ የእንጨት ማስዋቢያዎችን የሚያቀርብ አጋር ድርጅት።',
    },
    materials: {
      en: [
        'Kiln-Dried Walnut Veneer',
        'Moisture-Resistant MDF Core',
        'Fluted Oak Wall Slats',
        'Engineered Quartz Worktops',
      ],
      am: [
        'የዋልነት እንጨት ቬኒር',
        'ውሃ የሚቋቋም ኤምዲኤፍ ቦርድ',
        'የተሰነጠቀ የኦክ ግድግዳ ፓኔል',
        'የኪችን ኳርትዝ ጠረጴዛ',
      ],
    },
    linkType: 'partner',
    phone: '+251 900 000 007',
    email: 'joinery@samplewood.example',
    website: 'https://samplewood.example',
    address: {
      en: 'Sarbet, Addis Ababa',
      am: 'ሳርቤት፣ አዲስ አበባ',
    },
    since: 2020,
    featured: false,
  },
  {
    id: 'sample-merkato-hardware',
    name: {
      en: 'Sample Merkato Pro Hardware',
      am: 'ሳምፕል መርካቶ ሃርድዌር',
    },
    category: 'hardware',
    description: {
      en: 'Soft-close European cabinetry hinges, heavy-duty drawer slides, stainless architectural handles, and precision anchor fasteners.',
      am: 'በቀስታ የሚዘጉ የካቢኔት ማጠፊያዎችን፣ የመሳቢያ ሀዲዶችን እና ጥራት ያላቸውን የበር እጀታዎችን የሚያቀርብ ድርጅት።',
    },
    materials: {
      en: [
        'Soft-Close Cabinet Hinges',
        'Heavy-Duty Drawer Runners',
        'Stainless Door Handles',
        'Laser Anchors & Fasteners',
      ],
      am: [
        'በቀስታ የሚዘጋ የካቢኔት ማጠፊያ',
        'የመሳቢያ ሀዲዶች',
        'የማይዝግ የበር እጀታዎች',
        'የግንባታ ማያያዣ ብሎኖች',
      ],
    },
    linkType: 'supplier',
    phone: '+251 900 000 008',
    email: 'orders@samplehardware.example',
    address: {
      en: 'Merkato, Addis Ababa',
      am: 'መርካቶ፣ አዲስ አበባ',
    },
    since: 2024,
    featured: false,
  },
];

export const DEFAULT_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'timelines',
    questionEn: 'How long does an apartment, villa, or commercial finishing project take?',
    questionAm: 'የአፓርትመንት፣ የቪላ ወይም የንግድ ህንፃ ፊኒሺንግ ሥራ ምን ያህል ጊዜ ይወስዳል?',
    answerEn:
      'Timelines depend on floor area (m²), the number of finishing trades included, and whether structural plastering and screed are already cured. Single-trade packages (such as gypsum ceiling or decorative painting) are typically completed within weeks, while full multi-trade turnkey finishing for apartments, villas, or G+ commercial floors follows a confirmed trade-by-trade calendar set right after site measurement.',
    answerAm:
      'የፕሮጀክት ቆይታ የሚወሰነው በቤቱ ስፋት (ካሬ ሜትር)፣ በሚከናወኑት የስራ ዘርፎች ብዛት እና የግድግዳና ወለል ዝግጅት ሁኔታ ላይ ነው። ነጠላ የስራ ዘርፎች (እንደ ጂፕሰም ኮርኒስ ወይም ዲኮሬቲቭ ቀለም) በጥቂት ሳምንታት ውስጥ ሲጠናቀቁ፣ ሙሉ የአፓርትመንት፣ የቪላ ወይም የንግድ ህንፃ ፊኒሺንግ ደግሞ ከቦታ ልኬት በኋላ በሚጸድቅ ግልጽ የጊዜ ሰሌዳ ይመራል።',
    highlightEn: 'Written trade schedule · Dedicated on-site supervision · Confirmed handover date',
    highlightAm: 'በጽሑፍ የጸደቀ የስራ መርሐግብር · የቅርብ የቦታ ክትትል · የተረጋገጠ ርክክብ',
    actionType: 'contact',
    sortOrder: 1,
  },
  {
    id: 'faq-2',
    category: 'timelines',
    questionEn: 'Can we book individual trades only, and do you execute outside Addis Ababa?',
    questionAm: 'የተወሰኑ የስራ ዘርፎችን ብቻ ማሰራት ይቻላል? ከአዲስ አበባ ውጭስ ትሰራላችሁ?',
    answerEn:
      'Yes. You can contract us for a single specialty—aluminum & metal works, decorative painting, gypsum ceilings, electrical, plumbing, or tiling—or combine everything under one turnkey agreement. Beyond Addis Ababa, our mobile finishing teams mobilize directly to Adama, Ambo, Welenchiti, Harar, and Dire Dawa with synchronized material dispatch.',
    answerAm:
      'አዎን። ከአልሙኒየምና ብረታ ብረት፣ ከዲኮሬቲቭ ቀለም፣ ከጂፕሰም ኮርኒስ፣ ከኤሌክትሪክ፣ ከቧንቧ ወይም ከንጣፍ አንዱን ብቻ መምረጥ ወይም ሁሉንም በአንድ ኮንትራት ማሰራት ይችላሉ። ከአዲስ አበባ በተጨማሪ በአዳማ፣ አምቦ፣ ወለንጪቲ፣ ሐረር እና ድሬዳዋ ፕሮጀክቶችን በቀጥታ እናከናውናለን።',
    highlightEn: 'Single-trade or full turnkey · Addis Ababa & regional sites',
    highlightAm: 'ነጠላ ወይም ሙሉ ፊኒሺንግ · አዲስ አበባ እና የክልል ከተሞች',
    actionType: 'none',
    sortOrder: 2,
  },
  {
    id: 'faq-3',
    category: 'materials',
    questionEn: 'Do you supply the finishing materials, or can clients provide their own?',
    questionAm: 'የፊኒሺንግ ቁሳቁሶችን ድርጅቱ ያቀርባል ወይስ ደንበኛው ራሱ ማቅረብ ይችላል?',
    answerEn:
      'We support both models transparently. With material-plus-labor turnkey supply, we source verified finishes—including Turkish & Italian decorative paints, Contextra/Jotun/Granite textures, marble, porcelain tiles, aluminum profiles, and electrical/sanitary fittings—from vetted suppliers. If you already purchased materials or prefer supplying directly, we execute on a clear labor-only agreement.',
    answerAm:
      'ሁለቱንም አማራጮች በግልጽነት እንሰራለን። ቁሳቁስና የእጅ ዋጋ አካቶ በሚሰራ ስምምነት የተረጋገጡ የቱርክና የጣሊያን ዲኮሬቲቭ ቀለሞችን፣ ኮንቴክስትራ፣ ጆተን፣ ግራናይት፣ ሴራሚክ፣ አልሙኒየም እና የኤሌክትሪክ/ቧንቧ እቃዎችን ከታመኑ አቅራቢዎች እናቀርባለን። ቁሳቁስ ራስዎ ማቅረብ ከፈለጉም በእጅ ዋጋ ብቻ በጥራት እንሰራለን።',
    highlightEn: 'Material + labor turnkey OR labor-only · Vetted Addis Ababa & imported brands',
    highlightAm: 'ሙሉ አቅርቦት ወይም የእጅ ዋጋ ብቻ · የተመረጡ የሀገር ውስጥና የውጭ ምርቶች',
    actionType: 'materials',
    sortOrder: 3,
  },
  {
    id: 'faq-4',
    category: 'materials',
    questionEn: 'How are material quality, brand specifications, and market prices verified upfront?',
    questionAm: 'የቁሳቁስ ጥራት፣ የምርት አይነት እና የገበያ ዋጋ ከሥራ በፊት እንዴት ይረጋገጣል?',
    answerEn:
      'Before mobilization, we inspect the site, present sample finishes and supplier options, and issue an itemized Bill of Quantities (BoQ) listing exact material specifications and unit rates separately from workmanship. You can also browse current reference ETB pricing and partner showrooms in our Materials Directory before finalizing your selection.',
    answerAm:
      'ሥራ ከመጀመሩ በፊት ቦታውን በመመልከት የቀለምና የቁሳቁስ ናሙናዎችን እናቀርባለን፤ እንዲሁም የእቃውን ዝርዝርና የሥራ ዋጋውን በግልጽ የሚለይ Bill of Quantities (BoQ) እናዘጋጃለን። ውሳኔ ከመስጠትዎ በፊትም በድረ-ገጻችን የቁሳቁስ ዋጋ ዝርዝር ውስጥ የገበያ መረጃን ማየት ይችላሉ።',
    highlightEn: 'Sample board review · Itemized BoQ · Transparent ETB supplier benchmarks',
    highlightAm: 'የናሙና ምርጫ · ዝርዝር የBoQ ሰነድ · ግልጽ የገበያ ዋጋ መረጃ',
    actionType: 'materials',
    sortOrder: 4,
  },
  {
    id: 'faq-5',
    category: 'payment',
    questionEn: 'How are payment installments scheduled from signing to final handover?',
    questionAm: 'ከስምምነት ጀምሮ እስከ መጨረሻ ርክክብ ድረስ ክፍያ እንዴት ይከፈላል?',
    answerEn:
      'Payments are structured in clear, inspection-linked milestones written into your contract rather than unverified upfront lumps. After site measurement and BoQ sign-off, an initial mobilization installment starts material procurement and crew deployment; subsequent installments align with completed stage handovers (rough-in, gypsum & tiling, final finishing), with final settlement upon walk-through approval.',
    answerAm:
      'ክፍያዎች በውሉ ላይ በተቀመጠ ግልጽ የሥራ ደረጃ (Milestone) ላይ ተመስርተው ይፈጸማሉ። ከቦታ ልኬትና ከዋጋ ስምምነት በኋላ የቅድመ ዝግጅት ክፍያ ሲፈጸም፣ ቀሪዎቹ ክፍያዎች እያንዳንዱ የሥራ ምዕራፍ (የውስጥ መስመሮች፣ ጂፕሰምና ንጣፍ፣ ቀለምና ማጠናቀቂያ) ተረጋግጦ ሲጠናቀቅ፣ የመጨረሻው ደግሞ በርክክብ ጊዜ ይከፈላል።',
    highlightEn: 'Milestone-based schedule · Stage inspection prior to payment · Written contract',
    highlightAm: 'በሥራ ደረጃ የተከፋፈለ ክፍያ · በፍተሻ የተረጋገጠ · በሕጋዊ ውል የተደገፈ',
    actionType: 'contact',
    sortOrder: 5,
  },
  {
    id: 'faq-6',
    category: 'payment',
    questionEn: 'Is the site assessment free, and how are mid-project design changes priced?',
    questionAm: 'የቦታ ጉብኝትና ግምት ነፃ ነው? በሥራ መሀል ለውጥ ቢኖርስ እንዴት ይታሰባል?',
    answerEn:
      'Office consultations at our Lebu Medhane Alem office and Addis Ababa site visits for measurement and quotation are arranged directly with our engineering team. All agreed scopes carry locked unit pricing; if you decide to add extra works or upgrade finishes mid-project, we issue a written variation cost sheet for your approval before executing the change.',
    answerAm:
      'በለቡ መድኃኔዓለም ቢሯችን የሚደረግ ምክክር እና በአዲስ አበባ ውስጥ ለዋጋ ግምት የሚደረግ የቦታ ልኬት በቀጥታ ከምህንድስና ቡድናችን ጋር ይመቻቻል። በውሉ የተካተቱ ሥራዎች በተስማማንበት ዋጋ የሚከናወኑ ሲሆን፣ በሥራ መሀል ተጨማሪ ሥራ ወይም የማቴሪያል ለውጥ ሲጠየቅ ዋጋው በጽሑፍ ቀርቦ በፈቃድዎ ይጸድቃል።',
    highlightEn: 'Direct engineering measurement · Written variation approval · Zero hidden charges',
    highlightAm: 'ቀጥታ የመሐንዲስ ልኬት · በጽሑፍ የሚጸድቅ የለውጥ ዋጋ · ምንም የተደበቀ ክፍያ የለም',
    actionType: 'contact',
    sortOrder: 6,
  },
];

export type EstimatorPropertyType = 'Apartment' | 'Villa' | 'Commercial';
export type FinishTierId = 'standard' | 'modern' | 'executive';

export interface EstimatorMaterialRecipe {
  materialId: string;
  categoryFallback: SupplierCategory;
  unitsPerSqm: number;
  labelEn?: string;
  labelAm?: string;
}

export type LaborBillingMode = 'per_day' | 'per_sqm';
export type EstimatorWorkUnit = 'sqm' | 'meter' | 'point' | 'set' | 'quote';
export type EstimatorPricingMode = 'etb_range' | 'quality_quote';

export interface EstimatorItemVariant {
  id: string;
  labelEn: string;
  labelAm: string;
  materialMinOverride: number;
  materialMaxOverride: number;
  laborMinOverride: number;
  laborMaxOverride: number;
}

export interface EstimatorWorkItemConfig {
  id: string;
  sectionCode: string;
  labelEn: string;
  labelAm: string;
  unitType: EstimatorWorkUnit;
  defaultQtyPer100Sqm: number;
  minQty: number;
  pricingMode: EstimatorPricingMode;
  materialMinPerUnit: number;
  materialMaxPerUnit: number;
  laborMinPerUnit: number;
  laborMaxPerUnit: number;
  variants?: EstimatorItemVariant[];
  qualityNotesEn?: string;
  qualityNotesAm?: string;
  sortOrder: number;
  active: boolean;
}

export interface EstimatorTradeConfig {
  id: string;
  numberCode?: string;
  labelEn: string;
  labelAm: string;
  laborMinPerDay: number;
  laborMaxPerDay: number;
  baseDays: number;
  crewSize: number;
  laborMinPerSqm: number;
  laborMaxPerSqm: number;
  laborBillingMode: LaborBillingMode;
  active: boolean;
  sortOrder: number;
  materials: EstimatorMaterialRecipe[];
  items?: EstimatorWorkItemConfig[];
}

export interface EstimatorPropertyOption {
  id: EstimatorPropertyType;
  labelEn: string;
  labelAm: string;
  multiplier: number;
}

export interface EstimatorTierOption {
  id: FinishTierId;
  labelEn: string;
  labelAm: string;
  descEn: string;
  descAm: string;
  multiplier: number;
}

export interface EstimatorConfig {
  trades: EstimatorTradeConfig[];
  propertyMultipliers: EstimatorPropertyOption[];
  tierMultipliers: EstimatorTierOption[];
  updatedAt?: string;
}

export const DEFAULT_ESTIMATOR_CONFIG: EstimatorConfig = {
  trades: [
    {
      id: 'gypsum-board',
      numberCode: '01',
      labelEn: 'Gypsum Board',
      labelAm: 'ጂፕሰም ቦርድ',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 9,
      crewSize: 4,
      laborMinPerSqm: 550,
      laborMaxPerSqm: 850,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 1,
      materials: [
        {materialId: 'mat-moisture-gypsum', categoryFallback: 'gypsum', unitsPerSqm: 0.38},
        {materialId: 'mat-ceiling-channel', categoryFallback: 'gypsum', unitsPerSqm: 0.85},
      ],
      items: [
        {
          id: 'gypsum-china-board',
          sectionCode: '1',
          labelEn: 'Gypsum Board (China Board)',
          labelAm: 'ጂፕሰም ቦርድ (የቻይና ቦርድ)',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 100,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 1050,
          materialMaxPerUnit: 1450,
          laborMinPerUnit: 600,
          laborMaxPerUnit: 850,
          sortOrder: 1,
          active: true,
        },
        {
          id: 'gypsum-local-board',
          sectionCode: '1.1',
          labelEn: 'Gypsum Board (Local Board)',
          labelAm: 'ጂፕሰም ቦርድ (የሀገር ውስጥ ቦርድ)',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 100,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 780,
          materialMaxPerUnit: 1100,
          laborMinPerUnit: 550,
          laborMaxPerUnit: 800,
          sortOrder: 2,
          active: true,
        },
        {
          id: 'gypsum-frame',
          sectionCode: '1.2',
          labelEn: 'Gypsum Frame (ፍሬም)',
          labelAm: 'የጂፕሰም ፍሬም (ፍሬም)',
          unitType: 'meter',
          defaultQtyPer100Sqm: 90,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 350,
          materialMaxPerUnit: 550,
          laborMinPerUnit: 250,
          laborMaxPerUnit: 450,
          sortOrder: 3,
          active: true,
        },
      ],
    },
    {
      id: 'gypsum-chack',
      numberCode: '02',
      labelEn: 'Gypsum Chack (Wall & Cornice)',
      labelAm: 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 7,
      crewSize: 3,
      laborMinPerSqm: 320,
      laborMaxPerSqm: 520,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 2,
      materials: [
        {materialId: 'mat-moisture-gypsum', categoryFallback: 'gypsum', unitsPerSqm: 0.22},
      ],
      items: [
        {
          id: 'gypsum-chack-wall-cornice',
          sectionCode: '2',
          labelEn: 'Gypsum Chack (Wall & Cornice)',
          labelAm: 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 120,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 260,
          materialMaxPerUnit: 420,
          laborMinPerUnit: 320,
          laborMaxPerUnit: 520,
          sortOrder: 1,
          active: true,
        },
      ],
    },
    {
      id: 'ceramic-skirting',
      numberCode: '03',
      labelEn: 'Ceramic Works with Skirting',
      labelAm: 'የሴራሚክ እና ስከርቲንግ ሥራ',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 12,
      crewSize: 4,
      laborMinPerSqm: 700,
      laborMaxPerSqm: 1100,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 3,
      materials: [
        {materialId: 'mat-matte-floor-tile', categoryFallback: 'tiles', unitsPerSqm: 1.05},
        {materialId: 'mat-c2-tile-adhesive', categoryFallback: 'cement', unitsPerSqm: 0.22},
        {materialId: 'mat-ppc-finishing', categoryFallback: 'cement', unitsPerSqm: 0.14},
      ],
      items: [
        {
          id: 'ceramic-with-skirting',
          sectionCode: '3',
          labelEn: 'Ceramic Works with Skirting',
          labelAm: 'የሴራሚክ እና ስከርቲንግ ንጣፍ',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 100,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 1400,
          materialMaxPerUnit: 2100,
          laborMinPerUnit: 700,
          laborMaxPerUnit: 1050,
          variants: [
            {
              id: 'local-ceramic',
              labelEn: 'Local Ceramic',
              labelAm: 'የሀገር ውስጥ ሴራሚክ',
              materialMinOverride: 1400,
              materialMaxOverride: 2100,
              laborMinOverride: 700,
              laborMaxOverride: 1050,
            },
            {
              id: 'indian-ceramic',
              labelEn: 'Indian Ceramic',
              labelAm: 'የህንድ ሴራሚክ',
              materialMinOverride: 2200,
              materialMaxOverride: 3400,
              laborMinOverride: 750,
              laborMaxOverride: 1100,
            },
            {
              id: 'china-ceramic',
              labelEn: 'China Ceramic',
              labelAm: 'የቻይና ሴራሚክ',
              materialMinOverride: 2500,
              materialMaxOverride: 4200,
              laborMinOverride: 800,
              laborMaxOverride: 1150,
            },
          ],
          sortOrder: 1,
          active: true,
        },
      ],
    },
    {
      id: 'electrical-fitting',
      numberCode: '04',
      labelEn: 'Electrical Installation & Fitting',
      labelAm: 'የኤሌክትሪክ ዝርጋታ እና ገጠማ',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 9,
      crewSize: 3,
      laborMinPerSqm: 450,
      laborMaxPerSqm: 700,
      laborBillingMode: 'per_day',
      active: true,
      sortOrder: 4,
      materials: [
        {materialId: 'mat-copper-cable', categoryFallback: 'electrical', unitsPerSqm: 0.025},
        {materialId: 'mat-recessed-spotlight', categoryFallback: 'electrical', unitsPerSqm: 0.3},
      ],
      items: [
        {
          id: 'wire-installation-points',
          sectionCode: '4.1',
          labelEn: 'Wire Installation (Socket, Switch & Lighting)',
          labelAm: 'የሽቦ ዝርጋታ (ሶኬት፣ ስዊች እና መብራት)',
          unitType: 'point',
          defaultQtyPer100Sqm: 32,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 650,
          materialMaxPerUnit: 1100,
          laborMinPerUnit: 450,
          laborMaxPerUnit: 750,
          sortOrder: 1,
          active: true,
        },
        {
          id: 'gypsum-magnetic-light',
          sectionCode: '4.2',
          labelEn: 'Gypsum Magnetic Light',
          labelAm: 'ማግኔቲክ መብራት (ለጂፕሰም ቦርድ)',
          unitType: 'meter',
          defaultQtyPer100Sqm: 18,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 1800,
          materialMaxPerUnit: 3200,
          laborMinPerUnit: 450,
          laborMaxPerUnit: 700,
          sortOrder: 2,
          active: true,
        },
        {
          id: 'gypsum-aluminium-light',
          sectionCode: '4.2',
          labelEn: 'Gypsum Aluminium Profile Light',
          labelAm: 'አልሙኒየም ፕሮፋይል መብራት',
          unitType: 'meter',
          defaultQtyPer100Sqm: 22,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 1100,
          materialMaxPerUnit: 2000,
          laborMinPerUnit: 350,
          laborMaxPerUnit: 600,
          sortOrder: 3,
          active: true,
        },
        {
          id: 'gypsum-spot-light',
          sectionCode: '4.2',
          labelEn: 'Spot Light (Single)',
          labelAm: 'ነጠላ ስፖት ላይት',
          unitType: 'point',
          defaultQtyPer100Sqm: 24,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 550,
          materialMaxPerUnit: 1150,
          laborMinPerUnit: 250,
          laborMaxPerUnit: 450,
          sortOrder: 4,
          active: true,
        },
        {
          id: 'gypsum-shadow-light',
          sectionCode: '4.2',
          labelEn: 'Shadow Light (Concealed Cove)',
          labelAm: 'ሻዶው መብራት (የተደበቀ)',
          unitType: 'meter',
          defaultQtyPer100Sqm: 28,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 750,
          materialMaxPerUnit: 1450,
          laborMinPerUnit: 300,
          laborMaxPerUnit: 550,
          sortOrder: 5,
          active: true,
        },
        {
          id: 'main-lighting-socket-breaker',
          sectionCode: '4.3',
          labelEn: 'Main Light, Socket, Switch & Breaker Fitting',
          labelAm: 'ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር ገጠማ',
          unitType: 'set',
          defaultQtyPer100Sqm: 1,
          minQty: 1,
          pricingMode: 'quality_quote',
          materialMinPerUnit: 0,
          materialMaxPerUnit: 0,
          laborMinPerUnit: 0,
          laborMaxPerUnit: 0,
          qualityNotesEn:
            'Depends on Material Quality (chandeliers, sockets, switches & breaker brand selection)',
          qualityNotesAm: 'በሚመረጠው የእቃ ጥራት (ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር) ይወሰናል',
          sortOrder: 6,
          active: true,
        },
      ],
    },
    {
      id: 'sanitary-work',
      numberCode: '05',
      labelEn: 'Sanitary Work (Plumbing & Fitting)',
      labelAm: 'ሳኒተሪ (ቧንቧ ሥራ)',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 8,
      crewSize: 3,
      laborMinPerSqm: 420,
      laborMaxPerSqm: 650,
      laborBillingMode: 'per_day',
      active: true,
      sortOrder: 5,
      materials: [
        {materialId: 'mat-ppr-pipe', categoryFallback: 'plumbing', unitsPerSqm: 0.28},
        {materialId: 'mat-concealed-mixer', categoryFallback: 'plumbing', unitsPerSqm: 0.02},
      ],
      items: [
        {
          id: 'ppr-line-installation',
          sectionCode: '5.1',
          labelEn: 'PPR Water Line Installation',
          labelAm: 'የPPR ቧንቧ መስመር ዝርጋታ',
          unitType: 'meter',
          defaultQtyPer100Sqm: 45,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 600,
          materialMaxPerUnit: 1100,
          laborMinPerUnit: 450,
          laborMaxPerUnit: 750,
          sortOrder: 1,
          active: true,
        },
        {
          id: 'sanitary-fixture-fitting',
          sectionCode: '5.2',
          labelEn: 'Sanitary Fitting (WC, HW, FD, Shower & Accessories)',
          labelAm: 'የሳኒተሪ እቃዎች ገጠማ (WC, HW, FD, ሻወር እና መለዋወጫዎች)',
          unitType: 'set',
          defaultQtyPer100Sqm: 2,
          minQty: 1,
          pricingMode: 'quality_quote',
          materialMinPerUnit: 0,
          materialMaxPerUnit: 0,
          laborMinPerUnit: 0,
          laborMaxPerUnit: 0,
          qualityNotesEn:
            'Depends on Material Quality (WC, Hand Washbasin, Floor Drain, Shower & Accessories)',
          qualityNotesAm: 'በሚመረጠው የሳኒተሪ እቃ ጥራት (WC፣ መታጠቢያ፣ ሻወር እና መለዋወጫዎች) ይወሰናል',
          sortOrder: 2,
          active: true,
        },
      ],
    },
    {
      id: 'aluminium-window-door',
      numberCode: '06',
      labelEn: 'Aluminium Window & Door',
      labelAm: 'የአልሙኒየም መስኮት እና በር',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 8,
      crewSize: 3,
      laborMinPerSqm: 1800,
      laborMaxPerSqm: 2800,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 6,
      materials: [
        {materialId: 'mat-door-handle', categoryFallback: 'hardware', unitsPerSqm: 0.12},
      ],
      items: [
        {
          id: 'aluminium-window-door-work',
          sectionCode: '6',
          labelEn: 'Aluminium Window & Door',
          labelAm: 'የአልሙኒየም መስኮት እና በር',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 22,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 7200,
          materialMaxPerUnit: 9500,
          laborMinPerUnit: 1800,
          laborMaxPerUnit: 2600,
          variants: [
            {
              id: 'silver',
              labelEn: 'Silver Profile',
              labelAm: 'ሲልቨር አልሙኒየም',
              materialMinOverride: 7200,
              materialMaxOverride: 9500,
              laborMinOverride: 1800,
              laborMaxOverride: 2600,
            },
            {
              id: 'black',
              labelEn: 'Black Profile',
              labelAm: 'ጥቁር አልሙኒየም',
              materialMinOverride: 8400,
              materialMaxOverride: 11200,
              laborMinOverride: 2000,
              laborMaxOverride: 2800,
            },
            {
              id: 'brown',
              labelEn: 'Brown Profile',
              labelAm: 'ቡናማ አልሙኒየም',
              materialMinOverride: 8000,
              materialMaxOverride: 10600,
              laborMinOverride: 1900,
              laborMaxOverride: 2700,
            },
          ],
          sortOrder: 1,
          active: true,
        },
      ],
    },
    {
      id: 'internal-painting',
      numberCode: '07',
      labelEn: 'Internal Painting',
      labelAm: 'የውስጥ ቀለም ሥራ',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 8,
      crewSize: 3,
      laborMinPerSqm: 240,
      laborMaxPerSqm: 420,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 7,
      materials: [
        {materialId: 'mat-washable-satin', categoryFallback: 'paint', unitsPerSqm: 0.05},
        {materialId: 'mat-acrylic-putty', categoryFallback: 'paint', unitsPerSqm: 0.09},
      ],
      items: [
        {
          id: 'internal-painting-work',
          sectionCode: '7',
          labelEn: 'Internal Wall & Ceiling Painting',
          labelAm: 'የውስጥ ግድግዳ እና ጣሪያ ቀለም',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 280,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 480,
          materialMaxPerUnit: 780,
          laborMinPerUnit: 260,
          laborMaxPerUnit: 420,
          variants: [
            {
              id: 'jotun',
              labelEn: 'Jotun',
              labelAm: 'ጆቱን (Jotun)',
              materialMinOverride: 480,
              materialMaxOverride: 780,
              laborMinOverride: 260,
              laborMaxOverride: 420,
            },
            {
              id: 'silcot',
              labelEn: 'SILCOT',
              labelAm: 'ሲልኮት (SILCOT)',
              materialMinOverride: 440,
              materialMaxOverride: 720,
              laborMinOverride: 250,
              laborMaxOverride: 400,
            },
            {
              id: 'local',
              labelEn: 'Local Product',
              labelAm: 'የሀገር ውስጥ ቀለም',
              materialMinOverride: 240,
              materialMaxOverride: 420,
              laborMinOverride: 220,
              laborMaxOverride: 360,
            },
          ],
          sortOrder: 1,
          active: true,
        },
      ],
    },
    {
      id: 'external-painting',
      numberCode: '08',
      labelEn: 'External Painting',
      labelAm: 'የውጭ ቀለም ሥራ',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 9,
      crewSize: 3,
      laborMinPerSqm: 350,
      laborMaxPerSqm: 620,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 8,
      materials: [
        {materialId: 'mat-washable-satin', categoryFallback: 'paint', unitsPerSqm: 0.06},
      ],
      items: [
        {
          id: 'external-painting-work',
          sectionCode: '8',
          labelEn: 'External Facade Painting',
          labelAm: 'የውጭ ግድግዳ ቀለም',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 160,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 620,
          materialMaxPerUnit: 950,
          laborMinPerUnit: 350,
          laborMaxPerUnit: 550,
          variants: [
            {
              id: 'jotun-ext',
              labelEn: 'Jotun Exterior',
              labelAm: 'ጆቱን (Jotun)',
              materialMinOverride: 620,
              materialMaxOverride: 950,
              laborMinOverride: 350,
              laborMaxOverride: 550,
            },
            {
              id: 'contextra',
              labelEn: 'Contextra',
              labelAm: 'ኮንቴክስትራ (Contextra)',
              materialMinOverride: 680,
              materialMaxOverride: 1050,
              laborMinOverride: 380,
              laborMaxOverride: 580,
            },
            {
              id: 'quartz',
              labelEn: 'Quartz',
              labelAm: 'ኳርትዝ (Quartz)',
              materialMinOverride: 750,
              materialMaxOverride: 1200,
              laborMinOverride: 420,
              laborMaxOverride: 650,
            },
          ],
          sortOrder: 1,
          active: true,
        },
      ],
    },
    {
      id: 'special-painting',
      numberCode: '09',
      labelEn: 'Special Decorative Painting',
      labelAm: 'ልዩ ዲኮሬቲቭ ቀለም',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 6,
      crewSize: 2,
      laborMinPerSqm: 650,
      laborMaxPerSqm: 1250,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 9,
      materials: [
        {materialId: 'mat-washable-satin', categoryFallback: 'paint', unitsPerSqm: 0.05},
      ],
      items: [
        {
          id: 'special-painting-work',
          sectionCode: '9',
          labelEn: 'Special Decorative Painting',
          labelAm: 'ልዩ ዲኮሬቲቭ ቀለም',
          unitType: 'sqm',
          defaultQtyPer100Sqm: 45,
          minQty: 1,
          pricingMode: 'etb_range',
          materialMinPerUnit: 1250,
          materialMaxPerUnit: 1950,
          laborMinPerUnit: 650,
          laborMaxPerUnit: 980,
          variants: [
            {
              id: 'silcot-turkey',
              labelEn: 'SILCOT (Turkey)',
              labelAm: 'ሲልኮት ቱርክ (SILCOT Turkey)',
              materialMinOverride: 1250,
              materialMaxOverride: 1950,
              laborMinOverride: 650,
              laborMaxOverride: 980,
            },
            {
              id: 'adolis-italy',
              labelEn: 'ADOLIS (Italy)',
              labelAm: 'አዶሊስ ጣሊያን (ADOLIS Italy)',
              materialMinOverride: 1650,
              materialMaxOverride: 2650,
              laborMinOverride: 800,
              laborMaxOverride: 1250,
            },
          ],
          sortOrder: 1,
          active: true,
        },
      ],
    },
    {
      id: 'other-decoration',
      numberCode: '10',
      labelEn: 'Other Decoration Work',
      labelAm: 'ሌሎች የማስዋቢያ ሥራዎች',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 5,
      crewSize: 2,
      laborMinPerSqm: 0,
      laborMaxPerSqm: 0,
      laborBillingMode: 'per_day',
      active: true,
      sortOrder: 10,
      materials: [
        {materialId: 'mat-walnut-mdf', categoryFallback: 'wood', unitsPerSqm: 0.05},
      ],
      items: [
        {
          id: 'other-decoration-work',
          sectionCode: '10',
          labelEn: 'Other Decoration Work (Custom Design & Features)',
          labelAm: 'ሌሎች የማስዋቢያ ሥራዎች',
          unitType: 'quote',
          defaultQtyPer100Sqm: 1,
          minQty: 1,
          pricingMode: 'quality_quote',
          materialMinPerUnit: 0,
          materialMaxPerUnit: 0,
          laborMinPerUnit: 0,
          laborMaxPerUnit: 0,
          qualityNotesEn:
            'Depends on custom design, CNC/timber cladding, TV wall panels & material quality',
          qualityNotesAm: 'በተመረጠው ዲዛይን፣ የእንጨት/ብረት ማስዋቢያ እና የእቃ ጥራት መሰረት ዋጋው ይወሰናል',
          sortOrder: 1,
          active: true,
        },
      ],
    },
  ],
  propertyMultipliers: [
    {id: 'Apartment', labelEn: 'Apartment / Condo', labelAm: 'አፓርትመንት / ኮንዶሚኒየም', multiplier: 1.0},
    {id: 'Villa', labelEn: 'Private Villa', labelAm: 'ቪላ / የግል መኖሪያ', multiplier: 1.08},
    {id: 'Commercial', labelEn: 'Commercial / G+', labelAm: 'የንግድ ህንፃ / G+', multiplier: 1.12},
  ],
  tierMultipliers: [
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
  ],
};



