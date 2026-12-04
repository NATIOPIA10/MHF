import type {AdminRole, Permission, PublicAdminUser} from '../types';

export const ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<Permission>> = {
  owner: new Set<Permission>([
    'dashboard:view',
    'inquiries:read',
    'inquiries:write',
    'inquiries:delete_permanent',
    'projects:write',
    'suppliers:write',
    'suppliers:delete',
    'materials:write',
    'prices:write',
    'partners:write',
    'properties:write',
    'ads:write',
    'social:write',
    'settings:manage',
    'users:manage',
    'activity:view',
  ]),
  editor: new Set<Permission>([
    'dashboard:view',
    'inquiries:read',
    'inquiries:write',
    'projects:write',
    'suppliers:write',
    'materials:write',
    'prices:write',
    'partners:write',
    'properties:write',
    'ads:write',
    'social:write',
  ]),
};

export function hasPermission(role: AdminRole | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role].has(permission);
}

export class PermissionError extends Error {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message);
    this.name = 'PermissionError';
  }
}

export function assertPermission(
  actor: PublicAdminUser | null | undefined,
  permission: Permission,
): asserts actor is PublicAdminUser {
  if (!actor) {
    throw new PermissionError('Authentication required.');
  }
  if (!actor.active) {
    throw new PermissionError('This user account is inactive.');
  }
  if (!hasPermission(actor.role, permission)) {
    throw new PermissionError(
      `Role "${actor.role}" is not permitted to perform "${permission}".`,
    );
  }
}
