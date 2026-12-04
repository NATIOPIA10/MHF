<?php
/**
 * Read-only public website data routes:
 *   GET /public/bootstrap
 *   GET /public/properties/:id
 *
 * Strictly read-only, unauthenticated, and whitelisted so private tables
 * (users, inquiries, activity_log, rate_limits, notification_log, internal emails)
 * are never queried or exposed.
 */

declare(strict_types=1);

if (!defined('MHF_API_ENTRY')) {
    http_response_code(403);
    exit('Forbidden');
}

function publicFallbackImageForTrade(string $trade): string
{
    $path = match ($trade) {
        'ceramic'          => '/src/assets/images/project_ceramic_bath_1796114249995.jpg',
        'furniture'        => '/src/assets/images/project_custom_kitchen_1796114249763.jpg',
        'paint-electrical' => '/src/assets/images/project_lighting_paint_1796114249306.jpg',
        default            => '/src/assets/images/project_gypsum_ceiling_1796114247927.jpg',
    };
    return formatPublicMediaUrl($path) ?? $path;
}

function publicFallbackImageForPropertyType(string $type): string
{
    $path = match ($type) {
        'apartment', 'condominium' => '/src/assets/images/hero_modern_living_1796114248612.jpg',
        'commercial'               => '/src/assets/images/project_lighting_paint_1796114249306.jpg',
        default                    => '/src/assets/images/gallery_exterior_facade_1796234340737.jpg',
    };
    return formatPublicMediaUrl($path) ?? $path;
}

function normalizePublicTrade(string $trade): string
{
    $clean = strtolower(trim($trade));
    if (in_array($clean, ['gypsum', 'ceramic', 'furniture', 'paint-electrical'], true)) {
        return $clean;
    }
    if ($clean === 'plumbing') {
        return 'ceramic';
    }
    return 'gypsum';
}

function publicTradeLabels(string $category): array
{
    return match ($category) {
        'ceramic'          => ['en' => 'Ceramic & Bath', 'am' => 'የሴራሚክና ቧንቧ ስራ'],
        'furniture'        => ['en' => 'Kitchen & Furniture', 'am' => 'የፈርኒቸርና ካቢኔት ስራ'],
        'paint-electrical' => ['en' => 'Paint & Electrical', 'am' => 'የቀለምና ኤሌክትሪክ ስራ'],
        default            => ['en' => 'Gypsum & Ceilings', 'am' => 'የጂፕሰም ቦርድ ስራ'],
    };
}

function normalizePublicSupplierCategory(string $category): string
{
    $clean = strtolower(trim($category));
    $allowed = ['cement', 'tiles', 'paint', 'gypsum', 'electrical', 'plumbing', 'wood', 'hardware'];
    return in_array($clean, $allowed, true) ? $clean : 'cement';
}

function publicSupplierCategoryLabels(string $category): array
{
    return match ($category) {
        'tiles'      => ['en' => 'Tiles & Stone', 'am' => 'ሴራሚክ እና ድንጋይ'],
        'paint'      => ['en' => 'Paint & Coatings', 'am' => 'ቀለም እና መከላከያ'],
        'gypsum'     => ['en' => 'Gypsum & Ceilings', 'am' => 'ጂፕሰም እና ጣሪያ'],
        'electrical' => ['en' => 'Electrical & Lighting', 'am' => 'ኤሌክትሪክ እና መብራት'],
        'plumbing'   => ['en' => 'Plumbing & Sanitary', 'am' => 'ቧንቧ እና ሳኒታሪ'],
        'wood'       => ['en' => 'Wood & Laminates', 'am' => 'እንጨት እና ላሚኔት'],
        'hardware'   => ['en' => 'Hardware & Fasteners', 'am' => 'ሃርድዌር እና መገጣጠሚያ'],
        default      => ['en' => 'Cement & Mortar', 'am' => 'ሲሚንቶ እና ሞርታር'],
    };
}

function normalizePublicMaterialIcon(string $icon): string
{
    $trimmed = trim($icon);
    return match ($trimmed) {
        'Layers', 'Package', 'Boxes' => 'Layers',
        'Grid2x2', 'Grid3x3'         => 'Grid2x2',
        'Paintbrush'                 => 'Paintbrush',
        'Sparkles'                   => 'Sparkles',
        'Zap'                        => 'Zap',
        'Droplets'                   => 'Droplets',
        'Trees'                      => 'Trees',
        'Wrench'                     => 'Wrench',
        default                      => 'Layers',
    };
}

function mapPublicPropertyRow(PDO $pdo, array $r): array
{
    $pid = (int) $r['id'];

    $fStmt = $pdo->prepare(
        'SELECT feature_en, feature_am FROM property_features '
        . 'WHERE property_id = :pid ORDER BY sort_order ASC, id ASC'
    );
    $fStmt->execute([':pid' => $pid]);
    $fRows = $fStmt->fetchAll();
    $featuresEn = array_map(static fn (array $f): string => (string) $f['feature_en'], $fRows);
    $featuresAm = array_map(
        static fn (array $f): string => (string) (($f['feature_am'] ?? '') !== '' ? $f['feature_am'] : $f['feature_en']),
        $fRows
    );

    $imgStmt = $pdo->prepare(
        'SELECT m.stored_name FROM property_images pi '
        . 'INNER JOIN media m ON m.id = pi.media_id '
        . 'WHERE pi.property_id = :pid AND m.deleted_at IS NULL '
        . 'ORDER BY pi.sort_order ASC, pi.id ASC'
    );
    $imgStmt->execute([':pid' => $pid]);
    $images = [];
    foreach ($imgStmt->fetchAll() as $imgRow) {
        $formatted = formatPublicMediaUrl((string) ($imgRow['stored_name'] ?? ''));
        if ($formatted !== null) {
            $images[] = $formatted;
        }
    }

    $type = in_array((string) $r['type'], ['villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial'], true)
        ? (string) $r['type']
        : 'villa';

    if (empty($images)) {
        $images[] = publicFallbackImageForPropertyType($type);
    }

    $status = in_array((string) $r['status'], ['available', 'reserved', 'sold'], true)
        ? (string) $r['status']
        : 'available';

    $finishLevel = in_array((string) $r['finish_level'], ['basic', 'standard', 'premium'], true)
        ? (string) $r['finish_level']
        : 'standard';

    return [
        'id'              => (string) $r['id'],
        'title'           => [
            'en' => (string) $r['title_en'],
            'am' => (string) (($r['title_am'] ?? '') !== '' ? $r['title_am'] : $r['title_en']),
        ],
        'type'            => $type,
        'status'          => $status,
        'priceETB'        => (float) $r['price_etb'],
        'priceNegotiable' => ((int) $r['price_negotiable']) === 1,
        'location'        => [
            'area' => (string) $r['area'],
            'city' => (string) ($r['city'] ?? 'Addis Ababa'),
        ],
        'address'         => [
            'en' => (string) $r['address_en'],
            'am' => (string) (($r['address_am'] ?? '') !== '' ? $r['address_am'] : $r['address_en']),
        ],
        'bedrooms'        => (int) $r['bedrooms'],
        'bathrooms'       => (int) $r['bathrooms'],
        'areaSqm'         => (float) $r['area_sqm'],
        'plotSqm'         => $r['plot_sqm'] !== null ? (float) $r['plot_sqm'] : null,
        'floors'          => (int) $r['floors'],
        'parking'         => (int) $r['parking'],
        'yearBuilt'       => $r['year_built'] !== null ? (int) $r['year_built'] : 0,
        'finishLevel'     => $finishLevel,
        'finishedByMHF'   => ((int) $r['finished_by_mhf']) === 1,
        'features'        => ['en' => $featuresEn, 'am' => $featuresAm],
        'description'     => [
            'en' => (string) $r['description_en'],
            'am' => (string) (($r['description_am'] ?? '') !== '' ? $r['description_am'] : $r['description_en']),
        ],
        'images'          => $images,
        'featured'        => ((int) $r['is_featured']) === 1,
        'listedAt'        => toIsoDate((string) ($r['listed_at'] ?? $r['created_at'])) ?? gmdate('c'),
    ];
}

function loadPublicSettings(PDO $pdo): array
{
    $allowedKeys = [
        'contact_phone',
        'contact_email',
        'office_address_en',
        'office_address_am',
        'working_hours_en',
        'working_hours_am',
        'hero_headline_en',
        'hero_headline_am',
        'hero_subtitle_en',
        'hero_subtitle_am',
        'brand_logo',
        'social_tiktok_url',
        'social_tiktok_enabled',
        'social_youtube_url',
        'social_youtube_enabled',
        'social_facebook_url',
        'social_facebook_enabled',
        'social_telegram_url',
        'social_telegram_enabled',
        'social_instagram_url',
        'social_instagram_enabled',
    ];

    $placeholders = implode(', ', array_fill(0, count($allowedKeys), '?'));
    $stmt = $pdo->prepare(
        "SELECT setting_key, setting_value FROM settings WHERE deleted_at IS NULL AND setting_key IN ({$placeholders})"
    );
    $stmt->execute($allowedKeys);

    $map = [];
    foreach ($stmt->fetchAll() as $row) {
        $map[(string) $row['setting_key']] = trim((string) ($row['setting_value'] ?? ''));
    }

    $socialLinks = [];
    foreach (['tiktok', 'telegram', 'youtube', 'facebook', 'instagram'] as $platform) {
        $rawUrl = $map["social_{$platform}_url"] ?? '';
        $isSafe = $rawUrl !== '' && isSafeLinkUrl($rawUrl, false) && str_starts_with(strtolower($rawUrl), 'https://');
        $enabledFlag = ($map["social_{$platform}_enabled"] ?? '0') === '1';
        $socialLinks[] = [
            'id'      => $platform,
            'url'     => $isSafe ? $rawUrl : '',
            'enabled' => $enabledFlag && $isSafe,
        ];
    }

    return [
        'phone'           => $map['contact_phone'] ?? '',
        'email'           => $map['contact_email'] ?? '',
        'officeAddressEn' => $map['office_address_en'] ?? '',
        'officeAddressAm' => $map['office_address_am'] ?? '',
        'workingHoursEn'  => $map['working_hours_en'] ?? '',
        'workingHoursAm'  => $map['working_hours_am'] ?? '',
        'heroHeadlineEn'  => $map['hero_headline_en'] ?? '',
        'heroHeadlineAm'  => $map['hero_headline_am'] ?? '',
        'heroSubtitleEn'  => $map['hero_subtitle_en'] ?? '',
        'heroSubtitleAm'  => $map['hero_subtitle_am'] ?? '',
        'logo'            => formatPublicMediaUrl($map['brand_logo'] ?? '') ?? '',
        'socialLinks'     => $socialLinks,
    ];
}

function loadPublicCompanyProfile(PDO $pdo): array
{
    $profile = $pdo->query(
        'SELECT story_en, story_am, mission_en, mission_am, vision_en, vision_am, years_experience '
        . 'FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1'
    )->fetch() ?: [];

    $gmRow = $pdo->query(
        'SELECT name, role_en, role_am FROM team_members '
        . 'WHERE deleted_at IS NULL AND is_published = 1 ORDER BY sort_order ASC, id ASC LIMIT 1'
    )->fetch() ?: [];

    return [
        'storyEn'          => (string) ($profile['story_en'] ?? ''),
        'storyAm'          => (string) ($profile['story_am'] ?? ''),
        'missionEn'        => (string) ($profile['mission_en'] ?? ''),
        'missionAm'        => (string) ($profile['mission_am'] ?? ''),
        'visionEn'         => (string) ($profile['vision_en'] ?? ''),
        'visionAm'         => (string) ($profile['vision_am'] ?? ''),
        'yearsExperience'  => (int) ($profile['years_experience'] ?? 0),
        'generalManagerEn' => (string) ($gmRow['name'] ?? ''),
        'generalManagerAm' => (string) ($gmRow['name'] ?? ''),
    ];
}

function loadPublicProjects(PDO $pdo): array
{
    $rows = $pdo->query(
        "SELECT * FROM projects WHERE deleted_at IS NULL AND status = 'published' "
        . 'ORDER BY sort_order ASC, id DESC'
    )->fetchAll();

    $imgStmt = $pdo->prepare(
        'SELECT m.stored_name FROM project_images pi '
        . 'INNER JOIN media m ON m.id = pi.media_id '
        . 'WHERE pi.project_id = :pid AND m.deleted_at IS NULL '
        . 'ORDER BY pi.sort_order ASC, pi.id ASC'
    );
    $coverStmt = $pdo->prepare(
        'SELECT stored_name FROM media WHERE id = :mid AND deleted_at IS NULL LIMIT 1'
    );

    $projects = [];
    foreach ($rows as $r) {
        $pid = (int) $r['id'];
        $category = normalizePublicTrade((string) ($r['trade'] ?? 'gypsum'));
        $labels = publicTradeLabels($category);

        $imagePath = null;
        if ($r['cover_media_id'] !== null) {
            $coverStmt->execute([':mid' => (int) $r['cover_media_id']]);
            $coverRow = $coverStmt->fetch();
            if ($coverRow) {
                $imagePath = formatPublicMediaUrl((string) ($coverRow['stored_name'] ?? ''));
            }
        }
        if ($imagePath === null) {
            $imgStmt->execute([':pid' => $pid]);
            foreach ($imgStmt->fetchAll() as $imgRow) {
                $candidate = formatPublicMediaUrl((string) ($imgRow['stored_name'] ?? ''));
                if ($candidate !== null) {
                    $imagePath = $candidate;
                    break;
                }
            }
        }
        if ($imagePath === null) {
            $imagePath = publicFallbackImageForTrade($category);
        }

        $areaFloat = (float) ($r['area_sqm'] ?? 0);
        $areaText = $areaFloat > 0
            ? rtrim(rtrim(number_format($areaFloat, 2, '.', ''), '0'), '.') . ' m²'
            : '—';

        $projects[] = [
            'id'              => (string) $r['id'],
            'title'           => (string) $r['title_en'],
            'titleAm'         => (string) (($r['title_am'] ?? '') !== '' ? $r['title_am'] : $r['title_en']),
            'category'        => $category,
            'categoryLabel'   => $labels['en'],
            'categoryLabelAm' => $labels['am'],
            'location'        => (string) $r['location'],
            'year'            => $r['year'] !== null ? (string) $r['year'] : '2026',
            'area'            => $areaText,
            'image'           => $imagePath,
            'featured'        => ((int) $r['is_featured']) === 1,
            'summary'         => (string) $r['description_en'],
            'summaryAm'       => (string) (($r['description_am'] ?? '') !== '' ? $r['description_am'] : $r['description_en']),
            'trades'          => [$labels['en']],
        ];
    }

    return $projects;
}

function loadPublicSuppliers(PDO $pdo): array
{
    $rows = $pdo->query(
        "SELECT * FROM suppliers WHERE deleted_at IS NULL AND status = 'published' "
        . 'ORDER BY is_featured DESC, name_en ASC'
    )->fetchAll();

    $matStmt = $pdo->prepare(
        'SELECT DISTINCT m.id, m.name_en, m.name_am '
        . 'FROM material_prices mp '
        . 'INNER JOIN materials m ON m.id = mp.material_id '
        . "WHERE mp.supplier_id = :sid AND mp.deleted_at IS NULL AND m.deleted_at IS NULL AND m.status = 'published' "
        . 'ORDER BY m.id ASC LIMIT 12'
    );

    $suppliers = [];
    foreach ($rows as $r) {
        $sid = (int) $r['id'];
        $category = normalizePublicSupplierCategory((string) ($r['category'] ?? 'cement'));
        $catLabels = publicSupplierCategoryLabels($category);
        $linkType = in_array((string) ($r['link_type'] ?? ''), ['supplier', 'subcontractor', 'partner'], true)
            ? (string) $r['link_type']
            : 'supplier';

        $matStmt->execute([':sid' => $sid]);
        $matRows = $matStmt->fetchAll();

        $matEn = [];
        $matAm = [];
        foreach ($matRows as $mr) {
            $enName = trim((string) ($mr['name_en'] ?? ''));
            $amName = trim((string) ($mr['name_am'] ?? ''));
            if ($enName !== '') {
                $matEn[] = $enName;
                $matAm[] = $amName !== '' ? $amName : $enName;
            }
        }
        if (empty($matEn)) {
            $matEn = [$catLabels['en']];
            $matAm = [$catLabels['am']];
        }

        $rawWebsite = trim((string) ($r['website'] ?? ''));
        $website = ($rawWebsite !== '' && isSafeLinkUrl($rawWebsite, false) && str_starts_with(strtolower($rawWebsite), 'https://'))
            ? $rawWebsite
            : null;

        $suppliers[] = [
            'id'          => (string) $r['id'],
            'name'        => [
                'en' => (string) $r['name_en'],
                'am' => (string) (($r['name_am'] ?? '') !== '' ? $r['name_am'] : $r['name_en']),
            ],
            'category'    => $category,
            'description' => [
                'en' => (string) ($r['description_en'] ?? ''),
                'am' => (string) (($r['description_am'] ?? '') !== '' ? $r['description_am'] : ($r['description_en'] ?? '')),
            ],
            'materials'   => [
                'en' => $matEn,
                'am' => $matAm,
            ],
            'linkType'    => $linkType,
            'phone'       => (string) $r['phone'],
            'email'       => trim((string) ($r['email'] ?? '')),
            'website'     => $website,
            'address'     => [
                'en' => (string) ($r['address_en'] ?? 'Addis Ababa, Ethiopia'),
                'am' => (string) (($r['address_am'] ?? '') !== '' ? $r['address_am'] : ($r['address_en'] ?? 'አዲስ አበባ፣ ኢትዮጵያ')),
            ],
            'since'       => (int) ($r['linked_since'] ?? 2024),
            'featured'    => ((int) $r['is_featured']) === 1,
        ];
    }

    return $suppliers;
}

function loadPublicMaterialsCatalog(PDO $pdo): array
{
    $catRows = $pdo->query(
        'SELECT id, slug, name_en, name_am, icon, sort_order '
        . 'FROM material_categories WHERE deleted_at IS NULL ORDER BY sort_order ASC, id ASC'
    )->fetchAll();

    $categories = [];
    foreach ($catRows as $cr) {
        $slug = normalizePublicSupplierCategory((string) ($cr['slug'] ?? 'cement'));
        $categories[] = [
            'id'   => $slug,
            'name' => [
                'en' => (string) $cr['name_en'],
                'am' => (string) (($cr['name_am'] ?? '') !== '' ? $cr['name_am'] : $cr['name_en']),
            ],
            'icon' => normalizePublicMaterialIcon((string) ($cr['icon'] ?? 'Layers')),
        ];
    }

    $matRows = $pdo->query(
        'SELECT m.id, mc.slug AS category_slug, m.name_en, m.name_am, m.brand, '
        . 'm.spec_en, m.spec_am, m.unit_en, m.unit_am, m.description_en, m.description_am, m.image_initials '
        . 'FROM materials m '
        . 'INNER JOIN material_categories mc ON mc.id = m.category_id '
        . "WHERE m.deleted_at IS NULL AND m.status = 'published' AND mc.deleted_at IS NULL "
        . 'ORDER BY m.id ASC'
    )->fetchAll();

    $materials = array_map(static fn (array $r): array => [
        'id'            => (string) $r['id'],
        'categoryId'    => normalizePublicSupplierCategory((string) ($r['category_slug'] ?? 'cement')),
        'name'          => [
            'en' => (string) $r['name_en'],
            'am' => (string) (($r['name_am'] ?? '') !== '' ? $r['name_am'] : $r['name_en']),
        ],
        'brand'         => (string) $r['brand'],
        'spec'          => [
            'en' => (string) $r['spec_en'],
            'am' => (string) (($r['spec_am'] ?? '') !== '' ? $r['spec_am'] : $r['spec_en']),
        ],
        'unit'          => [
            'en' => (string) $r['unit_en'],
            'am' => (string) (($r['unit_am'] ?? '') !== '' ? $r['unit_am'] : $r['unit_en']),
        ],
        'description'   => [
            'en' => (string) ($r['description_en'] ?? ''),
            'am' => (string) (($r['description_am'] ?? '') !== '' ? $r['description_am'] : ($r['description_en'] ?? '')),
        ],
        'imageInitials' => (string) ($r['image_initials'] ?: 'MT'),
    ], $matRows);

    $priceRows = $pdo->query(
        'SELECT mp.material_id, mp.supplier_id, mp.price_etb, mp.in_stock, mp.min_order, mp.price_updated_at '
        . 'FROM material_prices mp '
        . 'INNER JOIN materials m ON m.id = mp.material_id '
        . 'INNER JOIN material_categories mc ON mc.id = m.category_id '
        . 'INNER JOIN suppliers s ON s.id = mp.supplier_id '
        . "WHERE mp.deleted_at IS NULL AND m.deleted_at IS NULL AND m.status = 'published' "
        . "AND mc.deleted_at IS NULL AND s.deleted_at IS NULL AND s.status = 'published' "
        . 'ORDER BY mp.id ASC'
    )->fetchAll();

    $prices = array_map(static fn (array $r): array => [
        'materialId' => (string) $r['material_id'],
        'supplierId' => (string) $r['supplier_id'],
        'priceETB'   => (float) $r['price_etb'],
        'inStock'    => ((int) $r['in_stock']) === 1,
        'minOrder'   => (int) $r['min_order'],
        'updatedAt'  => toIsoDate((string) $r['price_updated_at']) ?? gmdate('c'),
    ], $priceRows);

    return [$categories, $materials, $prices];
}

function loadPublicAds(PDO $pdo): array
{
    $rows = $pdo->query(
        'SELECT a.*, m.stored_name AS image_path '
        . 'FROM v_active_ads a '
        . 'LEFT JOIN media m ON m.id = a.image_media_id AND m.deleted_at IS NULL '
        . 'ORDER BY a.id DESC'
    )->fetchAll();

    $total = count($rows);
    $ads = [];
    foreach ($rows as $idx => $r) {
        $rawUrl = trim((string) ($r['link_url'] ?? ''));
        $linkUrl = isSafeLinkUrl($rawUrl, false) ? $rawUrl : '#contact';
        $placement = in_array((string) $r['placement'], ['announcement_bar', 'home_banner', 'between_sections', 'materials_page'], true)
            ? (string) $r['placement']
            : 'home_banner';
        $imgPath = formatPublicMediaUrl((string) ($r['image_path'] ?? ''));
        if ($imgPath === null) {
            $fallbackAdPath = '/src/assets/images/hero_modern_living_1796114248612.jpg';
            $imgPath = formatPublicMediaUrl($fallbackAdPath) ?? $fallbackAdPath;
        }

        $startsAt = toIsoDate($r['starts_at'] ?? null) ?? gmdate('c', strtotime('-1 day'));
        $endsAt = toIsoDate($r['ends_at'] ?? null) ?? gmdate('c', strtotime('+365 days'));

        $ads[] = [
            'id'        => 'ad-' . (string) $r['id'],
            'title'     => [
                'en' => (string) $r['title_en'],
                'am' => (string) (($r['title_am'] ?? '') !== '' ? $r['title_am'] : $r['title_en']),
            ],
            'text'      => [
                'en' => (string) $r['text_en'],
                'am' => (string) (($r['text_am'] ?? '') !== '' ? $r['text_am'] : $r['text_en']),
            ],
            'ctaLabel'  => [
                'en' => 'Learn More',
                'am' => 'ተጨማሪ ይመልከቱ',
            ],
            'linkUrl'   => $linkUrl,
            'image'     => $imgPath,
            'placement' => $placement,
            'startsAt'  => $startsAt,
            'endsAt'    => $endsAt,
            'isActive'  => true,
            'priority'  => max(1, ($total - $idx) * 10),
        ];
    }

    return $ads;
}

function loadPublicSocialPosts(PDO $pdo): array
{
    $rows = $pdo->query(
        "SELECT id, platform, url, external_id, caption_en, caption_am, is_featured, sort_order "
        . "FROM social_posts WHERE deleted_at IS NULL AND status = 'published' "
        . 'ORDER BY sort_order ASC, id DESC'
    )->fetchAll();

    $posts = [];
    foreach ($rows as $r) {
        $url = trim((string) ($r['url'] ?? ''));
        if ($url === '' || !str_starts_with(strtolower($url), 'https://') || !isSafeLinkUrl($url, false)) {
            continue;
        }
        $posts[] = [
            'id'        => (string) $r['id'],
            'platform'  => (string) $r['platform'],
            'url'       => $url,
            'videoId'   => $r['external_id'] !== null && trim((string) $r['external_id']) !== ''
                ? trim((string) $r['external_id'])
                : null,
            'caption'   => [
                'en' => (string) $r['caption_en'],
                'am' => (string) (($r['caption_am'] ?? '') !== '' ? $r['caption_am'] : $r['caption_en']),
            ],
            'featured'  => ((int) $r['is_featured']) === 1,
            'sortOrder' => (int) $r['sort_order'],
        ];
    }

    return $posts;
}

function handlePublicSiteRoute(PDO $pdo, string $method, array $segments): bool
{
    if (($segments[0] ?? '') !== 'public') {
        return false;
    }

    if ($method !== 'GET') {
        apiError(405, 'Method not allowed on public endpoints.');
    }

    $sub = $segments[1] ?? '';

    if ($sub === 'bootstrap' && !isset($segments[2])) {
        $settings = loadPublicSettings($pdo);
        $companyProfile = loadPublicCompanyProfile($pdo);
        $projects = loadPublicProjects($pdo);
        $suppliers = loadPublicSuppliers($pdo);
        [$materialCategories, $materials, $prices] = loadPublicMaterialsCatalog($pdo);

        $propRows = $pdo->query(
            'SELECT * FROM properties WHERE deleted_at IS NULL ORDER BY is_featured DESC, listed_at DESC'
        )->fetchAll();
        $properties = array_map(fn (array $r): array => mapPublicPropertyRow($pdo, $r), $propRows);

        $ads = loadPublicAds($pdo);
        $socialPosts = loadPublicSocialPosts($pdo);

        apiJson([
            'settings'           => $settings,
            'companyProfile'     => $companyProfile,
            'projects'           => $projects,
            'suppliers'          => $suppliers,
            'materialCategories' => $materialCategories,
            'materials'          => $materials,
            'prices'             => $prices,
            'properties'         => $properties,
            'ads'                => $ads,
            'socialPosts'        => $socialPosts,
        ]);
    }

    if ($sub === 'properties' && isset($segments[2]) && !isset($segments[3])) {
        $id = parseNumericId((string) $segments[2]);
        $stmt = $pdo->prepare('SELECT * FROM properties WHERE id = :id AND deleted_at IS NULL LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        if (!$row) {
            apiError(404, 'Property not found.');
        }
        apiJson(mapPublicPropertyRow($pdo, $row));
    }

    apiError(404, 'Public endpoint not found.');
}
