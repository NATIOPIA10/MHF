import type {AdminApi} from './AdminApi';
import {createMockAdminOpsApi} from './mockAdminOpsApi';
import {createMockCatalogApi} from './mockCatalogApi';
import {createPhpApi} from './phpApi';

export const isPhpApiEnabled = import.meta.env.VITE_USE_PHP_API === 'true';

// When VITE_USE_PHP_API=true (Laragon/Plesk), adminApi calls the real PHP + MySQL backend.
// Otherwise it falls back to the browser-local demo prototype.
export const adminApi: AdminApi = isPhpApiEnabled
  ? createPhpApi()
  : {
      ...createMockAdminOpsApi(),
      ...createMockCatalogApi(),
    };

