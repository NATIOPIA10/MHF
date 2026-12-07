import type {ReactNode} from 'react';
import {Navigate, useLocation} from 'react-router-dom';
import {useAdminAuth} from '../context/AdminAuthContext';
import type {Permission} from '../types';

interface ProtectedAdminRouteProps {
  children: ReactNode;
  requiredPermission?: Permission;
}

export function ProtectedAdminRoute({
  children,
  requiredPermission,
}: ProtectedAdminRouteProps) {
  const {isAuthenticated, can} = useAdminAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{from: location.pathname}} />;
  }

  if (requiredPermission && !can(requiredPermission)) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-amber-300 bg-amber-50 p-6 text-center dark:border-amber-800/60 dark:bg-amber-950/30">
        <h2 className="font-display text-xl font-semibold tracking-tight text-stone-900 dark:text-white">
          Access Restricted
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
          Your role does not have permission to open this section. Only the company owner can access this module.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
