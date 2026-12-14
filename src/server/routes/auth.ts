import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import type {Request, Response} from 'express';
import type {RowDataPacket} from 'mysql2/promise';
import {execSql, queryOne} from '../db';
import {apiError, formatPublicUser, getClientIp} from '../helpers';
import {
  clearSessionCookie,
  logActivity,
  type SessionPayload,
  verifyCsrfToken,
  writeSession,
} from '../session';

export async function handleAuthRoute(
  req: Request,
  res: Response,
  method: string,
  segments: string[],
  session: SessionPayload,
) {
  if (segments[0] !== 'auth') return undefined;
  const action = segments[1] ?? '';

  if (method === 'GET' && action === 'me') {
    if (!session.userId) {
      writeSession(req, res, session);
      return {status: 200, body: {user: null, csrfToken: session.csrfToken}};
    }
    const row = await queryOne<RowDataPacket>(
      'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [session.userId],
    );
    if (!row || Number(row.is_active) !== 1) {
      const next: SessionPayload = {lastActiveAt: Date.now(), csrfToken: session.csrfToken};
      writeSession(req, res, next);
      return {status: 200, body: {user: null, csrfToken: session.csrfToken}};
    }
    session.lastActiveAt = Date.now();
    writeSession(req, res, session);
    return {status: 200, body: {user: formatPublicUser(row), csrfToken: session.csrfToken}};
  }

  if (method === 'POST' && action === 'login') {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const ip = getClientIp(req);

    if (!email || !password) {
      apiError(400, 'Email and password are required.');
    }

    const ipCountRow = await queryOne<RowDataPacket>(
      'SELECT COUNT(*) AS cnt FROM login_attempts WHERE ip_address = ? AND success = 0 AND attempted_at >= (NOW() - INTERVAL 15 MINUTE)',
      [ip],
    );
    if (Number(ipCountRow?.cnt ?? 0) >= 15) {
      apiError(429, 'Too many failed login attempts. Please wait 15 minutes.');
    }

    const userRow = await queryOne<RowDataPacket>(
      'SELECT id, name, email, password_hash, role, is_active, failed_logins, locked_until, last_login_at, created_at, updated_at FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1',
      [email],
    );

    if (userRow?.locked_until) {
      const lockDate = new Date(String(userRow.locked_until).replace(' ', 'T') + 'Z');
      if (!Number.isNaN(lockDate.getTime()) && lockDate.getTime() > Date.now()) {
        const remaining = Math.ceil((lockDate.getTime() - Date.now()) / 1000);
        apiError(429, `Account temporarily locked. Try again in ${remaining}s.`);
      }
    }

    let verified = false;
    if (userRow?.password_hash) {
      const normalizedHash = String(userRow.password_hash).replace(/^\$2y\$/, '$2b$');
      verified = await bcrypt.compare(password, normalizedHash);
    }

    await execSql(
      'INSERT INTO login_attempts (email, ip_address, success) VALUES (?, ?, ?)',
      [email.slice(0, 191), ip, verified ? 1 : 0],
    );

    if (!verified) {
      if (userRow) {
        const nextFailed = Number(userRow.failed_logins ?? 0) + 1;
        const lockSql = nextFailed >= 5 ? 'DATE_ADD(NOW(), INTERVAL 15 MINUTE)' : 'NULL';
        await execSql(`UPDATE users SET failed_logins = ?, locked_until = ${lockSql} WHERE id = ?`, [
          nextFailed,
          Number(userRow.id),
        ]);
      }
      apiError(401, 'Invalid email or password.');
    }

    if (Number(userRow!.is_active) !== 1) {
      apiError(403, 'This account is currently disabled.');
    }

    await execSql('UPDATE users SET failed_logins = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?', [
      Number(userRow!.id),
    ]);

    const newCsrf = crypto.randomBytes(32).toString('hex');
    const nextSession: SessionPayload = {
      userId: Number(userRow!.id),
      lastActiveAt: Date.now(),
      csrfToken: newCsrf,
    };
    writeSession(req, res, nextSession);
    await logActivity(req, Number(userRow!.id), 'login', 'auth', String(userRow!.id), 'Signed in to admin portal');

    const freshUser = await queryOne<RowDataPacket>(
      'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [Number(userRow!.id)],
    );
    return {
      status: 200,
      body: {user: formatPublicUser(freshUser ?? userRow!), csrfToken: newCsrf},
    };
  }

  if (method === 'POST' && action === 'logout') {
    verifyCsrfToken(req, session);
    if (session.userId) {
      await logActivity(req, session.userId, 'logout', 'auth', String(session.userId), 'Signed out of admin portal');
    }
    clearSessionCookie(req, res);
    return {status: 200, body: {ok: true}};
  }

  apiError(404, 'Auth endpoint not found.');
}
