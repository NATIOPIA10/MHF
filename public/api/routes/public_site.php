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

function parsePublicProjectTrades(string $rawTrade): array
{
    $catalog = [
        'gypsum'           => ['gallery' => 'gypsum', 'en' => 'Gypsum & Ceilings', 'am' => 'የጂፕሰም ቦርድ እና ጣሪያ'],
        'ceramic'          => ['gallery' => 'ceramic', 'en' => 'Ceramic & Stone', 'am' => 'ሴራሚክ እና የድንጋይ ንጣፍ'],
        'furniture'        => ['gallery' => 'furniture', 'en' => 'Custom Furniture', 'am' => 'ፈርኒቸር እና ካቢኔት'],
        'paint-electrical' => ['gallery' => 'paint-electrical', 'en' => 'Paint & Electrical', 'am' => 'ቀለም እና ኤሌክትሪክ'],
        'plumbing'         => ['gallery' => 'ceramic', 'en' => 'Plumbing & Water Lines', 'am' => 'ቧንቧ እና የውሃ መስመር'],
        'aluminum'         => ['gallery' => 'furniture', 'en' => 'Aluminum & Metal Works', 'am' => 'አልሙኒየም እና ብረታ ብረት'],
    ];
    $allSlugs = array_keys($catalog);
    $allGallery = ['gypsum', 'ceramic', 'furniture', 'paint-electrical'];

    $clean = strtolower(trim($rawTrade));
    $tokens = array_values(array_filter(array_map('trim', explode(',', $clean)), static fn (string $t): bool => $t !== ''));

    if ($clean === 'all' || in_array('all', $tokens, true)) {
        return [
            'category'         => 'all',
            'filterCategories' => $allGallery,
            'labelEn'          => 'All Services (Full Finishing)',
            'labelAm'          => 'ሁሉም አገልግሎቶች (ሙሉ ፊኒሺንግ)',
            'tradesEn'         => array_map(static fn (string $s): string => $catalog[$s]['en'], $allSlugs),
            'tradesAm'         => array_map(static fn (string $s): string => $catalog[$s]['am'], $allSlugs),
        ];
    }

    $valid = [];
    foreach ($tokens as $tok) {
        if (isset($catalog[$tok]) && !in_array($tok, $valid, true)) {
            $valid[] = $tok;
        }
    }

    if (count($valid) >= count($allSlugs)) {
        return [
            'category'         => 'all',
            'filterCategories' => $allGallery,
            'labelEn'          => 'All Services (Full Finishing)',
            'labelAm'          => 'ሁሉም አገልግሎቶች (ሙሉ ፊኒሺንግ)',
            'tradesEn'         => array_map(static fn (string $s): string => $catalog[$s]['en'], $allSlugs),
            'tradesAm'         => array_map(static fn (string $s): string => $catalog[$s]['am'], $allSlugs),
        ];
    }

    if (count($valid) === 0) {
        $valid = ['gypsum'];
    }

    $filterCats = [];
    $tradesEn = [];
    $tradesAm = [];
    foreach ($valid as $slug) {
        $item = $catalog[$slug];
        if (!in_array($item['gallery'], $filterCats, true)) {
            $filterCats[] = $item['gallery'];
        }
        $tradesEn[] = $item['en'];
        $tradesAm[] = $item['am'];
    }

    if (count($valid) === 1) {
        $single = $catalog[$valid[0]];
        return [
            'category'         => $single['gallery'],
            'filterCategories' => $filterCats,
            'labelEn'          => $single['en'],
            'labelAm'          => $single['am'],
            'tradesEn'         => $tradesEn,
            'tradesAm'         => $tradesAm,
        ];
    }

    $cnt = count($valid);
    return [
        'category'         => 'all',
        'filterCategories' => $filterCats,
        'labelEn'          => "{$cnt} Finishing Services",
        'labelAm'          => "{$cnt} የፊኒሺንግ ስራዎች",
        'tradesEn'         => $tradesEn,
        'tradesAm'         => $tradesAm,
    ];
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
        'license_name',
        'established_ec',
        'alert_from_name',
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
        'page_properties_enabled',
        'page_materials_enabled',
        'page_partners_enabled',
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

    $licenseName = $map['license_name'] ?? '';
    $establishedEc = $map['established_ec'] ?? '';

    $phone = $map['contact_phone'] ?? '';
    $email = $map['contact_email'] ?? '';
    $officeAddressEn = $map['office_address_en'] ?? '';
    $officeAddressAm = $map['office_address_am'] ?? '';
    $workingHoursEn = $map['working_hours_en'] ?? '';
    $workingHoursAm = $map['working_hours_am'] ?? '';

    if ($licenseName === '' || $establishedEc === '' || $phone === '' || $email === '' || $officeAddressEn === '' || $workingHoursEn === '') {
        $cpRow = $pdo->query(
            'SELECT story_en FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1'
        )->fetch();
        $storyEn = trim((string) ($cpRow['story_en'] ?? ''));

        if ($establishedEc === '' && !array_key_exists('established_ec', $map)) {
            if (preg_match('/\b(19|20)\d{2}\s*E\.C\./i', $storyEn, $m)) {
                $establishedEc = strtoupper(preg_replace('/\s+/', ' ', trim($m[0])));
            }
        }
        if ($licenseName === '' && !array_key_exists('license_name', $map)) {
            if (stripos($storyEn, 'Tilahun Building Contractor') !== false || stripos($map['alert_from_name'] ?? '', 'Tilahun Building Contractor') !== false) {
                $licenseName = 'TILAHUN BUILDING CONTRACTOR';
            }
        }
        if ($cpRow) {
            if ($phone === '') {
                $phone = '+251 960 131 020';
            }
            if ($email === '' && $storyEn !== '') {
                $email = 'Modernhomefinishing27@gmail.com';
            }
            if ($officeAddressEn === '') {
                $officeAddressEn = 'Addis Ababa, opposite Lebu Medhane Alem';
            }
            if ($officeAddressAm === '') {
                $officeAddressAm = 'አዲስ አበባ፣ ለቡ መድኃኔዓለም ፊት ለፊት';
            }
            if ($workingHoursEn === '') {
                $workingHoursEn = 'Mon – Sat · 8:30 AM – 6:00 PM';
            }
            if ($workingHoursAm === '') {
                $workingHoursAm = 'ሰኞ – ቅዳሜ · ከጠዋቱ 2:30 – ምሽቱ 12:00';
            }
        }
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
        'phone'           => $phone,
        'email'           => $email,
        'officeAddressEn' => $officeAddressEn,
        'officeAddressAm' => $officeAddressAm,
        'workingHoursEn'  => $workingHoursEn,
        'workingHoursAm'  => $workingHoursAm,
        'heroHeadlineEn'  => $map['hero_headline_en'] ?? '',
        'heroHeadlineAm'  => $map['hero_headline_am'] ?? '',
        'heroSubtitleEn'  => $map['hero_subtitle_en'] ?? '',
        'heroSubtitleAm'  => $map['hero_subtitle_am'] ?? '',
        'licenseName'     => $licenseName,
        'establishedEc'   => $establishedEc,
        'logo'            => formatPublicMediaUrl($map['brand_logo'] ?? '') ?? '',
        'socialLinks'     => $socialLinks,
        'pageVisibility'  => [
            'properties' => ($map['page_properties_enabled'] ?? '1') !== '0',
            'materials'  => ($map['page_materials_enabled'] ?? '1') !== '0',
            'partners'   => ($map['page_partners_enabled'] ?? '1') !== '0',
        ],
    ];
}

function loadPublicCompanyProfile(PDO $pdo): array
{
    $profile = $pdo->query(
        'SELECT story_en, story_am, mission_en, mission_am, vision_en, vision_am, '
        . 'years_experience, projects_completed, happy_clients '
        . 'FROM company_profile WHERE deleted_at IS NULL ORDER BY id ASC LIMIT 1'
    )->fetch() ?: [];

    $gmRow = $pdo->query(
        'SELECT t.name, t.role_en, t.role_am, m.stored_name AS photo_path '
        . 'FROM team_members t '
        . 'LEFT JOIN media m ON m.id = t.photo_id AND m.deleted_at IS NULL '
        . 'WHERE t.deleted_at IS NULL AND t.is_published = 1 ORDER BY t.sort_order ASC, t.id ASC LIMIT 1'
    )->fetch() ?: [];

    $valKeys = [
        'value_quality_title_en',
        'value_quality_title_am',
        'value_quality_desc_en',
        'value_quality_desc_am',
        'value_punctuality_title_en',
        'value_punctuality_title_am',
        'value_punctuality_desc_en',
        'value_punctuality_desc_am',
        'track_record_en',
        'track_record_am',
        'real_estate_projects',
        'addis_areas',
        'regional_cities',
    ];
    $valPh = implode(', ', array_fill(0, count($valKeys), '?'));
    $valStmt = $pdo->prepare(
        "SELECT setting_key, setting_value FROM settings WHERE deleted_at IS NULL AND setting_key IN ({$valPh})"
    );
    $valStmt->execute($valKeys);
    $valMap = [];
    foreach ($valStmt->fetchAll() as $vr) {
        $valMap[(string) $vr['setting_key']] = trim((string) ($vr['setting_value'] ?? ''));
    }

    $hasCompanyData = !empty($profile);
    $values = [];

    $qualityTitleEn = array_key_exists('value_quality_title_en', $valMap)
        ? $valMap['value_quality_title_en']
        : ($hasCompanyData ? 'High Quality' : '');
    $qualityDescEn = array_key_exists('value_quality_desc_en', $valMap)
        ? $valMap['value_quality_desc_en']
        : ($hasCompanyData ? 'We deliver all our work with great care, ensuring that high quality standards are maintained.' : '');
    if ($qualityTitleEn !== '' || $qualityDescEn !== '') {
        $values[] = [
            'id'            => 'quality',
            'titleEn'       => $qualityTitleEn !== '' ? $qualityTitleEn : 'High Quality',
            'titleAm'       => ($valMap['value_quality_title_am'] ?? '') !== '' ? $valMap['value_quality_title_am'] : 'ከፍተኛ ጥራት',
            'descriptionEn' => $qualityDescEn,
            'descriptionAm' => ($valMap['value_quality_desc_am'] ?? '') !== '' ? $valMap['value_quality_desc_am'] : 'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',
        ];
    }

    $punctualityTitleEn = array_key_exists('value_punctuality_title_en', $valMap)
        ? $valMap['value_punctuality_title_en']
        : ($hasCompanyData ? 'Punctuality' : '');
    $punctualityDescEn = array_key_exists('value_punctuality_desc_en', $valMap)
        ? $valMap['value_punctuality_desc_en']
        : ($hasCompanyData ? 'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.' : '');
    if ($punctualityTitleEn !== '' || $punctualityDescEn !== '') {
        $values[] = [
            'id'            => 'punctuality',
            'titleEn'       => $punctualityTitleEn !== '' ? $punctualityTitleEn : 'Punctuality',
            'titleAm'       => ($valMap['value_punctuality_title_am'] ?? '') !== '' ? $valMap['value_punctuality_title_am'] : 'ሰዓት አክባሪነት',
            'descriptionEn' => $punctualityDescEn,
            'descriptionAm' => ($valMap['value_punctuality_desc_am'] ?? '') !== '' ? $valMap['value_punctuality_desc_am'] : 'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',
        ];
    }

    $parseList = static function (string $raw): array {
        $parts = preg_split('/[\r\n,]+/', $raw) ?: [];
        $out = [];
        foreach ($parts as $part) {
            $item = trim($part);
            if ($item !== '') {
                $out[] = $item;
            }
        }
        return $out;
    };

    $trackRecordEn = array_key_exists('track_record_en', $valMap)
        ? $valMap['track_record_en']
        : ($hasCompanyData
            ? 'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.'
            : '');
    $trackRecordAm = array_key_exists('track_record_am', $valMap)
        ? $valMap['track_record_am']
        : ($hasCompanyData
            ? 'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።'
            : '');

    $realEstateProjects = array_key_exists('real_estate_projects', $valMap)
        ? $parseList($valMap['real_estate_projects'])
        : ($hasCompanyData
            ? ['Trakon Real Estate', 'Noh Real Estate', 'Reality Real Estate', 'Palm Real Estate', 'Hosea Real Estate']
            : []);

    $addisAreas = array_key_exists('addis_areas', $valMap)
        ? $parseList($valMap['addis_areas'])
        : ($hasCompanyData
            ? ['Lebu', 'Jemo', 'Likanda', 'Bulbula', 'Bole', 'Gerji', 'Ayat', 'Haile Garment', 'Enkulal Fabrika', 'Piazza', 'Arat Kilo', 'Alem Bank', 'Legetafo']
            : []);

    $regionalCities = array_key_exists('regional_cities', $valMap)
        ? $parseList($valMap['regional_cities'])
        : ($hasCompanyData
            ? ['Adama', 'Ambo', 'Welenchiti', 'Harar', 'Dire Dawa']
            : []);

    return [
        'storyEn'           => (string) ($profile['story_en'] ?? ''),
        'storyAm'           => (string) ($profile['story_am'] ?? ''),
        'missionEn'         => (string) ($profile['mission_en'] ?? ''),
        'missionAm'         => (string) ($profile['mission_am'] ?? ''),
        'visionEn'          => (string) ($profile['vision_en'] ?? ''),
        'visionAm'          => (string) ($profile['vision_am'] ?? ''),
        'trackRecordEn'     => $trackRecordEn,
        'trackRecordAm'     => $trackRecordAm,
        'yearsExperience'   => (int) ($profile['years_experience'] ?? 0),
        'projectsCompleted' => (int) ($profile['projects_completed'] ?? 0),
        'happyClients'      => (int) ($profile['happy_clients'] ?? 0),
        'generalManagerEn'  => (string) ($gmRow['name'] ?? ''),
        'generalManagerAm'  => (string) ($gmRow['name'] ?? ''),
        'generalManagerRoleEn' => (string) ($gmRow['role_en'] ?? ''),
        'generalManagerRoleAm' => (string) ($gmRow['role_am'] ?? ''),
        'generalManagerPhoto'  => formatPublicMediaUrl((string) ($gmRow['photo_path'] ?? '')) ?? '',
        'values'               => $values,
        'realEstateProjects'   => $realEstateProjects,
        'addisAreas'           => $addisAreas,
        'regionalCities'       => $regionalCities,
    ];
}

function loadPublicServices(PDO $pdo): array
{
    $rows = $pdo->query(
        'SELECT id, slug, title_en, title_am, description_en, description_am, '
        . 'price_from, price_to, unit, sort_order '
        . 'FROM services WHERE deleted_at IS NULL AND is_published = 1 '
        . 'ORDER BY sort_order ASC, id ASC'
    )->fetchAll();

    $services = [];
    foreach ($rows as $idx => $r) {
        $titleEn = trim((string) ($r['title_en'] ?? ''));
        if ($titleEn === '') {
            continue;
        }
        $titleAm = trim((string) ($r['title_am'] ?? ''));
        $descEn = trim((string) ($r['description_en'] ?? ''));
        $descAm = trim((string) ($r['description_am'] ?? ''));
        $unit = trim((string) ($r['unit'] ?? ''));

        $services[] = [
            'id'            => (string) $r['id'],
            'number'        => str_pad((string) ($idx + 1), 2, '0', STR_PAD_LEFT),
            'key'           => (string) ($r['slug'] ?? 'gypsum'),
            'title'         => $titleEn,
            'titleAm'       => $titleAm !== '' ? $titleAm : $titleEn,
            'description'   => $descEn,
            'descriptionAm' => $descAm !== '' ? $descAm : $descEn,
            'deliverables'  => [],
            'priceFrom'     => $r['price_from'] !== null ? (float) $r['price_from'] : null,
            'priceTo'       => $r['price_to'] !== null ? (float) $r['price_to'] : null,
            'unit'          => $unit !== '' ? $unit : null,
        ];
    }

    return $services;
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
        $parsedTrade = parsePublicProjectTrades((string) ($r['trade'] ?? 'gypsum'));

        $coverUrl = null;
        if ($r['cover_media_id'] !== null) {
            $coverStmt->execute([':mid' => (int) $r['cover_media_id']]);
            $coverRow = $coverStmt->fetch();
            if ($coverRow) {
                $coverUrl = formatPublicMediaUrl((string) ($coverRow['stored_name'] ?? ''));
            }
        }

        $imgStmt->execute([':pid' => $pid]);
        $galleryImages = [];
        if ($coverUrl !== null) {
            $galleryImages[] = $coverUrl;
        }
        foreach ($imgStmt->fetchAll() as $imgRow) {
            $candidate = formatPublicMediaUrl((string) ($imgRow['stored_name'] ?? ''));
            if ($candidate !== null && !in_array($candidate, $galleryImages, true)) {
                $galleryImages[] = $candidate;
            }
        }
        $imagePath = $galleryImages[0] ?? null;

        $areaFloat = (float) ($r['area_sqm'] ?? 0);
        $areaText = $areaFloat > 0
            ? rtrim(rtrim(number_format($areaFloat, 2, '.', ''), '0'), '.') . ' m²'
            : '—';

        $workStatus = (($r['work_status'] ?? 'completed') === 'ongoing') ? 'ongoing' : 'completed';
        $progressPct = array_key_exists('progress_pct', $r) && $r['progress_pct'] !== null
            ? max(0, min(100, (int) $r['progress_pct']))
            : null;
        $phaseEn = trim((string) ($r['current_phase_en'] ?? ''));
        $phaseAmRaw = trim((string) ($r['current_phase_am'] ?? ''));
        $phaseAm = $phaseAmRaw !== '' ? $phaseAmRaw : $phaseEn;
        $showOnBanner = !array_key_exists('show_on_banner', $r) || ((int) $r['show_on_banner']) === 1;

        $projects[] = [
            'id'               => (string) $r['id'],
            'title'            => (string) $r['title_en'],
            'titleAm'          => (string) (($r['title_am'] ?? '') !== '' ? $r['title_am'] : $r['title_en']),
            'category'         => $parsedTrade['category'],
            'filterCategories' => $parsedTrade['filterCategories'],
            'categoryLabel'    => $parsedTrade['labelEn'],
            'categoryLabelAm'  => $parsedTrade['labelAm'],
            'location'         => (string) $r['location'],
            'year'             => $r['year'] !== null ? (string) $r['year'] : '',
            'area'             => $areaText,
            'image'            => $imagePath ?? '',
            'images'           => $galleryImages,
            'featured'         => ((int) $r['is_featured']) === 1,
            'workStatus'       => $workStatus,
            'progressPct'      => $progressPct,
            'currentPhase'     => $phaseEn,
            'currentPhaseAm'   => $phaseAm,
            'showOnBanner'     => $showOnBanner,
            'summary'          => (string) $r['description_en'],
            'summaryAm'        => (string) (($r['description_am'] ?? '') !== '' ? $r['description_am'] : $r['description_en']),
            'trades'           => $parsedTrade['tradesEn'],
            'tradesAm'         => $parsedTrade['tradesAm'],
        ];
    }

    return $projects;
}

function loadPublicSuppliers(PDO $pdo): array
{
    $rows = $pdo->query(
        'SELECT s.*, m.stored_name AS logo_path '
        . 'FROM suppliers s '
        . 'LEFT JOIN media m ON m.id = s.logo_media_id AND m.deleted_at IS NULL '
        . "WHERE s.deleted_at IS NULL AND s.status = 'published' "
        . 'ORDER BY s.is_featured DESC, s.name_en ASC'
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
        $website = ($rawWebsite !== '' && isSafeLinkUrl($rawWebsite, true) && preg_match('#^https?://#i', $rawWebsite) === 1)
            ? $rawWebsite
            : null;
        $logo = formatPublicMediaUrl((string) ($r['logo_path'] ?? ''));
        $sinceRaw = $r['linked_since'] !== null ? (int) $r['linked_since'] : 0;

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
            'phone'       => trim((string) ($r['phone'] ?? '')),
            'email'       => trim((string) ($r['email'] ?? '')),
            'website'     => $website,
            'logo'        => $logo,
            'address'     => [
                'en' => (string) ($r['address_en'] ?? ''),
                'am' => (string) (($r['address_am'] ?? '') !== '' ? $r['address_am'] : ($r['address_en'] ?? '')),
            ],
            'since'       => ($sinceRaw >= 1901 && $sinceRaw <= 2155) ? $sinceRaw : 0,
            'featured'    => ((int) $r['is_featured']) === 1,
        ];
    }

    return $suppliers;
}

function loadPublicPartners(PDO $pdo): array
{
    $rows = $pdo->query(
        'SELECT p.*, m.stored_name AS logo_path '
        . 'FROM partners p '
        . 'LEFT JOIN media m ON m.id = p.logo_media_id AND m.deleted_at IS NULL '
        . "WHERE p.deleted_at IS NULL AND p.status = 'published' "
        . 'ORDER BY p.is_featured DESC, p.name_en ASC'
    )->fetchAll();

    $partners = [];
    foreach ($rows as $r) {
        $rawWebsite = trim((string) ($r['website'] ?? ''));
        $website = ($rawWebsite !== '' && isSafeLinkUrl($rawWebsite, true) && preg_match('#^https?://#i', $rawWebsite) === 1)
            ? $rawWebsite
            : null;
        $linkType = in_array((string) ($r['link_type'] ?? ''), ['partner', 'subcontractor', 'consultant'], true)
            ? (string) $r['link_type']
            : 'partner';
        $logo = formatPublicMediaUrl((string) ($r['logo_path'] ?? ''));
        $sinceRaw = $r['linked_since'] !== null ? (int) $r['linked_since'] : 0;

        $partners[] = [
            'id'          => (string) $r['id'],
            'name'        => [
                'en' => (string) $r['name_en'],
                'am' => (string) (($r['name_am'] ?? '') !== '' ? $r['name_am'] : $r['name_en']),
            ],
            'description' => [
                'en' => (string) ($r['description_en'] ?? ''),
                'am' => (string) (($r['description_am'] ?? '') !== '' ? $r['description_am'] : ($r['description_en'] ?? '')),
            ],
            'specialty'   => (string) ($r['category'] ?? ''),
            'linkType'    => $linkType,
            'phone'       => trim((string) ($r['phone'] ?? '')),
            'email'       => trim((string) ($r['email'] ?? '')),
            'website'     => $website,
            'logo'        => $logo,
            'address'     => [
                'en' => (string) ($r['address_en'] ?? ''),
                'am' => (string) (($r['address_am'] ?? '') !== '' ? $r['address_am'] : ($r['address_en'] ?? '')),
            ],
            'since'       => ($sinceRaw >= 1901 && $sinceRaw <= 2155) ? $sinceRaw : 0,
            'featured'    => ((int) $r['is_featured']) === 1,
        ];
    }

    return $partners;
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
        . 'm.spec_en, m.spec_am, m.unit_en, m.unit_am, m.description_en, m.description_am, m.image_initials, '
        . 'med.stored_name AS image_path '
        . 'FROM materials m '
        . 'INNER JOIN material_categories mc ON mc.id = m.category_id '
        . 'LEFT JOIN media med ON med.id = m.image_media_id AND med.deleted_at IS NULL '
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
        'image'         => !empty($r['image_path']) ? formatPublicMediaUrl((string) $r['image_path']) : null,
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
        'SELECT a.id, a.title_en, a.title_am, a.text_en, a.text_am, '
        . 'a.image_media_id, a.link_url, a.placement, a.starts_at, a.ends_at, '
        . 'm.stored_name AS image_path '
        . 'FROM ads a '
        . 'LEFT JOIN media m ON m.id = a.image_media_id AND m.deleted_at IS NULL '
        . 'WHERE a.deleted_at IS NULL '
        . 'AND a.is_active = 1 '
        . "AND a.placement IN ('announcement_bar', 'home_banner', 'between_sections', 'materials_page') "
        . 'AND (a.starts_at IS NULL OR a.starts_at <= NOW()) '
        . 'AND (a.ends_at IS NULL OR a.ends_at >= NOW()) '
        . 'ORDER BY a.id DESC'
    )->fetchAll();

    $total = count($rows);
    $ads = [];
    foreach ($rows as $idx => $r) {
        $placement = (string) ($r['placement'] ?? '');
        if (!in_array($placement, ['announcement_bar', 'home_banner', 'between_sections', 'materials_page'], true)) {
            continue;
        }
        $titleEn = trim((string) ($r['title_en'] ?? ''));
        $titleAm = trim((string) ($r['title_am'] ?? ''));
        $textEn = trim((string) ($r['text_en'] ?? ''));
        $textAm = trim((string) ($r['text_am'] ?? ''));
        if ($titleEn === '' && $titleAm === '' && $textEn === '' && $textAm === '') {
            continue;
        }
        $rawUrl = trim((string) ($r['link_url'] ?? ''));
        $linkUrl = isSafeLinkUrl($rawUrl, false) ? $rawUrl : '#contact';
        $imgPath = formatPublicMediaUrl((string) ($r['image_path'] ?? '')) ?? '';

        $rawStart = trim((string) ($r['starts_at'] ?? ''));
        $rawEnd = trim((string) ($r['ends_at'] ?? ''));
        $startsAt = preg_match('/^\d{4}-\d{2}-\d{2}/', $rawStart, $sm)
            ? ($sm[0] . 'T00:00:00')
            : (date('Y-m-d', strtotime('-1 day')) . 'T00:00:00');
        $endsAt = preg_match('/^\d{4}-\d{2}-\d{2}/', $rawEnd, $em)
            ? ($em[0] . 'T23:59:59')
            : (date('Y-m-d', strtotime('+365 days')) . 'T23:59:59');

        $ads[] = [
            'id'        => 'ad-' . (string) $r['id'],
            'title'     => [
                'en' => $titleEn,
                'am' => $titleAm !== '' ? $titleAm : $titleEn,
            ],
            'text'      => [
                'en' => $textEn,
                'am' => $textAm !== '' ? $textAm : $textEn,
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
    try {
        $rows = $pdo->query(
            'SELECT s.id, s.platform, s.url, s.external_id, s.caption_en, s.caption_am, '
            . 's.is_featured, s.sort_order, m.stored_name AS poster_path '
            . 'FROM social_posts s '
            . 'LEFT JOIN media m ON m.id = s.poster_media_id AND m.deleted_at IS NULL '
            . "WHERE s.deleted_at IS NULL AND s.status = 'published' "
            . 'ORDER BY s.sort_order ASC, s.id DESC'
        )->fetchAll();
    } catch (Throwable) {
        $rows = $pdo->query(
            'SELECT id, platform, url, external_id, caption_en, caption_am, is_featured, sort_order '
            . "FROM social_posts WHERE deleted_at IS NULL AND status = 'published' "
            . 'ORDER BY sort_order ASC, id DESC'
        )->fetchAll();
    }

    $posts = [];
    foreach ($rows as $r) {
        $platform = (string) ($r['platform'] ?? 'tiktok');
        $rawUrl = trim((string) ($r['url'] ?? ''));
        if ($platform === 'direct') {
            if ($rawUrl === '' || !isSafeLinkUrl($rawUrl, false)) {
                continue;
            }
            $url = formatPublicMediaUrl($rawUrl) ?? $rawUrl;
        } else {
            if ($rawUrl === '' || !str_starts_with(strtolower($rawUrl), 'https://') || !isSafeLinkUrl($rawUrl, false)) {
                continue;
            }
            $url = $rawUrl;
        }
        $posterUrl = !empty($r['poster_path'])
            ? formatPublicMediaUrl((string) $r['poster_path'])
            : null;
        $posts[] = [
            'id'           => (string) $r['id'],
            'platform'     => $platform,
            'url'          => $url,
            'videoId'      => $r['external_id'] !== null && trim((string) $r['external_id']) !== ''
                ? trim((string) $r['external_id'])
                : null,
            'thumbnailUrl' => $posterUrl,
            'caption'      => [
                'en' => (string) $r['caption_en'],
                'am' => (string) (($r['caption_am'] ?? '') !== '' ? $r['caption_am'] : $r['caption_en']),
            ],
            'featured'     => ((int) $r['is_featured']) === 1,
            'sortOrder'    => (int) $r['sort_order'],
        ];
    }

    return $posts;
}

function loadPublicFaqs(PDO $pdo): array
{
    try {
        $rows = $pdo->query(
            'SELECT id, category, question_en, question_am, answer_en, answer_am, '
            . 'highlight_en, highlight_am, action_type, sort_order '
            . 'FROM faqs WHERE deleted_at IS NULL AND is_published = 1 '
            . 'ORDER BY sort_order ASC, id ASC'
        )->fetchAll();
    } catch (Throwable) {
        return [];
    }

    $faqs = [];
    foreach ($rows as $r) {
        $qEn = trim((string) ($r['question_en'] ?? ''));
        $aEn = trim((string) ($r['answer_en'] ?? ''));
        if ($qEn === '' || $aEn === '') {
            continue;
        }
        $cat = (string) ($r['category'] ?? 'timelines');
        if (!in_array($cat, ['timelines', 'materials', 'payment'], true)) {
            $cat = 'timelines';
        }
        $actionType = (string) ($r['action_type'] ?? 'none');
        if (!in_array($actionType, ['none', 'contact', 'materials'], true)) {
            $actionType = 'none';
        }
        $qAm = trim((string) ($r['question_am'] ?? ''));
        $aAm = trim((string) ($r['answer_am'] ?? ''));
        $hEn = trim((string) ($r['highlight_en'] ?? ''));
        $hAm = trim((string) ($r['highlight_am'] ?? ''));

        $faqs[] = [
            'id'          => (string) $r['id'],
            'category'    => $cat,
            'questionEn'  => $qEn,
            'questionAm'  => $qAm !== '' ? $qAm : $qEn,
            'answerEn'    => $aEn,
            'answerAm'    => $aAm !== '' ? $aAm : $aEn,
            'highlightEn' => $hEn,
            'highlightAm' => $hAm !== '' ? $hAm : $hEn,
            'actionType'  => $actionType,
            'sortOrder'   => (int) ($r['sort_order'] ?? 0),
        ];
    }

    return $faqs;
}

function defaultPublicPropertyMultipliers(): array
{
    return [
        ['id' => 'Apartment', 'labelEn' => 'Apartment / Condo', 'labelAm' => 'አፓርትመንት / ኮንዶሚኒየም', 'multiplier' => 1.0],
        ['id' => 'Villa', 'labelEn' => 'Private Villa', 'labelAm' => 'ቪላ / የግል መኖሪያ', 'multiplier' => 1.08],
        ['id' => 'Commercial', 'labelEn' => 'Commercial / G+', 'labelAm' => 'የንግድ ህንፃ / G+', 'multiplier' => 1.12],
    ];
}

function defaultPublicTierMultipliers(): array
{
    return [
        [
            'id' => 'standard',
            'labelEn' => 'Standard',
            'labelAm' => 'መደበኛ (Standard)',
            'descEn' => 'Clean local/regional grades',
            'descAm' => 'ጥራት ያለው መደበኛ ደረጃ',
            'multiplier' => 1.0,
        ],
        [
            'id' => 'modern',
            'labelEn' => 'Modern Plus',
            'labelAm' => 'ዘመናዊ (Modern Plus)',
            'descEn' => 'Decorative paint & LED coves',
            'descAm' => 'ዲኮሬቲቭ ቀለም እና የውስጥ መብራት',
            'multiplier' => 1.32,
        ],
        [
            'id' => 'executive',
            'labelEn' => 'Executive',
            'labelAm' => 'ልዩ (Executive)',
            'descEn' => 'Imported stone & custom joinery',
            'descAm' => 'የውጭ እብነበረድ እና ልዩ ዲዛይን',
            'multiplier' => 1.72,
        ],
    ];
}

function loadPublicEstimatorConfig(PDO $pdo): ?array
{
    try {
        $tradeRows = $pdo->query(
            'SELECT id, trade_key, label_en, label_am, labor_min_per_day, labor_max_per_day, '
            . 'base_days, crew_size, labor_min_per_sqm, labor_max_per_sqm, labor_billing_mode, '
            . 'sort_order, is_active '
            . 'FROM estimator_trades WHERE deleted_at IS NULL AND is_active = 1 '
            . 'ORDER BY sort_order ASC, id ASC'
        )->fetchAll();
    } catch (Throwable) {
        return null;
    }

    if (empty($tradeRows)) {
        return null;
    }

    $recStmt = $pdo->prepare(
        'SELECT etm.material_id, etm.category_fallback, etm.units_per_sqm, '
        . 'm.name_en AS material_name_en, m.name_am AS material_name_am '
        . 'FROM estimator_trade_materials etm '
        . 'LEFT JOIN materials m ON m.id = etm.material_id AND m.deleted_at IS NULL '
        . 'WHERE etm.estimator_trade_id = :tid '
        . 'ORDER BY etm.sort_order ASC, etm.id ASC'
    );

    $itemStmt = null;
    try {
        $pdo->query('SELECT 1 FROM estimator_trade_items LIMIT 0');
        $itemStmt = $pdo->prepare(
            'SELECT item_key, section_code, label_en, label_am, unit_type, default_qty_per_100_sqm, '
            . 'min_qty, pricing_mode, material_min_per_unit, material_max_per_unit, '
            . 'labor_min_per_unit, labor_max_per_unit, variants_json, quality_notes_en, '
            . 'quality_notes_am, sort_order, is_active '
            . 'FROM estimator_trade_items WHERE estimator_trade_id = :tid AND is_active = 1 '
            . 'ORDER BY sort_order ASC, id ASC'
        );
    } catch (Throwable) {
        $itemStmt = null;
    }

    $trades = [];
    foreach ($tradeRows as $idx => $r) {
        $tid = (int) $r['id'];
        $recStmt->execute([':tid' => $tid]);
        $materials = [];
        foreach ($recStmt->fetchAll() as $mr) {
            $materials[] = [
                'materialId'       => $mr['material_id'] !== null ? (string) $mr['material_id'] : '',
                'categoryFallback' => normalizePublicSupplierCategory((string) ($mr['category_fallback'] ?? 'cement')),
                'unitsPerSqm'      => (float) $mr['units_per_sqm'],
                'labelEn'          => (string) ($mr['material_name_en'] ?? ''),
                'labelAm'          => (string) (($mr['material_name_am'] ?? '') !== '' ? $mr['material_name_am'] : ($mr['material_name_en'] ?? '')),
            ];
        }

        $items = [];
        if ($itemStmt !== null) {
            try {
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
            } catch (Throwable) {
                $items = [];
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
    try {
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
    } catch (Throwable) {
        // Keep defaults
    }

    return [
        'trades'              => $trades,
        'propertyMultipliers' => $propMultipliers,
        'tierMultipliers'     => $tierMultipliers,
    ];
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
        $services = loadPublicServices($pdo);
        $projects = loadPublicProjects($pdo);
        $suppliers = loadPublicSuppliers($pdo);
        $partners = loadPublicPartners($pdo);
        [$materialCategories, $materials, $prices] = loadPublicMaterialsCatalog($pdo);

        $propRows = $pdo->query(
            'SELECT * FROM properties WHERE deleted_at IS NULL ORDER BY is_featured DESC, listed_at DESC'
        )->fetchAll();
        $properties = array_map(fn (array $r): array => mapPublicPropertyRow($pdo, $r), $propRows);

        $ads = loadPublicAds($pdo);
        $socialPosts = loadPublicSocialPosts($pdo);
        $faqs = loadPublicFaqs($pdo);
        $estimatorConfig = loadPublicEstimatorConfig($pdo);

        apiJson([
            'settings'           => $settings,
            'companyProfile'     => $companyProfile,
            'services'           => $services,
            'projects'           => $projects,
            'suppliers'          => $suppliers,
            'partners'           => $partners,
            'materialCategories' => $materialCategories,
            'materials'          => $materials,
            'prices'             => $prices,
            'properties'         => $properties,
            'ads'                => $ads,
            'socialPosts'        => $socialPosts,
            'faqs'               => $faqs,
            'estimatorConfig'    => $estimatorConfig,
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
