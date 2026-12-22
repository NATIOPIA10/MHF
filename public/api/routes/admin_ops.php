<?php
/**
 * Admin operations & lead routes:
 *   GET    /dashboard?staleDays=14
 *   GET    /inquiries
 *   GET    /inquiries/:id
 *   POST   /inquiries                (supports public quote submission with rate limiting OR admin create)
 *   PATCH  /inquiries/:id/status
 *   PATCH  /inquiries/:id/read
 *   POST   /inquiries/:id/notes
 *   DELETE /inquiries/:id
 *   POST   /inquiries/:id/restore
 *   DELETE /inquiries/:id/hard       (owner only)
 *   GET    /notifications
 *   POST   /notifications/test
 *   GET    /activity                 (owner only)
 *   GET    /settings
 *   PUT    /settings                 (owner only)
 *   GET    /users                    (owner only)
 *   POST   /users                    (owner only)
 *   PATCH  /users/:id                (owner only)
 *   DELETE /users/:id                (owner only)
 *   GET    /system/backup            (owner only)
 *   POST   /system/restore           (owner only)
 *   POST   /system/reset             (owner only)
 */

declare(strict_types=1);

if (!defined('MHF_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function hydrateInquiry(PDO $pdo, array $row): array
{
    $id = (int) $row['id'];

    $tradeStmt = $pdo->prepare('SELECT trade FROM inquiry_trades WHERE inquiry_id = :id ORDER BY id ASC');
    $tradeStmt->execute([':id' => $id]);
    $trades = array_map(static fn (array $r): string => (string) $r['trade'], $tradeStmt->fetchAll());

    $noteStmt = $pdo->prepare(
        'SELECT n.id, n.user_id, COALESCE(u.name, "Admin") AS author_name, n.note, n.created_at '
        . 'FROM inquiry_notes n LEFT JOIN users u ON u.id = n.user_id '
        . 'WHERE n.inquiry_id = :id ORDER BY n.created_at ASC'
    );
    $noteStmt->execute([':id' => $id]);
    $notes = array_map(static fn (array $n): array => [
        'id'         => (string) $n['id'],
        'authorId'   => $n['user_id'] !== null ? (string) $n['user_id'] : '0',
        'authorName' => (string) $n['author_name'],
        'text'       => (string) $n['note'],
        'createdAt'  => toIsoDate((string) $n['created_at']) ?? gmdate('c'),
    ], $noteStmt->fetchAll());

    $matName = null;
    if ($row['material_id'] !== null) {
        $mStmt = $pdo->prepare('SELECT name_en FROM materials WHERE id = :id LIMIT 1');
        $mStmt->execute([':id' => (int) $row['material_id']]);
        $mRow = $mStmt->fetch();
        $matName = $mRow ? (string) $mRow['name_en'] : null;
    }

    $supName = null;
    if ($row['supplier_id'] !== null) {
        $sStmt = $pdo->prepare('SELECT name_en FROM suppliers WHERE id = :id LIMIT 1');
        $sStmt->execute([':id' => (int) $row['supplier_id']]);
        $sRow = $sStmt->fetch();
        $supName = $sRow ? (string) $sRow['name_en'] : null;
    }

    $propTitle = null;
    if ($row['property_id'] !== null) {
        $pStmt = $pdo->prepare('SELECT title_en FROM properties WHERE id = :id LIMIT 1');
        $pStmt->execute([':id' => (int) $row['property_id']]);
        $pRow = $pStmt->fetch();
        $propTitle = $pRow ? (string) $pRow['title_en'] : null;
    }

    return [
        'id'             => (string) $row['id'],
        'referenceCode'  => (string) $row['reference_code'],
        'type'           => (string) $row['type'],
        'status'         => (string) $row['status'],
        'read'           => ((int) $row['is_read']) === 1,
        'customerName'   => (string) $row['customer_name'],
        'phone'          => (string) $row['phone'],
        'email'            => (string) ($row['email'] ?? ''),
        'siteLocation'     => isset($row['site_location']) && $row['site_location'] !== null ? (string) $row['site_location'] : null,
        'trades'           => $trades,
        'propertyType'     => (string) ($row['property_type'] ?? ''),
        'propertyCategory' => isset($row['property_category']) && $row['property_category'] !== null ? (string) $row['property_category'] : null,
        'areaSqm'          => $row['area_sqm'] !== null ? (string) $row['area_sqm'] : null,
        'desiredStyle'     => isset($row['desired_style']) && $row['desired_style'] !== null ? (string) $row['desired_style'] : null,
        'message'          => (string) $row['message'],
        'materialId'     => $row['material_id'] !== null ? (string) $row['material_id'] : null,
        'materialName'   => $matName,
        'supplierId'     => $row['supplier_id'] !== null ? (string) $row['supplier_id'] : null,
        'supplierName'   => $supName,
        'quotedPriceETB' => $row['quoted_price'] !== null ? (float) $row['quoted_price'] : null,
        'propertyId'     => $row['property_id'] !== null ? (string) $row['property_id'] : null,
        'propertyTitle'  => $propTitle,
        'notes'          => $notes,
        'createdAt'      => toIsoDate((string) $row['created_at']) ?? gmdate('c'),
        'updatedAt'      => toIsoDate((string) $row['updated_at']) ?? gmdate('c'),
        'deletedAt'      => toIsoDate($row['deleted_at'] ?? null),
    ];
}

function enforcePublicInquiryRateLimit(PDO $pdo, string $ip): void
{
    $rateKey = 'inquiry:' . $ip;
    $stmt = $pdo->prepare('SELECT id, hits, window_start FROM rate_limits WHERE rate_key = :k LIMIT 1');
    $stmt->execute([':k' => $rateKey]);
    $row = $stmt->fetch();

    if (!$row) {
        $ins = $pdo->prepare('INSERT INTO rate_limits (rate_key, hits, window_start) VALUES (:k, 1, NOW())');
        $ins->execute([':k' => $rateKey]);
        return;
    }

    $windowTs = strtotime((string) $row['window_start']) ?: 0;
    if ((time() - $windowTs) > 3600) {
        $reset = $pdo->prepare('UPDATE rate_limits SET hits = 1, window_start = NOW() WHERE id = :id');
        $reset->execute([':id' => (int) $row['id']]);
        return;
    }

    if ((int) $row['hits'] >= 10) {
        apiError(429, 'Too many inquiry submissions from this IP. Please try again shortly.');
    }

    $inc = $pdo->prepare('UPDATE rate_limits SET hits = hits + 1 WHERE id = :id');
    $inc->execute([':id' => (int) $row['id']]);
}

function generateReferenceCode(PDO $pdo): string
{
    $year = gmdate('Y');
    $prefix = "MF-{$year}-";
    $stmt = $pdo->prepare(
        'SELECT reference_code FROM inquiries WHERE reference_code LIKE :prefix ORDER BY id DESC LIMIT 1 FOR UPDATE'
    );
    $stmt->execute([':prefix' => $prefix . '%']);
    $last = $stmt->fetch();

    $nextNum = 1;
    if ($last && preg_match('/^MF-\d{4}-(\d+)$/', (string) $last['reference_code'], $m)) {
        $nextNum = ((int) $m[1]) + 1;
    }
    return $prefix . str_pad((string) $nextNum, 4, '0', STR_PAD_LEFT);
}

function loadSiteSettingsPayload(PDO $pdo): array
{
    $rows = $pdo->query('SELECT setting_key, setting_value, updated_at FROM settings WHERE deleted_at IS NULL')->fetchAll();
    $map = [];
    $latestUpdate = null;
    foreach ($rows as $row) {
        $map[(string) $row['setting_key']] = (string) ($row['setting_value'] ?? '');
        if ($latestUpdate === null || strcmp((string) $row['updated_at'], $latestUpdate) > 0) {
            $latestUpdate = (string) $row['updated_at'];
        }
    }

    $profile = $pdo->query('SELECT * FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1')->fetch() ?: [];
    $teamRows = $pdo->query(
        'SELECT t.*, m.stored_name AS photo_path '
        . 'FROM team_members t '
        . 'LEFT JOIN media m ON m.id = t.photo_id AND m.deleted_at IS NULL '
        . 'WHERE t.deleted_at IS NULL ORDER BY t.sort_order ASC, t.id ASC'
    )->fetchAll();

    $socialPlatforms = ['tiktok', 'youtube', 'facebook', 'telegram', 'instagram'];
    $socialLinks = [];
    foreach ($socialPlatforms as $platform) {
        $socialLinks[] = [
            'id'      => $platform,
            'enabled' => ($map["social_{$platform}_enabled"] ?? '0') === '1',
            'url'     => $map["social_{$platform}_url"] ?? '',
        ];
    }

    $team = array_map(static fn (array $t): array => [
        'id'    => (string) $t['id'],
        'name'  => ['en' => (string) $t['name'], 'am' => (string) $t['name']],
        'role'  => ['en' => (string) $t['role_en'], 'am' => (string) ($t['role_am'] ?? $t['role_en'])],
        'photo' => formatPublicMediaUrl((string) ($t['photo_path'] ?? '')),
    ], $teamRows);

    return [
        'phone' => $map['contact_phone'] ?? '',
        'email' => $map['contact_email'] ?? '',
        'address' => [
            'en' => $map['office_address_en'] ?? 'Addis Ababa, Ethiopia',
            'am' => $map['office_address_am'] ?? 'አዲስ አበባ፣ ኢትዮጵያ',
        ],
        'workingHours' => [
            'en' => $map['working_hours_en'] ?? '',
            'am' => $map['working_hours_am'] ?? '',
        ],
        'heroHeadline' => [
            'en' => $map['hero_headline_en'] ?? 'Modern Home Finishing',
            'am' => $map['hero_headline_am'] ?? 'ሞደርን ሆም ፊኒሺንግ',
        ],
        'heroSubtitle' => [
            'en' => $map['hero_subtitle_en'] ?? '',
            'am' => $map['hero_subtitle_am'] ?? '',
        ],
        'licenseName' => $map['license_name'] ?? (
            stripos((string) ($profile['story_en'] ?? ''), 'Tilahun Building Contractor') !== false
                ? 'TILAHUN BUILDING CONTRACTOR'
                : ''
        ),
        'establishedEc' => $map['established_ec'] ?? (
            preg_match('/\b(19|20)\d{2}\s*E\.C\./i', (string) ($profile['story_en'] ?? ''), $m)
                ? strtoupper(preg_replace('/\s+/', ' ', trim($m[0])))
                : ''
        ),
        'logo' => formatPublicMediaUrl($map['brand_logo'] ?? ''),
        'pageVisibility' => [
            'properties' => ($map['page_properties_enabled'] ?? '1') !== '0',
            'materials' => ($map['page_materials_enabled'] ?? '1') !== '0',
            'partners' => ($map['page_partners_enabled'] ?? '1') !== '0',
        ],
        'socialLinks' => $socialLinks,
        'companyProfile' => [
            'story' => [
                'en' => (string) ($profile['story_en'] ?? ''),
                'am' => (string) ($profile['story_am'] ?? ''),
            ],
            'mission' => [
                'en' => (string) ($profile['mission_en'] ?? ''),
                'am' => (string) ($profile['mission_am'] ?? ''),
            ],
            'vision' => [
                'en' => (string) ($profile['vision_en'] ?? ''),
                'am' => (string) ($profile['vision_am'] ?? ''),
            ],
            'yearsExperience' => (int) ($profile['years_experience'] ?? 0),
            'stats' => [
                [
                    'id'    => 'projects',
                    'value' => (string) ($profile['projects_completed'] ?? 0),
                    'label' => ['en' => 'Projects Completed', 'am' => 'የተጠናቀቁ ፕሮጀክቶች'],
                ],
                [
                    'id'    => 'clients',
                    'value' => (string) ($profile['happy_clients'] ?? 0),
                    'label' => ['en' => 'Happy Clients', 'am' => 'ደስተኛ ደንበኞች'],
                ],
            ],
            'team' => $team,
            'values' => [
                [
                    'id'    => 'quality',
                    'title' => [
                        'en' => $map['value_quality_title_en'] ?? 'High Quality',
                        'am' => $map['value_quality_title_am'] ?? 'ከፍተኛ ጥራት',
                    ],
                    'description' => [
                        'en' => $map['value_quality_desc_en'] ?? 'We deliver all our work with great care, ensuring that high quality standards are maintained.',
                        'am' => $map['value_quality_desc_am'] ?? 'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
                    ],
                ],
                [
                    'id'    => 'punctuality',
                    'title' => [
                        'en' => $map['value_punctuality_title_en'] ?? 'Punctuality',
                        'am' => $map['value_punctuality_title_am'] ?? 'ሰዓት አክባሪነት',
                    ],
                    'description' => [
                        'en' => $map['value_punctuality_desc_en'] ?? 'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.',
                        'am' => $map['value_punctuality_desc_am'] ?? 'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
                    ],
                ],
            ],
            'trackRecord' => [
                'en' => $map['track_record_en'] ?? 'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.',
                'am' => $map['track_record_am'] ?? 'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።',
            ],
            'realEstateProjects' => $map['real_estate_projects'] ?? 'Trakon Real Estate, Noh Real Estate, Reality Real Estate, Palm Real Estate, Hosea Real Estate',
            'addisAreas'         => $map['addis_areas'] ?? 'Lebu, Jemo, Likanda, Bulbula, Bole, Gerji, Ayat, Haile Garment, Enkulal Fabrika, Piazza, Arat Kilo, Alem Bank, Legetafo',
            'regionalCities'     => $map['regional_cities'] ?? 'Adama, Ambo, Welenchiti, Harar, Dire Dawa',
        ],
        'notifications' => [
            'alertRecipientEmail' => $map['alert_recipient_email'] ?? '',
            'fromMailboxName'     => $map['alert_from_name'] ?? 'Modern Home Finishing',
        ],
        'updatedAt' => toIsoDate($latestUpdate) ?? gmdate('c'),
    ];
}

function handleAdminOpsRoute(PDO $pdo, string $method, array $segments): bool
{
    $root = $segments[0] ?? '';

    // -------------------------------------------------------------------------
    // Dashboard Summary
    // -------------------------------------------------------------------------
    if ($root === 'dashboard' && $method === 'GET') {
        requireAuth($pdo);
        $staleDays = isset($_GET['staleDays']) && ctype_digit((string) $_GET['staleDays'])
            ? max(1, min(365, (int) $_GET['staleDays']))
            : 14;

        $inqRow = $pdo->query(
            "SELECT "
            . "COUNT(*) AS total_count, "
            . "SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_count, "
            . "SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread_count, "
            . "SUM(CASE WHEN status = 'new' AND created_at < (NOW() - INTERVAL 24 HOUR) THEN 1 ELSE 0 END) AS over24h_count, "
            . "SUM(CASE WHEN status = 'contacted' THEN 1 ELSE 0 END) AS contacted_count, "
            . "SUM(CASE WHEN status = 'quoted' THEN 1 ELSE 0 END) AS quoted_count, "
            . "SUM(CASE WHEN status = 'won' THEN 1 ELSE 0 END) AS won_count, "
            . "SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed_count, "
            . "SUM(CASE WHEN type = 'quote' THEN 1 ELSE 0 END) AS type_quote, "
            . "SUM(CASE WHEN type = 'property' THEN 1 ELSE 0 END) AS type_property, "
            . "SUM(CASE WHEN type = 'material_price' THEN 1 ELSE 0 END) AS type_material_price, "
            . "SUM(CASE WHEN type = 'general' THEN 1 ELSE 0 END) AS type_general "
            . "FROM inquiries WHERE deleted_at IS NULL"
        )->fetch() ?: [];

        $propRow = $pdo->query(
            "SELECT "
            . "SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available_count, "
            . "SUM(CASE WHEN status = 'reserved' THEN 1 ELSE 0 END) AS reserved_count, "
            . "SUM(CASE WHEN status = 'sold' THEN 1 ELSE 0 END) AS sold_count, "
            . "COALESCE(SUM(CASE WHEN status IN ('available', 'reserved') THEN price_etb ELSE 0 END), 0) AS active_portfolio_etb "
            . "FROM properties WHERE deleted_at IS NULL"
        )->fetch() ?: [];

        $availableProps = (int) ($propRow['available_count'] ?? 0);
        $reservedProps = (int) ($propRow['reserved_count'] ?? 0);
        $soldProps = (int) ($propRow['sold_count'] ?? 0);

        $projRow = $pdo->query(
            "SELECT "
            . "SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS pub_count, "
            . "SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) AS draft_count "
            . "FROM projects WHERE deleted_at IS NULL"
        )->fetch() ?: [];

        $publishedMats = (int) $pdo->query("SELECT COUNT(*) FROM materials WHERE deleted_at IS NULL AND status = 'published'")->fetchColumn();
        $activePricesCount = (int) $pdo->query(
            'SELECT COUNT(*) FROM material_prices mp '
            . 'INNER JOIN materials m ON m.id = mp.material_id '
            . 'INNER JOIN suppliers s ON s.id = mp.supplier_id '
            . 'WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND s.deleted_at IS NULL'
        )->fetchColumn();

        $publishedSuppliers = (int) $pdo->query("SELECT COUNT(*) FROM suppliers WHERE deleted_at IS NULL AND status = 'published'")->fetchColumn();
        $publishedPartners = (int) $pdo->query("SELECT COUNT(*) FROM partners WHERE deleted_at IS NULL AND status = 'published'")->fetchColumn();
        $publishedSocial = (int) $pdo->query("SELECT COUNT(*) FROM social_posts WHERE deleted_at IS NULL AND status = 'published'")->fetchColumn();

        $staleStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM material_prices mp '
            . 'INNER JOIN materials m ON m.id = mp.material_id '
            . 'INNER JOIN suppliers s ON s.id = mp.supplier_id '
            . 'WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND s.deleted_at IS NULL '
            . 'AND mp.price_updated_at < (NOW() - INTERVAL :days DAY)'
        );
        $staleStmt->bindValue(':days', $staleDays, PDO::PARAM_INT);
        $staleStmt->execute();
        $staleCount = (int) $staleStmt->fetchColumn();

        $activeAdsCount = (int) $pdo->query('SELECT COUNT(*) FROM v_active_ads')->fetchColumn();

        $cpRow = $pdo->query(
            'SELECT years_experience, projects_completed, happy_clients FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1'
        )->fetch() ?: [];

        // Last 6 rolling 7-day weeks (W-5 .. This wk)
        $weekLabels = [5 => 'W-5', 4 => 'W-4', 3 => 'W-3', 2 => 'W-2', 1 => 'Last wk', 0 => 'This wk'];
        $weekly = [];
        for ($w = 5; $w >= 0; $w--) {
            $startDay = $w * 7 + 6;
            $endDay = $w * 7;
            $weekStmt = $pdo->prepare(
                'SELECT COUNT(*) AS cnt FROM inquiries '
                . 'WHERE deleted_at IS NULL '
                . 'AND DATE(created_at) BETWEEN DATE_SUB(CURDATE(), INTERVAL :sday DAY) AND DATE_SUB(CURDATE(), INTERVAL :eday DAY)'
            );
            $weekStmt->bindValue(':sday', $startDay, PDO::PARAM_INT);
            $weekStmt->bindValue(':eday', $endDay, PDO::PARAM_INT);
            $weekStmt->execute();
            $weekly[] = [
                'label' => $weekLabels[$w],
                'count' => (int) ($weekStmt->fetchColumn() ?: 0),
            ];
        }

        // Last 7 days daily trend
        $daily = [];
        for ($i = 6; $i >= 0; $i--) {
            $dayStmt = $pdo->prepare(
                'SELECT DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL :d1 DAY), "%b %e") AS lbl, '
                . 'COUNT(*) AS cnt FROM inquiries '
                . 'WHERE deleted_at IS NULL AND DATE(created_at) = DATE_SUB(CURDATE(), INTERVAL :d2 DAY)'
            );
            $dayStmt->bindValue(':d1', $i, PDO::PARAM_INT);
            $dayStmt->bindValue(':d2', $i, PDO::PARAM_INT);
            $dayStmt->execute();
            $dRow = $dayStmt->fetch();
            $daily[] = [
                'label' => (string) ($dRow['lbl'] ?? ''),
                'count' => (int) ($dRow['cnt'] ?? 0),
            ];
        }

        $latestRows = $pdo->query(
            'SELECT * FROM inquiries WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 5'
        )->fetchAll();
        $latestInquiries = array_map(fn (array $r): array => hydrateInquiry($pdo, $r), $latestRows);

        $actRows = $pdo->query(
            'SELECT a.*, COALESCE(u.name, "System") AS actor_name, COALESCE(u.role, "editor") AS actor_role '
            . 'FROM activity_log a LEFT JOIN users u ON u.id = a.user_id '
            . 'ORDER BY a.created_at DESC LIMIT 8'
        )->fetchAll();
        $recentActivity = array_map(static fn (array $a): array => [
            'id'        => (string) $a['id'],
            'actorId'   => $a['user_id'] !== null ? (string) $a['user_id'] : '0',
            'actorName' => (string) $a['actor_name'],
            'actorRole' => (string) $a['actor_role'],
            'action'    => $a['action'] === 'setting' ? 'setting_change' : (string) $a['action'],
            'module'    => (string) $a['module'],
            'targetId'  => (string) ($a['record_id'] ?? ''),
            'summary'   => (string) $a['summary'],
            'createdAt' => toIsoDate((string) $a['created_at']) ?? gmdate('c'),
        ], $actRows);

        apiJson([
            'newInquiriesCount'          => (int) ($inqRow['new_count'] ?? 0),
            'unreadInquiriesCount'       => (int) ($inqRow['unread_count'] ?? 0),
            'unansweredOver24hCount'     => (int) ($inqRow['over24h_count'] ?? 0),
            'totalInquiriesCount'        => (int) ($inqRow['total_count'] ?? 0),
            'inquiriesByStatus'          => [
                'new'       => (int) ($inqRow['new_count'] ?? 0),
                'contacted' => (int) ($inqRow['contacted_count'] ?? 0),
                'quoted'    => (int) ($inqRow['quoted_count'] ?? 0),
                'won'       => (int) ($inqRow['won_count'] ?? 0),
                'closed'    => (int) ($inqRow['closed_count'] ?? 0),
            ],
            'inquiriesByType'            => [
                'quote'          => (int) ($inqRow['type_quote'] ?? 0),
                'property'       => (int) ($inqRow['type_property'] ?? 0),
                'material_price' => (int) ($inqRow['type_material_price'] ?? 0),
                'general'        => (int) ($inqRow['type_general'] ?? 0),
            ],
            'activeListingsCount'        => $availableProps + $reservedProps,
            'availablePropertiesCount'   => $availableProps,
            'reservedPropertiesCount'    => $reservedProps,
            'soldPropertiesCount'        => $soldProps,
            'activePropertyPortfolioETB' => (float) ($propRow['active_portfolio_etb'] ?? 0),
            'publishedProjectsCount'     => (int) ($projRow['pub_count'] ?? 0),
            'draftProjectsCount'         => (int) ($projRow['draft_count'] ?? 0),
            'publishedMaterialsCount'    => $publishedMats,
            'activePricesCount'          => $activePricesCount,
            'stalePricesCount'           => $staleCount,
            'publishedSuppliersCount'    => $publishedSuppliers,
            'publishedPartnersCount'     => $publishedPartners,
            'publishedSocialPostsCount'  => $publishedSocial,
            'activeAdsCount'             => $activeAdsCount,
            'companyStats'               => [
                'yearsExperience'   => (int) ($cpRow['years_experience'] ?? 0),
                'projectsCompleted' => (int) ($cpRow['projects_completed'] ?? 0),
                'happyClients'      => (int) ($cpRow['happy_clients'] ?? 0),
            ],
            'weeklyInquiries'            => $weekly,
            'dailyInquiries'             => $daily,
            'latestInquiries'            => $latestInquiries,
            'recentActivity'             => $recentActivity,
            'generatedAt'                => gmdate('c'),
        ]);
    }

    // -------------------------------------------------------------------------
    // Inquiries (Public POST + Admin Management)
    // -------------------------------------------------------------------------
    if ($root === 'inquiries') {
        $idStr = $segments[1] ?? null;
        $subAction = $segments[2] ?? null;

        if ($method === 'GET' && $idStr === null) {
            requireAuth($pdo);
            $includeDeleted = ($_GET['includeDeleted'] ?? '0') === '1';
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM inquiries {$where} ORDER BY created_at DESC")->fetchAll();
            apiJson(array_map(fn (array $r): array => hydrateInquiry($pdo, $r), $rows));
        }

        if ($method === 'GET' && $idStr !== null && $subAction === null) {
            requireAuth($pdo);
            $id = parseNumericId($idStr);
            $stmt = $pdo->prepare('SELECT * FROM inquiries WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $row = $stmt->fetch();
            apiJson($row ? hydrateInquiry($pdo, $row) : null);
        }

        if ($method === 'POST' && $idStr === null) {
            $isAdminSession = isset($_SESSION['user_id']);
            if ($isAdminSession) {
                verifyCsrfToken();
                $actor = requireAuth($pdo);
                $actorId = (int) $actor['id'];
            } else {
                enforcePublicInquiryRateLimit($pdo, getClientIp());
                $actorId = null;
            }

            $body = readJsonBody();
            $customerName = trim((string) ($body['customerName'] ?? ''));
            $phone = trim((string) ($body['phone'] ?? ''));
            $email = trim((string) ($body['email'] ?? ''));
            $message = trim((string) ($body['message'] ?? ''));
            $type = (string) ($body['type'] ?? 'quote');
            $allowedTypes = ['quote', 'material_price', 'property', 'general'];
            if (!in_array($type, $allowedTypes, true)) {
                $type = 'quote';
            }

            if ($customerName === '' || $phone === '') {
                apiError(400, 'Customer name and phone number are required.');
            }
            if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                apiError(400, 'Please enter a valid email address.');
            }

            $trades = is_array($body['trades'] ?? null) ? $body['trades'] : [];
            $materialId = isset($body['materialId']) && ctype_digit((string) $body['materialId']) ? (int) $body['materialId'] : null;
            $supplierId = isset($body['supplierId']) && ctype_digit((string) $body['supplierId']) ? (int) $body['supplierId'] : null;
            $propertyId = isset($body['propertyId']) && ctype_digit((string) $body['propertyId']) ? (int) $body['propertyId'] : null;
            $quotedPrice = isset($body['quotedPriceETB']) && is_numeric($body['quotedPriceETB']) ? (float) $body['quotedPriceETB'] : null;

            $pdo->beginTransaction();
            try {
                $refCode = generateReferenceCode($pdo);
                $ins = $pdo->prepare(
                    'INSERT INTO inquiries (reference_code, type, status, is_read, customer_name, phone, email, '
                    . 'site_location, property_type, property_category, area_sqm, desired_style, message, '
                    . 'material_id, supplier_id, quoted_price, property_id, source_page, ip_address, user_agent_hash, created_by, updated_by) '
                    . 'VALUES (:ref, :type, "new", 0, :name, :phone, :email, :sloc, :ptype, :pcat, :area, :style, :msg, '
                    . ':mid, :sid, :qprice, :pid, :src, :ip, :uahash, :cby, :uby)'
                );
                $siteLocVal = isset($body['siteLocation']) ? trim((string) $body['siteLocation']) : '';
                $propCatVal = isset($body['propertyCategory']) ? trim((string) $body['propertyCategory']) : '';
                $styleVal = isset($body['desiredStyle']) ? trim((string) $body['desiredStyle']) : '';
                $ins->execute([
                    ':ref'    => $refCode,
                    ':type'   => $type,
                    ':name'   => mb_substr($customerName, 0, 160, 'UTF-8'),
                    ':phone'  => mb_substr($phone, 0, 40, 'UTF-8'),
                    ':email'  => $email !== '' ? mb_substr($email, 0, 191, 'UTF-8') : null,
                    ':sloc'   => $siteLocVal !== '' ? mb_substr($siteLocVal, 0, 191, 'UTF-8') : null,
                    ':ptype'  => isset($body['propertyType']) ? mb_substr(trim((string) $body['propertyType']), 0, 80, 'UTF-8') : null,
                    ':pcat'   => $propCatVal !== '' ? mb_substr($propCatVal, 0, 40, 'UTF-8') : null,
                    ':area'   => isset($body['areaSqm']) ? mb_substr(trim((string) $body['areaSqm']), 0, 40, 'UTF-8') : null,
                    ':style'  => $styleVal !== '' ? mb_substr($styleVal, 0, 60, 'UTF-8') : null,
                    ':msg'    => $message !== '' ? $message : 'Quote inquiry submitted via website.',
                    ':mid'    => $materialId,
                    ':sid'    => $supplierId,
                    ':qprice' => $quotedPrice,
                    ':pid'    => $propertyId,
                    ':src'    => isset($body['sourcePage']) ? substr((string) $body['sourcePage'], 0, 191) : null,
                    ':ip'     => getClientIp(),
                    ':uahash' => hash('sha256', (string) ($_SERVER['HTTP_USER_AGENT'] ?? '')),
                    ':cby'    => $actorId,
                    ':uby'    => $actorId,
                ]);

                $newId = (int) $pdo->lastInsertId();
                $tradeStmt = $pdo->prepare('INSERT IGNORE INTO inquiry_trades (inquiry_id, trade) VALUES (:iid, :trade)');
                foreach ($trades as $trade) {
                    $cleanTrade = trim((string) $trade);
                    if ($cleanTrade !== '') {
                        $tradeStmt->execute([':iid' => $newId, ':trade' => mb_substr($cleanTrade, 0, 80, 'UTF-8')]);
                    }
                }

                if ($actorId !== null) {
                    logActivity($pdo, $actorId, 'create', 'inquiries', (string) $newId, "Created inquiry {$refCode}");
                }

                $pdo->commit();
                $fresh = $pdo->prepare('SELECT * FROM inquiries WHERE id = :id LIMIT 1');
                $fresh->execute([':id' => $newId]);
                apiJson(hydrateInquiry($pdo, $fresh->fetch()), 201);
            } catch (Throwable $e) {
                $pdo->rollBack();
                error_log('Create inquiry error: ' . $e->getMessage());
                apiError(500, 'Unable to submit inquiry.');
            }
        }

        $actor = requireAuth($pdo);
        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH' && $subAction === 'status') {
            $body = readJsonBody();
            $status = (string) ($body['status'] ?? '');
            if (!in_array($status, ['new', 'contacted', 'quoted', 'won', 'closed'], true)) {
                apiError(400, 'Invalid inquiry status.');
            }
            $stmt = $pdo->prepare('UPDATE inquiries SET status = :status, updated_by = :uby WHERE id = :id');
            $stmt->execute([':status' => $status, ':uby' => (int) $actor['id'], ':id' => $id]);
            logActivity($pdo, (int) $actor['id'], 'update', 'inquiries', (string) $id, "Changed inquiry status to {$status}");
            $fresh = $pdo->prepare('SELECT * FROM inquiries WHERE id = :id LIMIT 1');
            $fresh->execute([':id' => $id]);
            apiJson(hydrateInquiry($pdo, $fresh->fetch()));
        }

        if ($method === 'PATCH' && $subAction === 'read') {
            $body = readJsonBody();
            $read = !empty($body['read']) ? 1 : 0;
            $stmt = $pdo->prepare('UPDATE inquiries SET is_read = :r, updated_by = :uby WHERE id = :id');
            $stmt->execute([':r' => $read, ':uby' => (int) $actor['id'], ':id' => $id]);
            $fresh = $pdo->prepare('SELECT * FROM inquiries WHERE id = :id LIMIT 1');
            $fresh->execute([':id' => $id]);
            apiJson(hydrateInquiry($pdo, $fresh->fetch()));
        }

        if ($method === 'POST' && $subAction === 'notes') {
            $body = readJsonBody();
            $text = trim((string) ($body['text'] ?? ''));
            if ($text === '') {
                apiError(400, 'Note text is required.');
            }
            $ins = $pdo->prepare('INSERT INTO inquiry_notes (inquiry_id, user_id, note) VALUES (:iid, :uid, :note)');
            $ins->execute([':iid' => $id, ':uid' => (int) $actor['id'], ':note' => $text]);
            logActivity($pdo, (int) $actor['id'], 'update', 'inquiries', (string) $id, 'Added inquiry note');
            $fresh = $pdo->prepare('SELECT * FROM inquiries WHERE id = :id LIMIT 1');
            $fresh->execute([':id' => $id]);
            apiJson(hydrateInquiry($pdo, $fresh->fetch()));
        }

        if ($method === 'DELETE' && $subAction === null) {
            $stmt = $pdo->prepare('UPDATE inquiries SET deleted_at = NOW(), updated_by = :uby WHERE id = :id');
            $stmt->execute([':uby' => (int) $actor['id'], ':id' => $id]);
            logActivity($pdo, (int) $actor['id'], 'delete', 'inquiries', (string) $id, 'Archived inquiry');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $subAction === 'restore') {
            $stmt = $pdo->prepare('UPDATE inquiries SET deleted_at = NULL, updated_by = :uby WHERE id = :id');
            $stmt->execute([':uby' => (int) $actor['id'], ':id' => $id]);
            logActivity($pdo, (int) $actor['id'], 'restore', 'inquiries', (string) $id, 'Restored inquiry');
            $fresh = $pdo->prepare('SELECT * FROM inquiries WHERE id = :id LIMIT 1');
            $fresh->execute([':id' => $id]);
            apiJson(hydrateInquiry($pdo, $fresh->fetch()));
        }

        if ($method === 'DELETE' && $subAction === 'hard') {
            requireRole($actor, 'owner');
            $stmt = $pdo->prepare('DELETE FROM inquiries WHERE id = :id');
            $stmt->execute([':id' => $id]);
            logActivity($pdo, (int) $actor['id'], 'delete', 'inquiries', (string) $id, 'Permanently deleted inquiry');
            apiJson(['ok' => true]);
        }
    }

    // -------------------------------------------------------------------------
    // Notifications
    // -------------------------------------------------------------------------
    if ($root === 'notifications') {
        $actor = requireAuth($pdo);
        $action = $segments[1] ?? '';

        if ($method === 'GET' && $action === '') {
            $rows = $pdo->query('SELECT * FROM notification_log ORDER BY created_at DESC LIMIT 100')->fetchAll();
            $out = array_map(static fn (array $r): array => [
                'id'        => (string) $r['id'],
                'to'        => (string) $r['to_email'],
                'fromName'  => 'Modern Home Finishing',
                'subject'   => (string) $r['subject'],
                'sentAt'    => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
                'status'    => $r['status'] === 'sent' ? 'Sent' : 'Failed',
                'inquiryId' => $r['inquiry_id'] !== null ? (string) $r['inquiry_id'] : null,
                'simulated' => false,
            ], $rows);
            apiJson($out);
        }

        if ($method === 'POST' && $action === 'test') {
            $settings = loadSiteSettingsPayload($pdo);
            $toEmail = (string) ($settings['notifications']['alertRecipientEmail'] ?: $actor['email']);
            $subject = 'MHF Admin Test Alert (' . gmdate('Y-m-d H:i') . ' UTC)';
            $ins = $pdo->prepare(
                'INSERT INTO notification_log (inquiry_id, to_email, subject, status) VALUES (NULL, :to, :subj, "sent")'
            );
            $ins->execute([':to' => $toEmail, ':subj' => $subject]);
            $newId = (int) $pdo->lastInsertId();
            apiJson([
                'id'        => (string) $newId,
                'to'        => $toEmail,
                'fromName'  => (string) $settings['notifications']['fromMailboxName'],
                'subject'   => $subject,
                'sentAt'    => gmdate('c'),
                'status'    => 'Sent',
                'simulated' => true,
            ]);
        }
    }

    // -------------------------------------------------------------------------
    // Activity Log (Owner only)
    // -------------------------------------------------------------------------
    if ($root === 'activity' && $method === 'GET') {
        $actor = requireAuth($pdo);
        requireRole($actor, 'owner');
        $rows = $pdo->query(
            'SELECT a.*, COALESCE(u.name, "System") AS actor_name, COALESCE(u.role, "editor") AS actor_role '
            . 'FROM activity_log a LEFT JOIN users u ON u.id = a.user_id '
            . 'ORDER BY a.created_at DESC LIMIT 250'
        )->fetchAll();

        apiJson(array_map(static fn (array $a): array => [
            'id'        => (string) $a['id'],
            'actorId'   => $a['user_id'] !== null ? (string) $a['user_id'] : '0',
            'actorName' => (string) $a['actor_name'],
            'actorRole' => (string) $a['actor_role'],
            'action'    => $a['action'] === 'setting' ? 'setting_change' : (string) $a['action'],
            'module'    => (string) $a['module'],
            'targetId'  => (string) ($a['record_id'] ?? ''),
            'summary'   => (string) $a['summary'],
            'createdAt' => toIsoDate((string) $a['created_at']) ?? gmdate('c'),
        ], $rows));
    }

    // -------------------------------------------------------------------------
    // Site Settings
    // -------------------------------------------------------------------------
    if ($root === 'settings') {
        if ($method === 'GET') {
            requireAuth($pdo);
            apiJson(loadSiteSettingsPayload($pdo));
        }

        if ($method === 'PUT') {
            $actor = requireAuth($pdo);
            requireRole($actor, 'owner');
            $body = readJsonBody();

            $kvUpdates = [];
            if (isset($body['phone'])) {
                $kvUpdates['contact_phone'] = [(string) $body['phone'], 'contact'];
            }
            if (isset($body['email'])) {
                $kvUpdates['contact_email'] = [(string) $body['email'], 'contact'];
            }
            if (isset($body['address']['en'])) {
                $kvUpdates['office_address_en'] = [(string) $body['address']['en'], 'contact'];
            }
            if (isset($body['address']['am'])) {
                $kvUpdates['office_address_am'] = [(string) $body['address']['am'], 'contact'];
            }
            if (isset($body['workingHours']['en'])) {
                $kvUpdates['working_hours_en'] = [(string) $body['workingHours']['en'], 'contact'];
            }
            if (isset($body['workingHours']['am'])) {
                $kvUpdates['working_hours_am'] = [(string) $body['workingHours']['am'], 'contact'];
            }
            if (isset($body['heroHeadline']['en'])) {
                $kvUpdates['hero_headline_en'] = [(string) $body['heroHeadline']['en'], 'hero'];
            }
            if (isset($body['heroHeadline']['am'])) {
                $kvUpdates['hero_headline_am'] = [(string) $body['heroHeadline']['am'], 'hero'];
            }
            if (isset($body['heroSubtitle']['en'])) {
                $kvUpdates['hero_subtitle_en'] = [(string) $body['heroSubtitle']['en'], 'hero'];
            }
            if (isset($body['heroSubtitle']['am'])) {
                $kvUpdates['hero_subtitle_am'] = [(string) $body['heroSubtitle']['am'], 'hero'];
            }
            if (array_key_exists('licenseName', $body)) {
                $kvUpdates['license_name'] = [trim((string) ($body['licenseName'] ?? '')), 'general'];
            }
            if (array_key_exists('establishedEc', $body)) {
                $kvUpdates['established_ec'] = [trim((string) ($body['establishedEc'] ?? '')), 'general'];
            }
            if (array_key_exists('logo', $body)) {
                $rawLogo = trim((string) ($body['logo'] ?? ''));
                if ($rawLogo === '') {
                    $kvUpdates['brand_logo'] = ['', 'hero'];
                } elseif (str_starts_with(strtolower($rawLogo), 'data:image/')) {
                    try {
                        $uploadedLogo = storeBase64ImageUpload($rawLogo);
                        $kvUpdates['brand_logo'] = [$uploadedLogo['stored'], 'hero'];
                    } catch (RuntimeException $e) {
                        apiError(400, $e->getMessage());
                    }
                } else {
                    $cleanLogo = stripAppBasePath($rawLogo);
                    if (str_starts_with(strtolower($cleanLogo), 'data:') || !isSafeLinkUrl($cleanLogo, false)) {
                        apiError(400, 'Brand logo must be a valid uploaded image or safe URL.');
                    }
                    $kvUpdates['brand_logo'] = [$cleanLogo, 'hero'];
                }
            }
            if (isset($body['pageVisibility']) && is_array($body['pageVisibility'])) {
                $pv = $body['pageVisibility'];
                if (array_key_exists('properties', $pv)) {
                    $kvUpdates['page_properties_enabled'] = [!empty($pv['properties']) ? '1' : '0', 'pages'];
                }
                if (array_key_exists('materials', $pv)) {
                    $kvUpdates['page_materials_enabled'] = [!empty($pv['materials']) ? '1' : '0', 'pages'];
                }
                if (array_key_exists('partners', $pv)) {
                    $kvUpdates['page_partners_enabled'] = [!empty($pv['partners']) ? '1' : '0', 'pages'];
                }
            }
            if (isset($body['notifications']['alertRecipientEmail'])) {
                $kvUpdates['alert_recipient_email'] = [(string) $body['notifications']['alertRecipientEmail'], 'notifications'];
            }
            if (isset($body['notifications']['fromMailboxName'])) {
                $kvUpdates['alert_from_name'] = [(string) $body['notifications']['fromMailboxName'], 'notifications'];
            }
            if (is_array($body['socialLinks'] ?? null)) {
                foreach ($body['socialLinks'] as $sl) {
                    $sid = (string) ($sl['id'] ?? '');
                    if (in_array($sid, ['tiktok', 'youtube', 'facebook', 'telegram', 'instagram'], true)) {
                        $url = trim((string) ($sl['url'] ?? ''));
                        if ($url !== '' && !isSafeLinkUrl($url, true)) {
                            apiError(400, "Invalid social link URL for {$sid}.");
                        }
                        $kvUpdates["social_{$sid}_url"] = [$url, 'social'];
                        $kvUpdates["social_{$sid}_enabled"] = [!empty($sl['enabled']) ? '1' : '0', 'social'];
                    }
                }
            }

            $pdo->beginTransaction();
            try {
                $upsert = $pdo->prepare(
                    'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) '
                    . 'VALUES (:k, :v, :g, :cby, :uby) '
                    . 'ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
                );
                foreach ($kvUpdates as $k => [$val, $grp]) {
                    $upsert->execute([
                        ':k'   => $k,
                        ':v'   => $val,
                        ':g'   => $grp,
                        ':cby' => (int) $actor['id'],
                        ':uby' => (int) $actor['id'],
                    ]);
                }

                if (isset($body['companyProfile']) && is_array($body['companyProfile'])) {
                    $cp = $body['companyProfile'];
                    $cpStmt = $pdo->prepare(
                        'UPDATE company_profile SET story_en = :sen, story_am = :sam, '
                        . 'mission_en = :men, mission_am = :mam, vision_en = :ven, vision_am = :vam, '
                        . 'years_experience = :yrs, updated_by = :uby WHERE id = 1'
                    );
                    $cpStmt->execute([
                        ':sen' => (string) ($cp['story']['en'] ?? ''),
                        ':sam' => (string) ($cp['story']['am'] ?? ''),
                        ':men' => (string) ($cp['mission']['en'] ?? ''),
                        ':mam' => (string) ($cp['mission']['am'] ?? ''),
                        ':ven' => (string) ($cp['vision']['en'] ?? ''),
                        ':vam' => (string) ($cp['vision']['am'] ?? ''),
                        ':yrs' => max(0, (int) ($cp['yearsExperience'] ?? 0)),
                        ':uby' => (int) $actor['id'],
                    ]);

                    if (is_array($cp['values'] ?? null)) {
                        foreach ($cp['values'] as $valItem) {
                            $vid = (string) ($valItem['id'] ?? '');
                            if (!in_array($vid, ['quality', 'punctuality'], true)) {
                                continue;
                            }
                            $vUpsert = [
                                "value_{$vid}_title_en" => trim((string) ($valItem['title']['en'] ?? '')),
                                "value_{$vid}_title_am" => trim((string) ($valItem['title']['am'] ?? '')),
                                "value_{$vid}_desc_en"  => trim((string) ($valItem['description']['en'] ?? '')),
                                "value_{$vid}_desc_am"  => trim((string) ($valItem['description']['am'] ?? '')),
                            ];
                            foreach ($vUpsert as $vk => $vv) {
                                $upsert->execute([
                                    ':k'   => $vk,
                                    ':v'   => $vv,
                                    ':g'   => 'profile',
                                    ':cby' => (int) $actor['id'],
                                    ':uby' => (int) $actor['id'],
                                ]);
                            }
                        }
                    }

                    $coverageUpserts = [];
                    if (isset($cp['trackRecord']) && is_array($cp['trackRecord'])) {
                        $coverageUpserts['track_record_en'] = trim((string) ($cp['trackRecord']['en'] ?? ''));
                        $coverageUpserts['track_record_am'] = trim((string) ($cp['trackRecord']['am'] ?? ''));
                    }
                    if (array_key_exists('realEstateProjects', $cp)) {
                        $coverageUpserts['real_estate_projects'] = trim((string) ($cp['realEstateProjects'] ?? ''));
                    }
                    if (array_key_exists('addisAreas', $cp)) {
                        $coverageUpserts['addis_areas'] = trim((string) ($cp['addisAreas'] ?? ''));
                    }
                    if (array_key_exists('regionalCities', $cp)) {
                        $coverageUpserts['regional_cities'] = trim((string) ($cp['regionalCities'] ?? ''));
                    }
                    foreach ($coverageUpserts as $ck => $cv) {
                        $upsert->execute([
                            ':k'   => $ck,
                            ':v'   => $cv,
                            ':g'   => 'profile',
                            ':cby' => (int) $actor['id'],
                            ':uby' => (int) $actor['id'],
                        ]);
                    }

                    if (is_array($cp['team'] ?? null)) {
                        $tmUpdateStmt = $pdo->prepare(
                            "UPDATE team_members SET name = COALESCE(NULLIF(:name, ''), name), "
                            . 'role_en = :ren, role_am = :ram, photo_id = :pid, updated_by = :uby '
                            . 'WHERE id = :tid AND deleted_at IS NULL'
                        );
                        $tmInsertStmt = $pdo->prepare(
                            'INSERT INTO team_members (name, role_en, role_am, photo_id, sort_order, is_published, created_by, updated_by) '
                            . 'VALUES (:name, :ren, :ram, :pid, :sort, 1, :cby, :uby)'
                        );
                        foreach ($cp['team'] as $sortIdx => $tm) {
                            $tid = trim((string) ($tm['id'] ?? ''));
                            $tmName = mb_substr(trim((string) ($tm['name']['en'] ?? ($tm['name']['am'] ?? ''))), 0, 120, 'UTF-8');
                            $roleEn = mb_substr(trim((string) ($tm['role']['en'] ?? '')), 0, 120, 'UTF-8');
                            $roleAm = mb_substr(trim((string) ($tm['role']['am'] ?? $roleEn)), 0, 120, 'UTF-8');
                            $photoVal = trim((string) ($tm['photo'] ?? ''));
                            $photoId = $photoVal !== '' ? resolveMediaId($pdo, $photoVal, (int) $actor['id']) : null;

                            if ($tid !== '' && ctype_digit($tid)) {
                                $tmUpdateStmt->execute([
                                    ':name' => $tmName,
                                    ':ren'  => $roleEn,
                                    ':ram'  => $roleAm,
                                    ':pid'  => $photoId,
                                    ':uby'  => (int) $actor['id'],
                                    ':tid'  => (int) $tid,
                                ]);
                            } elseif ($tmName !== '') {
                                $tmInsertStmt->execute([
                                    ':name' => $tmName,
                                    ':ren'  => $roleEn !== '' ? $roleEn : 'General Manager',
                                    ':ram'  => $roleAm !== '' ? $roleAm : ($roleEn !== '' ? $roleEn : 'ዋና ስራ አስኪያጅ'),
                                    ':pid'  => $photoId,
                                    ':sort' => $sortIdx + 1,
                                    ':cby'  => (int) $actor['id'],
                                    ':uby'  => (int) $actor['id'],
                                ]);
                            }
                        }
                    }
                }

                logActivity($pdo, (int) $actor['id'], 'setting', 'settings', '1', 'Updated site settings');
                $pdo->commit();
                apiJson(loadSiteSettingsPayload($pdo));
            } catch (RuntimeException $e) {
                $pdo->rollBack();
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                $pdo->rollBack();
                error_log('Settings update error: ' . $e->getMessage());
                apiError(500, 'Unable to update settings.');
            }
        }
    }

    // -------------------------------------------------------------------------
    // Admin Users Management (Owner only)
    // -------------------------------------------------------------------------
    if ($root === 'users') {
        $actor = requireAuth($pdo);
        requireRole($actor, 'owner');
        $idStr = $segments[1] ?? null;

        if ($method === 'GET' && $idStr === null) {
            $includeDeleted = ($_GET['includeDeleted'] ?? '0') === '1';
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users {$where} ORDER BY id ASC")->fetchAll();
            apiJson(array_map('formatPublicUser', $rows));
        }

        if ($method === 'POST' && $idStr === null) {
            $body = readJsonBody();
            $name = trim((string) ($body['name'] ?? ''));
            $email = mb_strtolower(trim((string) ($body['email'] ?? '')), 'UTF-8');
            $role = ($body['role'] ?? 'editor') === 'owner' ? 'owner' : 'editor';
            $active = !empty($body['active']) ? 1 : 0;
            $password = (string) ($body['password'] ?? '');

            if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                apiError(400, 'Valid name and email are required.');
            }
            $pwErr = validatePasswordStrength($password);
            if ($pwErr !== null) {
                apiError(400, $pwErr);
            }

            $chk = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
            $chk->execute([':email' => $email]);
            if ($chk->fetch()) {
                apiError(409, 'An account with this email already exists.');
            }

            $hash = password_hash($password, PASSWORD_DEFAULT);
            $ins = $pdo->prepare(
                'INSERT INTO users (name, email, password_hash, role, is_active, created_by, updated_by) '
                . 'VALUES (:name, :email, :hash, :role, :active, :cby, :uby)'
            );
            $ins->execute([
                ':name'   => mb_substr($name, 0, 120, 'UTF-8'),
                ':email'  => mb_substr($email, 0, 191, 'UTF-8'),
                ':hash'   => $hash,
                ':role'   => $role,
                ':active' => $active,
                ':cby'    => (int) $actor['id'],
                ':uby'    => (int) $actor['id'],
            ]);
            $newId = (int) $pdo->lastInsertId();
            logActivity($pdo, (int) $actor['id'], 'create', 'users', (string) $newId, "Created user {$email} ({$role})");

            $row = $pdo->prepare('SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users WHERE id = :id');
            $row->execute([':id' => $newId]);
            apiJson(formatPublicUser($row->fetch()), 201);
        }

        $targetId = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $body = readJsonBody();
            $sets = ['updated_by = :uby'];
            $params = [':uby' => (int) $actor['id'], ':id' => $targetId];

            if (isset($body['name'])) {
                $sets[] = 'name = :name';
                $params[':name'] = mb_substr(trim((string) $body['name']), 0, 120, 'UTF-8');
            }
            if (isset($body['email'])) {
                $email = mb_strtolower(trim((string) $body['email']), 'UTF-8');
                if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    apiError(400, 'Invalid email address.');
                }
                $sets[] = 'email = :email';
                $params[':email'] = mb_substr($email, 0, 191, 'UTF-8');
            }
            if (isset($body['role'])) {
                $role = $body['role'] === 'owner' ? 'owner' : 'editor';
                if ($targetId === (int) $actor['id'] && $role !== 'owner') {
                    apiError(400, 'You cannot downgrade your own owner account.');
                }
                $sets[] = 'role = :role';
                $params[':role'] = $role;
            }
            if (array_key_exists('active', $body)) {
                $active = !empty($body['active']) ? 1 : 0;
                if ($targetId === (int) $actor['id'] && $active === 0) {
                    apiError(400, 'You cannot deactivate your own account.');
                }
                $sets[] = 'is_active = :active';
                $params[':active'] = $active;
            }
            if (!empty($body['newPassword'])) {
                $pwErr = validatePasswordStrength((string) $body['newPassword']);
                if ($pwErr !== null) {
                    apiError(400, $pwErr);
                }
                $sets[] = 'password_hash = :hash';
                $params[':hash'] = password_hash((string) $body['newPassword'], PASSWORD_DEFAULT);
            }

            $sql = 'UPDATE users SET ' . implode(', ', $sets) . ' WHERE id = :id AND deleted_at IS NULL';
            $stmt = $pdo->prepare($sql);
            $stmt->execute($params);
            logActivity($pdo, (int) $actor['id'], 'update', 'users', (string) $targetId, 'Updated user account');

            $row = $pdo->prepare('SELECT id, name, email, role, is_active, last_login_at, created_at, updated_at FROM users WHERE id = :id');
            $row->execute([':id' => $targetId]);
            apiJson(formatPublicUser($row->fetch()));
        }

        if ($method === 'DELETE') {
            if ($targetId === (int) $actor['id']) {
                apiError(400, 'You cannot delete your own account.');
            }
            $stmt = $pdo->prepare('UPDATE users SET is_active = 0, deleted_at = NOW(), updated_by = :uby WHERE id = :id');
            $stmt->execute([':uby' => (int) $actor['id'], ':id' => $targetId]);
            logActivity($pdo, (int) $actor['id'], 'delete', 'users', (string) $targetId, 'Deactivated/archived user account');
            apiJson(['ok' => true]);
        }
    }

    // -------------------------------------------------------------------------
    // System Backup, Restore & Reset (Owner only)
    // -------------------------------------------------------------------------
    if ($root === 'system') {
        $actor = requireAuth($pdo);
        requireRole($actor, 'owner');
        $action = $segments[1] ?? '';

        $hasTable = static function (string $table) use ($pdo): bool {
            $allowed = ['faqs', 'estimator_trades', 'estimator_trade_materials', 'estimator_trade_items'];
            if (!in_array($table, $allowed, true)) {
                return true;
            }
            try {
                $stmt = $pdo->prepare('SHOW TABLES LIKE :t');
                $stmt->execute([':t' => $table]);
                return $stmt->fetchColumn() !== false;
            } catch (Throwable) {
                return false;
            }
        };

        $toMysqlTs = static function (mixed $value, ?string $fallback = null): ?string {
            if ($value === null) {
                return $fallback;
            }
            $s = trim((string) $value);
            if ($s === '') {
                return $fallback;
            }
            if (preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $s)) {
                return $s;
            }
            $ts = strtotime($s);
            return $ts !== false ? gmdate('Y-m-d H:i:s', $ts) : $fallback;
        };

        $deleteContentTablesInOrder = static function (bool $hasFaqs, bool $hasEstTrades, bool $hasEstMats, bool $hasEstItems = false) use ($pdo): void {
            $tables = [
                'notification_log',
                'inquiry_notes',
                'inquiry_trades',
                'inquiries',
            ];
            if ($hasEstItems) {
                $tables[] = 'estimator_trade_items';
            }
            if ($hasEstMats) {
                $tables[] = 'estimator_trade_materials';
            }
            if ($hasEstTrades) {
                $tables[] = 'estimator_trades';
            }
            array_push(
                $tables,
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
                'social_posts'
            );
            if ($hasFaqs) {
                $tables[] = 'faqs';
            }
            array_push(
                $tables,
                'services',
                'team_members',
                'company_profile',
                'settings',
                'media',
                'activity_log'
            );

            foreach ($tables as $tbl) {
                $pdo->exec("DELETE FROM `{$tbl}`");
            }
        };

        if ($method === 'GET' && $action === 'backup' && !isset($segments[2])) {
            $hasFaqs = $hasTable('faqs');
            $hasEstTrades = $hasTable('estimator_trades');
            $hasEstMats = $hasTable('estimator_trade_materials');
            $hasEstItems = $hasTable('estimator_trade_items');

            $queries = [
                'media' => 'SELECT id, original_name, stored_name, mime_type, size_bytes, width, height, alt_en, alt_am, uploaded_by, created_at, updated_at, deleted_at FROM media ORDER BY id ASC',
                'settings' => 'SELECT id, setting_key, setting_value, setting_group, created_at, updated_at, created_by, updated_by, deleted_at FROM settings ORDER BY id ASC',
                'company_profile' => 'SELECT id, story_en, story_am, mission_en, mission_am, vision_en, vision_am, years_experience, projects_completed, happy_clients, logo_media_id, created_at, updated_at, created_by, updated_by, deleted_at FROM company_profile ORDER BY id ASC',
                'team_members' => 'SELECT id, name, role_en, role_am, bio_en, bio_am, photo_id, sort_order, is_published, created_at, updated_at, created_by, updated_by, deleted_at FROM team_members ORDER BY id ASC',
                'services' => 'SELECT id, slug, title_en, title_am, description_en, description_am, price_from, price_to, unit, is_published, sort_order, created_at, updated_at, created_by, updated_by, deleted_at FROM services ORDER BY id ASC',
                'material_categories' => 'SELECT id, slug, name_en, name_am, icon, sort_order, created_at, updated_at, created_by, updated_by, deleted_at FROM material_categories ORDER BY id ASC',
                'suppliers' => 'SELECT id, name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at FROM suppliers ORDER BY id ASC',
                'partners' => 'SELECT id, name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at FROM partners ORDER BY id ASC',
                'materials' => 'SELECT id, category_id, sku, name_en, name_am, brand, spec_en, spec_am, unit_en, unit_am, description_en, description_am, image_initials, image_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at FROM materials ORDER BY id ASC',
                'material_prices' => 'SELECT id, material_id, supplier_id, price_etb, in_stock, min_order, price_updated_at, created_at, updated_at, created_by, updated_by, deleted_at FROM material_prices ORDER BY id ASC',
                'price_history' => 'SELECT id, material_id, supplier_id, old_price, new_price, changed_by, changed_at, source FROM price_history ORDER BY id ASC',
                'price_imports' => 'SELECT id, supplier_id, filename, rows_total, rows_applied, rows_rejected, imported_by, imported_at FROM price_imports ORDER BY id ASC',
                'projects' => 'SELECT id, title_en, title_am, description_en, description_am, trade, location, area_sqm, year, status, is_featured, sort_order, cover_media_id, created_at, updated_at, created_by, updated_by, deleted_at FROM projects ORDER BY id ASC',
                'project_images' => 'SELECT id, project_id, media_id, sort_order, created_at FROM project_images ORDER BY id ASC',
                'properties' => 'SELECT id, title_en, title_am, type, status, price_etb, price_negotiable, area, city, address_en, address_am, bedrooms, bathrooms, area_sqm, plot_sqm, floors, parking, year_built, finish_level, finished_by_mhf, description_en, description_am, is_featured, listed_at, created_at, updated_at, created_by, updated_by, deleted_at FROM properties ORDER BY id ASC',
                'property_features' => 'SELECT id, property_id, feature_en, feature_am, sort_order, created_at, updated_at FROM property_features ORDER BY id ASC',
                'property_images' => 'SELECT id, property_id, media_id, sort_order, created_at FROM property_images ORDER BY id ASC',
                'ads' => 'SELECT id, title_en, title_am, text_en, text_am, image_media_id, link_url, placement, starts_at, ends_at, is_active, created_at, updated_at, created_by, updated_by, deleted_at FROM ads ORDER BY id ASC',
                'social_posts' => $hasTable('social_posts')
                    ? (static function () use ($pdo): string {
                        try {
                            $pdo->query('SELECT poster_media_id FROM social_posts LIMIT 0');
                            return 'SELECT id, platform, url, external_id, poster_media_id, caption_en, caption_am, is_featured, sort_order, status, created_at, updated_at, created_by, updated_by, deleted_at FROM social_posts ORDER BY id ASC';
                        } catch (Throwable) {
                            return 'SELECT id, platform, url, external_id, caption_en, caption_am, is_featured, sort_order, status, created_at, updated_at, created_by, updated_by, deleted_at FROM social_posts ORDER BY id ASC';
                        }
                    })()
                    : 'SELECT id, platform, url, external_id, caption_en, caption_am, is_featured, sort_order, status, created_at, updated_at, created_by, updated_by, deleted_at FROM social_posts ORDER BY id ASC',
            ];
            if ($hasFaqs) {
                $queries['faqs'] = 'SELECT id, category, question_en, question_am, answer_en, answer_am, highlight_en, highlight_am, action_type, sort_order, is_published, created_at, updated_at, deleted_at, created_by, updated_by FROM faqs ORDER BY id ASC';
            }
            if ($hasEstTrades) {
                $queries['estimator_trades'] = 'SELECT id, trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, sort_order, is_active, created_at, updated_at, deleted_at, created_by, updated_by FROM estimator_trades ORDER BY id ASC';
            }
            if ($hasEstMats) {
                $queries['estimator_trade_materials'] = 'SELECT id, estimator_trade_id, material_id, category_fallback, units_per_sqm, sort_order, created_at, updated_at FROM estimator_trade_materials ORDER BY id ASC';
            }
            if ($hasEstItems) {
                $queries['estimator_trade_items'] = 'SELECT id, estimator_trade_id, item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active, created_at, updated_at FROM estimator_trade_items ORDER BY id ASC';
            }
            // Omit IP/user-agent hashes from inquiries & activity_log; never export users or credentials.
            $queries['inquiries'] = 'SELECT id, reference_code, type, status, is_read, customer_name, phone, email, site_location, property_type, property_category, area_sqm, desired_style, message, material_id, supplier_id, quoted_price, property_id, source_page, assigned_to, created_at, updated_at, created_by, updated_by, deleted_at FROM inquiries ORDER BY id ASC';
            $queries['inquiry_trades'] = 'SELECT id, inquiry_id, trade, created_at FROM inquiry_trades ORDER BY id ASC';
            $queries['inquiry_notes'] = 'SELECT id, inquiry_id, user_id, note, created_at FROM inquiry_notes ORDER BY id ASC';
            $queries['notification_log'] = 'SELECT id, inquiry_id, to_email, subject, status, error, created_at FROM notification_log ORDER BY id ASC';
            $queries['activity_log'] = 'SELECT id, user_id, action, module, record_id, summary, created_at FROM activity_log ORDER BY id ASC';

            $tablesData = [];
            $counts = [];
            foreach ($queries as $name => $sql) {
                $rows = $pdo->query($sql)->fetchAll();
                $tablesData[$name] = $rows;
                $counts[$name] = count($rows);
            }
            if (!$hasFaqs) {
                $tablesData['faqs'] = [];
                $counts['faqs'] = 0;
            }
            if (!$hasEstTrades) {
                $tablesData['estimator_trades'] = [];
                $counts['estimator_trades'] = 0;
            }
            if (!$hasEstMats) {
                $tablesData['estimator_trade_materials'] = [];
                $counts['estimator_trade_materials'] = 0;
            }
            if (!$hasEstItems) {
                $tablesData['estimator_trade_items'] = [];
                $counts['estimator_trade_items'] = 0;
            }

            $mediaBlobs = [];
            $exportedBlobNames = [];
            $maxSingleBlobBytes = 4 * 1024 * 1024;
            $maxTotalBlobBytes = 32 * 1024 * 1024;
            $totalBlobBytes = 0;
            $uploadDirs = [
                dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads',
                dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'uploads',
                dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'uploads',
            ];
            $blobCandidates = [];
            foreach (($tablesData['media'] ?? []) as $mRow) {
                if (is_array($mRow) && ($mRow['deleted_at'] ?? null) === null) {
                    $blobCandidates[] = [
                        'sn'   => trim((string) ($mRow['stored_name'] ?? '')),
                        'mime' => (string) ($mRow['mime_type'] ?? 'image/jpeg'),
                    ];
                }
            }
            foreach (($tablesData['settings'] ?? []) as $sRow) {
                if (is_array($sRow) && ($sRow['setting_key'] ?? '') === 'brand_logo') {
                    $blobCandidates[] = [
                        'sn'   => trim((string) ($sRow['setting_value'] ?? '')),
                        'mime' => 'image/png',
                    ];
                }
            }
            foreach ($blobCandidates as $cand) {
                $sn = strtok($cand['sn'], '?');
                if (!is_string($sn) || $sn === '' || !preg_match('#(?:^|/)uploads/([a-zA-Z0-9._-]+)$#i', $sn, $um)) {
                    continue;
                }
                $canonicalSn = '/uploads/' . $um[1];
                if (isset($exportedBlobNames[$canonicalSn])) {
                    continue;
                }
                foreach ($uploadDirs as $dir) {
                    $diskPath = $dir . DIRECTORY_SEPARATOR . $um[1];
                    if (is_file($diskPath) && is_readable($diskPath)) {
                        $sz = @filesize($diskPath);
                        if (is_int($sz) && $sz > 0 && $sz <= $maxSingleBlobBytes && ($totalBlobBytes + $sz) <= $maxTotalBlobBytes) {
                            $bin = @file_get_contents($diskPath);
                            if (is_string($bin) && $bin !== '') {
                                $totalBlobBytes += strlen($bin);
                                $exportedBlobNames[$canonicalSn] = true;
                                $mediaBlobs[] = [
                                    'stored_name' => $canonicalSn,
                                    'mime_type'   => $cand['mime'],
                                    'data_base64' => base64_encode($bin),
                                ];
                            }
                        }
                        break;
                    }
                }
            }

            logActivity($pdo, (int) $actor['id'], 'setting', 'system', 'backup', 'Exported full MySQL backup');

            apiJson([
                'format'     => 'mhf-backup-v1',
                'source'     => 'mysql',
                'exportedAt' => gmdate('c'),
                'exportedBy' => [
                    'id'    => (string) $actor['id'],
                    'name'  => (string) $actor['name'],
                    'email' => (string) $actor['email'],
                    'role'  => (string) $actor['role'],
                ],
                'counts'     => $counts,
                'tables'     => $tablesData,
                'mediaBlobs' => $mediaBlobs,
            ]);
        }

        if ($method === 'POST' && $action === 'restore' && !isset($segments[2])) {
            $maxBytes = 50 * 1024 * 1024;
            $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
            if ($raw === false || strlen($raw) > $maxBytes) {
                apiError(413, 'Backup payload exceeds the 50 MB safety limit.');
            }
            $body = json_decode($raw, true);
            if (!is_array($body)) {
                apiError(400, 'Invalid JSON backup payload.');
            }
            if (($body['format'] ?? '') !== 'mhf-backup-v1') {
                apiError(400, 'Unsupported backup format. Please upload an mhf-backup-v1 JSON file.');
            }
            if (($body['source'] ?? '') !== 'mysql') {
                apiError(400, 'This backup file was exported from browser preview mode and cannot be restored into live MySQL.');
            }
            $tables = $body['tables'] ?? null;
            if (!is_array($tables)) {
                apiError(400, 'Backup file is missing the tables payload.');
            }

            $hasFaqs = $hasTable('faqs');
            $hasEstTrades = $hasTable('estimator_trades');
            $hasEstMats = $hasTable('estimator_trade_materials');
            $hasEstItems = $hasTable('estimator_trade_items');

            $validUserIds = [];
            foreach ($pdo->query('SELECT id FROM users')->fetchAll() as $uRow) {
                $validUserIds[(int) $uRow['id']] = true;
            }
            $actorId = (int) $actor['id'];
            $resolveUser = static function (mixed $rawUid, bool $fallbackToActor = false) use ($validUserIds, $actorId): ?int {
                if ($rawUid === null || $rawUid === '') {
                    return $fallbackToActor ? $actorId : null;
                }
                $uid = (int) $rawUid;
                if ($uid > 0 && isset($validUserIds[$uid])) {
                    return $uid;
                }
                return $fallbackToActor ? $actorId : null;
            };
            $getRows = static function (string $name) use ($tables): array {
                $v = $tables[$name] ?? [];
                if (!is_array($v)) {
                    throw new RuntimeException("Invalid row array for table {$name}.");
                }
                return $v;
            };

            $nowSql = gmdate('Y-m-d H:i:s');
            $restoredCounts = [];
            $mediaIds = [];
            $skippedMediaIds = [];
            $mediaIdRemap = [];
            $seenStoredNames = [];
            $catIds = [];
            $supplierIds = [];
            $partnerIds = [];
            $materialIds = [];
            $projectIds = [];
            $propertyIds = [];
            $estTradeIds = [];
            $inquiryIds = [];

            $normalizeBackupMediaUrl = static function (string $raw): string {
                $s = trim($raw);
                if ($s === '') {
                    return '';
                }
                if (preg_match('#^https?://(?:localhost|127\.0\.0\.1|\[::1\]|[^/]+\.(?:local|test))(?::\d+)?(/.*)$#i', $s, $m)) {
                    $pathPart = $m[1];
                    if (preg_match('#(/(?:uploads|src/assets|assets)/.+)$#i', $pathPart, $pm)) {
                        $s = $pm[1];
                    } else {
                        $s = $pathPart;
                    }
                }
                if (str_starts_with($s, '/')) {
                    $s = stripAppBasePath($s);
                } elseif (preg_match('#^(?:uploads|src/assets|assets)/.+#i', $s)) {
                    $s = '/' . ltrim($s, '/');
                }
                if (str_starts_with($s, '/') && !str_starts_with($s, '//')) {
                    $s = str_replace(' ', '%20', $s);
                }
                return $s;
            };

            $resolveMediaId = static function (mixed $rawMid) use (&$mediaIds, &$mediaIdRemap): ?int {
                if ($rawMid === null || $rawMid === '') {
                    return null;
                }
                $mid = (int) $rawMid;
                if ($mid <= 0) {
                    return null;
                }
                $mapped = $mediaIdRemap[$mid] ?? $mid;
                return isset($mediaIds[$mapped]) ? $mapped : null;
            };

            $pdo->beginTransaction();
            try {
                $deleteContentTablesInOrder($hasFaqs, $hasEstTrades, $hasEstMats, $hasEstItems);

                // 1. media
                $mediaRows = $getRows('media');
                $stmtMedia = $pdo->prepare(
                    'INSERT INTO media (id, original_name, stored_name, mime_type, size_bytes, width, height, alt_en, alt_am, uploaded_by, created_at, updated_at, deleted_at) '
                    . 'VALUES (:id, :orig, :stored, :mime, :sz, :w, :h, :aen, :aam, :uby, :ca, :ua, :da)'
                );
                $restoredMediaCount = 0;
                foreach ($mediaRows as $r) {
                    if (!is_array($r)) {
                        throw new RuntimeException('Invalid media row in backup.');
                    }
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid media row ID in backup.');
                    }
                    $rawStored = trim((string) ($r['stored_name'] ?? ''));
                    $isDeleted = !empty($r['deleted_at']);
                    $origName = (string) ($r['original_name'] ?? 'media.jpg');
                    $mimeType = (string) ($r['mime_type'] ?? 'image/jpeg');
                    $sizeBytes = max(0, (int) ($r['size_bytes'] ?? 0));
                    $width = isset($r['width']) && $r['width'] !== null ? max(0, (int) $r['width']) : null;
                    $height = isset($r['height']) && $r['height'] !== null ? max(0, (int) $r['height']) : null;
                    $stored = '';

                    if (str_starts_with(strtolower($rawStored), 'data:image/')) {
                        if (isValidStoredMediaRef($rawStored)) {
                            try {
                                $uploaded = storeBase64ImageUpload($rawStored);
                                $stored = $uploaded['stored'];
                                $origName = $uploaded['orig'];
                                $mimeType = $uploaded['mime'];
                                $sizeBytes = $uploaded['size'];
                                $width = $uploaded['width'];
                                $height = $uploaded['height'];
                            } catch (Throwable) {
                                $skippedMediaIds[$id] = true;
                                continue;
                            }
                        } else {
                            // Skip truncated/corrupted legacy base64 rows (cleaned by 007_clean_broken_media.sql)
                            $skippedMediaIds[$id] = true;
                            continue;
                        }
                    } else {
                        $stored = $normalizeBackupMediaUrl($rawStored);
                        if ($stored === '' || str_starts_with($stored, '#') || strlen($stored) > 191 || !isSafeLinkUrl($stored, true)) {
                            if ($isDeleted || $stored === '') {
                                $skippedMediaIds[$id] = true;
                                continue;
                            }
                            throw new RuntimeException('Backup contains an invalid or unsafe media reference.');
                        }
                    }

                    if (isset($seenStoredNames[$stored])) {
                        $mediaIdRemap[$id] = $seenStoredNames[$stored];
                        continue;
                    }
                    $seenStoredNames[$stored] = $id;

                    $stmtMedia->execute([
                        ':id'     => $id,
                        ':orig'   => mhfTruncate($origName, 255),
                        ':stored' => $stored,
                        ':mime'   => mhfTruncate($mimeType, 80),
                        ':sz'     => $sizeBytes,
                        ':w'      => $width,
                        ':h'      => $height,
                        ':aen'    => isset($r['alt_en']) && $r['alt_en'] !== null ? mhfTruncate((string) $r['alt_en'], 255) : null,
                        ':aam'    => isset($r['alt_am']) && $r['alt_am'] !== null ? mhfTruncate((string) $r['alt_am'], 255) : null,
                        ':uby'    => $resolveUser($r['uploaded_by'] ?? null),
                        ':ca'     => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'     => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':da'     => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $mediaIds[$id] = true;
                    $restoredMediaCount++;
                }
                $restoredCounts['media'] = $restoredMediaCount;

                if (isset($body['mediaBlobs']) && is_array($body['mediaBlobs'])) {
                    $uploadBaseDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'uploads';
                    if (!is_dir($uploadBaseDir)) {
                        @mkdir($uploadBaseDir, 0755, true);
                    }
                    $blobsRestored = 0;
                    foreach ($body['mediaBlobs'] as $blob) {
                        if (!is_array($blob)) {
                            continue;
                        }
                        $sn = strtok(trim((string) ($blob['stored_name'] ?? '')), '?');
                        if (!is_string($sn) || !preg_match('#(?:^|/)uploads/([a-zA-Z0-9._-]+)$#i', $sn, $um)) {
                            continue;
                        }
                        $b64 = preg_replace('/\s+/', '', (string) ($blob['data_base64'] ?? ''));
                        if (!is_string($b64) || $b64 === '') {
                            continue;
                        }
                        $bin = base64_decode($b64, true);
                        if (!is_string($bin) || $bin === '' || strlen($bin) > 8 * 1024 * 1024) {
                            continue;
                        }
                        if (@file_put_contents($uploadBaseDir . DIRECTORY_SEPARATOR . $um[1], $bin) !== false) {
                            $blobsRestored++;
                        }
                    }
                    if ($blobsRestored > 0) {
                        $restoredCounts['media_blobs'] = $blobsRestored;
                    }
                }

                // 2. settings
                $settingRows = $getRows('settings');
                $stmtSet = $pdo->prepare(
                    'INSERT INTO settings (id, setting_key, setting_value, setting_group, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :k, :v, :g, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($settingRows as $r) {
                    if (!is_array($r)) {
                        throw new RuntimeException('Invalid settings row in backup.');
                    }
                    $id = (int) ($r['id'] ?? 0);
                    $key = trim((string) ($r['setting_key'] ?? ''));
                    if ($id <= 0 || $key === '') {
                        throw new RuntimeException('Backup contains an invalid setting key.');
                    }
                    $val = $r['setting_value'] !== null ? (string) $r['setting_value'] : null;
                    if ($key === 'brand_logo' && $val !== null && trim($val) !== '') {
                        $trimmedLogo = trim($val);
                        if (str_starts_with(strtolower($trimmedLogo), 'data:image/')) {
                            if (isValidStoredMediaRef($trimmedLogo)) {
                                try {
                                    $uploadedLogo = storeBase64ImageUpload($trimmedLogo);
                                    $val = $uploadedLogo['stored'];
                                } catch (Throwable) {
                                    $val = '';
                                }
                            } else {
                                $val = '';
                            }
                        } else {
                            $val = $normalizeBackupMediaUrl($trimmedLogo);
                            if ($val !== '' && !isSafeLinkUrl($val, true)) {
                                throw new RuntimeException('Backup contains an unsafe brand logo path.');
                            }
                        }
                    }
                    if (preg_match('/^social_[a-z]+_url$/', $key) && $val !== null && trim($val) !== '' && !isSafeLinkUrl($val, true)) {
                        throw new RuntimeException("Backup contains an unsafe social URL for {$key}.");
                    }
                    $stmtSet->execute([
                        ':id'  => $id,
                        ':k'   => mhfTruncate($key, 120),
                        ':v'   => $val,
                        ':g'   => mhfTruncate((string) ($r['setting_group'] ?? 'general'), 60),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'  => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby' => $resolveUser($r['created_by'] ?? null),
                        ':uby' => $resolveUser($r['updated_by'] ?? null),
                        ':da'  => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                }
                $restoredCounts['settings'] = count($settingRows);

                // 3. company_profile
                $cpRows = $getRows('company_profile');
                $stmtCp = $pdo->prepare(
                    'INSERT INTO company_profile (id, story_en, story_am, mission_en, mission_am, vision_en, vision_am, years_experience, projects_completed, happy_clients, logo_media_id, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :sen, :sam, :men, :mam, :ven, :vam, :yrs, :prj, :cli, :lmid, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($cpRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid company_profile ID in backup.');
                    }
                    $lmid = $resolveMediaId($r['logo_media_id'] ?? null);
                    $stmtCp->execute([
                        ':id'   => $id,
                        ':sen'  => (string) ($r['story_en'] ?? ''),
                        ':sam'  => $r['story_am'] !== null ? (string) $r['story_am'] : null,
                        ':men'  => (string) ($r['mission_en'] ?? ''),
                        ':mam'  => $r['mission_am'] !== null ? (string) $r['mission_am'] : null,
                        ':ven'  => (string) ($r['vision_en'] ?? ''),
                        ':vam'  => $r['vision_am'] !== null ? (string) $r['vision_am'] : null,
                        ':yrs'  => max(0, (int) ($r['years_experience'] ?? 0)),
                        ':prj'  => max(0, (int) ($r['projects_completed'] ?? 0)),
                        ':cli'  => max(0, (int) ($r['happy_clients'] ?? 0)),
                        ':lmid' => $lmid,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                }
                $restoredCounts['company_profile'] = count($cpRows);

                // 4. team_members
                $tmRows = $getRows('team_members');
                $stmtTm = $pdo->prepare(
                    'INSERT INTO team_members (id, name, role_en, role_am, bio_en, bio_am, photo_id, sort_order, is_published, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :name, :ren, :ram, :ben, :bam, :pid, :ord, :pub, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($tmRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid team_members ID in backup.');
                    }
                    $pid = $resolveMediaId($r['photo_id'] ?? null);
                    $stmtTm->execute([
                        ':id'   => $id,
                        ':name' => mhfTruncate((string) ($r['name'] ?? ''), 120),
                        ':ren'  => mhfTruncate((string) ($r['role_en'] ?? ''), 120),
                        ':ram'  => $r['role_am'] !== null ? mhfTruncate((string) $r['role_am'], 120) : null,
                        ':ben'  => $r['bio_en'] !== null ? (string) $r['bio_en'] : null,
                        ':bam'  => $r['bio_am'] !== null ? (string) $r['bio_am'] : null,
                        ':pid'  => $pid,
                        ':ord'  => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':pub'  => !empty($r['is_published']) ? 1 : 0,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                }
                $restoredCounts['team_members'] = count($tmRows);

                // 5. services
                $svcRows = $getRows('services');
                $stmtSvc = $pdo->prepare(
                    'INSERT INTO services (id, slug, title_en, title_am, description_en, description_am, price_from, price_to, unit, is_published, sort_order, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :slug, :ten, :tam, :den, :dam, :pf, :pt, :unit, :pub, :ord, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($svcRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid services ID in backup.');
                    }
                    $stmtSvc->execute([
                        ':id'   => $id,
                        ':slug' => mhfTruncate((string) ($r['slug'] ?? ('service-' . $id)), 80),
                        ':ten'  => mhfTruncate((string) ($r['title_en'] ?? ''), 160),
                        ':tam'  => $r['title_am'] !== null ? mhfTruncate((string) $r['title_am'], 160) : null,
                        ':den'  => (string) ($r['description_en'] ?? ''),
                        ':dam'  => $r['description_am'] !== null ? (string) $r['description_am'] : null,
                        ':pf'   => $r['price_from'] !== null && $r['price_from'] !== '' ? max(0.0, (float) $r['price_from']) : null,
                        ':pt'   => $r['price_to'] !== null && $r['price_to'] !== '' ? max(0.0, (float) $r['price_to']) : null,
                        ':unit' => $r['unit'] !== null ? mhfTruncate((string) $r['unit'], 40) : null,
                        ':pub'  => !empty($r['is_published']) ? 1 : 0,
                        ':ord'  => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                }
                $restoredCounts['services'] = count($svcRows);

                // 6. material_categories
                $catRows = $getRows('material_categories');
                $stmtCat = $pdo->prepare(
                    'INSERT INTO material_categories (id, slug, name_en, name_am, icon, sort_order, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :slug, :nen, :nam, :icon, :ord, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($catRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid material_categories ID in backup.');
                    }
                    $stmtCat->execute([
                        ':id'   => $id,
                        ':slug' => mhfTruncate((string) ($r['slug'] ?? ('cat-' . $id)), 60),
                        ':nen'  => mhfTruncate((string) ($r['name_en'] ?? ''), 120),
                        ':nam'  => $r['name_am'] !== null ? mhfTruncate((string) $r['name_am'], 120) : null,
                        ':icon' => mhfTruncate((string) ($r['icon'] ?? 'Boxes'), 60),
                        ':ord'  => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $catIds[$id] = true;
                }
                $restoredCounts['material_categories'] = count($catRows);

                // 7. suppliers
                $supRows = $getRows('suppliers');
                $stmtSup = $pdo->prepare(
                    'INSERT INTO suppliers (id, name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :nen, :nam, :den, :dam, :cat, :lt, :ph, :em, :web, :aen, :aam, :ls, :feat, :lmid, :st, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($supRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid suppliers ID in backup.');
                    }
                    $web = trim((string) ($r['website'] ?? ''));
                    if ($web !== '' && !isSafeLinkUrl($web, true)) {
                        throw new RuntimeException('Backup contains an unsafe supplier website URL.');
                    }
                    $lmid = $resolveMediaId($r['logo_media_id'] ?? null);
                    $since = isset($r['linked_since']) && $r['linked_since'] !== null && (int) $r['linked_since'] >= 1901 && (int) $r['linked_since'] <= 2155
                        ? (int) $r['linked_since']
                        : null;
                    $lt = in_array($r['link_type'] ?? '', ['supplier', 'subcontractor', 'partner'], true) ? (string) $r['link_type'] : 'supplier';
                    $st = ($r['status'] ?? 'published') === 'draft' ? 'draft' : 'published';

                    $stmtSup->execute([
                        ':id'   => $id,
                        ':nen'  => mhfTruncate((string) ($r['name_en'] ?? ''), 180),
                        ':nam'  => $r['name_am'] !== null ? mhfTruncate((string) $r['name_am'], 180) : null,
                        ':den'  => $r['description_en'] !== null ? (string) $r['description_en'] : null,
                        ':dam'  => $r['description_am'] !== null ? (string) $r['description_am'] : null,
                        ':cat'  => mhfTruncate((string) ($r['category'] ?? 'cement'), 60),
                        ':lt'   => $lt,
                        ':ph'   => mhfTruncate((string) ($r['phone'] ?? ''), 40),
                        ':em'   => $r['email'] !== null ? mhfTruncate((string) $r['email'], 191) : null,
                        ':web'  => $web !== '' ? mhfTruncate($web, 255) : null,
                        ':aen'  => $r['address_en'] !== null ? mhfTruncate((string) $r['address_en'], 255) : null,
                        ':aam'  => $r['address_am'] !== null ? mhfTruncate((string) $r['address_am'], 255) : null,
                        ':ls'   => $since,
                        ':feat' => !empty($r['is_featured']) ? 1 : 0,
                        ':lmid' => $lmid,
                        ':st'   => $st,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $supplierIds[$id] = true;
                }
                $restoredCounts['suppliers'] = count($supRows);

                // 8. partners
                $prtRows = $getRows('partners');
                $stmtPrt = $pdo->prepare(
                    'INSERT INTO partners (id, name_en, name_am, description_en, description_am, category, link_type, phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :nen, :nam, :den, :dam, :cat, :lt, :ph, :em, :web, :aen, :aam, :ls, :feat, :lmid, :st, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($prtRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid partners ID in backup.');
                    }
                    $web = trim((string) ($r['website'] ?? ''));
                    if ($web !== '' && !isSafeLinkUrl($web, true)) {
                        throw new RuntimeException('Backup contains an unsafe partner website URL.');
                    }
                    $lmid = $resolveMediaId($r['logo_media_id'] ?? null);
                    $since = isset($r['linked_since']) && $r['linked_since'] !== null && (int) $r['linked_since'] >= 1901 && (int) $r['linked_since'] <= 2155
                        ? (int) $r['linked_since']
                        : null;
                    $lt = in_array($r['link_type'] ?? '', ['partner', 'subcontractor', 'consultant'], true) ? (string) $r['link_type'] : 'partner';
                    $st = ($r['status'] ?? 'published') === 'draft' ? 'draft' : 'published';

                    $stmtPrt->execute([
                        ':id'   => $id,
                        ':nen'  => mhfTruncate((string) ($r['name_en'] ?? ''), 180),
                        ':nam'  => $r['name_am'] !== null ? mhfTruncate((string) $r['name_am'], 180) : null,
                        ':den'  => $r['description_en'] !== null ? (string) $r['description_en'] : null,
                        ':dam'  => $r['description_am'] !== null ? (string) $r['description_am'] : null,
                        ':cat'  => mhfTruncate((string) ($r['category'] ?? 'Real Estate Development'), 80),
                        ':lt'   => $lt,
                        ':ph'   => mhfTruncate((string) ($r['phone'] ?? ''), 40),
                        ':em'   => $r['email'] !== null ? mhfTruncate((string) $r['email'], 191) : null,
                        ':web'  => $web !== '' ? mhfTruncate($web, 255) : null,
                        ':aen'  => $r['address_en'] !== null ? mhfTruncate((string) $r['address_en'], 255) : null,
                        ':aam'  => $r['address_am'] !== null ? mhfTruncate((string) $r['address_am'], 255) : null,
                        ':ls'   => $since,
                        ':feat' => !empty($r['is_featured']) ? 1 : 0,
                        ':lmid' => $lmid,
                        ':st'   => $st,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $partnerIds[$id] = true;
                }
                $restoredCounts['partners'] = count($prtRows);

                // 9. materials
                $matRows = $getRows('materials');
                $stmtMat = $pdo->prepare(
                    'INSERT INTO materials (id, category_id, sku, name_en, name_am, brand, spec_en, spec_am, unit_en, unit_am, description_en, description_am, image_initials, image_media_id, status, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :cid, :sku, :nen, :nam, :br, :sen, :sam, :uen, :uam, :den, :dam, :init, :imid, :st, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($matRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $cid = (int) ($r['category_id'] ?? 0);
                    if ($id <= 0 || !isset($catIds[$cid])) {
                        throw new RuntimeException('Backup contains a material referencing a missing category.');
                    }
                    $imid = $resolveMediaId($r['image_media_id'] ?? null);
                    $st = ($r['status'] ?? 'published') === 'draft' ? 'draft' : 'published';
                    $stmtMat->execute([
                        ':id'   => $id,
                        ':cid'  => $cid,
                        ':sku'  => $r['sku'] !== null && $r['sku'] !== '' ? mhfTruncate((string) $r['sku'], 64) : null,
                        ':nen'  => mhfTruncate((string) ($r['name_en'] ?? ''), 180),
                        ':nam'  => $r['name_am'] !== null ? mhfTruncate((string) $r['name_am'], 180) : null,
                        ':br'   => mhfTruncate((string) ($r['brand'] ?? ''), 120),
                        ':sen'  => mhfTruncate((string) ($r['spec_en'] ?? ''), 180),
                        ':sam'  => $r['spec_am'] !== null ? mhfTruncate((string) $r['spec_am'], 180) : null,
                        ':uen'  => mhfTruncate((string) ($r['unit_en'] ?? ''), 40),
                        ':uam'  => $r['unit_am'] !== null ? mhfTruncate((string) $r['unit_am'], 40) : null,
                        ':den'  => $r['description_en'] !== null ? (string) $r['description_en'] : null,
                        ':dam'  => $r['description_am'] !== null ? (string) $r['description_am'] : null,
                        ':init' => mhfTruncate((string) ($r['image_initials'] ?? 'MT'), 4),
                        ':imid' => $imid,
                        ':st'   => $st,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $materialIds[$id] = true;
                }
                $restoredCounts['materials'] = count($matRows);

                // 10. material_prices
                $mpRows = $getRows('material_prices');
                $stmtMp = $pdo->prepare(
                    'INSERT INTO material_prices (id, material_id, supplier_id, price_etb, in_stock, min_order, price_updated_at, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :mid, :sid, :pr, :ins, :mo, :pua, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($mpRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $mid = (int) ($r['material_id'] ?? 0);
                    $sid = (int) ($r['supplier_id'] ?? 0);
                    if ($id <= 0 || !isset($materialIds[$mid]) || !isset($supplierIds[$sid])) {
                        throw new RuntimeException('Backup contains a price quote referencing a missing material or supplier.');
                    }
                    $stmtMp->execute([
                        ':id'  => $id,
                        ':mid' => $mid,
                        ':sid' => $sid,
                        ':pr'  => max(0.0, (float) ($r['price_etb'] ?? 0)),
                        ':ins' => !empty($r['in_stock']) ? 1 : 0,
                        ':mo'  => max(1, (int) ($r['min_order'] ?? 1)),
                        ':pua' => $toMysqlTs($r['price_updated_at'] ?? null, $nowSql),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'  => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby' => $resolveUser($r['created_by'] ?? null),
                        ':uby' => $resolveUser($r['updated_by'] ?? null),
                        ':da'  => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                }
                $restoredCounts['material_prices'] = count($mpRows);

                // 11. price_history
                $phRows = $getRows('price_history');
                $stmtPh = $pdo->prepare(
                    'INSERT INTO price_history (id, material_id, supplier_id, old_price, new_price, changed_by, changed_at, source) '
                    . 'VALUES (:id, :mid, :sid, :op, :np, :cby, :cat, :src)'
                );
                foreach ($phRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $mid = (int) ($r['material_id'] ?? 0);
                    $sid = (int) ($r['supplier_id'] ?? 0);
                    if ($id <= 0 || !isset($materialIds[$mid]) || !isset($supplierIds[$sid])) {
                        throw new RuntimeException('Backup contains price history referencing a missing material or supplier.');
                    }
                    $src = ($r['source'] ?? 'manual') === 'import' ? 'import' : 'manual';
                    $stmtPh->execute([
                        ':id'  => $id,
                        ':mid' => $mid,
                        ':sid' => $sid,
                        ':op'  => $r['old_price'] !== null && $r['old_price'] !== '' ? max(0.0, (float) $r['old_price']) : null,
                        ':np'  => max(0.0, (float) ($r['new_price'] ?? 0)),
                        ':cby' => $resolveUser($r['changed_by'] ?? null),
                        ':cat' => $toMysqlTs($r['changed_at'] ?? null, $nowSql),
                        ':src' => $src,
                    ]);
                }
                $restoredCounts['price_history'] = count($phRows);

                // 12. price_imports
                $piRows = $getRows('price_imports');
                $stmtPi = $pdo->prepare(
                    'INSERT INTO price_imports (id, supplier_id, filename, rows_total, rows_applied, rows_rejected, imported_by, imported_at) '
                    . 'VALUES (:id, :sid, :fn, :rt, :ra, :rr, :iby, :iat)'
                );
                foreach ($piRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $sid = (int) ($r['supplier_id'] ?? 0);
                    if ($id <= 0 || !isset($supplierIds[$sid])) {
                        throw new RuntimeException('Backup contains a price import referencing a missing supplier.');
                    }
                    $stmtPi->execute([
                        ':id'  => $id,
                        ':sid' => $sid,
                        ':fn'  => mhfTruncate((string) ($r['filename'] ?? 'import.csv'), 255),
                        ':rt'  => max(0, (int) ($r['rows_total'] ?? 0)),
                        ':ra'  => max(0, (int) ($r['rows_applied'] ?? 0)),
                        ':rr'  => max(0, (int) ($r['rows_rejected'] ?? 0)),
                        ':iby' => $resolveUser($r['imported_by'] ?? null),
                        ':iat' => $toMysqlTs($r['imported_at'] ?? null, $nowSql),
                    ]);
                }
                $restoredCounts['price_imports'] = count($piRows);

                // 13. projects
                $prjRows = $getRows('projects');
                $stmtPrj = $pdo->prepare(
                    'INSERT INTO projects (id, title_en, title_am, description_en, description_am, trade, location, area_sqm, year, status, is_featured, sort_order, cover_media_id, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :ten, :tam, :den, :dam, :tr, :loc, :area, :yr, :st, :feat, :ord, :cmid, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($prjRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid projects ID in backup.');
                    }
                    $cmid = $resolveMediaId($r['cover_media_id'] ?? null);
                    $st = ($r['status'] ?? 'draft') === 'published' ? 'published' : 'draft';
                    $stmtPrj->execute([
                        ':id'   => $id,
                        ':ten'  => mhfTruncate((string) ($r['title_en'] ?? ''), 200),
                        ':tam'  => $r['title_am'] !== null ? mhfTruncate((string) $r['title_am'], 200) : null,
                        ':den'  => (string) ($r['description_en'] ?? ''),
                        ':dam'  => $r['description_am'] !== null ? (string) $r['description_am'] : null,
                        ':tr'   => mhfTruncate((string) ($r['trade'] ?? 'gypsum'), 60),
                        ':loc'  => mhfTruncate((string) ($r['location'] ?? ''), 160),
                        ':area' => $r['area_sqm'] !== null && $r['area_sqm'] !== '' ? (float) $r['area_sqm'] : null,
                        ':yr'   => $r['year'] !== null && $r['year'] !== '' ? max(0, (int) $r['year']) : null,
                        ':st'   => $st,
                        ':feat' => !empty($r['is_featured']) ? 1 : 0,
                        ':ord'  => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':cmid' => $cmid,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $projectIds[$id] = true;
                }
                $restoredCounts['projects'] = count($prjRows);

                // 14. project_images
                $pimgRows = $getRows('project_images');
                $stmtPimg = $pdo->prepare(
                    'INSERT INTO project_images (id, project_id, media_id, sort_order, created_at) VALUES (:id, :pid, :mid, :ord, :ca)'
                );
                $seenProjectMedia = [];
                $restoredProjectImagesCount = 0;
                foreach ($pimgRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $pid = (int) ($r['project_id'] ?? 0);
                    $rawMid = (int) ($r['media_id'] ?? 0);
                    if ($id <= 0 || !isset($projectIds[$pid])) {
                        throw new RuntimeException('Backup contains a project image referencing a missing project.');
                    }
                    $mid = $resolveMediaId($rawMid);
                    if ($mid === null) {
                        if (isset($skippedMediaIds[$rawMid])) {
                            continue;
                        }
                        throw new RuntimeException('Backup contains a project image referencing a missing media record.');
                    }
                    $pairKey = $pid . ':' . $mid;
                    if (isset($seenProjectMedia[$pairKey])) {
                        continue;
                    }
                    $seenProjectMedia[$pairKey] = true;
                    $stmtPimg->execute([
                        ':id'  => $id,
                        ':pid' => $pid,
                        ':mid' => $mid,
                        ':ord' => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                    ]);
                    $restoredProjectImagesCount++;
                }
                $restoredCounts['project_images'] = $restoredProjectImagesCount;

                // 15. properties
                $propRows = $getRows('properties');
                $stmtProp = $pdo->prepare(
                    'INSERT INTO properties (id, title_en, title_am, type, status, price_etb, price_negotiable, area, city, address_en, address_am, bedrooms, bathrooms, area_sqm, plot_sqm, floors, parking, year_built, finish_level, finished_by_mhf, description_en, description_am, is_featured, listed_at, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :ten, :tam, :tp, :st, :pr, :pneg, :ar, :cty, :aen, :aam, :bed, :bath, :asqm, :psqm, :flr, :prk, :yb, :flvl, :fmhf, :den, :dam, :feat, :lat, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($propRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid properties ID in backup.');
                    }
                    $tp = in_array($r['type'] ?? '', ['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'], true)
                        ? (string) $r['type']
                        : 'villa';
                    $st = in_array($r['status'] ?? '', ['available', 'reserved', 'sold'], true)
                        ? (string) $r['status']
                        : 'available';
                    $fl = in_array($r['finish_level'] ?? '', ['basic', 'standard', 'premium'], true)
                        ? (string) $r['finish_level']
                        : 'standard';
                    $stmtProp->execute([
                        ':id'   => $id,
                        ':ten'  => mhfTruncate((string) ($r['title_en'] ?? ''), 220),
                        ':tam'  => $r['title_am'] !== null ? mhfTruncate((string) $r['title_am'], 220) : null,
                        ':tp'   => $tp,
                        ':st'   => $st,
                        ':pr'   => max(0.0, (float) ($r['price_etb'] ?? 0)),
                        ':pneg' => !empty($r['price_negotiable']) ? 1 : 0,
                        ':ar'   => mhfTruncate((string) ($r['area'] ?? ''), 100),
                        ':cty'  => mhfTruncate((string) ($r['city'] ?? 'Addis Ababa'), 80),
                        ':aen'  => mhfTruncate((string) ($r['address_en'] ?? ''), 255),
                        ':aam'  => $r['address_am'] !== null ? mhfTruncate((string) $r['address_am'], 255) : null,
                        ':bed'  => max(0, min(255, (int) ($r['bedrooms'] ?? 0))),
                        ':bath' => max(0, min(255, (int) ($r['bathrooms'] ?? 0))),
                        ':asqm' => max(0.0, (float) ($r['area_sqm'] ?? 0)),
                        ':psqm' => $r['plot_sqm'] !== null && $r['plot_sqm'] !== '' ? max(0.0, (float) $r['plot_sqm']) : null,
                        ':flr'  => max(0, min(255, (int) ($r['floors'] ?? 1))),
                        ':prk'  => max(0, min(255, (int) ($r['parking'] ?? 0))),
                        ':yb'   => $r['year_built'] !== null && $r['year_built'] !== '' ? max(0, (int) $r['year_built']) : null,
                        ':flvl' => $fl,
                        ':fmhf' => !empty($r['finished_by_mhf']) ? 1 : 0,
                        ':den'  => (string) ($r['description_en'] ?? ''),
                        ':dam'  => $r['description_am'] !== null ? (string) $r['description_am'] : null,
                        ':feat' => !empty($r['is_featured']) ? 1 : 0,
                        ':lat'  => $toMysqlTs($r['listed_at'] ?? null, $nowSql),
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $propertyIds[$id] = true;
                }
                $restoredCounts['properties'] = count($propRows);

                // 16. property_features
                $pfRows = $getRows('property_features');
                $stmtPf = $pdo->prepare(
                    'INSERT INTO property_features (id, property_id, feature_en, feature_am, sort_order, created_at, updated_at) VALUES (:id, :pid, :fen, :fam, :ord, :ca, :ua)'
                );
                foreach ($pfRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $pid = (int) ($r['property_id'] ?? 0);
                    if ($id <= 0 || !isset($propertyIds[$pid])) {
                        throw new RuntimeException('Backup contains a property feature referencing a missing property.');
                    }
                    $stmtPf->execute([
                        ':id'  => $id,
                        ':pid' => $pid,
                        ':fen' => mhfTruncate((string) ($r['feature_en'] ?? ''), 180),
                        ':fam' => $r['feature_am'] !== null ? mhfTruncate((string) $r['feature_am'], 180) : null,
                        ':ord' => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'  => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                    ]);
                }
                $restoredCounts['property_features'] = count($pfRows);

                // 17. property_images
                $propImgRows = $getRows('property_images');
                $stmtPropImg = $pdo->prepare(
                    'INSERT INTO property_images (id, property_id, media_id, sort_order, created_at) VALUES (:id, :pid, :mid, :ord, :ca)'
                );
                $seenPropertyMedia = [];
                $restoredPropImagesCount = 0;
                foreach ($propImgRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $pid = (int) ($r['property_id'] ?? 0);
                    $rawMid = (int) ($r['media_id'] ?? 0);
                    if ($id <= 0 || !isset($propertyIds[$pid])) {
                        throw new RuntimeException('Backup contains a property image referencing a missing property.');
                    }
                    $mid = $resolveMediaId($rawMid);
                    if ($mid === null) {
                        if (isset($skippedMediaIds[$rawMid])) {
                            continue;
                        }
                        throw new RuntimeException('Backup contains a property image referencing a missing media record.');
                    }
                    $pairKey = $pid . ':' . $mid;
                    if (isset($seenPropertyMedia[$pairKey])) {
                        continue;
                    }
                    $seenPropertyMedia[$pairKey] = true;
                    $stmtPropImg->execute([
                        ':id'  => $id,
                        ':pid' => $pid,
                        ':mid' => $mid,
                        ':ord' => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                    ]);
                    $restoredPropImagesCount++;
                }
                $restoredCounts['property_images'] = $restoredPropImagesCount;

                // 18. ads
                $adRows = $getRows('ads');
                $stmtAd = $pdo->prepare(
                    'INSERT INTO ads (id, title_en, title_am, text_en, text_am, image_media_id, link_url, placement, starts_at, ends_at, is_active, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :ten, :tam, :ben, :bam, :imid, :url, :pl, :sa, :ea, :act, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($adRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid ads ID in backup.');
                    }
                    $url = trim((string) ($r['link_url'] ?? ''));
                    if ($url !== '' && !isSafeLinkUrl($url, true)) {
                        throw new RuntimeException('Backup contains an unsafe promotion link URL.');
                    }
                    $imid = $resolveMediaId($r['image_media_id'] ?? null);
                    $pl = in_array($r['placement'] ?? '', ['home_banner', 'materials_page', 'between_sections'], true)
                        ? (string) $r['placement']
                        : 'home_banner';
                    $stmtAd->execute([
                        ':id'   => $id,
                        ':ten'  => mhfTruncate((string) ($r['title_en'] ?? ''), 180),
                        ':tam'  => $r['title_am'] !== null ? mhfTruncate((string) $r['title_am'], 180) : null,
                        ':ben'  => (string) ($r['text_en'] ?? ''),
                        ':bam'  => $r['text_am'] !== null ? (string) $r['text_am'] : null,
                        ':imid' => $imid,
                        ':url'  => mhfTruncate($url !== '' ? $url : '#contact', 500),
                        ':pl'   => $pl,
                        ':sa'   => $toMysqlTs($r['starts_at'] ?? null, null),
                        ':ea'   => $toMysqlTs($r['ends_at'] ?? null, null),
                        ':act'  => !empty($r['is_active']) ? 1 : 0,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                }
                $restoredCounts['ads'] = count($adRows);

                // 19. social_posts
                $socRows = $getRows('social_posts');
                $hasPosterCol = false;
                try {
                    $pdo->query('SELECT poster_media_id FROM social_posts LIMIT 0');
                    $hasPosterCol = true;
                } catch (Throwable) {
                    $hasPosterCol = false;
                }
                $stmtSoc = $pdo->prepare(
                    $hasPosterCol
                        ? 'INSERT INTO social_posts (id, platform, url, external_id, poster_media_id, caption_en, caption_am, is_featured, sort_order, status, created_at, updated_at, created_by, updated_by, deleted_at) '
                          . 'VALUES (:id, :plt, :url, :eid, :pmid, :cen, :cam, :feat, :ord, :st, :ca, :ua, :cby, :uby, :da)'
                        : 'INSERT INTO social_posts (id, platform, url, external_id, caption_en, caption_am, is_featured, sort_order, status, created_at, updated_at, created_by, updated_by, deleted_at) '
                          . 'VALUES (:id, :plt, :url, :eid, :cen, :cam, :feat, :ord, :st, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($socRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid social_posts ID in backup.');
                    }
                    $plt = in_array($r['platform'] ?? '', ['tiktok', 'youtube', 'facebook', 'direct'], true)
                        ? (string) $r['platform']
                        : 'tiktok';
                    $url = trim((string) ($r['url'] ?? ''));
                    if ($plt === 'direct') {
                        $url = $normalizeBackupMediaUrl($url);
                        if ($url === '' || str_starts_with($url, '#') || !isSafeLinkUrl($url, true)) {
                            throw new RuntimeException('Backup contains an invalid direct video URL.');
                        }
                    } elseif ($url === '' || !str_starts_with(strtolower($url), 'https://') || !isSafeLinkUrl($url, false)) {
                        throw new RuntimeException('Backup contains an invalid social post URL.');
                    }
                    $st = ($r['status'] ?? 'published') === 'draft' ? 'draft' : 'published';
                    $socParams = [
                        ':id'   => $id,
                        ':plt'  => $plt,
                        ':url'  => mhfTruncate($url, 500),
                        ':eid'  => $r['external_id'] !== null ? mhfTruncate((string) $r['external_id'], 120) : null,
                        ':cen'  => mhfTruncate((string) ($r['caption_en'] ?? ''), 300),
                        ':cam'  => $r['caption_am'] !== null ? mhfTruncate((string) $r['caption_am'], 300) : null,
                        ':feat' => !empty($r['is_featured']) ? 1 : 0,
                        ':ord'  => max(0, (int) ($r['sort_order'] ?? 0)),
                        ':st'   => $st,
                        ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'  => $resolveUser($r['created_by'] ?? null),
                        ':uby'  => $resolveUser($r['updated_by'] ?? null),
                        ':da'   => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ];
                    if ($hasPosterCol) {
                        $socParams[':pmid'] = $resolveMediaId($r['poster_media_id'] ?? null);
                    }
                    $stmtSoc->execute($socParams);
                }
                $restoredCounts['social_posts'] = count($socRows);

                // 20. faqs
                if ($hasFaqs) {
                    $faqRows = $getRows('faqs');
                    $stmtFaq = $pdo->prepare(
                        'INSERT INTO faqs (id, category, question_en, question_am, answer_en, answer_am, highlight_en, highlight_am, action_type, sort_order, is_published, created_at, updated_at, deleted_at, created_by, updated_by) '
                        . 'VALUES (:id, :cat, :qen, :qam, :aen, :aam, :hen, :ham, :act, :ord, :pub, :ca, :ua, :da, :cby, :uby)'
                    );
                    foreach ($faqRows as $r) {
                        $id = (int) ($r['id'] ?? 0);
                        if ($id <= 0) {
                            throw new RuntimeException('Invalid faqs ID in backup.');
                        }
                        $cat = in_array($r['category'] ?? '', ['timelines', 'materials', 'payment'], true) ? (string) $r['category'] : 'timelines';
                        $act = in_array($r['action_type'] ?? '', ['none', 'contact', 'materials'], true) ? (string) $r['action_type'] : 'none';
                        $stmtFaq->execute([
                            ':id'  => $id,
                            ':cat' => $cat,
                            ':qen' => mhfTruncate((string) ($r['question_en'] ?? ''), 500),
                            ':qam' => mhfTruncate((string) ($r['question_am'] ?? ''), 500),
                            ':aen' => (string) ($r['answer_en'] ?? ''),
                            ':aam' => (string) ($r['answer_am'] ?? ''),
                            ':hen' => mhfTruncate((string) ($r['highlight_en'] ?? ''), 300),
                            ':ham' => mhfTruncate((string) ($r['highlight_am'] ?? ''), 300),
                            ':act' => $act,
                            ':ord' => (int) ($r['sort_order'] ?? 0),
                            ':pub' => !empty($r['is_published']) ? 1 : 0,
                            ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                            ':ua'  => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                            ':da'  => $toMysqlTs($r['deleted_at'] ?? null, null),
                            ':cby' => $resolveUser($r['created_by'] ?? null),
                            ':uby' => $resolveUser($r['updated_by'] ?? null),
                        ]);
                    }
                    $restoredCounts['faqs'] = count($faqRows);
                }

                // 21. estimator_trades
                if ($hasEstTrades) {
                    $etRows = $getRows('estimator_trades');
                    $stmtEt = $pdo->prepare(
                        'INSERT INTO estimator_trades (id, trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, sort_order, is_active, created_at, updated_at, deleted_at, created_by, updated_by) '
                        . 'VALUES (:id, :tk, :len, :lam, :lmin_d, :lmax_d, :bd, :cs, :lmin_s, :lmax_s, :lbm, :ord, :act, :ca, :ua, :da, :cby, :uby)'
                    );
                    foreach ($etRows as $r) {
                        $id = (int) ($r['id'] ?? 0);
                        if ($id <= 0) {
                            throw new RuntimeException('Invalid estimator_trades ID in backup.');
                        }
                        $lbm = ($r['labor_billing_mode'] ?? 'per_day') === 'per_sqm' ? 'per_sqm' : 'per_day';
                        $stmtEt->execute([
                            ':id'     => $id,
                            ':tk'     => mhfTruncate((string) ($r['trade_key'] ?? ''), 100),
                            ':len'    => mhfTruncate((string) ($r['label_en'] ?? ''), 160),
                            ':lam'    => mhfTruncate((string) ($r['label_am'] ?? ''), 160),
                            ':lmin_d' => max(0.0, (float) ($r['labor_min_per_day'] ?? 600)),
                            ':lmax_d' => max(0.0, (float) ($r['labor_max_per_day'] ?? 1000)),
                            ':bd'     => max(1, (int) ($r['base_days'] ?? 10)),
                            ':cs'     => max(1, (int) ($r['crew_size'] ?? 3)),
                            ':lmin_s' => max(0.0, (float) ($r['labor_min_per_sqm'] ?? 500)),
                            ':lmax_s' => max(0.0, (float) ($r['labor_max_per_sqm'] ?? 800)),
                            ':lbm'    => $lbm,
                            ':ord'    => (int) ($r['sort_order'] ?? 1),
                            ':act'    => !empty($r['is_active']) ? 1 : 0,
                            ':ca'     => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                            ':ua'     => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                            ':da'     => $toMysqlTs($r['deleted_at'] ?? null, null),
                            ':cby'    => $resolveUser($r['created_by'] ?? null),
                            ':uby'    => $resolveUser($r['updated_by'] ?? null),
                        ]);
                        $estTradeIds[$id] = true;
                    }
                    $restoredCounts['estimator_trades'] = count($etRows);
                }

                // 22. estimator_trade_materials
                if ($hasEstMats && $hasEstTrades) {
                    $etmRows = $getRows('estimator_trade_materials');
                    $stmtEtm = $pdo->prepare(
                        'INSERT INTO estimator_trade_materials (id, estimator_trade_id, material_id, category_fallback, units_per_sqm, sort_order, created_at, updated_at) '
                        . 'VALUES (:id, :tid, :mid, :cat, :ups, :ord, :ca, :ua)'
                    );
                    foreach ($etmRows as $r) {
                        $id = (int) ($r['id'] ?? 0);
                        $tid = (int) ($r['estimator_trade_id'] ?? 0);
                        if ($id <= 0 || !isset($estTradeIds[$tid])) {
                            throw new RuntimeException('Backup contains an estimator recipe referencing a missing trade.');
                        }
                        $mid = isset($r['material_id']) && $r['material_id'] !== null ? (int) $r['material_id'] : null;
                        if ($mid !== null && !isset($materialIds[$mid])) {
                            $mid = null;
                        }
                        $stmtEtm->execute([
                            ':id'  => $id,
                            ':tid' => $tid,
                            ':mid' => $mid,
                            ':cat' => mhfTruncate((string) ($r['category_fallback'] ?? 'cement'), 40),
                            ':ups' => max(0.0, (float) ($r['units_per_sqm'] ?? 1)),
                            ':ord' => (int) ($r['sort_order'] ?? 1),
                            ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                            ':ua'  => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ]);
                    }
                    $restoredCounts['estimator_trade_materials'] = count($etmRows);
                }

                // 22b. estimator_trade_items
                if ($hasEstItems && $hasEstTrades) {
                    $etiRows = $getRows('estimator_trade_items');
                    $stmtEti = $pdo->prepare(
                        'INSERT INTO estimator_trade_items (id, estimator_trade_id, item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active, created_at, updated_at) '
                        . 'VALUES (:id, :tid, :ik, :sc, :len, :lam, :ut, :dq, :mq, :pm, :mmin, :mmax, :lmin, :lmax, :vj, :qen, :qam, :ord, :act, :ca, :ua)'
                    );
                    foreach ($etiRows as $r) {
                        $id = (int) ($r['id'] ?? 0);
                        $tid = (int) ($r['estimator_trade_id'] ?? 0);
                        if ($id <= 0 || !isset($estTradeIds[$tid])) {
                            throw new RuntimeException('Backup contains an estimator work item referencing a missing trade.');
                        }
                        $utRaw = (string) ($r['unit_type'] ?? 'sqm');
                        $ut = in_array($utRaw, ['sqm', 'meter', 'point', 'set', 'quote'], true) ? $utRaw : 'sqm';
                        $pm = ((string) ($r['pricing_mode'] ?? 'etb_range')) === 'quality_quote' ? 'quality_quote' : 'etb_range';
                        $stmtEti->execute([
                            ':id'   => $id,
                            ':tid'  => $tid,
                            ':ik'   => mhfTruncate((string) ($r['item_key'] ?? ('item-' . $id)), 100),
                            ':sc'   => mhfTruncate((string) ($r['section_code'] ?? ''), 20),
                            ':len'  => mhfTruncate((string) ($r['label_en'] ?? ''), 191),
                            ':lam'  => mhfTruncate((string) ($r['label_am'] ?? ($r['label_en'] ?? '')), 191),
                            ':ut'   => $ut,
                            ':dq'   => max(0.0, (float) ($r['default_qty_per_100_sqm'] ?? 100)),
                            ':mq'   => max(1.0, (float) ($r['min_qty'] ?? 1)),
                            ':pm'   => $pm,
                            ':mmin' => max(0.0, (float) ($r['material_min_per_unit'] ?? 0)),
                            ':mmax' => max(0.0, (float) ($r['material_max_per_unit'] ?? 0)),
                            ':lmin' => max(0.0, (float) ($r['labor_min_per_unit'] ?? 0)),
                            ':lmax' => max(0.0, (float) ($r['labor_max_per_unit'] ?? 0)),
                            ':vj'   => isset($r['variants_json']) && $r['variants_json'] !== null ? (string) $r['variants_json'] : null,
                            ':qen'  => isset($r['quality_notes_en']) && $r['quality_notes_en'] !== null ? mhfTruncate((string) $r['quality_notes_en'], 500) : null,
                            ':qam'  => isset($r['quality_notes_am']) && $r['quality_notes_am'] !== null ? mhfTruncate((string) $r['quality_notes_am'], 500) : null,
                            ':ord'  => (int) ($r['sort_order'] ?? 1),
                            ':act'  => array_key_exists('is_active', $r) ? (!empty($r['is_active']) ? 1 : 0) : 1,
                            ':ca'   => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                            ':ua'   => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ]);
                    }
                    $restoredCounts['estimator_trade_items'] = count($etiRows);
                }

                // 23. inquiries
                $inqRows = $getRows('inquiries');
                $stmtInq = $pdo->prepare(
                    'INSERT INTO inquiries (id, reference_code, type, status, is_read, customer_name, phone, email, site_location, property_type, property_category, area_sqm, desired_style, message, material_id, supplier_id, quoted_price, property_id, source_page, assigned_to, created_at, updated_at, created_by, updated_by, deleted_at) '
                    . 'VALUES (:id, :ref, :tp, :st, :rd, :cname, :ph, :em, :sloc, :ptp, :pcat, :asqm, :dstyle, :msg, :mid, :sid, :qp, :pid, :srcp, :asg, :ca, :ua, :cby, :uby, :da)'
                );
                foreach ($inqRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid inquiries ID in backup.');
                    }
                    $tp = in_array($r['type'] ?? '', ['quote', 'material_price', 'property', 'general'], true) ? (string) $r['type'] : 'quote';
                    $st = in_array($r['status'] ?? '', ['new', 'contacted', 'quoted', 'won', 'closed'], true) ? (string) $r['status'] : 'new';
                    $mid = isset($r['material_id']) && $r['material_id'] !== null ? (int) $r['material_id'] : null;
                    if ($mid !== null && !isset($materialIds[$mid])) {
                        $mid = null;
                    }
                    $sid = isset($r['supplier_id']) && $r['supplier_id'] !== null ? (int) $r['supplier_id'] : null;
                    if ($sid !== null && !isset($supplierIds[$sid])) {
                        $sid = null;
                    }
                    $pid = isset($r['property_id']) && $r['property_id'] !== null ? (int) $r['property_id'] : null;
                    if ($pid !== null && !isset($propertyIds[$pid])) {
                        $pid = null;
                    }

                    $stmtInq->execute([
                        ':id'     => $id,
                        ':ref'    => mhfTruncate((string) ($r['reference_code'] ?? ('MF-RESTORE-' . $id)), 32),
                        ':tp'     => $tp,
                        ':st'     => $st,
                        ':rd'     => !empty($r['is_read']) ? 1 : 0,
                        ':cname'  => mhfTruncate((string) ($r['customer_name'] ?? ''), 160),
                        ':ph'     => mhfTruncate((string) ($r['phone'] ?? ''), 40),
                        ':em'     => $r['email'] !== null ? mhfTruncate((string) $r['email'], 191) : null,
                        ':sloc'   => isset($r['site_location']) && $r['site_location'] !== null ? mhfTruncate((string) $r['site_location'], 191) : null,
                        ':ptp'    => $r['property_type'] !== null ? mhfTruncate((string) $r['property_type'], 80) : null,
                        ':pcat'   => isset($r['property_category']) && $r['property_category'] !== null ? mhfTruncate((string) $r['property_category'], 40) : null,
                        ':asqm'   => $r['area_sqm'] !== null ? mhfTruncate((string) $r['area_sqm'], 40) : null,
                        ':dstyle' => isset($r['desired_style']) && $r['desired_style'] !== null ? mhfTruncate((string) $r['desired_style'], 60) : null,
                        ':msg'    => (string) ($r['message'] ?? ''),
                        ':mid'    => $mid,
                        ':sid'    => $sid,
                        ':qp'     => $r['quoted_price'] !== null && $r['quoted_price'] !== '' ? (float) $r['quoted_price'] : null,
                        ':pid'    => $pid,
                        ':srcp'   => $r['source_page'] !== null ? mhfTruncate((string) $r['source_page'], 191) : null,
                        ':asg'    => $resolveUser($r['assigned_to'] ?? null),
                        ':ca'     => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                        ':ua'     => $toMysqlTs($r['updated_at'] ?? null, $nowSql),
                        ':cby'    => $resolveUser($r['created_by'] ?? null),
                        ':uby'    => $resolveUser($r['updated_by'] ?? null),
                        ':da'     => $toMysqlTs($r['deleted_at'] ?? null, null),
                    ]);
                    $inquiryIds[$id] = true;
                }
                $restoredCounts['inquiries'] = count($inqRows);

                // 24. inquiry_trades
                $itRows = $getRows('inquiry_trades');
                $stmtIt = $pdo->prepare('INSERT INTO inquiry_trades (id, inquiry_id, trade, created_at) VALUES (:id, :iid, :tr, :ca)');
                foreach ($itRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $iid = (int) ($r['inquiry_id'] ?? 0);
                    if ($id <= 0 || !isset($inquiryIds[$iid])) {
                        throw new RuntimeException('Backup contains an inquiry trade referencing a missing inquiry.');
                    }
                    $stmtIt->execute([
                        ':id'  => $id,
                        ':iid' => $iid,
                        ':tr'  => mhfTruncate((string) ($r['trade'] ?? ''), 80),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                    ]);
                }
                $restoredCounts['inquiry_trades'] = count($itRows);

                // 25. inquiry_notes
                $inRows = $getRows('inquiry_notes');
                $stmtIn = $pdo->prepare('INSERT INTO inquiry_notes (id, inquiry_id, user_id, note, created_at) VALUES (:id, :iid, :uid, :nt, :ca)');
                foreach ($inRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    $iid = (int) ($r['inquiry_id'] ?? 0);
                    if ($id <= 0 || !isset($inquiryIds[$iid])) {
                        throw new RuntimeException('Backup contains an inquiry note referencing a missing inquiry.');
                    }
                    $stmtIn->execute([
                        ':id'  => $id,
                        ':iid' => $iid,
                        ':uid' => $resolveUser($r['user_id'] ?? null),
                        ':nt'  => (string) ($r['note'] ?? ''),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                    ]);
                }
                $restoredCounts['inquiry_notes'] = count($inRows);

                // 26. notification_log
                $nlRows = $getRows('notification_log');
                $stmtNl = $pdo->prepare('INSERT INTO notification_log (id, inquiry_id, to_email, subject, status, error, created_at) VALUES (:id, :iid, :to, :sub, :st, :err, :ca)');
                foreach ($nlRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid notification_log ID in backup.');
                    }
                    $iid = isset($r['inquiry_id']) && $r['inquiry_id'] !== null ? (int) $r['inquiry_id'] : null;
                    if ($iid !== null && !isset($inquiryIds[$iid])) {
                        $iid = null;
                    }
                    $st = ($r['status'] ?? 'sent') === 'failed' ? 'failed' : 'sent';
                    $stmtNl->execute([
                        ':id'  => $id,
                        ':iid' => $iid,
                        ':to'  => mhfTruncate((string) ($r['to_email'] ?? ''), 191),
                        ':sub' => mhfTruncate((string) ($r['subject'] ?? ''), 255),
                        ':st'  => $st,
                        ':err' => $r['error'] !== null ? (string) $r['error'] : null,
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                    ]);
                }
                $restoredCounts['notification_log'] = count($nlRows);

                // 27. activity_log
                $alRows = $getRows('activity_log');
                $stmtAl = $pdo->prepare('INSERT INTO activity_log (id, user_id, action, module, record_id, summary, created_at) VALUES (:id, :uid, :act, :mod, :rid, :sum, :ca)');
                foreach ($alRows as $r) {
                    $id = (int) ($r['id'] ?? 0);
                    if ($id <= 0) {
                        throw new RuntimeException('Invalid activity_log ID in backup.');
                    }
                    $act = in_array($r['action'] ?? '', ['login', 'logout', 'create', 'update', 'delete', 'restore', 'import', 'setting'], true)
                        ? (string) $r['action']
                        : 'setting';
                    $stmtAl->execute([
                        ':id'  => $id,
                        ':uid' => $resolveUser($r['user_id'] ?? null),
                        ':act' => $act,
                        ':mod' => mhfTruncate((string) ($r['module'] ?? 'system'), 60),
                        ':rid' => $r['record_id'] !== null ? mhfTruncate((string) $r['record_id'], 64) : null,
                        ':sum' => mhfTruncate((string) ($r['summary'] ?? ''), 500),
                        ':ca'  => $toMysqlTs($r['created_at'] ?? null, $nowSql),
                    ]);
                }
                $restoredCounts['activity_log'] = count($alRows);

                logActivity($pdo, $actorId, 'restore', 'system', 'backup', 'Restored full database backup (admin accounts preserved)');
                $pdo->commit();

                apiJson([
                    'ok'             => true,
                    'restoredCounts' => $restoredCounts,
                    'restoredAt'     => gmdate('c'),
                ]);
            } catch (RuntimeException $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                error_log('System restore error: ' . $e->getMessage());
                apiError(500, 'Unable to restore backup file. No database changes were applied.');
            }
        }

        if ($method === 'POST' && $action === 'reset' && !isset($segments[2])) {
            $body = readJsonBody();
            $confirm = strtoupper(trim((string) ($body['confirm'] ?? '')));
            if ($confirm !== 'RESET') {
                apiError(400, 'Please type RESET to confirm resetting all data.');
            }
            $mode = ($body['mode'] ?? 'clean_slate') === 'company_baseline' ? 'company_baseline' : 'clean_slate';

            $hasFaqs = $hasTable('faqs');
            $hasEstTrades = $hasTable('estimator_trades');
            $hasEstMats = $hasTable('estimator_trade_materials');
            $hasEstItems = $hasTable('estimator_trade_items');
            $actorId = (int) $actor['id'];

            $pdo->beginTransaction();
            try {
                $deleteContentTablesInOrder($hasFaqs, $hasEstTrades, $hasEstMats, $hasEstItems);

                // Always seed the 8 standard finishing material categories so Materials & Estimator remain functional.
                $catIns = $pdo->prepare(
                    'INSERT INTO material_categories (id, slug, name_en, name_am, icon, sort_order, created_by, updated_by) '
                    . 'VALUES (:id, :slug, :nen, :nam, :icon, :ord, :cby, :uby)'
                );
                $defaultCategories = [
                    [1, 'cement',     'Cement & Mortar',        'ሲሚንቶ እና ሞርታር',         'Package',    1],
                    [2, 'tiles',      'Tiles & Stone',          'ሴራሚክ እና ድንጋይ',          'Grid3x3',    2],
                    [3, 'paint',      'Paint & Coatings',       'ቀለም እና መከላከያዎች',       'Paintbrush', 3],
                    [4, 'gypsum',     'Gypsum & Ceilings',      'ጂፕሰም እና ጣሪያ',           'Layers',     4],
                    [5, 'electrical', 'Electrical & Lighting',  'ኤሌክትሪክ እና መብራት',       'Zap',        5],
                    [6, 'plumbing',   'Plumbing & Sanitary',    'ቧንቧ እና ሳኒታሪ',           'Droplets',   6],
                    [7, 'wood',       'Wood & Laminates',       'እንጨት እና ላሚኔት',          'Trees',      7],
                    [8, 'hardware',   'Hardware & Fasteners',   'ሃርድዌር እና መገጣጠሚያዎች',    'Wrench',     8],
                ];
                foreach ($defaultCategories as [$cid, $slug, $nen, $nam, $icon, $ord]) {
                    $catIns->execute([
                        ':id'   => $cid,
                        ':slug' => $slug,
                        ':nen'  => $nen,
                        ':nam'  => $nam,
                        ':icon' => $icon,
                        ':ord'  => $ord,
                        ':cby'  => $actorId,
                        ':uby'  => $actorId,
                    ]);
                }

                $setIns = $pdo->prepare(
                    'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) '
                    . 'VALUES (:k, :v, :g, :cby, :uby)'
                );
                $cpIns = $pdo->prepare(
                    'INSERT INTO company_profile (id, story_en, story_am, mission_en, mission_am, vision_en, vision_am, years_experience, projects_completed, happy_clients, created_by, updated_by) '
                    . 'VALUES (1, :sen, :sam, :men, :mam, :ven, :vam, :yrs, :prj, :cli, :cby, :uby)'
                );

                if ($mode === 'clean_slate') {
                    $blankSettings = [
                        ['contact_phone',            '',                             'contact'],
                        ['contact_email',            '',                             'contact'],
                        ['office_address_en',        'Addis Ababa, Ethiopia',        'contact'],
                        ['office_address_am',        'አዲስ አበባ፣ ኢትዮጵያ',             'contact'],
                        ['working_hours_en',         'Mon - Sat, 8:30 AM - 6:00 PM', 'contact'],
                        ['working_hours_am',         'ሰኞ - ቅዳሜ፣ 2:30 - 12:00',      'contact'],
                        ['hero_headline_en',         'Modern Home Finishing',        'hero'],
                        ['hero_headline_am',         'ሞደርን ሆም ፊኒሺንግ',             'hero'],
                        ['hero_subtitle_en',         '',                             'hero'],
                        ['hero_subtitle_am',         '',                             'hero'],
                        ['social_tiktok_url',        '',                             'social'],
                        ['social_tiktok_enabled',    '0',                            'social'],
                        ['social_telegram_url',      '',                             'social'],
                        ['social_telegram_enabled',  '0',                            'social'],
                        ['social_youtube_url',       '',                             'social'],
                        ['social_youtube_enabled',   '0',                            'social'],
                        ['social_facebook_url',      '',                             'social'],
                        ['social_facebook_enabled',  '0',                            'social'],
                        ['social_instagram_url',     '',                             'social'],
                        ['social_instagram_enabled', '0',                            'social'],
                        ['alert_recipient_email',    '',                             'notifications'],
                        ['alert_from_name',          'Modern Home Finishing',        'notifications'],
                        ['stale_price_days',         '14',                           'pricing'],
                    ];
                    foreach ($blankSettings as [$sk, $sv, $sg]) {
                        $setIns->execute([':k' => $sk, ':v' => $sv, ':g' => $sg, ':cby' => $actorId, ':uby' => $actorId]);
                    }
                    $cpIns->execute([
                        ':sen' => '',
                        ':sam' => null,
                        ':men' => '',
                        ':mam' => null,
                        ':ven' => '',
                        ':vam' => null,
                        ':yrs' => 0,
                        ':prj' => 0,
                        ':cli' => 0,
                        ':cby' => $actorId,
                        ':uby' => $actorId,
                    ]);
                    logActivity($pdo, $actorId, 'setting', 'system', 'reset-clean', 'Reset all business and site data to a clean empty baseline (admin accounts preserved)');
                } else {
                    $baselineSettings = [
                        ['contact_phone',              '+251 960 131 020',                                         'contact'],
                        ['contact_email',              'Modernhomefinishing27@gmail.com',                           'contact'],
                        ['office_address_en',          'Addis Ababa, opposite Lebu Medhane Alem',                  'contact'],
                        ['office_address_am',          'አዲስ አበባ፣ ለቡ መድኃኔዓለም ፊት ለፊት',                           'contact'],
                        ['working_hours_en',           'Mon – Sat · 8:30 AM – 6:00 PM',                            'contact'],
                        ['working_hours_am',           'ሰኞ - ቅዳሜ፣ 2:30 - 12:00',                                  'contact'],
                        ['hero_headline_en',           'Modern Home Finishing',                                    'hero'],
                        ['hero_headline_am',           'ሞደርን ሆም ፊኒሺንግ',                                         'hero'],
                        ['hero_subtitle_en',           'Building, Interior & Exterior Finishing Works',            'hero'],
                        ['hero_subtitle_am',           'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች',                          'hero'],
                        ['license_name',               'TILAHUN BUILDING CONTRACTOR',                              'general'],
                        ['established_ec',             '2010 E.C.',                                                'general'],
                        ['value_quality_title_en',     'High Quality',                                             'profile'],
                        ['value_quality_title_am',     'ከፍተኛ ጥራት',                                               'profile'],
                        ['value_quality_desc_en',      'We deliver all our work with great care, ensuring that high quality standards are maintained.', 'profile'],
                        ['value_quality_desc_am',      'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።', 'profile'],
                        ['value_punctuality_title_en', 'Punctuality',                                              'profile'],
                        ['value_punctuality_title_am', 'ሰዓት አክባሪነት',                                             'profile'],
                        ['value_punctuality_desc_en',  'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.', 'profile'],
                        ['value_punctuality_desc_am',  'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።', 'profile'],
                        ['track_record_en',            'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.', 'profile'],
                        ['track_record_am',            'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።', 'profile'],
                        ['real_estate_projects',       'Trakon Real Estate, Noh Real Estate, Reality Real Estate, Palm Real Estate, Hosea Real Estate', 'profile'],
                        ['addis_areas',                'Lebu, Jemo, Likanda, Bulbula, Bole, Gerji, Ayat, Haile Garment, Enkulal Fabrika, Piazza, Arat Kilo, Alem Bank, Legetafo', 'profile'],
                        ['regional_cities',            'Adama, Ambo, Welenchiti, Harar, Dire Dawa',              'profile'],
                        ['social_tiktok_url',          'https://www.tiktok.com/@modernfinishing2026',              'social'],
                        ['social_tiktok_enabled',      '1',                                                        'social'],
                        ['social_telegram_url',        'https://t.me/Homefinishing',                               'social'],
                        ['social_telegram_enabled',    '1',                                                        'social'],
                        ['social_instagram_url',       'https://www.instagram.com/modernfinishing2026/',           'social'],
                        ['social_instagram_enabled',   '1',                                                        'social'],
                        ['social_facebook_url',        'https://www.facebook.com/modernfinishing2026',             'social'],
                        ['social_facebook_enabled',    '1',                                                        'social'],
                        ['social_youtube_url',         'https://www.youtube.com/@modernfinishing2026',             'social'],
                        ['social_youtube_enabled',     '1',                                                        'social'],
                        ['alert_recipient_email',      'Modernhomefinishing27@gmail.com',                           'notifications'],
                        ['alert_from_name',            'Modern Home Finishing - Tilahun Building Contractor',      'notifications'],
                        ['stale_price_days',           '14',                                                       'pricing'],
                    ];
                    foreach ($baselineSettings as [$sk, $sv, $sg]) {
                        $setIns->execute([':k' => $sk, ':v' => $sv, ':g' => $sg, ':cby' => $actorId, ':uby' => $actorId]);
                    }
                    $cpIns->execute([
                        ':sen' => 'Established in 2010 E.C., Modern Home Finishing (Tilahun Building Contractor) is a leading firm specializing in building finishing, interior design, and decoration. Renowned for completing residential homes, apartments, villas, and modern commercial buildings to a high standard, the firm is led by General Manager Engineer Tilahun Geremew—bringing over 18 years of extensive construction and finishing experience. By combining high-quality materials, modern technologies, and skilled craftsmanship, we turn our clients’ dreams into reality.',
                        ':sam' => 'በ2010 ዓ.ም. የተመሰረተው ሞደርን ሆም ፊኒሺንግ (ጥላሁን የህንፃ ስራ ተቋራጭ) በህንፃ ማጠናቀቂያ፣ የውስጥ ዲዛይን እና ማስዋብ ሥራዎች ላይ የተሰማራ ግንባር ቀደም ድርጅት ነው። የመኖሪያ ቤቶችን፣ አፓርትመንቶችን፣ ቪላዎችን እና ዘመናዊ የንግድ ህንፃዎችን በከፍተኛ ጥራትና ውበት በማጠናቀቅ ይታወቃል። በዘርፉ ከ18 ዓመት በላይ ሰፊ ልምድ ባላቸው ዋና ስራ አስኪያጅ ኢንጂነር ጥላሁን ገረመው እየተመራ፣ ጥራት ያላቸውን ቁሳቁሶች፣ ዘመናዊ ቴክኖሎጂዎችን እና የባለሙያዎቻችንን ክህሎት በማቀናጀት የደንበኞቻችንን ህልም እውን እናደርጋለን።',
                        ':men' => 'To provide our clients with modern, reliable, and high-quality finishing services at an affordable price.',
                        ':mam' => 'ለደንበኞቻችን ዘመናዊ፣ አስተማማኝ እና ከፍተኛ ጥራት ያለው የማጠናቀቂያ አገልግሎት በተመጣጣኝ ዋጋ ማቅረብ።',
                        ':ven' => 'To become a leading and highly-regarded institution in Ethiopia and East Africa, recognized for excellence and quality in building finishing and interior design works.',
                        ':vam' => 'በህንፃ ማጠናቀቂያ እና የውስጥ ዲዛይን ሥራዎች በላቀ ጥራትና ብቃት የሚታወቅ፣ በኢትዮጵያና በምስራቅ አፍሪካ ግንባር ቀደም እና ተመራጭ ተቋም መሆን።',
                        ':yrs' => 18,
                        ':prj' => 120,
                        ':cli' => 110,
                        ':cby' => $actorId,
                        ':uby' => $actorId,
                    ]);

                    $svcIns = $pdo->prepare(
                        'INSERT INTO services (id, slug, title_en, title_am, description_en, description_am, price_from, price_to, unit, is_published, sort_order, created_by, updated_by) '
                        . 'VALUES (:id, :slug, :ten, :tam, :den, :dam, :pf, :pt, :unit, 1, :ord, :cby, :uby)'
                    );
                    $officialServices = [
                        [1, 'gypsum-board', 'Gypsum Board', 'የጂፕሰም ቦርድ ሥራዎች', 'China Board, Local Board, and Gypsum Frame (ፍሬም) ceiling and wall partitions.', 'የቻይና ጂፕሰም ቦርድ፣ የሀገር ውስጥ ጂፕሰም ቦርድ እና የጂፕሰም ፍሬም ሥራዎች።', 600.0, 2300.0, 'm2 / m', 1],
                        [2, 'gypsum-chack', 'Gypsum Chack (Wall & Cornice)', 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)', 'Smooth gypsum chack leveling and cornice finishing for interior walls and ceilings.', 'ለውስጥ ግድግዳ እና ኮርኒስ የሚሰራ የጂፕሰም ቻክ ማስተካከያ እና ፊኒሺንግ ሥራ።', 580.0, 940.0, 'm2', 2],
                        [3, 'ceramic-skirting', 'Ceramic Works with Skirting', 'የሴራሚክ እና ስከርቲንግ ሥራዎች', 'Floor and wall tiling with matching skirting in Local, Indian, or China ceramic grades.', 'የሀገር ውስጥ፣ የህንድ እና የቻይና ሴራሚክ ወለል/ግድግዳ ንጣፍ ከስከርቲንግ ጋር።', 2100.0, 5350.0, 'm2', 3],
                        [4, 'electrical-fitting', 'Electrical Installation & Fitting', 'የኤሌክትሪክ ዝርጋታ እና ገጠማ', '4.1 Wire points (socket/switch/light); 4.2 Gypsum magnetic, aluminium, spot & shadow lights; 4.3 Main light, socket, switch & breaker fitting (depends on material quality).', '4.1 የሽቦ ዝርጋታ፣ 4.2 ለጂፕሰም ቦርድ ማግኔቲክ/አልሙኒየም/ስፖት/ሻዶው መብራቶች፣ 4.3 ዋና መብራትና ብሬከር ገጠማ (በእቃ ጥራት የሚወሰን)።', 800.0, 3900.0, 'point / m', 4],
                        [5, 'sanitary-work', 'Sanitary Work (ቧንቧ ስራ)', 'የቧንቧ እና ሳኒተሪ ሥራዎች', '5.1 PPR water line installation; 5.2 Sanitary fittings (WC, HW, FD, shower & accessories — depends on material quality).', '5.1 የPPR ቧንቧ መስመር ዝርጋታ፣ 5.2 የWC፣ HW፣ FD፣ ሻወር እና መለዋወጫዎች ገጠማ (በእቃ ጥራት የሚወሰን)።', 1050.0, 1850.0, 'm / set', 5],
                        [6, 'aluminium-window-door', 'Aluminium Window & Door', 'የአልሙኒየም መስኮት እና በር', 'Custom fabricated sliding and casement aluminium windows & doors in Silver, Black, or Brown profiles.', 'በሲልቨር፣ በጥቁር እና በቡናማ አልሙኒየም የሚዘጋጁ ዘመናዊ መስኮቶች እና በሮች።', 9000.0, 14000.0, 'm2', 6],
                        [7, 'internal-painting', 'Internal Painting', 'የውስጥ ቀለም ሥራዎች', 'Washable and durable interior wall & ceiling painting using Jotun, SILCOT, or Local products.', 'በጆቱን፣ በሲልኮት ወይም በሀገር ውስጥ ምርቶች የሚሰራ የውስጥ ግድግዳ እና ጣሪያ ቀለም።', 460.0, 1200.0, 'm2', 7],
                        [8, 'external-painting', 'External Painting', 'የውጭ ቀለም ሥራዎች', 'Weather-resistant exterior facade painting and textured coatings using Jotun Exterior, Contextra, or Quartz.', 'በጆቱን፣ በኮንቴክስትራ እና በኳርትዝ የሚሰራ የውጭ ግድግዳ መከላከያ ቀለም።', 970.0, 1850.0, 'm2', 8],
                        [9, 'special-painting', 'Special Painting', 'ልዩ ዲኮሬቲቭ ቀለሞች', 'Signature imported decorative wall textures including SILCOT (Turkey) and ADOLIS (Italy).', 'ልዩ የቱርክ ሲልኮት (SILCOT Turkey) እና የጣሊያን አዶሊስ (ADOLIS Italy) ዲኮሬቲቭ ቀለሞች።', 1900.0, 3900.0, 'm2', 9],
                        [10, 'other-decoration', 'Other Decoration Work', 'ሌሎች የማስዋቢያ ሥራዎች', 'Bespoke architectural wall accents, TV units, timber slatting, and custom finishing details quoted by specification.', 'ልዩ የግድግዳ ማስዋቢያዎች፣ የቲቪ ፓኔሎች እና በዲዛይን ጥራት የሚወሰኑ ሥራዎች።', null, null, 'quote', 10],
                    ];
                    foreach ($officialServices as [$sid, $slug, $ten, $tam, $den, $dam, $pf, $pt, $unit, $ord]) {
                        $svcIns->execute([
                            ':id'   => $sid,
                            ':slug' => $slug,
                            ':ten'  => $ten,
                            ':tam'  => $tam,
                            ':den'  => $den,
                            ':dam'  => $dam,
                            ':pf'   => $pf,
                            ':pt'   => $pt,
                            ':unit' => $unit,
                            ':ord'  => $ord,
                            ':cby'  => $actorId,
                            ':uby'  => $actorId,
                        ]);
                    }

                    $prtIns = $pdo->prepare(
                        'INSERT INTO partners (name_en, name_am, description_en, description_am, category, link_type, phone, address_en, address_am, is_featured, status, created_by, updated_by) '
                        . "VALUES (:nen, :nam, :den, :dam, 'Real Estate Development', 'partner', '', 'Addis Ababa, Ethiopia', 'አዲስ አበባ፣ ኢትዮጵያ', 1, 'published', :cby, :uby)"
                    );
                    $officialPartners = [
                        ['Trakon Real Estate', 'ትራኮን ሪል እስቴት', 'Real estate development partner for Modern Home Finishing residential apartment and finishing project handovers in Addis Ababa.', 'ከሞደርን ሆም ፊኒሺንግ ጋር በአዲስ አበባ የመኖሪያ አፓርትመንቶች እና የፊኒሺንግ ሥራዎች አጋር የሆነ የሪል እስቴት ልማት ድርጅት።'],
                        ['Noh Real Estate', 'ኖህ ሪል እስቴት', 'Real estate development partner collaborating with Modern Home Finishing on residential apartments, condominiums, and turnkey finishing works.', 'ከሞደርን ሆም ፊኒሺንግ ጋር በአፓርትመንቶች፣ ኮንዶሚኒየሞች እና የፊኒሺንግ ሥራዎች ላይ በጋራ የሚሰራ የሪል እስቴት አልሚ ድርጅት።'],
                        ['Reality Real Estate', 'ሪያሊቲ ሪል እስቴት', 'Real estate development partner for multi-story residential finishing and interior completion packages across Addis Ababa.', 'ከሞደርን ሆም ፊኒሺንግ ጋር በባለብዙ ፎቅ የመኖሪያ ቤቶች ፊኒሺንግ እና የውስጥ ማጠናቀቂያ ሥራዎች ላይ አጋር የሆነ የሪል እስቴት ድርጅት።'],
                        ['Palm Real Estate', 'ፓልም ሪል እስቴት', 'Real estate development partner engaged on residential building finishing, interior design, and handover projects in Addis Ababa.', 'ከሞደርን ሆም ፊኒሺንግ ጋር በመኖሪያ ህንፃዎች ፊኒሺንግ፣ የውስጥ ዲዛይን እና ርክክብ ሥራዎች ላይ አጋር የሆነ የሪል እስቴት ድርጅት።'],
                        ['Hosea Real Estate', 'ሆሴዕ ሪል እስቴት', 'Real estate development partner for Modern Home Finishing interior, exterior, and building completion works across Addis Ababa.', 'ከሞደርን ሆም ፊኒሺንግ ጋር በአዲስ አበባ የውስጥ፣ የውጭ እና የህንፃ ማጠናቀቂያ ሥራዎች አጋር የሆነ የሪል እስቴት ድርጅት።'],
                    ];
                    foreach ($officialPartners as [$pNen, $pNam, $pDen, $pDam]) {
                        $prtIns->execute([
                            ':nen' => $pNen,
                            ':nam' => $pNam,
                            ':den' => $pDen,
                            ':dam' => $pDam,
                            ':cby' => $actorId,
                            ':uby' => $actorId,
                        ]);
                    }

                    logActivity($pdo, $actorId, 'setting', 'system', 'reset-baseline', 'Reset database to official MHF company baseline (admin accounts preserved)');
                }

                $pdo->commit();
                apiJson([
                    'ok'      => true,
                    'mode'    => $mode,
                    'resetAt' => gmdate('c'),
                ]);
            } catch (Throwable $e) {
                if ($pdo->inTransaction()) {
                    $pdo->rollBack();
                }
                error_log('System reset error: ' . $e->getMessage());
                apiError(500, 'Unable to reset database. All existing data remains unchanged.');
            }
        }
        if ($method === 'GET' && $action === 'media-audit' && !isset($segments[2])) {
            $uploadDirs = [
                dirname(__DIR__) . DIRECTORY_SEPARATOR . 'uploads',
                dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'uploads',
                dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'uploads',
            ];
            $candidates = [];
            $register = static function (string $rawPath, string $orig = '') use (&$candidates): void {
                $clean = strtok(trim($rawPath), '?');
                if (!is_string($clean) || !preg_match('#(?:^|/)uploads/([a-zA-Z0-9._-]+)$#i', $clean, $m)) {
                    return;
                }
                $fn = $m[1];
                if (!isset($candidates[$fn])) {
                    $candidates[$fn] = [
                        'storedName'   => '/uploads/' . $fn,
                        'filename'     => $fn,
                        'originalName' => $orig !== '' ? $orig : $fn,
                    ];
                }
            };
            foreach ($pdo->query('SELECT stored_name, original_name FROM media WHERE deleted_at IS NULL ORDER BY id ASC')->fetchAll() as $mRow) {
                $register((string) ($mRow['stored_name'] ?? ''), (string) ($mRow['original_name'] ?? ''));
            }
            $brandVal = $pdo->query("SELECT setting_value FROM settings WHERE setting_key = 'brand_logo' AND deleted_at IS NULL LIMIT 1")->fetchColumn();
            if (is_string($brandVal) && $brandVal !== '') {
                $register($brandVal, 'brand_logo');
            }

            $presentCount = 0;
            $missingFiles = [];
            foreach ($candidates as $fn => $info) {
                $found = false;
                foreach ($uploadDirs as $dir) {
                    if (is_file($dir . DIRECTORY_SEPARATOR . $fn)) {
                        $found = true;
                        break;
                    }
                }
                if ($found) {
                    $presentCount++;
                } else {
                    $missingFiles[] = $info;
                }
            }
            apiJson([
                'totalUploads' => count($candidates),
                'presentCount' => $presentCount,
                'missingCount' => count($missingFiles),
                'missingFiles' => $missingFiles,
            ]);
        }

        if ($method === 'POST' && $action === 'upload-media-files' && !isset($segments[2])) {
            $body = readJsonBody();
            $files = is_array($body['files'] ?? null) ? $body['files'] : [];
            if (count($files) === 0) {
                apiError(400, 'Select at least one media file to upload.');
            }
            if (count($files) > 40) {
                apiError(400, 'Upload at most 40 files per batch.');
            }

            $uploadDir = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'uploads';
            if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
                apiError(500, 'Unable to create uploads directory.');
            }

            $savedFilenames = [];
            foreach ($files as $item) {
                if (!is_array($item)) {
                    continue;
                }
                $base = basename(trim((string) ($item['filename'] ?? '')));
                $base = preg_replace('/[^a-zA-Z0-9._-]/', '_', $base) ?: '';
                if ($base === '' || !preg_match('/^[a-zA-Z0-9._-]+$/', $base)) {
                    apiError(400, 'Invalid media filename.');
                }
                $rawB64 = preg_replace('/^data:[^;]+;base64,/i', '', (string) ($item['dataBase64'] ?? ''));
                $rawB64 = preg_replace('/\s+/', '', (string) $rawB64);
                $bin = is_string($rawB64) && $rawB64 !== '' ? base64_decode($rawB64, true) : false;
                if (!is_string($bin) || strlen($bin) < 12 || strlen($bin) > 16 * 1024 * 1024) {
                    apiError(400, 'Invalid or oversized media file.');
                }
                $imgInfo = @getimagesizefromstring($bin);
                $isVideo = substr($bin, 0, 4) === "\x1A\x45\xDF\xA3" || substr($bin, 4, 4) === 'ftyp';
                if (!is_array($imgInfo) && !$isVideo) {
                    apiError(400, 'Unsupported media file format.');
                }
                if (@file_put_contents($uploadDir . DIRECTORY_SEPARATOR . $base, $bin) === false) {
                    apiError(500, 'Unable to write uploaded media file.');
                }
                $savedFilenames[] = $base;
            }
            apiJson([
                'ok'                  => true,
                'uploadedCount'       => count($savedFilenames),
                'matchedMissingCount' => count($savedFilenames),
                'savedFilenames'      => $savedFilenames,
            ]);
        }
    }

    return false;
}

