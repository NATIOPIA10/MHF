import {ADS, type Ad, type AdPlacement} from './adsData';
import {
  BRAND_INFO,
  COMPANY_PROFILE,
  PROJECTS,
  SOCIAL_LINKS,
  SUPPLIERS,
  TIKTOK_REELS,
  type CompanyProfileContent,
  type ProjectItem,
  type ServiceCategory,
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

export interface PublicBrandInfo {
  name: string;
  shortName: string;
  licenseName: string;
  amharicTagline: string;
  establishedEc: string;
  generalManagerEn: string;
  generalManagerAm: string;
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

export interface PublicSiteData {
  brand: PublicBrandInfo;
  companyProfile: CompanyProfileContent;
  socialLinks: SocialLink[];
  projects: ProjectItem[];
  suppliers: Supplier[];
  materialCategories: MaterialCategory[];
  materials: Material[];
  prices: SupplierPrice[];
  properties: Property[];
  ads: Ad[];
  tiktokReels: TikTokReel[];
}

export const DEFAULT_BRAND_INFO: PublicBrandInfo = {
  ...BRAND_INFO,
  heroHeadlineEn: 'Modern Home Finishing',
  heroHeadlineAm: 'ሞደርን ሆም ፊኒሺንግ',
  heroSubtitleEn: 'Building, Interior & Exterior Finishing Works',
  heroSubtitleAm: 'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች',
};

export const DEFAULT_PUBLIC_SITE_DATA: PublicSiteData = {
  brand: DEFAULT_BRAND_INFO,
  companyProfile: COMPANY_PROFILE,
  socialLinks: SOCIAL_LINKS,
  projects: PROJECTS,
  suppliers: SUPPLIERS,
  materialCategories: MATERIAL_CATEGORIES,
  materials: MATERIALS,
  prices: SUPPLIER_PRICES,
  properties: PROPERTIES,
  ads: ADS,
  tiktokReels: TIKTOK_REELS,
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
  logo?: string | null;
  socialLinks?: RawSocialSetting[];
}

interface RawCompanyProfilePayload {
  storyEn?: string;
  storyAm?: string;
  missionEn?: string;
  missionAm?: string;
  visionEn?: string;
  visionAm?: string;
  yearsExperience?: number;
  generalManagerEn?: string;
  generalManagerAm?: string;
}

interface RawSocialPost {
  id: string;
  platform: string;
  url: string;
  videoId?: string | null;
  caption?: {en?: string; am?: string};
  featured?: boolean;
  sortOrder?: number;
}

interface RawBootstrapResponse {
  settings?: RawSettingsPayload;
  companyProfile?: RawCompanyProfilePayload;
  projects?: ProjectItem[];
  suppliers?: Array<Omit<Supplier, 'website'> & {website?: string | null}>;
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

function normalizeProjectCategory(raw: string | undefined): Exclude<ServiceCategory, 'all'> {
  const clean = (raw ?? '').trim().toLowerCase();
  if ((VALID_PROJECT_CATEGORIES as readonly string[]).includes(clean)) {
    return clean as Exclude<ServiceCategory, 'all'>;
  }
  if (clean === 'plumbing') return 'ceramic';
  return 'gypsum';
}

function buildSocialLabels(platform: SocialPlatformId, url: string): {en: string; am: string} {
  const cleanHost = url.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  switch (platform) {
    case 'tiktok': {
      const handleMatch = url.match(/tiktok\.com\/(@[^/?#]+)/i);
      const handle = handleMatch?.[1] ?? BRAND_INFO.handle;
      return {
        en: `Visit our TikTok page (${handle})`,
        am: `የTikTok ገጻችንን ይጎብኙ (${handle})`,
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

function normalizeBrandAndSocial(settings?: RawSettingsPayload): {
  brand: PublicBrandInfo;
  socialLinks: SocialLink[];
} {
  if (!settings) {
    return {brand: DEFAULT_BRAND_INFO, socialLinks: SOCIAL_LINKS};
  }

  const brand: PublicBrandInfo = {...DEFAULT_BRAND_INFO};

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
  const rawLogo = settings.logo?.trim() ?? '';
  if (isSafePublicImageSrc(rawLogo)) {
    brand.logo = rawLogo;
  }

  const dbSocials = settings.socialLinks ?? [];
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
      label: buildSocialLabels(fallbackItem.id, url),
    };
  });

  return {brand, socialLinks};
}

function normalizeProperty(
  raw: Omit<Property, 'plotSqm'> & {plotSqm?: number | null},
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
  const images = validImages.length > 0 ? validImages : [fallbackImg];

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
    listedAt: raw.listedAt || new Date().toISOString(),
  };
}

function extractTikTokVideoId(post: RawSocialPost): string | null {
  if (post.videoId && /^\d+$/.test(post.videoId.trim())) {
    return post.videoId.trim();
  }
  const match = post.url.match(/\/video\/(\d+)/);
  return match?.[1] ?? null;
}

function normalizeTikTokReels(
  socialPosts: RawSocialPost[] | undefined,
  brand: PublicBrandInfo,
): TikTokReel[] {
  if (!socialPosts || socialPosts.length === 0) {
    return TIKTOK_REELS;
  }

  const tiktokPosts = socialPosts.filter(
    (p) => p.platform === 'tiktok' && isSafePublicUrl(p.url ?? '', true),
  );

  if (tiktokPosts.length === 0) {
    return TIKTOK_REELS;
  }

  return tiktokPosts.map((post, idx) => {
    const vid = extractTikTokVideoId(post);
    const captionEn = post.caption?.en?.trim() || `${brand.handle} Walkthrough`;
    const captionAm = post.caption?.am?.trim() || captionEn;
    return {
      id: vid ?? `reel-${post.id}`,
      index: String(idx + 1).padStart(2, '0'),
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
      posterImage: REEL_POSTER_FALLBACKS[idx % REEL_POSTER_FALLBACKS.length],
      isChannelCard: !vid,
    };
  });
}

export async function fetchPublicSiteBootstrap(): Promise<PublicSiteData> {
  try {
    const params = new URLSearchParams({route: '/public/bootstrap'});
    const response = await fetch(`${API_BASE}/index.php?${params.toString()}`, {
      method: 'GET',
    });
    if (!response.ok) {
      return DEFAULT_PUBLIC_SITE_DATA;
    }

    const text = (await response.text()).trim();
    if (!text || text.startsWith('<')) {
      return DEFAULT_PUBLIC_SITE_DATA;
    }

    const raw = JSON.parse(text) as RawBootstrapResponse;
    const {brand, socialLinks} = normalizeBrandAndSocial(raw.settings);

    const projects: ProjectItem[] = Array.isArray(raw.projects)
      ? raw.projects.map((p) => {
          const category = normalizeProjectCategory(p.category);
          return {
            ...p,
            id: String(p.id),
            category,
            image: isSafePublicImageSrc(p.image)
              ? p.image
              : '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
            trades: Array.isArray(p.trades) && p.trades.length > 0 ? p.trades : [p.categoryLabel],
          };
        })
      : PROJECTS;

    const suppliers: Supplier[] = Array.isArray(raw.suppliers)
      ? raw.suppliers.map((s) => ({
          ...s,
          id: String(s.id),
          category: normalizeSupplierCategory(s.category),
          website: s.website && isSafePublicUrl(s.website, true) ? s.website : undefined,
          materials: {
            en: Array.isArray(s.materials?.en) ? s.materials.en : [],
            am: Array.isArray(s.materials?.am) ? s.materials.am : [],
          },
        }))
      : SUPPLIERS;

    const materialCategories: MaterialCategory[] =
      Array.isArray(raw.materialCategories) && raw.materialCategories.length > 0
        ? raw.materialCategories.map((c) => ({
            id: normalizeSupplierCategory(c.id),
            name: {
              en: c.name?.en ?? c.id,
              am: c.name?.am ?? c.name?.en ?? c.id,
            },
            icon: normalizeMaterialIcon(c.icon),
          }))
        : MATERIAL_CATEGORIES;

    const materials: Material[] = Array.isArray(raw.materials)
      ? raw.materials.map((m) => ({
          ...m,
          id: String(m.id),
          categoryId: normalizeSupplierCategory(m.categoryId),
        }))
      : MATERIALS;

    const prices: SupplierPrice[] = Array.isArray(raw.prices)
      ? raw.prices.map((p) => ({
          ...p,
          materialId: String(p.materialId),
          supplierId: String(p.supplierId),
        }))
      : SUPPLIER_PRICES;

    const properties: Property[] = Array.isArray(raw.properties)
      ? raw.properties.map(normalizeProperty)
      : PROPERTIES;

    const ads: Ad[] = Array.isArray(raw.ads)
      ? raw.ads.map((ad) => ({
          ...ad,
          id: String(ad.id),
          placement: (VALID_AD_PLACEMENTS as readonly string[]).includes(ad.placement)
            ? ad.placement
            : 'home_banner',
          linkUrl: isSafePublicUrl(ad.linkUrl ?? '', false) ? ad.linkUrl : '#contact',
          image: isSafePublicImageSrc(ad.image)
            ? ad.image
            : '/src/assets/images/hero_modern_living_1796114248612.jpg',
        }))
      : ADS;

    const tiktokReels = normalizeTikTokReels(raw.socialPosts, brand);

    const cpRaw = raw.companyProfile;
    const companyProfile: CompanyProfileContent = {
      ...COMPANY_PROFILE,
      overviewEn: cpRaw?.storyEn?.trim() || COMPANY_PROFILE.overviewEn,
      overviewAm: cpRaw?.storyAm?.trim() || COMPANY_PROFILE.overviewAm,
      missionEn: cpRaw?.missionEn?.trim() || COMPANY_PROFILE.missionEn,
      missionAm: cpRaw?.missionAm?.trim() || COMPANY_PROFILE.missionAm,
      visionEn: cpRaw?.visionEn?.trim() || COMPANY_PROFILE.visionEn,
      visionAm: cpRaw?.visionAm?.trim() || COMPANY_PROFILE.visionAm,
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

    return {
      brand,
      companyProfile,
      socialLinks,
      projects,
      suppliers,
      materialCategories,
      materials,
      prices,
      properties,
      ads,
      tiktokReels,
    };
  } catch {
    return DEFAULT_PUBLIC_SITE_DATA;
  }
}

export async function fetchPublicPropertyById(id: string): Promise<Property | null> {
  if (!/^\d+$/.test(id.trim())) {
    return null;
  }
  try {
    const params = new URLSearchParams({route: `/public/properties/${id.trim()}`});
    const response = await fetch(`${API_BASE}/index.php?${params.toString()}`, {
      method: 'GET',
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
    return normalizeProperty(raw);
  } catch {
    return null;
  }
}
