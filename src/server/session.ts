import crypto from 'node:crypto';
import type {Request, Response} from 'express';
import type {PoolConnection, RowDataPacket} from 'mysql2/promise';
import {execSql, queryOne} from './db';
import {apiError, formatPublicUser, getClientIp} from './helpers';

export const SESSION_COOKIE_NAME = 'MHF_ADMIN_SESS';
const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export interface SessionPayload {
  userId?: number;
  lastActiveAt: number;
  csrfToken: string;
}

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const configured = process.env.MHF_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  const dbPass = process.env.MHF_DB_PASS || process.env.MYSQL_URL || process.env.DATABASE_URL || '';
  if (dbPass) {
    return crypto.createHash('sha256').update(`mhf-session:${dbPass}`).digest('hex');
  }
  return EPHEMERAL_SECRET;
}

function signPayload(dataB64: string): string {
  return crypto.createHmac('sha256', getSessionSecret()).update(dataB64).digest('base64url');
}

function isHttps(req: Request): boolean {
  if (req.secure) return true;
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') return true;
  return false;
}

export function readSession(req: Request): SessionPayload {
  const raw = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof raw === 'string' && raw.includes('.')) {
    const [dataB64, sig] = raw.split('.', 2);
    const expected = signPayload(dataB64);
    if (sig && sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      try {
        const parsed = JSON.parse(Buffer.from(dataB64, 'base64url').toString('utf8')) as SessionPayload;
        if (parsed && typeof parsed.csrfToken === 'string') {
          const now = Date.now();
          if (parsed.userId && now - (parsed.lastActiveAt || 0) > IDLE_TIMEOUT_MS) {
            return {lastActiveAt: now, csrfToken: crypto.randomBytes(32).toString('hex')};
          }
          return parsed;
        }
      } catch {
        // Invalid cookie payload
      }
    }
  }
  return {
    lastActiveAt: Date.now(),
    csrfToken: crypto.randomBytes(32).toString('hex'),
  };
}

export function writeSession(req: Request, res: Response, payload: SessionPayload): void {
  const dataB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(dataB64);
  const secure = isHttps(req);
  res.cookie(SESSION_COOKIE_NAME, `${dataB64}.${sig}`, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
  });
}

export function clearSessionCookie(req: Request, res: Response): void {
  const secure = isHttps(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: secure ? 'none' : 'lax',
    secure,
    path: '/',
  });
}

export function verifyCsrfToken(req: Request, session: SessionPayload): void {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) return;
  const headerToken = String(req.headers['x-csrf-token'] ?? '');
  if (!session.csrfToken || !headerToken) {
    apiError(403, 'Invalid or missing CSRF token.');
  }
  const a = Buffer.from(session.csrfToken);
  const b = Buffer.from(headerToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    apiError(403, 'Invalid or missing CSRF token.');
  }
}

export async function requireAuth(session: SessionPayload) {
  if (!session.userId) {
    apiError(401, 'Authentication required.');
  }
  const row = await queryOne<RowDataPacket>(
    'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
    [session.userId],
  );
  if (!row || Number(row.is_active) !== 1) {
    apiError(401, 'Your session is no longer active.');
  }
  return formatPublicUser(row);
}

export function requireRole(user: {role: string}, role: 'owner' | 'editor'): void {
  if (user.role !== role) {
    apiError(403, 'You do not have permission for this action.');
  }
}

export async function logActivity(
  req: Request,
  userId: number | null,
  action: 'login' | 'logout' | 'create' | 'update' | 'delete' | 'restore' | 'import' | 'setting',
  moduleName: string,
  recordId: string | null,
  summary: string,
  conn?: PoolConnection,
): Promise<void> {
  await execSql(
    'INSERT INTO activity_log (user_id, action, module, record_id, summary, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
    [userId, action, moduleName.slice(0, 60), recordId ? recordId.slice(0, 64) : null, summary.slice(0, 500), getClientIp(req)],
    conn,
  );
}
