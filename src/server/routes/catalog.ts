import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {Request} from 'express';
import type {PoolConnection, RowDataPacket} from 'mysql2/promise';
import {execSql, queryOne, queryRows, withTransaction} from '../db';
import {
  apiError,
  formatPublicMediaUrl,
  getUploadsDir,
  isSafeLinkUrl,
  normalizeSupplierCategory,
  parseNumericId,
  persistMediaBlob,
  resolveMediaId,
  toIsoDate,
  toMysqlDateTime,
} from '../helpers';
import {logActivity, requireAuth, type SessionPayload} from '../session';
import {defaultPropertyMultipliers, defaultTierMultipliers} from './publicSite';

async function getMediaPathById(mediaId: number | null | undefined, conn?: PoolConnection): Promise<string | null> {
  if (!mediaId) return null;
  const row = await queryOne<RowDataPacket>('SELECT stored_name FROM media WHERE id = ? AND deleted_at IS NULL LIMIT 1', [mediaId], conn);
  return row ? formatPublicMediaUrl(String(row.stored_name)) : null;
}

async function mapProjectRow(r: RowDataPacket, conn?: PoolConnection) {
  const pid = Number(r.id);
  const imgRows = await queryRows<RowDataPacket>(
    'SELECT m.id AS media_id, m.stored_name FROM project_images pi INNER JOIN media m ON m.id = pi.media_id WHERE pi.project_id = ? AND m.deleted_at IS NULL ORDER BY pi.sort_order ASC, pi.id ASC',
    [pid],
    conn,
  );
  const images: string[] = [];
  const mediaIds: number[] = [];
  for (const ir of imgRows) {
    const u = formatPublicMediaUrl(String(ir.stored_name ?? ''));
    if (u) {
      images.push(u);
      mediaIds.push(Number(ir.media_id));
    }
  }
  const coverId = r.cover_media_id !== null && r.cover_media_id !== undefined ? Number(r.cover_media_id) : null;
  let coverIndex = 0;
  if (coverId !== null) {
    const idx = mediaIds.indexOf(coverId);
    if (idx >= 0) {
      coverIndex = idx;
    } else {
      const covUrl = await getMediaPathById(coverId, conn);
      if (covUrl) images.unshift(covUrl);
    }
  }
  const workStatus = String(r.work_status ?? 'completed') === 'ongoing' ? 'ongoing' : 'completed';
  return {
    id: String(r.id),
    title: {en: String(r.title_en), am: String(r.title_am ?? r.title_en)},
    description: {en: String(r.description_en), am: String(r.description_am ?? r.description_en)},
    trade: String(r.trade),
    location: String(r.location),
    areaSqm: Number(r.area_sqm ?? 0),
    year: r.year !== null && r.year !== undefined ? String(r.year) : '2026',
    status: String(r.status),
    workStatus,
    progressPct: r.progress_pct !== null && r.progress_pct !== undefined ? Math.max(0, Math.min(100, Number(r.progress_pct))) : null,
    currentPhase: {en: String(r.current_phase_en ?? ''), am: String(r.current_phase_am ?? '')},
    featured: Number(r.is_featured) === 1,
    showOnBanner: r.show_on_banner === undefined ? true : Number(r.show_on_banner) === 1,
    images,
    coverIndex,
    galleryOrder: Number(r.sort_order ?? 0),
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

async function mapSupplierRow(r: RowDataPacket, conn?: PoolConnection) {
  const logo = await getMediaPathById(r.logo_media_id ? Number(r.logo_media_id) : null, conn);
  return {
    id: String(r.id),
    name: {en: String(r.name_en), am: String(r.name_am ?? r.name_en)},
    description: {en: String(r.description_en ?? ''), am: String(r.description_am ?? r.description_en ?? '')},
    category: normalizeSupplierCategory(String(r.category ?? 'cement')),
    linkType: String(r.link_type ?? 'supplier'),
    phone: String(r.phone ?? ''),
    email: String(r.email ?? ''),
    website: r.website ? String(r.website) : undefined,
    address: {en: String(r.address_en ?? ''), am: String(r.address_am ?? r.address_en ?? '')},
    since: r.linked_since ? Number(r.linked_since) : 0,
    featured: Number(r.is_featured) === 1,
    logo: logo ?? undefined,
    status: String(r.status),
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

async function mapPartnerRow(r: RowDataPacket, conn?: PoolConnection) {
  const logo = await getMediaPathById(r.logo_media_id ? Number(r.logo_media_id) : null, conn);
  return {
    id: String(r.id),
    name: {en: String(r.name_en), am: String(r.name_am ?? r.name_en)},
    description: {en: String(r.description_en ?? ''), am: String(r.description_am ?? r.description_en ?? '')},
    specialty: String(r.category ?? ''),
    linkType: String(r.link_type ?? 'partner'),
    phone: String(r.phone ?? ''),
    email: String(r.email ?? ''),
    website: r.website ? String(r.website) : undefined,
    address: {en: String(r.address_en ?? ''), am: String(r.address_am ?? r.address_en ?? '')},
    since: r.linked_since ? Number(r.linked_since) : 0,
    featured: Number(r.is_featured) === 1,
    logo: logo ?? undefined,
    status: String(r.status),
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

function mapCategoryRow(r: RowDataPacket) {
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: {en: String(r.name_en), am: String(r.name_am ?? r.name_en)},
    icon: String(r.icon ?? 'Layers'),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

async function mapMaterialRow(r: RowDataPacket, conn?: PoolConnection) {
  const img = await getMediaPathById(r.image_media_id ? Number(r.image_media_id) : null, conn);
  return {
    id: String(r.id),
    categoryId: String(r.category_id),
    name: {en: String(r.name_en), am: String(r.name_am ?? r.name_en)},
    brand: String(r.brand ?? ''),
    spec: {en: String(r.spec_en ?? ''), am: String(r.spec_am ?? r.spec_en ?? '')},
    unit: {en: String(r.unit_en ?? ''), am: String(r.unit_am ?? r.unit_en ?? '')},
    description: {en: String(r.description_en ?? ''), am: String(r.description_am ?? r.description_en ?? '')},
    image: img ?? undefined,
    imageInitials: String(r.image_initials || 'MT'),
    status: String(r.status),
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

function mapPriceRow(r: RowDataPacket) {
  return {
    id: String(r.id),
    materialId: String(r.material_id),
    supplierId: String(r.supplier_id),
    priceETB: Number(r.price_etb),
    inStock: Number(r.in_stock) === 1,
    minOrder: Number(r.min_order),
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.price_updated_at ?? r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

async function mapPropertyRow(r: RowDataPacket, conn?: PoolConnection) {
  const pid = Number(r.id);
  const fRows = await queryRows<RowDataPacket>(
    'SELECT feature_en, feature_am FROM property_features WHERE property_id = ? ORDER BY sort_order ASC, id ASC',
    [pid],
    conn,
  );
  const imgRows = await queryRows<RowDataPacket>(
    'SELECT m.stored_name FROM property_images pi INNER JOIN media m ON m.id = pi.media_id WHERE pi.property_id = ? AND m.deleted_at IS NULL ORDER BY pi.sort_order ASC, pi.id ASC',
    [pid],
    conn,
  );
  return {
    id: String(r.id),
    title: {en: String(r.title_en), am: String(r.title_am ?? r.title_en)},
    type: String(r.type),
    status: String(r.status),
    priceETB: Number(r.price_etb),
    priceNegotiable: Number(r.price_negotiable) === 1,
    area: String(r.area),
    city: String(r.city),
    address: {en: String(r.address_en), am: String(r.address_am ?? r.address_en)},
    bedrooms: Number(r.bedrooms),
    bathrooms: Number(r.bathrooms),
    areaSqm: Number(r.area_sqm),
    plotSqm: r.plot_sqm !== null && r.plot_sqm !== undefined ? Number(r.plot_sqm) : undefined,
    floors: Number(r.floors),
    parking: Number(r.parking),
    yearBuilt: r.year_built !== null && r.year_built !== undefined ? Number(r.year_built) : 0,
    finishLevel: String(r.finish_level),
    finishedByMHF: Number(r.finished_by_mhf) === 1,
    features: {
      en: fRows.map((f) => String(f.feature_en)),
      am: fRows.map((f) => String(f.feature_am ?? f.feature_en)),
    },
    description: {en: String(r.description_en), am: String(r.description_am ?? r.description_en)},
    images: imgRows.map((ir) => formatPublicMediaUrl(String(ir.stored_name ?? ''))).filter((u): u is string => Boolean(u)),
    featured: Number(r.is_featured) === 1,
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

async function mapAdRow(r: RowDataPacket, conn?: PoolConnection) {
  const img = await getMediaPathById(r.image_media_id ? Number(r.image_media_id) : null, conn);
  return {
    id: String(r.id),
    title: {en: String(r.title_en), am: String(r.title_am ?? r.title_en)},
    body: {en: String(r.text_en), am: String(r.text_am ?? r.text_en)},
    image: img ?? undefined,
    linkUrl: String(r.link_url ?? '#contact'),
    placement: String(r.placement ?? 'home_banner'),
    startDate: String(r.starts_at ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10),
    endDate: String(r.ends_at ?? '').slice(0, 10) || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    active: Number(r.is_active) === 1,
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

async function mapSocialPostRow(r: RowDataPacket, conn?: PoolConnection) {
  const poster = await getMediaPathById(r.poster_media_id ? Number(r.poster_media_id) : null, conn);
  return {
    id: String(r.id),
    platform: String(r.platform),
    url: String(r.url),
    videoId: r.external_id ? String(r.external_id) : undefined,
    thumbnailUrl: poster ?? undefined,
    caption: {en: String(r.caption_en), am: String(r.caption_am ?? r.caption_en)},
    featured: Number(r.is_featured) === 1,
    sortOrder: Number(r.sort_order ?? 0),
    status: String(r.status),
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

function mapFaqRow(r: RowDataPacket) {
  return {
    id: String(r.id),
    category: String(r.category ?? 'timelines'),
    question: {en: String(r.question_en), am: String(r.question_am ?? r.question_en)},
    answer: {en: String(r.answer_en), am: String(r.answer_am ?? r.answer_en)},
    highlight: {en: String(r.highlight_en ?? ''), am: String(r.highlight_am ?? '')},
    actionType: String(r.action_type ?? 'none'),
    sortOrder: Number(r.sort_order ?? 0),
    status: Number(r.is_published) === 1 ? 'published' : 'draft',
    createdAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(r.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(r.deleted_at),
  };
}

function normalizeProjectTradeInput(raw: string): string {
  const allowed = ['gypsum', 'ceramic', 'furniture', 'paint-electrical', 'plumbing', 'aluminum'];
  const cleaned = raw.trim().toLowerCase();
  if (cleaned === 'all') return 'all';
  const tokens = cleaned.split(',').map((t) => t.trim()).filter(Boolean);
  if (tokens.includes('all')) return 'all';
  const valid: string[] = [];
  for (const tok of tokens) {
    if (allowed.includes(tok) && !valid.includes(tok)) valid.push(tok);
  }
  if (!valid.length) return 'gypsum';
  if (valid.length >= allowed.length) return 'all';
  return valid.join(',');
}

export async function handleCatalogRoute(
  req: Request,
  method: string,
  segments: string[],
  session: SessionPayload,
) {
  const root = segments[0] ?? '';
  const supported = [
    'media',
    'projects',
    'suppliers',
    'partners',
    'material-categories',
    'materials',
    'prices',
    'properties',
    'ads',
    'social-posts',
    'faqs',
    'estimator-config',
  ];
  if (!supported.includes(root)) return undefined;

  const actor = await requireAuth(session);
  const uid = Number(actor.id);
  const idStr = segments[1] ?? null;
  const sub = segments[2] ?? null;
  const includeDeleted = String(req.query.includeDeleted ?? '0') === '1';
  const b = (req.body ?? {}) as Record<string, any>;

  // Media Video Upload
  if (root === 'media' && method === 'POST' && idStr === 'upload-video' && !sub) {
    const file = (req as Request & {file?: Express.Multer.File}).file;
    if (!file) apiError(400, 'Please select a video file to upload (MP4, WebM, or MOV).');

    const ext = file.mimetype === 'video/webm' ? 'webm' : file.mimetype === 'video/quicktime' ? 'mov' : 'mp4';
    const hash = crypto.createHash('sha256').update(file.buffer).digest('hex');
    const filename = `mhf_vid_${hash.slice(0, 32)}.${ext}`;
    const dest = path.join(getUploadsDir(), filename);
    if (!fs.existsSync(dest)) fs.writeFileSync(dest, file.buffer);
    const stored = `/uploads/${filename}`;
    await persistMediaBlob(stored, file.mimetype, file.buffer);
    const orig = (file.originalname || filename).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 255);

    const existing = await queryOne<RowDataPacket>('SELECT id, deleted_at FROM media WHERE stored_name = ? LIMIT 1', [stored]);
    let mediaId: number;
    if (existing) {
      if (existing.deleted_at !== null) await execSql('UPDATE media SET deleted_at = NULL WHERE id = ?', [Number(existing.id)]);
      mediaId = Number(existing.id);
    } else {
      const res = await execSql(
        'INSERT INTO media (original_name, stored_name, mime_type, size_bytes, uploaded_by) VALUES (?, ?, ?, ?, ?)',
        [orig, stored, file.mimetype, file.size, uid],
      );
      mediaId = res.insertId;
    }
    await logActivity(req, uid, 'create', 'media', String(mediaId), 'Uploaded direct video file');
    return {status: 201, body: {id: String(mediaId), url: stored, mimeType: file.mimetype, sizeBytes: file.size}};
  }

  // Projects
  if (root === 'projects') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM projects ${where} ORDER BY sort_order ASC, id DESC`);
      return {status: 200, body: await Promise.all(rows.map((r) => mapProjectRow(r)))};
    }
    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const row = await queryOne<RowDataPacket>('SELECT * FROM projects WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await mapProjectRow(row) : null};
    }
    if (method === 'POST' && !idStr) {
      const images: string[] = Array.isArray(b.images) ? b.images : [];
      const coverIdx = Math.max(0, Number(b.coverIndex ?? 0));
      const coverUrl = images[coverIdx] ?? images[0] ?? null;
      const workStatus = b.workStatus === 'ongoing' ? 'ongoing' : 'completed';
      const progressPct = workStatus === 'ongoing' && b.progressPct !== null && b.progressPct !== undefined ? Math.max(0, Math.min(100, Math.round(Number(b.progressPct)))) : null;
      const showOnBanner = !('showOnBanner' in b) || b.showOnBanner ? 1 : 0;

      const created = await withTransaction(async (conn) => {
        const covId = await resolveMediaId(coverUrl, uid, conn);
        const res = await execSql(
          'INSERT INTO projects (title_en, title_am, description_en, description_am, trade, location, area_sqm, year, status, work_status, progress_pct, current_phase_en, current_phase_am, is_featured, show_on_banner, sort_order, cover_media_id, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            String(b.title?.en ?? '').trim(),
            String(b.title?.am ?? '').trim(),
            String(b.description?.en ?? '').trim(),
            String(b.description?.am ?? '').trim(),
            normalizeProjectTradeInput(String(b.trade ?? 'gypsum')),
            String(b.location ?? 'Addis Ababa').trim(),
            Number(b.areaSqm ?? 0),
            Number(b.year) || 2026,
            b.status === 'published' ? 'published' : 'draft',
            workStatus,
            progressPct,
            workStatus === 'ongoing' ? String(b.currentPhase?.en ?? '').trim().slice(0, 160) || null : null,
            workStatus === 'ongoing' ? String(b.currentPhase?.am ?? '').trim().slice(0, 160) || null : null,
            b.featured ? 1 : 0,
            showOnBanner,
            Number(b.galleryOrder ?? 0),
            covId,
            uid,
            uid,
          ],
          conn,
        );
        const pid = res.insertId;
        for (let i = 0; i < images.length; i++) {
          const mid = await resolveMediaId(images[i], uid, conn);
          if (mid) {
            await execSql('INSERT IGNORE INTO project_images (project_id, media_id, sort_order) VALUES (?, ?, ?)', [pid, mid, i], conn);
          }
        }
        await logActivity(req, uid, 'create', 'projects', String(pid), `Created project ${b.title?.en ?? ''}`, conn);
        const fresh = await queryOne<RowDataPacket>('SELECT * FROM projects WHERE id = ? LIMIT 1', [pid], conn);
        return mapProjectRow(fresh!, conn);
      });
      return {status: 201, body: created};
    }

    const id = parseNumericId(idStr);
    if (method === 'PATCH' && !sub) {
      const updated = await withTransaction(async (conn) => {
        const sets = ['updated_by = ?'];
        const params: unknown[] = [uid];
        if (b.title) {
          sets.push('title_en = ?', 'title_am = ?');
          params.push(String(b.title.en ?? '').trim(), String(b.title.am ?? '').trim());
        }
        if (b.description) {
          sets.push('description_en = ?', 'description_am = ?');
          params.push(String(b.description.en ?? '').trim(), String(b.description.am ?? '').trim());
        }
        if (b.trade !== undefined) {
          sets.push('trade = ?');
          params.push(normalizeProjectTradeInput(String(b.trade)));
        }
        if (b.location !== undefined) {
          sets.push('location = ?');
          params.push(String(b.location).trim());
        }
        if (b.areaSqm !== undefined) {
          sets.push('area_sqm = ?');
          params.push(Number(b.areaSqm));
        }
        if (b.year !== undefined) {
          sets.push('year = ?');
          params.push(Number(b.year) || 2026);
        }
        if (b.status !== undefined) {
          sets.push('status = ?');
          params.push(b.status === 'published' ? 'published' : 'draft');
        }
        if (b.workStatus !== undefined) {
          sets.push('work_status = ?');
          params.push(b.workStatus === 'ongoing' ? 'ongoing' : 'completed');
        }
        if ('progressPct' in b) {
          sets.push('progress_pct = ?');
          params.push(b.progressPct === null || b.progressPct === '' ? null : Math.max(0, Math.min(100, Math.round(Number(b.progressPct)))));
        }
        if (b.currentPhase) {
          sets.push('current_phase_en = ?', 'current_phase_am = ?');
          params.push(String(b.currentPhase.en ?? '').trim().slice(0, 160) || null, String(b.currentPhase.am ?? '').trim().slice(0, 160) || null);
        }
        if ('featured' in b) {
          sets.push('is_featured = ?');
          params.push(b.featured ? 1 : 0);
        }
        if ('showOnBanner' in b) {
          sets.push('show_on_banner = ?');
          params.push(b.showOnBanner ? 1 : 0);
        }
        if ('galleryOrder' in b) {
          sets.push('sort_order = ?');
          params.push(Number(b.galleryOrder));
        }
        if (Array.isArray(b.images)) {
          await execSql('DELETE FROM project_images WHERE project_id = ?', [id], conn);
          const covIdx = Math.max(0, Number(b.coverIndex ?? 0));
          let covId: number | null = null;
          for (let i = 0; i < b.images.length; i++) {
            const mid = await resolveMediaId(b.images[i], uid, conn);
            if (mid) {
              if (i === covIdx || covId === null) covId = mid;
              await execSql('INSERT IGNORE INTO project_images (project_id, media_id, sort_order) VALUES (?, ?, ?)', [id, mid, i], conn);
            }
          }
          sets.push('cover_media_id = ?');
          params.push(covId);
        }
        params.push(id);
        await execSql(`UPDATE projects SET ${sets.join(', ')} WHERE id = ?`, params, conn);
        await logActivity(req, uid, 'update', 'projects', String(id), 'Updated project', conn);
        const fresh = await queryOne<RowDataPacket>('SELECT * FROM projects WHERE id = ? LIMIT 1', [id], conn);
        return mapProjectRow(fresh!, conn);
      });
      return {status: 200, body: updated};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE projects SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'delete', 'projects', String(id), 'Archived project');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE projects SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'projects', String(id), 'Restored project');
      const fresh = await queryOne<RowDataPacket>('SELECT * FROM projects WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapProjectRow(fresh!)};
    }
  }

  // Suppliers
  if (root === 'suppliers') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM suppliers ${where} ORDER BY is_featured DESC, name_en ASC`);
      return {status: 200, body: await Promise.all(rows.map((r) => mapSupplierRow(r)))};
    }
    if (method === 'GET' && idStr && sub === 'price-count') {
      const id = parseNumericId(idStr);
      const row = await queryOne<RowDataPacket>('SELECT COUNT(*) AS cnt FROM material_prices WHERE supplier_id = ? AND deleted_at IS NULL', [id]);
      return {status: 200, body: {count: Number(row?.cnt ?? 0)}};
    }
    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const row = await queryOne<RowDataPacket>('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await mapSupplierRow(row) : null};
    }
    if (method === 'POST' && !idStr) {
      const logoId = b.logo ? await resolveMediaId(String(b.logo), uid) : null;
      const res = await execSql(
        'INSERT INTO suppliers (name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          String(b.name?.en ?? '').trim(),
          String(b.name?.am ?? '').trim(),
          String(b.description?.en ?? '').trim(),
          String(b.description?.am ?? '').trim(),
          normalizeSupplierCategory(String(b.category ?? 'cement')),
          ['supplier', 'subcontractor', 'partner'].includes(String(b.linkType)) ? String(b.linkType) : 'supplier',
          String(b.phone ?? '').trim(),
          String(b.email ?? '').trim() || null,
          b.website ? String(b.website).trim() : null,
          String(b.address?.en ?? '').trim(),
          String(b.address?.am ?? '').trim(),
          Number(b.since) >= 1901 ? Number(b.since) : null,
          b.featured ? 1 : 0,
          logoId,
          b.status === 'draft' ? 'draft' : 'published',
          uid,
          uid,
        ],
      );
      await logActivity(req, uid, 'create', 'suppliers', String(res.insertId), `Created supplier ${b.name?.en ?? ''}`);
      const row = await queryOne<RowDataPacket>('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [res.insertId]);
      return {status: 201, body: await mapSupplierRow(row!)};
    }
    const id = parseNumericId(idStr);
    if (method === 'PATCH' && !sub) {
      const sets = ['updated_by = ?'];
      const params: unknown[] = [uid];
      if (b.name) {
        sets.push('name_en = ?', 'name_am = ?');
        params.push(String(b.name.en ?? '').trim(), String(b.name.am ?? '').trim());
      }
      if (b.description) {
        sets.push('description_en = ?', 'description_am = ?');
        params.push(String(b.description.en ?? '').trim(), String(b.description.am ?? '').trim());
      }
      if (b.category !== undefined) {
        sets.push('category = ?');
        params.push(normalizeSupplierCategory(String(b.category)));
      }
      if (b.linkType !== undefined) {
        sets.push('link_type = ?');
        params.push(['supplier', 'subcontractor', 'partner'].includes(String(b.linkType)) ? String(b.linkType) : 'supplier');
      }
      if (b.phone !== undefined) {
        sets.push('phone = ?');
        params.push(String(b.phone).trim());
      }
      if ('email' in b) {
        sets.push('email = ?');
        params.push(String(b.email ?? '').trim() || null);
      }
      if ('website' in b) {
        sets.push('website = ?');
        params.push(b.website ? String(b.website).trim() : null);
      }
      if (b.address) {
        sets.push('address_en = ?', 'address_am = ?');
        params.push(String(b.address.en ?? '').trim(), String(b.address.am ?? '').trim());
      }
      if ('since' in b) {
        sets.push('linked_since = ?');
        params.push(Number(b.since) >= 1901 ? Number(b.since) : null);
      }
      if ('featured' in b) {
        sets.push('is_featured = ?');
        params.push(b.featured ? 1 : 0);
      }
      if ('logo' in b) {
        sets.push('logo_media_id = ?');
        params.push(b.logo ? await resolveMediaId(String(b.logo), uid) : null);
      }
      if (b.status !== undefined) {
        sets.push('status = ?');
        params.push(b.status === 'draft' ? 'draft' : 'published');
      }
      params.push(id);
      await execSql(`UPDATE suppliers SET ${sets.join(', ')} WHERE id = ?`, params);
      await logActivity(req, uid, 'update', 'suppliers', String(id), 'Updated supplier');
      const row = await queryOne<RowDataPacket>('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapSupplierRow(row!)};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE suppliers SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await execSql('UPDATE material_prices SET deleted_at = NOW(), updated_by = ? WHERE supplier_id = ? AND deleted_at IS NULL', [uid, id]);
      await logActivity(req, uid, 'delete', 'suppliers', String(id), 'Archived supplier');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE suppliers SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'suppliers', String(id), 'Restored supplier');
      const row = await queryOne<RowDataPacket>('SELECT * FROM suppliers WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapSupplierRow(row!)};
    }
  }

  // Partners
  if (root === 'partners') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM partners ${where} ORDER BY is_featured DESC, name_en ASC`);
      return {status: 200, body: await Promise.all(rows.map((r) => mapPartnerRow(r)))};
    }
    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const row = await queryOne<RowDataPacket>('SELECT * FROM partners WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await mapPartnerRow(row) : null};
    }
    if (method === 'POST' && !idStr) {
      const logoId = b.logo ? await resolveMediaId(String(b.logo), uid) : null;
      const res = await execSql(
        'INSERT INTO partners (name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          String(b.name?.en ?? '').trim(),
          String(b.name?.am ?? '').trim(),
          String(b.description?.en ?? '').trim(),
          String(b.description?.am ?? '').trim(),
          String(b.specialty ?? 'Partner').trim().slice(0, 80),
          ['partner', 'subcontractor', 'consultant'].includes(String(b.linkType)) ? String(b.linkType) : 'partner',
          String(b.phone ?? '').trim(),
          String(b.email ?? '').trim() || null,
          b.website ? String(b.website).trim() : null,
          String(b.address?.en ?? '').trim(),
          String(b.address?.am ?? '').trim(),
          Number(b.since) >= 1901 ? Number(b.since) : null,
          b.featured ? 1 : 0,
          logoId,
          b.status === 'draft' ? 'draft' : 'published',
          uid,
          uid,
        ],
      );
      await logActivity(req, uid, 'create', 'partners', String(res.insertId), `Created partner ${b.name?.en ?? ''}`);
      const row = await queryOne<RowDataPacket>('SELECT * FROM partners WHERE id = ? LIMIT 1', [res.insertId]);
      return {status: 201, body: await mapPartnerRow(row!)};
    }
    const id = parseNumericId(idStr);
    if (method === 'PATCH' && !sub) {
      const sets = ['updated_by = ?'];
      const params: unknown[] = [uid];
      if (b.name) {
        sets.push('name_en = ?', 'name_am = ?');
        params.push(String(b.name.en ?? '').trim(), String(b.name.am ?? '').trim());
      }
      if (b.description) {
        sets.push('description_en = ?', 'description_am = ?');
        params.push(String(b.description.en ?? '').trim(), String(b.description.am ?? '').trim());
      }
      if (b.specialty !== undefined) {
        sets.push('category = ?');
        params.push(String(b.specialty).trim().slice(0, 80));
      }
      if (b.linkType !== undefined) {
        sets.push('link_type = ?');
        params.push(['partner', 'subcontractor', 'consultant'].includes(String(b.linkType)) ? String(b.linkType) : 'partner');
      }
      if (b.phone !== undefined) {
        sets.push('phone = ?');
        params.push(String(b.phone).trim());
      }
      if ('email' in b) {
        sets.push('email = ?');
        params.push(String(b.email ?? '').trim() || null);
      }
      if ('website' in b) {
        sets.push('website = ?');
        params.push(b.website ? String(b.website).trim() : null);
      }
      if (b.address) {
        sets.push('address_en = ?', 'address_am = ?');
        params.push(String(b.address.en ?? '').trim(), String(b.address.am ?? '').trim());
      }
      if ('since' in b) {
        sets.push('linked_since = ?');
        params.push(Number(b.since) >= 1901 ? Number(b.since) : null);
      }
      if ('featured' in b) {
        sets.push('is_featured = ?');
        params.push(b.featured ? 1 : 0);
      }
      if ('logo' in b) {
        sets.push('logo_media_id = ?');
        params.push(b.logo ? await resolveMediaId(String(b.logo), uid) : null);
      }
      if (b.status !== undefined) {
        sets.push('status = ?');
        params.push(b.status === 'draft' ? 'draft' : 'published');
      }
      params.push(id);
      await execSql(`UPDATE partners SET ${sets.join(', ')} WHERE id = ?`, params);
      await logActivity(req, uid, 'update', 'partners', String(id), 'Updated partner');
      const row = await queryOne<RowDataPacket>('SELECT * FROM partners WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapPartnerRow(row!)};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE partners SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'delete', 'partners', String(id), 'Archived partner');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE partners SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'partners', String(id), 'Restored partner');
      const row = await queryOne<RowDataPacket>('SELECT * FROM partners WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapPartnerRow(row!)};
    }
  }

  // Material Categories
  if (root === 'material-categories') {
    if (method === 'GET' && !idStr) {
      const rows = await queryRows<RowDataPacket>('SELECT * FROM material_categories WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC');
      return {status: 200, body: rows.map(mapCategoryRow)};
    }
    if (method === 'POST' && idStr === 'reorder') {
      const orderedIds: string[] = Array.isArray(b.orderedIds) ? b.orderedIds : [];
      await withTransaction(async (conn) => {
        for (let i = 0; i < orderedIds.length; i++) {
          if (/^\d+$/.test(String(orderedIds[i]))) {
            await execSql('UPDATE material_categories SET sort_order = ?, updated_by = ? WHERE id = ?', [i + 1, uid, Number(orderedIds[i])], conn);
          }
        }
      });
      const rows = await queryRows<RowDataPacket>('SELECT * FROM material_categories WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC');
      return {status: 200, body: rows.map(mapCategoryRow)};
    }
    if (method === 'POST' && !idStr) {
      const slug = String(b.slug || b.name?.en || 'category')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 60);
      const res = await execSql(
        'INSERT INTO material_categories (slug, name_en, name_am, icon, sort_order, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [slug, String(b.name?.en ?? '').trim(), String(b.name?.am ?? '').trim(), String(b.icon ?? 'Layers'), Number(b.sortOrder ?? 99), uid, uid],
      );
      const row = await queryOne<RowDataPacket>('SELECT * FROM material_categories WHERE id = ? LIMIT 1', [res.insertId]);
      return {status: 201, body: mapCategoryRow(row!)};
    }
    const id = parseNumericId(idStr);
    if (method === 'PATCH') {
      const sets = ['updated_by = ?'];
      const params: unknown[] = [uid];
      if (b.name) {
        sets.push('name_en = ?', 'name_am = ?');
        params.push(String(b.name.en ?? '').trim(), String(b.name.am ?? '').trim());
      }
      if (b.icon !== undefined) {
        sets.push('icon = ?');
        params.push(String(b.icon));
      }
      if (b.sortOrder !== undefined) {
        sets.push('sort_order = ?');
        params.push(Number(b.sortOrder));
      }
      params.push(id);
      await execSql(`UPDATE material_categories SET ${sets.join(', ')} WHERE id = ?`, params);
      const row = await queryOne<RowDataPacket>('SELECT * FROM material_categories WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: mapCategoryRow(row!)};
    }
  }

  // Materials
  if (root === 'materials') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM materials ${where} ORDER BY id DESC`);
      return {status: 200, body: await Promise.all(rows.map((r) => mapMaterialRow(r)))};
    }
    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const row = await queryOne<RowDataPacket>('SELECT * FROM materials WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await mapMaterialRow(row) : null};
    }
    if (method === 'POST' && !idStr) {
      const catId = parseNumericId(String(b.categoryId));
      const imgId = b.image ? await resolveMediaId(String(b.image), uid) : null;
      const res = await execSql(
        'INSERT INTO materials (category_id, name_en, name_am, brand, spec_en, spec_am, unit_en, unit_am, description_en, description_am, image_initials, image_media_id, status, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          catId,
          String(b.name?.en ?? '').trim(),
          String(b.name?.am ?? '').trim(),
          String(b.brand ?? '').trim(),
          String(b.spec?.en ?? '').trim(),
          String(b.spec?.am ?? '').trim(),
          String(b.unit?.en ?? '').trim(),
          String(b.unit?.am ?? '').trim(),
          String(b.description?.en ?? '').trim(),
          String(b.description?.am ?? '').trim(),
          String(b.imageInitials ?? 'MT').slice(0, 4).toUpperCase(),
          imgId,
          b.status === 'draft' ? 'draft' : 'published',
          uid,
          uid,
        ],
      );
      await logActivity(req, uid, 'create', 'materials', String(res.insertId), `Created material ${b.name?.en ?? ''}`);
      const row = await queryOne<RowDataPacket>('SELECT * FROM materials WHERE id = ? LIMIT 1', [res.insertId]);
      return {status: 201, body: await mapMaterialRow(row!)};
    }
    const id = parseNumericId(idStr);
    if (method === 'PATCH' && !sub) {
      const sets = ['updated_by = ?'];
      const params: unknown[] = [uid];
      if (b.categoryId !== undefined) {
        sets.push('category_id = ?');
        params.push(parseNumericId(String(b.categoryId)));
      }
      if (b.name) {
        sets.push('name_en = ?', 'name_am = ?');
        params.push(String(b.name.en ?? '').trim(), String(b.name.am ?? '').trim());
      }
      if (b.brand !== undefined) {
        sets.push('brand = ?');
        params.push(String(b.brand).trim());
      }
      if (b.spec) {
        sets.push('spec_en = ?', 'spec_am = ?');
        params.push(String(b.spec.en ?? '').trim(), String(b.spec.am ?? '').trim());
      }
      if (b.unit) {
        sets.push('unit_en = ?', 'unit_am = ?');
        params.push(String(b.unit.en ?? '').trim(), String(b.unit.am ?? '').trim());
      }
      if (b.description) {
        sets.push('description_en = ?', 'description_am = ?');
        params.push(String(b.description.en ?? '').trim(), String(b.description.am ?? '').trim());
      }
      if (b.imageInitials !== undefined) {
        sets.push('image_initials = ?');
        params.push(String(b.imageInitials).slice(0, 4).toUpperCase());
      }
      if ('image' in b) {
        sets.push('image_media_id = ?');
        params.push(b.image ? await resolveMediaId(String(b.image), uid) : null);
      }
      if (b.status !== undefined) {
        sets.push('status = ?');
        params.push(b.status === 'draft' ? 'draft' : 'published');
      }
      params.push(id);
      await execSql(`UPDATE materials SET ${sets.join(', ')} WHERE id = ?`, params);
      await logActivity(req, uid, 'update', 'materials', String(id), 'Updated material');
      const row = await queryOne<RowDataPacket>('SELECT * FROM materials WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapMaterialRow(row!)};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE materials SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'delete', 'materials', String(id), 'Archived material');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE materials SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'materials', String(id), 'Restored material');
      const row = await queryOne<RowDataPacket>('SELECT * FROM materials WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapMaterialRow(row!)};
    }
  }

  // Prices
  if (root === 'prices') {
    if (method === 'GET' && !idStr) {
      const supId = req.query.supplierId ? parseNumericId(String(req.query.supplierId)) : null;
      const rows = supId
        ? await queryRows<RowDataPacket>('SELECT * FROM material_prices WHERE deleted_at IS NULL AND supplier_id = ? ORDER BY id DESC', [supId])
        : await queryRows<RowDataPacket>('SELECT * FROM material_prices WHERE deleted_at IS NULL ORDER BY id DESC');
      return {status: 200, body: rows.map(mapPriceRow)};
    }
    if (method === 'PUT' && !idStr) {
      const matId = parseNumericId(String(b.materialId));
      const supId = parseNumericId(String(b.supplierId));
      const priceEtb = Math.max(0, Number(b.priceETB ?? 0));
      const inStock = b.inStock ? 1 : 0;
      const minOrder = Math.max(1, Math.round(Number(b.minOrder ?? 1)));

      const result = await withTransaction(async (conn) => {
        const existing = await queryOne<RowDataPacket>(
          'SELECT id, price_etb FROM material_prices WHERE material_id = ? AND supplier_id = ? LIMIT 1',
          [matId, supId],
          conn,
        );
        const oldPrice = existing ? Number(existing.price_etb) : null;
        if (existing) {
          await execSql(
            'UPDATE material_prices SET price_etb = ?, in_stock = ?, min_order = ?, price_updated_at = NOW(), deleted_at = NULL, updated_by = ? WHERE id = ?',
            [priceEtb, inStock, minOrder, uid, Number(existing.id)],
            conn,
          );
        } else {
          await execSql(
            'INSERT INTO material_prices (material_id, supplier_id, price_etb, in_stock, min_order, price_updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?)',
            [matId, supId, priceEtb, inStock, minOrder, uid, uid],
            conn,
          );
        }
        if (oldPrice === null || oldPrice !== priceEtb) {
          await execSql(
            'INSERT INTO price_history (material_id, supplier_id, old_price, new_price, changed_by, source) VALUES (?, ?, ?, ?, ?, "manual")',
            [matId, supId, oldPrice, priceEtb, uid],
            conn,
          );
        }
        await logActivity(req, uid, 'update', 'prices', `${matId}:${supId}`, `Updated price to ${priceEtb} ETB`, conn);
        return queryOne<RowDataPacket>('SELECT * FROM material_prices WHERE material_id = ? AND supplier_id = ? LIMIT 1', [matId, supId], conn);
      });
      return {status: 200, body: mapPriceRow(result!)};
    }
    if (method === 'DELETE' && idStr && !sub && /^\d+$/.test(idStr)) {
      const priceId = parseNumericId(idStr);
      const existing = await queryOne<RowDataPacket>(
        'SELECT id, material_id, supplier_id FROM material_prices WHERE id = ? AND deleted_at IS NULL LIMIT 1',
        [priceId],
      );
      if (!existing) {
        return {status: 404, body: {error: 'Price entry not found.'}};
      }
      await execSql('UPDATE material_prices SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, priceId]);
      await logActivity(
        req,
        uid,
        'delete',
        'prices',
        String(priceId),
        `Removed price link for material #${existing.material_id} from supplier #${existing.supplier_id}`,
      );
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && idStr === 'import-apply') {
      const supId = parseNumericId(String(b.supplierId));
      const rowsInput: Array<Record<string, any>> = Array.isArray(b.rows) ? b.rows : [];
      const summary = await withTransaction(async (conn) => {
        let updatedCount = 0;
        let createdCount = 0;
        let skippedCount = 0;
        for (const r of rowsInput) {
          if (r.matchStatus !== 'matched' || !r.materialId || Number(r.newPriceETB) < 0) {
            skippedCount++;
            continue;
          }
          const matId = parseNumericId(String(r.materialId));
          const priceEtb = Number(r.newPriceETB);
          const inStock = r.inStock !== false ? 1 : 0;
          const minOrder = Math.max(1, Math.round(Number(r.minOrder ?? 1)));
          const existing = await queryOne<RowDataPacket>(
            'SELECT id, price_etb FROM material_prices WHERE material_id = ? AND supplier_id = ? LIMIT 1',
            [matId, supId],
            conn,
          );
          const oldPrice = existing ? Number(existing.price_etb) : null;
          if (existing) {
            await execSql(
              'UPDATE material_prices SET price_etb = ?, in_stock = ?, min_order = ?, price_updated_at = NOW(), deleted_at = NULL, updated_by = ? WHERE id = ?',
              [priceEtb, inStock, minOrder, uid, Number(existing.id)],
              conn,
            );
            updatedCount++;
          } else {
            await execSql(
              'INSERT INTO material_prices (material_id, supplier_id, price_etb, in_stock, min_order, price_updated_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, NOW(), ?, ?)',
              [matId, supId, priceEtb, inStock, minOrder, uid, uid],
              conn,
            );
            createdCount++;
          }
          if (oldPrice === null || oldPrice !== priceEtb) {
            await execSql(
              'INSERT INTO price_history (material_id, supplier_id, old_price, new_price, changed_by, source) VALUES (?, ?, ?, ?, ?, "import")',
              [matId, supId, oldPrice, priceEtb, uid],
              conn,
            );
          }
        }
        await execSql(
          'INSERT INTO price_imports (supplier_id, filename, rows_total, rows_applied, rows_rejected, imported_by) VALUES (?, "csv-import.csv", ?, ?, ?, ?)',
          [supId, rowsInput.length, updatedCount + createdCount, skippedCount, uid],
          conn,
        );
        await logActivity(req, uid, 'import', 'prices', String(supId), `CSV imported ${updatedCount + createdCount} prices`, conn);
        return {updatedCount, createdCount, skippedCount};
      });
      return {status: 200, body: summary};
    }
    if (method === 'GET' && idStr === 'history') {
      const clauses: string[] = [];
      const params: unknown[] = [];
      if (req.query.materialId && /^\d+$/.test(String(req.query.materialId))) {
        clauses.push('ph.material_id = ?');
        params.push(Number(req.query.materialId));
      }
      if (req.query.supplierId && /^\d+$/.test(String(req.query.supplierId))) {
        clauses.push('ph.supplier_id = ?');
        params.push(Number(req.query.supplierId));
      }
      const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const rows = await queryRows<RowDataPacket>(
        `SELECT ph.*, COALESCE(u.name, 'System') AS changed_by_name FROM price_history ph LEFT JOIN users u ON u.id = ph.changed_by ${where} ORDER BY ph.changed_at DESC LIMIT 200`,
        params,
      );
      return {
        status: 200,
        body: rows.map((r) => ({
          id: String(r.id),
          materialId: String(r.material_id),
          supplierId: String(r.supplier_id),
          oldPriceETB: r.old_price !== null && r.old_price !== undefined ? Number(r.old_price) : null,
          newPriceETB: Number(r.new_price),
          changedById: r.changed_by !== null && r.changed_by !== undefined ? String(r.changed_by) : '0',
          changedByName: String(r.changed_by_name),
          changedAt: toIsoDate(r.changed_at) ?? new Date().toISOString(),
          source: r.source === 'import' ? 'csv_import' : 'manual',
        })),
      };
    }
    if (method === 'GET' && idStr === 'stale') {
      const days = /^\d+$/.test(String(req.query.days ?? '14')) ? Math.max(1, Number(req.query.days)) : 14;
      const rows = await queryRows<RowDataPacket>(
        'SELECT mp.*, m.id AS m_id, m.category_id, m.name_en AS m_name_en, m.name_am AS m_name_am, m.brand, m.spec_en, m.spec_am, m.unit_en, m.unit_am, m.description_en, m.description_am, m.image_initials, m.status AS m_status, m.created_at AS m_created_at, m.updated_at AS m_updated_at, s.id AS s_id, s.name_en AS s_name_en, s.name_am AS s_name_am, s.description_en AS s_desc_en, s.description_am AS s_desc_am, s.category AS s_category, s.link_type, s.phone AS s_phone, s.email AS s_email, s.website AS s_website, s.address_en AS s_addr_en, s.address_am AS s_addr_am, s.linked_since, s.is_featured AS s_featured, s.status AS s_status, s.created_at AS s_created_at, s.updated_at AS s_updated_at, TIMESTAMPDIFF(DAY, mp.price_updated_at, NOW()) AS age_days FROM material_prices mp INNER JOIN materials m ON m.id = mp.material_id INNER JOIN suppliers s ON s.id = mp.supplier_id WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND s.deleted_at IS NULL AND mp.price_updated_at < (NOW() - INTERVAL ? DAY) ORDER BY age_days DESC',
        [days],
      );
      return {
        status: 200,
        body: rows.map((r) => ({
          price: mapPriceRow(r),
          material: {
            id: String(r.m_id),
            categoryId: String(r.category_id),
            name: {en: String(r.m_name_en), am: String(r.m_name_am ?? r.m_name_en)},
            brand: String(r.brand),
            spec: {en: String(r.spec_en), am: String(r.spec_am ?? r.spec_en)},
            unit: {en: String(r.unit_en), am: String(r.unit_am ?? r.unit_en)},
            description: {en: String(r.description_en ?? ''), am: String(r.description_am ?? '')},
            imageInitials: String(r.image_initials || 'MT'),
            status: String(r.m_status),
            createdAt: toIsoDate(r.m_created_at) ?? new Date().toISOString(),
            updatedAt: toIsoDate(r.m_updated_at) ?? new Date().toISOString(),
            deletedAt: null,
          },
          supplier: {
            id: String(r.s_id),
            name: {en: String(r.s_name_en), am: String(r.s_name_am ?? r.s_name_en)},
            description: {en: String(r.s_desc_en ?? ''), am: String(r.s_desc_am ?? '')},
            category: normalizeSupplierCategory(String(r.s_category)),
            linkType: String(r.link_type ?? 'supplier'),
            phone: String(r.s_phone ?? ''),
            email: String(r.s_email ?? ''),
            website: r.s_website ? String(r.s_website) : undefined,
            address: {en: String(r.s_addr_en ?? ''), am: String(r.s_addr_am ?? '')},
            since: r.linked_since ? Number(r.linked_since) : 0,
            featured: Number(r.s_featured) === 1,
            status: String(r.s_status),
            createdAt: toIsoDate(r.s_created_at) ?? new Date().toISOString(),
            updatedAt: toIsoDate(r.s_updated_at) ?? new Date().toISOString(),
            deletedAt: null,
          },
          ageDays: Number(r.age_days ?? days),
        })),
      };
    }
  }

  // Properties
  if (root === 'properties') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM properties ${where} ORDER BY is_featured DESC, listed_at DESC`);
      return {status: 200, body: await Promise.all(rows.map((r) => mapPropertyRow(r)))};
    }
    if (method === 'GET' && idStr && !sub) {
      const id = parseNumericId(idStr);
      const row = await queryOne<RowDataPacket>('SELECT * FROM properties WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await mapPropertyRow(row) : null};
    }
    if (method === 'POST' && !idStr) {
      const created = await withTransaction(async (conn) => {
        const res = await execSql(
          'INSERT INTO properties (title_en, title_am, type, status, price_etb, price_negotiable, area, city, address_en, address_am, bedrooms, bathrooms, area_sqm, plot_sqm, floors, parking, year_built, finish_level, finished_by_mhf, description_en, description_am, is_featured, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            String(b.title?.en ?? '').trim(),
            String(b.title?.am ?? '').trim(),
            ['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'].includes(String(b.type)) ? String(b.type) : 'villa',
            ['available', 'reserved', 'sold'].includes(String(b.status)) ? String(b.status) : 'available',
            Math.max(0, Number(b.priceETB ?? 0)),
            b.priceNegotiable ? 1 : 0,
            String(b.area ?? '').trim(),
            String(b.city ?? 'Addis Ababa').trim(),
            String(b.address?.en ?? '').trim(),
            String(b.address?.am ?? '').trim(),
            Number(b.bedrooms ?? 0),
            Number(b.bathrooms ?? 0),
            Number(b.areaSqm ?? 0),
            b.plotSqm !== undefined && b.plotSqm !== null ? Number(b.plotSqm) : null,
            Math.max(1, Number(b.floors ?? 1)),
            Number(b.parking ?? 0),
            Number(b.yearBuilt) || null,
            ['basic', 'standard', 'premium'].includes(String(b.finishLevel)) ? String(b.finishLevel) : 'standard',
            b.finishedByMHF ? 1 : 0,
            String(b.description?.en ?? '').trim(),
            String(b.description?.am ?? '').trim(),
            b.featured ? 1 : 0,
            uid,
            uid,
          ],
          conn,
        );
        const pid = res.insertId;
        const featEn: string[] = Array.isArray(b.features?.en) ? b.features.en : [];
        const featAm: string[] = Array.isArray(b.features?.am) ? b.features.am : [];
        for (let i = 0; i < featEn.length; i++) {
          if (String(featEn[i]).trim()) {
            await execSql(
              'INSERT INTO property_features (property_id, feature_en, feature_am, sort_order) VALUES (?, ?, ?, ?)',
              [pid, String(featEn[i]).trim(), String(featAm[i] ?? featEn[i]).trim(), i],
              conn,
            );
          }
        }
        const images: string[] = Array.isArray(b.images) ? b.images : [];
        for (let i = 0; i < images.length; i++) {
          const mid = await resolveMediaId(images[i], uid, conn);
          if (mid) {
            await execSql('INSERT IGNORE INTO property_images (property_id, media_id, sort_order) VALUES (?, ?, ?)', [pid, mid, i], conn);
          }
        }
        await logActivity(req, uid, 'create', 'properties', String(pid), `Created property ${b.title?.en ?? ''}`, conn);
        const fresh = await queryOne<RowDataPacket>('SELECT * FROM properties WHERE id = ? LIMIT 1', [pid], conn);
        return mapPropertyRow(fresh!, conn);
      });
      return {status: 201, body: created};
    }

    const id = parseNumericId(idStr);
    if (method === 'PATCH' && sub === 'status') {
      const status = ['available', 'reserved', 'sold'].includes(String(b.status)) ? String(b.status) : 'available';
      await execSql('UPDATE properties SET status = ?, updated_by = ? WHERE id = ?', [status, uid, id]);
      await logActivity(req, uid, 'update', 'properties', String(id), `Set property status to ${status}`);
      const row = await queryOne<RowDataPacket>('SELECT * FROM properties WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapPropertyRow(row!)};
    }
    if (method === 'PATCH' && !sub) {
      const updated = await withTransaction(async (conn) => {
        const sets = ['updated_by = ?'];
        const params: unknown[] = [uid];
        if (b.title) {
          sets.push('title_en = ?', 'title_am = ?');
          params.push(String(b.title.en ?? '').trim(), String(b.title.am ?? '').trim());
        }
        if (b.type !== undefined) {
          sets.push('type = ?');
          params.push(['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'].includes(String(b.type)) ? String(b.type) : 'villa');
        }
        if (b.status !== undefined) {
          sets.push('status = ?');
          params.push(['available', 'reserved', 'sold'].includes(String(b.status)) ? String(b.status) : 'available');
        }
        if (b.priceETB !== undefined) {
          sets.push('price_etb = ?');
          params.push(Math.max(0, Number(b.priceETB)));
        }
        if ('priceNegotiable' in b) {
          sets.push('price_negotiable = ?');
          params.push(b.priceNegotiable ? 1 : 0);
        }
        if (b.area !== undefined) {
          sets.push('area = ?');
          params.push(String(b.area).trim());
        }
        if (b.city !== undefined) {
          sets.push('city = ?');
          params.push(String(b.city).trim());
        }
        if (b.address) {
          sets.push('address_en = ?', 'address_am = ?');
          params.push(String(b.address.en ?? '').trim(), String(b.address.am ?? '').trim());
        }
        if (b.bedrooms !== undefined) {
          sets.push('bedrooms = ?');
          params.push(Number(b.bedrooms));
        }
        if (b.bathrooms !== undefined) {
          sets.push('bathrooms = ?');
          params.push(Number(b.bathrooms));
        }
        if (b.areaSqm !== undefined) {
          sets.push('area_sqm = ?');
          params.push(Number(b.areaSqm));
        }
        if ('plotSqm' in b) {
          sets.push('plot_sqm = ?');
          params.push(b.plotSqm !== undefined && b.plotSqm !== null ? Number(b.plotSqm) : null);
        }
        if (b.floors !== undefined) {
          sets.push('floors = ?');
          params.push(Math.max(1, Number(b.floors)));
        }
        if (b.parking !== undefined) {
          sets.push('parking = ?');
          params.push(Number(b.parking));
        }
        if (b.yearBuilt !== undefined) {
          sets.push('year_built = ?');
          params.push(Number(b.yearBuilt) || null);
        }
        if (b.finishLevel !== undefined) {
          sets.push('finish_level = ?');
          params.push(['basic', 'standard', 'premium'].includes(String(b.finishLevel)) ? String(b.finishLevel) : 'standard');
        }
        if ('finishedByMHF' in b) {
          sets.push('finished_by_mhf = ?');
          params.push(b.finishedByMHF ? 1 : 0);
        }
        if (b.description) {
          sets.push('description_en = ?', 'description_am = ?');
          params.push(String(b.description.en ?? '').trim(), String(b.description.am ?? '').trim());
        }
        if ('featured' in b) {
          sets.push('is_featured = ?');
          params.push(b.featured ? 1 : 0);
        }
        params.push(id);
        await execSql(`UPDATE properties SET ${sets.join(', ')} WHERE id = ?`, params, conn);

        if (b.features && Array.isArray(b.features.en)) {
          await execSql('DELETE FROM property_features WHERE property_id = ?', [id], conn);
          const featEn: string[] = b.features.en;
          const featAm: string[] = Array.isArray(b.features.am) ? b.features.am : [];
          for (let i = 0; i < featEn.length; i++) {
            if (String(featEn[i]).trim()) {
              await execSql(
                'INSERT INTO property_features (property_id, feature_en, feature_am, sort_order) VALUES (?, ?, ?, ?)',
                [id, String(featEn[i]).trim(), String(featAm[i] ?? featEn[i]).trim(), i],
                conn,
              );
            }
          }
        }
        if (Array.isArray(b.images)) {
          await execSql('DELETE FROM property_images WHERE property_id = ?', [id], conn);
          for (let i = 0; i < b.images.length; i++) {
            const mid = await resolveMediaId(b.images[i], uid, conn);
            if (mid) {
              await execSql('INSERT IGNORE INTO property_images (property_id, media_id, sort_order) VALUES (?, ?, ?)', [id, mid, i], conn);
            }
          }
        }
        await logActivity(req, uid, 'update', 'properties', String(id), 'Updated property', conn);
        const fresh = await queryOne<RowDataPacket>('SELECT * FROM properties WHERE id = ? LIMIT 1', [id], conn);
        return mapPropertyRow(fresh!, conn);
      });
      return {status: 200, body: updated};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE properties SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'delete', 'properties', String(id), 'Archived property');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE properties SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'properties', String(id), 'Restored property');
      const row = await queryOne<RowDataPacket>('SELECT * FROM properties WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapPropertyRow(row!)};
    }
  }

  // Ads
  if (root === 'ads') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM ads ${where} ORDER BY id DESC`);
      return {status: 200, body: await Promise.all(rows.map((r) => mapAdRow(r)))};
    }
    if (method === 'POST' && !idStr) {
      const imgId = b.image ? await resolveMediaId(String(b.image), uid) : null;
      const linkUrl = String(b.linkUrl ?? '#contact').trim();
      const res = await execSql(
        'INSERT INTO ads (title_en, title_am, text_en, text_am, image_media_id, link_url, placement, starts_at, ends_at, is_active, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          String(b.title?.en ?? '').trim(),
          String(b.title?.am ?? '').trim(),
          String(b.body?.en ?? '').trim(),
          String(b.body?.am ?? '').trim(),
          imgId,
          isSafeLinkUrl(linkUrl, false) ? linkUrl : '#contact',
          ['home_banner', 'materials_page', 'between_sections'].includes(String(b.placement)) ? String(b.placement) : 'home_banner',
          toMysqlDateTime(b.startDate),
          toMysqlDateTime(b.endDate, null, true),
          b.active !== false ? 1 : 0,
          uid,
          uid,
        ],
      );
      await logActivity(req, uid, 'create', 'ads', String(res.insertId), `Created ad ${b.title?.en ?? ''}`);
      const row = await queryOne<RowDataPacket>('SELECT * FROM ads WHERE id = ? LIMIT 1', [res.insertId]);
      return {status: 201, body: await mapAdRow(row!)};
    }
    const id = parseNumericId(idStr);
    if (method === 'PATCH' && !sub) {
      const sets = ['updated_by = ?'];
      const params: unknown[] = [uid];
      if (b.title) {
        sets.push('title_en = ?', 'title_am = ?');
        params.push(String(b.title.en ?? '').trim(), String(b.title.am ?? '').trim());
      }
      if (b.body) {
        sets.push('text_en = ?', 'text_am = ?');
        params.push(String(b.body.en ?? '').trim(), String(b.body.am ?? '').trim());
      }
      if ('image' in b) {
        sets.push('image_media_id = ?');
        params.push(b.image ? await resolveMediaId(String(b.image), uid) : null);
      }
      if (b.linkUrl !== undefined) {
        sets.push('link_url = ?');
        params.push(isSafeLinkUrl(String(b.linkUrl), false) ? String(b.linkUrl).trim() : '#contact');
      }
      if (b.placement !== undefined) {
        sets.push('placement = ?');
        params.push(['home_banner', 'materials_page', 'between_sections'].includes(String(b.placement)) ? String(b.placement) : 'home_banner');
      }
      if (b.startDate !== undefined) {
        sets.push('starts_at = ?');
        params.push(toMysqlDateTime(b.startDate));
      }
      if (b.endDate !== undefined) {
        sets.push('ends_at = ?');
        params.push(toMysqlDateTime(b.endDate, null, true));
      }
      if ('active' in b) {
        sets.push('is_active = ?');
        params.push(b.active ? 1 : 0);
      }
      params.push(id);
      await execSql(`UPDATE ads SET ${sets.join(', ')} WHERE id = ?`, params);
      await logActivity(req, uid, 'update', 'ads', String(id), 'Updated ad');
      const row = await queryOne<RowDataPacket>('SELECT * FROM ads WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapAdRow(row!)};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE ads SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'delete', 'ads', String(id), 'Archived ad');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE ads SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'ads', String(id), 'Restored ad');
      const row = await queryOne<RowDataPacket>('SELECT * FROM ads WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapAdRow(row!)};
    }
  }

  // Social Posts
  if (root === 'social-posts') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM social_posts ${where} ORDER BY sort_order ASC, id DESC`);
      return {status: 200, body: await Promise.all(rows.map((r) => mapSocialPostRow(r)))};
    }
    if (method === 'POST' && !idStr) {
      const platform = ['tiktok', 'youtube', 'facebook', 'direct'].includes(String(b.platform)) ? String(b.platform) : 'tiktok';
      const posterId = b.thumbnailUrl ? await resolveMediaId(String(b.thumbnailUrl), uid) : null;
      const res = await execSql(
        'INSERT INTO social_posts (platform, url, external_id, poster_media_id, caption_en, caption_am, is_featured, sort_order, status, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          platform,
          String(b.url ?? '').trim(),
          b.videoId ? String(b.videoId).trim() : null,
          posterId,
          String(b.caption?.en ?? '').trim(),
          String(b.caption?.am ?? '').trim(),
          b.featured ? 1 : 0,
          Number(b.sortOrder ?? 0),
          b.status === 'draft' ? 'draft' : 'published',
          uid,
          uid,
        ],
      );
      await logActivity(req, uid, 'create', 'social', String(res.insertId), 'Created social video post');
      const row = await queryOne<RowDataPacket>('SELECT * FROM social_posts WHERE id = ? LIMIT 1', [res.insertId]);
      return {status: 201, body: await mapSocialPostRow(row!)};
    }
    const id = parseNumericId(idStr);
    if (method === 'PATCH' && !sub) {
      const sets = ['updated_by = ?'];
      const params: unknown[] = [uid];
      if (b.platform !== undefined) {
        sets.push('platform = ?');
        params.push(['tiktok', 'youtube', 'facebook', 'direct'].includes(String(b.platform)) ? String(b.platform) : 'tiktok');
      }
      if (b.url !== undefined) {
        sets.push('url = ?');
        params.push(String(b.url).trim());
      }
      if ('videoId' in b) {
        sets.push('external_id = ?');
        params.push(b.videoId ? String(b.videoId).trim() : null);
      }
      if ('thumbnailUrl' in b) {
        sets.push('poster_media_id = ?');
        params.push(b.thumbnailUrl ? await resolveMediaId(String(b.thumbnailUrl), uid) : null);
      }
      if (b.caption) {
        sets.push('caption_en = ?', 'caption_am = ?');
        params.push(String(b.caption.en ?? '').trim(), String(b.caption.am ?? '').trim());
      }
      if ('featured' in b) {
        sets.push('is_featured = ?');
        params.push(b.featured ? 1 : 0);
      }
      if (b.sortOrder !== undefined) {
        sets.push('sort_order = ?');
        params.push(Number(b.sortOrder));
      }
      if (b.status !== undefined) {
        sets.push('status = ?');
        params.push(b.status === 'draft' ? 'draft' : 'published');
      }
      params.push(id);
      await execSql(`UPDATE social_posts SET ${sets.join(', ')} WHERE id = ?`, params);
      await logActivity(req, uid, 'update', 'social', String(id), 'Updated social post');
      const row = await queryOne<RowDataPacket>('SELECT * FROM social_posts WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapSocialPostRow(row!)};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE social_posts SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'delete', 'social', String(id), 'Archived social post');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE social_posts SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'social', String(id), 'Restored social post');
      const row = await queryOne<RowDataPacket>('SELECT * FROM social_posts WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: await mapSocialPostRow(row!)};
    }
  }

  // FAQs
  if (root === 'faqs') {
    if (method === 'GET' && !idStr) {
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM faqs ${where} ORDER BY sort_order ASC, id ASC`);
      return {status: 200, body: rows.map(mapFaqRow)};
    }
    if (method === 'POST' && !idStr) {
      const res = await execSql(
        'INSERT INTO faqs (category, question_en, question_am, answer_en, answer_am, highlight_en, highlight_am, action_type, sort_order, is_published, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [
          ['timelines', 'materials', 'payment'].includes(String(b.category)) ? String(b.category) : 'timelines',
          String(b.question?.en ?? '').trim(),
          String(b.question?.am ?? '').trim(),
          String(b.answer?.en ?? '').trim(),
          String(b.answer?.am ?? '').trim(),
          String(b.highlight?.en ?? '').trim(),
          String(b.highlight?.am ?? '').trim(),
          ['none', 'contact', 'materials'].includes(String(b.actionType)) ? String(b.actionType) : 'none',
          Number(b.sortOrder ?? 0),
          b.status === 'draft' ? 0 : 1,
          uid,
          uid,
        ],
      );
      await logActivity(req, uid, 'create', 'faqs', String(res.insertId), 'Created FAQ');
      const row = await queryOne<RowDataPacket>('SELECT * FROM faqs WHERE id = ? LIMIT 1', [res.insertId]);
      return {status: 201, body: mapFaqRow(row!)};
    }
    const id = parseNumericId(idStr);
    if (method === 'PATCH' && !sub) {
      const sets = ['updated_by = ?'];
      const params: unknown[] = [uid];
      if (b.category !== undefined) {
        sets.push('category = ?');
        params.push(['timelines', 'materials', 'payment'].includes(String(b.category)) ? String(b.category) : 'timelines');
      }
      if (b.question) {
        sets.push('question_en = ?', 'question_am = ?');
        params.push(String(b.question.en ?? '').trim(), String(b.question.am ?? '').trim());
      }
      if (b.answer) {
        sets.push('answer_en = ?', 'answer_am = ?');
        params.push(String(b.answer.en ?? '').trim(), String(b.answer.am ?? '').trim());
      }
      if (b.highlight) {
        sets.push('highlight_en = ?', 'highlight_am = ?');
        params.push(String(b.highlight.en ?? '').trim(), String(b.highlight.am ?? '').trim());
      }
      if (b.actionType !== undefined) {
        sets.push('action_type = ?');
        params.push(['none', 'contact', 'materials'].includes(String(b.actionType)) ? String(b.actionType) : 'none');
      }
      if (b.sortOrder !== undefined) {
        sets.push('sort_order = ?');
        params.push(Number(b.sortOrder));
      }
      if (b.status !== undefined) {
        sets.push('is_published = ?');
        params.push(b.status === 'draft' ? 0 : 1);
      }
      params.push(id);
      await execSql(`UPDATE faqs SET ${sets.join(', ')} WHERE id = ?`, params);
      await logActivity(req, uid, 'update', 'faqs', String(id), 'Updated FAQ');
      const row = await queryOne<RowDataPacket>('SELECT * FROM faqs WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: mapFaqRow(row!)};
    }
    if (method === 'DELETE' && !sub) {
      await execSql('UPDATE faqs SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'delete', 'faqs', String(id), 'Archived FAQ');
      return {status: 200, body: {ok: true}};
    }
    if (method === 'POST' && sub === 'restore') {
      await execSql('UPDATE faqs SET deleted_at = NULL, updated_by = ? WHERE id = ?', [uid, id]);
      await logActivity(req, uid, 'restore', 'faqs', String(id), 'Restored FAQ');
      const row = await queryOne<RowDataPacket>('SELECT * FROM faqs WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: mapFaqRow(row!)};
    }
  }

  // Estimator Config
  if (root === 'estimator-config') {
    const ensureEstimatorTradeItemsTable = async () => {
      try {
        await execSql(
          'CREATE TABLE IF NOT EXISTS estimator_trade_items ('
            + 'id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,'
            + 'estimator_trade_id BIGINT UNSIGNED NOT NULL,'
            + 'item_key VARCHAR(100) NOT NULL,'
            + "section_code VARCHAR(20) NOT NULL DEFAULT '',"
            + 'label_en VARCHAR(191) NOT NULL,'
            + 'label_am VARCHAR(191) NOT NULL,'
            + "unit_type VARCHAR(20) NOT NULL DEFAULT 'sqm',"
            + 'default_qty_per_100_sqm DECIMAL(10,2) NOT NULL DEFAULT 100.00,'
            + 'min_qty DECIMAL(10,2) NOT NULL DEFAULT 1.00,'
            + "pricing_mode VARCHAR(24) NOT NULL DEFAULT 'etb_range',"
            + 'material_min_per_unit DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
            + 'material_max_per_unit DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
            + 'labor_min_per_unit DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
            + 'labor_max_per_unit DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
            + 'variants_json LONGTEXT NULL,'
            + 'quality_notes_en VARCHAR(500) NULL DEFAULT NULL,'
            + 'quality_notes_am VARCHAR(500) NULL DEFAULT NULL,'
            + 'sort_order INT NOT NULL DEFAULT 1,'
            + 'is_active TINYINT(1) NOT NULL DEFAULT 1,'
            + 'created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,'
            + 'updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,'
            + 'PRIMARY KEY (id),'
            + 'UNIQUE KEY uk_eti_trade_item (estimator_trade_id, item_key),'
            + 'KEY idx_eti_trade_sort (estimator_trade_id, sort_order),'
            + 'CONSTRAINT fk_eti_trade FOREIGN KEY (estimator_trade_id) REFERENCES estimator_trades (id) ON DELETE CASCADE'
            + ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci',
        );
      } catch {
        // Ignore if database permissions prevent runtime DDL
      }
    };

    const readFullEstimator = async () => {
      const tradeRows = await queryRows<RowDataPacket>(
        'SELECT * FROM estimator_trades WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC',
      );
      let latestUpdate: string | null = null;
      const trades = [];
      for (let idx = 0; idx < tradeRows.length; idx++) {
        const r = tradeRows[idx];
        const u = String(r.updated_at ?? '');
        if (!latestUpdate || u > latestUpdate) latestUpdate = u;
        const tid = Number(r.id);
        const recRows = await queryRows<RowDataPacket>(
          'SELECT etm.material_id, etm.category_fallback, etm.units_per_sqm, m.name_en AS material_name_en, m.name_am AS material_name_am FROM estimator_trade_materials etm LEFT JOIN materials m ON m.id = etm.material_id AND m.deleted_at IS NULL WHERE etm.estimator_trade_id = ? ORDER BY etm.sort_order ASC, etm.id ASC',
          [tid],
        );

        let itemRows: RowDataPacket[] = [];
        try {
          itemRows = await queryRows<RowDataPacket>(
            'SELECT item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active FROM estimator_trade_items WHERE estimator_trade_id = ? ORDER BY sort_order ASC, id ASC',
            [tid],
          );
        } catch {
          itemRows = [];
        }

        const items = itemRows.map((it, itemIdx) => {
          let variants: unknown = undefined;
          if (it.variants_json) {
            try {
              const parsed = JSON.parse(String(it.variants_json));
              if (Array.isArray(parsed) && parsed.length > 0) variants = parsed;
            } catch {
              variants = undefined;
            }
          }
          return {
            id: String(it.item_key),
            sectionCode: String(it.section_code ?? ''),
            labelEn: String(it.label_en),
            labelAm: String(it.label_am || it.label_en),
            unitType: String(it.unit_type || 'sqm'),
            defaultQtyPer100Sqm: Number(it.default_qty_per_100_sqm ?? 0),
            minQty: Math.max(1, Number(it.min_qty ?? 1)),
            pricingMode: String(it.pricing_mode) === 'quality_quote' ? 'quality_quote' : 'etb_range',
            materialMinPerUnit: Number(it.material_min_per_unit ?? 0),
            materialMaxPerUnit: Number(it.material_max_per_unit ?? 0),
            laborMinPerUnit: Number(it.labor_min_per_unit ?? 0),
            laborMaxPerUnit: Number(it.labor_max_per_unit ?? 0),
            variants,
            qualityNotesEn: it.quality_notes_en ? String(it.quality_notes_en) : undefined,
            qualityNotesAm: it.quality_notes_am ? String(it.quality_notes_am) : undefined,
            sortOrder: Number(it.sort_order ?? itemIdx + 1),
            active: Number(it.is_active ?? 1) === 1,
          };
        });

        const sortOrder = Number(r.sort_order || idx + 1);
        trades.push({
          id: String(r.trade_key),
          numberCode: String(sortOrder).padStart(2, '0'),
          labelEn: String(r.label_en),
          labelAm: String(r.label_am || r.label_en),
          laborMinPerDay: Number(r.labor_min_per_day),
          laborMaxPerDay: Number(r.labor_max_per_day),
          baseDays: Math.max(1, Number(r.base_days)),
          crewSize: Math.max(1, Number(r.crew_size)),
          laborMinPerSqm: Number(r.labor_min_per_sqm),
          laborMaxPerSqm: Number(r.labor_max_per_sqm),
          laborBillingMode: String(r.labor_billing_mode) === 'per_sqm' ? 'per_sqm' : 'per_day',
          active: Number(r.is_active) === 1,
          sortOrder,
          materials: recRows.map((mr) => ({
            materialId: mr.material_id !== null ? String(mr.material_id) : '',
            categoryFallback: String(mr.category_fallback ?? 'cement'),
            unitsPerSqm: Number(mr.units_per_sqm),
            labelEn: String(mr.material_name_en ?? ''),
            labelAm: String(mr.material_name_am || mr.material_name_en || ''),
          })),
          items,
        });
      }

      let propertyMultipliers = defaultPropertyMultipliers();
      let tierMultipliers = defaultTierMultipliers();
      const sRows = await queryRows<RowDataPacket>(
        "SELECT setting_key, setting_value FROM settings WHERE deleted_at IS NULL AND setting_key IN ('estimator_property_multipliers', 'estimator_tier_multipliers')",
      );
      for (const sr of sRows) {
        try {
          const parsed = JSON.parse(String(sr.setting_value ?? ''));
          if (Array.isArray(parsed) && parsed.length) {
            if (sr.setting_key === 'estimator_property_multipliers') propertyMultipliers = parsed;
            if (sr.setting_key === 'estimator_tier_multipliers') tierMultipliers = parsed;
          }
        } catch {
          // ignore
        }
      }
      return {trades, propertyMultipliers, tierMultipliers, updatedAt: toIsoDate(latestUpdate) ?? new Date().toISOString()};
    };

    if (method === 'GET' && !idStr) {
      return {status: 200, body: await readFullEstimator()};
    }

    if (method === 'PUT' && !idStr) {
      const tradesInput: Array<Record<string, any>> = Array.isArray(b.trades) ? b.trades : [];
      if (!tradesInput.length) apiError(400, 'At least one estimator trade configuration is required.');

      // Ensure table exists before opening transaction (DDL causes implicit commit in MySQL)
      await ensureEstimatorTradeItemsTable();

      const validUnits = new Set(['sqm', 'meter', 'point', 'set', 'quote']);

      await withTransaction(async (conn) => {
        const savedTradeKeys: string[] = [];

        for (let idx = 0; idx < tradesInput.length; idx++) {
          const t = tradesInput[idx];
          const tradeKey = String(t.id ?? '').trim().slice(0, 100);
          const labelEn = String(t.labelEn ?? tradeKey).trim().slice(0, 160);
          const labelAm = String(t.labelAm ?? labelEn).trim().slice(0, 160) || labelEn;
          if (!tradeKey || !labelEn) apiError(400, 'Every estimator trade must have an ID and English label.');
          savedTradeKeys.push(tradeKey);

          const lMinD = Math.max(0, Number(t.laborMinPerDay ?? 600));
          const lMaxD = Math.max(lMinD, Number(t.laborMaxPerDay ?? Math.max(lMinD, 1000)));
          const baseDays = Math.max(1, Math.min(365, Math.round(Number(t.baseDays ?? 10))));
          const crewSize = Math.max(1, Math.min(50, Math.round(Number(t.crewSize ?? 3))));
          const lMinS = Math.max(0, Number(t.laborMinPerSqm ?? 500));
          const lMaxS = Math.max(lMinS, Number(t.laborMaxPerSqm ?? Math.max(lMinS, 800)));
          const lbm = t.laborBillingMode === 'per_sqm' ? 'per_sqm' : 'per_day';
          const sortOrder = t.sortOrder !== undefined ? Number(t.sortOrder) : idx + 1;
          const isActive = 'active' in t ? (t.active ? 1 : 0) : 1;

          await execSql(
            'INSERT INTO estimator_trades (trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, sort_order, is_active, deleted_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?) ON DUPLICATE KEY UPDATE label_en = VALUES(label_en), label_am = VALUES(label_am), labor_min_per_day = VALUES(labor_min_per_day), labor_max_per_day = VALUES(labor_max_per_day), base_days = VALUES(base_days), crew_size = VALUES(crew_size), labor_min_per_sqm = VALUES(labor_min_per_sqm), labor_max_per_sqm = VALUES(labor_max_per_sqm), labor_billing_mode = VALUES(labor_billing_mode), sort_order = VALUES(sort_order), is_active = VALUES(is_active), deleted_at = NULL, updated_by = VALUES(updated_by)',
            [tradeKey, labelEn, labelAm, lMinD, lMaxD, baseDays, crewSize, lMinS, lMaxS, lbm, sortOrder, isActive, uid, uid],
            conn,
          );
          const tradeRow = await queryOne<RowDataPacket>('SELECT id FROM estimator_trades WHERE trade_key = ? LIMIT 1', [tradeKey], conn);
          const tid = Number(tradeRow!.id);
          await execSql('DELETE FROM estimator_trade_materials WHERE estimator_trade_id = ?', [tid], conn);

          const recipes: Array<Record<string, any>> = Array.isArray(t.materials) ? t.materials : [];
          for (let rIdx = 0; rIdx < recipes.length; rIdx++) {
            const rec = recipes[rIdx];
            const ups = Number(rec.unitsPerSqm ?? 0);
            if (ups <= 0) continue;
            let matId: number | null = null;
            let catFallback = normalizeSupplierCategory(String(rec.categoryFallback ?? 'cement'));
            const rawMatId = String(rec.materialId ?? '').trim();
            if (/^\d+$/.test(rawMatId)) {
              const matRow = await queryOne<RowDataPacket>(
                'SELECT m.id, mc.slug AS category_slug FROM materials m INNER JOIN material_categories mc ON mc.id = m.category_id WHERE m.id = ? AND m.deleted_at IS NULL LIMIT 1',
                [Number(rawMatId)],
                conn,
              );
              if (matRow) {
                matId = Number(matRow.id);
                catFallback = String(matRow.category_slug);
              }
            }
            await execSql(
              'INSERT INTO estimator_trade_materials (estimator_trade_id, material_id, category_fallback, units_per_sqm, sort_order) VALUES (?, ?, ?, ?, ?)',
              [tid, matId, catFallback, ups, rIdx + 1],
              conn,
            );
          }

          if (Array.isArray(t.items)) {
            await execSql('DELETE FROM estimator_trade_items WHERE estimator_trade_id = ?', [tid], conn);
            const seenItemKeys = new Set<string>();
            for (let iIdx = 0; iIdx < t.items.length; iIdx++) {
              const it = t.items[iIdx];
              const rawItemKey = String(it?.id ?? `item-${iIdx + 1}`).trim().slice(0, 100);
              const itemEn = String(it?.labelEn ?? rawItemKey).trim().slice(0, 191);
              if (!rawItemKey || !itemEn || seenItemKeys.has(rawItemKey)) continue;
              seenItemKeys.add(rawItemKey);
              const itemAm = String(it?.labelAm ?? itemEn).trim().slice(0, 191) || itemEn;
              const secCode = String(it?.sectionCode ?? '').trim().slice(0, 20);
              const unitType = validUnits.has(String(it?.unitType)) ? String(it.unitType) : 'sqm';
              const defQty = Math.max(0, Number(it?.defaultQtyPer100Sqm ?? 100));
              const minQty = Math.max(1, Number(it?.minQty ?? 1));
              const pricingMode = String(it?.pricingMode) === 'quality_quote' ? 'quality_quote' : 'etb_range';
              const mMin = Math.max(0, Number(it?.materialMinPerUnit ?? 0));
              const mMax = Math.max(mMin, Number(it?.materialMaxPerUnit ?? mMin));
              const lMin = Math.max(0, Number(it?.laborMinPerUnit ?? 0));
              const lMax = Math.max(lMin, Number(it?.laborMaxPerUnit ?? lMin));
              const iSort = it?.sortOrder !== undefined ? Number(it.sortOrder) : iIdx + 1;
              const iActive = 'active' in it ? (it.active ? 1 : 0) : 1;
              const qNotesEn = it?.qualityNotesEn ? String(it.qualityNotesEn).trim().slice(0, 500) : null;
              const qNotesAm = it?.qualityNotesAm ? String(it.qualityNotesAm).trim().slice(0, 500) : null;

              let variantsJson: string | null = null;
              if (Array.isArray(it?.variants) && it.variants.length > 0) {
                const cleanVariants = it.variants
                  .filter((v: any) => Boolean(v?.id && v?.labelEn))
                  .map((v: any) => {
                    const vmMin = Math.max(0, Number(v.materialMinOverride ?? 0));
                    const vmMax = Math.max(vmMin, Number(v.materialMaxOverride ?? vmMin));
                    const vlMin = Math.max(0, Number(v.laborMinOverride ?? 0));
                    const vlMax = Math.max(vlMin, Number(v.laborMaxOverride ?? vlMin));
                    return {
                      id: String(v.id).trim().slice(0, 80),
                      labelEn: String(v.labelEn).trim().slice(0, 120),
                      labelAm: String(v.labelAm || v.labelEn).trim().slice(0, 120),
                      materialMinOverride: vmMin,
                      materialMaxOverride: vmMax,
                      laborMinOverride: vlMin,
                      laborMaxOverride: vlMax,
                    };
                  });
                if (cleanVariants.length > 0) {
                  variantsJson = JSON.stringify(cleanVariants);
                }
              }

              await execSql(
                'INSERT INTO estimator_trade_items (estimator_trade_id, item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [tid, rawItemKey, secCode, itemEn, itemAm, unitType, defQty, minQty, pricingMode, mMin, mMax, lMin, lMax, variantsJson, qNotesEn, qNotesAm, iSort, iActive],
                conn,
              );
            }
          }
        }

        if (savedTradeKeys.length > 0) {
          const placeholders = savedTradeKeys.map(() => '?').join(', ');
          await execSql(
            `UPDATE estimator_trades SET deleted_at = NOW(), is_active = 0, updated_by = ? WHERE deleted_at IS NULL AND trade_key NOT IN (${placeholders})`,
            [uid, ...savedTradeKeys],
            conn,
          );
        }

        if (Array.isArray(b.propertyMultipliers)) {
          const cleanProps = b.propertyMultipliers
            .filter((pm: any) => ['Apartment', 'Villa', 'Commercial'].includes(String(pm.id)))
            .map((pm: any) => ({
              id: String(pm.id),
              labelEn: String(pm.labelEn ?? pm.id).trim(),
              labelAm: String(pm.labelAm ?? pm.id).trim(),
              multiplier: Math.max(0.5, Math.min(5.0, Number(pm.multiplier ?? 1.0))),
            }));
          if (cleanProps.length) {
            await execSql(
              'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) VALUES ("estimator_property_multipliers", ?, "estimator", ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)',
              [JSON.stringify(cleanProps), uid, uid],
              conn,
            );
          }
        }

        if (Array.isArray(b.tierMultipliers)) {
          const cleanTiers = b.tierMultipliers
            .filter((tm: any) => ['standard', 'modern', 'executive'].includes(String(tm.id)))
            .map((tm: any) => ({
              id: String(tm.id),
              labelEn: String(tm.labelEn ?? tm.id).trim(),
              labelAm: String(tm.labelAm ?? tm.id).trim(),
              descEn: String(tm.descEn ?? '').trim(),
              descAm: String(tm.descAm ?? '').trim(),
              multiplier: Math.max(0.5, Math.min(5.0, Number(tm.multiplier ?? 1.0))),
            }));
          if (cleanTiers.length) {
            await execSql(
              'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) VALUES ("estimator_tier_multipliers", ?, "estimator", ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)',
              [JSON.stringify(cleanTiers), uid, uid],
              conn,
            );
          }
        }
        await logActivity(req, uid, 'setting', 'estimator', 'estimator-config', 'Updated estimator trades, itemized work rates, and multipliers', conn);
      });

      return {status: 200, body: await readFullEstimator()};
    }
  }

  return undefined;
}
