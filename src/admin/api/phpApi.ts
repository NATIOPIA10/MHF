import type {EstimatorConfig} from '../../data/finishingData';
import type {PropertyStatus} from '../../data/propertiesData';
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
  SystemResetSummary,
  SystemRestoreSummary,
} from '../types';
import type {AdminApi, LoginCredentials, StalePriceItem} from './AdminApi';
import {buildPriceImportPreview} from './csvParser';
import {getBackendKind} from './mockApi';

const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) || '/api').replace(/\/$/, '');

// CSRF token stays in JS memory only for PHP cookie sessions (never localStorage or sessionStorage).
let inMemoryCsrfToken = '';

function buildApiUrl(route: string, query?: Record<string, string | number | boolean | undefined>): string {
  const params = new URLSearchParams();
  params.set('route', route.startsWith('/') ? route : `/${route}`);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined) {
        params.set(k, String(v));
      }
    }
  }
  return `${API_BASE}/index.php?${params.toString()}`;
}

function extractHtmlErrorSnippet(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const raw = titleMatch ? titleMatch[1] : html;
  const plain = raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return '';
  return plain.length > 140 ? `${plain.slice(0, 140)}...` : plain;
}

function parseSafeApiJson(text: string, status?: number): unknown {
  const trimmed = text.trim();
  if (!trimmed) return {};
  if (trimmed.startsWith('<?php')) {
    throw new Error(
      'PHP is not executing /api/index.php on this server (received raw PHP source). Open the site via your Laragon web server or Node server.',
    );
  }
  if (trimmed.startsWith('<')) {
    const snippet = extractHtmlErrorSnippet(trimmed);
    const statusLabel = status ? ` (HTTP ${status})` : '';
    throw new Error(
      snippet
        ? `Server returned HTML instead of API JSON${statusLabel}: ${snippet}`
        : `Server returned HTML instead of API JSON${statusLabel}.`,
    );
  }
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    throw new Error(
      status
        ? `Invalid JSON response returned by API (HTTP ${status}).`
        : 'Invalid JSON response returned by API.',
    );
  }
}

async function refreshCsrfToken(): Promise<{csrfToken: string; user: PublicAdminUser | null}> {
  try {
    const res = await fetch(buildApiUrl('/auth/me'), {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (res.ok) {
      const data = parseSafeApiJson(await res.text(), res.status) as {
        user?: PublicAdminUser | null;
        csrfToken?: string;
      };
      if (data.csrfToken) {
        inMemoryCsrfToken = data.csrfToken;
      }
      return {
        csrfToken: data.csrfToken ?? inMemoryCsrfToken,
        user: data.user ?? null,
      };
    }
  } catch {
    // Allow main request to surface connectivity error cleanly
  }
  return {csrfToken: inMemoryCsrfToken, user: null};
}

async function ensureCsrfToken(): Promise<void> {
  if (inMemoryCsrfToken) return;
  await refreshCsrfToken();
}

function notifyAuthExpired(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mhf-auth-expired'));
  }
}

async function apiRequest<T>(
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  route: string,
  options?: {
    query?: Record<string, string | number | boolean | undefined>;
    body?: unknown;
    bearerToken?: string | null;
    skipCsrf?: boolean;
    csrfRetried?: boolean;
  },
): Promise<T> {
  const kind = getBackendKind();
  const isPhpSession = kind === 'php';

  if (isPhpSession && method !== 'GET' && !options?.skipCsrf) {
    await ensureCsrfToken();
  }

  const headers: Record<string, string> = {};
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (isPhpSession && method !== 'GET' && inMemoryCsrfToken && !options?.skipCsrf) {
    headers['X-CSRF-Token'] = inMemoryCsrfToken;
  }

  const response = await fetch(buildApiUrl(route, options?.query), {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  const parsed = parseSafeApiJson(text, response.status);

  if (!response.ok) {
    const errPayload = parsed as {error?: string};
    const msg = errPayload?.error || `Request failed (${response.status})`;
    if (
      isPhpSession &&
      method !== 'GET' &&
      !options?.skipCsrf &&
      !options?.csrfRetried &&
      response.status === 403 &&
      /csrf/i.test(msg)
    ) {
      const refreshed = await refreshCsrfToken();
      if (!refreshed.user) {
        notifyAuthExpired();
        throw new Error('Your admin session expired or cookies were blocked. Please sign in again.');
      }
      if (refreshed.csrfToken) {
        return apiRequest<T>(method, route, {...options, csrfRetried: true});
      }
    }
    if (response.status === 401 && route !== '/auth/login' && route !== '/auth/me') {
      notifyAuthExpired();
    }
    throw new Error(msg);
  }

  return parsed as T;
}

async function apiUploadFormData<T>(route: string, formData: FormData, csrfRetried = false): Promise<T> {
  const kind = getBackendKind();
  const isPhpSession = kind === 'php';

  if (isPhpSession) {
    await ensureCsrfToken();
  }

  const headers: Record<string, string> = {};
  if (isPhpSession && inMemoryCsrfToken) {
    headers['X-CSRF-Token'] = inMemoryCsrfToken;
  }

  const response = await fetch(buildApiUrl(route), {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    headers,
    body: formData,
  });

  const text = await response.text();
  const parsed = parseSafeApiJson(text, response.status);

  if (!response.ok) {
    const errPayload = parsed as {error?: string};
    const msg = errPayload?.error || `Upload failed (${response.status})`;
    if (isPhpSession && !csrfRetried && response.status === 403 && /csrf/i.test(msg)) {
      const refreshed = await refreshCsrfToken();
      if (!refreshed.user) {
        notifyAuthExpired();
        throw new Error('Your admin session expired or cookies were blocked. Please sign in again.');
      }
      if (refreshed.csrfToken) {
        return apiUploadFormData<T>(route, formData, true);
      }
    }
    if (response.status === 401) {
      notifyAuthExpired();
    }
    throw new Error(msg);
  }

  return parsed as T;
}

export async function fetchPhpSessionMe(overrideToken?: string): Promise<PublicAdminUser | null> {
  const data = await apiRequest<{user: PublicAdminUser | null; csrfToken?: string}>('GET', '/auth/me', {
    bearerToken: overrideToken,
  });
  if (data.csrfToken) {
    inMemoryCsrfToken = data.csrfToken;
  }
  return data.user ?? null;
}

export interface PublicInquirySubmission {
  type?: 'quote' | 'property';
  propertyId?: string;
  customerName: string;
  phone: string;
  email?: string;
  siteLocation?: string;
  trades: string[];
  propertyType: string;
  propertyCategory?: string;
  areaSqm?: string;
  desiredStyle?: string;
  message: string;
  sourcePage?: string;
}

export async function submitPublicInquiryToPhp(
  payload: PublicInquirySubmission,
): Promise<Inquiry & {referenceCode?: string}> {
  return apiRequest<Inquiry & {referenceCode?: string}>('POST', '/inquiries', {
    body: {
      ...payload,
      type: payload.type ?? 'quote',
    },
  });
}

export function createPhpApi(): AdminApi {
  return {
    auth: {
      async login(credentials: LoginCredentials): Promise<PublicAdminUser> {
        const res = await apiRequest<{user: PublicAdminUser; csrfToken?: string}>(
          'POST',
          '/auth/login',
          {body: credentials, skipCsrf: true},
        );
        if (res.csrfToken) {
          inMemoryCsrfToken = res.csrfToken;
        }
        return res.user;
      },
      async loginDemoAccount(): Promise<PublicAdminUser> {
        throw new Error('Demo quick sign-in is disabled when connected to a live database.');
      },
      async logout(): Promise<void> {
        try {
          await apiRequest<{ok: boolean}>('POST', '/auth/logout');
        } catch {
          // Ignore server errors when signing out client session
        }
        inMemoryCsrfToken = '';
      },
    },

    dashboard: {
      async getSummary(_actor, staleDaysThreshold = 14): Promise<DashboardSummary> {
        return apiRequest<DashboardSummary>('GET', '/dashboard', {
          query: {staleDays: staleDaysThreshold},
        });
      },
    },

    inquiries: {
      async list(_actor, includeDeleted = false): Promise<Inquiry[]> {
        return apiRequest<Inquiry[]>('GET', '/inquiries', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async get(_actor, id): Promise<Inquiry | null> {
        return apiRequest<Inquiry | null>('GET', `/inquiries/${encodeURIComponent(id)}`);
      },
      async create(_actor, input): Promise<Inquiry> {
        return apiRequest<Inquiry>('POST', '/inquiries', {body: input});
      },
      async updateStatus(_actor, id, status: InquiryStatus): Promise<Inquiry> {
        return apiRequest<Inquiry>('PATCH', `/inquiries/${encodeURIComponent(id)}/status`, {
          body: {status},
        });
      },
      async markRead(_actor, id, read): Promise<Inquiry> {
        return apiRequest<Inquiry>('PATCH', `/inquiries/${encodeURIComponent(id)}/read`, {
          body: {read},
        });
      },
      async addNote(_actor, id, text): Promise<Inquiry> {
        return apiRequest<Inquiry>('POST', `/inquiries/${encodeURIComponent(id)}/notes`, {
          body: {text},
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/inquiries/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<Inquiry> {
        return apiRequest<Inquiry>('POST', `/inquiries/${encodeURIComponent(id)}/restore`);
      },
      async hardDelete(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/inquiries/${encodeURIComponent(id)}/hard`);
      },
    },

    notifications: {
      async list(): Promise<NotificationLogEntry[]> {
        return apiRequest<NotificationLogEntry[]>('GET', '/notifications');
      },
      async sendTestEmail(): Promise<NotificationLogEntry> {
        return apiRequest<NotificationLogEntry>('POST', '/notifications/test');
      },
    },

    activity: {
      async list(): Promise<ActivityLogEntry[]> {
        return apiRequest<ActivityLogEntry[]>('GET', '/activity');
      },
    },

    projects: {
      async list(_actor, includeDeleted = false): Promise<AdminProject[]> {
        return apiRequest<AdminProject[]>('GET', '/projects', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async get(_actor, id): Promise<AdminProject | null> {
        return apiRequest<AdminProject | null>('GET', `/projects/${encodeURIComponent(id)}`);
      },
      async create(_actor, input): Promise<AdminProject> {
        return apiRequest<AdminProject>('POST', '/projects', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminProject> {
        return apiRequest<AdminProject>('PATCH', `/projects/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/projects/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminProject> {
        return apiRequest<AdminProject>('POST', `/projects/${encodeURIComponent(id)}/restore`);
      },
    },

    suppliers: {
      async list(_actor, includeDeleted = false): Promise<AdminSupplier[]> {
        return apiRequest<AdminSupplier[]>('GET', '/suppliers', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async get(_actor, id): Promise<AdminSupplier | null> {
        return apiRequest<AdminSupplier | null>('GET', `/suppliers/${encodeURIComponent(id)}`);
      },
      async countLinkedPrices(_actor, supplierId): Promise<number> {
        const res = await apiRequest<{count: number}>(
          'GET',
          `/suppliers/${encodeURIComponent(supplierId)}/price-count`,
        );
        return res.count;
      },
      async create(_actor, input): Promise<AdminSupplier> {
        return apiRequest<AdminSupplier>('POST', '/suppliers', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminSupplier> {
        return apiRequest<AdminSupplier>('PATCH', `/suppliers/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/suppliers/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminSupplier> {
        return apiRequest<AdminSupplier>('POST', `/suppliers/${encodeURIComponent(id)}/restore`);
      },
    },

    partners: {
      async list(_actor, includeDeleted = false): Promise<AdminPartner[]> {
        return apiRequest<AdminPartner[]>('GET', '/partners', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async get(_actor, id): Promise<AdminPartner | null> {
        return apiRequest<AdminPartner | null>('GET', `/partners/${encodeURIComponent(id)}`);
      },
      async create(_actor, input): Promise<AdminPartner> {
        return apiRequest<AdminPartner>('POST', '/partners', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminPartner> {
        return apiRequest<AdminPartner>('PATCH', `/partners/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/partners/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminPartner> {
        return apiRequest<AdminPartner>('POST', `/partners/${encodeURIComponent(id)}/restore`);
      },
    },

    materialCategories: {
      async list(): Promise<AdminMaterialCategory[]> {
        return apiRequest<AdminMaterialCategory[]>('GET', '/material-categories');
      },
      async create(_actor, input): Promise<AdminMaterialCategory> {
        return apiRequest<AdminMaterialCategory>('POST', '/material-categories', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminMaterialCategory> {
        return apiRequest<AdminMaterialCategory>(
          'PATCH',
          `/material-categories/${encodeURIComponent(id)}`,
          {body: patch},
        );
      },
      async reorder(_actor, orderedIds): Promise<AdminMaterialCategory[]> {
        return apiRequest<AdminMaterialCategory[]>('POST', '/material-categories/reorder', {
          body: {orderedIds},
        });
      },
    },

    materials: {
      async list(_actor, includeDeleted = false): Promise<AdminMaterial[]> {
        return apiRequest<AdminMaterial[]>('GET', '/materials', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async get(_actor, id): Promise<AdminMaterial | null> {
        return apiRequest<AdminMaterial | null>('GET', `/materials/${encodeURIComponent(id)}`);
      },
      async create(_actor, input): Promise<AdminMaterial> {
        return apiRequest<AdminMaterial>('POST', '/materials', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminMaterial> {
        return apiRequest<AdminMaterial>('PATCH', `/materials/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/materials/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminMaterial> {
        return apiRequest<AdminMaterial>('POST', `/materials/${encodeURIComponent(id)}/restore`);
      },
    },

    prices: {
      async listBySupplier(_actor, supplierId): Promise<AdminSupplierPrice[]> {
        return apiRequest<AdminSupplierPrice[]>('GET', '/prices', {
          query: {supplierId},
        });
      },
      async listAll(): Promise<AdminSupplierPrice[]> {
        return apiRequest<AdminSupplierPrice[]>('GET', '/prices');
      },
      async upsertPrice(_actor, input): Promise<AdminSupplierPrice> {
        return apiRequest<AdminSupplierPrice>('PUT', '/prices', {body: input});
      },
      async removePrice(_actor, id): Promise<void> {
        await apiRequest<void>('DELETE', `/prices/${encodeURIComponent(id)}`);
      },
      async previewCsvImport(_actor, supplierId, csvText): Promise<CsvImportPreviewRow[]> {
        const [materials, existingPrices] = await Promise.all([
          apiRequest<AdminMaterial[]>('GET', '/materials'),
          apiRequest<AdminSupplierPrice[]>('GET', '/prices', {query: {supplierId}}),
        ]);
        return buildPriceImportPreview(csvText, supplierId, materials, existingPrices);
      },
      async applyCsvImport(_actor, supplierId, rows): Promise<CsvImportApplySummary> {
        return apiRequest<CsvImportApplySummary>('POST', '/prices/import-apply', {
          body: {supplierId, rows},
        });
      },
      async getHistory(_actor, filter): Promise<PriceHistoryEntry[]> {
        return apiRequest<PriceHistoryEntry[]>('GET', '/prices/history', {
          query: {
            materialId: filter?.materialId,
            supplierId: filter?.supplierId,
          },
        });
      },
      async listStale(_actor, olderThanDays): Promise<StalePriceItem[]> {
        return apiRequest<StalePriceItem[]>('GET', '/prices/stale', {
          query: {days: olderThanDays},
        });
      },
    },

    properties: {
      async list(_actor, includeDeleted = false): Promise<AdminProperty[]> {
        return apiRequest<AdminProperty[]>('GET', '/properties', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async get(_actor, id): Promise<AdminProperty | null> {
        return apiRequest<AdminProperty | null>('GET', `/properties/${encodeURIComponent(id)}`);
      },
      async create(_actor, input): Promise<AdminProperty> {
        return apiRequest<AdminProperty>('POST', '/properties', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminProperty> {
        return apiRequest<AdminProperty>('PATCH', `/properties/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async quickSetStatus(_actor, id, status: PropertyStatus): Promise<AdminProperty> {
        return apiRequest<AdminProperty>('PATCH', `/properties/${encodeURIComponent(id)}/status`, {
          body: {status},
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/properties/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminProperty> {
        return apiRequest<AdminProperty>('POST', `/properties/${encodeURIComponent(id)}/restore`);
      },
    },

    ads: {
      async list(_actor, includeDeleted = false): Promise<AdminAd[]> {
        return apiRequest<AdminAd[]>('GET', '/ads', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async create(_actor, input): Promise<AdminAd> {
        return apiRequest<AdminAd>('POST', '/ads', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminAd> {
        return apiRequest<AdminAd>('PATCH', `/ads/${encodeURIComponent(id)}`, {body: patch});
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/ads/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminAd> {
        return apiRequest<AdminAd>('POST', `/ads/${encodeURIComponent(id)}/restore`);
      },
    },

    socialPosts: {
      async list(_actor, includeDeleted = false): Promise<AdminSocialPost[]> {
        return apiRequest<AdminSocialPost[]>('GET', '/social-posts', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async create(_actor, input): Promise<AdminSocialPost> {
        return apiRequest<AdminSocialPost>('POST', '/social-posts', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminSocialPost> {
        return apiRequest<AdminSocialPost>('PATCH', `/social-posts/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/social-posts/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminSocialPost> {
        return apiRequest<AdminSocialPost>(
          'POST',
          `/social-posts/${encodeURIComponent(id)}/restore`,
        );
      },
      async uploadVideo(_actor, file): Promise<{url: string; mimeType: string; sizeBytes: number}> {
        const fd = new FormData();
        fd.append('video', file);
        return apiUploadFormData<{id: string; url: string; mimeType: string; sizeBytes: number}>(
          '/media/upload-video',
          fd,
        );
      },
    },

    faqs: {
      async list(_actor, includeDeleted = false): Promise<AdminFaq[]> {
        return apiRequest<AdminFaq[]>('GET', '/faqs', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async create(_actor, input): Promise<AdminFaq> {
        return apiRequest<AdminFaq>('POST', '/faqs', {body: input});
      },
      async update(_actor, id, patch): Promise<AdminFaq> {
        return apiRequest<AdminFaq>('PATCH', `/faqs/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/faqs/${encodeURIComponent(id)}`);
      },
      async restore(_actor, id): Promise<AdminFaq> {
        return apiRequest<AdminFaq>('POST', `/faqs/${encodeURIComponent(id)}/restore`);
      },
    },

    settings: {
      async get(): Promise<SiteSettings> {
        return apiRequest<SiteSettings>('GET', '/settings');
      },
      async update(_actor, patch): Promise<SiteSettings> {
        return apiRequest<SiteSettings>('PUT', '/settings', {body: patch});
      },
    },

    estimator: {
      async getConfig(): Promise<EstimatorConfig> {
        return apiRequest<EstimatorConfig>('GET', '/estimator-config');
      },
      async updateConfig(_actor, config): Promise<EstimatorConfig> {
        return apiRequest<EstimatorConfig>('PUT', '/estimator-config', {body: config});
      },
    },

    users: {
      async list(_actor, includeDeleted = false): Promise<PublicAdminUser[]> {
        return apiRequest<PublicAdminUser[]>('GET', '/users', {
          query: {includeDeleted: includeDeleted ? 1 : 0},
        });
      },
      async listDemoPreviews(): Promise<
        Array<{id: string; name: string; email: string; role: 'owner' | 'editor'}>
      > {
        return [];
      },
      async create(_actor, input): Promise<PublicAdminUser> {
        return apiRequest<PublicAdminUser>('POST', '/users', {body: input});
      },
      async update(_actor, id, patch): Promise<PublicAdminUser> {
        return apiRequest<PublicAdminUser>('PATCH', `/users/${encodeURIComponent(id)}`, {
          body: patch,
        });
      },
      async remove(_actor, id): Promise<void> {
        await apiRequest<{ok: boolean}>('DELETE', `/users/${encodeURIComponent(id)}`);
      },
    },

    system: {
      async exportBackup(): Promise<SystemBackupEnvelope> {
        return apiRequest<SystemBackupEnvelope>('GET', '/system/backup');
      },
      async restoreBackup(_actor, backup): Promise<SystemRestoreSummary> {
        return apiRequest<SystemRestoreSummary>('POST', '/system/restore', {body: backup});
      },
      async resetAllData(_actor, mode, confirmText): Promise<SystemResetSummary> {
        return apiRequest<SystemResetSummary>('POST', '/system/reset', {
          body: {mode, confirm: confirmText},
        });
      },
      async getMediaAudit(): Promise<MediaAuditSummary> {
        return apiRequest<MediaAuditSummary>('GET', '/system/media-audit');
      },
      async uploadMediaFiles(_actor, files: MediaUploadFilePayload[]): Promise<MediaFilesUploadSummary> {
        return apiRequest<MediaFilesUploadSummary>('POST', '/system/upload-media-files', {
          body: {files},
        });
      },
    },

    async resetDemoData(): Promise<void> {
      throw new Error('Use System Reset in Site Settings when connected to a live database.');
    },
  };
}
