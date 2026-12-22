<?php
/**
 * Catalog & content routes:
 *   /projects, /suppliers, /partners, /material-categories,
 *   /materials, /prices, /properties, /ads, /social-posts
 */

declare(strict_types=1);

if (!defined('MHF_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function resolveMediaId(PDO $pdo, ?string $pathOrUrl, int $userId): ?int
{
    $clean = stripAppBasePath(trim((string) $pathOrUrl));
    if ($clean === '') {
        return null;
    }

    $mimeType = 'image/jpeg';
    $sizeBytes = 0;
    $width = null;
    $height = null;
    $orig = 'image.jpg';
    $stored = $clean;

    if (str_starts_with(strtolower($clean), 'data:image/')) {
        $uploaded = storeBase64ImageUpload($clean);
        $stored = $uploaded['stored'];
        $orig = $uploaded['orig'];
        $mimeType = $uploaded['mime'];
        $sizeBytes = $uploaded['size'];
        $width = $uploaded['width'];
        $height = $uploaded['height'];
    } else {
        if (str_starts_with(strtolower($clean), 'data:') || !isSafeLinkUrl($clean, false)) {
            throw new RuntimeException('Image path must be a valid upload or safe URL.');
        }
        if (strlen($clean) > 191) {
            throw new RuntimeException('External image URL exceeds maximum length (191 characters).');
        }
        $orig = substr(basename((string) parse_url($clean, PHP_URL_PATH)) ?: 'image.jpg', 0, 255);
    }

    $stmt = $pdo->prepare('SELECT id, deleted_at FROM media WHERE stored_name = :name LIMIT 1');
    $stmt->execute([':name' => $stored]);
    $existing = $stmt->fetch();
    if ($existing) {
        if ($existing['deleted_at'] !== null) {
            $pdo->prepare('UPDATE media SET deleted_at = NULL WHERE id = :id')->execute([':id' => (int) $existing['id']]);
        }
        return (int) $existing['id'];
    }

    $ins = $pdo->prepare(
        'INSERT INTO media (original_name, stored_name, mime_type, size_bytes, width, height, uploaded_by) '
        . 'VALUES (:orig, :stored, :mime, :sz, :w, :h, :uid)'
    );
    $ins->execute([
        ':orig'   => $orig,
        ':stored' => $stored,
        ':mime'   => $mimeType,
        ':sz'     => $sizeBytes,
        ':w'      => $width,
        ':h'      => $height,
        ':uid'    => $userId,
    ]);
    return (int) $pdo->lastInsertId();
}

function getMediaPathById(PDO $pdo, ?int $mediaId): ?string
{
    if ($mediaId === null) {
        return null;
    }
    $stmt = $pdo->prepare('SELECT stored_name FROM media WHERE id = :id AND deleted_at IS NULL LIMIT 1');
    $stmt->execute([':id' => $mediaId]);
    $row = $stmt->fetch();
    return $row ? formatPublicMediaUrl((string) $row['stored_name']) : null;
}

function ensureProjectStageColumns(PDO $pdo): bool
{
    static $ready = null;
    if ($ready !== null) {
        return $ready;
    }

    $readCols = static function () use ($pdo): array {
        $cols = $pdo->query('SHOW COLUMNS FROM projects')->fetchAll(PDO::FETCH_COLUMN);
        return is_array($cols) ? $cols : [];
    };

    try {
        $cols = $readCols();
        if (!in_array('work_status', $cols, true)) {
            try {
                $pdo->exec("ALTER TABLE `projects` ADD COLUMN `work_status` ENUM('completed', 'ongoing') NOT NULL DEFAULT 'completed' AFTER `status`");
            } catch (Throwable) {
                // Ignore if DB user lacks ALTER privilege
            }
        }
        if (!in_array('progress_pct', $cols, true)) {
            try {
                $pdo->exec('ALTER TABLE `projects` ADD COLUMN `progress_pct` TINYINT UNSIGNED NULL DEFAULT NULL AFTER `work_status`');
            } catch (Throwable) {
                // Ignore if DB user lacks ALTER privilege
            }
        }
        if (!in_array('current_phase_en', $cols, true)) {
            try {
                $pdo->exec('ALTER TABLE `projects` ADD COLUMN `current_phase_en` VARCHAR(160) NULL DEFAULT NULL AFTER `progress_pct`');
            } catch (Throwable) {
                // Ignore if DB user lacks ALTER privilege
            }
        }
        if (!in_array('current_phase_am', $cols, true)) {
            try {
                $pdo->exec('ALTER TABLE `projects` ADD COLUMN `current_phase_am` VARCHAR(160) NULL DEFAULT NULL AFTER `current_phase_en`');
            } catch (Throwable) {
                // Ignore if DB user lacks ALTER privilege
            }
        }
        if (!in_array('show_on_banner', $cols, true)) {
            try {
                $pdo->exec('ALTER TABLE `projects` ADD COLUMN `show_on_banner` TINYINT(1) NOT NULL DEFAULT 1 AFTER `is_featured`');
            } catch (Throwable) {
                // Ignore if DB user lacks ALTER privilege
            }
        }
        $after = $readCols();
        $ready = in_array('work_status', $after, true)
            && in_array('progress_pct', $after, true)
            && in_array('current_phase_en', $after, true)
            && in_array('current_phase_am', $after, true)
            && in_array('show_on_banner', $after, true);
    } catch (Throwable) {
        $ready = false;
    }

    return $ready;
}

function mapProjectRow(PDO $pdo, array $r): array
{
    $pid = (int) $r['id'];
    $imgStmt = $pdo->prepare(
        'SELECT m.id AS media_id, m.stored_name FROM project_images pi '
        . 'INNER JOIN media m ON m.id = pi.media_id '
        . 'WHERE pi.project_id = :pid AND m.deleted_at IS NULL '
        . 'ORDER BY pi.sort_order ASC, pi.id ASC'
    );
    $imgStmt->execute([':pid' => $pid]);
    $images = [];
    $mediaIds = [];
    foreach ($imgStmt->fetchAll() as $imgRow) {
        $formatted = formatPublicMediaUrl((string) ($imgRow['stored_name'] ?? ''));
        if ($formatted !== null) {
            $images[] = $formatted;
            $mediaIds[] = (int) $imgRow['media_id'];
        }
    }

    $coverMediaId = $r['cover_media_id'] !== null ? (int) $r['cover_media_id'] : null;
    $coverIndex = 0;
    if ($coverMediaId !== null) {
        $foundIdx = array_search($coverMediaId, $mediaIds, true);
        if ($foundIdx !== false) {
            $coverIndex = (int) $foundIdx;
        } else {
            $coverUrl = getMediaPathById($pdo, $coverMediaId);
            if ($coverUrl !== null) {
                array_unshift($images, $coverUrl);
                $coverIndex = 0;
            }
        }
    }

    $workStatus = (($r['work_status'] ?? 'completed') === 'ongoing') ? 'ongoing' : 'completed';
    $progressPct = array_key_exists('progress_pct', $r) && $r['progress_pct'] !== null
        ? max(0, min(100, (int) $r['progress_pct']))
        : null;
    $phaseEn = trim((string) ($r['current_phase_en'] ?? ''));
    $phaseAm = trim((string) ($r['current_phase_am'] ?? ''));
    $showOnBanner = !array_key_exists('show_on_banner', $r) || ((int) $r['show_on_banner']) === 1;

    return [
        'id'           => (string) $r['id'],
        'title'        => ['en' => (string) $r['title_en'], 'am' => (string) ($r['title_am'] ?? $r['title_en'])],
        'description'  => ['en' => (string) $r['description_en'], 'am' => (string) ($r['description_am'] ?? $r['description_en'])],
        'trade'        => (string) $r['trade'],
        'location'     => (string) $r['location'],
        'areaSqm'      => (float) ($r['area_sqm'] ?? 0),
        'year'         => $r['year'] !== null ? (string) $r['year'] : '2026',
        'status'       => (string) $r['status'],
        'workStatus'   => $workStatus,
        'progressPct'  => $progressPct,
        'currentPhase' => ['en' => $phaseEn, 'am' => $phaseAm],
        'featured'     => ((int) $r['is_featured']) === 1,
        'showOnBanner' => $showOnBanner,
        'images'       => $images,
        'coverIndex'   => $coverIndex,
        'galleryOrder' => (int) $r['sort_order'],
        'createdAt'    => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
        'updatedAt'    => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
        'deletedAt'    => toIsoDate($r['deleted_at'] ?? null),
    ];
}

function mapPropertyRow(PDO $pdo, array $r): array
{
    $pid = (int) $r['id'];
    $fStmt = $pdo->prepare(
        'SELECT feature_en, feature_am FROM property_features WHERE property_id = :pid ORDER BY sort_order ASC, id ASC'
    );
    $fStmt->execute([':pid' => $pid]);
    $fRows = $fStmt->fetchAll();
    $featuresEn = array_map(static fn (array $f): string => (string) $f['feature_en'], $fRows);
    $featuresAm = array_map(static fn (array $f): string => (string) ($f['feature_am'] ?? $f['feature_en']), $fRows);

    $imgStmt = $pdo->prepare(
        'SELECT m.stored_name FROM property_images pi '
        . 'INNER JOIN media m ON m.id = pi.media_id '
        . 'WHERE pi.property_id = :pid AND m.deleted_at IS NULL ORDER BY pi.sort_order ASC, pi.id ASC'
    );
    $imgStmt->execute([':pid' => $pid]);
    $images = [];
    foreach ($imgStmt->fetchAll() as $imgRow) {
        $formatted = formatPublicMediaUrl((string) ($imgRow['stored_name'] ?? ''));
        if ($formatted !== null) {
            $images[] = $formatted;
        }
    }

    return [
        'id'              => (string) $r['id'],
        'title'           => ['en' => (string) $r['title_en'], 'am' => (string) ($r['title_am'] ?? $r['title_en'])],
        'type'            => (string) $r['type'],
        'status'          => (string) $r['status'],
        'priceETB'        => (float) $r['price_etb'],
        'priceNegotiable' => ((int) $r['price_negotiable']) === 1,
        'area'            => (string) $r['area'],
        'city'            => (string) $r['city'],
        'address'         => ['en' => (string) $r['address_en'], 'am' => (string) ($r['address_am'] ?? $r['address_en'])],
        'bedrooms'        => (int) $r['bedrooms'],
        'bathrooms'       => (int) $r['bathrooms'],
        'areaSqm'         => (float) $r['area_sqm'],
        'plotSqm'         => $r['plot_sqm'] !== null ? (float) $r['plot_sqm'] : null,
        'floors'          => (int) $r['floors'],
        'parking'         => (int) $r['parking'],
        'yearBuilt'       => $r['year_built'] !== null ? (int) $r['year_built'] : 0,
        'finishLevel'     => (string) $r['finish_level'],
        'finishedByMHF'   => ((int) $r['finished_by_mhf']) === 1,
        'features'        => ['en' => $featuresEn, 'am' => $featuresAm],
        'description'     => ['en' => (string) $r['description_en'], 'am' => (string) ($r['description_am'] ?? $r['description_en'])],
        'images'          => $images,
        'featured'        => ((int) $r['is_featured']) === 1,
        'createdAt'       => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
        'updatedAt'       => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
        'deletedAt'       => toIsoDate($r['deleted_at'] ?? null),
    ];
}

function handleCatalogRoute(PDO $pdo, string $method, array $segments): bool
{
    $root = $segments[0] ?? '';

    if (!in_array($root, [
        'media', 'projects', 'suppliers', 'partners', 'material-categories',
        'materials', 'prices', 'properties', 'ads', 'social-posts', 'faqs', 'estimator-config',
    ], true)) {
        return false;
    }

    $actor = requireAuth($pdo);
    $uid = (int) $actor['id'];
    $idStr = $segments[1] ?? null;
    $sub = $segments[2] ?? null;
    $includeDeleted = ($_GET['includeDeleted'] ?? '0') === '1';

    // -------------------------------------------------------------------------
    // Media Video Upload (multipart/form-data)
    // -------------------------------------------------------------------------
    if ($root === 'media' && $method === 'POST' && $idStr === 'upload-video' && $sub === null) {
        if (!isset($_FILES['video']) || !is_array($_FILES['video'])) {
            $contentLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
            $postMaxRaw = trim((string) ini_get('post_max_size'));
            if ($contentLength > 0 && $postMaxRaw !== '' && preg_match('/^(\d+)\s*([kmg])?$/i', $postMaxRaw, $m)) {
                $limit = (int) $m[1];
                $unit = strtolower($m[2] ?? '');
                $limitBytes = match ($unit) {
                    'g' => $limit * 1024 * 1024 * 1024,
                    'm' => $limit * 1024 * 1024,
                    'k' => $limit * 1024,
                    default => $limit,
                };
                if ($limitBytes > 0 && $contentLength > $limitBytes) {
                    apiError(
                        413,
                        "Uploaded video exceeds the server PHP upload limit (post_max_size={$postMaxRaw}). Increase upload_max_filesize and post_max_size to 300M in php.ini.",
                    );
                }
            }
            apiError(400, 'Please select a video file to upload (MP4, WebM, or MOV).');
        }
        try {
            $stored = storeUploadedVideoFile($_FILES['video']);
        } catch (RuntimeException $e) {
            apiError(400, $e->getMessage());
        }

        $stmt = $pdo->prepare('SELECT id, deleted_at FROM media WHERE stored_name = :name LIMIT 1');
        $stmt->execute([':name' => $stored['stored']]);
        $existing = $stmt->fetch();
        if ($existing) {
            if ($existing['deleted_at'] !== null) {
                $pdo->prepare('UPDATE media SET deleted_at = NULL WHERE id = :id')->execute([':id' => (int) $existing['id']]);
            }
            $mediaId = (int) $existing['id'];
        } else {
            $ins = $pdo->prepare(
                'INSERT INTO media (original_name, stored_name, mime_type, size_bytes, uploaded_by) '
                . 'VALUES (:orig, :stored, :mime, :sz, :uid)'
            );
            $ins->execute([
                ':orig'   => $stored['orig'],
                ':stored' => $stored['stored'],
                ':mime'   => $stored['mime'],
                ':sz'     => $stored['size'],
                ':uid'    => $uid,
            ]);
            $mediaId = (int) $pdo->lastInsertId();
        }

        logActivity($pdo, $uid, 'create', 'media', (string) $mediaId, 'Uploaded direct video file');
        apiJson([
            'id'        => (string) $mediaId,
            'url'       => formatPublicMediaUrl($stored['stored']) ?? $stored['stored'],
            'mimeType'  => $stored['mime'],
            'sizeBytes' => $stored['size'],
        ], 201);
    }

    // -------------------------------------------------------------------------
    // Projects
    // -------------------------------------------------------------------------
    if ($root === 'projects') {
        $hasStageCols = ensureProjectStageColumns($pdo);

        if ($method === 'GET' && $idStr === null) {
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM projects {$where} ORDER BY sort_order ASC, id DESC")->fetchAll();
            apiJson(array_map(fn (array $r): array => mapProjectRow($pdo, $r), $rows));
        }

        if ($method === 'GET' && $idStr !== null && $sub === null) {
            $id = parseNumericId($idStr);
            $stmt = $pdo->prepare('SELECT * FROM projects WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $r = $stmt->fetch();
            apiJson($r ? mapProjectRow($pdo, $r) : null);
        }

        $normalizeProjectTradeInput = static function (string $raw): string {
            $allowed = ['gypsum', 'ceramic', 'furniture', 'paint-electrical', 'plumbing', 'aluminum'];
            $cleaned = strtolower(trim($raw));
            if ($cleaned === 'all') {
                return 'all';
            }
            $tokens = array_values(array_filter(array_map('trim', explode(',', $cleaned)), static fn (string $t): bool => $t !== ''));
            if (in_array('all', $tokens, true)) {
                return 'all';
            }
            $valid = [];
            foreach ($tokens as $tok) {
                if (in_array($tok, $allowed, true) && !in_array($tok, $valid, true)) {
                    $valid[] = $tok;
                }
            }
            if (count($valid) === 0) {
                return 'gypsum';
            }
            if (count($valid) >= count($allowed)) {
                return 'all';
            }
            return implode(',', $valid);
        };

        $normalizeProgressPct = static function (mixed $raw): ?int {
            if ($raw === null || $raw === '') {
                return null;
            }
            if (!is_numeric($raw)) {
                return null;
            }
            return max(0, min(100, (int) round((float) $raw)));
        };

        $normalizePhaseText = static function (mixed $raw): ?string {
            $val = trim((string) ($raw ?? ''));
            if ($val === '') {
                return null;
            }
            return mb_substr($val, 0, 160);
        };

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $images = is_array($b['images'] ?? null) ? $b['images'] : [];
            $coverIdx = max(0, (int) ($b['coverIndex'] ?? 0));
            $coverUrl = $images[$coverIdx] ?? ($images[0] ?? null);
            $tradeStr = $normalizeProjectTradeInput((string) ($b['trade'] ?? 'gypsum'));
            $workStatus = (($b['workStatus'] ?? 'completed') === 'ongoing') ? 'ongoing' : 'completed';
            $progressPct = $workStatus === 'ongoing' ? $normalizeProgressPct($b['progressPct'] ?? null) : null;
            $phaseEn = $workStatus === 'ongoing' ? $normalizePhaseText($b['currentPhase']['en'] ?? null) : null;
            $phaseAm = $workStatus === 'ongoing' ? $normalizePhaseText($b['currentPhase']['am'] ?? null) : null;
            $showOnBanner = !array_key_exists('showOnBanner', $b) || !empty($b['showOnBanner']) ? 1 : 0;

            $pdo->beginTransaction();
            try {
                $coverMediaId = resolveMediaId($pdo, $coverUrl ? (string) $coverUrl : null, $uid);
                if ($hasStageCols) {
                    $ins = $pdo->prepare(
                        'INSERT INTO projects (title_en, title_am, description_en, description_am, trade, location, '
                        . 'area_sqm, year, status, work_status, progress_pct, current_phase_en, current_phase_am, '
                        . 'is_featured, show_on_banner, sort_order, cover_media_id, created_by, updated_by) '
                        . 'VALUES (:ten, :tam, :den, :dam, :trade, :loc, :area, :yr, :st, :ws, :pct, :pen, :pam, :feat, :sob, :ord, :cov, :cby, :uby)'
                    );
                    $ins->execute([
                        ':ten'   => trim((string) ($b['title']['en'] ?? '')),
                        ':tam'   => trim((string) ($b['title']['am'] ?? '')),
                        ':den'   => trim((string) ($b['description']['en'] ?? '')),
                        ':dam'   => trim((string) ($b['description']['am'] ?? '')),
                        ':trade' => $tradeStr,
                        ':loc'   => trim((string) ($b['location'] ?? 'Addis Ababa')),
                        ':area'  => (float) ($b['areaSqm'] ?? 0),
                        ':yr'    => is_numeric($b['year'] ?? null) ? (int) $b['year'] : 2026,
                        ':st'    => ($b['status'] ?? 'draft') === 'published' ? 'published' : 'draft',
                        ':ws'    => $workStatus,
                        ':pct'   => $progressPct,
                        ':pen'   => $phaseEn,
                        ':pam'   => $phaseAm,
                        ':feat'  => !empty($b['featured']) ? 1 : 0,
                        ':sob'   => $showOnBanner,
                        ':ord'   => (int) ($b['galleryOrder'] ?? 0),
                        ':cov'   => $coverMediaId,
                        ':cby'   => $uid,
                        ':uby'   => $uid,
                    ]);
                } else {
                    $ins = $pdo->prepare(
                        'INSERT INTO projects (title_en, title_am, description_en, description_am, trade, location, '
                        . 'area_sqm, year, status, is_featured, sort_order, cover_media_id, created_by, updated_by) '
                        . 'VALUES (:ten, :tam, :den, :dam, :trade, :loc, :area, :yr, :st, :feat, :ord, :cov, :cby, :uby)'
                    );
                    $ins->execute([
                        ':ten'   => trim((string) ($b['title']['en'] ?? '')),
                        ':tam'   => trim((string) ($b['title']['am'] ?? '')),
                        ':den'   => trim((string) ($b['description']['en'] ?? '')),
                        ':dam'   => trim((string) ($b['description']['am'] ?? '')),
                        ':trade' => $tradeStr,
                        ':loc'   => trim((string) ($b['location'] ?? 'Addis Ababa')),
                        ':area'  => (float) ($b['areaSqm'] ?? 0),
                        ':yr'    => is_numeric($b['year'] ?? null) ? (int) $b['year'] : 2026,
                        ':st'    => ($b['status'] ?? 'draft') === 'published' ? 'published' : 'draft',
                        ':feat'  => !empty($b['featured']) ? 1 : 0,
                        ':ord'   => (int) ($b['galleryOrder'] ?? 0),
                        ':cov'   => $coverMediaId,
                        ':cby'   => $uid,
                        ':uby'   => $uid,
                    ]);
                }
                $pid = (int) $pdo->lastInsertId();
                $piIns = $pdo->prepare('INSERT IGNORE INTO project_images (project_id, media_id, sort_order) VALUES (:pid, :mid, :ord)');
                foreach (array_values($images) as $idx => $imgUrl) {
                    $mid = resolveMediaId($pdo, (string) $imgUrl, $uid);
                    if ($mid !== null) {
                        $piIns->execute([':pid' => $pid, ':mid' => $mid, ':ord' => $idx]);
                    }
                }
                logActivity($pdo, $uid, 'create', 'projects', (string) $pid, 'Created project');
                $pdo->commit();
                $rowStmt = $pdo->prepare('SELECT * FROM projects WHERE id = :id LIMIT 1');
                $rowStmt->execute([':id' => $pid]);
                apiJson(mapProjectRow($pdo, $rowStmt->fetch()), 201);
            } catch (RuntimeException $e) {
                $pdo->rollBack();
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                $pdo->rollBack();
                error_log('Create project error: ' . $e->getMessage());
                apiError(500, 'Unable to save project.');
            }
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $b = readJsonBody();
            $pdo->beginTransaction();
            try {
                $sets = ['updated_by = :uby'];
                $params = [':uby' => $uid, ':id' => $id];
                if (isset($b['title']['en'])) { $sets[] = 'title_en = :ten'; $params[':ten'] = trim((string) $b['title']['en']); }
                if (isset($b['title']['am'])) { $sets[] = 'title_am = :tam'; $params[':tam'] = trim((string) $b['title']['am']); }
                if (isset($b['description']['en'])) { $sets[] = 'description_en = :den'; $params[':den'] = trim((string) $b['description']['en']); }
                if (isset($b['description']['am'])) { $sets[] = 'description_am = :dam'; $params[':dam'] = trim((string) $b['description']['am']); }
                if (isset($b['trade'])) { $sets[] = 'trade = :trade'; $params[':trade'] = $normalizeProjectTradeInput((string) $b['trade']); }
                if (isset($b['location'])) { $sets[] = 'location = :loc'; $params[':loc'] = trim((string) $b['location']); }
                if (isset($b['areaSqm'])) { $sets[] = 'area_sqm = :area'; $params[':area'] = (float) $b['areaSqm']; }
                if (isset($b['year']) && is_numeric($b['year'])) { $sets[] = 'year = :yr'; $params[':yr'] = (int) $b['year']; }
                if (isset($b['status'])) { $sets[] = 'status = :st'; $params[':st'] = $b['status'] === 'published' ? 'published' : 'draft'; }
                if (array_key_exists('featured', $b)) { $sets[] = 'is_featured = :feat'; $params[':feat'] = !empty($b['featured']) ? 1 : 0; }
                if (isset($b['galleryOrder'])) { $sets[] = 'sort_order = :ord'; $params[':ord'] = (int) $b['galleryOrder']; }

                if ($hasStageCols) {
                    if (array_key_exists('workStatus', $b)) {
                        $ws = ($b['workStatus'] === 'ongoing') ? 'ongoing' : 'completed';
                        $sets[] = 'work_status = :ws';
                        $params[':ws'] = $ws;
                        if ($ws === 'completed') {
                            $sets[] = 'progress_pct = :pct';
                            $params[':pct'] = null;
                            $sets[] = 'current_phase_en = :pen';
                            $params[':pen'] = null;
                            $sets[] = 'current_phase_am = :pam';
                            $params[':pam'] = null;
                        }
                    }
                    if (array_key_exists('progressPct', $b) && (!isset($b['workStatus']) || $b['workStatus'] === 'ongoing')) {
                        $sets[] = 'progress_pct = :pct';
                        $params[':pct'] = $normalizeProgressPct($b['progressPct']);
                    }
                    if (isset($b['currentPhase']) && is_array($b['currentPhase']) && (!isset($b['workStatus']) || $b['workStatus'] === 'ongoing')) {
                        if (array_key_exists('en', $b['currentPhase'])) {
                            $sets[] = 'current_phase_en = :pen';
                            $params[':pen'] = $normalizePhaseText($b['currentPhase']['en']);
                        }
                        if (array_key_exists('am', $b['currentPhase'])) {
                            $sets[] = 'current_phase_am = :pam';
                            $params[':pam'] = $normalizePhaseText($b['currentPhase']['am']);
                        }
                    }
                    if (array_key_exists('showOnBanner', $b)) {
                        $sets[] = 'show_on_banner = :sob';
                        $params[':sob'] = !empty($b['showOnBanner']) ? 1 : 0;
                    }
                }

                if (isset($b['images']) && is_array($b['images'])) {
                    $delImgs = $pdo->prepare('DELETE FROM project_images WHERE project_id = :pid');
                    $delImgs->execute([':pid' => $id]);
                    $piIns = $pdo->prepare('INSERT IGNORE INTO project_images (project_id, media_id, sort_order) VALUES (:pid, :mid, :ord)');
                    foreach (array_values($b['images']) as $idx => $imgUrl) {
                        $mid = resolveMediaId($pdo, (string) $imgUrl, $uid);
                        if ($mid !== null) {
                            $piIns->execute([':pid' => $id, ':mid' => $mid, ':ord' => $idx]);
                        }
                    }
                    $coverIdx = max(0, (int) ($b['coverIndex'] ?? 0));
                    $coverUrl = $b['images'][$coverIdx] ?? ($b['images'][0] ?? null);
                    $sets[] = 'cover_media_id = :cov';
                    $params[':cov'] = resolveMediaId($pdo, $coverUrl ? (string) $coverUrl : null, $uid);
                }

                $stmt = $pdo->prepare('UPDATE projects SET ' . implode(', ', $sets) . ' WHERE id = :id');
                $stmt->execute($params);
                logActivity($pdo, $uid, 'update', 'projects', (string) $id, 'Updated project');
                $pdo->commit();
                $row = $pdo->prepare('SELECT * FROM projects WHERE id = :id LIMIT 1');
                $row->execute([':id' => $id]);
                apiJson(mapProjectRow($pdo, $row->fetch()));
            } catch (RuntimeException $e) {
                $pdo->rollBack();
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                $pdo->rollBack();
                error_log('Update project error: ' . $e->getMessage());
                apiError(500, 'Unable to update project.');
            }
        }

        if ($method === 'DELETE' && $sub === null) {
            $pdo->prepare('UPDATE projects SET deleted_at = NOW(), updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'delete', 'projects', (string) $id, 'Archived project');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $sub === 'restore') {
            $pdo->prepare('UPDATE projects SET deleted_at = NULL, updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'restore', 'projects', (string) $id, 'Restored project');
            $row = $pdo->prepare('SELECT * FROM projects WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            apiJson(mapProjectRow($pdo, $row->fetch()));
        }
    }

    // -------------------------------------------------------------------------
    // Suppliers
    // -------------------------------------------------------------------------
    if ($root === 'suppliers') {
        $normalizeSinceYear = static function (mixed $raw): ?int {
            if ($raw === null || $raw === '') {
                return null;
            }
            $year = (int) $raw;
            return ($year >= 1901 && $year <= 2155) ? $year : null;
        };

        $validateWebsite = static function (mixed $raw): ?string {
            $web = trim((string) ($raw ?? ''));
            if ($web === '') {
                return null;
            }
            if (strlen($web) > 255 || !isSafeLinkUrl($web, true) || preg_match('#^https?://#i', $web) !== 1) {
                apiError(400, 'Website URL must start with http:// or https:// and be 255 characters or fewer.');
            }
            return $web;
        };

        $mapSupplier = fn (array $r): array => [
            'id'          => (string) $r['id'],
            'name'        => ['en' => (string) $r['name_en'], 'am' => (string) ($r['name_am'] ?? $r['name_en'])],
            'description' => ['en' => (string) ($r['description_en'] ?? ''), 'am' => (string) ($r['description_am'] ?? '')],
            'category'    => (string) $r['category'],
            'linkType'    => (string) $r['link_type'],
            'phone'       => trim((string) ($r['phone'] ?? '')),
            'email'       => trim((string) ($r['email'] ?? '')),
            'website'     => $r['website'] !== null ? (string) $r['website'] : null,
            'address'     => ['en' => (string) ($r['address_en'] ?? ''), 'am' => (string) ($r['address_am'] ?? '')],
            'since'       => ($r['linked_since'] !== null && (int) $r['linked_since'] >= 1901) ? (int) $r['linked_since'] : 0,
            'featured'    => ((int) $r['is_featured']) === 1,
            'logo'        => getMediaPathById($pdo, $r['logo_media_id'] !== null ? (int) $r['logo_media_id'] : null),
            'status'      => (string) $r['status'],
            'createdAt'   => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
            'updatedAt'   => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
            'deletedAt'   => toIsoDate($r['deleted_at'] ?? null),
        ];

        if ($method === 'GET' && $idStr === null) {
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM suppliers {$where} ORDER BY is_featured DESC, name_en ASC")->fetchAll();
            apiJson(array_map($mapSupplier, $rows));
        }

        if ($method === 'GET' && $idStr !== null && $sub === 'price-count') {
            $id = parseNumericId($idStr);
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM material_prices WHERE supplier_id = :sid AND deleted_at IS NULL');
            $stmt->execute([':sid' => $id]);
            apiJson(['count' => (int) $stmt->fetchColumn()]);
        }

        if ($method === 'GET' && $idStr !== null && $sub === null) {
            $id = parseNumericId($idStr);
            $stmt = $pdo->prepare('SELECT * FROM suppliers WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $r = $stmt->fetch();
            apiJson($r ? $mapSupplier($r) : null);
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $nameEn = trim((string) ($b['name']['en'] ?? ''));
            if ($nameEn === '') {
                apiError(400, 'English supplier name is required.');
            }
            $website = $validateWebsite($b['website'] ?? null);
            $since = $normalizeSinceYear($b['since'] ?? null);
            try {
                $logoId = resolveMediaId($pdo, $b['logo'] ?? null, $uid);
            } catch (RuntimeException $e) {
                apiError(400, $e->getMessage());
            }
            $linkType = in_array($b['linkType'] ?? '', ['supplier', 'subcontractor', 'partner'], true) ? $b['linkType'] : 'supplier';
            try {
                $ins = $pdo->prepare(
                    'INSERT INTO suppliers (name_en, name_am, description_en, description_am, category, link_type, '
                    . 'phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_by, updated_by) '
                    . 'VALUES (:nen, :nam, :den, :dam, :cat, :lt, :ph, :em, :web, :aen, :aam, :since, :feat, :logo, :st, :cby, :uby)'
                );
                $ins->execute([
                    ':nen'   => $nameEn,
                    ':nam'   => trim((string) ($b['name']['am'] ?? '')),
                    ':den'   => trim((string) ($b['description']['en'] ?? '')),
                    ':dam'   => trim((string) ($b['description']['am'] ?? '')),
                    ':cat'   => trim((string) ($b['category'] ?? 'cement')) ?: 'cement',
                    ':lt'    => $linkType,
                    ':ph'    => trim((string) ($b['phone'] ?? '')),
                    ':em'    => trim((string) ($b['email'] ?? '')),
                    ':web'   => $website,
                    ':aen'   => trim((string) ($b['address']['en'] ?? '')),
                    ':aam'   => trim((string) ($b['address']['am'] ?? '')),
                    ':since' => $since,
                    ':feat'  => !empty($b['featured']) ? 1 : 0,
                    ':logo'  => $logoId,
                    ':st'    => ($b['status'] ?? 'published') === 'draft' ? 'draft' : 'published',
                    ':cby'   => $uid,
                    ':uby'   => $uid,
                ]);
                $newId = (int) $pdo->lastInsertId();
                logActivity($pdo, $uid, 'create', 'suppliers', (string) $newId, 'Created supplier');
                $rowStmt = $pdo->prepare('SELECT * FROM suppliers WHERE id = :id LIMIT 1');
                $rowStmt->execute([':id' => $newId]);
                apiJson($mapSupplier($rowStmt->fetch()), 201);
            } catch (Throwable $e) {
                error_log('MHF API create supplier error: ' . $e->getMessage());
                apiError(500, 'Unable to save supplier. Verify all fields and try again.');
            }
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $existsStmt = $pdo->prepare('SELECT id FROM suppliers WHERE id = :id LIMIT 1');
            $existsStmt->execute([':id' => $id]);
            if (!$existsStmt->fetch()) {
                apiError(404, 'Supplier not found.');
            }
            $b = readJsonBody();
            $sets = ['updated_by = :uby'];
            $params = [':uby' => $uid, ':id' => $id];
            if (isset($b['name']) && is_array($b['name'])) {
                if (array_key_exists('en', $b['name'])) {
                    $nen = trim((string) $b['name']['en']);
                    if ($nen === '') {
                        apiError(400, 'English supplier name cannot be empty.');
                    }
                    $sets[] = 'name_en = :nen';
                    $params[':nen'] = $nen;
                }
                if (array_key_exists('am', $b['name'])) {
                    $sets[] = 'name_am = :nam';
                    $params[':nam'] = trim((string) ($b['name']['am'] ?? ''));
                }
            }
            if (isset($b['description']) && is_array($b['description'])) {
                if (array_key_exists('en', $b['description'])) {
                    $sets[] = 'description_en = :den';
                    $params[':den'] = trim((string) ($b['description']['en'] ?? ''));
                }
                if (array_key_exists('am', $b['description'])) {
                    $sets[] = 'description_am = :dam';
                    $params[':dam'] = trim((string) ($b['description']['am'] ?? ''));
                }
            }
            if (isset($b['category'])) {
                $cat = trim((string) $b['category']);
                if ($cat !== '') {
                    $sets[] = 'category = :cat';
                    $params[':cat'] = $cat;
                }
            }
            if (isset($b['linkType']) && in_array($b['linkType'], ['supplier', 'subcontractor', 'partner'], true)) {
                $sets[] = 'link_type = :lt';
                $params[':lt'] = $b['linkType'];
            }
            if (array_key_exists('phone', $b)) {
                $sets[] = 'phone = :ph';
                $params[':ph'] = trim((string) ($b['phone'] ?? ''));
            }
            if (array_key_exists('email', $b)) {
                $sets[] = 'email = :em';
                $params[':em'] = trim((string) ($b['email'] ?? ''));
            }
            if (array_key_exists('website', $b)) {
                $sets[] = 'website = :web';
                $params[':web'] = $validateWebsite($b['website']);
            }
            if (isset($b['address']) && is_array($b['address'])) {
                if (array_key_exists('en', $b['address'])) {
                    $sets[] = 'address_en = :aen';
                    $params[':aen'] = trim((string) ($b['address']['en'] ?? ''));
                }
                if (array_key_exists('am', $b['address'])) {
                    $sets[] = 'address_am = :aam';
                    $params[':aam'] = trim((string) ($b['address']['am'] ?? ''));
                }
            }
            if (array_key_exists('since', $b)) {
                $sets[] = 'linked_since = :since';
                $params[':since'] = $normalizeSinceYear($b['since']);
            }
            if (array_key_exists('featured', $b)) {
                $sets[] = 'is_featured = :feat';
                $params[':feat'] = !empty($b['featured']) ? 1 : 0;
            }
            if (array_key_exists('logo', $b)) {
                try {
                    $sets[] = 'logo_media_id = :logo';
                    $params[':logo'] = resolveMediaId($pdo, is_string($b['logo']) ? $b['logo'] : null, $uid);
                } catch (RuntimeException $e) {
                    apiError(400, $e->getMessage());
                }
            }
            if (isset($b['status'])) {
                $sets[] = 'status = :st';
                $params[':st'] = $b['status'] === 'draft' ? 'draft' : 'published';
            }

            try {
                $pdo->prepare('UPDATE suppliers SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
                logActivity($pdo, $uid, 'update', 'suppliers', (string) $id, 'Updated supplier');
                $row = $pdo->prepare('SELECT * FROM suppliers WHERE id = :id LIMIT 1');
                $row->execute([':id' => $id]);
                apiJson($mapSupplier($row->fetch()));
            } catch (Throwable $e) {
                error_log('MHF API update supplier error: ' . $e->getMessage());
                apiError(500, 'Unable to update supplier.');
            }
        }

        if ($method === 'DELETE' && $sub === null) {
            requireRole($actor, 'owner');
            $stmt = $pdo->prepare('UPDATE suppliers SET deleted_at = NOW(), updated_by = :uby WHERE id = :id');
            $stmt->execute([':uby' => $uid, ':id' => $id]);
            if ($stmt->rowCount() === 0) {
                apiError(404, 'Supplier not found.');
            }
            logActivity($pdo, $uid, 'delete', 'suppliers', (string) $id, 'Archived supplier');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $sub === 'restore') {
            $stmt = $pdo->prepare('UPDATE suppliers SET deleted_at = NULL, updated_by = :uby WHERE id = :id');
            $stmt->execute([':uby' => $uid, ':id' => $id]);
            $row = $pdo->prepare('SELECT * FROM suppliers WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            $found = $row->fetch();
            if (!$found) {
                apiError(404, 'Supplier not found.');
            }
            logActivity($pdo, $uid, 'restore', 'suppliers', (string) $id, 'Restored supplier');
            apiJson($mapSupplier($found));
        }
    }

    // -------------------------------------------------------------------------
    // Partners
    // -------------------------------------------------------------------------
    if ($root === 'partners') {
        $normalizeSinceYear = static function (mixed $raw): ?int {
            if ($raw === null || $raw === '') {
                return null;
            }
            $year = (int) $raw;
            return ($year >= 1901 && $year <= 2155) ? $year : null;
        };

        $validateWebsite = static function (mixed $raw): ?string {
            $web = trim((string) ($raw ?? ''));
            if ($web === '') {
                return null;
            }
            if (strlen($web) > 255 || !isSafeLinkUrl($web, true) || preg_match('#^https?://#i', $web) !== 1) {
                apiError(400, 'Website URL must start with http:// or https:// and be 255 characters or fewer.');
            }
            return $web;
        };

        $mapPartner = fn (array $r): array => [
            'id'          => (string) $r['id'],
            'name'        => ['en' => (string) $r['name_en'], 'am' => (string) ($r['name_am'] ?? $r['name_en'])],
            'description' => ['en' => (string) ($r['description_en'] ?? ''), 'am' => (string) ($r['description_am'] ?? '')],
            'specialty'   => (string) $r['category'],
            'linkType'    => (string) $r['link_type'],
            'phone'       => trim((string) ($r['phone'] ?? '')),
            'email'       => trim((string) ($r['email'] ?? '')),
            'website'     => $r['website'] !== null ? (string) $r['website'] : null,
            'address'     => ['en' => (string) ($r['address_en'] ?? ''), 'am' => (string) ($r['address_am'] ?? '')],
            'since'       => ($r['linked_since'] !== null && (int) $r['linked_since'] >= 1901) ? (int) $r['linked_since'] : 0,
            'featured'    => ((int) $r['is_featured']) === 1,
            'logo'        => getMediaPathById($pdo, $r['logo_media_id'] !== null ? (int) $r['logo_media_id'] : null),
            'status'      => (string) $r['status'],
            'createdAt'   => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
            'updatedAt'   => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
            'deletedAt'   => toIsoDate($r['deleted_at'] ?? null),
        ];

        if ($method === 'GET' && $idStr === null) {
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM partners {$where} ORDER BY is_featured DESC, name_en ASC")->fetchAll();
            apiJson(array_map($mapPartner, $rows));
        }

        if ($method === 'GET' && $idStr !== null && $sub === null) {
            $id = parseNumericId($idStr);
            $stmt = $pdo->prepare('SELECT * FROM partners WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $r = $stmt->fetch();
            apiJson($r ? $mapPartner($r) : null);
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $nameEn = trim((string) ($b['name']['en'] ?? ''));
            $specialty = trim((string) ($b['specialty'] ?? ''));
            if ($nameEn === '' || $specialty === '') {
                apiError(400, 'Partner English name and specialty are required.');
            }
            $website = $validateWebsite($b['website'] ?? null);
            $since = $normalizeSinceYear($b['since'] ?? null);
            try {
                $logoId = resolveMediaId($pdo, $b['logo'] ?? null, $uid);
            } catch (RuntimeException $e) {
                apiError(400, $e->getMessage());
            }
            $linkType = in_array($b['linkType'] ?? '', ['partner', 'subcontractor', 'consultant'], true) ? $b['linkType'] : 'partner';
            try {
                $ins = $pdo->prepare(
                    'INSERT INTO partners (name_en, name_am, description_en, description_am, category, link_type, '
                    . 'phone, email, website, address_en, address_am, linked_since, is_featured, logo_media_id, status, created_by, updated_by) '
                    . 'VALUES (:nen, :nam, :den, :dam, :cat, :lt, :ph, :em, :web, :aen, :aam, :since, :feat, :logo, :st, :cby, :uby)'
                );
                $ins->execute([
                    ':nen'   => $nameEn,
                    ':nam'   => trim((string) ($b['name']['am'] ?? '')),
                    ':den'   => trim((string) ($b['description']['en'] ?? '')),
                    ':dam'   => trim((string) ($b['description']['am'] ?? '')),
                    ':cat'   => $specialty,
                    ':lt'    => $linkType,
                    ':ph'    => trim((string) ($b['phone'] ?? '')),
                    ':em'    => trim((string) ($b['email'] ?? '')),
                    ':web'   => $website,
                    ':aen'   => trim((string) ($b['address']['en'] ?? '')),
                    ':aam'   => trim((string) ($b['address']['am'] ?? '')),
                    ':since' => $since,
                    ':feat'  => !empty($b['featured']) ? 1 : 0,
                    ':logo'  => $logoId,
                    ':st'    => ($b['status'] ?? 'published') === 'draft' ? 'draft' : 'published',
                    ':cby'   => $uid,
                    ':uby'   => $uid,
                ]);
                $newId = (int) $pdo->lastInsertId();
                logActivity($pdo, $uid, 'create', 'partners', (string) $newId, 'Created partner');
                $rowStmt = $pdo->prepare('SELECT * FROM partners WHERE id = :id LIMIT 1');
                $rowStmt->execute([':id' => $newId]);
                apiJson($mapPartner($rowStmt->fetch()), 201);
            } catch (Throwable $e) {
                error_log('MHF API create partner error: ' . $e->getMessage());
                apiError(500, 'Unable to save partner company. Verify all fields and try again.');
            }
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $existsStmt = $pdo->prepare('SELECT id FROM partners WHERE id = :id LIMIT 1');
            $existsStmt->execute([':id' => $id]);
            if (!$existsStmt->fetch()) {
                apiError(404, 'Partner company not found.');
            }
            $b = readJsonBody();
            $sets = ['updated_by = :uby'];
            $params = [':uby' => $uid, ':id' => $id];
            if (isset($b['name']) && is_array($b['name'])) {
                if (array_key_exists('en', $b['name'])) {
                    $nen = trim((string) $b['name']['en']);
                    if ($nen === '') {
                        apiError(400, 'Partner English name cannot be empty.');
                    }
                    $sets[] = 'name_en = :nen';
                    $params[':nen'] = $nen;
                }
                if (array_key_exists('am', $b['name'])) {
                    $sets[] = 'name_am = :nam';
                    $params[':nam'] = trim((string) ($b['name']['am'] ?? ''));
                }
            }
            if (isset($b['description']) && is_array($b['description'])) {
                if (array_key_exists('en', $b['description'])) {
                    $sets[] = 'description_en = :den';
                    $params[':den'] = trim((string) ($b['description']['en'] ?? ''));
                }
                if (array_key_exists('am', $b['description'])) {
                    $sets[] = 'description_am = :dam';
                    $params[':dam'] = trim((string) ($b['description']['am'] ?? ''));
                }
            }
            if (array_key_exists('specialty', $b)) {
                $cat = trim((string) ($b['specialty'] ?? ''));
                if ($cat === '') {
                    apiError(400, 'Partner specialty cannot be empty.');
                }
                $sets[] = 'category = :cat';
                $params[':cat'] = $cat;
            }
            if (isset($b['linkType']) && in_array($b['linkType'], ['partner', 'subcontractor', 'consultant'], true)) {
                $sets[] = 'link_type = :lt';
                $params[':lt'] = $b['linkType'];
            }
            if (array_key_exists('phone', $b)) {
                $sets[] = 'phone = :ph';
                $params[':ph'] = trim((string) ($b['phone'] ?? ''));
            }
            if (array_key_exists('email', $b)) {
                $sets[] = 'email = :em';
                $params[':em'] = trim((string) ($b['email'] ?? ''));
            }
            if (array_key_exists('website', $b)) {
                $sets[] = 'website = :web';
                $params[':web'] = $validateWebsite($b['website']);
            }
            if (isset($b['address']) && is_array($b['address'])) {
                if (array_key_exists('en', $b['address'])) {
                    $sets[] = 'address_en = :aen';
                    $params[':aen'] = trim((string) ($b['address']['en'] ?? ''));
                }
                if (array_key_exists('am', $b['address'])) {
                    $sets[] = 'address_am = :aam';
                    $params[':aam'] = trim((string) ($b['address']['am'] ?? ''));
                }
            }
            if (array_key_exists('since', $b)) {
                $sets[] = 'linked_since = :since';
                $params[':since'] = $normalizeSinceYear($b['since']);
            }
            if (array_key_exists('featured', $b)) {
                $sets[] = 'is_featured = :feat';
                $params[':feat'] = !empty($b['featured']) ? 1 : 0;
            }
            if (array_key_exists('logo', $b)) {
                try {
                    $sets[] = 'logo_media_id = :logo';
                    $params[':logo'] = resolveMediaId($pdo, is_string($b['logo']) ? $b['logo'] : null, $uid);
                } catch (RuntimeException $e) {
                    apiError(400, $e->getMessage());
                }
            }
            if (isset($b['status'])) {
                $sets[] = 'status = :st';
                $params[':st'] = $b['status'] === 'draft' ? 'draft' : 'published';
            }

            try {
                $pdo->prepare('UPDATE partners SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
                logActivity($pdo, $uid, 'update', 'partners', (string) $id, 'Updated partner');
                $row = $pdo->prepare('SELECT * FROM partners WHERE id = :id LIMIT 1');
                $row->execute([':id' => $id]);
                apiJson($mapPartner($row->fetch()));
            } catch (Throwable $e) {
                error_log('MHF API update partner error: ' . $e->getMessage());
                apiError(500, 'Unable to update partner company.');
            }
        }

        if ($method === 'DELETE' && $sub === null) {
            $stmt = $pdo->prepare('UPDATE partners SET deleted_at = NOW(), updated_by = :uby WHERE id = :id');
            $stmt->execute([':uby' => $uid, ':id' => $id]);
            if ($stmt->rowCount() === 0) {
                apiError(404, 'Partner company not found.');
            }
            logActivity($pdo, $uid, 'delete', 'partners', (string) $id, 'Archived partner');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $sub === 'restore') {
            $stmt = $pdo->prepare('UPDATE partners SET deleted_at = NULL, updated_by = :uby WHERE id = :id');
            $stmt->execute([':uby' => $uid, ':id' => $id]);
            $row = $pdo->prepare('SELECT * FROM partners WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            $found = $row->fetch();
            if (!$found) {
                apiError(404, 'Partner company not found.');
            }
            logActivity($pdo, $uid, 'restore', 'partners', (string) $id, 'Restored partner');
            apiJson($mapPartner($found));
        }
    }

    // -------------------------------------------------------------------------
    // Material Categories
    // -------------------------------------------------------------------------
    if ($root === 'material-categories') {
        $mapCat = static fn (array $r): array => [
            'id'        => (string) $r['id'],
            'slug'      => (string) $r['slug'],
            'name'      => ['en' => (string) $r['name_en'], 'am' => (string) ($r['name_am'] ?? $r['name_en'])],
            'icon'      => (string) $r['icon'],
            'sortOrder' => (int) $r['sort_order'],
            'createdAt' => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
            'updatedAt' => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
            'deletedAt' => toIsoDate($r['deleted_at'] ?? null),
        ];

        if ($method === 'GET') {
            $rows = $pdo->query('SELECT * FROM material_categories WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC')->fetchAll();
            apiJson(array_map($mapCat, $rows));
        }

        if ($method === 'POST' && $idStr === 'reorder') {
            $b = readJsonBody();
            $orderedIds = is_array($b['orderedIds'] ?? null) ? $b['orderedIds'] : [];
            $stmt = $pdo->prepare('UPDATE material_categories SET sort_order = :ord, updated_by = :uby WHERE id = :id');
            foreach (array_values($orderedIds) as $idx => $cid) {
                if (ctype_digit((string) $cid)) {
                    $stmt->execute([':ord' => $idx + 1, ':uby' => $uid, ':id' => (int) $cid]);
                }
            }
            $rows = $pdo->query('SELECT * FROM material_categories WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC')->fetchAll();
            apiJson(array_map($mapCat, $rows));
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $ins = $pdo->prepare(
                'INSERT INTO material_categories (slug, name_en, name_am, icon, sort_order, created_by, updated_by) '
                . 'VALUES (:slug, :nen, :nam, :icon, :ord, :cby, :uby)'
            );
            $ins->execute([
                ':slug' => trim((string) ($b['slug'] ?? '')),
                ':nen'  => trim((string) ($b['name']['en'] ?? '')),
                ':nam'  => trim((string) ($b['name']['am'] ?? '')),
                ':icon' => trim((string) ($b['icon'] ?? 'Boxes')),
                ':ord'  => (int) ($b['sortOrder'] ?? 0),
                ':cby'  => $uid,
                ':uby'  => $uid,
            ]);
            $newId = (int) $pdo->lastInsertId();
            $rowStmt = $pdo->prepare('SELECT * FROM material_categories WHERE id = :id LIMIT 1');
            $rowStmt->execute([':id' => $newId]);
            apiJson($mapCat($rowStmt->fetch()), 201);
        }

        if ($method === 'PATCH' && $idStr !== null) {
            $id = parseNumericId($idStr);
            $b = readJsonBody();
            $sets = ['updated_by = :uby'];
            $params = [':uby' => $uid, ':id' => $id];
            if (isset($b['slug'])) { $sets[] = 'slug = :slug'; $params[':slug'] = trim((string) $b['slug']); }
            if (isset($b['name']['en'])) { $sets[] = 'name_en = :nen'; $params[':nen'] = trim((string) $b['name']['en']); }
            if (isset($b['name']['am'])) { $sets[] = 'name_am = :nam'; $params[':nam'] = trim((string) $b['name']['am']); }
            if (isset($b['icon'])) { $sets[] = 'icon = :icon'; $params[':icon'] = trim((string) $b['icon']); }
            if (isset($b['sortOrder'])) { $sets[] = 'sort_order = :ord'; $params[':ord'] = (int) $b['sortOrder']; }
            $pdo->prepare('UPDATE material_categories SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
            $row = $pdo->prepare('SELECT * FROM material_categories WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            apiJson($mapCat($row->fetch()));
        }
    }

    // -------------------------------------------------------------------------
    // Materials
    // -------------------------------------------------------------------------
    if ($root === 'materials') {
        $mapMat = fn (array $r): array => [
            'id'            => (string) $r['id'],
            'categoryId'    => (string) $r['category_id'],
            'name'          => ['en' => (string) $r['name_en'], 'am' => (string) ($r['name_am'] ?? $r['name_en'])],
            'brand'         => (string) $r['brand'],
            'spec'          => ['en' => (string) $r['spec_en'], 'am' => (string) ($r['spec_am'] ?? $r['spec_en'])],
            'unit'          => ['en' => (string) $r['unit_en'], 'am' => (string) ($r['unit_am'] ?? $r['unit_en'])],
            'description'   => ['en' => (string) ($r['description_en'] ?? ''), 'am' => (string) ($r['description_am'] ?? '')],
            'image'         => getMediaPathById($pdo, $r['image_media_id'] !== null ? (int) $r['image_media_id'] : null),
            'imageInitials' => (string) $r['image_initials'],
            'status'        => (string) $r['status'],
            'createdAt'     => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
            'updatedAt'     => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
            'deletedAt'     => toIsoDate($r['deleted_at'] ?? null),
        ];

        if ($method === 'GET' && $idStr === null) {
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM materials {$where} ORDER BY id ASC")->fetchAll();
            apiJson(array_map($mapMat, $rows));
        }

        if ($method === 'GET' && $idStr !== null && $sub === null) {
            $id = parseNumericId($idStr);
            $stmt = $pdo->prepare('SELECT * FROM materials WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $r = $stmt->fetch();
            apiJson($r ? $mapMat($r) : null);
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $catId = parseNumericId((string) ($b['categoryId'] ?? '1'));
            $imgId = resolveMediaId($pdo, $b['image'] ?? null, $uid);
            $ins = $pdo->prepare(
                'INSERT INTO materials (category_id, name_en, name_am, brand, spec_en, spec_am, unit_en, unit_am, '
                . 'description_en, description_am, image_initials, image_media_id, status, created_by, updated_by) '
                . 'VALUES (:cid, :nen, :nam, :brand, :sen, :sam, :uen, :uam, :den, :dam, :init, :img, :st, :cby, :uby)'
            );
            $ins->execute([
                ':cid'   => $catId,
                ':nen'   => trim((string) ($b['name']['en'] ?? '')),
                ':nam'   => trim((string) ($b['name']['am'] ?? '')),
                ':brand' => trim((string) ($b['brand'] ?? '')),
                ':sen'   => trim((string) ($b['spec']['en'] ?? '')),
                ':sam'   => trim((string) ($b['spec']['am'] ?? '')),
                ':uen'   => trim((string) ($b['unit']['en'] ?? '')),
                ':uam'   => trim((string) ($b['unit']['am'] ?? '')),
                ':den'   => trim((string) ($b['description']['en'] ?? '')),
                ':dam'   => trim((string) ($b['description']['am'] ?? '')),
                ':init'  => strtoupper(substr(trim((string) ($b['imageInitials'] ?? 'MT')), 0, 4)),
                ':img'   => $imgId,
                ':st'    => ($b['status'] ?? 'published') === 'draft' ? 'draft' : 'published',
                ':cby'   => $uid,
                ':uby'   => $uid,
            ]);
            $newId = (int) $pdo->lastInsertId();
            logActivity($pdo, $uid, 'create', 'materials', (string) $newId, 'Created material');
            $rowStmt = $pdo->prepare('SELECT * FROM materials WHERE id = :id LIMIT 1');
            $rowStmt->execute([':id' => $newId]);
            apiJson($mapMat($rowStmt->fetch()), 201);
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $b = readJsonBody();
            $sets = ['updated_by = :uby'];
            $params = [':uby' => $uid, ':id' => $id];
            if (isset($b['categoryId'])) { $sets[] = 'category_id = :cid'; $params[':cid'] = parseNumericId((string) $b['categoryId']); }
            if (isset($b['name']['en'])) { $sets[] = 'name_en = :nen'; $params[':nen'] = trim((string) $b['name']['en']); }
            if (isset($b['name']['am'])) { $sets[] = 'name_am = :nam'; $params[':nam'] = trim((string) $b['name']['am']); }
            if (isset($b['brand'])) { $sets[] = 'brand = :brand'; $params[':brand'] = trim((string) $b['brand']); }
            if (isset($b['spec']['en'])) { $sets[] = 'spec_en = :sen'; $params[':sen'] = trim((string) $b['spec']['en']); }
            if (isset($b['spec']['am'])) { $sets[] = 'spec_am = :sam'; $params[':sam'] = trim((string) $b['spec']['am']); }
            if (isset($b['unit']['en'])) { $sets[] = 'unit_en = :uen'; $params[':uen'] = trim((string) $b['unit']['en']); }
            if (isset($b['unit']['am'])) { $sets[] = 'unit_am = :uam'; $params[':uam'] = trim((string) $b['unit']['am']); }
            if (isset($b['description']['en'])) { $sets[] = 'description_en = :den'; $params[':den'] = trim((string) $b['description']['en']); }
            if (isset($b['description']['am'])) { $sets[] = 'description_am = :dam'; $params[':dam'] = trim((string) $b['description']['am']); }
            if (isset($b['imageInitials'])) { $sets[] = 'image_initials = :init'; $params[':init'] = strtoupper(substr(trim((string) $b['imageInitials']), 0, 4)); }
            if (array_key_exists('image', $b)) { $sets[] = 'image_media_id = :img'; $params[':img'] = resolveMediaId($pdo, $b['image'], $uid); }
            if (isset($b['status'])) { $sets[] = 'status = :st'; $params[':st'] = $b['status'] === 'draft' ? 'draft' : 'published'; }

            $pdo->prepare('UPDATE materials SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
            logActivity($pdo, $uid, 'update', 'materials', (string) $id, 'Updated material');
            $row = $pdo->prepare('SELECT * FROM materials WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            apiJson($mapMat($row->fetch()));
        }

        if ($method === 'DELETE' && $sub === null) {
            $pdo->prepare('UPDATE materials SET deleted_at = NOW(), updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'delete', 'materials', (string) $id, 'Archived material');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $sub === 'restore') {
            $pdo->prepare('UPDATE materials SET deleted_at = NULL, updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'restore', 'materials', (string) $id, 'Restored material');
            $row = $pdo->prepare('SELECT * FROM materials WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            apiJson($mapMat($row->fetch()));
        }
    }

    // -------------------------------------------------------------------------
    // Prices & Price History (Transactional price_history recording)
    // -------------------------------------------------------------------------
    if ($root === 'prices') {
        $mapPrice = static fn (array $r): array => [
            'id'         => (string) $r['id'],
            'materialId' => (string) $r['material_id'],
            'supplierId' => (string) $r['supplier_id'],
            'priceETB'   => (float) $r['price_etb'],
            'inStock'    => ((int) $r['in_stock']) === 1,
            'minOrder'   => (int) $r['min_order'],
            'createdAt'  => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
            'updatedAt'  => toIsoDate((string) $r['price_updated_at']) ?? gmdate('c'),
            'deletedAt'  => toIsoDate($r['deleted_at'] ?? null),
        ];

        if ($method === 'GET' && $idStr === null) {
            $supplierFilter = isset($_GET['supplierId']) && ctype_digit((string) $_GET['supplierId'])
                ? (int) $_GET['supplierId']
                : null;
            if ($supplierFilter !== null) {
                $stmt = $pdo->prepare('SELECT * FROM material_prices WHERE deleted_at IS NULL AND supplier_id = :sid ORDER BY id ASC');
                $stmt->execute([':sid' => $supplierFilter]);
                apiJson(array_map($mapPrice, $stmt->fetchAll()));
            }
            $rows = $pdo->query('SELECT * FROM material_prices WHERE deleted_at IS NULL ORDER BY id ASC')->fetchAll();
            apiJson(array_map($mapPrice, $rows));
        }

        if ($method === 'GET' && $idStr === 'history') {
            $where = ['1=1'];
            $params = [];
            if (isset($_GET['materialId']) && ctype_digit((string) $_GET['materialId'])) {
                $where[] = 'ph.material_id = :mid';
                $params[':mid'] = (int) $_GET['materialId'];
            }
            if (isset($_GET['supplierId']) && ctype_digit((string) $_GET['supplierId'])) {
                $where[] = 'ph.supplier_id = :sid';
                $params[':sid'] = (int) $_GET['supplierId'];
            }
            $stmt = $pdo->prepare(
                'SELECT ph.*, COALESCE(u.name, "Admin") AS changed_by_name '
                . 'FROM price_history ph LEFT JOIN users u ON u.id = ph.changed_by '
                . 'WHERE ' . implode(' AND ', $where) . ' ORDER BY ph.changed_at DESC LIMIT 300'
            );
            $stmt->execute($params);
            apiJson(array_map(static fn (array $h): array => [
                'id'            => (string) $h['id'],
                'materialId'    => (string) $h['material_id'],
                'supplierId'    => (string) $h['supplier_id'],
                'oldPriceETB'   => $h['old_price'] !== null ? (float) $h['old_price'] : null,
                'newPriceETB'   => (float) $h['new_price'],
                'changedById'   => $h['changed_by'] !== null ? (string) $h['changed_by'] : '0',
                'changedByName' => (string) $h['changed_by_name'],
                'changedAt'     => toIsoDate((string) $h['changed_at']) ?? gmdate('c'),
                'source'        => $h['source'] === 'import' ? 'csv_import' : 'manual',
            ], $stmt->fetchAll()));
        }

        if ($method === 'GET' && $idStr === 'stale') {
            $days = isset($_GET['days']) && ctype_digit((string) $_GET['days']) ? max(1, (int) $_GET['days']) : 14;
            $stmt = $pdo->prepare(
                'SELECT mp.*, TIMESTAMPDIFF(DAY, mp.price_updated_at, NOW()) AS age_days, '
                . 'm.id AS m_id, m.category_id AS m_cat, m.name_en AS m_nen, m.name_am AS m_nam, m.brand AS m_brand, '
                . 'm.spec_en AS m_sen, m.spec_am AS m_sam, m.unit_en AS m_uen, m.unit_am AS m_uam, m.image_initials AS m_init, m.status AS m_st, '
                . 's.id AS s_id, s.name_en AS s_nen, s.name_am AS s_nam, s.category AS s_cat, s.link_type AS s_lt, s.phone AS s_ph, s.status AS s_st '
                . 'FROM material_prices mp '
                . 'INNER JOIN materials m ON m.id = mp.material_id '
                . 'INNER JOIN suppliers s ON s.id = mp.supplier_id '
                . 'WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND s.deleted_at IS NULL '
                . 'AND mp.price_updated_at < (NOW() - INTERVAL :days DAY) '
                . 'ORDER BY mp.price_updated_at ASC'
            );
            $stmt->bindValue(':days', $days, PDO::PARAM_INT);
            $stmt->execute();
            $out = [];
            foreach ($stmt->fetchAll() as $r) {
                $out[] = [
                    'price' => $mapPrice($r),
                    'material' => [
                        'id'            => (string) $r['m_id'],
                        'categoryId'    => (string) $r['m_cat'],
                        'name'          => ['en' => (string) $r['m_nen'], 'am' => (string) ($r['m_nam'] ?? $r['m_nen'])],
                        'brand'         => (string) $r['m_brand'],
                        'spec'          => ['en' => (string) $r['m_sen'], 'am' => (string) ($r['m_sam'] ?? $r['m_sen'])],
                        'unit'          => ['en' => (string) $r['m_uen'], 'am' => (string) ($r['m_uam'] ?? $r['m_uen'])],
                        'description'   => ['en' => '', 'am' => ''],
                        'imageInitials' => (string) $r['m_init'],
                        'status'        => (string) $r['m_st'],
                        'createdAt'     => gmdate('c'),
                        'updatedAt'     => gmdate('c'),
                        'deletedAt'     => null,
                    ],
                    'supplier' => [
                        'id'          => (string) $r['s_id'],
                        'name'        => ['en' => (string) $r['s_nen'], 'am' => (string) ($r['s_nam'] ?? $r['s_nen'])],
                        'description' => ['en' => '', 'am' => ''],
                        'category'    => (string) $r['s_cat'],
                        'linkType'    => (string) $r['s_lt'],
                        'phone'       => (string) $r['s_ph'],
                        'email'       => '',
                        'address'     => ['en' => '', 'am' => ''],
                        'since'       => 2024,
                        'featured'    => false,
                        'status'      => (string) $r['s_st'],
                        'createdAt'   => gmdate('c'),
                        'updatedAt'   => gmdate('c'),
                        'deletedAt'   => null,
                    ],
                    'ageDays' => (int) $r['age_days'],
                ];
            }
            apiJson($out);
        }

        if ($method === 'PUT' && $idStr === null) {
            $b = readJsonBody();
            $matId = parseNumericId((string) ($b['materialId'] ?? ''));
            $supId = parseNumericId((string) ($b['supplierId'] ?? ''));
            $price = isset($b['priceETB']) && is_numeric($b['priceETB']) ? (float) $b['priceETB'] : -1;
            $inStock = !empty($b['inStock']) ? 1 : 0;
            $minOrder = max(1, (int) ($b['minOrder'] ?? 1));
            if ($price < 0) {
                apiError(400, 'Price must be zero or positive.');
            }

            $pdo->beginTransaction();
            try {
                $cur = $pdo->prepare(
                    'SELECT id, price_etb FROM material_prices WHERE material_id = :mid AND supplier_id = :sid LIMIT 1 FOR UPDATE'
                );
                $cur->execute([':mid' => $matId, ':sid' => $supId]);
                $existing = $cur->fetch();
                $oldPrice = $existing ? (float) $existing['price_etb'] : null;

                if ($existing) {
                    $upd = $pdo->prepare(
                        'UPDATE material_prices SET price_etb = :p, in_stock = :stk, min_order = :mo, '
                        . 'price_updated_at = NOW(), deleted_at = NULL, updated_by = :uby WHERE id = :id'
                    );
                    $upd->execute([':p' => $price, ':stk' => $inStock, ':mo' => $minOrder, ':uby' => $uid, ':id' => (int) $existing['id']]);
                    $priceRowId = (int) $existing['id'];
                } else {
                    $ins = $pdo->prepare(
                        'INSERT INTO material_prices (material_id, supplier_id, price_etb, in_stock, min_order, price_updated_at, created_by, updated_by) '
                        . 'VALUES (:mid, :sid, :p, :stk, :mo, NOW(), :cby, :uby)'
                    );
                    $ins->execute([':mid' => $matId, ':sid' => $supId, ':p' => $price, ':stk' => $inStock, ':mo' => $minOrder, ':cby' => $uid, ':uby' => $uid]);
                    $priceRowId = (int) $pdo->lastInsertId();
                }

                if ($oldPrice === null || abs($oldPrice - $price) > 0.001) {
                    $hist = $pdo->prepare(
                        'INSERT INTO price_history (material_id, supplier_id, old_price, new_price, changed_by, source) '
                        . 'VALUES (:mid, :sid, :oldp, :newp, :uid, "manual")'
                    );
                    $hist->execute([':mid' => $matId, ':sid' => $supId, ':oldp' => $oldPrice, ':newp' => $price, ':uid' => $uid]);
                }

                logActivity($pdo, $uid, 'update', 'prices', (string) $priceRowId, "Updated price for material #{$matId}");
                $pdo->commit();
                $rowStmt = $pdo->prepare('SELECT * FROM material_prices WHERE id = :id LIMIT 1');
                $rowStmt->execute([':id' => $priceRowId]);
                apiJson($mapPrice($rowStmt->fetch()));
            } catch (Throwable $e) {
                $pdo->rollBack();
                apiError(500, 'Unable to update price.');
            }
        }

        if ($method === 'DELETE' && $idStr !== null && $sub === null && ctype_digit($idStr)) {
            $priceId = parseNumericId($idStr);
            $stmt = $pdo->prepare(
                'SELECT id, material_id, supplier_id FROM material_prices WHERE id = :id AND deleted_at IS NULL LIMIT 1'
            );
            $stmt->execute([':id' => $priceId]);
            $existing = $stmt->fetch();
            if (!$existing) {
                apiError(404, 'Price entry not found.');
            }
            $upd = $pdo->prepare(
                'UPDATE material_prices SET deleted_at = NOW(), updated_by = :uby WHERE id = :id'
            );
            $upd->execute([':uby' => $uid, ':id' => $priceId]);
            logActivity(
                $pdo,
                $uid,
                'delete',
                'prices',
                (string) $priceId,
                "Removed price link for material #{$existing['material_id']} from supplier #{$existing['supplier_id']}"
            );
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $idStr === 'import-apply') {
            $b = readJsonBody();
            $supId = parseNumericId((string) ($b['supplierId'] ?? ''));
            $rows = is_array($b['rows'] ?? null) ? $b['rows'] : [];
            $updatedCount = 0;
            $createdCount = 0;
            $skippedCount = 0;

            $pdo->beginTransaction();
            try {
                foreach ($rows as $row) {
                    if (($row['matchStatus'] ?? '') !== 'matched' || empty($row['materialId']) || !is_numeric($row['newPriceETB'] ?? null)) {
                        $skippedCount++;
                        continue;
                    }
                    $matId = parseNumericId((string) $row['materialId']);
                    $newPrice = max(0.0, (float) $row['newPriceETB']);
                    $inStock = !empty($row['inStock']) ? 1 : 0;
                    $minOrder = max(1, (int) ($row['minOrder'] ?? 1));

                    $cur = $pdo->prepare(
                        'SELECT id, price_etb FROM material_prices WHERE material_id = :mid AND supplier_id = :sid LIMIT 1 FOR UPDATE'
                    );
                    $cur->execute([':mid' => $matId, ':sid' => $supId]);
                    $existing = $cur->fetch();
                    $oldPrice = $existing ? (float) $existing['price_etb'] : null;

                    if ($existing) {
                        $pdo->prepare(
                            'UPDATE material_prices SET price_etb = :p, in_stock = :stk, min_order = :mo, price_updated_at = NOW(), updated_by = :uby WHERE id = :id'
                        )->execute([':p' => $newPrice, ':stk' => $inStock, ':mo' => $minOrder, ':uby' => $uid, ':id' => (int) $existing['id']]);
                        $updatedCount++;
                    } else {
                        $pdo->prepare(
                            'INSERT INTO material_prices (material_id, supplier_id, price_etb, in_stock, min_order, price_updated_at, created_by, updated_by) '
                            . 'VALUES (:mid, :sid, :p, :stk, :mo, NOW(), :cby, :uby)'
                        )->execute([':mid' => $matId, ':sid' => $supId, ':p' => $newPrice, ':stk' => $inStock, ':mo' => $minOrder, ':cby' => $uid, ':uby' => $uid]);
                        $createdCount++;
                    }

                    $pdo->prepare(
                        'INSERT INTO price_history (material_id, supplier_id, old_price, new_price, changed_by, source) '
                        . 'VALUES (:mid, :sid, :oldp, :newp, :uid, "import")'
                    )->execute([':mid' => $matId, ':sid' => $supId, ':oldp' => $oldPrice, ':newp' => $newPrice, ':uid' => $uid]);
                }

                $pdo->prepare(
                    'INSERT INTO price_imports (supplier_id, filename, rows_total, rows_applied, rows_rejected, imported_by) '
                    . 'VALUES (:sid, :fn, :tot, :app, :rej, :uid)'
                )->execute([
                    ':sid' => $supId,
                    ':fn'  => 'admin-csv-import.csv',
                    ':tot' => count($rows),
                    ':app' => $updatedCount + $createdCount,
                    ':rej' => $skippedCount,
                    ':uid' => $uid,
                ]);

                logActivity($pdo, $uid, 'import', 'prices', (string) $supId, "CSV import applied ({$updatedCount} updated, {$createdCount} created)");
                $pdo->commit();
                apiJson([
                    'updatedCount' => $updatedCount,
                    'createdCount' => $createdCount,
                    'skippedCount' => $skippedCount,
                ]);
            } catch (Throwable $e) {
                $pdo->rollBack();
                apiError(500, 'Unable to apply CSV price import.');
            }
        }
    }

    // -------------------------------------------------------------------------
    // Properties
    // -------------------------------------------------------------------------
    if ($root === 'properties') {
        if ($method === 'GET' && $idStr === null) {
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM properties {$where} ORDER BY is_featured DESC, listed_at DESC")->fetchAll();
            apiJson(array_map(fn (array $r): array => mapPropertyRow($pdo, $r), $rows));
        }

        if ($method === 'GET' && $idStr !== null && $sub === null) {
            $id = parseNumericId($idStr);
            $stmt = $pdo->prepare('SELECT * FROM properties WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $id]);
            $r = $stmt->fetch();
            apiJson($r ? mapPropertyRow($pdo, $r) : null);
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $titleEn = trim((string) ($b['title']['en'] ?? ''));
            $area = trim((string) ($b['area'] ?? ''));
            if ($titleEn === '' || $area === '') {
                apiError(400, 'Property title and neighborhood area are required.');
            }
            $propType = in_array($b['type'] ?? '', ['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'], true)
                ? (string) $b['type']
                : 'villa';
            $yearRaw = isset($b['yearBuilt']) && is_numeric($b['yearBuilt']) ? (int) $b['yearBuilt'] : 0;
            $yearVal = ($yearRaw >= 1900 && $yearRaw <= 2100) ? $yearRaw : null;

            $pdo->beginTransaction();
            try {
                $ins = $pdo->prepare(
                    'INSERT INTO properties (title_en, title_am, type, status, price_etb, price_negotiable, area, city, '
                    . 'address_en, address_am, bedrooms, bathrooms, area_sqm, plot_sqm, floors, parking, year_built, '
                    . 'finish_level, finished_by_mhf, description_en, description_am, is_featured, created_by, updated_by) '
                    . 'VALUES (:ten, :tam, :type, :st, :price, :neg, :area, :city, :aen, :aam, :bed, :bath, :asqm, :psqm, '
                    . ':fl, :park, :yb, :fin, :mhf, :den, :dam, :feat, :cby, :uby)'
                );
                $ins->execute([
                    ':ten'   => mb_substr($titleEn, 0, 220, 'UTF-8'),
                    ':tam'   => mb_substr(trim((string) ($b['title']['am'] ?? '')), 0, 220, 'UTF-8'),
                    ':type'  => $propType,
                    ':st'    => in_array($b['status'] ?? '', ['available', 'reserved', 'sold'], true) ? $b['status'] : 'available',
                    ':price' => max(0.0, (float) ($b['priceETB'] ?? 0)),
                    ':neg'   => !empty($b['priceNegotiable']) ? 1 : 0,
                    ':area'  => mb_substr($area, 0, 100, 'UTF-8'),
                    ':city'  => mb_substr(trim((string) ($b['city'] ?? 'Addis Ababa')) ?: 'Addis Ababa', 0, 80, 'UTF-8'),
                    ':aen'   => mb_substr(trim((string) ($b['address']['en'] ?? $area)), 0, 255, 'UTF-8'),
                    ':aam'   => mb_substr(trim((string) ($b['address']['am'] ?? '')), 0, 255, 'UTF-8'),
                    ':bed'   => max(0, (int) ($b['bedrooms'] ?? 0)),
                    ':bath'  => max(0, (int) ($b['bathrooms'] ?? 0)),
                    ':asqm'  => max(0.0, (float) ($b['areaSqm'] ?? 0)),
                    ':psqm'  => isset($b['plotSqm']) && is_numeric($b['plotSqm']) && (float) $b['plotSqm'] > 0 ? (float) $b['plotSqm'] : null,
                    ':fl'    => max(0, (int) ($b['floors'] ?? ($propType === 'land' ? 0 : 1))),
                    ':park'  => max(0, (int) ($b['parking'] ?? 0)),
                    ':yb'    => $yearVal,
                    ':fin'   => in_array($b['finishLevel'] ?? '', ['basic', 'standard', 'premium'], true) ? $b['finishLevel'] : 'standard',
                    ':mhf'   => !empty($b['finishedByMHF']) ? 1 : 0,
                    ':den'   => trim((string) ($b['description']['en'] ?? '')),
                    ':dam'   => trim((string) ($b['description']['am'] ?? '')),
                    ':feat'  => !empty($b['featured']) ? 1 : 0,
                    ':cby'   => $uid,
                    ':uby'   => $uid,
                ]);
                $pid = (int) $pdo->lastInsertId();

                $featEn = is_array($b['features']['en'] ?? null) ? $b['features']['en'] : [];
                $featAm = is_array($b['features']['am'] ?? null) ? $b['features']['am'] : [];
                $fIns = $pdo->prepare('INSERT INTO property_features (property_id, feature_en, feature_am, sort_order) VALUES (:pid, :fen, :fam, :ord)');
                $ordIdx = 1;
                $maxFeat = max(count($featEn), count($featAm));
                for ($i = 0; $i < $maxFeat; $i++) {
                    $fen = trim((string) ($featEn[$i] ?? ''));
                    $fam = trim((string) ($featAm[$i] ?? ''));
                    if ($fen === '' && $fam === '') {
                        continue;
                    }
                    $fIns->execute([
                        ':pid' => $pid,
                        ':fen' => mb_substr($fen !== '' ? $fen : $fam, 0, 180, 'UTF-8'),
                        ':fam' => $fam !== '' ? mb_substr($fam, 0, 180, 'UTF-8') : null,
                        ':ord' => $ordIdx++,
                    ]);
                }

                $images = is_array($b['images'] ?? null) ? $b['images'] : [];
                $iIns = $pdo->prepare('INSERT IGNORE INTO property_images (property_id, media_id, sort_order) VALUES (:pid, :mid, :ord)');
                foreach (array_values($images) as $idx => $imgUrl) {
                    $mid = resolveMediaId($pdo, (string) $imgUrl, $uid);
                    if ($mid !== null) {
                        $iIns->execute([':pid' => $pid, ':mid' => $mid, ':ord' => $idx + 1]);
                    }
                }

                logActivity($pdo, $uid, 'create', 'properties', (string) $pid, 'Created property listing');
                $pdo->commit();
                $rowStmt = $pdo->prepare('SELECT * FROM properties WHERE id = :id LIMIT 1');
                $rowStmt->execute([':id' => $pid]);
                apiJson(mapPropertyRow($pdo, $rowStmt->fetch()), 201);
            } catch (RuntimeException $e) {
                $pdo->rollBack();
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                $pdo->rollBack();
                error_log('Create property error: ' . $e->getMessage());
                apiError(500, 'Unable to save property.');
            }
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH' && $sub === 'status') {
            $b = readJsonBody();
            $st = in_array($b['status'] ?? '', ['available', 'reserved', 'sold'], true) ? $b['status'] : null;
            if ($st === null) {
                apiError(400, 'Invalid property status.');
            }
            $pdo->prepare('UPDATE properties SET status = :st, updated_by = :uby WHERE id = :id')->execute([':st' => $st, ':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'update', 'properties', (string) $id, "Set property status to {$st}");
            $row = $pdo->prepare('SELECT * FROM properties WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            $found = $row->fetch();
            if (!$found) {
                apiError(404, 'Property not found.');
            }
            apiJson(mapPropertyRow($pdo, $found));
        }

        if ($method === 'PATCH' && $sub === null) {
            $b = readJsonBody();
            $pdo->beginTransaction();
            try {
                $sets = ['updated_by = :uby'];
                $params = [':uby' => $uid, ':id' => $id];
                if (isset($b['title']['en'])) {
                    $ten = trim((string) $b['title']['en']);
                    if ($ten === '') {
                        throw new RuntimeException('Property title (English) cannot be empty.');
                    }
                    $sets[] = 'title_en = :ten';
                    $params[':ten'] = mb_substr($ten, 0, 220, 'UTF-8');
                }
                if (isset($b['title']['am'])) { $sets[] = 'title_am = :tam'; $params[':tam'] = mb_substr(trim((string) $b['title']['am']), 0, 220, 'UTF-8'); }
                if (isset($b['type']) && in_array($b['type'], ['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'], true)) { $sets[] = 'type = :type'; $params[':type'] = $b['type']; }
                if (isset($b['status']) && in_array($b['status'], ['available', 'reserved', 'sold'], true)) { $sets[] = 'status = :st'; $params[':st'] = $b['status']; }
                if (isset($b['priceETB'])) { $sets[] = 'price_etb = :price'; $params[':price'] = max(0.0, (float) $b['priceETB']); }
                if (array_key_exists('priceNegotiable', $b)) { $sets[] = 'price_negotiable = :neg'; $params[':neg'] = !empty($b['priceNegotiable']) ? 1 : 0; }
                if (isset($b['area'])) {
                    $areaVal = trim((string) $b['area']);
                    if ($areaVal === '') {
                        throw new RuntimeException('Neighborhood area cannot be empty.');
                    }
                    $sets[] = 'area = :area';
                    $params[':area'] = mb_substr($areaVal, 0, 100, 'UTF-8');
                }
                if (isset($b['city'])) { $sets[] = 'city = :city'; $params[':city'] = mb_substr(trim((string) $b['city']) ?: 'Addis Ababa', 0, 80, 'UTF-8'); }
                if (isset($b['address']['en'])) { $sets[] = 'address_en = :aen'; $params[':aen'] = mb_substr(trim((string) $b['address']['en']), 0, 255, 'UTF-8'); }
                if (isset($b['address']['am'])) { $sets[] = 'address_am = :aam'; $params[':aam'] = mb_substr(trim((string) $b['address']['am']), 0, 255, 'UTF-8'); }
                if (isset($b['bedrooms'])) { $sets[] = 'bedrooms = :bed'; $params[':bed'] = max(0, (int) $b['bedrooms']); }
                if (isset($b['bathrooms'])) { $sets[] = 'bathrooms = :bath'; $params[':bath'] = max(0, (int) $b['bathrooms']); }
                if (isset($b['areaSqm'])) { $sets[] = 'area_sqm = :asqm'; $params[':asqm'] = max(0.0, (float) $b['areaSqm']); }
                if (array_key_exists('plotSqm', $b)) { $sets[] = 'plot_sqm = :psqm'; $params[':psqm'] = is_numeric($b['plotSqm']) && (float) $b['plotSqm'] > 0 ? (float) $b['plotSqm'] : null; }
                if (isset($b['floors'])) { $sets[] = 'floors = :fl'; $params[':fl'] = max(0, (int) $b['floors']); }
                if (isset($b['parking'])) { $sets[] = 'parking = :park'; $params[':park'] = max(0, (int) $b['parking']); }
                if (array_key_exists('yearBuilt', $b)) {
                    $ybRaw = is_numeric($b['yearBuilt']) ? (int) $b['yearBuilt'] : 0;
                    $sets[] = 'year_built = :yb';
                    $params[':yb'] = ($ybRaw >= 1900 && $ybRaw <= 2100) ? $ybRaw : null;
                }
                if (isset($b['finishLevel']) && in_array($b['finishLevel'], ['basic', 'standard', 'premium'], true)) { $sets[] = 'finish_level = :fin'; $params[':fin'] = $b['finishLevel']; }
                if (array_key_exists('finishedByMHF', $b)) { $sets[] = 'finished_by_mhf = :mhf'; $params[':mhf'] = !empty($b['finishedByMHF']) ? 1 : 0; }
                if (isset($b['description']['en'])) { $sets[] = 'description_en = :den'; $params[':den'] = trim((string) $b['description']['en']); }
                if (isset($b['description']['am'])) { $sets[] = 'description_am = :dam'; $params[':dam'] = trim((string) $b['description']['am']); }
                if (array_key_exists('featured', $b)) { $sets[] = 'is_featured = :feat'; $params[':feat'] = !empty($b['featured']) ? 1 : 0; }

                $pdo->prepare('UPDATE properties SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);

                if (isset($b['features']) && is_array($b['features'])) {
                    $pdo->prepare('DELETE FROM property_features WHERE property_id = :pid')->execute([':pid' => $id]);
                    $featEn = is_array($b['features']['en'] ?? null) ? $b['features']['en'] : [];
                    $featAm = is_array($b['features']['am'] ?? null) ? $b['features']['am'] : [];
                    $fIns = $pdo->prepare('INSERT INTO property_features (property_id, feature_en, feature_am, sort_order) VALUES (:pid, :fen, :fam, :ord)');
                    $ordIdx = 1;
                    $maxFeat = max(count($featEn), count($featAm));
                    for ($i = 0; $i < $maxFeat; $i++) {
                        $fen = trim((string) ($featEn[$i] ?? ''));
                        $fam = trim((string) ($featAm[$i] ?? ''));
                        if ($fen === '' && $fam === '') {
                            continue;
                        }
                        $fIns->execute([
                            ':pid' => $id,
                            ':fen' => mb_substr($fen !== '' ? $fen : $fam, 0, 180, 'UTF-8'),
                            ':fam' => $fam !== '' ? mb_substr($fam, 0, 180, 'UTF-8') : null,
                            ':ord' => $ordIdx++,
                        ]);
                    }
                }

                if (isset($b['images']) && is_array($b['images'])) {
                    $pdo->prepare('DELETE FROM property_images WHERE property_id = :pid')->execute([':pid' => $id]);
                    $iIns = $pdo->prepare('INSERT IGNORE INTO property_images (property_id, media_id, sort_order) VALUES (:pid, :mid, :ord)');
                    foreach (array_values($b['images']) as $idx => $imgUrl) {
                        $mid = resolveMediaId($pdo, (string) $imgUrl, $uid);
                        if ($mid !== null) {
                            $iIns->execute([':pid' => $id, ':mid' => $mid, ':ord' => $idx + 1]);
                        }
                    }
                }

                logActivity($pdo, $uid, 'update', 'properties', (string) $id, 'Updated property listing');
                $pdo->commit();
                $row = $pdo->prepare('SELECT * FROM properties WHERE id = :id LIMIT 1');
                $row->execute([':id' => $id]);
                apiJson(mapPropertyRow($pdo, $row->fetch()));
            } catch (RuntimeException $e) {
                $pdo->rollBack();
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                $pdo->rollBack();
                error_log('Update property error: ' . $e->getMessage());
                apiError(500, 'Unable to update property.');
            }
        }

        if ($method === 'DELETE' && $sub === null) {
            $pdo->prepare('UPDATE properties SET deleted_at = NOW(), updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'delete', 'properties', (string) $id, 'Archived property');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $sub === 'restore') {
            $pdo->prepare('UPDATE properties SET deleted_at = NULL, updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'restore', 'properties', (string) $id, 'Restored property');
            $row = $pdo->prepare('SELECT * FROM properties WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            apiJson(mapPropertyRow($pdo, $row->fetch()));
        }
    }

    // -------------------------------------------------------------------------
    // Ads
    // -------------------------------------------------------------------------
    if ($root === 'ads') {
        $normalizeAdDateSql = static function (mixed $value, bool $endOfDay, string $label): string {
            $raw = trim((string) ($value ?? ''));
            if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/', $raw, $m)) {
                throw new RuntimeException("{$label} must be a valid YYYY-MM-DD date.");
            }
            if (!checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
                throw new RuntimeException("{$label} is not a valid calendar date.");
            }
            return sprintf('%s-%s-%s %s', $m[1], $m[2], $m[3], $endOfDay ? '23:59:59' : '00:00:00');
        };

        $mapAd = static fn (array $r): array => [
            'id'        => (string) $r['id'],
            'title'     => ['en' => (string) $r['title_en'], 'am' => (string) ($r['title_am'] ?? $r['title_en'])],
            'body'      => ['en' => (string) $r['text_en'], 'am' => (string) ($r['text_am'] ?? $r['text_en'])],
            'image'     => getMediaPathById($pdo, $r['image_media_id'] !== null ? (int) $r['image_media_id'] : null),
            'linkUrl'   => (string) $r['link_url'],
            'placement' => (string) $r['placement'],
            'startDate' => $r['starts_at'] ? substr((string) $r['starts_at'], 0, 10) : date('Y-m-d'),
            'endDate'   => $r['ends_at'] ? substr((string) $r['ends_at'], 0, 10) : date('Y-m-d', strtotime('+14 days')),
            'active'    => ((int) $r['is_active']) === 1,
            'createdAt' => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
            'updatedAt' => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
            'deletedAt' => toIsoDate($r['deleted_at'] ?? null),
        ];

        if ($method === 'GET' && $idStr === null) {
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM ads {$where} ORDER BY id DESC")->fetchAll();
            apiJson(array_map($mapAd, $rows));
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            try {
                $titleEn = mb_substr(trim((string) ($b['title']['en'] ?? '')), 0, 180, 'UTF-8');
                if ($titleEn === '') {
                    throw new RuntimeException('English headline is required.');
                }
                $titleAm = mb_substr(trim((string) ($b['title']['am'] ?? '')), 0, 180, 'UTF-8');
                $bodyEn = trim((string) ($b['body']['en'] ?? ''));
                $bodyAm = trim((string) ($b['body']['am'] ?? ''));

                $linkUrl = trim((string) ($b['linkUrl'] ?? '/materials'));
                if ($linkUrl === '') {
                    $linkUrl = '/materials';
                }
                if (strlen($linkUrl) > 500) {
                    throw new RuntimeException('Ad link URL exceeds maximum length (500 characters).');
                }
                if (!isSafeLinkUrl($linkUrl, false)) {
                    throw new RuntimeException('Ad link URL must be a safe #anchor, /route, or https:// URL.');
                }

                $placement = in_array($b['placement'] ?? '', ['home_banner', 'materials_page', 'between_sections'], true)
                    ? $b['placement']
                    : 'home_banner';

                $rawStart = (array_key_exists('startDate', $b) && trim((string) $b['startDate']) !== '')
                    ? $b['startDate']
                    : date('Y-m-d');
                $rawEnd = (array_key_exists('endDate', $b) && trim((string) $b['endDate']) !== '')
                    ? $b['endDate']
                    : date('Y-m-d', strtotime('+14 days'));
                $startSql = $normalizeAdDateSql($rawStart, false, 'Start date');
                $endSql = $normalizeAdDateSql($rawEnd, true, 'End date');
                if (substr($startSql, 0, 10) > substr($endSql, 0, 10)) {
                    throw new RuntimeException('End date must be on or after start date.');
                }

                $imgId = resolveMediaId($pdo, isset($b['image']) ? (string) $b['image'] : null, $uid);

                $ins = $pdo->prepare(
                    'INSERT INTO ads (title_en, title_am, text_en, text_am, image_media_id, link_url, placement, starts_at, ends_at, is_active, created_by, updated_by) '
                    . 'VALUES (:ten, :tam, :ben, :bam, :img, :url, :pl, :sa, :ea, :act, :cby, :uby)'
                );
                $ins->execute([
                    ':ten' => $titleEn,
                    ':tam' => $titleAm,
                    ':ben' => $bodyEn,
                    ':bam' => $bodyAm,
                    ':img' => $imgId,
                    ':url' => $linkUrl,
                    ':pl'  => $placement,
                    ':sa'  => $startSql,
                    ':ea'  => $endSql,
                    ':act' => !empty($b['active']) ? 1 : 0,
                    ':cby' => $uid,
                    ':uby' => $uid,
                ]);
                $newId = (int) $pdo->lastInsertId();
                logActivity($pdo, $uid, 'create', 'ads', (string) $newId, 'Created ad');
                $rowStmt = $pdo->prepare('SELECT * FROM ads WHERE id = :id LIMIT 1');
                $rowStmt->execute([':id' => $newId]);
                apiJson($mapAd($rowStmt->fetch()), 201);
            } catch (RuntimeException $e) {
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                error_log('Create ad error: ' . $e->getMessage());
                apiError(500, 'Unable to create promotion.');
            }
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $existingStmt = $pdo->prepare('SELECT * FROM ads WHERE id = :id LIMIT 1');
            $existingStmt->execute([':id' => $id]);
            $existing = $existingStmt->fetch();
            if (!$existing) {
                apiError(404, 'Promotion not found.');
            }

            $b = readJsonBody();
            try {
                $sets = ['updated_by = :uby'];
                $params = [':uby' => $uid, ':id' => $id];

                if (isset($b['title']['en'])) {
                    $titleEn = mb_substr(trim((string) $b['title']['en']), 0, 180, 'UTF-8');
                    if ($titleEn === '') {
                        throw new RuntimeException('English headline is required.');
                    }
                    $sets[] = 'title_en = :ten';
                    $params[':ten'] = $titleEn;
                }
                if (isset($b['title']['am'])) {
                    $sets[] = 'title_am = :tam';
                    $params[':tam'] = mb_substr(trim((string) $b['title']['am']), 0, 180, 'UTF-8');
                }
                if (isset($b['body']['en'])) {
                    $sets[] = 'text_en = :ben';
                    $params[':ben'] = trim((string) $b['body']['en']);
                }
                if (isset($b['body']['am'])) {
                    $sets[] = 'text_am = :bam';
                    $params[':bam'] = trim((string) $b['body']['am']);
                }
                if (array_key_exists('image', $b)) {
                    $sets[] = 'image_media_id = :img';
                    $params[':img'] = resolveMediaId($pdo, $b['image'] !== null ? (string) $b['image'] : null, $uid);
                }
                if (isset($b['linkUrl'])) {
                    $linkUrl = trim((string) $b['linkUrl']);
                    if (strlen($linkUrl) > 500) {
                        throw new RuntimeException('Ad link URL exceeds maximum length (500 characters).');
                    }
                    if (!isSafeLinkUrl($linkUrl, false)) {
                        throw new RuntimeException('Ad link URL must be a safe #anchor, /route, or https:// URL.');
                    }
                    $sets[] = 'link_url = :url';
                    $params[':url'] = $linkUrl;
                }
                if (isset($b['placement']) && in_array($b['placement'], ['home_banner', 'materials_page', 'between_sections'], true)) {
                    $sets[] = 'placement = :pl';
                    $params[':pl'] = $b['placement'];
                }

                $effectiveStartSql = $existing['starts_at'] ? (string) $existing['starts_at'] : (date('Y-m-d') . ' 00:00:00');
                $effectiveEndSql = $existing['ends_at'] ? (string) $existing['ends_at'] : (date('Y-m-d', strtotime('+14 days')) . ' 23:59:59');
                if (array_key_exists('startDate', $b)) {
                    $effectiveStartSql = $normalizeAdDateSql($b['startDate'], false, 'Start date');
                    $sets[] = 'starts_at = :sa';
                    $params[':sa'] = $effectiveStartSql;
                }
                if (array_key_exists('endDate', $b)) {
                    $effectiveEndSql = $normalizeAdDateSql($b['endDate'], true, 'End date');
                    $sets[] = 'ends_at = :ea';
                    $params[':ea'] = $effectiveEndSql;
                }
                if ((array_key_exists('startDate', $b) || array_key_exists('endDate', $b)) && substr($effectiveStartSql, 0, 10) > substr($effectiveEndSql, 0, 10)) {
                    throw new RuntimeException('End date must be on or after start date.');
                }

                if (array_key_exists('active', $b)) {
                    $sets[] = 'is_active = :act';
                    $params[':act'] = !empty($b['active']) ? 1 : 0;
                }

                $pdo->prepare('UPDATE ads SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
                logActivity($pdo, $uid, 'update', 'ads', (string) $id, 'Updated ad');
                $row = $pdo->prepare('SELECT * FROM ads WHERE id = :id LIMIT 1');
                $row->execute([':id' => $id]);
                apiJson($mapAd($row->fetch()));
            } catch (RuntimeException $e) {
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                error_log('Update ad error: ' . $e->getMessage());
                apiError(500, 'Unable to update promotion.');
            }
        }

        if ($method === 'DELETE' && $sub === null) {
            $pdo->prepare('UPDATE ads SET deleted_at = NOW(), updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'delete', 'ads', (string) $id, 'Archived ad');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $sub === 'restore') {
            $pdo->prepare('UPDATE ads SET deleted_at = NULL, updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            $row = $pdo->prepare('SELECT * FROM ads WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            $restored = $row->fetch();
            if (!$restored) {
                apiError(404, 'Promotion not found.');
            }
            logActivity($pdo, $uid, 'restore', 'ads', (string) $id, 'Restored ad');
            apiJson($mapAd($restored));
        }
    }

    // -------------------------------------------------------------------------
    // -------------------------------------------------------------------------
    // Social Posts & Direct Site Videos
    // -------------------------------------------------------------------------
    if ($root === 'social-posts') {
        static $hasPosterMediaCol = null;
        if ($hasPosterMediaCol === null) {
            $readSocialCols = static function () use ($pdo): array {
                $colStmt = $pdo->query(
                    "SELECT COLUMN_NAME, COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS "
                    . "WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'social_posts' "
                    . "AND COLUMN_NAME IN ('platform', 'poster_media_id')"
                );
                $map = [];
                foreach ($colStmt->fetchAll() as $colRow) {
                    $map[(string) $colRow['COLUMN_NAME']] = (string) $colRow['COLUMN_TYPE'];
                }
                return $map;
            };

            try {
                $cols = $readSocialCols();
                if (!isset($cols['platform']) || !str_contains(strtolower($cols['platform']), "'direct'")) {
                    try {
                        $pdo->exec("ALTER TABLE `social_posts` MODIFY COLUMN `platform` ENUM('tiktok', 'youtube', 'facebook', 'direct') NOT NULL");
                    } catch (Throwable) {
                        // Ignore if DB user lacks ALTER privilege
                    }
                }
                if (!isset($cols['poster_media_id'])) {
                    try {
                        $pdo->exec('ALTER TABLE `social_posts` ADD COLUMN `poster_media_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `external_id`');
                    } catch (Throwable) {
                        // Ignore if DB user lacks ALTER privilege
                    }
                    try {
                        $pdo->exec('ALTER TABLE `social_posts` ADD KEY `idx_social_posts_poster_media` (`poster_media_id`), ADD CONSTRAINT `fk_social_posts_poster_media` FOREIGN KEY (`poster_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL');
                    } catch (Throwable) {
                        // Non-fatal if key/FK cannot be added
                    }
                }
                $colsAfter = $readSocialCols();
                $hasPosterMediaCol = isset($colsAfter['poster_media_id']);
            } catch (Throwable) {
                $hasPosterMediaCol = false;
            }
        }

        $validateVideoPostUrl = static function (string $platform, string $rawUrl): string {
            $trimmed = trim($rawUrl);
            if ($platform === 'direct') {
                $canonical = stripAppBasePath($trimmed);
                if (
                    preg_match('#^/uploads/mhf_vid_[a-f0-9]{32}\.(mp4|webm|mov|m4v)$#i', $canonical)
                    || (str_starts_with(strtolower($trimmed), 'https://') && isSafeLinkUrl($trimmed, false))
                ) {
                    return $canonical;
                }
                apiError(400, 'Direct video must be uploaded through the video uploader or use a valid https:// video URL.');
            }
            if (!str_starts_with(strtolower($trimmed), 'https://') || !isSafeLinkUrl($trimmed, false)) {
                apiError(400, 'Social post URL must start with https://');
            }
            return $trimmed;
        };

        $mapPost = static function (array $r) use ($pdo): array {
            $plt = (string) $r['platform'];
            $rawUrl = (string) $r['url'];
            $formattedUrl = $plt === 'direct' ? (formatPublicMediaUrl($rawUrl) ?? $rawUrl) : $rawUrl;
            $posterId = isset($r['poster_media_id']) && $r['poster_media_id'] !== null
                ? (int) $r['poster_media_id']
                : null;
            return [
                'id'           => (string) $r['id'],
                'platform'     => $plt,
                'url'          => $formattedUrl,
                'videoId'      => $r['external_id'] !== null ? (string) $r['external_id'] : null,
                'thumbnailUrl' => getMediaPathById($pdo, $posterId),
                'caption'      => ['en' => (string) $r['caption_en'], 'am' => (string) ($r['caption_am'] ?? $r['caption_en'])],
                'featured'     => ((int) $r['is_featured']) === 1,
                'sortOrder'    => (int) $r['sort_order'],
                'status'       => (string) $r['status'],
                'createdAt'    => toIsoDate((string) $r['created_at']) ?? gmdate('c'),
                'updatedAt'    => toIsoDate((string) $r['updated_at']) ?? gmdate('c'),
                'deletedAt'    => toIsoDate($r['deleted_at'] ?? null),
            ];
        };

        if ($method === 'GET' && $idStr === null) {
            $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
            $rows = $pdo->query("SELECT * FROM social_posts {$where} ORDER BY sort_order ASC, id DESC")->fetchAll();
            apiJson(array_map($mapPost, $rows));
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $platform = in_array($b['platform'] ?? '', ['tiktok', 'youtube', 'facebook', 'direct'], true) ? $b['platform'] : 'tiktok';
            $url = $validateVideoPostUrl($platform, (string) ($b['url'] ?? ''));

            $posterMediaId = null;
            if ($hasPosterMediaCol) {
                $rawThumb = trim((string) ($b['thumbnailUrl'] ?? ''));
                if ($rawThumb !== '') {
                    try {
                        $posterMediaId = resolveMediaId($pdo, $rawThumb, $uid);
                    } catch (RuntimeException $e) {
                        if (str_starts_with(strtolower($rawThumb), 'data:')) {
                            apiError(400, $e->getMessage());
                        }
                    }
                }
            }

            try {
                if ($hasPosterMediaCol) {
                    $ins = $pdo->prepare(
                        'INSERT INTO social_posts (platform, url, external_id, poster_media_id, caption_en, caption_am, is_featured, sort_order, status, created_by, updated_by) '
                        . 'VALUES (:pl, :url, :ext, :pid, :cen, :cam, :feat, :ord, :st, :cby, :uby)'
                    );
                    $ins->execute([
                        ':pl'   => $platform,
                        ':url'  => $url,
                        ':ext'  => !empty($b['videoId']) ? trim((string) $b['videoId']) : null,
                        ':pid'  => $posterMediaId,
                        ':cen'  => trim((string) ($b['caption']['en'] ?? '')),
                        ':cam'  => trim((string) ($b['caption']['am'] ?? '')),
                        ':feat' => !empty($b['featured']) ? 1 : 0,
                        ':ord'  => (int) ($b['sortOrder'] ?? 0),
                        ':st'   => ($b['status'] ?? 'published') === 'draft' ? 'draft' : 'published',
                        ':cby'  => $uid,
                        ':uby'  => $uid,
                    ]);
                } else {
                    $ins = $pdo->prepare(
                        'INSERT INTO social_posts (platform, url, external_id, caption_en, caption_am, is_featured, sort_order, status, created_by, updated_by) '
                        . 'VALUES (:pl, :url, :ext, :cen, :cam, :feat, :ord, :st, :cby, :uby)'
                    );
                    $ins->execute([
                        ':pl'   => $platform,
                        ':url'  => $url,
                        ':ext'  => !empty($b['videoId']) ? trim((string) $b['videoId']) : null,
                        ':cen'  => trim((string) ($b['caption']['en'] ?? '')),
                        ':cam'  => trim((string) ($b['caption']['am'] ?? '')),
                        ':feat' => !empty($b['featured']) ? 1 : 0,
                        ':ord'  => (int) ($b['sortOrder'] ?? 0),
                        ':st'   => ($b['status'] ?? 'published') === 'draft' ? 'draft' : 'published',
                        ':cby'  => $uid,
                        ':uby'  => $uid,
                    ]);
                }
            } catch (Throwable $e) {
                error_log('Create social_posts error: ' . $e->getMessage());
                apiError(500, 'Unable to save video post. Ensure database migration 017_direct_videos.sql has been applied.');
            }

            $newId = (int) $pdo->lastInsertId();
            logActivity($pdo, $uid, 'create', 'social', (string) $newId, 'Created video post');
            $rowStmt = $pdo->prepare('SELECT * FROM social_posts WHERE id = :id LIMIT 1');
            $rowStmt->execute([':id' => $newId]);
            apiJson($mapPost($rowStmt->fetch()), 201);
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $b = readJsonBody();
            $curStmt = $pdo->prepare('SELECT platform FROM social_posts WHERE id = :id LIMIT 1');
            $curStmt->execute([':id' => $id]);
            $curRow = $curStmt->fetch();
            if (!$curRow) {
                apiError(404, 'Video post not found.');
            }
            $effectivePlatform = isset($b['platform']) && in_array($b['platform'], ['tiktok', 'youtube', 'facebook', 'direct'], true)
                ? (string) $b['platform']
                : (string) $curRow['platform'];

            $sets = ['updated_by = :uby'];
            $params = [':uby' => $uid, ':id' => $id];
            if (isset($b['platform']) && in_array($b['platform'], ['tiktok', 'youtube', 'facebook', 'direct'], true)) {
                $sets[] = 'platform = :pl';
                $params[':pl'] = $b['platform'];
            }
            if (isset($b['url'])) {
                $patchUrl = $validateVideoPostUrl($effectivePlatform, (string) $b['url']);
                $sets[] = 'url = :url';
                $params[':url'] = $patchUrl;
            }
            if (array_key_exists('videoId', $b)) {
                $sets[] = 'external_id = :ext';
                $params[':ext'] = $b['videoId'] ? trim((string) $b['videoId']) : null;
            }
            if ($hasPosterMediaCol && array_key_exists('thumbnailUrl', $b)) {
                $rawThumb = trim((string) ($b['thumbnailUrl'] ?? ''));
                if ($rawThumb === '') {
                    $sets[] = 'poster_media_id = NULL';
                } else {
                    try {
                        $posterMediaId = resolveMediaId($pdo, $rawThumb, $uid);
                        $sets[] = 'poster_media_id = :pid';
                        $params[':pid'] = $posterMediaId;
                    } catch (RuntimeException $e) {
                        if (str_starts_with(strtolower($rawThumb), 'data:')) {
                            apiError(400, $e->getMessage());
                        }
                    }
                }
            }
            if (isset($b['caption']['en'])) { $sets[] = 'caption_en = :cen'; $params[':cen'] = trim((string) $b['caption']['en']); }
            if (isset($b['caption']['am'])) { $sets[] = 'caption_am = :cam'; $params[':cam'] = trim((string) $b['caption']['am']); }
            if (array_key_exists('featured', $b)) { $sets[] = 'is_featured = :feat'; $params[':feat'] = !empty($b['featured']) ? 1 : 0; }
            if (isset($b['sortOrder'])) { $sets[] = 'sort_order = :ord'; $params[':ord'] = (int) $b['sortOrder']; }
            if (isset($b['status'])) { $sets[] = 'status = :st'; $params[':st'] = $b['status'] === 'draft' ? 'draft' : 'published'; }

            try {
                $pdo->prepare('UPDATE social_posts SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
            } catch (Throwable $e) {
                error_log('Update social_posts error: ' . $e->getMessage());
                apiError(500, 'Unable to update video post. Ensure database migration 017_direct_videos.sql has been applied.');
            }
            logActivity($pdo, $uid, 'update', 'social', (string) $id, 'Updated video post');
            $row = $pdo->prepare('SELECT * FROM social_posts WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            apiJson($mapPost($row->fetch()));
        }

        if ($method === 'DELETE' && $sub === null) {
            $pdo->prepare('UPDATE social_posts SET deleted_at = NOW(), updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'delete', 'social', (string) $id, 'Archived video post');
            apiJson(['ok' => true]);
        }

        if ($method === 'POST' && $sub === 'restore') {
            $pdo->prepare('UPDATE social_posts SET deleted_at = NULL, updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
            logActivity($pdo, $uid, 'restore', 'social', (string) $id, 'Restored video post');
            $row = $pdo->prepare('SELECT * FROM social_posts WHERE id = :id LIMIT 1');
            $row->execute([':id' => $id]);
            apiJson($mapPost($row->fetch()));
        }
    }

    // -------------------------------------------------------------------------
    // FAQs (Admin-editable customer questions & answers)
    // -------------------------------------------------------------------------
    if ($root === 'faqs') {
        $faqsTableReady = false;
        try {
            $pdo->query('SELECT 1 FROM `faqs` LIMIT 1');
            $faqsTableReady = true;
        } catch (Throwable) {
            try {
                $pdo->exec(
                    'CREATE TABLE IF NOT EXISTS `faqs` ('
                    . '  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,'
                    . "  `category` ENUM('timelines', 'materials', 'payment') NOT NULL DEFAULT 'timelines',"
                    . '  `question_en` VARCHAR(500) NOT NULL,'
                    . '  `question_am` VARCHAR(500) NOT NULL,'
                    . '  `answer_en` TEXT NOT NULL,'
                    . '  `answer_am` TEXT NOT NULL,'
                    . "  `highlight_en` VARCHAR(300) NOT NULL DEFAULT '',"
                    . "  `highlight_am` VARCHAR(300) NOT NULL DEFAULT '',"
                    . "  `action_type` ENUM('none', 'contact', 'materials') NOT NULL DEFAULT 'none',"
                    . '  `sort_order` INT NOT NULL DEFAULT 0,'
                    . '  `is_published` TINYINT(1) NOT NULL DEFAULT 1,'
                    . '  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,'
                    . '  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,'
                    . '  `deleted_at` TIMESTAMP NULL DEFAULT NULL,'
                    . '  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,'
                    . '  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,'
                    . '  PRIMARY KEY (`id`),'
                    . '  KEY `idx_faqs_published` (`deleted_at`, `is_published`, `sort_order`)'
                    . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
                );
                $faqsTableReady = true;
            } catch (Throwable $ddlErr) {
                error_log('FAQs table check/create failed: ' . $ddlErr->getMessage());
            }
        }

        if (!$faqsTableReady) {
            apiError(500, 'FAQ database table is missing or inaccessible. Please run database/014_faq_items.sql.');
        }

        $mapFaq = static fn (array $r): array => [
            'id'         => (string) $r['id'],
            'category'   => in_array((string) ($r['category'] ?? 'timelines'), ['timelines', 'materials', 'payment'], true)
                ? (string) $r['category']
                : 'timelines',
            'question'   => [
                'en' => (string) ($r['question_en'] ?? ''),
                'am' => (string) (($r['question_am'] ?? '') !== '' ? $r['question_am'] : ($r['question_en'] ?? '')),
            ],
            'answer'     => [
                'en' => (string) ($r['answer_en'] ?? ''),
                'am' => (string) (($r['answer_am'] ?? '') !== '' ? $r['answer_am'] : ($r['answer_en'] ?? '')),
            ],
            'highlight'  => [
                'en' => (string) ($r['highlight_en'] ?? ''),
                'am' => (string) ($r['highlight_am'] ?? ''),
            ],
            'actionType' => in_array((string) ($r['action_type'] ?? 'none'), ['none', 'contact', 'materials'], true)
                ? (string) $r['action_type']
                : 'none',
            'sortOrder'  => (int) ($r['sort_order'] ?? 0),
            'status'     => ((int) ($r['is_published'] ?? 1)) === 1 ? 'published' : 'draft',
            'createdAt'  => toIsoDate(isset($r['created_at']) ? (string) $r['created_at'] : null) ?? gmdate('c'),
            'updatedAt'  => toIsoDate(isset($r['updated_at']) ? (string) $r['updated_at'] : null) ?? gmdate('c'),
            'deletedAt'  => toIsoDate($r['deleted_at'] ?? null),
        ];

        if ($method === 'GET' && $idStr === null) {
            try {
                $where = $includeDeleted ? '' : 'WHERE deleted_at IS NULL';
                $rows = $pdo->query("SELECT * FROM faqs {$where} ORDER BY sort_order ASC, id ASC")->fetchAll();
                apiJson(array_map($mapFaq, $rows));
            } catch (Throwable $e) {
                error_log('List FAQs error: ' . $e->getMessage());
                apiError(500, 'Unable to load FAQ items.');
            }
        }

        if ($method === 'POST' && $idStr === null) {
            $b = readJsonBody();
            $cat = in_array($b['category'] ?? '', ['timelines', 'materials', 'payment'], true)
                ? (string) $b['category']
                : 'timelines';
            $actionType = in_array($b['actionType'] ?? 'none', ['none', 'contact', 'materials'], true)
                ? (string) $b['actionType']
                : 'none';
            $qEn = trim((string) ($b['question']['en'] ?? ''));
            $aEn = trim((string) ($b['answer']['en'] ?? ''));
            if ($qEn === '' || $aEn === '') {
                apiError(400, 'English question and answer are required.');
            }
            $qAm = trim((string) ($b['question']['am'] ?? ''));
            $aAm = trim((string) ($b['answer']['am'] ?? ''));

            try {
                $ins = $pdo->prepare(
                    'INSERT INTO faqs (category, question_en, question_am, answer_en, answer_am, '
                    . 'highlight_en, highlight_am, action_type, sort_order, is_published, created_by, updated_by) '
                    . 'VALUES (:cat, :qen, :qam, :aen, :aam, :hen, :ham, :act, :ord, :pub, :cby, :uby)'
                );
                $ins->execute([
                    ':cat' => $cat,
                    ':qen' => mhfTruncate($qEn, 500),
                    ':qam' => mhfTruncate($qAm !== '' ? $qAm : $qEn, 500),
                    ':aen' => $aEn,
                    ':aam' => $aAm !== '' ? $aAm : $aEn,
                    ':hen' => mhfTruncate(trim((string) ($b['highlight']['en'] ?? '')), 300),
                    ':ham' => mhfTruncate(trim((string) ($b['highlight']['am'] ?? '')), 300),
                    ':act' => $actionType,
                    ':ord' => (int) ($b['sortOrder'] ?? 0),
                    ':pub' => ($b['status'] ?? 'published') === 'draft' ? 0 : 1,
                    ':cby' => $uid,
                    ':uby' => $uid,
                ]);
                $newId = (int) $pdo->lastInsertId();
                logActivity($pdo, $uid, 'create', 'faqs', (string) $newId, 'Created FAQ item');
                $rowStmt = $pdo->prepare('SELECT * FROM faqs WHERE id = :id LIMIT 1');
                $rowStmt->execute([':id' => $newId]);
                $created = $rowStmt->fetch();
                if (!$created) {
                    apiError(500, 'FAQ item was saved but could not be reloaded.');
                }
                apiJson($mapFaq($created), 201);
            } catch (Throwable $e) {
                error_log('Create FAQ error: ' . $e->getMessage());
                apiError(500, 'Unable to save FAQ item.');
            }
        }

        $id = parseNumericId((string) $idStr);

        if ($method === 'PATCH') {
            $b = readJsonBody();
            $sets = ['updated_by = :uby'];
            $params = [':uby' => $uid, ':id' => $id];

            if (isset($b['category']) && in_array($b['category'], ['timelines', 'materials', 'payment'], true)) {
                $sets[] = 'category = :cat';
                $params[':cat'] = $b['category'];
            }
            if (isset($b['actionType']) && in_array($b['actionType'], ['none', 'contact', 'materials'], true)) {
                $sets[] = 'action_type = :act';
                $params[':act'] = $b['actionType'];
            }
            if (isset($b['question']['en'])) {
                $qEn = trim((string) $b['question']['en']);
                if ($qEn === '') {
                    apiError(400, 'English question cannot be empty.');
                }
                $sets[] = 'question_en = :qen';
                $params[':qen'] = mhfTruncate($qEn, 500);
            }
            if (isset($b['question']['am'])) {
                $sets[] = 'question_am = :qam';
                $params[':qam'] = mhfTruncate(trim((string) $b['question']['am']), 500);
            }
            if (isset($b['answer']['en'])) {
                $aEn = trim((string) $b['answer']['en']);
                if ($aEn === '') {
                    apiError(400, 'English answer cannot be empty.');
                }
                $sets[] = 'answer_en = :aen';
                $params[':aen'] = $aEn;
            }
            if (isset($b['answer']['am'])) {
                $sets[] = 'answer_am = :aam';
                $params[':aam'] = trim((string) $b['answer']['am']);
            }
            if (isset($b['highlight']['en'])) {
                $sets[] = 'highlight_en = :hen';
                $params[':hen'] = mhfTruncate(trim((string) $b['highlight']['en']), 300);
            }
            if (isset($b['highlight']['am'])) {
                $sets[] = 'highlight_am = :ham';
                $params[':ham'] = mhfTruncate(trim((string) $b['highlight']['am']), 300);
            }
            if (isset($b['sortOrder'])) {
                $sets[] = 'sort_order = :ord';
                $params[':ord'] = (int) $b['sortOrder'];
            }
            if (isset($b['status'])) {
                $sets[] = 'is_published = :pub';
                $params[':pub'] = $b['status'] === 'draft' ? 0 : 1;
            }

            try {
                $pdo->prepare('UPDATE faqs SET ' . implode(', ', $sets) . ' WHERE id = :id')->execute($params);
                logActivity($pdo, $uid, 'update', 'faqs', (string) $id, 'Updated FAQ item');
                $row = $pdo->prepare('SELECT * FROM faqs WHERE id = :id LIMIT 1');
                $row->execute([':id' => $id]);
                $found = $row->fetch();
                if (!$found) {
                    apiError(404, 'FAQ item not found.');
                }
                apiJson($mapFaq($found));
            } catch (Throwable $e) {
                error_log('Update FAQ error: ' . $e->getMessage());
                apiError(500, 'Unable to update FAQ item.');
            }
        }

        if ($method === 'DELETE' && $sub === null) {
            try {
                $pdo->prepare('UPDATE faqs SET deleted_at = NOW(), updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
                logActivity($pdo, $uid, 'delete', 'faqs', (string) $id, 'Archived FAQ item');
                apiJson(['ok' => true]);
            } catch (Throwable $e) {
                error_log('Archive FAQ error: ' . $e->getMessage());
                apiError(500, 'Unable to archive FAQ item.');
            }
        }

        if ($method === 'POST' && $sub === 'restore') {
            try {
                $pdo->prepare('UPDATE faqs SET deleted_at = NULL, updated_by = :uby WHERE id = :id')->execute([':uby' => $uid, ':id' => $id]);
                logActivity($pdo, $uid, 'restore', 'faqs', (string) $id, 'Restored FAQ item');
                $row = $pdo->prepare('SELECT * FROM faqs WHERE id = :id LIMIT 1');
                $row->execute([':id' => $id]);
                $found = $row->fetch();
                if (!$found) {
                    apiError(404, 'FAQ item not found.');
                }
                apiJson($mapFaq($found));
            } catch (Throwable $e) {
                error_log('Restore FAQ error: ' . $e->getMessage());
                apiError(500, 'Unable to restore FAQ item.');
            }
        }
    }

    // -------------------------------------------------------------------------
    // Estimator Config (Admin labor base rates + DB material formulas + multipliers)
    // -------------------------------------------------------------------------
    if ($root === 'estimator-config') {
        $estimatorTradesReady = false;
        try {
            $pdo->query('SELECT 1 FROM `estimator_trades` LIMIT 1');
            $estimatorTradesReady = true;
        } catch (Throwable) {
            try {
                $pdo->exec(
                    'CREATE TABLE IF NOT EXISTS `estimator_trades` ('
                    . '  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,'
                    . '  `trade_key` VARCHAR(100) NOT NULL,'
                    . '  `label_en` VARCHAR(160) NOT NULL,'
                    . '  `label_am` VARCHAR(160) NOT NULL,'
                    . '  `labor_min_per_day` DECIMAL(12,2) NOT NULL DEFAULT 600.00,'
                    . '  `labor_max_per_day` DECIMAL(12,2) NOT NULL DEFAULT 1000.00,'
                    . '  `base_days` INT NOT NULL DEFAULT 10,'
                    . '  `crew_size` INT NOT NULL DEFAULT 3,'
                    . '  `labor_min_per_sqm` DECIMAL(12,2) NOT NULL DEFAULT 500.00,'
                    . '  `labor_max_per_sqm` DECIMAL(12,2) NOT NULL DEFAULT 800.00,'
                    . "  `labor_billing_mode` VARCHAR(20) NOT NULL DEFAULT 'per_day',"
                    . '  `sort_order` INT NOT NULL DEFAULT 1,'
                    . '  `is_active` TINYINT(1) NOT NULL DEFAULT 1,'
                    . '  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,'
                    . '  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,'
                    . '  `deleted_at` TIMESTAMP NULL DEFAULT NULL,'
                    . '  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,'
                    . '  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,'
                    . '  PRIMARY KEY (`id`),'
                    . '  UNIQUE KEY `uk_estimator_trade_key` (`trade_key`),'
                    . '  KEY `idx_estimator_trades_active` (`deleted_at`, `is_active`, `sort_order`)'
                    . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
                );
                $estimatorTradesReady = true;
            } catch (Throwable $ddlErr) {
                error_log('Estimator trades table check/create failed: ' . $ddlErr->getMessage());
            }
        }

        if (!$estimatorTradesReady) {
            apiError(500, 'Estimator database tables are missing or inaccessible. Please run database/015_estimator_rates.sql.');
        }

        // Auto-upgrade any existing estimator_trades table missing new columns (only if permitted)
        try {
            $cols = $pdo->query('SHOW COLUMNS FROM estimator_trades')->fetchAll(PDO::FETCH_COLUMN);
            if (is_array($cols)) {
                if (!in_array('labor_min_per_day', $cols, true)) {
                    $pdo->exec('ALTER TABLE estimator_trades ADD COLUMN labor_min_per_day DECIMAL(12,2) NOT NULL DEFAULT 600.00 AFTER label_am');
                    $pdo->exec('ALTER TABLE estimator_trades ADD COLUMN labor_max_per_day DECIMAL(12,2) NOT NULL DEFAULT 1000.00 AFTER labor_min_per_day');
                    $pdo->exec('ALTER TABLE estimator_trades ADD COLUMN base_days INT NOT NULL DEFAULT 10 AFTER labor_max_per_day');
                    $pdo->exec('ALTER TABLE estimator_trades ADD COLUMN crew_size INT NOT NULL DEFAULT 3 AFTER base_days');
                }
                if (!in_array('labor_min_per_sqm', $cols, true)) {
                    $pdo->exec('ALTER TABLE estimator_trades ADD COLUMN labor_min_per_sqm DECIMAL(12,2) NOT NULL DEFAULT 500.00 AFTER crew_size');
                    $pdo->exec('ALTER TABLE estimator_trades ADD COLUMN labor_max_per_sqm DECIMAL(12,2) NOT NULL DEFAULT 800.00 AFTER labor_min_per_sqm');
                }
                if (!in_array('labor_billing_mode', $cols, true)) {
                    $pdo->exec("ALTER TABLE estimator_trades ADD COLUMN labor_billing_mode VARCHAR(20) NOT NULL DEFAULT 'per_day' AFTER labor_max_per_sqm");
                }
            }
        } catch (Throwable $colErr) {
            error_log('Estimator column check/upgrade skipped: ' . $colErr->getMessage());
        }

        $estimatorMaterialsReady = false;
        try {
            $pdo->query('SELECT 1 FROM `estimator_trade_materials` LIMIT 1');
            $estimatorMaterialsReady = true;
        } catch (Throwable) {
            try {
                $pdo->exec(
                    'CREATE TABLE IF NOT EXISTS `estimator_trade_materials` ('
                    . '  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,'
                    . '  `estimator_trade_id` BIGINT UNSIGNED NOT NULL,'
                    . '  `material_id` BIGINT UNSIGNED NULL DEFAULT NULL,'
                    . "  `category_fallback` VARCHAR(40) NOT NULL DEFAULT 'cement',"
                    . '  `units_per_sqm` DECIMAL(10,4) NOT NULL DEFAULT 1.0000,'
                    . '  `sort_order` INT NOT NULL DEFAULT 1,'
                    . '  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,'
                    . '  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,'
                    . '  PRIMARY KEY (`id`),'
                    . '  KEY `idx_etm_trade` (`estimator_trade_id`, `sort_order`),'
                    . '  KEY `idx_etm_material` (`material_id`),'
                    . '  CONSTRAINT `fk_etm_trade` FOREIGN KEY (`estimator_trade_id`) REFERENCES `estimator_trades` (`id`) ON DELETE CASCADE,'
                    . '  CONSTRAINT `fk_etm_material` FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`) ON DELETE SET NULL'
                    . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
                );
                $estimatorMaterialsReady = true;
            } catch (Throwable $ddlErr) {
                error_log('Estimator trade materials table check/create failed: ' . $ddlErr->getMessage());
            }
        }

        if (!$estimatorMaterialsReady) {
            apiError(500, 'Estimator trade materials table is missing or inaccessible. Please run database/015_estimator_rates.sql.');
        }

        $estimatorItemsReady = false;
        try {
            $pdo->query('SELECT 1 FROM `estimator_trade_items` LIMIT 1');
            $estimatorItemsReady = true;
        } catch (Throwable) {
            try {
                $pdo->exec(
                    'CREATE TABLE IF NOT EXISTS `estimator_trade_items` ('
                    . '  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,'
                    . '  `estimator_trade_id` BIGINT UNSIGNED NOT NULL,'
                    . '  `item_key` VARCHAR(100) NOT NULL,'
                    . "  `section_code` VARCHAR(20) NOT NULL DEFAULT '',"
                    . '  `label_en` VARCHAR(191) NOT NULL,'
                    . '  `label_am` VARCHAR(191) NOT NULL,'
                    . "  `unit_type` VARCHAR(20) NOT NULL DEFAULT 'sqm',"
                    . '  `default_qty_per_100_sqm` DECIMAL(10,2) NOT NULL DEFAULT 100.00,'
                    . '  `min_qty` DECIMAL(10,2) NOT NULL DEFAULT 1.00,'
                    . "  `pricing_mode` VARCHAR(24) NOT NULL DEFAULT 'etb_range',"
                    . '  `material_min_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
                    . '  `material_max_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
                    . '  `labor_min_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
                    . '  `labor_max_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,'
                    . '  `variants_json` LONGTEXT NULL,'
                    . '  `quality_notes_en` VARCHAR(500) NULL DEFAULT NULL,'
                    . '  `quality_notes_am` VARCHAR(500) NULL DEFAULT NULL,'
                    . '  `sort_order` INT NOT NULL DEFAULT 1,'
                    . '  `is_active` TINYINT(1) NOT NULL DEFAULT 1,'
                    . '  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,'
                    . '  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,'
                    . '  PRIMARY KEY (`id`),'
                    . '  UNIQUE KEY `uk_eti_trade_item` (`estimator_trade_id`, `item_key`),'
                    . '  KEY `idx_eti_trade_sort` (`estimator_trade_id`, `sort_order`),'
                    . '  CONSTRAINT `fk_eti_trade` FOREIGN KEY (`estimator_trade_id`) REFERENCES `estimator_trades` (`id`) ON DELETE CASCADE'
                    . ') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci'
                );
                $estimatorItemsReady = true;
            } catch (Throwable $ddlErr) {
                error_log('Estimator trade items table check/create failed: ' . $ddlErr->getMessage());
            }
        }

        $seedEstimatorIfEmpty = static function () use ($pdo, $estimatorItemsReady): void {
            $activeKeys = $pdo->query('SELECT trade_key FROM estimator_trades WHERE deleted_at IS NULL')->fetchAll(PDO::FETCH_COLUMN);
            $itemCount = $estimatorItemsReady
                ? (int) $pdo->query('SELECT COUNT(*) FROM estimator_trade_items')->fetchColumn()
                : 0;

            $legacyKeys = [
                'Cornice & Gypsum Works',
                'Painting & Decorative Works',
                'Floor & Wall Tiling',
                'Electrical & Lighting',
                'Plumbing & Water Line',
                'Aluminum & Metal Works',
            ];
            $onlyLegacyActive = !empty($activeKeys) && empty(array_diff($activeKeys, $legacyKeys));

            if (!empty($activeKeys) && ($itemCount > 0 || !$onlyLegacyActive)) {
                return;
            }

            if ($onlyLegacyActive) {
                $pdo->exec(
                    "UPDATE estimator_trades SET deleted_at = NOW(), is_active = 0 WHERE trade_key IN ("
                    . "'Cornice & Gypsum Works','Painting & Decorative Works','Floor & Wall Tiling',"
                    . "'Electrical & Lighting','Plumbing & Water Line','Aluminum & Metal Works')"
                );
            }

            $defaults = [
                [
                    'gypsum-board', 'Gypsum Board', 'ጂፕሰም ቦርድ', 600.0, 1000.0, 9, 4, 550.0, 850.0, 'per_sqm', 1,
                    [['gypsum', 0.38], ['gypsum', 0.85]],
                    [
                        ['gypsum-china-board', '1', 'Gypsum Board (China Board)', 'ጂፕሰም ቦርድ (የቻይና ቦርድ)', 'sqm', 100, 1, 'etb_range', 1050, 1450, 600, 850, null, null, null, 1],
                        ['gypsum-local-board', '1.1', 'Gypsum Board (Local Board)', 'ጂፕሰም ቦርድ (የሀገር ውስጥ ቦርድ)', 'sqm', 100, 1, 'etb_range', 780, 1100, 550, 800, null, null, null, 2],
                        ['gypsum-frame', '1.2', 'Gypsum Frame (ፍሬም)', 'የጂፕሰም ፍሬም (ፍሬም)', 'meter', 90, 1, 'etb_range', 350, 550, 250, 450, null, null, null, 3],
                    ],
                ],
                [
                    'gypsum-chack', 'Gypsum Chack (Wall & Cornice)', 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)', 600.0, 1000.0, 7, 3, 320.0, 520.0, 'per_sqm', 2,
                    [['gypsum', 0.22]],
                    [
                        ['gypsum-chack-wall-cornice', '2', 'Gypsum Chack (Wall & Cornice)', 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)', 'sqm', 120, 1, 'etb_range', 260, 420, 320, 520, null, null, null, 1],
                    ],
                ],
                [
                    'ceramic-skirting', 'Ceramic Works with Skirting', 'የሴራሚክ እና ስከርቲንግ ሥራ', 600.0, 1000.0, 12, 4, 700.0, 1100.0, 'per_sqm', 3,
                    [['tiles', 1.05], ['cement', 0.22], ['cement', 0.14]],
                    [
                        [
                            'ceramic-with-skirting', '3', 'Ceramic Works with Skirting', 'የሴራሚክ እና ስከርቲንግ ንጣፍ', 'sqm', 100, 1, 'etb_range', 1400, 2100, 700, 1050,
                            [
                                ['id' => 'local-ceramic', 'labelEn' => 'Local Ceramic', 'labelAm' => 'የሀገር ውስጥ ሴራሚክ', 'materialMinOverride' => 1400, 'materialMaxOverride' => 2100, 'laborMinOverride' => 700, 'laborMaxOverride' => 1050],
                                ['id' => 'indian-ceramic', 'labelEn' => 'Indian Ceramic', 'labelAm' => 'የህንድ ሴራሚክ', 'materialMinOverride' => 2200, 'materialMaxOverride' => 3400, 'laborMinOverride' => 750, 'laborMaxOverride' => 1100],
                                ['id' => 'china-ceramic', 'labelEn' => 'China Ceramic', 'labelAm' => 'የቻይና ሴራሚክ', 'materialMinOverride' => 2500, 'materialMaxOverride' => 4200, 'laborMinOverride' => 800, 'laborMaxOverride' => 1150],
                            ],
                            null, null, 1,
                        ],
                    ],
                ],
                [
                    'electrical-fitting', 'Electrical Installation & Fitting', 'የኤሌክትሪክ ዝርጋታ እና ገጠማ', 600.0, 1000.0, 9, 3, 450.0, 700.0, 'per_day', 4,
                    [['electrical', 0.025], ['electrical', 0.30]],
                    [
                        ['wire-installation-points', '4.1', 'Wire Installation (Socket, Switch & Lighting)', 'የሽቦ ዝርጋታ (ሶኬት፣ ስዊች እና መብራት)', 'point', 32, 1, 'etb_range', 650, 1100, 450, 750, null, null, null, 1],
                        ['gypsum-magnetic-light', '4.2', 'Gypsum Magnetic Light', 'ማግኔቲክ መብራት (ለጂፕሰም ቦርድ)', 'meter', 18, 1, 'etb_range', 1800, 3200, 450, 700, null, null, null, 2],
                        ['gypsum-aluminium-light', '4.2', 'Gypsum Aluminium Profile Light', 'አልሙኒየም ፕሮፋይል መብራት', 'meter', 22, 1, 'etb_range', 1100, 2000, 350, 600, null, null, null, 3],
                        ['gypsum-spot-light', '4.2', 'Spot Light (Single)', 'ነጠላ ስፖት ላይት', 'point', 24, 1, 'etb_range', 550, 1150, 250, 450, null, null, null, 4],
                        ['gypsum-shadow-light', '4.2', 'Shadow Light (Concealed Cove)', 'ሻዶው መብራት (የተደበቀ)', 'meter', 28, 1, 'etb_range', 750, 1450, 300, 550, null, null, null, 5],
                        ['main-lighting-socket-breaker', '4.3', 'Main Light, Socket, Switch & Breaker Fitting', 'ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር ገጠማ', 'set', 1, 1, 'quality_quote', 0, 0, 0, 0, null, 'Depends on Material Quality (chandeliers, sockets, switches & breaker brand selection)', 'በሚመረጠው የእቃ ጥራት (ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር) ይወሰናል', 6],
                    ],
                ],
                [
                    'sanitary-work', 'Sanitary Work (Plumbing & Fitting)', 'ሳኒተሪ (ቧንቧ ሥራ)', 600.0, 1000.0, 8, 3, 420.0, 650.0, 'per_day', 5,
                    [['plumbing', 0.28], ['plumbing', 0.02]],
                    [
                        ['ppr-line-installation', '5.1', 'PPR Water Line Installation', 'የPPR ቧንቧ መስመር ዝርጋታ', 'meter', 45, 1, 'etb_range', 600, 1100, 450, 750, null, null, null, 1],
                        ['sanitary-fixture-fitting', '5.2', 'Sanitary Fitting (WC, HW, FD, Shower & Accessories)', 'የሳኒተሪ እቃዎች ገጠማ (WC, HW, FD, ሻወር እና መለዋወጫዎች)', 'set', 2, 1, 'quality_quote', 0, 0, 0, 0, null, 'Depends on Material Quality (WC, Hand Washbasin, Floor Drain, Shower & Accessories)', 'በሚመረጠው የሳኒተሪ እቃ ጥራት (WC፣ መታጠቢያ፣ ሻወር እና መለዋወጫዎች) ይወሰናል', 2],
                    ],
                ],
                [
                    'aluminium-window-door', 'Aluminium Window & Door', 'የአልሙኒየም መስኮት እና በር', 600.0, 1000.0, 8, 3, 1800.0, 2800.0, 'per_sqm', 6,
                    [['hardware', 0.12]],
                    [
                        [
                            'aluminium-window-door-work', '6', 'Aluminium Window & Door', 'የአልሙኒየም መስኮት እና በር', 'sqm', 22, 1, 'etb_range', 7200, 9500, 1800, 2600,
                            [
                                ['id' => 'silver', 'labelEn' => 'Silver Profile', 'labelAm' => 'ሲልቨር አልሙኒየም', 'materialMinOverride' => 7200, 'materialMaxOverride' => 9500, 'laborMinOverride' => 1800, 'laborMaxOverride' => 2600],
                                ['id' => 'black', 'labelEn' => 'Black Profile', 'labelAm' => 'ጥቁር አልሙኒየም', 'materialMinOverride' => 8400, 'materialMaxOverride' => 11200, 'laborMinOverride' => 2000, 'laborMaxOverride' => 2800],
                                ['id' => 'brown', 'labelEn' => 'Brown Profile', 'labelAm' => 'ቡናማ አልሙኒየም', 'materialMinOverride' => 8000, 'materialMaxOverride' => 10600, 'laborMinOverride' => 1900, 'laborMaxOverride' => 2700],
                            ],
                            null, null, 1,
                        ],
                    ],
                ],
                [
                    'internal-painting', 'Internal Painting', 'የውስጥ ቀለም ሥራ', 600.0, 1000.0, 8, 3, 240.0, 420.0, 'per_sqm', 7,
                    [['paint', 0.05], ['paint', 0.09]],
                    [
                        [
                            'internal-painting-work', '7', 'Internal Wall & Ceiling Painting', 'የውስጥ ግድግዳ እና ጣሪያ ቀለም', 'sqm', 280, 1, 'etb_range', 480, 780, 260, 420,
                            [
                                ['id' => 'jotun', 'labelEn' => 'Jotun', 'labelAm' => 'ጆቱን (Jotun)', 'materialMinOverride' => 480, 'materialMaxOverride' => 780, 'laborMinOverride' => 260, 'laborMaxOverride' => 420],
                                ['id' => 'silcot', 'labelEn' => 'SILCOT', 'labelAm' => 'ሲልኮት (SILCOT)', 'materialMinOverride' => 440, 'materialMaxOverride' => 720, 'laborMinOverride' => 250, 'laborMaxOverride' => 400],
                                ['id' => 'local', 'labelEn' => 'Local Product', 'labelAm' => 'የሀገር ውስጥ ቀለም', 'materialMinOverride' => 240, 'materialMaxOverride' => 420, 'laborMinOverride' => 220, 'laborMaxOverride' => 360],
                            ],
                            null, null, 1,
                        ],
                    ],
                ],
                [
                    'external-painting', 'External Painting', 'የውጭ ቀለም ሥራ', 600.0, 1000.0, 9, 3, 350.0, 620.0, 'per_sqm', 8,
                    [['paint', 0.06]],
                    [
                        [
                            'external-painting-work', '8', 'External Facade Painting', 'የውጭ ግድግዳ ቀለም', 'sqm', 160, 1, 'etb_range', 620, 950, 350, 550,
                            [
                                ['id' => 'jotun-ext', 'labelEn' => 'Jotun Exterior', 'labelAm' => 'ጆቱን (Jotun)', 'materialMinOverride' => 620, 'materialMaxOverride' => 950, 'laborMinOverride' => 350, 'laborMaxOverride' => 550],
                                ['id' => 'contextra', 'labelEn' => 'Contextra', 'labelAm' => 'ኮንቴክስትራ (Contextra)', 'materialMinOverride' => 680, 'materialMaxOverride' => 1050, 'laborMinOverride' => 380, 'laborMaxOverride' => 580],
                                ['id' => 'quartz', 'labelEn' => 'Quartz', 'labelAm' => 'ኳርትዝ (Quartz)', 'materialMinOverride' => 750, 'materialMaxOverride' => 1200, 'laborMinOverride' => 420, 'laborMaxOverride' => 650],
                            ],
                            null, null, 1,
                        ],
                    ],
                ],
                [
                    'special-painting', 'Special Decorative Painting', 'ልዩ ዲኮሬቲቭ ቀለም', 600.0, 1000.0, 6, 2, 650.0, 1250.0, 'per_sqm', 9,
                    [['paint', 0.05]],
                    [
                        [
                            'special-painting-work', '9', 'Special Decorative Painting', 'ልዩ ዲኮሬቲቭ ቀለም', 'sqm', 45, 1, 'etb_range', 1250, 1950, 650, 980,
                            [
                                ['id' => 'silcot-turkey', 'labelEn' => 'SILCOT (Turkey)', 'labelAm' => 'ሲልኮት ቱርክ (SILCOT Turkey)', 'materialMinOverride' => 1250, 'materialMaxOverride' => 1950, 'laborMinOverride' => 650, 'laborMaxOverride' => 980],
                                ['id' => 'adolis-italy', 'labelEn' => 'ADOLIS (Italy)', 'labelAm' => 'አዶሊስ ጣሊያን (ADOLIS Italy)', 'materialMinOverride' => 1650, 'materialMaxOverride' => 2650, 'laborMinOverride' => 800, 'laborMaxOverride' => 1250],
                            ],
                            null, null, 1,
                        ],
                    ],
                ],
                [
                    'other-decoration', 'Other Decoration Work', 'ሌሎች የማስዋቢያ ሥራዎች', 600.0, 1000.0, 5, 2, 0.0, 0.0, 'per_day', 10,
                    [['wood', 0.05]],
                    [
                        ['other-decoration-work', '10', 'Other Decoration Work (Custom Design & Features)', 'ሌሎች የማስዋቢያ ሥራዎች', 'quote', 1, 1, 'quality_quote', 0, 0, 0, 0, null, 'Depends on custom design, CNC/timber cladding, TV wall panels & material quality', 'በተመረጠው ዲዛይን፣ የእንጨት/ብረት ማስዋቢያ እና የእቃ ጥራት መሰረት ዋጋው ይወሰናል', 1],
                    ],
                ],
            ];

            $tStmt = $pdo->prepare(
                'INSERT INTO estimator_trades (trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, sort_order, is_active, deleted_at) '
                . 'VALUES (:tk, :len, :lam, :lmin_d, :lmax_d, :bd, :cs, :lmin_s, :lmax_s, :lbm, :ord, 1, NULL) '
                . 'ON DUPLICATE KEY UPDATE label_en = VALUES(label_en), label_am = VALUES(label_am), sort_order = VALUES(sort_order), is_active = 1, deleted_at = NULL, id = LAST_INSERT_ID(id)'
            );
            $findMat = $pdo->prepare(
                'SELECT m.id FROM materials m INNER JOIN material_categories mc ON mc.id = m.category_id '
                . 'WHERE m.deleted_at IS NULL AND mc.slug = :slug ORDER BY m.id ASC LIMIT 1 OFFSET :off'
            );
            $delRecipes = $pdo->prepare('DELETE FROM estimator_trade_materials WHERE estimator_trade_id = :tid');
            $rStmt = $pdo->prepare(
                'INSERT INTO estimator_trade_materials (estimator_trade_id, material_id, category_fallback, units_per_sqm, sort_order) '
                . 'VALUES (:tid, :mid, :cat, :ups, :ord)'
            );
            $delItems = $estimatorItemsReady
                ? $pdo->prepare('DELETE FROM estimator_trade_items WHERE estimator_trade_id = :tid')
                : null;
            $iStmt = $estimatorItemsReady
                ? $pdo->prepare(
                    'INSERT INTO estimator_trade_items (estimator_trade_id, item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active) '
                    . 'VALUES (:tid, :ik, :sc, :len, :lam, :ut, :dq, :mq, :pm, :mmin, :mmax, :lmin, :lmax, :vj, :qen, :qam, :ord, 1)'
                )
                : null;

            foreach ($defaults as [$tKey, $lEn, $lAm, $lMinD, $lMaxD, $bd, $cs, $lMinS, $lMaxS, $lbm, $ord, $recipes, $items]) {
                $tStmt->execute([
                    ':tk'     => $tKey,
                    ':len'    => $lEn,
                    ':lam'    => $lAm,
                    ':lmin_d' => $lMinD,
                    ':lmax_d' => $lMaxD,
                    ':bd'     => $bd,
                    ':cs'     => $cs,
                    ':lmin_s' => $lMinS,
                    ':lmax_s' => $lMaxS,
                    ':lbm'    => $lbm,
                    ':ord'    => $ord,
                ]);
                $tid = (int) $pdo->lastInsertId();
                $delRecipes->execute([':tid' => $tid]);
                $catCounts = [];
                foreach ($recipes as $rIdx => [$catSlug, $ups]) {
                    $offset = $catCounts[$catSlug] ?? 0;
                    $catCounts[$catSlug] = $offset + 1;
                    $findMat->bindValue(':slug', $catSlug, PDO::PARAM_STR);
                    $findMat->bindValue(':off', $offset, PDO::PARAM_INT);
                    $findMat->execute();
                    $matId = $findMat->fetchColumn();
                    $rStmt->execute([
                        ':tid' => $tid,
                        ':mid' => $matId !== false ? (int) $matId : null,
                        ':cat' => $catSlug,
                        ':ups' => $ups,
                        ':ord' => $rIdx + 1,
                    ]);
                }

                if ($delItems !== null && $iStmt !== null) {
                    $delItems->execute([':tid' => $tid]);
                    foreach ($items as [$ik, $sc, $iEn, $iAm, $ut, $dq, $mq, $pm, $mMin, $mMax, $lMin, $lMax, $vars, $qEn, $qAm, $iOrd]) {
                        $iStmt->execute([
                            ':tid'  => $tid,
                            ':ik'   => $ik,
                            ':sc'   => $sc,
                            ':len'  => $iEn,
                            ':lam'  => $iAm,
                            ':ut'   => $ut,
                            ':dq'   => $dq,
                            ':mq'   => $mq,
                            ':pm'   => $pm,
                            ':mmin' => $mMin,
                            ':mmax' => $mMax,
                            ':lmin' => $lMin,
                            ':lmax' => $lMax,
                            ':vj'   => is_array($vars) ? json_encode($vars, JSON_UNESCAPED_UNICODE) : null,
                            ':qen'  => $qEn,
                            ':qam'  => $qAm,
                            ':ord'  => $iOrd,
                        ]);
                    }
                }
            }
        };

        $readFullEstimatorConfig = static function () use ($pdo, $estimatorItemsReady): array {
            $tradeRows = $pdo->query(
                'SELECT id, trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, '
                . 'base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, '
                . 'sort_order, is_active, updated_at '
                . 'FROM estimator_trades WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC'
            )->fetchAll();

            $recStmt = $pdo->prepare(
                'SELECT etm.material_id, etm.category_fallback, etm.units_per_sqm, '
                . 'm.name_en AS material_name_en, m.name_am AS material_name_am '
                . 'FROM estimator_trade_materials etm '
                . 'LEFT JOIN materials m ON m.id = etm.material_id AND m.deleted_at IS NULL '
                . 'WHERE etm.estimator_trade_id = :tid ORDER BY etm.sort_order ASC, etm.id ASC'
            );

            $itemStmt = $estimatorItemsReady
                ? $pdo->prepare(
                    'SELECT item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, '
                    . 'min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, '
                    . 'labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, '
                    . 'quality_notes_am, sort_order, is_active '
                    . 'FROM estimator_trade_items WHERE estimator_trade_id = :tid ORDER BY sort_order ASC, id ASC'
                )
                : null;

            $latestUpdate = null;
            $trades = [];
            foreach ($tradeRows as $idx => $r) {
                $tid = (int) $r['id'];
                if ($latestUpdate === null || strcmp((string) $r['updated_at'], $latestUpdate) > 0) {
                    $latestUpdate = (string) $r['updated_at'];
                }
                $recStmt->execute([':tid' => $tid]);
                $materials = [];
                foreach ($recStmt->fetchAll() as $mr) {
                    $materials[] = [
                        'materialId'       => $mr['material_id'] !== null ? (string) $mr['material_id'] : '',
                        'categoryFallback' => (string) ($mr['category_fallback'] ?? 'cement'),
                        'unitsPerSqm'      => (float) $mr['units_per_sqm'],
                        'labelEn'          => (string) ($mr['material_name_en'] ?? ''),
                        'labelAm'          => (string) (($mr['material_name_am'] ?? '') !== '' ? $mr['material_name_am'] : ($mr['material_name_en'] ?? '')),
                    ];
                }

                $items = [];
                if ($itemStmt !== null) {
                    $itemStmt->execute([':tid' => $tid]);
                    foreach ($itemStmt->fetchAll() as $itemIdx => $it) {
                        $variants = null;
                        if (!empty($it['variants_json'])) {
                            $decodedVar = json_decode((string) $it['variants_json'], true);
                            if (is_array($decodedVar) && !empty($decodedVar)) {
                                $variants = $decodedVar;
                            }
                        }
                        $itemPayload = [
                            'id'                 => (string) $it['item_key'],
                            'sectionCode'        => (string) ($it['section_code'] ?? ''),
                            'labelEn'            => (string) $it['label_en'],
                            'labelAm'            => (string) (($it['label_am'] ?? '') !== '' ? $it['label_am'] : $it['label_en']),
                            'unitType'           => (string) ($it['unit_type'] ?? 'sqm'),
                            'defaultQtyPer100Sqm' => (float) ($it['default_qty_per_100_sqm'] ?? 0),
                            'minQty'             => max(1, (int) round((float) ($it['min_qty'] ?? 1))),
                            'pricingMode'        => ((string) ($it['pricing_mode'] ?? 'etb_range')) === 'quality_quote' ? 'quality_quote' : 'etb_range',
                            'materialMinPerUnit' => (float) ($it['material_min_per_unit'] ?? 0),
                            'materialMaxPerUnit' => (float) ($it['material_max_per_unit'] ?? 0),
                            'laborMinPerUnit'    => (float) ($it['labor_min_per_unit'] ?? 0),
                            'laborMaxPerUnit'    => (float) ($it['labor_max_per_unit'] ?? 0),
                            'sortOrder'          => (int) ($it['sort_order'] ?? ($itemIdx + 1)),
                            'active'             => ((int) ($it['is_active'] ?? 1)) === 1,
                        ];
                        if ($variants !== null) {
                            $itemPayload['variants'] = $variants;
                        }
                        if (!empty($it['quality_notes_en'])) {
                            $itemPayload['qualityNotesEn'] = (string) $it['quality_notes_en'];
                        }
                        if (!empty($it['quality_notes_am'])) {
                            $itemPayload['qualityNotesAm'] = (string) $it['quality_notes_am'];
                        }
                        $items[] = $itemPayload;
                    }
                }

                $billingMode = (string) ($r['labor_billing_mode'] ?? 'per_day');
                if ($billingMode !== 'per_sqm' && $billingMode !== 'per_day') {
                    $billingMode = 'per_day';
                }
                $sortOrder = max(1, (int) ($r['sort_order'] ?? ($idx + 1)));
                $trades[] = [
                    'id'               => (string) $r['trade_key'],
                    'numberCode'       => str_pad((string) $sortOrder, 2, '0', STR_PAD_LEFT),
                    'labelEn'          => (string) $r['label_en'],
                    'labelAm'          => (string) (($r['label_am'] ?? '') !== '' ? $r['label_am'] : $r['label_en']),
                    'laborMinPerDay'   => (float) $r['labor_min_per_day'],
                    'laborMaxPerDay'   => (float) $r['labor_max_per_day'],
                    'baseDays'         => max(1, (int) $r['base_days']),
                    'crewSize'         => max(1, (int) $r['crew_size']),
                    'laborMinPerSqm'   => (float) $r['labor_min_per_sqm'],
                    'laborMaxPerSqm'   => (float) $r['labor_max_per_sqm'],
                    'laborBillingMode' => $billingMode,
                    'active'           => ((int) $r['is_active']) === 1,
                    'sortOrder'        => (int) $r['sort_order'],
                    'materials'        => $materials,
                    'items'            => $items,
                ];
            }

            $propMultipliers = defaultPublicPropertyMultipliers();
            $tierMultipliers = defaultPublicTierMultipliers();
            $sStmt = $pdo->prepare(
                'SELECT setting_key, setting_value FROM settings '
                . "WHERE deleted_at IS NULL AND setting_key IN ('estimator_property_multipliers', 'estimator_tier_multipliers')"
            );
            $sStmt->execute();
            foreach ($sStmt->fetchAll() as $sr) {
                $decoded = json_decode((string) ($sr['setting_value'] ?? ''), true);
                if (!is_array($decoded) || empty($decoded)) {
                    continue;
                }
                if ($sr['setting_key'] === 'estimator_property_multipliers') {
                    $propMultipliers = $decoded;
                } elseif ($sr['setting_key'] === 'estimator_tier_multipliers') {
                    $tierMultipliers = $decoded;
                }
            }

            return [
                'trades'              => $trades,
                'propertyMultipliers' => $propMultipliers,
                'tierMultipliers'     => $tierMultipliers,
                'updatedAt'           => toIsoDate($latestUpdate) ?? gmdate('c'),
            ];
        };

        if ($method === 'GET' && $idStr === null) {
            try {
                $seedEstimatorIfEmpty();
                apiJson($readFullEstimatorConfig());
            } catch (Throwable $e) {
                error_log('Estimator config read/seed error: ' . $e->getMessage());
                apiError(500, 'Unable to load estimator configuration.');
            }
        }

        if ($method === 'PUT' && $idStr === null) {
            $b = readJsonBody();
            $tradesInput = is_array($b['trades'] ?? null) ? $b['trades'] : [];
            if (empty($tradesInput)) {
                apiError(400, 'At least one estimator trade configuration is required.');
            }

            $validMatStmt = $pdo->prepare(
                'SELECT m.id, mc.slug AS category_slug FROM materials m '
                . 'INNER JOIN material_categories mc ON mc.id = m.category_id '
                . 'WHERE m.id = :id AND m.deleted_at IS NULL LIMIT 1'
            );

            $validUnits = ['sqm', 'meter', 'point', 'set', 'quote'];

            $pdo->beginTransaction();
            try {
                $upsertTrade = $pdo->prepare(
                    'INSERT INTO estimator_trades (trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, '
                    . 'base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, sort_order, is_active, deleted_at, created_by, updated_by) '
                    . 'VALUES (:tk, :len, :lam, :lmin_d, :lmax_d, :bd, :cs, :lmin_s, :lmax_s, :lbm, :ord, :act, NULL, :cby, :uby) '
                    . 'ON DUPLICATE KEY UPDATE '
                    . 'label_en = VALUES(label_en), label_am = VALUES(label_am), '
                    . 'labor_min_per_day = VALUES(labor_min_per_day), labor_max_per_day = VALUES(labor_max_per_day), '
                    . 'base_days = VALUES(base_days), crew_size = VALUES(crew_size), '
                    . 'labor_min_per_sqm = VALUES(labor_min_per_sqm), labor_max_per_sqm = VALUES(labor_max_per_sqm), '
                    . 'labor_billing_mode = VALUES(labor_billing_mode), sort_order = VALUES(sort_order), '
                    . 'is_active = VALUES(is_active), deleted_at = NULL, updated_by = VALUES(updated_by)'
                );
                $findTradeId = $pdo->prepare('SELECT id FROM estimator_trades WHERE trade_key = :tk LIMIT 1');
                $delRecipes = $pdo->prepare('DELETE FROM estimator_trade_materials WHERE estimator_trade_id = :tid');
                $insRecipe = $pdo->prepare(
                    'INSERT INTO estimator_trade_materials (estimator_trade_id, material_id, category_fallback, units_per_sqm, sort_order) '
                    . 'VALUES (:tid, :mid, :cat, :ups, :ord)'
                );
                $delItems = $estimatorItemsReady
                    ? $pdo->prepare('DELETE FROM estimator_trade_items WHERE estimator_trade_id = :tid')
                    : null;
                $insItem = $estimatorItemsReady
                    ? $pdo->prepare(
                        'INSERT INTO estimator_trade_items (estimator_trade_id, item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, quality_notes_am, sort_order, is_active) '
                        . 'VALUES (:tid, :ik, :sc, :len, :lam, :ut, :dq, :mq, :pm, :mmin, :mmax, :lmin, :lmax, :vj, :qen, :qam, :ord, :act)'
                    )
                    : null;

                $savedTradeKeys = [];

                foreach (array_values($tradesInput) as $idx => $t) {
                    $tradeKey = trim((string) ($t['id'] ?? ''));
                    $labelEn = trim((string) ($t['labelEn'] ?? $tradeKey));
                    $labelAm = trim((string) ($t['labelAm'] ?? $labelEn));
                    if ($tradeKey === '' || $labelEn === '') {
                        throw new RuntimeException('Every estimator trade must have an ID and English label.');
                    }
                    $truncatedKey = mhfTruncate($tradeKey, 100);
                    $savedTradeKeys[] = $truncatedKey;

                    $lMinD = max(0.0, (float) ($t['laborMinPerDay'] ?? 600));
                    $lMaxD = max($lMinD, (float) ($t['laborMaxPerDay'] ?? max($lMinD, 1000)));
                    $baseDays = max(1, min(365, (int) ($t['baseDays'] ?? 10)));
                    $crewSize = max(1, min(50, (int) ($t['crewSize'] ?? 3)));
                    $lMinS = max(0.0, (float) ($t['laborMinPerSqm'] ?? 500));
                    $lMaxS = max($lMinS, (float) ($t['laborMaxPerSqm'] ?? max($lMinS, 800)));
                    $lbm = ((string) ($t['laborBillingMode'] ?? 'per_day')) === 'per_sqm' ? 'per_sqm' : 'per_day';
                    $sortOrder = isset($t['sortOrder']) ? (int) $t['sortOrder'] : ($idx + 1);
                    $isActive = array_key_exists('active', $t) ? (!empty($t['active']) ? 1 : 0) : 1;

                    $upsertTrade->execute([
                        ':tk'     => $truncatedKey,
                        ':len'    => mhfTruncate($labelEn, 160),
                        ':lam'    => mhfTruncate($labelAm !== '' ? $labelAm : $labelEn, 160),
                        ':lmin_d' => $lMinD,
                        ':lmax_d' => $lMaxD,
                        ':bd'     => $baseDays,
                        ':cs'     => $crewSize,
                        ':lmin_s' => $lMinS,
                        ':lmax_s' => $lMaxS,
                        ':lbm'    => $lbm,
                        ':ord'    => $sortOrder,
                        ':act'    => $isActive,
                        ':cby'    => $uid,
                        ':uby'    => $uid,
                    ]);

                    $findTradeId->execute([':tk' => $truncatedKey]);
                    $tid = (int) $findTradeId->fetchColumn();
                    $delRecipes->execute([':tid' => $tid]);

                    $recipes = is_array($t['materials'] ?? null) ? $t['materials'] : [];
                    foreach (array_values($recipes) as $rIdx => $rec) {
                        $ups = (float) ($rec['unitsPerSqm'] ?? 0);
                        if ($ups <= 0) {
                            continue;
                        }
                        $rawMatId = trim((string) ($rec['materialId'] ?? ''));
                        $matId = null;
                        $catFallback = strtolower(trim((string) ($rec['categoryFallback'] ?? 'cement')));
                        if (!in_array($catFallback, ['cement', 'tiles', 'paint', 'gypsum', 'electrical', 'plumbing', 'wood', 'hardware'], true)) {
                            $catFallback = 'cement';
                        }
                        if ($rawMatId !== '' && ctype_digit($rawMatId)) {
                            $validMatStmt->execute([':id' => (int) $rawMatId]);
                            $matRow = $validMatStmt->fetch();
                            if ($matRow) {
                                $matId = (int) $matRow['id'];
                                $catFallback = (string) $matRow['category_slug'];
                            }
                        }
                        $insRecipe->execute([
                            ':tid' => $tid,
                            ':mid' => $matId,
                            ':cat' => $catFallback,
                            ':ups' => $ups,
                            ':ord' => $rIdx + 1,
                        ]);
                    }

                    if ($delItems !== null && $insItem !== null && is_array($t['items'] ?? null)) {
                        $delItems->execute([':tid' => $tid]);
                        $seenItemKeys = [];
                        foreach (array_values($t['items']) as $iIdx => $it) {
                            if (!is_array($it)) {
                                continue;
                            }
                            $rawItemKey = mhfTruncate(trim((string) ($it['id'] ?? ('item-' . ($iIdx + 1)))), 100);
                            $itemEn = mhfTruncate(trim((string) ($it['labelEn'] ?? $rawItemKey)), 191);
                            if ($rawItemKey === '' || $itemEn === '' || isset($seenItemKeys[$rawItemKey])) {
                                continue;
                            }
                            $seenItemKeys[$rawItemKey] = true;
                            $itemAm = mhfTruncate(trim((string) ($it['labelAm'] ?? $itemEn)), 191);
                            if ($itemAm === '') {
                                $itemAm = $itemEn;
                            }
                            $secCode = mhfTruncate(trim((string) ($it['sectionCode'] ?? '')), 20);
                            $utRaw = (string) ($it['unitType'] ?? 'sqm');
                            $ut = in_array($utRaw, $validUnits, true) ? $utRaw : 'sqm';
                            $defQty = max(0.0, (float) ($it['defaultQtyPer100Sqm'] ?? 100));
                            $minQty = max(1.0, (float) ($it['minQty'] ?? 1));
                            $pm = ((string) ($it['pricingMode'] ?? 'etb_range')) === 'quality_quote' ? 'quality_quote' : 'etb_range';
                            $mMin = max(0.0, (float) ($it['materialMinPerUnit'] ?? 0));
                            $mMax = max($mMin, (float) ($it['materialMaxPerUnit'] ?? $mMin));
                            $lMin = max(0.0, (float) ($it['laborMinPerUnit'] ?? 0));
                            $lMax = max($lMin, (float) ($it['laborMaxPerUnit'] ?? $lMin));
                            $iSort = isset($it['sortOrder']) ? (int) $it['sortOrder'] : ($iIdx + 1);
                            $iAct = array_key_exists('active', $it) ? (!empty($it['active']) ? 1 : 0) : 1;
                            $qNotesEn = !empty($it['qualityNotesEn']) ? mhfTruncate(trim((string) $it['qualityNotesEn']), 500) : null;
                            $qNotesAm = !empty($it['qualityNotesAm']) ? mhfTruncate(trim((string) $it['qualityNotesAm']), 500) : null;

                            $variantsJson = null;
                            if (is_array($it['variants'] ?? null) && !empty($it['variants'])) {
                                $cleanVariants = [];
                                foreach ($it['variants'] as $v) {
                                    if (!is_array($v)) {
                                        continue;
                                    }
                                    $vId = mhfTruncate(trim((string) ($v['id'] ?? '')), 80);
                                    $vEn = mhfTruncate(trim((string) ($v['labelEn'] ?? '')), 120);
                                    if ($vId === '' || $vEn === '') {
                                        continue;
                                    }
                                    $vAm = mhfTruncate(trim((string) ($v['labelAm'] ?? $vEn)), 120);
                                    $vmMin = max(0.0, (float) ($v['materialMinOverride'] ?? 0));
                                    $vmMax = max($vmMin, (float) ($v['materialMaxOverride'] ?? $vmMin));
                                    $vlMin = max(0.0, (float) ($v['laborMinOverride'] ?? 0));
                                    $vlMax = max($vlMin, (float) ($v['laborMaxOverride'] ?? $vlMin));
                                    $cleanVariants[] = [
                                        'id'                  => $vId,
                                        'labelEn'             => $vEn,
                                        'labelAm'             => $vAm !== '' ? $vAm : $vEn,
                                        'materialMinOverride' => $vmMin,
                                        'materialMaxOverride' => $vmMax,
                                        'laborMinOverride'    => $vlMin,
                                        'laborMaxOverride'    => $vlMax,
                                    ];
                                }
                                if (!empty($cleanVariants)) {
                                    $variantsJson = json_encode($cleanVariants, JSON_UNESCAPED_UNICODE);
                                }
                            }

                            $insItem->execute([
                                ':tid'  => $tid,
                                ':ik'   => $rawItemKey,
                                ':sc'   => $secCode,
                                ':len'  => $itemEn,
                                ':lam'  => $itemAm,
                                ':ut'   => $ut,
                                ':dq'   => $defQty,
                                ':mq'   => $minQty,
                                ':pm'   => $pm,
                                ':mmin' => $mMin,
                                ':mmax' => $mMax,
                                ':lmin' => $lMin,
                                ':lmax' => $lMax,
                                ':vj'   => $variantsJson,
                                ':qen'  => $qNotesEn,
                                ':qam'  => $qNotesAm,
                                ':ord'  => $iSort,
                                ':act'  => $iAct,
                            ]);
                        }
                    }
                }

                if (!empty($savedTradeKeys)) {
                    $inPlaceholders = implode(', ', array_fill(0, count($savedTradeKeys), '?'));
                    $archiveSql = "UPDATE estimator_trades SET deleted_at = NOW(), is_active = 0, updated_by = ? WHERE deleted_at IS NULL AND trade_key NOT IN ({$inPlaceholders})";
                    $archiveStmt = $pdo->prepare($archiveSql);
                    $archiveStmt->execute(array_merge([$uid], $savedTradeKeys));
                }

                $upsertSetting = $pdo->prepare(
                    'INSERT INTO settings (setting_key, setting_value, setting_group, created_by, updated_by) '
                    . 'VALUES (:k, :v, "estimator", :cby, :uby) '
                    . 'ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
                );

                if (is_array($b['propertyMultipliers'] ?? null)) {
                    $cleanProps = [];
                    foreach ($b['propertyMultipliers'] as $pm) {
                        $pid = (string) ($pm['id'] ?? '');
                        if (!in_array($pid, ['Apartment', 'Villa', 'Commercial'], true)) {
                            continue;
                        }
                        $cleanProps[] = [
                            'id'         => $pid,
                            'labelEn'    => trim((string) ($pm['labelEn'] ?? $pid)),
                            'labelAm'    => trim((string) ($pm['labelAm'] ?? $pid)),
                            'multiplier' => max(0.5, min(5.0, (float) ($pm['multiplier'] ?? 1.0))),
                        ];
                    }
                    if (!empty($cleanProps)) {
                        $upsertSetting->execute([
                            ':k'   => 'estimator_property_multipliers',
                            ':v'   => json_encode($cleanProps, JSON_UNESCAPED_UNICODE),
                            ':cby' => $uid,
                            ':uby' => $uid,
                        ]);
                    }
                }

                if (is_array($b['tierMultipliers'] ?? null)) {
                    $cleanTiers = [];
                    foreach ($b['tierMultipliers'] as $tm) {
                        $tid = (string) ($tm['id'] ?? '');
                        if (!in_array($tid, ['standard', 'modern', 'executive'], true)) {
                            continue;
                        }
                        $cleanTiers[] = [
                            'id'         => $tid,
                            'labelEn'    => trim((string) ($tm['labelEn'] ?? $tid)),
                            'labelAm'    => trim((string) ($tm['labelAm'] ?? $tid)),
                            'descEn'     => trim((string) ($tm['descEn'] ?? '')),
                            'descAm'     => trim((string) ($tm['descAm'] ?? '')),
                            'multiplier' => max(0.5, min(5.0, (float) ($tm['multiplier'] ?? 1.0))),
                        ];
                    }
                    if (!empty($cleanTiers)) {
                        $upsertSetting->execute([
                            ':k'   => 'estimator_tier_multipliers',
                            ':v'   => json_encode($cleanTiers, JSON_UNESCAPED_UNICODE),
                            ':cby' => $uid,
                            ':uby' => $uid,
                        ]);
                    }
                }

                logActivity($pdo, $uid, 'setting', 'estimator', 'estimator-config', 'Updated estimator trades, itemized work rates, and multipliers');
                $pdo->commit();
                apiJson($readFullEstimatorConfig());
            } catch (RuntimeException $e) {
                $pdo->rollBack();
                apiError(400, $e->getMessage());
            } catch (Throwable $e) {
                $pdo->rollBack();
                error_log('Estimator config save error: ' . $e->getMessage());
                apiError(500, 'Unable to save estimator configuration.');
            }
        }
    }

    return false;
}
