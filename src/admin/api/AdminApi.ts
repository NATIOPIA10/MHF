import type {
  ActivityLogEntry,
  AdminAd,
  AdminFaq,
  AdminMaterial,
  AdminMaterialCategory,
  AdminPartner,
  AdminProject,
  AdminProperty,
  AdminSocialPost,
  AdminSupplier,
  AdminSupplierPrice,
  AdminUser,
  CsvImportApplySummary,
  CsvImportPreviewRow,
  DashboardSummary,
  Inquiry,
  InquiryStatus,
  MediaAuditSummary,
  MediaFilesUploadSummary,
  MediaUploadFilePayload,
  NotificationLogEntry,
  PriceHistoryEntry,
  PublicAdminUser,
  SiteSettings,
  SystemBackupEnvelope,
  SystemResetMode,
  SystemResetSummary,
  SystemRestoreSummary,
} from '../types';
import type {EstimatorConfig} from '../../data/finishingData';
import type {PropertyStatus} from '../../data/propertiesData';

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface StalePriceItem {
  price: AdminSupplierPrice;
  material: AdminMaterial;
  supplier: AdminSupplier;
  ageDays: number;
}

export interface AdminApi {
  auth: {
    login(credentials: LoginCredentials): Promise<PublicAdminUser>;
    loginDemoAccount(actorId: string): Promise<PublicAdminUser>;
    logout(actor: PublicAdminUser): Promise<void>;
  };

  dashboard: {
    getSummary(actor: PublicAdminUser, staleDaysThreshold?: number): Promise<DashboardSummary>;
  };

  inquiries: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<Inquiry[]>;
    get(actor: PublicAdminUser, id: string): Promise<Inquiry | null>;
    create(
      actor: PublicAdminUser | null,
      input: Omit<Inquiry, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'notes'>,
    ): Promise<Inquiry>;
    updateStatus(actor: PublicAdminUser, id: string, status: InquiryStatus): Promise<Inquiry>;
    markRead(actor: PublicAdminUser, id: string, read: boolean): Promise<Inquiry>;
    addNote(actor: PublicAdminUser, id: string, text: string): Promise<Inquiry>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<Inquiry>;
    hardDelete(actor: PublicAdminUser, id: string): Promise<void>;
  };

  notifications: {
    list(actor: PublicAdminUser): Promise<NotificationLogEntry[]>;
    sendTestEmail(actor: PublicAdminUser): Promise<NotificationLogEntry>;
  };

  activity: {
    list(actor: PublicAdminUser): Promise<ActivityLogEntry[]>;
  };

  projects: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminProject[]>;
    get(actor: PublicAdminUser, id: string): Promise<AdminProject | null>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminProject, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminProject>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminProject, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>,
    ): Promise<AdminProject>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminProject>;
  };

  suppliers: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminSupplier[]>;
    get(actor: PublicAdminUser, id: string): Promise<AdminSupplier | null>;
    countLinkedPrices(actor: PublicAdminUser, supplierId: string): Promise<number>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminSupplier, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminSupplier>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminSupplier, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'website' | 'logo'>> & {
        website?: string | null;
        logo?: string | null;
      },
    ): Promise<AdminSupplier>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminSupplier>;
  };

  partners: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminPartner[]>;
    get(actor: PublicAdminUser, id: string): Promise<AdminPartner | null>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminPartner, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminPartner>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminPartner, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'website' | 'logo'>> & {
        website?: string | null;
        logo?: string | null;
      },
    ): Promise<AdminPartner>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminPartner>;
  };

  materialCategories: {
    list(actor: PublicAdminUser): Promise<AdminMaterialCategory[]>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminMaterialCategory, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminMaterialCategory>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminMaterialCategory, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>,
    ): Promise<AdminMaterialCategory>;
    reorder(actor: PublicAdminUser, orderedIds: string[]): Promise<AdminMaterialCategory[]>;
  };

  materials: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminMaterial[]>;
    get(actor: PublicAdminUser, id: string): Promise<AdminMaterial | null>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminMaterial, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminMaterial>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminMaterial, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>,
    ): Promise<AdminMaterial>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminMaterial>;
  };

  prices: {
    listBySupplier(actor: PublicAdminUser, supplierId: string): Promise<AdminSupplierPrice[]>;
    listAll(actor: PublicAdminUser): Promise<AdminSupplierPrice[]>;
    upsertPrice(
      actor: PublicAdminUser,
      input: {materialId: string; supplierId: string; priceETB: number; inStock: boolean; minOrder: number},
    ): Promise<AdminSupplierPrice>;
    removePrice(actor: PublicAdminUser, id: string): Promise<void>;
    previewCsvImport(
      actor: PublicAdminUser,
      supplierId: string,
      csvText: string,
    ): Promise<CsvImportPreviewRow[]>;
    applyCsvImport(
      actor: PublicAdminUser,
      supplierId: string,
      rows: CsvImportPreviewRow[],
    ): Promise<CsvImportApplySummary>;
    getHistory(
      actor: PublicAdminUser,
      filter?: {materialId?: string; supplierId?: string},
    ): Promise<PriceHistoryEntry[]>;
    listStale(actor: PublicAdminUser, olderThanDays: number): Promise<StalePriceItem[]>;
  };

  properties: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminProperty[]>;
    get(actor: PublicAdminUser, id: string): Promise<AdminProperty | null>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminProperty, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminProperty>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminProperty, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>,
    ): Promise<AdminProperty>;
    quickSetStatus(actor: PublicAdminUser, id: string, status: PropertyStatus): Promise<AdminProperty>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminProperty>;
  };

  ads: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminAd[]>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminAd, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminAd>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminAd, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'image'>> & {
        image?: string | null;
      },
    ): Promise<AdminAd>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminAd>;
  };

  socialPosts: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminSocialPost[]>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminSocialPost, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminSocialPost>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminSocialPost, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>,
    ): Promise<AdminSocialPost>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminSocialPost>;
    uploadVideo(
      actor: PublicAdminUser,
      file: File,
    ): Promise<{url: string; mimeType: string; sizeBytes: number}>;
  };

  faqs: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<AdminFaq[]>;
    create(
      actor: PublicAdminUser,
      input: Omit<AdminFaq, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>,
    ): Promise<AdminFaq>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: Partial<Omit<AdminFaq, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>>,
    ): Promise<AdminFaq>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
    restore(actor: PublicAdminUser, id: string): Promise<AdminFaq>;
  };

  settings: {
    get(actor: PublicAdminUser): Promise<SiteSettings>;
    update(actor: PublicAdminUser, patch: Partial<SiteSettings>): Promise<SiteSettings>;
  };

  estimator: {
    getConfig(actor: PublicAdminUser): Promise<EstimatorConfig>;
    updateConfig(actor: PublicAdminUser, config: EstimatorConfig): Promise<EstimatorConfig>;
  };

  users: {
    list(actor: PublicAdminUser, includeDeleted?: boolean): Promise<PublicAdminUser[]>;
    listDemoPreviews(): Promise<Array<{id: string; name: string; email: string; role: 'owner' | 'editor'}>>;
    create(
      actor: PublicAdminUser,
      input: {name: string; email: string; role: AdminUser['role']; active: boolean; password: string},
    ): Promise<PublicAdminUser>;
    update(
      actor: PublicAdminUser,
      id: string,
      patch: {name?: string; email?: string; role?: AdminUser['role']; active?: boolean; newPassword?: string},
    ): Promise<PublicAdminUser>;
    remove(actor: PublicAdminUser, id: string): Promise<void>;
  };

  system: {
    exportBackup(actor: PublicAdminUser): Promise<SystemBackupEnvelope>;
    restoreBackup(
      actor: PublicAdminUser,
      backup: SystemBackupEnvelope,
    ): Promise<SystemRestoreSummary>;
    resetAllData(
      actor: PublicAdminUser,
      mode: SystemResetMode,
      confirmText: string,
    ): Promise<SystemResetSummary>;
    getMediaAudit(actor: PublicAdminUser): Promise<MediaAuditSummary>;
    uploadMediaFiles(
      actor: PublicAdminUser,
      files: MediaUploadFilePayload[],
    ): Promise<MediaFilesUploadSummary>;
  };

  resetDemoData(actor: PublicAdminUser): Promise<void>;
}
