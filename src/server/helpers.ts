import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {Request} from 'express';
import type {PoolConnection, RowDataPacket} from 'mysql2/promise';
import {execSql, getPool, queryOne} from './db';

export class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function apiError(status: number, message: string): never {
  throw new ApiHttpError(status, message);
}

export function parseNumericId(raw: string | undefined | null): number {
  const str = String(raw ?? '').trim();
  if (!/^\d+$/.test(str) || Number(str) <= 0) {
    apiError(400, 'Invalid record ID.');
  }
  return Number(str);
}

export function toIsoDate(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const str = String(value).trim();
  if (!str) return null;
  // MySQL DATETIME strings without timezone are UTC or server local; treat YYYY-MM-DD HH:MM:SS as UTC ISO
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str)
    ? str.replace(' ', 'T') + 'Z'
    : str;
  const d = new Date(normalized);
  return Number.isNaN(d.getTime()) ? str : d.toISOString();
}

export function toMysqlDateTime(
  input: string | null | undefined,
  defaultVal: string | null = null,
  endOfDay = false,
): string | null {
  if (!input || !input.trim()) return defaultVal;
  let trimmed = input.trim();
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    trimmed += 'T23:59:59Z';
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    trimmed += 'T00:00:00Z';
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return defaultVal;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

export function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw = typeof fwd === 'string' ? fwd.split(',')[0].trim() : req.ip || req.socket.remoteAddress || '0.0.0.0';
  return raw.slice(0, 45);
}

export function isSafeLinkUrl(url: string, allowHttp = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/[\s<>"'`]/.test(trimmed)) return false;
  if (trimmed.startsWith('#')) return trimmed.length > 1;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://')) {
    try {
      new URL(trimmed);
      return true;
    } catch {
      return false;
    }
  }
  if (allowHttp && lower.startsWith('http://')) {
    try {
      new URL(trimmed);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function canonicalizeUploadUrl(rawPath: string | null | undefined): string {
  const trimmed = String(rawPath ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase().startsWith('data:')) return trimmed;

  const isLocalhostUrl = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\//i.test(trimmed);
  let candidatePath = trimmed;

  if (isLocalhostUrl) {
    try {
      candidatePath = new URL(trimmed).pathname;
    } catch {
      return trimmed;
    }
  } else if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const apiUp = parsed.pathname.match(/\/api\/uploads\/([a-zA-Z0-9._-]+)$/i);
      if (apiUp) {
        return `/uploads/${apiUp[1]}`;
      }
      return trimmed;
    } catch {
      return trimmed;
    }
  }

  const noQuery = candidatePath.split('?')[0].trim();
  const uploadMatch = noQuery.match(/(?:^|\/)(?:api\/)?uploads\/([a-zA-Z0-9._-]+)$/i);
  if (uploadMatch) {
    return `/uploads/${uploadMatch[1]}`;
  }

  const assetMatch = noQuery.match(/(?:^|\/)(assets|src\/assets)\/([a-zA-Z0-9._/-]+)$/i);
  if (assetMatch) {
    return `/${assetMatch[1].toLowerCase()}/${assetMatch[2]}`;
  }

  if (isLocalhostUrl) {
    return candidatePath.startsWith('/') ? candidatePath : `/${candidatePath}`;
  }

  if (!trimmed.startsWith('/') && !trimmed.startsWith('#') && !trimmed.includes(':') && !trimmed.startsWith('//')) {
    return `/${trimmed.replace(/^\/+/, '')}`;
  }

  return trimmed;
}

export function isValidStoredMediaRef(src: string | null | undefined): boolean {
  const trimmed = String(src ?? '').trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().startsWith('data:')) {
    return /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\r\n]+$/i.test(trimmed);
  }
  const canonical = canonicalizeUploadUrl(trimmed);
  return isSafeLinkUrl(canonical, true);
}

export function formatPublicMediaUrl(rawPath: string | null | undefined): string | null {
  const trimmed = String(rawPath ?? '').trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase().startsWith('data:')) {
    return isValidStoredMediaRef(trimmed) ? trimmed : null;
  }
  const canonical = canonicalizeUploadUrl(trimmed);
  if (!isValidStoredMediaRef(canonical)) return null;
  return canonical;
}

export function getUploadsDir(): string {
  const dir = path.resolve(process.cwd(), 'uploads');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, {recursive: true});
  }
  return dir;
}

export async function persistMediaBlob(
  storedName: string,
  mimeType: string,
  binary: Buffer,
  conn?: PoolConnection,
): Promise<boolean> {
  if (!storedName || !binary.length) return false;
  const target = (conn ?? getPool()) as PoolConnection | null;
  if (!target) return false;
  const canonicalName = canonicalizeUploadUrl(storedName) || storedName;
  try {
    await target.query(
      'INSERT INTO media_blobs (stored_name, mime_type, size_bytes, data) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE mime_type = VALUES(mime_type), size_bytes = VALUES(size_bytes), data = VALUES(data)',
      [canonicalName.slice(0, 191), mimeType.slice(0, 80), binary.length, binary],
    );
    return true;
  } catch (err) {
    console.warn('[MHF Media Blob Warning]', err instanceof Error ? err.message : err);
    return false;
  }
}

export function findLocalUploadFile(storedUrl: string): string | null {
  const canonical = canonicalizeUploadUrl(storedUrl);
  const clean = canonical.split('?')[0].trim();
  const match = clean.match(/(?:^|\/)uploads\/([a-zA-Z0-9._-]+)$/i);
  if (!match) return null;
  const filename = match[1];
  const candidates = [
    path.join(getUploadsDir(), filename),
    path.resolve(process.cwd(), 'public', 'uploads', filename),
    path.resolve(process.cwd(), 'public', 'api', 'uploads', filename),
    path.resolve(process.cwd(), 'dist', 'uploads', filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

export function storeBase64ImageUpload(dataUri: string): {
  stored: string;
  orig: string;
  mime: string;
  size: number;
  binary: Buffer;
} {
  const match = dataUri.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\r\n]+)$/i);
  if (!match) {
    throw new Error('Uploaded image must be a valid JPG, PNG, or WebP file.');
  }
  const binary = Buffer.from(match[2].replace(/[\r\n]/g, ''), 'base64');
  if (!binary.length || binary.length > 8 * 1024 * 1024) {
    throw new Error('Uploaded image is invalid or exceeds the 8 MB limit.');
  }

  const rawType = match[1].toLowerCase();
  const ext = rawType === 'png' ? 'png' : rawType === 'webp' ? 'webp' : 'jpg';
  const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';

  const hash = crypto.createHash('sha256').update(binary).digest('hex');
  const filename = `mhf_${hash.slice(0, 32)}.${ext}`;
  const dest = path.join(getUploadsDir(), filename);
  if (!fs.existsSync(dest)) {
    fs.writeFileSync(dest, binary);
  }

  return {
    stored: `/uploads/${filename}`,
    orig: filename,
    mime,
    size: binary.length,
    binary,
  };
}

export async function resolveMediaId(
  rawUrl: string | null | undefined,
  userId: number,
  conn?: PoolConnection,
): Promise<number | null> {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed) return null;

  let storedName = trimmed;
  let origName = path.basename(trimmed.split('?')[0]) || 'image';
  let mimeType = 'image/jpeg';
  let sizeBytes = 0;

  if (trimmed.toLowerCase().startsWith('data:')) {
    try {
      const saved = storeBase64ImageUpload(trimmed);
      storedName = saved.stored;
      origName = saved.orig;
      mimeType = saved.mime;
      sizeBytes = saved.size;
      await persistMediaBlob(storedName, mimeType, saved.binary, conn);
    } catch (err) {
      apiError(400, err instanceof Error ? err.message : 'Invalid image upload.');
    }
  } else {
    storedName = canonicalizeUploadUrl(trimmed);
    origName = path.basename(storedName.split('?')[0]) || origName;
    if (!isSafeLinkUrl(storedName, true)) {
      apiError(400, 'Invalid media URL.');
    }
  }

  if (storedName.length > 191) {
    storedName = storedName.slice(0, 191);
  }

  const existing = await queryOne<RowDataPacket>(
    'SELECT id, stored_name, deleted_at FROM media WHERE stored_name = ? OR stored_name = ? LIMIT 1',
    [storedName, trimmed.slice(0, 191)],
    conn,
  );
  if (existing) {
    if (existing.deleted_at !== null || String(existing.stored_name) !== storedName) {
      await execSql(
        'UPDATE media SET deleted_at = NULL, stored_name = ? WHERE id = ?',
        [storedName, Number(existing.id)],
        conn,
      );
    }
    return Number(existing.id);
  }

  const res = await execSql(
    'INSERT INTO media (original_name, stored_name, mime_type, size_bytes, uploaded_by) VALUES (?, ?, ?, ?, ?)',
    [origName.slice(0, 255), storedName, mimeType, sizeBytes, userId],
    conn,
  );
  return res.insertId;
}

export function formatPublicUser(row: RowDataPacket) {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as 'owner' | 'editor',
    active: Number(row.is_active) === 1,
    lastLoginAt: toIsoDate(row.last_login_at),
    createdAt: toIsoDate(row.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(row.updated_at) ?? new Date().toISOString(),
  };
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 12) return 'Password must be at least 12 characters long.';
  if (password.trim() !== password) return 'Password must not begin or end with whitespace.';
  if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter.';
  if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter.';
  if (!/[0-9]/.test(password)) return 'Password must contain at least one number.';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Password must contain at least one special character.';
  return null;
}

export function normalizeSupplierCategory(category: string | null | undefined): string {
  const clean = String(category ?? '').trim().toLowerCase();
  const allowed = ['cement', 'tiles', 'paint', 'gypsum', 'electrical', 'plumbing', 'wood', 'hardware'];
  return allowed.includes(clean) ? clean : 'cement';
}

export function supplierCategoryLabels(category: string): {en: string; am: string} {
  switch (category) {
    case 'tiles':
      return {en: 'Tiles & Stone', am: 'ሴራሚክ እና ድንጋይ'};
    case 'paint':
      return {en: 'Paint & Coatings', am: 'ቀለም እና መከላከያ'};
    case 'gypsum':
      return {en: 'Gypsum & Ceilings', am: 'ጂፕሰም እና ጣሪያ'};
    case 'electrical':
      return {en: 'Electrical & Lighting', am: 'ኤሌክትሪክ እና መብራት'};
    case 'plumbing':
      return {en: 'Plumbing & Sanitary', am: 'ቧንቧ እና ሳኒታሪ'};
    case 'wood':
      return {en: 'Wood & Laminates', am: 'እንጨት እና ላሚኔት'};
    case 'hardware':
      return {en: 'Hardware & Fasteners', am: 'ሃርድዌር እና መገጣጠሚያ'};
    default:
      return {en: 'Cement & Mortar', am: 'ሲሚንቶ እና ሞርታር'};
  }
}

export function parseProjectTrades(rawTrade: string) {
  const catalog: Record<string, {gallery: string; en: string; am: string}> = {
    gypsum: {gallery: 'gypsum', en: 'Gypsum & Ceilings', am: 'የጂፕሰም ቦርድ እና ጣሪያ'},
    ceramic: {gallery: 'ceramic', en: 'Ceramic & Stone', am: 'ሴራሚክ እና የድንጋይ ንጣፍ'},
    furniture: {gallery: 'furniture', en: 'Custom Furniture', am: 'ፈርኒቸር እና ካቢኔት'},
    'paint-electrical': {gallery: 'paint-electrical', en: 'Paint & Electrical', am: 'ቀለም እና ኤሌክትሪክ'},
    plumbing: {gallery: 'ceramic', en: 'Plumbing & Water Lines', am: 'ቧንቧ እና የውሃ መስመር'},
    aluminum: {gallery: 'furniture', en: 'Aluminum & Metal Works', am: 'አልሙኒየም እና ብረታ ብረት'},
  };
  const allSlugs = Object.keys(catalog);
  const allGallery = ['gypsum', 'ceramic', 'furniture', 'paint-electrical'];

  const clean = rawTrade.trim().toLowerCase();
  const tokens = clean
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  if (clean === 'all' || tokens.includes('all')) {
    return {
      category: 'all',
      filterCategories: allGallery,
      labelEn: 'All Services (Full Finishing)',
      labelAm: 'ሁሉም አገልግሎቶች (ሙሉ ፊኒሺንግ)',
      tradesEn: allSlugs.map((s) => catalog[s].en),
      tradesAm: allSlugs.map((s) => catalog[s].am),
    };
  }

  const valid: string[] = [];
  for (const tok of tokens) {
    if (catalog[tok] && !valid.includes(tok)) valid.push(tok);
  }
  if (valid.length >= allSlugs.length) {
    return {
      category: 'all',
      filterCategories: allGallery,
      labelEn: 'All Services (Full Finishing)',
      labelAm: 'ሁሉም አገልግሎቶች (ሙሉ ፊኒሺንግ)',
      tradesEn: allSlugs.map((s) => catalog[s].en),
      tradesAm: allSlugs.map((s) => catalog[s].am),
    };
  }
  if (valid.length === 0) valid.push('gypsum');

  const filterCategories: string[] = [];
  const tradesEn: string[] = [];
  const tradesAm: string[] = [];
  for (const slug of valid) {
    const item = catalog[slug];
    if (!filterCategories.includes(item.gallery)) filterCategories.push(item.gallery);
    tradesEn.push(item.en);
    tradesAm.push(item.am);
  }

  if (valid.length === 1) {
    const single = catalog[valid[0]];
    return {
      category: single.gallery,
      filterCategories,
      labelEn: single.en,
      labelAm: single.am,
      tradesEn,
      tradesAm,
    };
  }

  return {
    category: 'all',
    filterCategories,
    labelEn: `${valid.length} Finishing Services`,
    labelAm: `${valid.length} የፊኒሺንግ ስራዎች`,
    tradesEn,
    tradesAm,
  };
}
