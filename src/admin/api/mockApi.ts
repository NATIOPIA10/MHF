import type {AdminApi} from './AdminApi';
import {createMockAdminOpsApi} from './mockAdminOpsApi';
import {createMockCatalogApi} from './mockCatalogApi';
import {createPhpApi} from './phpApi';

export type BackendKind = 'none' | 'php';

const EXPLICIT_PHP_FLAG = import.meta.env.VITE_USE_PHP_API as string | undefined;
const API_BASE = ((import.meta.env.VITE_API_BASE as string | undefined) || '/api').replace(/\/$/, '');

let runtimeBackendKind: BackendKind | null = EXPLICIT_PHP_FLAG === 'false' ? 'none' : null;
let probePromise: Promise<BackendKind> | null = null;

/**
 * Returns the detected live backend kind ('php' for PHP/Node + MySQL,
 * or 'none' for browser demo mode).
 */
export function getBackendKind(): BackendKind {
  if (EXPLICIT_PHP_FLAG === 'false') return 'none';
  return runtimeBackendKind ?? 'none';
}

/**
 * Returns whether any live database backend (PHP+MySQL or Cloud SQL) is active right now.
 */
export function isPhpBackendActive(): boolean {
  return getBackendKind() !== 'none';
}

/**
 * Backward-compatible initial flag; prefer `isPhpBackendActive()` or `detectPhpBackend()`.
 */
export const isPhpApiEnabled = EXPLICIT_PHP_FLAG === 'true';

/**
 * Probes `/api/index.php?route=/health` once per page session to detect
 * PHP + MySQL (Laragon/Plesk) vs Node + Cloud SQL PostgreSQL vs static preview.
 */
export async function detectBackendKind(): Promise<BackendKind> {
  if (EXPLICIT_PHP_FLAG === 'false') {
    runtimeBackendKind = 'none';
    return 'none';
  }
  if (runtimeBackendKind !== null) {
    return runtimeBackendKind;
  }
  if (probePromise) {
    return probePromise;
  }

  probePromise = (async (): Promise<BackendKind> => {
    try {
      const response = await fetch(`${API_BASE}/index.php?route=/health`, {
        method: 'GET',
        credentials: 'include',
        headers: {Accept: 'application/json'},
        cache: 'no-store',
      });
      const text = await response.text();
      const trimmed = text.trim();
      if (!trimmed || trimmed.startsWith('<')) {
        runtimeBackendKind = 'none';
        return 'none';
      }
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (typeof parsed !== 'object' || parsed === null) {
        runtimeBackendKind = 'none';
        return 'none';
      }
      if ('ok' in parsed || 'database' in parsed || 'error' in parsed) {
        runtimeBackendKind = 'php';
        return 'php';
      }
      runtimeBackendKind = 'none';
      return 'none';
    } catch {
      runtimeBackendKind = 'none';
      return 'none';
    }
  })();

  return probePromise;
}

/**
 * Probes the live API once per page session and returns true when PHP+MySQL or Cloud SQL is active.
 */
export async function detectPhpBackend(): Promise<boolean> {
  const kind = await detectBackendKind();
  return kind !== 'none';
}

let phpApiInstance: AdminApi | null = null;
let mockApiInstance: AdminApi | null = null;

function getPhpApi(): AdminApi {
  if (!phpApiInstance) {
    phpApiInstance = createPhpApi();
  }
  return phpApiInstance;
}

function getMockApi(): AdminApi {
  if (!mockApiInstance) {
    mockApiInstance = {
      ...createMockAdminOpsApi(),
      ...createMockCatalogApi(),
    };
  }
  return mockApiInstance;
}

async function resolveActiveApi(): Promise<AdminApi> {
  const usePhp = await detectPhpBackend();
  return usePhp ? getPhpApi() : getMockApi();
}

export const adminApi: AdminApi = {
  auth: {
    login: async (...args) => (await resolveActiveApi()).auth.login(...args),
    loginDemoAccount: async (...args) => (await resolveActiveApi()).auth.loginDemoAccount(...args),
    logout: async (...args) => (await resolveActiveApi()).auth.logout(...args),
  },
  dashboard: {
    getSummary: async (...args) => (await resolveActiveApi()).dashboard.getSummary(...args),
  },
  inquiries: {
    list: async (...args) => (await resolveActiveApi()).inquiries.list(...args),
    get: async (...args) => (await resolveActiveApi()).inquiries.get(...args),
    create: async (...args) => (await resolveActiveApi()).inquiries.create(...args),
    updateStatus: async (...args) => (await resolveActiveApi()).inquiries.updateStatus(...args),
    markRead: async (...args) => (await resolveActiveApi()).inquiries.markRead(...args),
    addNote: async (...args) => (await resolveActiveApi()).inquiries.addNote(...args),
    remove: async (...args) => (await resolveActiveApi()).inquiries.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).inquiries.restore(...args),
    hardDelete: async (...args) => (await resolveActiveApi()).inquiries.hardDelete(...args),
  },
  notifications: {
    list: async (...args) => (await resolveActiveApi()).notifications.list(...args),
    sendTestEmail: async (...args) => (await resolveActiveApi()).notifications.sendTestEmail(...args),
  },
  activity: {
    list: async (...args) => (await resolveActiveApi()).activity.list(...args),
  },
  projects: {
    list: async (...args) => (await resolveActiveApi()).projects.list(...args),
    get: async (...args) => (await resolveActiveApi()).projects.get(...args),
    create: async (...args) => (await resolveActiveApi()).projects.create(...args),
    update: async (...args) => (await resolveActiveApi()).projects.update(...args),
    remove: async (...args) => (await resolveActiveApi()).projects.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).projects.restore(...args),
  },
  suppliers: {
    list: async (...args) => (await resolveActiveApi()).suppliers.list(...args),
    get: async (...args) => (await resolveActiveApi()).suppliers.get(...args),
    countLinkedPrices: async (...args) =>
      (await resolveActiveApi()).suppliers.countLinkedPrices(...args),
    create: async (...args) => (await resolveActiveApi()).suppliers.create(...args),
    update: async (...args) => (await resolveActiveApi()).suppliers.update(...args),
    remove: async (...args) => (await resolveActiveApi()).suppliers.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).suppliers.restore(...args),
  },
  partners: {
    list: async (...args) => (await resolveActiveApi()).partners.list(...args),
    get: async (...args) => (await resolveActiveApi()).partners.get(...args),
    create: async (...args) => (await resolveActiveApi()).partners.create(...args),
    update: async (...args) => (await resolveActiveApi()).partners.update(...args),
    remove: async (...args) => (await resolveActiveApi()).partners.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).partners.restore(...args),
  },
  materialCategories: {
    list: async (...args) => (await resolveActiveApi()).materialCategories.list(...args),
    create: async (...args) => (await resolveActiveApi()).materialCategories.create(...args),
    update: async (...args) => (await resolveActiveApi()).materialCategories.update(...args),
    reorder: async (...args) => (await resolveActiveApi()).materialCategories.reorder(...args),
  },
  materials: {
    list: async (...args) => (await resolveActiveApi()).materials.list(...args),
    get: async (...args) => (await resolveActiveApi()).materials.get(...args),
    create: async (...args) => (await resolveActiveApi()).materials.create(...args),
    update: async (...args) => (await resolveActiveApi()).materials.update(...args),
    remove: async (...args) => (await resolveActiveApi()).materials.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).materials.restore(...args),
  },
  prices: {
    listBySupplier: async (...args) => (await resolveActiveApi()).prices.listBySupplier(...args),
    listAll: async (...args) => (await resolveActiveApi()).prices.listAll(...args),
    upsertPrice: async (...args) => (await resolveActiveApi()).prices.upsertPrice(...args),
    removePrice: async (...args) => (await resolveActiveApi()).prices.removePrice(...args),
    previewCsvImport: async (...args) => (await resolveActiveApi()).prices.previewCsvImport(...args),
    applyCsvImport: async (...args) => (await resolveActiveApi()).prices.applyCsvImport(...args),
    getHistory: async (...args) => (await resolveActiveApi()).prices.getHistory(...args),
    listStale: async (...args) => (await resolveActiveApi()).prices.listStale(...args),
  },
  properties: {
    list: async (...args) => (await resolveActiveApi()).properties.list(...args),
    get: async (...args) => (await resolveActiveApi()).properties.get(...args),
    create: async (...args) => (await resolveActiveApi()).properties.create(...args),
    update: async (...args) => (await resolveActiveApi()).properties.update(...args),
    quickSetStatus: async (...args) => (await resolveActiveApi()).properties.quickSetStatus(...args),
    remove: async (...args) => (await resolveActiveApi()).properties.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).properties.restore(...args),
  },
  ads: {
    list: async (...args) => (await resolveActiveApi()).ads.list(...args),
    create: async (...args) => (await resolveActiveApi()).ads.create(...args),
    update: async (...args) => (await resolveActiveApi()).ads.update(...args),
    remove: async (...args) => (await resolveActiveApi()).ads.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).ads.restore(...args),
  },
  socialPosts: {
    list: async (...args) => (await resolveActiveApi()).socialPosts.list(...args),
    create: async (...args) => (await resolveActiveApi()).socialPosts.create(...args),
    update: async (...args) => (await resolveActiveApi()).socialPosts.update(...args),
    remove: async (...args) => (await resolveActiveApi()).socialPosts.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).socialPosts.restore(...args),
    uploadVideo: async (...args) => (await resolveActiveApi()).socialPosts.uploadVideo(...args),
  },
  faqs: {
    list: async (...args) => (await resolveActiveApi()).faqs.list(...args),
    create: async (...args) => (await resolveActiveApi()).faqs.create(...args),
    update: async (...args) => (await resolveActiveApi()).faqs.update(...args),
    remove: async (...args) => (await resolveActiveApi()).faqs.remove(...args),
    restore: async (...args) => (await resolveActiveApi()).faqs.restore(...args),
  },
  settings: {
    get: async (...args) => (await resolveActiveApi()).settings.get(...args),
    update: async (...args) => (await resolveActiveApi()).settings.update(...args),
  },
  estimator: {
    getConfig: async (...args) => (await resolveActiveApi()).estimator.getConfig(...args),
    updateConfig: async (...args) => (await resolveActiveApi()).estimator.updateConfig(...args),
  },
  users: {
    list: async (...args) => (await resolveActiveApi()).users.list(...args),
    listDemoPreviews: async () => (await resolveActiveApi()).users.listDemoPreviews(),
    create: async (...args) => (await resolveActiveApi()).users.create(...args),
    update: async (...args) => (await resolveActiveApi()).users.update(...args),
    remove: async (...args) => (await resolveActiveApi()).users.remove(...args),
  },
  system: {
    exportBackup: async (...args) => (await resolveActiveApi()).system.exportBackup(...args),
    restoreBackup: async (...args) => (await resolveActiveApi()).system.restoreBackup(...args),
    resetAllData: async (...args) => (await resolveActiveApi()).system.resetAllData(...args),
    getMediaAudit: async (...args) => (await resolveActiveApi()).system.getMediaAudit(...args),
    uploadMediaFiles: async (...args) => (await resolveActiveApi()).system.uploadMediaFiles(...args),
  },
  resetDemoData: async (...args) => (await resolveActiveApi()).resetDemoData(...args),
};
