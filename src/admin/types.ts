import type {
  EstimatorConfig,
  FaqActionType,
  FaqCategoryId,
  ServiceCategory,
  SocialPlatformId,
  SupplierCategory,
} from '../data/finishingData';
import type {
  FinishLevel,
  PropertyStatus,
  PropertyType,
} from '../data/propertiesData';

export interface BilingualText {
  en: string;
  am: string;
}

export interface BaseRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export type PublishStatus = 'draft' | 'published';

export type AdminRole = 'owner' | 'editor';

export type Permission =
  | 'dashboard:view'
  | 'inquiries:read'
  | 'inquiries:write'
  | 'inquiries:delete_permanent'
  | 'projects:write'
  | 'suppliers:write'
  | 'suppliers:delete'
  | 'materials:write'
  | 'prices:write'
  | 'partners:write'
  | 'properties:write'
  | 'ads:write'
  | 'social:write'
  | 'settings:manage'
  | 'users:manage'
  | 'activity:view';

export interface AdminUser extends BaseRecord {
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  /** Pre-computed SHA-256 hex digest in prototype; PHP server will use password_hash(). */
  passwordHash: string;
  lastLoginAt: string | null;
}

export interface PublicAdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSession {
  user: PublicAdminUser;
  issuedAt: number;
  lastActiveAt: number;
}

export type InquiryType = 'quote' | 'material_price' | 'property' | 'general';

export type InquiryStatus = 'new' | 'contacted' | 'quoted' | 'won' | 'closed';

export interface InquiryNote {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface Inquiry extends BaseRecord {
  type: InquiryType;
  status: InquiryStatus;
  read: boolean;
  customerName: string;
  phone: string;
  email: string;
  siteLocation?: string;
  trades: string[];
  propertyType: string;
  propertyCategory?: string;
  areaSqm?: string;
  desiredStyle?: string;
  message: string;
  materialId?: string;
  materialName?: string;
  supplierId?: string;
  supplierName?: string;
  quotedPriceETB?: number;
  propertyId?: string;
  propertyTitle?: string;
  notes: InquiryNote[];
}

export interface NotificationLogEntry {
  id: string;
  to: string;
  fromName: string;
  subject: string;
  sentAt: string;
  status: 'Sent' | 'Failed';
  inquiryId?: string;
  simulated: true;
}

export type ActivityAction =
  | 'login'
  | 'logout'
  | 'create'
  | 'update'
  | 'delete'
  | 'restore'
  | 'import'
  | 'setting_change';

export interface ActivityLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: AdminRole;
  action: ActivityAction;
  module: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface AdminProject extends BaseRecord {
  title: BilingualText;
  description: BilingualText;
  trade: string;
  location: string;
  areaSqm: number;
  year: string;
  status: PublishStatus;
  workStatus?: 'completed' | 'ongoing';
  progressPct?: number | null;
  currentPhase?: BilingualText;
  featured: boolean;
  showOnBanner?: boolean;
  images: string[];
  coverIndex: number;
  galleryOrder: number;
}

export interface AdminSupplier extends BaseRecord {
  name: BilingualText;
  description: BilingualText;
  category: SupplierCategory;
  linkType: 'supplier' | 'subcontractor' | 'partner';
  phone: string;
  email: string;
  website?: string;
  address: BilingualText;
  since: number;
  featured: boolean;
  logo?: string;
  status: PublishStatus;
}

export interface AdminPartner extends BaseRecord {
  name: BilingualText;
  description: BilingualText;
  specialty: string;
  linkType: 'partner' | 'subcontractor' | 'consultant';
  phone: string;
  email: string;
  website?: string;
  address: BilingualText;
  since: number;
  featured: boolean;
  logo?: string;
  status: PublishStatus;
}

export interface AdminMaterialCategory extends BaseRecord {
  slug: string;
  name: BilingualText;
  icon: string;
  sortOrder: number;
}

export interface AdminMaterial extends BaseRecord {
  categoryId: string;
  name: BilingualText;
  brand: string;
  spec: BilingualText;
  unit: BilingualText;
  description: BilingualText;
  image?: string;
  imageInitials: string;
  status: PublishStatus;
}

export interface AdminSupplierPrice extends BaseRecord {
  materialId: string;
  supplierId: string;
  priceETB: number;
  inStock: boolean;
  minOrder: number;
}

export interface PriceHistoryEntry {
  id: string;
  materialId: string;
  supplierId: string;
  oldPriceETB: number | null;
  newPriceETB: number;
  changedById: string;
  changedByName: string;
  changedAt: string;
  source: 'manual' | 'csv_import';
}

export interface AdminProperty extends BaseRecord {
  title: BilingualText;
  type: PropertyType;
  status: PropertyStatus;
  priceETB: number;
  priceNegotiable: boolean;
  area: string;
  city: string;
  address: BilingualText;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  plotSqm?: number;
  floors: number;
  parking: number;
  yearBuilt: number;
  finishLevel: FinishLevel;
  finishedByMHF: boolean;
  features: {en: string[]; am: string[]};
  description: BilingualText;
  images: string[];
  featured: boolean;
}

export type AdPlacement = 'home_banner' | 'materials_page' | 'between_sections';

export type AdComputedState = 'Scheduled' | 'Live' | 'Expired' | 'Paused';

export interface AdminAd extends BaseRecord {
  title: BilingualText;
  body: BilingualText;
  image?: string;
  linkUrl: string;
  placement: AdPlacement;
  startDate: string;
  endDate: string;
  active: boolean;
}

export type SocialPostPlatform = 'tiktok' | 'youtube' | 'facebook' | 'direct';

export interface AdminSocialPost extends BaseRecord {
  platform: SocialPostPlatform;
  url: string;
  videoId?: string;
  thumbnailUrl?: string;
  caption: BilingualText;
  featured: boolean;
  sortOrder: number;
  status: PublishStatus;
}

export interface AdminFaq extends BaseRecord {
  category: FaqCategoryId;
  question: BilingualText;
  answer: BilingualText;
  highlight: BilingualText;
  actionType: FaqActionType;
  sortOrder: number;
  status: PublishStatus;
}

export interface TeamMember {
  id: string;
  name: BilingualText;
  role: BilingualText;
  photo?: string;
}

export interface CompanyStat {
  id: string;
  value: string;
  label: BilingualText;
}

export interface SiteSocialSetting {
  id: SocialPlatformId;
  enabled: boolean;
  url: string;
}

export interface CompanyValueSetting {
  id: 'quality' | 'punctuality';
  title: BilingualText;
  description: BilingualText;
}

export interface SiteSettings {
  phone: string;
  email: string;
  address: BilingualText;
  workingHours: BilingualText;
  heroHeadline: BilingualText;
  heroSubtitle: BilingualText;
  licenseName?: string;
  establishedEc?: string;
  logo?: string;
  pageVisibility?: {
    properties: boolean;
    materials: boolean;
    partners: boolean;
  };
  socialLinks: SiteSocialSetting[];
  companyProfile: {
    story: BilingualText;
    mission: BilingualText;
    vision: BilingualText;
    yearsExperience: number;
    stats: CompanyStat[];
    team: TeamMember[];
    values?: CompanyValueSetting[];
    trackRecord?: BilingualText;
    realEstateProjects?: string;
    addisAreas?: string;
    regionalCities?: string;
  };
  notifications: {
    alertRecipientEmail: string;
    fromMailboxName: string;
  };
  updatedAt: string;
}

export interface CsvImportPreviewRow {
  rowNumber: number;
  rawIdentifier: string;
  materialId?: string;
  materialName?: string;
  oldPriceETB?: number | null;
  newPriceETB?: number;
  changePercent?: number | null;
  inStock?: boolean;
  minOrder?: number;
  matchStatus: 'matched' | 'unmatched' | 'invalid';
  reason?: string;
}

export interface CsvImportApplySummary {
  updatedCount: number;
  createdCount: number;
  skippedCount: number;
}

export interface WeeklyInquiryPoint {
  label: string;
  count: number;
}

export interface DashboardSummary {
  newInquiriesCount: number;
  unreadInquiriesCount: number;
  unansweredOver24hCount: number;
  totalInquiriesCount: number;
  inquiriesByStatus: {
    new: number;
    contacted: number;
    quoted: number;
    won: number;
    closed: number;
  };
  inquiriesByType: {
    quote: number;
    property: number;
    material_price: number;
    general: number;
  };
  activeListingsCount: number;
  availablePropertiesCount: number;
  reservedPropertiesCount: number;
  soldPropertiesCount: number;
  activePropertyPortfolioETB: number;
  publishedProjectsCount: number;
  draftProjectsCount: number;
  publishedMaterialsCount: number;
  activePricesCount: number;
  stalePricesCount: number;
  publishedSuppliersCount: number;
  publishedPartnersCount: number;
  publishedSocialPostsCount: number;
  activeAdsCount: number;
  companyStats: {
    yearsExperience: number;
    projectsCompleted: number;
    happyClients: number;
  };
  weeklyInquiries: WeeklyInquiryPoint[];
  dailyInquiries: WeeklyInquiryPoint[];
  latestInquiries: Inquiry[];
  recentActivity: ActivityLogEntry[];
  generatedAt: string;
}

export interface AdminDatabase {
  users: AdminUser[];
  inquiries: Inquiry[];
  notifications: NotificationLogEntry[];
  activityLog: ActivityLogEntry[];
  projects: AdminProject[];
  suppliers: AdminSupplier[];
  partners: AdminPartner[];
  materialCategories: AdminMaterialCategory[];
  materials: AdminMaterial[];
  prices: AdminSupplierPrice[];
  priceHistory: PriceHistoryEntry[];
  properties: AdminProperty[];
  ads: AdminAd[];
  socialPosts: AdminSocialPost[];
  faqs: AdminFaq[];
  settings: SiteSettings;
  estimatorConfig: EstimatorConfig;
}

export type SystemResetMode = 'clean_slate' | 'company_baseline';

export interface SystemBackupEnvelope {
  format: 'mhf-backup-v1';
  source: 'postgresql' | 'mysql' | 'preview';
  exportedAt: string;
  exportedBy: {
    id: string;
    name: string;
    email: string;
    role: AdminRole;
  };
  counts: Record<string, number>;
  tables: Record<string, unknown[]>;
  mediaBlobs?: Array<{
    stored_name: string;
    mime_type: string;
    data_base64: string;
  }>;
  previewSnapshot?: Omit<AdminDatabase, 'users'>;
}

export interface SystemRestoreSummary {
  ok: true;
  restoredCounts: Record<string, number>;
  restoredAt: string;
}

export interface SystemResetSummary {
  ok: true;
  mode: SystemResetMode;
  resetAt: string;
}

export interface MediaAuditMissingFile {
  storedName: string;
  filename: string;
  originalName: string;
}

export interface MediaAuditSummary {
  totalUploads: number;
  presentCount: number;
  missingCount: number;
  missingFiles: MediaAuditMissingFile[];
}

export interface MediaUploadFilePayload {
  filename: string;
  mimeType?: string;
  dataBase64: string;
}

export interface MediaFilesUploadSummary {
  ok: true;
  uploadedCount: number;
  matchedMissingCount: number;
  savedFilenames: string[];
}

