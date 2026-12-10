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
    key: 'aluminum',
    title: 'Aluminum and Metal Works',
    titleAm: 'የአልሙኒየም እና የብረታ ብረት ሥራዎች',
    description:
      'Modern aluminum windows and doors crafted for clean sealing and natural light, alongside durable metal works and security-related installations.',
    descriptionAm:
      'ዘመናዊ የአልሙኒየም መስኮቶችና በሮች እንዲሁም የተለያዩ የብረታ ብረት እና የደህንነት ማጠናከሪያ ሥራዎች።',
    deliverables: ['Modern Aluminum Windows & Doors', 'Custom Metal Works', 'Security Installations'],
  },
  {
    number: '02',
    key: 'paint-electrical',
    title: 'Painting and Decorative Works',
    titleAm: 'የቀለም እና የማስዋቢያ ሥራዎች',
    description:
      'Premium Turkish and Italian decorative interior finishes paired with Contextra, Jotun, Granite Finish, and Quartz exterior protective coatings.',
    descriptionAm:
      'የውስጥ ቀለሞች (የቱርክ እና የጣሊያን ዲኮሬቲቭ ቀለሞች) እንዲሁም የውጭ ቀለሞች (ኮንቴክስትራ፣ ጆቱን፣ ግራናይት ፊኒሽ እና ኳርትዝ ቀለም)።',
    deliverables: ['Turkish & Italian Decorative Paints', 'Contextra & Jotun Exterior', 'Granite Finish & Quartz Paint'],
  },
  {
    number: '03',
    key: 'gypsum',
    title: 'Cornice and Gypsum Works',
    titleAm: 'የኮርኒስ እና የጂፕሰም ሥራዎች',
    description:
      'Installation and fine finishing of modern gypsum ceiling designs, cornices, and feature partitions with seamlessly integrated lighting.',
    descriptionAm:
      'ዘመናዊ የጂፕሰም ዲዛይኖችን እና ኮርኒሶችን መግጠምና ማጠናቀቅ፣ ከተቀናጀ የውስጥ መብራት ሥራ ጋር።',
    deliverables: ['Modern Gypsum Designs', 'Architectural Cornices', 'Integrated Lighting Coves'],
  },
  {
    number: '04',
    key: 'paint-electrical',
    title: 'Electrical and Lighting Installation',
    titleAm: 'የኤሌክትሪክ እና የመብራት ገጠማ',
    description:
      'Complete, code-safe building electrical wiring plus precision installation of spotlights, concealed LED strips, and feature chandeliers.',
    descriptionAm:
      'ሙሉ የህንፃ ኤሌክትሪክ ዝርጋታ፣ ስፖትላይቶች፣ የኤልኢዲ ስትሪፖች እና ቻንድለር መብራቶች ገጠማ።',
    deliverables: ['Complete Electrical Wiring', 'Spotlights & LED Strips', 'Chandelier Installation'],
  },
  {
    number: '05',
    key: 'plumbing',
    title: 'Plumbing and Water Line Works',
    titleAm: 'የቧንቧ እና የውሃ መስመር ሥራዎች',
    description:
      'Clean, pressure-tested plumbing installations for modern bathrooms and kitchens, including sanitary fixture mounting and maintenance.',
    descriptionAm:
      'ለዘመናዊ መታጠቢያ ቤቶች እና ኩሽናዎች የቧንቧ ዝርጋታ፣ እንዲሁም የሳኒተሪ ዕቃዎች ገጠማ እና ጥገና።',
    deliverables: ['Bathroom & Kitchen Plumbing', 'Sanitary Fixture Installation', 'System Testing & Repair'],
  },
  {
    number: '06',
    key: 'ceramic',
    title: 'Floor and Wall Tiling',
    titleAm: 'የወለል እና የግድግዳ ንጣፍ ሥራዎች',
    description:
      'Precision-leveled ceramic and granite tiling works for floors, stairs, and wet areas alongside refined parquet flooring installations.',
    descriptionAm:
      'ለወለል እና ለግድግዳ የሚውሉ የሴራሚክ እና የግራናይት ንጣፍ ሥራዎች እንዲሁም የፓርኬ (Parquet) ወለል ንጣፍ ሥራዎች።',
    deliverables: ['Ceramic & Granite Tiling', 'Parquet Flooring Works', 'Precision Grout & Leveling'],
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

export interface EstimatorTradeConfig {
  id: string;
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
      id: 'Cornice & Gypsum Works',
      labelEn: 'Cornice & Gypsum',
      labelAm: 'ኮርኒስና ጂፕሰም',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 11,
      crewSize: 4,
      laborMinPerSqm: 600,
      laborMaxPerSqm: 900,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 1,
      materials: [
        {materialId: 'mat-moisture-gypsum', categoryFallback: 'gypsum', unitsPerSqm: 0.38},
        {materialId: 'mat-ceiling-channel', categoryFallback: 'gypsum', unitsPerSqm: 0.85},
      ],
    },
    {
      id: 'Painting & Decorative Works',
      labelEn: 'Painting & Decorative',
      labelAm: 'ቀለምና ማስዋቢያ',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 10,
      crewSize: 3,
      laborMinPerSqm: 380,
      laborMaxPerSqm: 620,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 2,
      materials: [
        {materialId: 'mat-washable-satin', categoryFallback: 'paint', unitsPerSqm: 0.05},
        {materialId: 'mat-acrylic-putty', categoryFallback: 'paint', unitsPerSqm: 0.09},
      ],
    },
    {
      id: 'Floor & Wall Tiling',
      labelEn: 'Floor & Wall Tiling',
      labelAm: 'የወለልና ግድግዳ ንጣፍ',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 14,
      crewSize: 4,
      laborMinPerSqm: 750,
      laborMaxPerSqm: 1100,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 3,
      materials: [
        {materialId: 'mat-matte-floor-tile', categoryFallback: 'tiles', unitsPerSqm: 1.05},
        {materialId: 'mat-c2-tile-adhesive', categoryFallback: 'cement', unitsPerSqm: 0.22},
        {materialId: 'mat-ppc-finishing', categoryFallback: 'cement', unitsPerSqm: 0.14},
      ],
    },
    {
      id: 'Electrical & Lighting',
      labelEn: 'Electrical & Lighting',
      labelAm: 'ኤሌክትሪክና መብራት',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 9,
      crewSize: 3,
      laborMinPerSqm: 450,
      laborMaxPerSqm: 680,
      laborBillingMode: 'per_day',
      active: true,
      sortOrder: 4,
      materials: [
        {materialId: 'mat-copper-cable', categoryFallback: 'electrical', unitsPerSqm: 0.025},
        {materialId: 'mat-recessed-spotlight', categoryFallback: 'electrical', unitsPerSqm: 0.3},
      ],
    },
    {
      id: 'Plumbing & Water Line',
      labelEn: 'Plumbing & Water Line',
      labelAm: 'ቧንቧና የውሃ መስመር',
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
    },
    {
      id: 'Aluminum & Metal Works',
      labelEn: 'Aluminum & Metal',
      labelAm: 'አልሙኒየምና ብረታ ብረት',
      laborMinPerDay: 600,
      laborMaxPerDay: 1000,
      baseDays: 10,
      crewSize: 4,
      laborMinPerSqm: 520,
      laborMaxPerSqm: 820,
      laborBillingMode: 'per_sqm',
      active: true,
      sortOrder: 6,
      materials: [
        {materialId: 'mat-walnut-mdf', categoryFallback: 'wood', unitsPerSqm: 0.05},
        {materialId: 'mat-door-handle', categoryFallback: 'hardware', unitsPerSqm: 0.12},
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


