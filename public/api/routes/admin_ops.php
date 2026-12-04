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
        'email'          => (string) ($row['email'] ?? ''),
        'trades'         => $trades,
        'propertyType'   => (string) ($row['property_type'] ?? ''),
        'areaSqm'        => $row['area_sqm'] !== null ? (string) $row['area_sqm'] : null,
        'message'        => (string) $row['message'],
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
    $teamRows = $pdo->query('SELECT * FROM team_members WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC')->fetchAll();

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
        'id'   => (string) $t['id'],
        'name' => ['en' => (string) $t['name'], 'am' => (string) $t['name']],
        'role' => ['en' => (string) $t['role_en'], 'am' => (string) ($t['role_am'] ?? $t['role_en'])],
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
        'logo' => formatPublicMediaUrl($map['brand_logo'] ?? ''),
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

        $newCount = (int) $pdo->query("SELECT COUNT(*) FROM inquiries WHERE deleted_at IS NULL AND status = 'new'")->fetchColumn();
        $unreadCount = (int) $pdo->query('SELECT COUNT(*) FROM inquiries WHERE deleted_at IS NULL AND is_read = 0')->fetchColumn();
        $over24hCount = (int) $pdo->query(
            "SELECT COUNT(*) FROM inquiries WHERE deleted_at IS NULL AND status = 'new' AND created_at < (NOW() - INTERVAL 24 HOUR)"
        )->fetchColumn();

        $activeProjects = (int) $pdo->query("SELECT COUNT(*) FROM projects WHERE deleted_at IS NULL AND status = 'published'")->fetchColumn();
        $activeProps = (int) $pdo->query("SELECT COUNT(*) FROM properties WHERE deleted_at IS NULL AND status = 'available'")->fetchColumn();
        $activeMats = (int) $pdo->query("SELECT COUNT(*) FROM materials WHERE deleted_at IS NULL AND status = 'published'")->fetchColumn();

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

        // Weekly inquiries over the last 7 days
        $weekly = [];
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
            $weekly[] = [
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
            'newInquiriesCount'       => $newCount,
            'unreadInquiriesCount'    => $unreadCount,
            'unansweredOver24hCount'  => $over24hCount,
            'activeListingsCount'     => $activeProjects + $activeProps + $activeMats,
            'stalePricesCount'        => $staleCount,
            'activeAdsCount'          => $activeAdsCount,
            'weeklyInquiries'         => $weekly,
            'latestInquiries'         => $latestInquiries,
            'recentActivity'          => $recentActivity,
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
                    . 'property_type, area_sqm, message, material_id, supplier_id, quoted_price, property_id, '
                    . 'source_page, ip_address, user_agent_hash, created_by, updated_by) '
                    . 'VALUES (:ref, :type, "new", 0, :name, :phone, :email, :ptype, :area, :msg, '
                    . ':mid, :sid, :qprice, :pid, :src, :ip, :uahash, :cby, :uby)'
                );
                $ins->execute([
                    ':ref'    => $refCode,
                    ':type'   => $type,
                    ':name'   => mb_substr($customerName, 0, 160, 'UTF-8'),
                    ':phone'  => mb_substr($phone, 0, 40, 'UTF-8'),
                    ':email'  => $email !== '' ? mb_substr($email, 0, 191, 'UTF-8') : null,
                    ':ptype'  => isset($body['propertyType']) ? mb_substr(trim((string) $body['propertyType']), 0, 80, 'UTF-8') : null,
                    ':area'   => isset($body['areaSqm']) ? mb_substr(trim((string) $body['areaSqm']), 0, 40, 'UTF-8') : null,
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

                    if (is_array($cp['team'] ?? null)) {
                        $tmStmt = $pdo->prepare(
                            'UPDATE team_members SET role_en = :ren, role_am = :ram, updated_by = :uby '
                            . 'WHERE id = :tid AND deleted_at IS NULL'
                        );
                        foreach ($cp['team'] as $tm) {
                            $tid = (string) ($tm['id'] ?? '');
                            if ($tid !== '' && ctype_digit($tid)) {
                                $tmStmt->execute([
                                    ':ren' => mb_substr(trim((string) ($tm['role']['en'] ?? '')), 0, 120, 'UTF-8'),
                                    ':ram' => mb_substr(trim((string) ($tm['role']['am'] ?? ($tm['role']['en'] ?? ''))), 0, 120, 'UTF-8'),
                                    ':uby' => (int) $actor['id'],
                                    ':tid' => (int) $tid,
                                ]);
                            }
                        }
                    }
                }

                logActivity($pdo, (int) $actor['id'], 'setting', 'settings', '1', 'Updated site settings');
                $pdo->commit();
                apiJson(loadSiteSettingsPayload($pdo));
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

    return false;
}
