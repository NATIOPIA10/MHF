import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type {Request} from 'express';
import type {PoolConnection, RowDataPacket} from 'mysql2/promise';
import {execSql, queryOne, queryRows, withTransaction} from '../db';
import {
  apiError,
  canonicalizeUploadUrl,
  findLocalUploadFile,
  formatPublicMediaUrl,
  formatPublicUser,
  getClientIp,
  getUploadsDir,
  isSafeLinkUrl,
  isValidStoredMediaRef,
  parseNumericId,
  persistMediaBlob,
  resolveMediaId,
  storeBase64ImageUpload,
  toIsoDate,
  validatePasswordStrength,
} from '../helpers';
import {logActivity, requireAuth, requireRole, type SessionPayload, verifyCsrfToken} from '../session';

async function hydrateInquiry(row: RowDataPacket, conn?: PoolConnection) {
  const id = Number(row.id);
  const tradeRows = await queryRows<RowDataPacket>(
    'SELECT trade FROM inquiry_trades WHERE inquiry_id = ? ORDER BY id ASC',
    [id],
    conn,
  );
  const noteRows = await queryRows<RowDataPacket>(
    'SELECT n.id, n.user_id, COALESCE(u.name, "Admin") AS author_name, n.note, n.created_at FROM inquiry_notes n LEFT JOIN users u ON u.id = n.user_id WHERE n.inquiry_id = ? ORDER BY n.created_at ASC',
    [id],
    conn,
  );

  let materialName: string | null = null;
  if (row.material_id !== null && row.material_id !== undefined) {
    const m = await queryOne<RowDataPacket>('SELECT name_en FROM materials WHERE id = ? LIMIT 1', [Number(row.material_id)], conn);
    materialName = m ? String(m.name_en) : null;
  }

  let supplierName: string | null = null;
  if (row.supplier_id !== null && row.supplier_id !== undefined) {
    const s = await queryOne<RowDataPacket>('SELECT name_en FROM suppliers WHERE id = ? LIMIT 1', [Number(row.supplier_id)], conn);
    supplierName = s ? String(s.name_en) : null;
  }

  let propertyTitle: string | null = null;
  if (row.property_id !== null && row.property_id !== undefined) {
    const p = await queryOne<RowDataPacket>('SELECT title_en FROM properties WHERE id = ? LIMIT 1', [Number(row.property_id)], conn);
    propertyTitle = p ? String(p.title_en) : null;
  }

  return {
    id: String(row.id),
    referenceCode: String(row.reference_code),
    type: String(row.type),
    status: String(row.status),
    read: Number(row.is_read) === 1,
    customerName: String(row.customer_name),
    phone: String(row.phone),
    email: String(row.email ?? ''),
    siteLocation: row.site_location !== null && row.site_location !== undefined ? String(row.site_location) : null,
    trades: tradeRows.map((t) => String(t.trade)),
    propertyType: String(row.property_type ?? ''),
    propertyCategory:
      row.property_category !== null && row.property_category !== undefined ? String(row.property_category) : null,
    areaSqm: row.area_sqm !== null && row.area_sqm !== undefined ? String(row.area_sqm) : null,
    desiredStyle: row.desired_style !== null && row.desired_style !== undefined ? String(row.desired_style) : null,
    message: String(row.message),
    materialId: row.material_id !== null && row.material_id !== undefined ? String(row.material_id) : null,
    materialName,
    supplierId: row.supplier_id !== null && row.supplier_id !== undefined ? String(row.supplier_id) : null,
    supplierName,
    quotedPriceETB: row.quoted_price !== null && row.quoted_price !== undefined ? Number(row.quoted_price) : null,
    propertyId: row.property_id !== null && row.property_id !== undefined ? String(row.property_id) : null,
    propertyTitle,
    notes: noteRows.map((n) => ({
      id: String(n.id),
      authorId: n.user_id !== null && n.user_id !== undefined ? String(n.user_id) : '0',
      authorName: String(n.author_name),
      text: String(n.note),
      createdAt: toIsoDate(n.created_at) ?? new Date().toISOString(),
    })),
    createdAt: toIsoDate(row.created_at) ?? new Date().toISOString(),
    updatedAt: toIsoDate(row.updated_at) ?? new Date().toISOString(),
    deletedAt: toIsoDate(row.deleted_at),
  };
}

async function enforcePublicInquiryRateLimit(ip: string) {
  const rateKey = `inquiry:${ip}`;
  const row = await queryOne<RowDataPacket>('SELECT id, hits, window_start FROM rate_limits WHERE rate_key = ? LIMIT 1', [rateKey]);
  if (!row) {
    await execSql('INSERT INTO rate_limits (rate_key, hits, window_start) VALUES (?, 1, NOW())', [rateKey]);
    return;
  }
  const win = new Date(String(row.window_start).replace(' ', 'T') + 'Z').getTime() || 0;
  if (Date.now() - win > 3600_000) {
    await execSql('UPDATE rate_limits SET hits = 1, window_start = NOW() WHERE id = ?', [Number(row.id)]);
    return;
  }
  if (Number(row.hits) >= 10) {
    apiError(429, 'Too many inquiry submissions from this IP. Please try again shortly.');
  }
  await execSql('UPDATE rate_limits SET hits = hits + 1 WHERE id = ?', [Number(row.id)]);
}

async function generateReferenceCode(conn: PoolConnection): Promise<string> {
  const year = new Date().getUTCFullYear();
  const prefix = `MF-${year}-`;
  const last = await queryOne<RowDataPacket>(
    'SELECT reference_code FROM inquiries WHERE reference_code LIKE ? ORDER BY id DESC LIMIT 1 FOR UPDATE',
    [`${prefix}%`],
    conn,
  );
  let nextNum = 1;
  if (last?.reference_code) {
    const m = String(last.reference_code).match(/^MF-\d{4}-(\d+)$/);
    if (m) nextNum = Number(m[1]) + 1;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

async function loadSiteSettingsPayload() {
  const rows = await queryRows<RowDataPacket>('SELECT setting_key, setting_value, updated_at FROM settings WHERE deleted_at IS NULL');
  const map: Record<string, string> = {};
  let latestUpdate: string | null = null;
  for (const r of rows) {
    map[String(r.setting_key)] = String(r.setting_value ?? '');
    const u = String(r.updated_at ?? '');
    if (!latestUpdate || u > latestUpdate) latestUpdate = u;
  }

  const profile =
    (await queryOne<RowDataPacket>('SELECT * FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1')) ??
    ({} as RowDataPacket);
  const teamRows = await queryRows<RowDataPacket>(
    'SELECT t.*, m.stored_name AS photo_path FROM team_members t LEFT JOIN media m ON m.id = t.photo_id AND m.deleted_at IS NULL WHERE t.deleted_at IS NULL ORDER BY t.sort_order ASC, t.id ASC',
  );

  const socialLinks = ['tiktok', 'youtube', 'facebook', 'telegram', 'instagram'].map((p) => ({
    id: p,
    enabled: (map[`social_${p}_enabled`] ?? '0') === '1',
    url: map[`social_${p}_url`] ?? '',
  }));

  const team = teamRows.map((t) => ({
    id: String(t.id),
    name: {en: String(t.name), am: String(t.name)},
    role: {en: String(t.role_en), am: String(t.role_am ?? t.role_en)},
    photo: formatPublicMediaUrl(String(t.photo_path ?? '')),
  }));

  const storyEn = String(profile.story_en ?? '');
  const ecMatch = storyEn.match(/\b(19|20)\d{2}\s*E\.C\./i);

  return {
    phone: map.contact_phone ?? '',
    email: map.contact_email ?? '',
    address: {
      en: map.office_address_en ?? 'Addis Ababa, Ethiopia',
      am: map.office_address_am ?? 'አዲስ አበባ፣ ኢትዮጵያ',
    },
    workingHours: {
      en: map.working_hours_en ?? '',
      am: map.working_hours_am ?? '',
    },
    heroHeadline: {
      en: map.hero_headline_en ?? 'Modern Home Finishing',
      am: map.hero_headline_am ?? 'ሞደርን ሆም ፊኒሺንግ',
    },
    heroSubtitle: {
      en: map.hero_subtitle_en ?? '',
      am: map.hero_subtitle_am ?? '',
    },
    licenseName:
      map.license_name ??
      (storyEn.toLowerCase().includes('tilahun building contractor') ? 'TILAHUN BUILDING CONTRACTOR' : ''),
    establishedEc: map.established_ec ?? (ecMatch ? ecMatch[0].replace(/\s+/g, ' ').trim().toUpperCase() : ''),
    logo: formatPublicMediaUrl(map.brand_logo ?? ''),
    pageVisibility: {
      properties: (map.page_properties_enabled ?? '1') !== '0',
      materials: (map.page_materials_enabled ?? '1') !== '0',
      partners: (map.page_partners_enabled ?? '1') !== '0',
    },
    socialLinks,
    companyProfile: {
      story: {en: storyEn, am: String(profile.story_am ?? '')},
      mission: {en: String(profile.mission_en ?? ''), am: String(profile.mission_am ?? '')},
      vision: {en: String(profile.vision_en ?? ''), am: String(profile.vision_am ?? '')},
      yearsExperience: Number(profile.years_experience ?? 0),
      stats: [
        {id: 'projects', value: String(profile.projects_completed ?? 0), label: {en: 'Projects Completed', am: 'የተጠናቀቁ ፕሮጀክቶች'}},
        {id: 'clients', value: String(profile.happy_clients ?? 0), label: {en: 'Happy Clients', am: 'ደስተኛ ደንበኞች'}},
      ],
      team,
      values: [
        {
          id: 'quality',
          title: {en: map.value_quality_title_en ?? 'High Quality', am: map.value_quality_title_am ?? 'ከፍተኛ ጥራት'},
          description: {
            en: map.value_quality_desc_en ?? 'We deliver all our work with great care, ensuring that high quality standards are maintained.',
            am: map.value_quality_desc_am ?? 'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
          },
        },
        {
          id: 'punctuality',
          title: {en: map.value_punctuality_title_en ?? 'Punctuality', am: map.value_punctuality_title_am ?? 'ሰዓት አክባሪነት'},
          description: {
            en: map.value_punctuality_desc_en ?? 'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.',
            am: map.value_punctuality_desc_am ?? 'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
          },
        },
      ],
      trackRecord: {
        en: map.track_record_en ?? 'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.',
        am: map.track_record_am ?? 'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።',
      },
      realEstateProjects: map.real_estate_projects ?? 'Trakon Real Estate, Noh Real Estate, Reality Real Estate, Palm Real Estate, Hosea Real Estate',
      addisAreas: map.addis_areas ?? 'Lebu, Jemo, Likanda, Bulbula, Bole, Gerji, Ayat, Haile Garment, Enkulal Fabrika, Piazza, Arat Kilo, Alem Bank, Legetafo',
      regionalCities: map.regional_cities ?? 'Adama, Ambo, Welenchiti, Harar, Dire Dawa',
    },
    notifications: {
      alertRecipientEmail: map.alert_recipient_email ?? '',
      fromMailboxName: map.alert_from_name ?? 'Modern Home Finishing',
    },
    updatedAt: toIsoDate(latestUpdate) ?? new Date().toISOString(),
  };
}

export async function handleAdminOpsRoute(
  req: Request,
  method: string,
  segments: string[],
  session: SessionPayload,
) {
  const root = segments[0] ?? '';

  // Dashboard
  if (root === 'dashboard' && method === 'GET') {
    await requireAuth(session);
    const rawDays = String(req.query.staleDays ?? '14');
    const staleDays = /^\d+$/.test(rawDays) ? Math.max(1, Math.min(365, Number(rawDays))) : 14;

    const inqRow =
      (await queryOne<RowDataPacket>(
        "SELECT COUNT(*) AS total_count, SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_count, SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread_count, SUM(CASE WHEN status = 'new' AND created_at < (NOW() - INTERVAL 24 HOUR) THEN 1 ELSE 0 END) AS over24h_count, SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS contacted_count, SUM(CASE WHEN status = 'quoted' THEN 1 ELSE 0 END) AS quoted_count, SUM(CASE WHEN status = 'won' THEN 1 ELSE 0 END) AS won_count, SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed_count, SUM(CASE WHEN type = 'quote' THEN 1 ELSE 0 END) AS type_quote, SUM(CASE WHEN type = 'property' THEN 1 ELSE 0 END) AS type_property, SUM(CASE WHEN type = 'material_price' THEN 1 ELSE 0 END) AS type_material_price, SUM(CASE WHEN type = 'general' THEN 1 ELSE 0 END) AS type_general FROM inquiries WHERE deleted_at IS NULL",
      )) ?? ({} as RowDataPacket);

    const propRow =
      (await queryOne<RowDataPacket>(
        "SELECT SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available_count, SUM(CASE WHEN status = 'reserved' THEN 1 ELSE 0 END) AS reserved_count, SUM(CASE WHEN status = 'sold' THEN 1 ELSE 0 END) AS sold_count, COALESCE(SUM(CASE WHEN status IN ('available', 'reserved') THEN price_etb ELSE 0 END), 0) AS active_portfolio_etb FROM properties WHERE deleted_at IS NULL",
      )) ?? ({} as RowDataPacket);

    const projRow =
      (await queryOne<RowDataPacket>(
        "SELECT SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS pub_count, SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft_count FROM projects WHERE deleted_at IS NULL",
      )) ?? ({} as RowDataPacket);

    const [matsC, pricesC, supC, partC, socC, staleC, adsC, cpRow] = await Promise.all([
      queryOne<RowDataPacket>("SELECT COUNT(*) AS cnt FROM materials WHERE deleted_at IS NULL AND status = 'published'"),
      queryOne<RowDataPacket>('SELECT COUNT(*) AS cnt FROM material_prices mp INNER JOIN materials m ON m.id = mp.material_id INNER JOIN suppliers s ON s.id = mp.supplier_id WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND s.deleted_at IS NULL'),
      queryOne<RowDataPacket>("SELECT COUNT(*) AS cnt FROM suppliers WHERE deleted_at IS NULL AND status = 'published'"),
      queryOne<RowDataPacket>("SELECT COUNT(*) AS cnt FROM partners WHERE deleted_at IS NULL AND status = 'published'"),
      queryOne<RowDataPacket>("SELECT COUNT(*) AS cnt FROM social_posts WHERE deleted_at IS NULL AND status = 'published'"),
      queryOne<RowDataPacket>(
        'SELECT COUNT(*) AS cnt FROM material_prices mp INNER JOIN materials m ON m.id = mp.material_id INNER JOIN suppliers s ON s.id = mp.supplier_id WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND s.deleted_at IS NULL AND mp.price_updated_at < (NOW() - INTERVAL ? DAY)',
        [staleDays],
      ),
      queryOne<RowDataPacket>('SELECT COUNT(*) AS cnt FROM v_active_ads'),
      queryOne<RowDataPacket>('SELECT years_experience, projects_completed, happy_clients FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1'),
    ]);

    const weekLabels: Record<number, string> = {5: 'W-5', 4: 'W-4', 3: 'W-3', 2: 'W-2', 1: 'Last wk', 0: 'This wk'};
    const weeklyInquiries = [];
    for (let w = 5; w >= 0; w--) {
      const wr = await queryOne<RowDataPacket>(
        'SELECT COUNT(*) AS cnt FROM inquiries WHERE deleted_at IS NULL AND DATE(created_at) BETWEEN DATE_SUB(CURDATE(), INTERVAL ? DAY) AND DATE_SUB(CURDATE(), INTERVAL ? DAY)',
        [w * 7 + 6, w * 7],
      );
      weeklyInquiries.push({label: weekLabels[w], count: Number(wr?.cnt ?? 0)});
    }

    const dailyInquiries = [];
    for (let i = 6; i >= 0; i--) {
      const dr = await queryOne<RowDataPacket>(
        'SELECT DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL ? DAY), "%b %e") AS lbl, COUNT(*) AS cnt FROM inquiries WHERE deleted_at IS NULL AND DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL ? DAY)',
        [i, i],
      );
      dailyInquiries.push({label: String(dr?.lbl ?? ''), count: Number(dr?.cnt ?? 0)});
    }

    const latestRows = await queryRows<RowDataPacket>('SELECT * FROM inquiries WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 5');
    const latestInquiries = await Promise.all(latestRows.map((r) => hydrateInquiry(r)));

    const actRows = await queryRows<RowDataPacket>(
      'SELECT a.*, COALESCE(u.name, "System") AS actor_name, COALESCE(u.role, "editor") AS actor_role FROM activity_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 8',
    );
    const recentActivity = actRows.map((a) => ({
      id: String(a.id),
      actorId: a.user_id !== null && a.user_id !== undefined ? String(a.user_id) : '0',
      actorName: String(a.actor_name),
      actorRole: String(a.actor_role),
      action: a.action === 'setting' ? 'setting_change' : String(a.action),
      module: String(a.module),
      targetId: String(a.record_id ?? ''),
      summary: String(a.summary),
      createdAt: toIsoDate(a.created_at) ?? new Date().toISOString(),
    }));

    const avail = Number(propRow.available_count ?? 0);
    const resv = Number(propRow.reserved_count ?? 0);
    const sold = Number(propRow.sold_count ?? 0);

    return {
      status: 200,
      body: {
        newInquiriesCount: Number(inqRow.new_count ?? 0),
        unreadInquiriesCount: Number(inqRow.unread_count ?? 0),
        unansweredOver24hCount: Number(inqRow.over24h_count ?? 0),
        totalInquiriesCount: Number(inqRow.total_count ?? 0),
        inquiriesByStatus: {
          new: Number(inqRow.new_count ?? 0),
          contacted: Number(inqRow.contacted_count ?? 0),
          quoted: Number(inqRow.quoted_count ?? 0),
          won: Number(inqRow.won_count ?? 0),
          closed: Number(inqRow.closed_count ?? 0),
        },
        inquiriesByType: {
          quote: Number(inqRow.type_quote ?? 0),
          property: Number(inqRow.type_property ?? 0),
          material_price: Number(inqRow.type_material_price ?? 0),
          general: Number(inqRow.type_general ?? 0),
        },
        activeListingsCount: avail + resv,
        availablePropertiesCount: avail,
        reservedPropertiesCount: resv,
        soldPropertiesCount: sold,
        activePropertyPortfolioETB: Number(propRow.active_portfolio_etb ?? 0),
        publishedProjectsCount: Number(projRow.pub_count ?? 0),
        draftProjectsCount: Number(projRow.draft_count ?? 0),
        publishedMaterialsCount: Number(matsC?.cnt ?? 0),
        activePricesCount: Number(pricesC?.cnt ?? 0),
        stalePricesCount: Number(staleC?.cnt ?? 0),
        publishedSuppliersCount: Number(supC?.cnt ?? 0),
        publishedPartnersCount: Number(partC?.cnt ?? 0),
        publishedSocialPostsCount: Number(socC?.cnt ?? 0),
        activeAdsCount: Number(adsC?.cnt ?? 0),
        companyStats: {
          yearsExperience: Number(cpRow?.years_experience ?? 0),
          projectsCompleted: Number(cpRow?.projects_completed ?? 0),
          happyClients: Number(cpRow?.happy_clients ?? 0),
        },
        weeklyInquiries,
        dailyInquiries,
        latestInquiries,
        recentActivity,
        generatedAt: new Date().toISOString(),
      },
    };
  }

  // Inquiries
  if (root === 'inquiries') {
    const idStr = segments[1] ?? null;
    const subAction = segments[2] ?? null;

    if (method === 'GET' && !idStr) {
      await requireAuth(session);
      const includeDeleted = String(req.query.includeDeleted ?? '0') === '1';
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(`SELECT * FROM inquiries ${where} ORDER BY created_at DESC`);
      return {status: 200, body: await Promise.all(rows.map((r) => hydrateInquiry(r)))};
    }

    if (method === 'GET' && idStr && !subAction) {
      await requireAuth(session);
      const id = parseNumericId(idStr);
      const row = await queryOne<RowDataPacket>('SELECT * FROM inquiries WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await hydrateInquiry(row) : null};
    }

    if (method === 'POST' && !idStr) {
      let actorId: number | null = null;
      if (session.userId) {
        verifyCsrfToken(req, session);
        const actor = await requireAuth(session);
        actorId = Number(actor.id);
      } else {
        await enforcePublicInquiryRateLimit(getClientIp(req));
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const customerName = String(body.customerName ?? '').trim();
      const phone = String(body.phone ?? '').trim();
      const email = String(body.email ?? '').trim();
      const message = String(body.message ?? '').trim();
      const rawType = String(body.type ?? 'quote');
      const type = ['quote', 'material_price', 'property', 'general'].includes(rawType) ? rawType : 'quote';

      if (!customerName || !phone) apiError(400, 'Customer name and phone number are required.');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) apiError(400, 'Please enter a valid email address.');

      const trades = Array.isArray(body.trades) ? body.trades : [];
      const materialId = /^\d+$/.test(String(body.materialId ?? '')) ? Number(body.materialId) : null;
      const supplierId = /^\d+$/.test(String(body.supplierId ?? '')) ? Number(body.supplierId) : null;
      const propertyId = /^\d+$/.test(String(body.propertyId ?? '')) ? Number(body.propertyId) : null;
      const quotedPrice =
        body.quotedPriceETB !== undefined && body.quotedPriceETB !== null && !Number.isNaN(Number(body.quotedPriceETB))
          ? Number(body.quotedPriceETB)
          : null;

      const created = await withTransaction(async (conn) => {
        const refCode = await generateReferenceCode(conn);
        const uaHash = crypto
          .createHash('sha256')
          .update(String(req.headers['user-agent'] ?? ''))
          .digest('hex');

        const res = await execSql(
          'INSERT INTO inquiries (reference_code, type, status, is_read, customer_name, phone, email, site_location, property_type, property_category, area_sqm, desired_style, message, material_id, supplier_id, quoted_price, property_id, source_page, ip_address, user_agent_hash, created_by, updated_by) VALUES (?, ?, "new", 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            refCode,
            type,
            customerName.slice(0, 160),
            phone.slice(0, 40),
            email ? email.slice(0, 191) : null,
            body.siteLocation ? String(body.siteLocation).trim().slice(0, 191) || null : null,
            body.propertyType ? String(body.propertyType).trim().slice(0, 80) : null,
            body.propertyCategory ? String(body.propertyCategory).trim().slice(0, 40) || null : null,
            body.areaSqm ? String(body.areaSqm).trim().slice(0, 40) : null,
            body.desiredStyle ? String(body.desiredStyle).trim().slice(0, 60) || null : null,
            message || 'Quote inquiry submitted via website.',
            materialId,
            supplierId,
            quotedPrice,
            propertyId,
            body.sourcePage ? String(body.sourcePage).slice(0, 191) : null,
            getClientIp(req),
            uaHash,
            actorId,
            actorId,
          ],
          conn,
        );
        const newId = res.insertId;
        for (const t of trades) {
          const clean = String(t).trim();
          if (clean) {
            await execSql('INSERT IGNORE INTO inquiry_trades (inquiry_id, trade) VALUES (?, ?)', [newId, clean.slice(0, 80)], conn);
          }
        }
        if (actorId !== null) {
          await logActivity(req, actorId, 'create', 'inquiries', String(newId), `Created inquiry ${refCode}`, conn);
        }
        const row = await queryOne<RowDataPacket>('SELECT * FROM inquiries WHERE id = ? LIMIT 1', [newId], conn);
        return hydrateInquiry(row!, conn);
      });

      return {status: 201, body: created};
    }

    const actor = await requireAuth(session);
    const id = parseNumericId(idStr);
    const body = (req.body ?? {}) as Record<string, unknown>;

    if (method === 'PATCH' && subAction === 'status') {
      const status = String(body.status ?? '');
      if (!['new', 'contacted', 'quoted', 'won', 'closed'].includes(status)) apiError(400, 'Invalid inquiry status.');
      await execSql('UPDATE inquiries SET status = ?, updated_by = ? WHERE id = ?', [status, Number(actor.id), id]);
      await logActivity(req, Number(actor.id), 'update', 'inquiries', String(id), `Changed inquiry status to ${status}`);
      const row = await queryOne<RowDataPacket>('SELECT * FROM inquiries WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await hydrateInquiry(row) : null};
    }

    if (method === 'PATCH' && subAction === 'read') {
      const read = body.read ? 1 : 0;
      await execSql('UPDATE inquiries SET is_read = ?, updated_by = ? WHERE id = ?', [read, Number(actor.id), id]);
      const row = await queryOne<RowDataPacket>('SELECT * FROM inquiries WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await hydrateInquiry(row) : null};
    }

    if (method === 'POST' && subAction === 'notes') {
      const text = String(body.text ?? '').trim();
      if (!text) apiError(400, 'Note text is required.');
      await execSql('INSERT INTO inquiry_notes (inquiry_id, user_id, note) VALUES (?, ?, ?)', [id, Number(actor.id), text]);
      await logActivity(req, Number(actor.id), 'update', 'inquiries', String(id), 'Added inquiry note');
      const row = await queryOne<RowDataPacket>('SELECT * FROM inquiries WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await hydrateInquiry(row) : null};
    }

    if (method === 'DELETE' && !subAction) {
      await execSql('UPDATE inquiries SET deleted_at = NOW(), updated_by = ? WHERE id = ?', [Number(actor.id), id]);
      await logActivity(req, Number(actor.id), 'delete', 'inquiries', String(id), 'Archived inquiry');
      return {status: 200, body: {ok: true}};
    }

    if (method === 'POST' && subAction === 'restore') {
      await execSql('UPDATE inquiries SET deleted_at = NULL, updated_by = ? WHERE id = ?', [Number(actor.id), id]);
      await logActivity(req, Number(actor.id), 'restore', 'inquiries', String(id), 'Restored archived inquiry');
      const row = await queryOne<RowDataPacket>('SELECT * FROM inquiries WHERE id = ? LIMIT 1', [id]);
      return {status: 200, body: row ? await hydrateInquiry(row) : null};
    }

    if (method === 'DELETE' && subAction === 'hard') {
      requireRole(actor, 'owner');
      await execSql('DELETE FROM inquiries WHERE id = ?', [id]);
      await logActivity(req, Number(actor.id), 'delete', 'inquiries', String(id), 'Permanently deleted inquiry');
      return {status: 200, body: {ok: true}};
    }
  }

  // Notifications
  if (root === 'notifications') {
    const actor = await requireAuth(session);
    if (method === 'GET' && !segments[1]) {
      const fromRow = await queryOne<RowDataPacket>(
        "SELECT setting_value FROM settings WHERE setting_key = 'alert_from_name' AND deleted_at IS NULL LIMIT 1",
      );
      const fromName = String(fromRow?.setting_value ?? 'Modern Home Finishing');
      const rows = await queryRows<RowDataPacket>('SELECT * FROM notification_log ORDER BY created_at DESC LIMIT 100');
      return {
        status: 200,
        body: rows.map((r) => ({
          id: String(r.id),
          to: String(r.to_email),
          fromName,
          subject: String(r.subject),
          sentAt: toIsoDate(r.created_at) ?? new Date().toISOString(),
          status: r.status === 'failed' ? 'Failed' : 'Sent',
          inquiryId: r.inquiry_id !== null && r.inquiry_id !== undefined ? String(r.inquiry_id) : undefined,
          simulated: true,
        })),
      };
    }
    if (method === 'POST' && segments[1] === 'test') {
      const toRow = await queryOne<RowDataPacket>(
        "SELECT setting_value FROM settings WHERE setting_key = 'alert_recipient_email' AND deleted_at IS NULL LIMIT 1",
      );
      const fromRow = await queryOne<RowDataPacket>(
        "SELECT setting_value FROM settings WHERE setting_key = 'alert_from_name' AND deleted_at IS NULL LIMIT 1",
      );
      const toEmail = String(toRow?.setting_value ?? actor.email);
      const fromName = String(fromRow?.setting_value ?? 'Modern Home Finishing');
      const subject = 'MHF Test Notification Alert';
      const res = await execSql(
        'INSERT INTO notification_log (inquiry_id, to_email, subject, status) VALUES (NULL, ?, ?, "sent")',
        [toEmail, subject],
      );
      await logActivity(req, Number(actor.id), 'setting', 'notifications', String(res.insertId), `Logged test notification to ${toEmail}`);
      return {
        status: 201,
        body: {
          id: String(res.insertId),
          to: toEmail,
          fromName,
          subject,
          sentAt: new Date().toISOString(),
          status: 'Sent',
          simulated: true,
        },
      };
    }
  }

  // Activity Log
  if (root === 'activity' && method === 'GET') {
    const actor = await requireAuth(session);
    requireRole(actor, 'owner');
    const rows = await queryRows<RowDataPacket>(
      'SELECT a.*, COALESCE(u.name, "System") AS actor_name, COALESCE(u.role, "editor") AS actor_role FROM activity_log a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 200',
    );
    return {
      status: 200,
      body: rows.map((a) => ({
        id: String(a.id),
        actorId: a.user_id !== null && a.user_id !== undefined ? String(a.user_id) : '0',
        actorName: String(a.actor_name),
        actorRole: String(a.actor_role),
        action: a.action === 'setting' ? 'setting_change' : String(a.action),
        module: String(a.module),
        targetId: String(a.record_id ?? ''),
        summary: String(a.summary),
        createdAt: toIsoDate(a.created_at) ?? new Date().toISOString(),
      })),
    };
  }

  // Settings
  if (root === 'settings') {
    const actor = await requireAuth(session);
    requireRole(actor, 'owner');
    if (method === 'GET') {
      return {status: 200, body: await loadSiteSettingsPayload()};
    }
    if (method === 'PUT') {
      const body = (req.body ?? {}) as Record<string, any>;
      const kvUpdates: Record<string, [string, string]> = {};
      if (body.phone !== undefined) kvUpdates.contact_phone = [String(body.phone), 'contact'];
      if (body.email !== undefined) kvUpdates.contact_email = [String(body.email), 'contact'];
      if (body.address?.en !== undefined) kvUpdates.office_address_en = [String(body.address.en), 'contact'];
      if (body.address?.am !== undefined) kvUpdates.office_address_am = [String(body.address.am), 'contact'];
      if (body.workingHours?.en !== undefined) kvUpdates.working_hours_en = [String(body.workingHours.en), 'contact'];
      if (body.workingHours?.am !== undefined) kvUpdates.working_hours_am = [String(body.workingHours.am), 'contact'];
      if (body.heroHeadline?.en !== undefined) kvUpdates.hero_headline_en = [String(body.heroHeadline.en), 'hero'];
      if (body.heroHeadline?.am !== undefined) kvUpdates.hero_headline_am = [String(body.heroHeadline.am), 'hero'];
      if (body.heroSubtitle?.en !== undefined) kvUpdates.hero_subtitle_en = [String(body.heroSubtitle.en), 'hero'];
      if (body.heroSubtitle?.am !== undefined) kvUpdates.hero_subtitle_am = [String(body.heroSubtitle.am), 'hero'];
      if ('licenseName' in body) kvUpdates.license_name = [String(body.licenseName ?? '').trim(), 'general'];
      if ('establishedEc' in body) kvUpdates.established_ec = [String(body.establishedEc ?? '').trim(), 'general'];
      if ('logo' in body) {
        const rawLogo = String(body.logo ?? '').trim();
        if (!rawLogo) {
          kvUpdates.brand_logo = ['', 'hero'];
        } else if (rawLogo.toLowerCase().startsWith('data:image/')) {
          const uploaded = storeBase64ImageUpload(rawLogo);
          await persistMediaBlob(uploaded.stored, uploaded.mime, uploaded.binary);
          kvUpdates.brand_logo = [uploaded.stored, 'hero'];
        } else {
          const canonLogo = canonicalizeUploadUrl(rawLogo);
          if (rawLogo.toLowerCase().startsWith('data:') || !isSafeLinkUrl(canonLogo, false)) {
            apiError(400, 'Brand logo must be a valid uploaded image or safe URL.');
          }
          kvUpdates.brand_logo = [canonLogo, 'hero'];
        }
      }
      if (body.pageVisibility && typeof body.pageVisibility === 'object') {
        const pv = body.pageVisibility as Record<string, unknown>;
        if ('properties' in pv) kvUpdates.page_properties_enabled = [pv.properties ? '1' : '0', 'pages'];
        if ('materials' in pv) kvUpdates.page_materials_enabled = [pv.materials ? '1' : '0', 'pages'];
        if ('partners' in pv) kvUpdates.page_partners_enabled = [pv.partners ? '1' : '0', 'pages'];
      }
      if (body.notifications?.alertRecipientEmail !== undefined) {
        kvUpdates.alert_recipient_email = [String(body.notifications.alertRecipientEmail), 'notifications'];
      }
      if (body.notifications?.fromMailboxName !== undefined) {
        kvUpdates.alert_from_name = [String(body.notifications.fromMailboxName), 'notifications'];
      }
      if (Array.isArray(body.socialLinks)) {
        for (const sl of body.socialLinks) {
          const sid = String(sl.id ?? '');
          if (['tiktok', 'youtube', 'facebook', 'telegram', 'instagram'].includes(sid)) {
            const url = String(sl.url ?? '').trim();
            if (url && !isSafeLinkUrl(url, true)) apiError(400, `Invalid social link URL for ${sid}.`);
            kvUpdates[`social_${sid}_url`] = [url, 'social'];
            kvUpdates[`social_${sid}_enabled`] = [sl.enabled ? '1' : '0', 'social'];
          }
        }
      }

      await withTransaction(async (conn) => {
        const uid = Number(actor.id);
        for (const [k, [val, grp]] of Object.entries(kvUpdates)) {
          await execSql(
            'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) VALUES (?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)',
            [k, val, grp, uid, uid],
            conn,
          );
        }

        if (body.companyProfile && typeof body.companyProfile === 'object') {
          const cp = body.companyProfile;
          await execSql(
            'UPDATE company_profile SET story_en = ?, story_am = ?, mission_en = ?, mission_am = ?, vision_en = ?, vision_am = ?, years_experience = ?, updated_by = ? WHERE id = 1',
            [
              String(cp.story?.en ?? ''),
              String(cp.story?.am ?? ''),
              String(cp.mission?.en ?? ''),
              String(cp.mission?.am ?? ''),
              String(cp.vision?.en ?? ''),
              String(cp.vision?.am ?? ''),
              Math.max(0, Number(cp.yearsExperience ?? 0) || 0),
              uid,
            ],
            conn,
          );
          if (Array.isArray(cp.values)) {
            for (const v of cp.values) {
              const vid = String(v.id ?? '');
              if (vid !== 'quality' && vid !== 'punctuality') continue;
              const pairs: Record<string, string> = {
                [`value_${vid}_title_en`]: String(v.title?.en ?? '').trim(),
                [`value_${vid}_title_am`]: String(v.title?.am ?? '').trim(),
                [`value_${vid}_desc_en`]: String(v.description?.en ?? '').trim(),
                [`value_${vid}_desc_am`]: String(v.description?.am ?? '').trim(),
              };
              for (const [vk, vv] of Object.entries(pairs)) {
                await execSql(
                  'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) VALUES (?, ?, "profile", ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)',
                  [vk, vv, uid, uid],
                  conn,
                );
              }
            }
          }
          const cov: Record<string, string> = {};
          if (cp.trackRecord) {
            cov.track_record_en = String(cp.trackRecord.en ?? '').trim();
            cov.track_record_am = String(cp.trackRecord.am ?? '').trim();
          }
          if ('realEstateProjects' in cp) cov.real_estate_projects = String(cp.realEstateProjects ?? '').trim();
          if ('addisAreas' in cp) cov.addis_areas = String(cp.addisAreas ?? '').trim();
          if ('regionalCities' in cp) cov.regional_cities = String(cp.regionalCities ?? '').trim();
          for (const [ck, cv] of Object.entries(cov)) {
            await execSql(
              'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) VALUES (?, ?, "profile", ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)',
              [ck, cv, uid, uid],
              conn,
            );
          }

          if (Array.isArray(cp.team)) {
            for (let idx = 0; idx < cp.team.length; idx++) {
              const tm = cp.team[idx];
              const tid = String(tm.id ?? '').trim();
              const tmName = String(tm.name?.en ?? tm.name?.am ?? '').trim().slice(0, 120);
              const roleEn = String(tm.role?.en ?? '').trim().slice(0, 120);
              const roleAm = String(tm.role?.am ?? roleEn).trim().slice(0, 120);
              const photoVal = String(tm.photo ?? '').trim();
              const photoId = photoVal ? await resolveMediaId(photoVal, uid, conn) : null;
              if (tid && /^\d+$/.test(tid)) {
                await execSql(
                  "UPDATE team_members SET name = COALESCE(NULLIF(?, ''), name), role_en = ?, role_am = ?, photo_id = ?, updated_by = ? WHERE id = ? AND deleted_at IS NULL",
                  [tmName, roleEn, roleAm, photoId, uid, Number(tid)],
                  conn,
                );
              } else if (tmName) {
                await execSql(
                  'INSERT INTO team_members (name, role_en, role_am, photo_id, sort_order, is_published, created_by, updated_by) VALUES (?, ?, ?, ?, ?, 1, ?, ?)',
                  [tmName, roleEn || 'General Manager', roleAm || roleEn || 'ዋና ስራ አስኪያጅ', photoId, idx + 1, uid, uid],
                  conn,
                );
              }
            }
          }
        }
        await logActivity(req, uid, 'setting', 'settings', '1', 'Updated site settings', conn);
      });

      return {status: 200, body: await loadSiteSettingsPayload()};
    }
  }

  // Users
  if (root === 'users') {
    const actor = await requireAuth(session);
    requireRole(actor, 'owner');
    const idStr = segments[1] ?? null;

    if (method === 'GET' && !idStr) {
      const includeDeleted = String(req.query.includeDeleted ?? '0') === '1';
      const where = includeDeleted ? '' : 'WHERE deleted_at IS NULL';
      const rows = await queryRows<RowDataPacket>(
        `SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users ${where} ORDER BY id ASC`,
      );
      return {status: 200, body: rows.map(formatPublicUser)};
    }

    if (method === 'POST' && !idStr) {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const name = String(body.name ?? '').trim();
      const email = String(body.email ?? '').trim().toLowerCase();
      const role = body.role === 'owner' ? 'owner' : 'editor';
      const active = body.active ? 1 : 0;
      const password = String(body.password ?? '');

      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) apiError(400, 'Valid name and email are required.');
      const pwErr = validatePasswordStrength(password);
      if (pwErr) apiError(400, pwErr);

      const exists = await queryOne<RowDataPacket>('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
      if (exists) apiError(409, 'An account with this email already exists.');

      const hash = await bcrypt.hash(password, 10);
      const res = await execSql(
        'INSERT INTO users (name, email, password_hash, role, is_active, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [name.slice(0, 120), email.slice(0, 191), hash, role, active, Number(actor.id), Number(actor.id)],
      );
      await logActivity(req, Number(actor.id), 'create', 'users', String(res.insertId), `Created user ${email} (${role})`);
      const row = await queryOne<RowDataPacket>(
        'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users WHERE id = ?',
        [res.insertId],
      );
      return {status: 201, body: formatPublicUser(row!)};
    }

    const targetId = parseNumericId(idStr);
    if (method === 'PATCH') {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const sets = ['updated_by = ?'];
      const params: unknown[] = [Number(actor.id)];

      if (body.name !== undefined) {
        sets.push('name = ?');
        params.push(String(body.name).trim().slice(0, 120));
      }
      if (body.email !== undefined) {
        const email = String(body.email).trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) apiError(400, 'Invalid email address.');
        sets.push('email = ?');
        params.push(email.slice(0, 191));
      }
      if (body.role !== undefined) {
        const role = body.role === 'owner' ? 'owner' : 'editor';
        if (targetId === Number(actor.id) && role !== 'owner') apiError(400, 'You cannot downgrade your own owner account.');
        sets.push('role = ?');
        params.push(role);
      }
      if ('active' in body) {
        const active = body.active ? 1 : 0;
        if (targetId === Number(actor.id) && active === 0) apiError(400, 'You cannot deactivate your own account.');
        sets.push('is_active = ?');
        params.push(active);
      }
      if (body.newPassword) {
        const pwErr = validatePasswordStrength(String(body.newPassword));
        if (pwErr) apiError(400, pwErr);
        sets.push('password_hash = ?');
        params.push(await bcrypt.hash(String(body.newPassword), 10));
      }
      params.push(targetId);
      await execSql(`UPDATE users SET ${sets.join(', ')} WHERE id = ? AND deleted_at IS NULL`, params);
      await logActivity(req, Number(actor.id), 'update', 'users', String(targetId), 'Updated user account');
      const row = await queryOne<RowDataPacket>(
        'SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users WHERE id = ?',
        [targetId],
      );
      return {status: 200, body: formatPublicUser(row!)};
    }

    if (method === 'DELETE') {
      if (targetId === Number(actor.id)) apiError(400, 'You cannot delete your own account.');
      await execSql('UPDATE users SET is_active = 0, deleted_at = NOW(), updated_by = ? WHERE id = ?', [
        Number(actor.id),
        targetId,
      ]);
      await logActivity(req, Number(actor.id), 'delete', 'users', String(targetId), 'Deactivated/archived user account');
      return {status: 200, body: {ok: true}};
    }
  }

  // System Backup & Reset
  if (root === 'system') {
    const actor = await requireAuth(session);
    requireRole(actor, 'owner');
    const action = segments[1] ?? '';

    if (method === 'GET' && action === 'backup') {
      const tableNames = [
        'media',
        'settings',
        'company_profile',
        'team_members',
        'services',
        'material_categories',
        'suppliers',
        'partners',
        'materials',
        'material_prices',
        'price_history',
        'price_imports',
        'projects',
        'project_images',
        'properties',
        'property_features',
        'property_images',
        'ads',
        'social_posts',
        'faqs',
        'estimator_trades',
        'estimator_trade_materials',
        'estimator_trade_items',
        'inquiries',
        'inquiry_trades',
        'inquiry_notes',
        'notification_log',
        'activity_log',
      ];
      const tables: Record<string, unknown[]> = {};
      const counts: Record<string, number> = {};
      for (const tbl of tableNames) {
        try {
          const rows = await queryRows<RowDataPacket>(`SELECT * FROM \`${tbl}\` ORDER BY id ASC`);
          tables[tbl] = rows;
          counts[tbl] = rows.length;
        } catch {
          tables[tbl] = [];
          counts[tbl] = 0;
        }
      }
      const mediaBlobs: Array<{stored_name: string; mime_type: string; data_base64: string}> = [];
      const exportedBlobNames = new Set<string>();
      const MAX_SINGLE_BLOB_BYTES = 4 * 1024 * 1024;
      const MAX_TOTAL_BLOB_BYTES = 32 * 1024 * 1024;
      let totalBlobBytes = 0;

      try {
        const blobRows = await queryRows<RowDataPacket>(
          'SELECT stored_name, mime_type, size_bytes, data FROM media_blobs ORDER BY stored_name ASC',
        );
        for (const b of blobRows) {
          const sn = String(b.stored_name ?? '').trim();
          if (!sn || exportedBlobNames.has(sn) || !b.data) continue;
          const buf = Buffer.isBuffer(b.data) ? b.data : Buffer.from(b.data as Uint8Array);
          if (!buf.length || buf.length > MAX_SINGLE_BLOB_BYTES || totalBlobBytes + buf.length > MAX_TOTAL_BLOB_BYTES) {
            continue;
          }
          totalBlobBytes += buf.length;
          exportedBlobNames.add(sn);
          mediaBlobs.push({
            stored_name: sn,
            mime_type: String(b.mime_type || 'image/jpeg'),
            data_base64: buf.toString('base64'),
          });
        }
      } catch {
        // media_blobs table optional
      }

      const mediaList = (tables.media as RowDataPacket[]) ?? [];
      const uploadCandidates: Array<{sn: string; mime: string}> = mediaList
        .filter((m) => (m.deleted_at === null || m.deleted_at === undefined) && String(m.stored_name ?? '').trim())
        .map((m) => ({
          sn: String(m.stored_name ?? '').trim(),
          mime: String(m.mime_type || 'image/jpeg'),
        }));
      const settingRowsForBlob = (tables.settings as RowDataPacket[]) ?? [];
      const brandLogoSetting = settingRowsForBlob.find((s) => String(s.setting_key ?? '') === 'brand_logo');
      if (brandLogoSetting?.setting_value) {
        uploadCandidates.push({sn: String(brandLogoSetting.setting_value).trim(), mime: 'image/png'});
      }

      for (const item of uploadCandidates) {
        const upMatch = canonicalizeUploadUrl(item.sn).match(/(?:^|\/)uploads\/([a-zA-Z0-9._-]+)(?:\?.*)?$/i);
        if (!upMatch) continue;
        const canonicalSn = `/uploads/${upMatch[1]}`;
        if (exportedBlobNames.has(canonicalSn)) continue;
        const diskFile = findLocalUploadFile(canonicalSn);
        if (!diskFile) continue;
        try {
          const buf = fs.readFileSync(diskFile);
          if (!buf.length || buf.length > MAX_SINGLE_BLOB_BYTES || totalBlobBytes + buf.length > MAX_TOTAL_BLOB_BYTES) {
            continue;
          }
          totalBlobBytes += buf.length;
          exportedBlobNames.add(canonicalSn);
          mediaBlobs.push({
            stored_name: canonicalSn,
            mime_type: item.mime,
            data_base64: buf.toString('base64'),
          });
        } catch {
          // Ignore unreadable disk file
        }
      }

      await logActivity(req, Number(actor.id), 'setting', 'system', 'backup', 'Exported full MySQL backup');
      return {
        status: 200,
        body: {
          format: 'mhf-backup-v1',
          source: 'mysql',
          exportedAt: new Date().toISOString(),
          exportedBy: {id: actor.id, name: actor.name, email: actor.email, role: actor.role},
          counts,
          tables,
          mediaBlobs,
        },
      };
    }

    if (method === 'GET' && action === 'media-audit') {
      const candidateMap = new Map<string, {storedName: string; filename: string; originalName: string}>();
      const registerCandidate = (rawPath: string, origName?: string) => {
        const canon = canonicalizeUploadUrl(rawPath);
        const match = canon.match(/^\/uploads\/([a-zA-Z0-9._-]+)$/i);
        if (!match) return;
        const filename = match[1];
        if (!candidateMap.has(filename)) {
          candidateMap.set(filename, {
            storedName: `/uploads/${filename}`,
            filename,
            originalName: String(origName || filename),
          });
        }
      };

      const mediaRows = await queryRows<RowDataPacket>(
        'SELECT stored_name, original_name FROM media WHERE deleted_at IS NULL ORDER BY id ASC',
      );
      for (const m of mediaRows) {
        registerCandidate(String(m.stored_name ?? ''), String(m.original_name ?? ''));
      }

      const brandLogoRow = await queryOne<RowDataPacket>(
        "SELECT setting_value FROM settings WHERE setting_key = 'brand_logo' AND deleted_at IS NULL LIMIT 1",
      );
      if (brandLogoRow?.setting_value) {
        registerCandidate(String(brandLogoRow.setting_value), 'brand_logo');
      }

      const existingBlobKeys = new Set<string>();
      try {
        const blobRows = await queryRows<RowDataPacket>(
          'SELECT stored_name FROM media_blobs WHERE OCTET_LENGTH(data) > 0',
        );
        for (const b of blobRows) {
          const canon = canonicalizeUploadUrl(String(b.stored_name ?? ''));
          const match = canon.match(/^\/uploads\/([a-zA-Z0-9._-]+)$/i);
          if (match) existingBlobKeys.add(match[1]);
        }
      } catch {
        // media_blobs table optional if not initialized yet
      }

      const missingFiles: Array<{storedName: string; filename: string; originalName: string}> = [];
      let presentCount = 0;
      for (const [filename, info] of candidateMap.entries()) {
        const onDisk = Boolean(findLocalUploadFile(info.storedName));
        const inDb = existingBlobKeys.has(filename);
        if (onDisk || inDb) {
          presentCount++;
        } else {
          missingFiles.push(info);
        }
      }

      return {
        status: 200,
        body: {
          totalUploads: candidateMap.size,
          presentCount,
          missingCount: missingFiles.length,
          missingFiles,
        },
      };
    }

    if (method === 'POST' && action === 'upload-media-files') {
      const body = (req.body ?? {}) as {files?: Array<{filename?: string; mimeType?: string; dataBase64?: string}>};
      const files = Array.isArray(body.files) ? body.files : [];
      if (files.length === 0) {
        apiError(400, 'Select at least one media file to upload.');
      }
      if (files.length > 40) {
        apiError(400, 'Upload at most 40 files per batch.');
      }

      const missingSet = new Set<string>();
      const mediaRows = await queryRows<RowDataPacket>('SELECT stored_name FROM media WHERE deleted_at IS NULL');
      for (const m of mediaRows) {
        const match = canonicalizeUploadUrl(String(m.stored_name ?? '')).match(/^\/uploads\/([a-zA-Z0-9._-]+)$/i);
        if (match) missingSet.add(match[1]);
      }
      const brandLogoRow = await queryOne<RowDataPacket>(
        "SELECT setting_value FROM settings WHERE setting_key = 'brand_logo' AND deleted_at IS NULL LIMIT 1",
      );
      if (brandLogoRow?.setting_value) {
        const match = canonicalizeUploadUrl(String(brandLogoRow.setting_value)).match(/^\/uploads\/([a-zA-Z0-9._-]+)$/i);
        if (match) missingSet.add(match[1]);
      }

      const detectMediaSignature = (buf: Buffer): {ext: string; mime: string} | null => {
        if (buf.length < 12) return null;
        if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
          return {ext: 'jpg', mime: 'image/jpeg'};
        }
        if (
          buf[0] === 0x89 &&
          buf[1] === 0x50 &&
          buf[2] === 0x4e &&
          buf[3] === 0x47 &&
          buf[4] === 0x0d &&
          buf[5] === 0x0a &&
          buf[6] === 0x1a &&
          buf[7] === 0x0a
        ) {
          return {ext: 'png', mime: 'image/png'};
        }
        if (
          buf[0] === 0x52 &&
          buf[1] === 0x49 &&
          buf[2] === 0x46 &&
          buf[3] === 0x46 &&
          buf[8] === 0x57 &&
          buf[9] === 0x45 &&
          buf[10] === 0x42 &&
          buf[11] === 0x50
        ) {
          return {ext: 'webp', mime: 'image/webp'};
        }
        if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) {
          return {ext: 'gif', mime: 'image/gif'};
        }
        if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
          return {ext: 'webm', mime: 'video/webm'};
        }
        if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
          return {ext: 'mp4', mime: 'video/mp4'};
        }
        return null;
      };

      const uploadsDir = getUploadsDir();
      const savedFilenames: string[] = [];
      let matchedMissingCount = 0;

      for (const item of files) {
        if (!item || typeof item !== 'object') continue;
        const base = path.basename(String(item.filename ?? '').trim()).replace(/[^a-zA-Z0-9._-]/g, '_');
        if (!base || !/^[a-zA-Z0-9._-]+$/.test(base)) {
          apiError(400, `Invalid media filename: ${String(item.filename ?? '')}`);
        }
        const rawB64 = String(item.dataBase64 ?? '').replace(/^data:[^;]+;base64,/i, '').replace(/\s+/g, '');
        if (!rawB64 || !/^[A-Za-z0-9+/=]+$/.test(rawB64)) {
          apiError(400, `Invalid file payload for ${base}.`);
        }
        const buf = Buffer.from(rawB64, 'base64');
        if (!buf.length || buf.length > 16 * 1024 * 1024) {
          apiError(400, `File "${base}" exceeds the 16 MB per-file recovery limit.`);
        }
        const sig = detectMediaSignature(buf);
        if (!sig) {
          apiError(400, `File "${base}" is not a valid JPG, PNG, WebP, GIF, MP4, or WebM file.`);
        }

        const mime = String(item.mimeType || sig.mime).slice(0, 80) || sig.mime;
        const targets = new Set<string>([base]);
        const shaHash = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32);
        const hashedCandidate = `mhf_${shaHash}.${sig.ext}`;
        if (missingSet.has(hashedCandidate)) {
          targets.add(hashedCandidate);
        }

        for (const targetName of targets) {
          const storedName = `/uploads/${targetName}`;
          let diskOk = false;
          try {
            fs.writeFileSync(path.join(uploadsDir, targetName), buf);
            diskOk = true;
          } catch {
            diskOk = false;
          }
          const dbOk = await persistMediaBlob(storedName, mime, buf);
          if (!diskOk && !dbOk) {
            apiError(500, `Unable to persist restored media file "${targetName}".`);
          }
          if (missingSet.has(targetName)) {
            matchedMissingCount++;
          }
          if (!savedFilenames.includes(targetName)) {
            savedFilenames.push(targetName);
          }
        }
      }

      await logActivity(
        req,
        Number(actor.id),
        'restore',
        'system',
        'media-files',
        `Uploaded ${savedFilenames.length} media file(s) to persistent upload storage`,
      );

      return {
        status: 200,
        body: {
          ok: true,
          uploadedCount: savedFilenames.length,
          matchedMissingCount,
          savedFilenames,
        },
      };
    }

    if (method === 'POST' && action === 'reset') {
      const body = (req.body ?? {}) as Record<string, unknown>;
      if (String(body.confirm ?? '').trim().toUpperCase() !== 'RESET') {
        apiError(400, 'Please type RESET to confirm resetting all data.');
      }
      const mode = body.mode === 'company_baseline' ? 'company_baseline' : 'clean_slate';
      const uid = Number(actor.id);

      await withTransaction(async (conn) => {
        const order = [
          'notification_log',
          'inquiry_notes',
          'inquiry_trades',
          'inquiries',
          'estimator_trade_items',
          'estimator_trade_materials',
          'estimator_trades',
          'price_history',
          'price_imports',
          'material_prices',
          'materials',
          'material_categories',
          'project_images',
          'projects',
          'property_features',
          'property_images',
          'properties',
          'suppliers',
          'partners',
          'ads',
          'social_posts',
          'faqs',
          'services',
          'team_members',
          'company_profile',
          'settings',
          'media',
          'activity_log',
        ];
        for (const tbl of order) {
          try {
            await conn.query(`DELETE FROM \`${tbl}\``);
          } catch {
            // Optional table not created yet
          }
        }

        const defaultCats = [
          [1, 'cement', 'Cement & Mortar', 'ሲሚንቶ እና ሞርታር', 'Package', 1],
          [2, 'tiles', 'Tiles & Stone', 'ሴራሚክ እና ድንጋይ', 'Grid3x3', 2],
          [3, 'paint', 'Paint & Coatings', 'ቀለም እና መከላከያዎች', 'Paintbrush', 3],
          [4, 'gypsum', 'Gypsum & Ceilings', 'ጂፕሰም እና ጣሪያ', 'Layers', 4],
          [5, 'electrical', 'Electrical & Lighting', 'ኤሌክትሪክ እና መብራት', 'Zap', 5],
          [6, 'plumbing', 'Plumbing & Sanitary', 'ቧንቧ እና ሳኒታሪ', 'Droplets', 6],
          [7, 'wood', 'Wood & Laminates', 'እንጨት እና ላሚኔት', 'Trees', 7],
          [8, 'hardware', 'Hardware & Fasteners', 'ሃርድዌር እና መገጣጠሚያዎች', 'Wrench', 8],
        ];
        for (const [cid, slug, nen, nam, icon, ord] of defaultCats) {
          await execSql(
            'INSERT INTO material_categories (id, slug, name_en, name_am, icon, sort_order, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [cid, slug, nen, nam, icon, ord, uid, uid],
            conn,
          );
        }

        await execSql(
          'INSERT INTO company_profile (id, story_en, story_am, mission_en, mission_am, vision_en, vision_am, years_experience, projects_completed, happy_clients, created_by, updated_by) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            mode === 'company_baseline'
              ? 'Established in 2010 E.C., Modern Home Finishing (Tilahun Building Contractor) is a leading firm specializing in building finishing, interior design, and decoration.'
              : '',
            '',
            '',
            '',
            '',
            '',
            mode === 'company_baseline' ? 18 : 0,
            0,
            0,
            uid,
            uid,
          ],
          conn,
        );

        await logActivity(
          req,
          uid,
          'setting',
          'system',
          `reset-${mode}`,
          `Reset site data (${mode})`,
          conn,
        );
      });

      return {status: 200, body: {ok: true, mode, resetAt: new Date().toISOString()}};
    }

    if (method === 'POST' && action === 'restore') {
      const body = (req.body ?? {}) as Record<string, any>;
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        apiError(400, 'Invalid JSON backup payload.');
      }
      if (body.format !== 'mhf-backup-v1') {
        apiError(400, 'Unsupported backup format. Please upload an mhf-backup-v1 JSON file.');
      }
      if (body.source !== 'mysql') {
        apiError(400, 'This backup file was exported from browser preview mode and cannot be restored into live MySQL.');
      }
      const tables = body.tables as Record<string, unknown> | undefined;
      if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
        apiError(400, 'Backup file is missing the tables payload.');
      }

      const trunc = (v: unknown, max: number) => String(v ?? '').slice(0, max);
      const toTs = (raw: unknown, fallback: string | null): string | null => {
        if (raw === null || raw === undefined || raw === '') return fallback;
        const s = String(raw).trim();
        if (!s) return fallback;
        if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
        const d = new Date(s);
        if (Number.isNaN(d.getTime())) return fallback;
        return d.toISOString().slice(0, 19).replace('T', ' ');
      };
      const getRows = (name: string): Array<Record<string, any>> => {
        const v = tables[name];
        if (v === undefined || v === null) return [];
        if (!Array.isArray(v)) apiError(400, `Invalid row array for table ${name}.`);
        return v as Array<Record<string, any>>;
      };

      const uid = Number(actor.id);
      const nowSql = new Date().toISOString().slice(0, 19).replace('T', ' ');

      const userRows = await queryRows<RowDataPacket>('SELECT id FROM users');
      const validUsers = new Set<number>(userRows.map((u) => Number(u.id)));
      const resolveUser = (rawUid: unknown): number | null => {
        if (rawUid === null || rawUid === undefined || rawUid === '') return null;
        const n = Number(rawUid);
        return Number.isInteger(n) && n > 0 && validUsers.has(n) ? n : null;
      };

      const restoredCounts: Record<string, number> = {};

      await withTransaction(async (conn) => {
        const deleteOrder = [
          'notification_log',
          'inquiry_notes',
          'inquiry_trades',
          'inquiries',
          'estimator_trade_items',
          'estimator_trade_materials',
          'estimator_trades',
          'price_history',
          'price_imports',
          'material_prices',
          'materials',
          'material_categories',
          'project_images',
          'projects',
          'property_features',
          'property_images',
          'properties',
          'suppliers',
          'partners',
          'ads',
          'social_posts',
          'faqs',
          'services',
          'team_members',
          'company_profile',
          'settings',
          'media',
          'activity_log',
        ];
        for (const tbl of deleteOrder) {
          try {
            await conn.query(`DELETE FROM \`${tbl}\``);
          } catch {
            // Optional table
          }
        }

        const mediaIds = new Set<number>();
        const catIds = new Set<number>();
        const supplierIds = new Set<number>();
        const materialIds = new Set<number>();
        const projectIds = new Set<number>();
        const propertyIds = new Set<number>();
        const estTradeIds = new Set<number>();
        const inquiryIds = new Set<number>();
        const mediaIdAlias = new Map<number, number>();
        const resolveMedia = (rawMid: unknown): number | null => {
          if (rawMid === null || rawMid === undefined || rawMid === '') return null;
          const n = Number(rawMid);
          if (!Number.isInteger(n) || n <= 0) return null;
          const mapped = mediaIdAlias.get(n) ?? n;
          return mediaIds.has(mapped) ? mapped : null;
        };

        const seenStoredIds = new Map<string, number>();
        const isSafeBackupUrl = (raw: string, allowHttp: boolean, allowDataImage = false): string | null => {
          const trimmed = raw.trim();
          if (!trimmed) return null;
          if (/[\r\n<>"'`]/.test(trimmed)) return null;
          if (trimmed.startsWith('#')) return trimmed.length > 1 ? trimmed : '#contact';
          const lower = trimmed.toLowerCase();
          if (lower.startsWith('data:')) {
            if (allowDataImage && /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]*$/i.test(trimmed)) {
              return trimmed.replace(/\s+/g, '');
            }
            return null;
          }
          if (/(^|[\\/])\.\.([\\/]|$)/.test(trimmed)) return null;
          const spaceSafe = trimmed.replace(/ /g, '%20');
          if (spaceSafe.startsWith('/')) {
            return spaceSafe.startsWith('//') ? null : spaceSafe;
          }
          if (lower.startsWith('https://') || (allowHttp && lower.startsWith('http://'))) {
            try {
              const u = new URL(spaceSafe);
              if (u.protocol !== 'https:' && (!allowHttp || u.protocol !== 'http:')) return null;
              return spaceSafe;
            } catch {
              return null;
            }
          }
          // Bare host like www.example.com or relative path like uploads/...
          if (!trimmed.includes(':') && !trimmed.startsWith('//')) {
            if (/^www\./i.test(spaceSafe)) {
              return `https://${spaceSafe}`;
            }
            return `/${spaceSafe.replace(/^\/+/, '')}`;
          }
          return null;
        };

        const normalizeMediaStored = (
          id: number,
          raw: unknown,
          deletedAtRaw: unknown,
        ): {stored: string; forceDeleted: boolean} | null => {
          const rawStr = String(raw ?? '').trim();
          if (!rawStr) {
            if (deletedAtRaw !== null && deletedAtRaw !== undefined && String(deletedAtRaw).trim() !== '') {
              return {stored: `/uploads/_deleted_${id}`, forceDeleted: true};
            }
            return null;
          }
          const lower = rawStr.toLowerCase();
          if (lower.startsWith('data:')) {
            if (!/^data:image\/(jpeg|jpg|png|webp|gif);base64,/i.test(rawStr)) {
              return null;
            }
            const cleanData = rawStr.replace(/\s+/g, '').slice(0, 191);
            const validFull = isValidStoredMediaRef(cleanData);
            return {stored: cleanData, forceDeleted: !validFull};
          }
          let candidate = isSafeBackupUrl(rawStr, true, false);
          if (!candidate) return null;
          if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(candidate)) {
            try {
              const u = new URL(candidate);
              const idx = u.pathname.search(/\/(uploads|assets|src\/assets)\//i);
              if (idx >= 0) {
                candidate = u.pathname.slice(idx);
              }
            } catch {
              // keep candidate
            }
          } else {
            const subUploadIdx = candidate.search(/\/(uploads|assets|src\/assets)\//i);
            if (candidate.startsWith('/') && subUploadIdx > 0) {
              candidate = candidate.slice(subUploadIdx);
            }
          }
          if (candidate.length > 191 && rawStr.length <= 191 && !/[\r\n<>"'`]/.test(rawStr)) {
            candidate = rawStr;
          }
          if (candidate.length > 191) {
            return null;
          }
          return {stored: candidate, forceDeleted: false};
        };

        // 1. media
        const mediaRows = getRows('media');
        for (const r of mediaRows) {
          const id = Number(r.id ?? 0);
          const normalized = normalizeMediaStored(id, r.stored_name, r.deleted_at);
          if (id <= 0 || !normalized) {
            apiError(400, `Backup contains an invalid or unsafe media reference (media #${id || '?'}).`);
          }
          let finalStored = normalized.stored;
          const existingId = seenStoredIds.get(finalStored);
          if (existingId !== undefined) {
            const rawTrim = String(r.stored_name ?? '').trim();
            if (rawTrim && rawTrim.length <= 191 && !seenStoredIds.has(rawTrim)) {
              finalStored = rawTrim;
            } else {
              mediaIdAlias.set(id, existingId);
              continue;
            }
          }
          seenStoredIds.set(finalStored, id);
          const deletedAt = normalized.forceDeleted ? toTs(r.deleted_at, nowSql) ?? nowSql : toTs(r.deleted_at, null);
          await execSql(
            'INSERT INTO media (id, original_name, stored_name, mime_type, size_bytes, width, height, alt_en, alt_am, uploaded_by, created_at, updated_at, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.original_name ?? 'media.jpg', 255),
              finalStored,
              trunc(r.mime_type ?? 'image/jpeg', 80),
              Math.max(0, Number(r.size_bytes ?? 0)),
              r.width !== null && r.width !== undefined ? Math.max(0, Number(r.width)) : null,
              r.height !== null && r.height !== undefined ? Math.max(0, Number(r.height)) : null,
              r.alt_en !== null && r.alt_en !== undefined ? trunc(r.alt_en, 255) : null,
              r.alt_am !== null && r.alt_am !== undefined ? trunc(r.alt_am, 255) : null,
              resolveUser(r.uploaded_by),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              deletedAt,
            ],
            conn,
          );
          mediaIds.add(id);
        }
        restoredCounts.media = mediaRows.length;

        // 2. settings
        const settingRows = getRows('settings');
        for (const r of settingRows) {
          const id = Number(r.id ?? 0);
          const key = String(r.setting_key ?? '').trim();
          if (id <= 0 || !key) apiError(400, 'Backup contains an invalid setting key.');
          let val = r.setting_value !== null && r.setting_value !== undefined ? String(r.setting_value) : null;
          if (key === 'brand_logo' && val && val.trim()) {
            const lowerVal = val.trim().toLowerCase();
            if (lowerVal.startsWith('data:image/')) {
              if (!isValidStoredMediaRef(val)) {
                val = '';
              }
            } else {
              const safeLogo = isSafeBackupUrl(val, true, true);
              if (!safeLogo) {
                apiError(400, 'Backup contains an unsafe brand logo path.');
              }
              val = safeLogo;
            }
          }
          if (/^social_[a-z]+_url$/.test(key) && val && val.trim()) {
            const safeSocial = isSafeBackupUrl(val, true, false);
            if (!safeSocial) {
              apiError(400, `Backup contains an unsafe social URL for ${key}.`);
            }
            val = safeSocial;
          }
          await execSql(
            'INSERT INTO settings (id, setting_key, setting_value, setting_group, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(key, 120),
              val,
              trunc(r.setting_group ?? 'general', 60),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.settings = settingRows.length;

        // 3. company_profile
        const cpRows = getRows('company_profile');
        for (const r of cpRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid company_profile ID in backup.');
          await execSql(
            'INSERT INTO company_profile (id, story_en, story_am, mission_en, mission_am, vision_en, vision_am, years_experience, projects_completed, happy_clients, logo_media_id, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              String(r.story_en ?? ''),
              r.story_am !== null && r.story_am !== undefined ? String(r.story_am) : null,
              String(r.mission_en ?? ''),
              r.mission_am !== null && r.mission_am !== undefined ? String(r.mission_am) : null,
              String(r.vision_en ?? ''),
              r.vision_am !== null && r.vision_am !== undefined ? String(r.vision_am) : null,
              Math.max(0, Number(r.years_experience ?? 0)),
              Math.max(0, Number(r.projects_completed ?? 0)),
              Math.max(0, Number(r.happy_clients ?? 0)),
              resolveMedia(r.logo_media_id),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.company_profile = cpRows.length;

        // 4. team_members
        const tmRows = getRows('team_members');
        for (const r of tmRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid team_members ID in backup.');
          await execSql(
            'INSERT INTO team_members (id, name, role_en, role_am, bio_en, bio_am, photo_id, sort_order, is_published, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.name ?? '', 120),
              trunc(r.role_en ?? '', 120),
              r.role_am !== null && r.role_am !== undefined ? trunc(r.role_am, 120) : null,
              r.bio_en !== null && r.bio_en !== undefined ? String(r.bio_en) : null,
              r.bio_am !== null && r.bio_am !== undefined ? String(r.bio_am) : null,
              resolveMedia(r.photo_id),
              Math.max(0, Number(r.sort_order ?? 0)),
              r.is_published ? 1 : 0,
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.team_members = tmRows.length;

        // 5. services
        const svcRows = getRows('services');
        for (const r of svcRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid services ID in backup.');
          await execSql(
            'INSERT INTO services (id, slug, title_en, title_am, description_en, description_am, price_from, price_to, unit, is_published, sort_order, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.slug ?? `service-${id}`, 80),
              trunc(r.title_en ?? '', 160),
              r.title_am !== null && r.title_am !== undefined ? trunc(r.title_am, 160) : null,
              String(r.description_en ?? ''),
              r.description_am !== null && r.description_am !== undefined ? String(r.description_am) : null,
              r.price_from !== null && r.price_from !== undefined && r.price_from !== '' ? Math.max(0, Number(r.price_from)) : null,
              r.price_to !== null && r.price_to !== undefined && r.price_to !== '' ? Math.max(0, Number(r.price_to)) : null,
              r.unit !== null && r.unit !== undefined ? trunc(r.unit, 40) : null,
              r.is_published ? 1 : 0,
              Math.max(0, Number(r.sort_order ?? 0)),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.services = svcRows.length;

        // 6. material_categories
        const catRows = getRows('material_categories');
        for (const r of catRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid material_categories ID in backup.');
          await execSql(
            'INSERT INTO material_categories (id, slug, name_en, name_am, icon, sort_order, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.slug ?? `cat-${id}`, 60),
              trunc(r.name_en ?? '', 120),
              r.name_am !== null && r.name_am !== undefined ? trunc(r.name_am, 120) : null,
              trunc(r.icon ?? 'Boxes', 60),
              Math.max(0, Number(r.sort_order ?? 0)),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
          catIds.add(id);
        }
        restoredCounts.material_categories = catRows.length;

        // 7. suppliers
        const supRows = getRows('suppliers');
        for (const r of supRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid suppliers ID in backup.');
          const rawWeb = String(r.website ?? '').trim();
          const web = rawWeb ? isSafeBackupUrl(rawWeb, true, false) : '';
          if (rawWeb && !web) apiError(400, 'Backup contains an unsafe supplier website URL.');
          const sinceRaw = Number(r.linked_since ?? 0);
          const since = sinceRaw >= 1901 && sinceRaw <= 2155 ? sinceRaw : null;
          const lt = ['supplier', 'subcontractor', 'partner'].includes(String(r.link_type)) ? String(r.link_type) : 'supplier';
          await execSql(
            'INSERT INTO suppliers (id, name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.name_en ?? '', 180),
              r.name_am !== null && r.name_am !== undefined ? trunc(r.name_am, 180) : null,
              r.description_en !== null && r.description_en !== undefined ? String(r.description_en) : null,
              r.description_am !== null && r.description_am !== undefined ? String(r.description_am) : null,
              trunc(r.category ?? 'cement', 60),
              lt,
              trunc(r.phone ?? '', 40),
              r.email !== null && r.email !== undefined ? trunc(r.email, 191) : null,
              web ? trunc(web, 255) : null,
              r.address_en !== null && r.address_en !== undefined ? trunc(r.address_en, 255) : null,
              r.address_am !== null && r.address_am !== undefined ? trunc(r.address_am, 255) : null,
              since,
              r.is_featured ? 1 : 0,
              resolveMedia(r.logo_media_id),
              r.status === 'draft' ? 'draft' : 'published',
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
          supplierIds.add(id);
        }
        restoredCounts.suppliers = supRows.length;

        // 8. partners
        const prtRows = getRows('partners');
        for (const r of prtRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid partners ID in backup.');
          const rawWeb = String(r.website ?? '').trim();
          const web = rawWeb ? isSafeBackupUrl(rawWeb, true, false) : '';
          if (rawWeb && !web) apiError(400, 'Backup contains an unsafe partner website URL.');
          const sinceRaw = Number(r.linked_since ?? 0);
          const since = sinceRaw >= 1901 && sinceRaw <= 2155 ? sinceRaw : null;
          const lt = ['partner', 'subcontractor', 'consultant'].includes(String(r.link_type)) ? String(r.link_type) : 'partner';
          await execSql(
            'INSERT INTO partners (id, name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.name_en ?? '', 180),
              r.name_am !== null && r.name_am !== undefined ? trunc(r.name_am, 180) : null,
              r.description_en !== null && r.description_en !== undefined ? String(r.description_en) : null,
              r.description_am !== null && r.description_am !== undefined ? String(r.description_am) : null,
              trunc(r.category ?? 'Real Estate Development', 80),
              lt,
              trunc(r.phone ?? '', 40),
              r.email !== null && r.email !== undefined ? trunc(r.email, 191) : null,
              web ? trunc(web, 255) : null,
              r.address_en !== null && r.address_en !== undefined ? trunc(r.address_en, 255) : null,
              r.address_am !== null && r.address_am !== undefined ? trunc(r.address_am, 255) : null,
              since,
              r.is_featured ? 1 : 0,
              resolveMedia(r.logo_media_id),
              r.status === 'draft' ? 'draft' : 'published',
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.partners = prtRows.length;

        // 9. materials
        const matRows = getRows('materials');
        for (const r of matRows) {
          const id = Number(r.id ?? 0);
          const cid = Number(r.category_id ?? 0);
          if (id <= 0 || !catIds.has(cid)) {
            apiError(400, 'Backup contains a material referencing a missing category.');
          }
          await execSql(
            'INSERT INTO materials (id, category_id, sku, name_en, name_am, brand, spec_en, spec_am, unit_en, unit_am, description_en, description_am, image_initials, image_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              cid,
              r.sku ? trunc(r.sku, 64) : null,
              trunc(r.name_en ?? '', 180),
              r.name_am !== null && r.name_am !== undefined ? trunc(r.name_am, 180) : null,
              trunc(r.brand ?? '', 120),
              trunc(r.spec_en ?? '', 180),
              r.spec_am !== null && r.spec_am !== undefined ? trunc(r.spec_am, 180) : null,
              trunc(r.unit_en ?? '', 40),
              r.unit_am !== null && r.unit_am !== undefined ? trunc(r.unit_am, 40) : null,
              r.description_en !== null && r.description_en !== undefined ? String(r.description_en) : null,
              r.description_am !== null && r.description_am !== undefined ? String(r.description_am) : null,
              trunc(r.image_initials ?? 'MT', 4),
              resolveMedia(r.image_media_id),
              r.status === 'draft' ? 'draft' : 'published',
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
          materialIds.add(id);
        }
        restoredCounts.materials = matRows.length;

        // 10. material_prices
        const mpRows = getRows('material_prices');
        for (const r of mpRows) {
          const id = Number(r.id ?? 0);
          const mid = Number(r.material_id ?? 0);
          const sid = Number(r.supplier_id ?? 0);
          if (id <= 0 || !materialIds.has(mid) || !supplierIds.has(sid)) {
            apiError(400, 'Backup contains a price quote referencing a missing material or supplier.');
          }
          await execSql(
            'INSERT INTO material_prices (id, material_id, supplier_id, price_etb, in_stock, min_order, price_updated_at, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              mid,
              sid,
              Math.max(0, Number(r.price_etb ?? 0)),
              r.in_stock ? 1 : 0,
              Math.max(1, Math.round(Number(r.min_order ?? 1))),
              toTs(r.price_updated_at, nowSql),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.material_prices = mpRows.length;

        // 11. price_history
        const phRows = getRows('price_history');
        for (const r of phRows) {
          const id = Number(r.id ?? 0);
          const mid = Number(r.material_id ?? 0);
          const sid = Number(r.supplier_id ?? 0);
          if (id <= 0 || !materialIds.has(mid) || !supplierIds.has(sid)) {
            apiError(400, 'Backup contains price history referencing a missing material or supplier.');
          }
          await execSql(
            'INSERT INTO price_history (id, material_id, supplier_id, old_price, new_price, changed_by, changed_at, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              mid,
              sid,
              r.old_price !== null && r.old_price !== undefined && r.old_price !== '' ? Math.max(0, Number(r.old_price)) : null,
              Math.max(0, Number(r.new_price ?? 0)),
              resolveUser(r.changed_by),
              toTs(r.changed_at, nowSql),
              r.source === 'import' ? 'import' : 'manual',
            ],
            conn,
          );
        }
        restoredCounts.price_history = phRows.length;

        // 12. price_imports
        const piRows = getRows('price_imports');
        for (const r of piRows) {
          const id = Number(r.id ?? 0);
          const sid = Number(r.supplier_id ?? 0);
          if (id <= 0 || !supplierIds.has(sid)) {
            apiError(400, 'Backup contains a price import referencing a missing supplier.');
          }
          await execSql(
            'INSERT INTO price_imports (id, supplier_id, filename, rows_total, rows_applied, rows_rejected, imported_by, imported_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              sid,
              trunc(r.filename ?? 'import.csv', 255),
              Math.max(0, Number(r.rows_total ?? 0)),
              Math.max(0, Number(r.rows_applied ?? 0)),
              Math.max(0, Number(r.rows_rejected ?? 0)),
              resolveUser(r.imported_by),
              toTs(r.imported_at, nowSql),
            ],
            conn,
          );
        }
        restoredCounts.price_imports = piRows.length;

        // 13. projects
        const prjRows = getRows('projects');
        for (const r of prjRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid projects ID in backup.');
          await execSql(
            'INSERT INTO projects (id, title_en, title_am, description_en, description_am, trade, location, area_sqm, year, status, work_status, progress_pct, current_phase_en, current_phase_am, is_featured, show_on_banner, sort_order, cover_media_id, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.title_en ?? '', 200),
              r.title_am !== null && r.title_am !== undefined ? trunc(r.title_am, 200) : null,
              String(r.description_en ?? ''),
              r.description_am !== null && r.description_am !== undefined ? String(r.description_am) : null,
              trunc(r.trade ?? 'gypsum', 60),
              trunc(r.location ?? '', 160),
              r.area_sqm !== null && r.area_sqm !== undefined && r.area_sqm !== '' ? Number(r.area_sqm) : null,
              r.year !== null && r.year !== undefined && r.year !== '' ? Math.max(0, Number(r.year)) : null,
              r.status === 'published' ? 'published' : 'draft',
              r.work_status === 'ongoing' ? 'ongoing' : 'completed',
              r.progress_pct !== null && r.progress_pct !== undefined && r.progress_pct !== '' ? Math.max(0, Math.min(100, Number(r.progress_pct))) : null,
              r.current_phase_en ? trunc(r.current_phase_en, 160) : null,
              r.current_phase_am ? trunc(r.current_phase_am, 160) : null,
              r.is_featured ? 1 : 0,
              r.show_on_banner === undefined ? 1 : r.show_on_banner ? 1 : 0,
              Math.max(0, Number(r.sort_order ?? 0)),
              resolveMedia(r.cover_media_id),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
          projectIds.add(id);
        }
        restoredCounts.projects = prjRows.length;

        // 14. project_images
        const pimgRows = getRows('project_images');
        for (const r of pimgRows) {
          const id = Number(r.id ?? 0);
          const pid = Number(r.project_id ?? 0);
          const mid = resolveMedia(r.media_id);
          if (id <= 0 || !projectIds.has(pid) || !mid) {
            apiError(400, 'Backup contains a project image referencing a missing project or media record.');
          }
          await execSql(
            'INSERT IGNORE INTO project_images (id, project_id, media_id, sort_order, created_at) VALUES (?, ?, ?, ?, ?)',
            [id, pid, mid, Math.max(0, Number(r.sort_order ?? 0)), toTs(r.created_at, nowSql)],
            conn,
          );
        }
        restoredCounts.project_images = pimgRows.length;

        // 15. properties
        const propRows = getRows('properties');
        for (const r of propRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid properties ID in backup.');
          const tp = ['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'].includes(String(r.type)) ? String(r.type) : 'villa';
          const st = ['available', 'reserved', 'sold'].includes(String(r.status)) ? String(r.status) : 'available';
          const fl = ['basic', 'standard', 'premium'].includes(String(r.finish_level)) ? String(r.finish_level) : 'standard';
          await execSql(
            'INSERT INTO properties (id, title_en, title_am, type, status, price_etb, price_negotiable, area, city, address_en, address_am, bedrooms, bathrooms, area_sqm, plot_sqm, floors, parking, year_built, finish_level, finished_by_mhf, description_en, description_am, is_featured, listed_at, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.title_en ?? '', 220),
              r.title_am !== null && r.title_am !== undefined ? trunc(r.title_am, 220) : null,
              tp,
              st,
              Math.max(0, Number(r.price_etb ?? 0)),
              r.price_negotiable ? 1 : 0,
              trunc(r.area ?? '', 100),
              trunc(r.city ?? 'Addis Ababa', 80),
              trunc(r.address_en ?? '', 255),
              r.address_am !== null && r.address_am !== undefined ? trunc(r.address_am, 255) : null,
              Math.max(0, Math.min(255, Number(r.bedrooms ?? 0))),
              Math.max(0, Math.min(255, Number(r.bathrooms ?? 0))),
              Math.max(0, Number(r.area_sqm ?? 0)),
              r.plot_sqm !== null && r.plot_sqm !== undefined && r.plot_sqm !== '' ? Math.max(0, Number(r.plot_sqm)) : null,
              Math.max(0, Math.min(255, Number(r.floors ?? 1))),
              Math.max(0, Math.min(255, Number(r.parking ?? 0))),
              r.year_built !== null && r.year_built !== undefined && r.year_built !== '' ? Math.max(0, Number(r.year_built)) : null,
              fl,
              r.finished_by_mhf ? 1 : 0,
              String(r.description_en ?? ''),
              r.description_am !== null && r.description_am !== undefined ? String(r.description_am) : null,
              r.is_featured ? 1 : 0,
              toTs(r.listed_at, nowSql),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
          propertyIds.add(id);
        }
        restoredCounts.properties = propRows.length;

        // 16. property_features
        const pfRows = getRows('property_features');
        for (const r of pfRows) {
          const id = Number(r.id ?? 0);
          const pid = Number(r.property_id ?? 0);
          if (id <= 0 || !propertyIds.has(pid)) {
            apiError(400, 'Backup contains a property feature referencing a missing property.');
          }
          await execSql(
            'INSERT INTO property_features (id, property_id, feature_en, feature_am, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              pid,
              trunc(r.feature_en ?? '', 180),
              r.feature_am !== null && r.feature_am !== undefined ? trunc(r.feature_am, 180) : null,
              Math.max(0, Number(r.sort_order ?? 0)),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
            ],
            conn,
          );
        }
        restoredCounts.property_features = pfRows.length;

        // 17. property_images
        const propImgRows = getRows('property_images');
        for (const r of propImgRows) {
          const id = Number(r.id ?? 0);
          const pid = Number(r.property_id ?? 0);
          const mid = resolveMedia(r.media_id);
          if (id <= 0 || !propertyIds.has(pid) || !mid) {
            apiError(400, 'Backup contains a property image referencing a missing property or media record.');
          }
          await execSql(
            'INSERT IGNORE INTO property_images (id, property_id, media_id, sort_order, created_at) VALUES (?, ?, ?, ?, ?)',
            [id, pid, mid, Math.max(0, Number(r.sort_order ?? 0)), toTs(r.created_at, nowSql)],
            conn,
          );
        }
        restoredCounts.property_images = propImgRows.length;

        // 18. ads
        const adRows = getRows('ads');
        for (const r of adRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid ads ID in backup.');
          const rawUrl = String(r.link_url ?? '').trim();
          const url = rawUrl ? isSafeBackupUrl(rawUrl, true, false) : '#contact';
          if (rawUrl && !url) apiError(400, 'Backup contains an unsafe promotion link URL.');
          const pl = ['announcement_bar', 'home_banner', 'materials_page', 'between_sections'].includes(String(r.placement))
            ? String(r.placement)
            : 'home_banner';
          await execSql(
            'INSERT INTO ads (id, title_en, title_am, text_en, text_am, image_media_id, link_url, placement, starts_at, ends_at, is_active, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.title_en ?? '', 180),
              r.title_am !== null && r.title_am !== undefined ? trunc(r.title_am, 180) : null,
              String(r.text_en ?? ''),
              r.text_am !== null && r.text_am !== undefined ? String(r.text_am) : null,
              resolveMedia(r.image_media_id),
              trunc(url || '#contact', 500),
              pl,
              toTs(r.starts_at, null),
              toTs(r.ends_at, null),
              r.is_active ? 1 : 0,
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.ads = adRows.length;

        // 19. social_posts
        const socRows = getRows('social_posts');
        for (const r of socRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid social_posts ID in backup.');
          const plt = ['tiktok', 'youtube', 'facebook', 'direct'].includes(String(r.platform)) ? String(r.platform) : 'tiktok';
          const rawUrl = String(r.url ?? '').trim();
          const safeUrl = isSafeBackupUrl(rawUrl, true, false);
          if (!rawUrl || !safeUrl) {
            apiError(400, `Backup contains an invalid social post URL (post #${id}).`);
          }
          await execSql(
            'INSERT INTO social_posts (id, platform, url, external_id, poster_media_id, caption_en, caption_am, is_featured, sort_order, status, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              plt,
              trunc(safeUrl, 500),
              r.external_id !== null && r.external_id !== undefined ? trunc(r.external_id, 120) : null,
              resolveMedia(r.poster_media_id),
              trunc(r.caption_en ?? '', 300),
              r.caption_am !== null && r.caption_am !== undefined ? trunc(r.caption_am, 300) : null,
              r.is_featured ? 1 : 0,
              Math.max(0, Number(r.sort_order ?? 0)),
              r.status === 'draft' ? 'draft' : 'published',
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
        }
        restoredCounts.social_posts = socRows.length;

        // 20. faqs
        const faqRows = getRows('faqs');
        for (const r of faqRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid faqs ID in backup.');
          const cat = ['timelines', 'materials', 'payment'].includes(String(r.category)) ? String(r.category) : 'timelines';
          const act = ['none', 'contact', 'materials'].includes(String(r.action_type)) ? String(r.action_type) : 'none';
          await execSql(
            'INSERT INTO faqs (id, category, question_en, question_am, answer_en, answer_am, highlight_en, highlight_am, action_type, sort_order, is_published, created_at, updated_at, deleted_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              cat,
              trunc(r.question_en ?? '', 500),
              trunc(r.question_am ?? '', 500),
              String(r.answer_en ?? ''),
              String(r.answer_am ?? ''),
              trunc(r.highlight_en ?? '', 300),
              trunc(r.highlight_am ?? '', 300),
              act,
              Number(r.sort_order ?? 0),
              r.is_published ? 1 : 0,
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              toTs(r.deleted_at, null),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
            ],
            conn,
          );
        }
        restoredCounts.faqs = faqRows.length;

        // 21. estimator_trades
        const etRows = getRows('estimator_trades');
        for (const r of etRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid estimator_trades ID in backup.');
          await execSql(
            'INSERT INTO estimator_trades (id, trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, sort_order, is_active, created_at, updated_at, deleted_at, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.trade_key ?? '', 100),
              trunc(r.label_en ?? '', 160),
              trunc(r.label_am ?? '', 160),
              Math.max(0, Number(r.labor_min_per_day ?? 600)),
              Math.max(0, Number(r.labor_max_per_day ?? 1000)),
              Math.max(1, Number(r.base_days ?? 10)),
              Math.max(1, Number(r.crew_size ?? 3)),
              Math.max(0, Number(r.labor_min_per_sqm ?? 500)),
              Math.max(0, Number(r.labor_max_per_sqm ?? 800)),
              r.labor_billing_mode === 'per_sqm' ? 'per_sqm' : 'per_day',
              Number(r.sort_order ?? 1),
              r.is_active ? 1 : 0,
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              toTs(r.deleted_at, null),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
            ],
            conn,
          );
          estTradeIds.add(id);
        }
        restoredCounts.estimator_trades = etRows.length;

        // 22. estimator_trade_materials
        const etmRows = getRows('estimator_trade_materials');
        for (const r of etmRows) {
          const id = Number(r.id ?? 0);
          const tid = Number(r.estimator_trade_id ?? 0);
          if (id <= 0 || !estTradeIds.has(tid)) {
            apiError(400, 'Backup contains an estimator recipe referencing a missing trade.');
          }
          const midRaw = r.material_id !== null && r.material_id !== undefined ? Number(r.material_id) : null;
          const mid = midRaw !== null && materialIds.has(midRaw) ? midRaw : null;
          await execSql(
            'INSERT INTO estimator_trade_materials (id, estimator_trade_id, material_id, category_fallback, units_per_sqm, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              tid,
              mid,
              trunc(r.category_fallback ?? 'cement', 40),
              Math.max(0, Number(r.units_per_sqm ?? 1)),
              Number(r.sort_order ?? 1),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
            ],
            conn,
          );
        }
        restoredCounts.estimator_trade_materials = etmRows.length;

        // 22b. estimator_trade_items
        const etiRows = getRows('estimator_trade_items');
        for (const r of etiRows) {
          const id = Number(r.id ?? 0);
          const tid = Number(r.estimator_trade_id ?? 0);
          if (id <= 0 || !estTradeIds.has(tid)) {
            apiError(400, 'Backup contains an estimator work item referencing a missing trade.');
          }
          await execSql(
            'INSERT INTO estimator_trade_items (id, estimator_trade_id, item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              tid,
              trunc(r.item_key ?? `item-${id}`, 100),
              trunc(r.section_code ?? '', 20),
              trunc(r.label_en ?? '', 191),
              trunc(r.label_am ?? r.label_en ?? '', 191),
              ['sqm', 'meter', 'point', 'set', 'quote'].includes(String(r.unit_type)) ? String(r.unit_type) : 'sqm',
              Math.max(0, Number(r.default_qty_per_100_sqm ?? 100)),
              Math.max(1, Number(r.min_qty ?? 1)),
              String(r.pricing_mode) === 'quality_quote' ? 'quality_quote' : 'etb_range',
              Math.max(0, Number(r.material_min_per_unit ?? 0)),
              Math.max(0, Number(r.material_max_per_unit ?? 0)),
              Math.max(0, Number(r.labor_min_per_unit ?? 0)),
              Math.max(0, Number(r.labor_max_per_unit ?? 0)),
              r.variants_json !== null && r.variants_json !== undefined ? String(r.variants_json) : null,
              r.quality_notes_en !== null && r.quality_notes_en !== undefined ? trunc(r.quality_notes_en, 500) : null,
              r.quality_notes_am !== null && r.quality_notes_am !== undefined ? trunc(r.quality_notes_am, 500) : null,
              Number(r.sort_order ?? 1),
              r.is_active === undefined ? 1 : r.is_active ? 1 : 0,
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
            ],
            conn,
          );
        }
        restoredCounts.estimator_trade_items = etiRows.length;

        // 23. inquiries
        const inqRows = getRows('inquiries');
        for (const r of inqRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid inquiries ID in backup.');
          const tp = ['quote', 'material_price', 'property', 'general'].includes(String(r.type)) ? String(r.type) : 'quote';
          const st = ['new', 'contacted', 'quoted', 'won', 'closed'].includes(String(r.status)) ? String(r.status) : 'new';
          const mid = r.material_id !== null && r.material_id !== undefined && materialIds.has(Number(r.material_id)) ? Number(r.material_id) : null;
          const sid = r.supplier_id !== null && r.supplier_id !== undefined && supplierIds.has(Number(r.supplier_id)) ? Number(r.supplier_id) : null;
          const pid = r.property_id !== null && r.property_id !== undefined && propertyIds.has(Number(r.property_id)) ? Number(r.property_id) : null;
          await execSql(
            'INSERT INTO inquiries (id, reference_code, type, status, is_read, customer_name, phone, email, site_location, property_type, property_category, area_sqm, desired_style, message, material_id, supplier_id, quoted_price, property_id, source_page, assigned_to, created_at, updated_at, created_by, updated_by, deleted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              trunc(r.reference_code ?? `MF-RESTORE-${id}`, 32),
              tp,
              st,
              r.is_read ? 1 : 0,
              trunc(r.customer_name ?? '', 160),
              trunc(r.phone ?? '', 40),
              r.email !== null && r.email !== undefined ? trunc(r.email, 191) : null,
              r.site_location !== null && r.site_location !== undefined ? trunc(r.site_location, 191) : null,
              r.property_type !== null && r.property_type !== undefined ? trunc(r.property_type, 80) : null,
              r.property_category !== null && r.property_category !== undefined ? trunc(r.property_category, 40) : null,
              r.area_sqm !== null && r.area_sqm !== undefined ? trunc(r.area_sqm, 40) : null,
              r.desired_style !== null && r.desired_style !== undefined ? trunc(r.desired_style, 60) : null,
              String(r.message ?? ''),
              mid,
              sid,
              r.quoted_price !== null && r.quoted_price !== undefined && r.quoted_price !== '' ? Number(r.quoted_price) : null,
              pid,
              r.source_page !== null && r.source_page !== undefined ? trunc(r.source_page, 191) : null,
              resolveUser(r.assigned_to),
              toTs(r.created_at, nowSql),
              toTs(r.updated_at, nowSql),
              resolveUser(r.created_by),
              resolveUser(r.updated_by),
              toTs(r.deleted_at, null),
            ],
            conn,
          );
          inquiryIds.add(id);
        }
        restoredCounts.inquiries = inqRows.length;

        // 24. inquiry_trades
        const itRows = getRows('inquiry_trades');
        for (const r of itRows) {
          const id = Number(r.id ?? 0);
          const iid = Number(r.inquiry_id ?? 0);
          if (id <= 0 || !inquiryIds.has(iid)) {
            apiError(400, 'Backup contains an inquiry trade referencing a missing inquiry.');
          }
          await execSql(
            'INSERT INTO inquiry_trades (id, inquiry_id, trade, created_at) VALUES (?, ?, ?, ?)',
            [id, iid, trunc(r.trade ?? '', 80), toTs(r.created_at, nowSql)],
            conn,
          );
        }
        restoredCounts.inquiry_trades = itRows.length;

        // 25. inquiry_notes
        const inRows = getRows('inquiry_notes');
        for (const r of inRows) {
          const id = Number(r.id ?? 0);
          const iid = Number(r.inquiry_id ?? 0);
          if (id <= 0 || !inquiryIds.has(iid)) {
            apiError(400, 'Backup contains an inquiry note referencing a missing inquiry.');
          }
          await execSql(
            'INSERT INTO inquiry_notes (id, inquiry_id, user_id, note, created_at) VALUES (?, ?, ?, ?, ?)',
            [id, iid, resolveUser(r.user_id), String(r.note ?? ''), toTs(r.created_at, nowSql)],
            conn,
          );
        }
        restoredCounts.inquiry_notes = inRows.length;

        // 26. notification_log
        const nlRows = getRows('notification_log');
        for (const r of nlRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid notification_log ID in backup.');
          const iid = r.inquiry_id !== null && r.inquiry_id !== undefined && inquiryIds.has(Number(r.inquiry_id)) ? Number(r.inquiry_id) : null;
          await execSql(
            'INSERT INTO notification_log (id, inquiry_id, to_email, subject, status, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              iid,
              trunc(r.to_email ?? '', 191),
              trunc(r.subject ?? '', 255),
              r.status === 'failed' ? 'failed' : 'sent',
              r.error !== null && r.error !== undefined ? String(r.error) : null,
              toTs(r.created_at, nowSql),
            ],
            conn,
          );
        }
        restoredCounts.notification_log = nlRows.length;

        // 27. activity_log
        const alRows = getRows('activity_log');
        const validActions = ['login', 'logout', 'create', 'update', 'delete', 'restore', 'import', 'setting'];
        for (const r of alRows) {
          const id = Number(r.id ?? 0);
          if (id <= 0) apiError(400, 'Invalid activity_log ID in backup.');
          const act = validActions.includes(String(r.action)) ? String(r.action) : 'setting';
          await execSql(
            'INSERT INTO activity_log (id, user_id, action, module, record_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              id,
              resolveUser(r.user_id),
              act,
              trunc(r.module ?? 'system', 60),
              r.record_id !== null && r.record_id !== undefined ? trunc(r.record_id, 64) : null,
              trunc(r.summary ?? '', 500),
              toTs(r.created_at, nowSql),
            ],
            conn,
          );
        }
        restoredCounts.activity_log = alRows.length;

        const rawBlobs = Array.isArray(body.mediaBlobs) ? (body.mediaBlobs as Array<Record<string, unknown>>) : [];
        let restoredBlobsCount = 0;
        const uploadsDir = getUploadsDir();
        for (const blob of rawBlobs) {
          if (!blob || typeof blob !== 'object') continue;
          const canonSn = canonicalizeUploadUrl(String(blob.stored_name ?? ''));
          const fnMatch = canonSn.match(/(?:^|\/)uploads\/([a-zA-Z0-9._-]+)(?:\?.*)?$/i);
          const b64 = String(blob.data_base64 ?? '').replace(/\s+/g, '');
          if (!fnMatch || !b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) continue;
          const buf = Buffer.from(b64, 'base64');
          if (!buf.length || buf.length > 8 * 1024 * 1024) continue;
          const mime = trunc(blob.mime_type ?? 'image/jpeg', 80);
          const canonicalSn = `/uploads/${fnMatch[1]}`;
          try {
            const dest = path.join(uploadsDir, fnMatch[1]);
            fs.writeFileSync(dest, buf);
          } catch {
            // Disk cache write best effort; DB media_blobs is primary persistent store
          }
          await persistMediaBlob(canonicalSn, mime, buf, conn);
          restoredBlobsCount++;
        }
        if (restoredBlobsCount > 0) {
          restoredCounts.media_blobs = restoredBlobsCount;
        }

        await logActivity(req, uid, 'restore', 'system', 'backup', 'Restored full database backup (admin accounts preserved)', conn);
      });

      return {
        status: 200,
        body: {
          ok: true,
          restoredCounts,
          restoredAt: new Date().toISOString(),
        },
      };
    }
  }

  return undefined;
}
