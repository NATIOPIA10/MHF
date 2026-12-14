import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import type {Request} from 'express';
import type {PoolConnection, RowDataPacket} from 'mysql2/promise';
import {execSql, queryOne, queryRows, withTransaction} from '../db';
import {
  apiError,
  formatPublicMediaUrl,
  formatPublicUser,
  getClientIp,
  isSafeLinkUrl,
  parseNumericId,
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
    trades: tradeRows.map((t) => String(t.trade)),
    propertyType: String(row.property_type ?? ''),
    areaSqm: row.area_sqm !== null && row.area_sqm !== undefined ? String(row.area_sqm) : null,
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
          'INSERT INTO inquiries (reference_code, type, status, is_read, customer_name, phone, email, property_type, area_sqm, message, material_id, supplier_id, quoted_price, property_id, source_page, ip_address, user_agent_hash, created_by, updated_by) VALUES (?, ?, "new", 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [
            refCode,
            type,
            customerName.slice(0, 160),
            phone.slice(0, 40),
            email ? email.slice(0, 191) : null,
            body.propertyType ? String(body.propertyType).trim().slice(0, 80) : null,
            body.areaSqm ? String(body.areaSqm).trim().slice(0, 40) : null,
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
          kvUpdates.brand_logo = [uploaded.stored, 'hero'];
        } else {
          if (rawLogo.toLowerCase().startsWith('data:') || !isSafeLinkUrl(rawLogo, false)) {
            apiError(400, 'Brand logo must be a valid uploaded image or safe URL.');
          }
          kvUpdates.brand_logo = [rawLogo, 'hero'];
        }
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
      apiError(501, 'SQL backup restore via Node runtime is not enabled; restore directly via mysqldump or mhf_import_all.sql.');
    }
  }

  return undefined;
}
