import type {ActivityAction, AdminDatabase, AdminUser, PublicAdminUser} from '../types';
import {createSeedDatabase} from './seedData';

export const ADMIN_DB_STORAGE_KEY = 'mhf_admin_demo_db_v1';

let memoryDb: AdminDatabase | null = null;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export function loadDb(): AdminDatabase {
  if (memoryDb) return memoryDb;
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(ADMIN_DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AdminDatabase;
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.inquiries)) {
          if (!Array.isArray(parsed.faqs)) {
            parsed.faqs = createSeedDatabase().faqs;
          }
          if (
            !parsed.estimatorConfig ||
            !Array.isArray(parsed.estimatorConfig.trades) ||
            parsed.estimatorConfig.trades.some(
              (tr) =>
                typeof tr.laborMinPerDay !== 'number' ||
                typeof tr.baseDays !== 'number' ||
                typeof tr.laborMinPerSqm !== 'number' ||
                !tr.laborBillingMode,
            ) ||
            !parsed.estimatorConfig.trades.some(
              (tr) => Array.isArray(tr.items) && tr.items.length > 0,
            )
          ) {
            parsed.estimatorConfig = createSeedDatabase().estimatorConfig;
          }
          memoryDb = parsed;
          return memoryDb;
        }
      }
    } catch {
      // Fallback to fresh seed below
    }
  }
  memoryDb = createSeedDatabase();
  persistDb(memoryDb);
  return memoryDb;
}

export function persistDb(db: AdminDatabase): void {
  memoryDb = db;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(ADMIN_DB_STORAGE_KEY, JSON.stringify(db));
    } catch {
      // Ignore quota errors in restricted preview modes
    }
  }
}

export function resetDb(): AdminDatabase {
  const fresh = createSeedDatabase();
  persistDb(fresh);
  return clone(fresh);
}

export function simulateDelay(minMs = 200, maxMs = 380): Promise<void> {
  const delay = Math.floor(minMs + Math.random() * (maxMs - minMs));
  return new Promise((resolve) => {
    window.setTimeout(resolve, delay);
  });
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function toPublicUser(u: AdminUser): PublicAdminUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    active: u.active,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

export function pushActivity(
  db: AdminDatabase,
  actor: PublicAdminUser,
  action: ActivityAction,
  module: string,
  targetId: string,
  summary: string,
): void {
  db.activityLog.unshift({
    id: makeId('act'),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    module,
    targetId,
    summary,
    createdAt: nowIso(),
  });
}

export function pushSimulatedNotification(
  db: AdminDatabase,
  subject: string,
  inquiryId?: string,
  status: 'Sent' | 'Failed' = 'Sent',
) {
  const entry = {
    id: makeId('ntf'),
    to: db.settings.notifications.alertRecipientEmail || 'alerts@mhf-demo.local',
    fromName: db.settings.notifications.fromMailboxName || 'Modern Home Finishing',
    subject,
    sentAt: nowIso(),
    status,
    inquiryId,
    simulated: true as const,
  };
  db.notifications.unshift(entry);
  return entry;
}

export function cloneResult<T>(value: T): T {
  return clone(value);
}
