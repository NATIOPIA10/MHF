import {lazy, Suspense} from 'react';
import {Route, Routes} from 'react-router-dom';
import {AdminAuthProvider} from './context/AdminAuthContext';
import {ToastProvider} from './context/ToastContext';
import {AdminLayout} from './layout/AdminLayout';
import {ProtectedAdminRoute} from './layout/ProtectedAdminRoute';

const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AdminInquiriesPage = lazy(() => import('./pages/AdminInquiriesPage'));
const AdminProjectsPage = lazy(() => import('./pages/AdminProjectsPage'));
const AdminMaterialsPage = lazy(() => import('./pages/AdminMaterialsPage'));
const AdminSuppliersPage = lazy(() => import('./pages/AdminSuppliersPage'));
const AdminPricesPage = lazy(() => import('./pages/AdminPricesPage'));
const AdminEstimatorPage = lazy(() => import('./pages/AdminEstimatorPage'));
const AdminStalePricesPage = lazy(() => import('./pages/AdminStalePricesPage'));
const AdminPartnersPage = lazy(() => import('./pages/AdminPartnersPage'));
const AdminPropertiesPage = lazy(() => import('./pages/AdminPropertiesPage'));
const AdminAdsPage = lazy(() => import('./pages/AdminAdsPage'));
const AdminSocialPage = lazy(() => import('./pages/AdminSocialPage'));
const AdminFaqsPage = lazy(() => import('./pages/AdminFaqsPage'));
const AdminSettingsPage = lazy(() => import('./pages/AdminSettingsPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const AdminActivityPage = lazy(() => import('./pages/AdminActivityPage'));
const AdminNotFoundPage = lazy(() => import('./pages/AdminNotFoundPage'));

function AdminLoadingFallback() {
  return (
    <div className="admin-portal flex min-h-[50vh] items-center justify-center bg-[#FAF9F6] text-sm font-medium text-stone-500 dark:bg-[#0B0B0A] dark:text-stone-400">
      Loading admin module...
    </div>
  );
}

export default function AdminRoutes() {
  return (
    <ToastProvider>
      <AdminAuthProvider>
        <Suspense fallback={<AdminLoadingFallback />}>
          <Routes>
            <Route path="login" element={<AdminLoginPage />} />
            <Route
              element={
                <ProtectedAdminRoute>
                  <AdminLayout />
                </ProtectedAdminRoute>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="inquiries" element={<AdminInquiriesPage />} />
              <Route path="projects" element={<AdminProjectsPage />} />
              <Route path="materials" element={<AdminMaterialsPage />} />
              <Route path="suppliers" element={<AdminSuppliersPage />} />
              <Route path="prices" element={<AdminPricesPage />} />
              <Route path="estimator" element={<AdminEstimatorPage />} />
              <Route path="stale-prices" element={<AdminStalePricesPage />} />
              <Route path="partners" element={<AdminPartnersPage />} />
              <Route path="properties" element={<AdminPropertiesPage />} />
              <Route path="ads" element={<AdminAdsPage />} />
              <Route path="social" element={<AdminSocialPage />} />
              <Route path="faqs" element={<AdminFaqsPage />} />
              <Route
                path="settings"
                element={
                  <ProtectedAdminRoute requiredPermission="settings:manage">
                    <AdminSettingsPage />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="users"
                element={
                  <ProtectedAdminRoute requiredPermission="users:manage">
                    <AdminUsersPage />
                  </ProtectedAdminRoute>
                }
              />
              <Route
                path="activity"
                element={
                  <ProtectedAdminRoute requiredPermission="activity:view">
                    <AdminActivityPage />
                  </ProtectedAdminRoute>
                }
              />
              <Route path="*" element={<AdminNotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </AdminAuthProvider>
    </ToastProvider>
  );
}
