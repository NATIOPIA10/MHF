import type { NextFunction, Request, Response } from 'express';
import { eq, isNull, or } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { activityLog, users } from '../db/schema.ts';
import { DEFAULT_OWNER_EMAIL, ensureDatabaseSeeded } from '../db/seed.ts';

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface AdminActor {
  id: number;
  idStr: string;
  uid: string | null;
  name: string;
  email: string;
  role: 'owner' | 'editor';
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      adminActor?: AdminActor;
    }
  }
}

function toActor(row: typeof users.$inferSelect): AdminActor {
  return {
    id: row.id,
    idStr: String(row.id),
    uid: row.uid ?? null,
    name: row.name,
    email: row.email,
    role: row.role === 'owner' ? 'owner' : 'editor',
    active: row.isActive,
    lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function authenticateBearerHeader(
  authHeader: string | undefined,
): Promise<AdminActor | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch (err) {
    console.error('Firebase token verification error:', err);
    throw new HttpError(401, 'Invalid or expired authentication session. Please sign in again.');
  }

  const email = (decoded.email ?? '').trim().toLowerCase();
  const uid = decoded.uid;
  const displayName = (decoded.name ?? '').trim() || email.split('@')[0] || 'Admin User';

  await ensureDatabaseSeeded();

  const existing = await db
    .select()
    .from(users)
    .where(email ? or(eq(users.uid, uid), eq(users.email, email)) : eq(users.uid, uid))
    .limit(1);

  if (existing.length > 0) {
    const userRow = existing[0];
    if (userRow.deletedAt !== null || !userRow.isActive) {
      throw new HttpError(403, 'This admin account is inactive. Contact the portal owner.');
    }

    const wasLinkedFirstTime = !userRow.uid;
    const now = new Date();
    const updated = await db
      .update(users)
      .set({
        uid,
        lastLoginAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, userRow.id))
      .returning();

    if (wasLinkedFirstTime) {
      await db.insert(activityLog).values({
        userId: userRow.id,
        action: 'login',
        module: 'auth',
        recordId: String(userRow.id),
        summary: `Linked Google account (${email}) on first sign-in`,
      });
    }

    return toActor(updated[0] ?? userRow);
  }

  // Only allow bootstrap provisioning for the designated initial owner or if zero active users exist
  const activeCountRows = await db
    .select({ id: users.id })
    .from(users)
    .where(isNull(users.deletedAt))
    .limit(1);

  if (email === DEFAULT_OWNER_EMAIL || activeCountRows.length === 0) {
    const now = new Date();
    const inserted = await db
      .insert(users)
      .values({
        uid,
        name: displayName,
        email,
        passwordHash: 'firebase-google-auth',
        role: 'owner',
        isActive: true,
        lastLoginAt: now,
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          uid,
          lastLoginAt: now,
          updatedAt: now,
        },
      })
      .returning();

    await db.insert(activityLog).values({
      userId: inserted[0].id,
      action: 'login',
      module: 'auth',
      recordId: String(inserted[0].id),
      summary: `Authenticated owner account (${email}) via Google Sign-In`,
    });

    return toActor(inserted[0]);
  }

  throw new HttpError(
    403,
    `Access denied for ${email || 'this account'}. Ask an Owner to invite your email under Admin -> Users.`,
  );
}

export async function requireAdminActor(req: Request): Promise<AdminActor> {
  const actor = await authenticateBearerHeader(req.headers.authorization);
  if (!actor) {
    throw new HttpError(401, 'Authentication required. Please sign in with Google.');
  }
  req.adminActor = actor;
  return actor;
}

export function requireOwnerRole(actor: AdminActor): void {
  if (actor.role !== 'owner') {
    throw new HttpError(403, 'Owner permission is required for this action.');
  }
}

export function asyncAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  requireAdminActor(req)
    .then(() => next())
    .catch((err) => {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      console.error('Auth middleware error:', err);
      res.status(500).json({ error: 'Authentication verification failed.' });
    });
}
