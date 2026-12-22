import {ADS, type Ad, type AdPlacement} from './adsData';
import {
  BRAND_INFO,
  COMPANY_PROFILE,
  DEFAULT_ESTIMATOR_CONFIG,
  DEFAULT_FAQS,
  PROJECTS,
  SERVICES,
  SOCIAL_LINKS,
  SUPPLIERS,
  TIKTOK_REELS,
  type CompanyProfileContent,
  type EstimatorConfig,
  type EstimatorItemVariant,
  type EstimatorPricingMode,
  type EstimatorPropertyType,
  type EstimatorWorkItemConfig,
  type EstimatorWorkUnit,
  type FaqActionType,
  type FaqCategoryId,
  type FaqItem,
  type FinishTierId,
  type LaborBillingMode,
  type ProjectItem,
  type ServiceCategory,
  type ServiceOffering,
  type SocialLink,
  type SocialPlatformId,
  type Supplier,
  type SupplierCategory,
  type TikTokReel,
} from './finishingData';
import {
  MATERIAL_CATEGORIES,
  MATERIALS,
  SUPPLIER_PRICES,
  type Material,
  type MaterialCategory,
  type MaterialIconName,
  type SupplierPrice,
} from './materialsData';
import {
  PROPERTIES,
  type FinishLevel,
  type Property,
  type PropertyStatus,
  type PropertyType,
} from './propertiesData';

const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) || '/api').replace(/\/$/, '');

export interface PartnerItem {
  id: string;
  name: {en: string; am: string};
  description: {en: string; am: string};
  specialty: string;
  linkType: 'partner' | 'subcontractor' | 'consultant';
  phone: string;
  email?: string;
  website?: string;
  logo?: string;
  address: {en: string; am: string};
  since: number;
  featured: boolean;
}

export interface PublicBrandInfo {
  name: string;
  shortName: string;
  licenseName: string;
  amharicTagline: string;
  establishedEc: string;
  generalManagerEn: string;
  generalManagerAm: string;
  generalManagerRoleEn?: string;
  generalManagerRoleAm?: string;
  generalManagerPhoto?: string;
  experienceYears: string;
  sectorEn: string;
  sectorAm: string;
  handle: string;
  tiktokProfileUrl: string;
  telegramChannelUrl: string;
  telegramDisplay: string;
  instagramProfileUrl: string;
  facebookPageUrl: string;
  youtubeChannelUrl: string;
  phoneDisplay: string;
  phoneRaw: string;
  email: string;
  officeAddressEn: string;
  officeAddressAm: string;
  officeHoursEn: string;
  officeHoursAm: string;
  heroHeadlineEn: string;
  heroHeadlineAm: string;
  heroSubtitleEn: string;
  heroSubtitleAm: string;
  logo?: string;
  followers: string;
  likes: string;
}

export interface PageVisibilitySettings {
  properties: boolean;
  materials: boolean;
  partners: boolean;
}

export const DEFAULT_PAGE_VISIBILITY: PageVisibilitySettings = {
  properties: true,
  materials: true,
  partners: true,
};

export interface PublicSiteData {
  brand: PublicBrandInfo;
  companyProfile: CompanyProfileContent;
  socialLinks: SocialLink[];
  services: ServiceOffering[];
  projects: ProjectItem[];
  suppliers: Supplier[];
  partners: PartnerItem[];
  materialCategories: MaterialCategory[];
  materials: Material[];
  prices: SupplierPrice[];
  properties: Property[];
  ads: Ad[];
  tiktokReels: TikTokReel[];
  faqs: FaqItem[];
  estimatorConfig: EstimatorConfig;
  pageVisibility: PageVisibilitySettings;
}

export const DEFAULT_BRAND_INFO: PublicBrandInfo = {
  ...BRAND_INFO,
  heroHeadlineEn: 'Modern Home Finishing',
  heroHeadlineAm: 'ሞደርን ሆም ፊኒሺንግ',
  heroSubtitleEn: 'Building, Interior & Exterior Finishing Works',
  heroSubtitleAm: 'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች',
};

export const EMPTY_LIVE_BRAND_INFO: PublicBrandInfo = {
  name: 'Modern Home Finishing',
  shortName: 'Modern Home Finishing',
  licenseName: '',
  amharicTagline: '',
  establishedEc: '',
  generalManagerEn: '',
  generalManagerAm: '',
  generalManagerRoleEn: '',
  generalManagerRoleAm: '',
  generalManagerPhoto: '',
  experienceYears: '',
  sectorEn: '',
  sectorAm: '',
  handle: '',
  tiktokProfileUrl: '',
  telegramChannelUrl: '',
  telegramDisplay: '',
  instagramProfileUrl: '',
  facebookPageUrl: '',
  youtubeChannelUrl: '',
  phoneDisplay: '',
  phoneRaw: '',
  email: '',
  officeAddressEn: '',
  officeAddressAm: '',
  officeHoursEn: '',
  officeHoursAm: '',
  heroHeadlineEn: 'Modern Home Finishing',
  heroHeadlineAm: 'ሞደርን ሆም ፊኒሺንግ',
  heroSubtitleEn: '',
  heroSubtitleAm: '',
  logo: undefined,
  followers: '',
  likes: '',
};

export const EMPTY_LIVE_COMPANY_PROFILE: CompanyProfileContent = {
  overviewEn: '',
  overviewAm: '',
  visionEn: '',
  visionAm: '',
  missionEn: '',
  missionAm: '',
  trackRecordEn: '',
  trackRecordAm: '',
  yearsExperience: 0,
  projectsCompleted: 0,
  happyClients: 0,
  values: [],
  realEstateProjects: [],
  addisAreas: [],
  regionalCities: [],
};

export const EMPTY_LIVE_PUBLIC_DATA: PublicSiteData = {
  brand: EMPTY_LIVE_BRAND_INFO,
  companyProfile: EMPTY_LIVE_COMPANY_PROFILE,
  socialLinks: [],
  services: [],
  projects: [],
  suppliers: [],
  partners: [],
  materialCategories: [],
  materials: [],
  prices: [],
  properties: [],
  ads: [],
  tiktokReels: [],
  faqs: [],
  estimatorConfig: DEFAULT_ESTIMATOR_CONFIG,
  pageVisibility: DEFAULT_PAGE_VISIBILITY,
};

export const DEFAULT_PUBLIC_SITE_DATA: PublicSiteData = {
  brand: DEFAULT_BRAND_INFO,
  companyProfile: COMPANY_PROFILE,
  socialLinks: SOCIAL_LINKS,
  services: SERVICES,
  projects: PROJECTS,
  suppliers: SUPPLIERS,
  partners: [],
  materialCategories: MATERIAL_CATEGORIES,
  materials: MATERIALS,
  prices: SUPPLIER_PRICES,
  properties: PROPERTIES,
  ads: ADS,
  tiktokReels: TIKTOK_REELS,
  faqs: DEFAULT_FAQS,
  estimatorConfig: DEFAULT_ESTIMATOR_CONFIG,
  pageVisibility: DEFAULT_PAGE_VISIBILITY,
};

interface RawSocialSetting {
  id: string;
  url: string;
  enabled: boolean;
}

interface RawSettingsPayload {
  phone?: string;
  email?: string;
  officeAddressEn?: string;
  officeAddressAm?: string;
  workingHoursEn?: string;
  workingHoursAm?: string;
  heroHeadlineEn?: string;
  heroHeadlineAm?: string;
  heroSubtitleEn?: string;
  heroSubtitleAm?: string;
  licenseName?: string;
  establishedEc?: string;
  logo?: string | null;
  socialLinks?: RawSocialSetting[];
  pageVisibility?: Partial<PageVisibilitySettings>;
}

interface RawCompanyProfilePayload {
  storyEn?: string;
  storyAm?: string;
  missionEn?: string;
  missionAm?: string;
  visionEn?: string;
  visionAm?: string;
  yearsExperience?: number;
  projectsCompleted?: number;
  happyClients?: number;
  generalManagerEn?: string;
  generalManagerAm?: string;
  generalManagerRoleEn?: string;
  generalManagerRoleAm?: string;
  generalManagerPhoto?: string | null;
  values?: Array<{
    id?: string;
    titleEn?: string;
    titleAm?: string;
    descriptionEn?: string;
    descriptionAm?: string;
  }>;
  trackRecordEn?: string;
  trackRecordAm?: string;
  realEstateProjects?: string[];
  addisAreas?: string[];
  regionalCities?: string[];
}

export interface RawSocialPost {
  id: string;
  platform: string;
  url: string;
  videoId?: string | null;
  thumbnailUrl?: string | null;
  caption?: {en?: string; am?: string};
  featured?: boolean;
  sortOrder?: number;
}

interface RawPartnerItem {
  id: string;
  name?: {en?: string; am?: string};
  description?: {en?: string; am?: string};
  specialty?: string;
  linkType?: string;
  phone?: string;
  email?: string;
  website?: string | null;
  logo?: string | null;
  address?: {en?: string; am?: string};
  since?: number;
  featured?: boolean;
}

interface RawBootstrapResponse {
  settings?: RawSettingsPayload;
  companyProfile?: RawCompanyProfilePayload;
  services?: ServiceOffering[];
  projects?: ProjectItem[];
  suppliers?: Array<Omit<Supplier, 'website' | 'logo'> & {website?: string | null; logo?: string | null}>;
  partners?: RawPartnerItem[];
  materialCategories?: Array<{
    id: string;
    name?: {en?: string; am?: string};
    icon?: string;
  }>;
  materials?: Material[];
  prices?: SupplierPrice[];
  properties?: Array<Omit<Property, 'plotSqm'> & {plotSqm?: number | null}>;
  ads?: Ad[];
  socialPosts?: RawSocialPost[];
  faqs?: Array<{
    id?: string;
    category?: string;
    questionEn?: string;
    questionAm?: string;
    answerEn?: string;
    answerAm?: string;
    highlightEn?: string;
    highlightAm?: string;
    actionType?: string;
    sortOrder?: number;
  }>;
  estimatorConfig?: EstimatorConfig | null;
}

const VALID_PROJECT_CATEGORIES: ReadonlyArray<Exclude<ServiceCategory, 'all'>> = [
  'gypsum',
  'ceramic',
  'furniture',
  'paint-electrical',
];

const VALID_SUPPLIER_CATEGORIES: ReadonlyArray<SupplierCategory> = [
  'cement',
  'tiles',
  'paint',
  'gypsum',
  'electrical',
  'plumbing',
  'wood',
  'hardware',
];

const VALID_PROPERTY_TYPES: ReadonlyArray<PropertyType> = [
  'villa',
  'apartment',
  'condominium',
  'townhouse',
  'land',
  'commercial',
];

const VALID_PROPERTY_STATUSES: ReadonlyArray<PropertyStatus> = ['available', 'reserved', 'sold'];
const VALID_FINISH_LEVELS: ReadonlyArray<FinishLevel> = ['basic', 'standard', 'premium'];
const VALID_AD_PLACEMENTS: ReadonlyArray<AdPlacement> = [
  'announcement_bar',
  'home_banner',
  'between_sections',
  'materials_page',
];

const VALID_SOCIAL_PLATFORMS: ReadonlyArray<SocialPlatformId> = [
  'tiktok',
  'telegram',
  'youtube',
  'facebook',
  'instagram',
];

const REEL_POSTER_FALLBACKS = [
  '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
  '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
  '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
  '/src/assets/images/project_lighting_paint_1796114249306.jpg',
  '/src/assets/images/hero_modern_living_1796114248612.jpg',
];

function isSafePublicUrl(url: string, requireHttps = false): boolean {
  const trimmed = url.trim();
  if (!trimmed || /[\s<>"'`]/.test(trimmed)) {
    return false;
  }
  if (!requireHttps) {
    if (trimmed.startsWith('#')) return trimmed.length > 1;
    if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  }
  if (trimmed.toLowerCase().startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return false;
}

function isSafePublicImageSrc(src: string | undefined | null): boolean {
  const trimmed = (src ?? '').trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith('data:')) {
    return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]{120,}$/i.test(trimmed);
  }
  return isSafePublicUrl(trimmed, false);
}

function normalizeMaterialIcon(icon: string | undefined): MaterialIconName {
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
    case 'Layers':
    case 'Package':
    case 'Boxes':
    default:
      return 'Layers';
  }
}

function normalizeSupplierCategory(raw: string | undefined): SupplierCategory {
  const clean = (raw ?? '').trim().toLowerCase();
  return (VALID_SUPPLIER_CATEGORIES as readonly string[]).includes(clean)
    ? (clean as SupplierCategory)
    : 'cement';
}

function normalizeProjectCategory(raw: string | undefined): ServiceCategory {
  const clean = (raw ?? '').trim().toLowerCase();
  if (clean === 'all') return 'all';
  if ((VALID_PROJECT_CATEGORIES as readonly string[]).includes(clean)) {
    return clean as Exclude<ServiceCategory, 'all'>;
  }
  if (clean === 'plumbing') return 'ceramic';
  if (clean === 'aluminum') return 'furniture';
  return 'gypsum';
}

function buildSocialLabels(
  platform: SocialPlatformId,
  url: string,
  fallbackHandle = '',
): {en: string; am: string} {
  const cleanHost = url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  switch (platform) {
    case 'tiktok': {
      const handleMatch = url.match(/tiktok\.com\/(@[^/?#]+)/i);
      const handle = handleMatch?.[1] ?? fallbackHandle;
      return {
        en: handle ? `Visit our TikTok page (${handle})` : 'Visit our TikTok page',
        am: handle ? `የTikTok ገጻችንን ይጎብኙ (${handle})` : 'የTikTok ገጻችንን ይጎብኙ',
      };
    }
    case 'telegram':
      return {
        en: `Join our Telegram channel (${cleanHost})`,
        am: `የTelegram ቻናላችንን ይቀላቀሉ (${cleanHost})`,
      };
    case 'youtube':
      return {
        en: 'Visit our YouTube channel',
        am: 'የYouTube ቻናላችንን ይጎብኙ',
      };
    case 'facebook':
      return {
        en: 'Visit our Facebook page',
        am: 'የFacebook ገጻችንን ይጎብኙ',
      };
    case 'instagram':
      return {
        en: 'Visit our Instagram profile',
        am: 'የInstagram ገጻችንን ይጎብኙ',
      };
  }
}

function normalizeBrandAndSocial(
  settings?: RawSettingsPayload,
  strictLive = false,
): {
  brand: PublicBrandInfo;
  socialLinks: SocialLink[];
} {
  if (!settings) {
    return strictLive
      ? {brand: {...EMPTY_LIVE_BRAND_INFO}, socialLinks: []}
      : {brand: DEFAULT_BRAND_INFO, socialLinks: SOCIAL_LINKS};
  }

  const brand: PublicBrandInfo = strictLive
    ? {...EMPTY_LIVE_BRAND_INFO}
    : {...DEFAULT_BRAND_INFO};

  const phone = settings.phone?.trim() ?? '';
  if (phone) {
    brand.phoneDisplay = phone;
    const rawDigits = phone.replace(/[^\d+]/g, '');
    if (rawDigits) {
      brand.phoneRaw = rawDigits;
    }
  }

  if (settings.email?.trim()) brand.email = settings.email.trim();
  if (settings.officeAddressEn?.trim()) brand.officeAddressEn = settings.officeAddressEn.trim();
  if (settings.officeAddressAm?.trim()) brand.officeAddressAm = settings.officeAddressAm.trim();
  if (settings.workingHoursEn?.trim()) brand.officeHoursEn = settings.workingHoursEn.trim();
  if (settings.workingHoursAm?.trim()) brand.officeHoursAm = settings.workingHoursAm.trim();
  if (settings.heroHeadlineEn?.trim()) brand.heroHeadlineEn = settings.heroHeadlineEn.trim();
  if (settings.heroHeadlineAm?.trim()) brand.heroHeadlineAm = settings.heroHeadlineAm.trim();
  if (settings.heroSubtitleEn?.trim()) brand.heroSubtitleEn = settings.heroSubtitleEn.trim();
  if (settings.heroSubtitleAm?.trim()) brand.heroSubtitleAm = settings.heroSubtitleAm.trim();
  if (settings.licenseName?.trim()) brand.licenseName = settings.licenseName.trim();
  if (settings.establishedEc?.trim()) brand.establishedEc = settings.establishedEc.trim();
  const rawLogo = settings.logo?.trim() ?? '';
  if (isSafePublicImageSrc(rawLogo)) {
    brand.logo = rawLogo;
  }

  const dbSocials = settings.socialLinks ?? [];

  if (strictLive) {
    const socialLinks: SocialLink[] = [];
    for (const dbItem of dbSocials) {
      const platform = dbItem.id as SocialPlatformId;
      if (!(VALID_SOCIAL_PLATFORMS as readonly string[]).includes(platform)) continue;
      const url = (dbItem.url ?? '').trim();
      const safe = isSafePublicUrl(url, true);
      const enabled = Boolean(dbItem.enabled) && safe;
      if (!safe || !enabled) continue;

      if (platform === 'tiktok') {
        brand.tiktokProfileUrl = url;
        const handleMatch = url.match(/tiktok\.com\/(@[^/?#]+)/i);
        if (handleMatch?.[1]) {
          brand.handle = handleMatch[1];
        }
      } else if (platform === 'telegram') {
        brand.telegramChannelUrl = url;
        brand.telegramDisplay = url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
      } else if (platform === 'instagram') {
        brand.instagramProfileUrl = url;
      } else if (platform === 'facebook') {
        brand.facebookPageUrl = url;
      } else if (platform === 'youtube') {
        brand.youtubeChannelUrl = url;
      }

      socialLinks.push({
        id: platform,
        url,
        enabled: true,
        label: buildSocialLabels(platform, url, brand.handle),
      });
    }
    return {brand, socialLinks};
  }

  const hasAnyValidDbSocialUrl = dbSocials.some((s) => isSafePublicUrl(s.url ?? '', true));
  if (!hasAnyValidDbSocialUrl) {
    return {brand, socialLinks: SOCIAL_LINKS};
  }

  const socialMap = new Map<string, RawSocialSetting>(dbSocials.map((s) => [s.id, s]));
  const socialLinks: SocialLink[] = SOCIAL_LINKS.map((fallbackItem) => {
    const dbItem = socialMap.get(fallbackItem.id);
    if (!dbItem) return fallbackItem;
    const url = (dbItem.url ?? '').trim();
    const safe = isSafePublicUrl(url, true);
    if (!safe) {
      return {...fallbackItem, enabled: false};
    }

    if (fallbackItem.id === 'tiktok') {
      brand.tiktokProfileUrl = url;
      const handleMatch = url.match(/tiktok\.com\/(@[^/?#]+)/i);
      if (handleMatch?.[1]) {
        brand.handle = handleMatch[1];
      }
    } else if (fallbackItem.id === 'telegram') {
      brand.telegramChannelUrl = url;
      brand.telegramDisplay = url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
    } else if (fallbackItem.id === 'instagram') {
      brand.instagramProfileUrl = url;
    } else if (fallbackItem.id === 'facebook') {
      brand.facebookPageUrl = url;
    } else if (fallbackItem.id === 'youtube') {
      brand.youtubeChannelUrl = url;
    }

    return {
      id: fallbackItem.id,
      url,
      enabled: Boolean(dbItem.enabled),
      label: buildSocialLabels(fallbackItem.id, url, BRAND_INFO.handle),
    };
  });

  return {brand, socialLinks};
}

function normalizeProperty(
  raw: Omit<Property, 'plotSqm'> & {plotSqm?: number | null},
  strictLive = false,
): Property {
  const type: PropertyType = (VALID_PROPERTY_TYPES as readonly string[]).includes(raw.type)
    ? (raw.type as PropertyType)
    : 'villa';
  const status: PropertyStatus = (VALID_PROPERTY_STATUSES as readonly string[]).includes(raw.status)
    ? (raw.status as PropertyStatus)
    : 'available';
  const finishLevel: FinishLevel = (VALID_FINISH_LEVELS as readonly string[]).includes(raw.finishLevel)
    ? (raw.finishLevel as FinishLevel)
    : 'standard';

  const fallbackImg =
    type === 'apartment' || type === 'condominium'
      ? '/src/assets/images/hero_modern_living_1796114248612.jpg'
      : '/src/assets/images/gallery_exterior_facade_1796234340737.jpg';

  const validImages = Array.isArray(raw.images)
    ? raw.images.filter((s): s is string => typeof s === 'string' && isSafePublicImageSrc(s))
    : [];
  const images =
    validImages.length > 0 ? validImages : strictLive ? [] : [fallbackImg];

  return {
    ...raw,
    id: String(raw.id),
    type,
    status,
    finishLevel,
    plotSqm: typeof raw.plotSqm === 'number' && raw.plotSqm > 0 ? raw.plotSqm : undefined,
    images,
    features: {
      en: Array.isArray(raw.features?.en) ? raw.features.en : [],
      am: Array.isArray(raw.features?.am) ? raw.features.am : [],
    },
    listedAt: raw.listedAt || '',
  };
}

function extractTikTokVideoId(post: RawSocialPost): string | null {
  if (post.videoId && /^\d+$/.test(post.videoId.trim())) {
    return post.videoId.trim();
  }
  const match = post.url.match(/\/video\/(\d+)/);
  return match?.[1] ?? null;
}

function isSafeDirectOrLocalVideoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (/^local-video:\/\/[a-zA-Z0-9_-]{4,80}$/.test(trimmed)) {
    return true;
  }
  return isSafePublicUrl(trimmed, false);
}

function extractYouTubeIdFromUrl(post: RawSocialPost): string | null {
  if (post.videoId && /^[a-zA-Z0-9_-]{6,16}$/.test(post.videoId.trim())) {
    return post.videoId.trim();
  }
  try {
    const parsed = new URL(post.url);
    const host = parsed.hostname.toLowerCase();
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{6,16}$/.test(seg) ? seg : null;
    }
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{6,16}$/.test(vParam)) return vParam;
    const parts = parsed.pathname.split('/').filter(Boolean);
    if ((parts[0] === 'shorts' || parts[0] === 'embed') && parts[1]) {
      return /^[a-zA-Z0-9_-]{6,16}$/.test(parts[1]) ? parts[1] : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function normalizeSocialPostsToReels(
  socialPosts: RawSocialPost[] | undefined,
  brand: PublicBrandInfo,
  strictLive = false,
): TikTokReel[] {
  if (!socialPosts || socialPosts.length === 0) {
    return strictLive ? [] : TIKTOK_REELS;
  }

  const validPosts = socialPosts.filter((p) => {
    const url = (p.url ?? '').trim();
    if (!url) return false;
    if (p.platform === 'direct') return isSafeDirectOrLocalVideoUrl(url);
    if (p.platform === 'tiktok' || p.platform === 'youtube' || p.platform === 'facebook') {
      return isSafePublicUrl(url, true);
    }
    return false;
  });

  if (validPosts.length === 0) {
    return strictLive ? [] : TIKTOK_REELS;
  }

  return validPosts.map((post, idx) => {
    const captionEn =
      post.caption?.en?.trim() ||
      (brand.handle ? `${brand.handle} Walkthrough` : brand.name);
    const captionAm = post.caption?.am?.trim() || captionEn;
    const customPoster =
      post.thumbnailUrl && isSafePublicImageSrc(post.thumbnailUrl) ? post.thumbnailUrl : '';

    if (post.platform === 'direct') {
      return {
        id: `direct-${post.id}`,
        index: String(idx + 1).padStart(2, '0'),
        platform: 'direct',
        title: captionEn,
        titleAm: captionAm,
        category: 'Site Walkthrough Video',
        categoryAm: 'የስራ ቦታ ቪዲዮ',
        location: brand.officeAddressEn,
        description: captionEn,
        descriptionAm: captionAm,
        url: post.url,
        embedUrl: '',
        posterImage:
          customPoster || (strictLive ? '' : REEL_POSTER_FALLBACKS[idx % REEL_POSTER_FALLBACKS.length]),
        isChannelCard: false,
      };
    }

    if (post.platform === 'youtube') {
      const ytId = extractYouTubeIdFromUrl(post);
      return {
        id: ytId ? `yt-${ytId}` : `yt-${post.id}`,
        index: String(idx + 1).padStart(2, '0'),
        platform: 'youtube',
        title: captionEn,
        titleAm: captionAm,
        category: 'YouTube Video',
        categoryAm: 'የዩቲዩብ ቪዲዮ',
        location: brand.officeAddressEn,
        description: captionEn,
        descriptionAm: captionAm,
        url: post.url,
        embedUrl: ytId
          ? `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`
          : '',
        posterImage:
          customPoster ||
          (ytId
            ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`
            : strictLive
              ? ''
              : REEL_POSTER_FALLBACKS[idx % REEL_POSTER_FALLBACKS.length]),
        isChannelCard: !ytId,
      };
    }

    if (post.platform === 'facebook') {
      return {
        id: `fb-${post.id}`,
        index: String(idx + 1).padStart(2, '0'),
        platform: 'facebook',
        title: captionEn,
        titleAm: captionAm,
        category: 'Facebook Reel',
        categoryAm: 'የፌስቡክ ቪዲዮ',
        location: brand.officeAddressEn,
        description: captionEn,
        descriptionAm: captionAm,
        url: post.url,
        embedUrl: '',
        posterImage:
          customPoster || (strictLive ? '' : REEL_POSTER_FALLBACKS[idx % REEL_POSTER_FALLBACKS.length]),
        isChannelCard: true,
      };
    }

    const vid = extractTikTokVideoId(post);
    return {
      id: vid ?? `reel-${post.id}`,
      index: String(idx + 1).padStart(2, '0'),
      platform: 'tiktok',
      title: captionEn,
      titleAm: captionAm,
      category: 'Site Walkthrough',
      categoryAm: 'የስራ ቦታ ቪዲዮ',
      location: brand.officeAddressEn,
      description: captionEn,
      descriptionAm: captionAm,
      url: post.url,
      embedUrl: vid
        ? `https://www.tiktok.com/player/v1/${vid}?music_info=1&description=1&autoplay=1`
        : '',
      posterImage:
        customPoster || (strictLive ? '' : REEL_POSTER_FALLBACKS[idx % REEL_POSTER_FALLBACKS.length]),
      isChannelCard: !vid,
    };
  });
}

export async function fetchPublicSiteBootstrap({
  strictLive = false,
}: {strictLive?: boolean} = {}): Promise<PublicSiteData> {
  const emptyOrDefault = strictLive ? EMPTY_LIVE_PUBLIC_DATA : DEFAULT_PUBLIC_SITE_DATA;
  try {
    const params = new URLSearchParams({route: '/public/bootstrap'});
    const response = await fetch(`${API_BASE}/index.php?${params.toString()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!response.ok) {
      return emptyOrDefault;
    }

    const text = (await response.text()).trim();
    if (!text || text.startsWith('<')) {
      return emptyOrDefault;
    }

    const raw = JSON.parse(text) as RawBootstrapResponse;
    const {brand, socialLinks} = normalizeBrandAndSocial(raw.settings, strictLive);

    const services: ServiceOffering[] = Array.isArray(raw.services)
      ? raw.services.map((s, idx) => ({
          id: s.id ? String(s.id) : String(idx + 1),
          number: s.number || String(idx + 1).padStart(2, '0'),
          key: s.key || 'gypsum',
          title: s.title,
          titleAm: s.titleAm || s.title,
          description: s.description || '',
          descriptionAm: s.descriptionAm || s.description || '',
          deliverables: Array.isArray(s.deliverables) ? s.deliverables : [],
          priceFrom: typeof s.priceFrom === 'number' ? s.priceFrom : null,
          priceTo: typeof s.priceTo === 'number' ? s.priceTo : null,
          unit: s.unit ?? null,
        }))
      : strictLive
        ? []
        : SERVICES;

    const projects: ProjectItem[] = Array.isArray(raw.projects)
      ? raw.projects.map((p) => {
          const category = normalizeProjectCategory(p.category);
          const rawFilterCats = Array.isArray(p.filterCategories)
            ? p.filterCategories.filter((c): c is Exclude<ServiceCategory, 'all'> =>
                (VALID_PROJECT_CATEGORIES as readonly string[]).includes(c),
              )
            : [];
          const filterCategories: Exclude<ServiceCategory, 'all'>[] =
            rawFilterCats.length > 0
              ? rawFilterCats
              : category === 'all'
                ? [...VALID_PROJECT_CATEGORIES]
                : [category];
          const rawImages = Array.isArray(p.images)
            ? p.images.filter((src): src is string => isSafePublicImageSrc(src))
            : [];
          const coverCandidate = isSafePublicImageSrc(p.image) ? p.image : '';
          const dedupedImages = Array.from(
            new Set([coverCandidate, ...rawImages].filter((src) => Boolean(src))),
          );
          const primaryImage =
            dedupedImages[0] ??
            (strictLive ? '' : '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg');
          const progressPct =
            typeof p.progressPct === 'number' && Number.isFinite(p.progressPct)
              ? Math.max(0, Math.min(100, Math.round(p.progressPct)))
              : null;
          return {
            ...p,
            id: String(p.id),
            category,
            filterCategories,
            year: p.year ?? '',
            workStatus: p.workStatus === 'ongoing' ? 'ongoing' : 'completed',
            progressPct,
            currentPhase: typeof p.currentPhase === 'string' ? p.currentPhase.trim() : '',
            currentPhaseAm:
              typeof p.currentPhaseAm === 'string' && p.currentPhaseAm.trim()
                ? p.currentPhaseAm.trim()
                : typeof p.currentPhase === 'string'
                  ? p.currentPhase.trim()
                  : '',
            showOnBanner: p.showOnBanner !== false,
            image: primaryImage,
            images:
              dedupedImages.length > 0 ? dedupedImages : primaryImage ? [primaryImage] : [],
            trades: Array.isArray(p.trades) && p.trades.length > 0 ? p.trades : [p.categoryLabel],
            tradesAm:
              Array.isArray(p.tradesAm) && p.tradesAm.length > 0 ? p.tradesAm : undefined,
          };
        })
      : strictLive
        ? []
        : PROJECTS;

    const suppliers: Supplier[] = Array.isArray(raw.suppliers)
      ? raw.suppliers.map((s) => ({
          ...s,
          id: String(s.id),
          category: normalizeSupplierCategory(s.category),
          phone: s.phone ?? '',
          email: s.email ?? '',
          website: s.website && isSafePublicUrl(s.website, true) ? s.website : undefined,
          logo: isSafePublicImageSrc(s.logo) ? s.logo ?? undefined : undefined,
          since: typeof s.since === 'number' && s.since >= 1901 ? s.since : 0,
          featured: Boolean(s.featured),
          materials: {
            en: Array.isArray(s.materials?.en) ? s.materials.en : [],
            am: Array.isArray(s.materials?.am) ? s.materials.am : [],
          },
        }))
      : strictLive
        ? []
        : SUPPLIERS;

    const partners: PartnerItem[] = Array.isArray(raw.partners)
      ? raw.partners.map((p) => ({
          id: String(p.id),
          name: {
            en: p.name?.en ?? '',
            am: p.name?.am ?? p.name?.en ?? '',
          },
          description: {
            en: p.description?.en ?? '',
            am: p.description?.am ?? p.description?.en ?? '',
          },
          specialty: (p.specialty ?? '').trim(),
          linkType:
            p.linkType === 'subcontractor' || p.linkType === 'consultant'
              ? p.linkType
              : 'partner',
          phone: p.phone ?? '',
          email: p.email?.trim() || undefined,
          website: p.website && isSafePublicUrl(p.website, true) ? p.website : undefined,
          logo: isSafePublicImageSrc(p.logo) ? p.logo ?? undefined : undefined,
          address: {
            en: p.address?.en ?? '',
            am: p.address?.am ?? p.address?.en ?? '',
          },
          since: typeof p.since === 'number' && p.since >= 1901 ? p.since : 0,
          featured: Boolean(p.featured),
        }))
      : [];

    const materialCategories: MaterialCategory[] = Array.isArray(raw.materialCategories)
      ? raw.materialCategories.map((c) => ({
          id: normalizeSupplierCategory(c.id),
          name: {
            en: c.name?.en ?? c.id,
            am: c.name?.am ?? c.name?.en ?? c.id,
          },
          icon: normalizeMaterialIcon(c.icon),
        }))
      : strictLive
        ? []
        : MATERIAL_CATEGORIES;

    const materials: Material[] = Array.isArray(raw.materials)
      ? raw.materials.map((m) => ({
          ...m,
          id: String(m.id),
          categoryId: normalizeSupplierCategory(m.categoryId),
          image: isSafePublicImageSrc(m.image) ? m.image ?? undefined : undefined,
        }))
      : strictLive
        ? []
        : MATERIALS;

    const prices: SupplierPrice[] = Array.isArray(raw.prices)
      ? raw.prices.map((p) => ({
          ...p,
          materialId: String(p.materialId),
          supplierId: String(p.supplierId),
        }))
      : strictLive
        ? []
        : SUPPLIER_PRICES;

    const properties: Property[] = Array.isArray(raw.properties)
      ? raw.properties.map((prop) => normalizeProperty(prop, strictLive))
      : strictLive
        ? []
        : PROPERTIES;

    const ads: Ad[] = Array.isArray(raw.ads)
      ? raw.ads
          .filter(
            (ad) =>
              (VALID_AD_PLACEMENTS as readonly string[]).includes(ad.placement) &&
              Boolean(
                ad.title?.en?.trim() ||
                  ad.title?.am?.trim() ||
                  ad.text?.en?.trim() ||
                  ad.text?.am?.trim(),
              ),
          )
          .map((ad) => ({
            ...ad,
            id: String(ad.id),
            linkUrl: isSafePublicUrl(ad.linkUrl ?? '', false) ? ad.linkUrl : '#contact',
            image: isSafePublicImageSrc(ad.image)
              ? ad.image
              : strictLive
                ? ''
                : '/src/assets/images/hero_modern_living_1796114248612.jpg',
          }))
      : strictLive
        ? []
        : ADS;

    const tiktokReels = normalizeSocialPostsToReels(raw.socialPosts, brand, strictLive);

    const cpRaw = raw.companyProfile;
    const parsedValues = Array.isArray(cpRaw?.values)
      ? cpRaw.values
          .filter(
            (v): v is {
              id: 'quality' | 'punctuality';
              titleEn?: string;
              titleAm?: string;
              descriptionEn?: string;
              descriptionAm?: string;
            } =>
              (v?.id === 'quality' || v?.id === 'punctuality') &&
              Boolean(v.titleEn?.trim() || v.descriptionEn?.trim()),
          )
          .map((v) => ({
            id: v.id,
            titleEn: v.titleEn?.trim() || (v.id === 'quality' ? 'High Quality' : 'Punctuality'),
            titleAm: v.titleAm?.trim() || (v.id === 'quality' ? 'ከፍተኛ ጥራት' : 'ሰዓት አክባሪነት'),
            descriptionEn: v.descriptionEn?.trim() ?? '',
            descriptionAm: v.descriptionAm?.trim() ?? '',
          }))
      : [];

    const normalizeStringArray = (list: unknown): string[] =>
      Array.isArray(list)
        ? list
            .map((item) => (typeof item === 'string' ? item.trim() : ''))
            .filter(Boolean)
        : [];

    const parsedRealEstate = normalizeStringArray(cpRaw?.realEstateProjects);
    const parsedAddisAreas = normalizeStringArray(cpRaw?.addisAreas);
    const parsedRegionalCities = normalizeStringArray(cpRaw?.regionalCities);

    const companyProfile: CompanyProfileContent = strictLive
      ? {
          ...EMPTY_LIVE_COMPANY_PROFILE,
          overviewEn: cpRaw?.storyEn?.trim() ?? '',
          overviewAm: cpRaw?.storyAm?.trim() ?? '',
          missionEn: cpRaw?.missionEn?.trim() ?? '',
          missionAm: cpRaw?.missionAm?.trim() ?? '',
          visionEn: cpRaw?.visionEn?.trim() ?? '',
          visionAm: cpRaw?.visionAm?.trim() ?? '',
          trackRecordEn: cpRaw?.trackRecordEn?.trim() ?? '',
          trackRecordAm: cpRaw?.trackRecordAm?.trim() ?? '',
          yearsExperience:
            typeof cpRaw?.yearsExperience === 'number' && cpRaw.yearsExperience > 0
              ? cpRaw.yearsExperience
              : 0,
          projectsCompleted:
            typeof cpRaw?.projectsCompleted === 'number' && cpRaw.projectsCompleted > 0
              ? cpRaw.projectsCompleted
              : 0,
          happyClients:
            typeof cpRaw?.happyClients === 'number' && cpRaw.happyClients > 0
              ? cpRaw.happyClients
              : 0,
          values: parsedValues,
          realEstateProjects: parsedRealEstate,
          addisAreas: parsedAddisAreas,
          regionalCities: parsedRegionalCities,
        }
      : {
          ...COMPANY_PROFILE,
          overviewEn: cpRaw?.storyEn?.trim() || COMPANY_PROFILE.overviewEn,
          overviewAm: cpRaw?.storyAm?.trim() || COMPANY_PROFILE.overviewAm,
          missionEn: cpRaw?.missionEn?.trim() || COMPANY_PROFILE.missionEn,
          missionAm: cpRaw?.missionAm?.trim() || COMPANY_PROFILE.missionAm,
          visionEn: cpRaw?.visionEn?.trim() || COMPANY_PROFILE.visionEn,
          visionAm: cpRaw?.visionAm?.trim() || COMPANY_PROFILE.visionAm,
          trackRecordEn: cpRaw?.trackRecordEn?.trim() || COMPANY_PROFILE.trackRecordEn,
          trackRecordAm: cpRaw?.trackRecordAm?.trim() || COMPANY_PROFILE.trackRecordAm,
          yearsExperience:
            typeof cpRaw?.yearsExperience === 'number' && cpRaw.yearsExperience > 0
              ? cpRaw.yearsExperience
              : undefined,
          projectsCompleted:
            typeof cpRaw?.projectsCompleted === 'number' && cpRaw.projectsCompleted > 0
              ? cpRaw.projectsCompleted
              : undefined,
          happyClients:
            typeof cpRaw?.happyClients === 'number' && cpRaw.happyClients > 0
              ? cpRaw.happyClients
              : undefined,
          values: parsedValues.length > 0 ? parsedValues : COMPANY_PROFILE.values,
          realEstateProjects:
            parsedRealEstate.length > 0 ? parsedRealEstate : COMPANY_PROFILE.realEstateProjects,
          addisAreas: parsedAddisAreas.length > 0 ? parsedAddisAreas : COMPANY_PROFILE.addisAreas,
          regionalCities:
            parsedRegionalCities.length > 0
              ? parsedRegionalCities
              : COMPANY_PROFILE.regionalCities,
        };

    if (cpRaw?.yearsExperience && cpRaw.yearsExperience > 0) {
      brand.experienceYears = `${cpRaw.yearsExperience}+`;
    }
    if (cpRaw?.generalManagerEn?.trim()) {
      brand.generalManagerEn = cpRaw.generalManagerEn.trim();
    }
    if (cpRaw?.generalManagerAm?.trim()) {
      brand.generalManagerAm = cpRaw.generalManagerAm.trim();
    }
    if (cpRaw?.generalManagerRoleEn?.trim()) {
      brand.generalManagerRoleEn = cpRaw.generalManagerRoleEn.trim();
    }
    if (cpRaw?.generalManagerRoleAm?.trim()) {
      brand.generalManagerRoleAm = cpRaw.generalManagerRoleAm.trim();
    }
    if (isSafePublicImageSrc(cpRaw?.generalManagerPhoto)) {
      brand.generalManagerPhoto = cpRaw?.generalManagerPhoto?.trim();
    }

    const VALID_FAQ_CATEGORIES: ReadonlyArray<FaqCategoryId> = [
      'timelines',
      'materials',
      'payment',
    ];
    const VALID_FAQ_ACTIONS: ReadonlyArray<FaqActionType> = ['none', 'contact', 'materials'];
    const faqs: FaqItem[] = Array.isArray(raw.faqs)
      ? raw.faqs
          .filter((f) => Boolean(f.questionEn?.trim() && f.answerEn?.trim()))
          .map((f, idx) => ({
            id: f.id ? String(f.id) : `faq-${idx + 1}`,
            category: (VALID_FAQ_CATEGORIES as readonly string[]).includes(f.category ?? '')
              ? (f.category as FaqCategoryId)
              : 'timelines',
            questionEn: f.questionEn?.trim() ?? '',
            questionAm: f.questionAm?.trim() || f.questionEn?.trim() || '',
            answerEn: f.answerEn?.trim() ?? '',
            answerAm: f.answerAm?.trim() || f.answerEn?.trim() || '',
            highlightEn: f.highlightEn?.trim() ?? '',
            highlightAm: f.highlightAm?.trim() || f.highlightEn?.trim() || '',
            actionType: (VALID_FAQ_ACTIONS as readonly string[]).includes(f.actionType ?? '')
              ? (f.actionType as FaqActionType)
              : 'none',
            sortOrder: typeof f.sortOrder === 'number' ? f.sortOrder : idx + 1,
          }))
          .sort((a, b) => a.sortOrder - b.sortOrder)
      : strictLive
        ? []
        : DEFAULT_FAQS;

    const validUnits: EstimatorWorkUnit[] = ['sqm', 'meter', 'point', 'set', 'quote'];
    const validModes: EstimatorPricingMode[] = ['etb_range', 'quality_quote'];
    const rawEstimator = raw.estimatorConfig;
    const estimatorConfig: EstimatorConfig =
      rawEstimator && Array.isArray(rawEstimator.trades) && rawEstimator.trades.length > 0
        ? {
            trades: rawEstimator.trades
              .filter((tr) => Boolean(tr?.id?.trim() && tr?.labelEn?.trim()))
              .map((tr, idx) => {
                const sortOrder = typeof tr.sortOrder === 'number' ? tr.sortOrder : idx + 1;
                const defaultTrade = DEFAULT_ESTIMATOR_CONFIG.trades.find(
                  (d) => d.id === String(tr.id).trim(),
                );
                const normalizedItems: EstimatorWorkItemConfig[] = Array.isArray(tr.items)
                  ? tr.items
                      .filter((it) => Boolean(it?.id?.trim() && it?.labelEn?.trim()))
                      .map((it, itemIdx) => {
                        const unitType: EstimatorWorkUnit = validUnits.includes(
                          it.unitType as EstimatorWorkUnit,
                        )
                          ? (it.unitType as EstimatorWorkUnit)
                          : 'sqm';
                        const pricingMode: EstimatorPricingMode = validModes.includes(
                          it.pricingMode as EstimatorPricingMode,
                        )
                          ? (it.pricingMode as EstimatorPricingMode)
                          : 'etb_range';
                        const variants: EstimatorItemVariant[] | undefined = Array.isArray(
                          it.variants,
                        )
                          ? it.variants
                              .filter((v) => Boolean(v?.id?.trim() && v?.labelEn?.trim()))
                              .map((v) => ({
                                id: String(v.id).trim(),
                                labelEn: String(v.labelEn).trim(),
                                labelAm: String(v.labelAm || v.labelEn).trim(),
                                materialMinOverride: Math.max(0, Number(v.materialMinOverride) || 0),
                                materialMaxOverride: Math.max(
                                  Math.max(0, Number(v.materialMinOverride) || 0),
                                  Number(v.materialMaxOverride) || 0,
                                ),
                                laborMinOverride: Math.max(0, Number(v.laborMinOverride) || 0),
                                laborMaxOverride: Math.max(
                                  Math.max(0, Number(v.laborMinOverride) || 0),
                                  Number(v.laborMaxOverride) || 0,
                                ),
                              }))
                          : undefined;
                        return {
                          id: String(it.id).trim(),
                          sectionCode: String(it.sectionCode || '').trim(),
                          labelEn: String(it.labelEn).trim(),
                          labelAm: String(it.labelAm || it.labelEn).trim(),
                          unitType,
                          defaultQtyPer100Sqm: Math.max(0, Number(it.defaultQtyPer100Sqm) || 0),
                          minQty: Math.max(1, Number(it.minQty) || 1),
                          pricingMode,
                          materialMinPerUnit: Math.max(0, Number(it.materialMinPerUnit) || 0),
                          materialMaxPerUnit: Math.max(
                            Math.max(0, Number(it.materialMinPerUnit) || 0),
                            Number(it.materialMaxPerUnit) || 0,
                          ),
                          laborMinPerUnit: Math.max(0, Number(it.laborMinPerUnit) || 0),
                          laborMaxPerUnit: Math.max(
                            Math.max(0, Number(it.laborMinPerUnit) || 0),
                            Number(it.laborMaxPerUnit) || 0,
                          ),
                          variants: variants && variants.length > 0 ? variants : undefined,
                          qualityNotesEn: it.qualityNotesEn ? String(it.qualityNotesEn) : undefined,
                          qualityNotesAm: it.qualityNotesAm ? String(it.qualityNotesAm) : undefined,
                          sortOrder: typeof it.sortOrder === 'number' ? it.sortOrder : itemIdx + 1,
                          active: it.active !== false,
                        };
                      })
                      .sort((a, b) => a.sortOrder - b.sortOrder)
                  : defaultTrade?.items ?? [];

                return {
                  id: String(tr.id).trim(),
                  numberCode: tr.numberCode
                    ? String(tr.numberCode).trim()
                    : defaultTrade?.numberCode || String(sortOrder).padStart(2, '0'),
                  labelEn: String(tr.labelEn).trim(),
                  labelAm: String(tr.labelAm || tr.labelEn).trim(),
                  laborMinPerDay: Math.max(0, Number(tr.laborMinPerDay ?? 600) || 600),
                  laborMaxPerDay: Math.max(
                    Math.max(0, Number(tr.laborMinPerDay ?? 600) || 600),
                    Number(tr.laborMaxPerDay ?? 1000) || 1000,
                  ),
                  baseDays: Math.max(1, Math.round(Number(tr.baseDays ?? 10) || 10)),
                  crewSize: Math.max(1, Math.round(Number(tr.crewSize ?? 3) || 3)),
                  laborMinPerSqm: Math.max(0, Number(tr.laborMinPerSqm ?? 500) || 500),
                  laborMaxPerSqm: Math.max(
                    Math.max(0, Number(tr.laborMinPerSqm ?? 500) || 500),
                    Number(tr.laborMaxPerSqm ?? 800) || 800,
                  ),
                  laborBillingMode: (tr.laborBillingMode === 'per_sqm'
                    ? 'per_sqm'
                    : 'per_day') as LaborBillingMode,
                  active: tr.active !== false,
                  sortOrder,
                  materials: Array.isArray(tr.materials)
                    ? tr.materials
                        .filter((mr) => Number(mr?.unitsPerSqm) > 0)
                        .map((mr) => ({
                          materialId: mr.materialId ? String(mr.materialId) : '',
                          categoryFallback: normalizeSupplierCategory(mr.categoryFallback),
                          unitsPerSqm: Number(mr.unitsPerSqm),
                          labelEn: mr.labelEn ? String(mr.labelEn) : undefined,
                          labelAm: mr.labelAm ? String(mr.labelAm) : undefined,
                        }))
                    : [],
                  items: normalizedItems,
                };
              })
              .sort((a, b) => a.sortOrder - b.sortOrder),
            propertyMultipliers:
              Array.isArray(rawEstimator.propertyMultipliers) &&
              rawEstimator.propertyMultipliers.length > 0
                ? rawEstimator.propertyMultipliers.map((pm) => ({
                    id: (['Apartment', 'Villa', 'Commercial'].includes(pm.id)
                      ? pm.id
                      : 'Apartment') as EstimatorPropertyType,
                    labelEn: String(pm.labelEn || pm.id),
                    labelAm: String(pm.labelAm || pm.labelEn || pm.id),
                    multiplier: Math.max(0.5, Number(pm.multiplier) || 1.0),
                  }))
                : DEFAULT_ESTIMATOR_CONFIG.propertyMultipliers,
            tierMultipliers:
              Array.isArray(rawEstimator.tierMultipliers) &&
              rawEstimator.tierMultipliers.length > 0
                ? rawEstimator.tierMultipliers.map((tm) => ({
                    id: (['standard', 'modern', 'executive'].includes(tm.id)
                      ? tm.id
                      : 'standard') as FinishTierId,
                    labelEn: String(tm.labelEn || tm.id),
                    labelAm: String(tm.labelAm || tm.labelEn || tm.id),
                    descEn: String(tm.descEn || ''),
                    descAm: String(tm.descAm || tm.descEn || ''),
                    multiplier: Math.max(0.5, Number(tm.multiplier) || 1.0),
                  }))
                : DEFAULT_ESTIMATOR_CONFIG.tierMultipliers,
            updatedAt: rawEstimator.updatedAt,
          }
        : DEFAULT_ESTIMATOR_CONFIG;

    const rawPageVis = raw.settings?.pageVisibility;
    const pageVisibility: PageVisibilitySettings = {
      properties: rawPageVis?.properties !== false,
      materials: rawPageVis?.materials !== false,
      partners: rawPageVis?.partners !== false,
    };

    return {
      brand,
      companyProfile,
      socialLinks,
      services,
      projects,
      suppliers,
      partners,
      materialCategories,
      materials,
      prices,
      properties,
      ads,
      tiktokReels,
      faqs,
      estimatorConfig,
      pageVisibility,
    };
  } catch {
    return emptyOrDefault;
  }
}

export async function fetchPublicPropertyById(
  id: string,
  strictLive = false,
): Promise<Property | null> {
  if (!/^\d+$/.test(id.trim())) {
    return null;
  }
  try {
    const params = new URLSearchParams({route: `/public/properties/${id.trim()}`});
    const response = await fetch(`${API_BASE}/index.php?${params.toString()}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (!response.ok) {
      return null;
    }
    const text = (await response.text()).trim();
    if (!text || text.startsWith('<')) {
      return null;
    }
    const raw = JSON.parse(text) as Omit<Property, 'plotSqm'> & {plotSqm?: number | null};
    if (!raw || !raw.id) return null;
    return normalizeProperty(raw, strictLive);
  } catch {
    return null;
  }
}
