-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 019_finishing_work_items.sql
-- Adds normalized itemized finishing work lines (`estimator_trade_items`) with
-- multi-unit billing (`/m2`, `/m`, `/point`, `/set`, `quote`), brand/origin
-- variants JSON, and "Depends on Material Quality" support, and updates the
-- trade & service schedule to the clean 01–10 owner finishing schedule.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `estimator_trade_items` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `estimator_trade_id` BIGINT UNSIGNED NOT NULL,
  `item_key` VARCHAR(100) NOT NULL,
  `section_code` VARCHAR(20) NOT NULL DEFAULT '',
  `label_en` VARCHAR(191) NOT NULL,
  `label_am` VARCHAR(191) NOT NULL,
  `unit_type` VARCHAR(20) NOT NULL DEFAULT 'sqm',
  `default_qty_per_100_sqm` DECIMAL(10,2) NOT NULL DEFAULT 100.00,
  `min_qty` DECIMAL(10,2) NOT NULL DEFAULT 1.00,
  `pricing_mode` VARCHAR(24) NOT NULL DEFAULT 'etb_range',
  `material_min_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `material_max_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `labor_min_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `labor_max_per_unit` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `variants_json` LONGTEXT NULL,
  `quality_notes_en` VARCHAR(500) NULL DEFAULT NULL,
  `quality_notes_am` VARCHAR(500) NULL DEFAULT NULL,
  `sort_order` INT NOT NULL DEFAULT 1,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_eti_trade_item` (`estimator_trade_id`, `item_key`),
  KEY `idx_eti_trade_sort` (`estimator_trade_id`, `sort_order`),
  CONSTRAINT `fk_eti_trade`
    FOREIGN KEY (`estimator_trade_id`) REFERENCES `estimator_trades` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @mhf_has_trade_items := (SELECT COUNT(*) FROM `estimator_trade_items`);

-- -----------------------------------------------------------------------------
-- 1. Soft-archive legacy 6 generic trade rows only on initial 019 upgrade
-- -----------------------------------------------------------------------------
UPDATE `estimator_trades`
SET `deleted_at` = NOW(), `is_active` = 0
WHERE @mhf_has_trade_items = 0
  AND `trade_key` IN (
    'Cornice & Gypsum Works',
    'Painting & Decorative Works',
    'Floor & Wall Tiling',
    'Electrical & Lighting',
    'Plumbing & Water Line',
    'Aluminum & Metal Works'
  );

-- -----------------------------------------------------------------------------
-- 2. Seed clean 01–10 Owner Finishing Categories into `estimator_trades`
-- -----------------------------------------------------------------------------
INSERT INTO `estimator_trades` (
  `trade_key`, `label_en`, `label_am`,
  `labor_min_per_day`, `labor_max_per_day`, `base_days`, `crew_size`,
  `labor_min_per_sqm`, `labor_max_per_sqm`, `labor_billing_mode`,
  `sort_order`, `is_active`, `deleted_at`
)
SELECT
  src.`trade_key`, src.`label_en`, src.`label_am`,
  src.`labor_min_per_day`, src.`labor_max_per_day`, src.`base_days`, src.`crew_size`,
  src.`labor_min_per_sqm`, src.`labor_max_per_sqm`, src.`labor_billing_mode`,
  src.`sort_order`, 1, NULL
FROM (
  SELECT 'gypsum-board' AS `trade_key`, 'Gypsum Board' AS `label_en`, 'ጂፕሰም ቦርድ' AS `label_am`, 600.00 AS `labor_min_per_day`, 1000.00 AS `labor_max_per_day`, 9 AS `base_days`, 4 AS `crew_size`, 550.00 AS `labor_min_per_sqm`, 850.00 AS `labor_max_per_sqm`, 'per_sqm' AS `labor_billing_mode`, 1 AS `sort_order`
  UNION ALL SELECT 'gypsum-chack', 'Gypsum Chack (Wall & Cornice)', 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)', 600.00, 1000.00, 7, 3, 320.00, 520.00, 'per_sqm', 2
  UNION ALL SELECT 'ceramic-skirting', 'Ceramic Works with Skirting', 'የሴራሚክ እና ስከርቲንግ ሥራ', 600.00, 1000.00, 12, 4, 700.00, 1100.00, 'per_sqm', 3
  UNION ALL SELECT 'electrical-fitting', 'Electrical Installation & Fitting', 'የኤሌክትሪክ ዝርጋታ እና ገጠማ', 600.00, 1000.00, 9, 3, 450.00, 700.00, 'per_day', 4
  UNION ALL SELECT 'sanitary-work', 'Sanitary Work (Plumbing & Fitting)', 'ሳኒተሪ (ቧንቧ ሥራ)', 600.00, 1000.00, 8, 3, 420.00, 650.00, 'per_day', 5
  UNION ALL SELECT 'aluminium-window-door', 'Aluminium Window & Door', 'የአልሙኒየም መስኮት እና በር', 600.00, 1000.00, 8, 3, 1800.00, 2800.00, 'per_sqm', 6
  UNION ALL SELECT 'internal-painting', 'Internal Painting', 'የውስጥ ቀለም ሥራ', 600.00, 1000.00, 8, 3, 240.00, 420.00, 'per_sqm', 7
  UNION ALL SELECT 'external-painting', 'External Painting', 'የውጭ ቀለም ሥራ', 600.00, 1000.00, 9, 3, 350.00, 620.00, 'per_sqm', 8
  UNION ALL SELECT 'special-painting', 'Special Decorative Painting', 'ልዩ ዲኮሬቲቭ ቀለም', 600.00, 1000.00, 6, 2, 650.00, 1250.00, 'per_sqm', 9
  UNION ALL SELECT 'other-decoration', 'Other Decoration Work', 'ሌሎች የማስዋቢያ ሥራዎች', 600.00, 1000.00, 5, 2, 0.00, 0.00, 'per_day', 10
) AS src
WHERE @mhf_has_trade_items = 0
ON DUPLICATE KEY UPDATE
  `label_en` = VALUES(`label_en`),
  `label_am` = VALUES(`label_am`),
  `sort_order` = VALUES(`sort_order`),
  `is_active` = 1,
  `deleted_at` = NULL;

-- -----------------------------------------------------------------------------
-- 3. Seed All Sub-Items & Brand/Origin Variants into `estimator_trade_items`
-- -----------------------------------------------------------------------------

-- 01. Gypsum Board (China Board, Local Board, Gypsum Frame / ፍሬም)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-china-board', '1', 'Gypsum Board (China Board)', 'ጂፕሰም ቦርድ (የቻይና ቦርድ)',
  'sqm', 100.00, 1.00, 'etb_range',
  1050.00, 1450.00, 600.00, 850.00,
  NULL, NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-board';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-local-board', '1.1', 'Gypsum Board (Local Board)', 'ጂፕሰም ቦርድ (የሀገር ውስጥ ቦርድ)',
  'sqm', 100.00, 1.00, 'etb_range',
  780.00, 1100.00, 550.00, 800.00,
  NULL, NULL, NULL, 2, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-board';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-frame', '1.2', 'Gypsum Frame (ፍሬም)', 'የጂፕሰም ፍሬም (ፍሬም)',
  'meter', 90.00, 1.00, 'etb_range',
  350.00, 550.00, 250.00, 450.00,
  NULL, NULL, NULL, 3, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-board';

-- 02. Gypsum Chack (Wall & Cornice)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-chack-wall-cornice', '2', 'Gypsum Chack (Wall & Cornice)', 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)',
  'sqm', 120.00, 1.00, 'etb_range',
  260.00, 420.00, 320.00, 520.00,
  NULL, NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-chack';

-- 03. Ceramic Works with Skirting (Local / Indian / China Ceramic)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'ceramic-with-skirting', '3', 'Ceramic Works with Skirting', 'የሴራሚክ እና ስከርቲንግ ንጣፍ',
  'sqm', 100.00, 1.00, 'etb_range',
  1400.00, 2100.00, 700.00, 1050.00,
  '[{"id":"local-ceramic","labelEn":"Local Ceramic","labelAm":"የሀገር ውስጥ ሴራሚክ","materialMinOverride":1400,"materialMaxOverride":2100,"laborMinOverride":700,"laborMaxOverride":1050},{"id":"indian-ceramic","labelEn":"Indian Ceramic","labelAm":"የህንድ ሴራሚክ","materialMinOverride":2200,"materialMaxOverride":3400,"laborMinOverride":750,"laborMaxOverride":1100},{"id":"china-ceramic","labelEn":"China Ceramic","labelAm":"የቻይና ሴራሚክ","materialMinOverride":2500,"materialMaxOverride":4200,"laborMinOverride":800,"laborMaxOverride":1150}]',
  NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'ceramic-skirting';

-- 04. Electrical Installation & Fitting Work (4.1 Wire, 4.2 Gypsum Lights, 4.3 Quote Fitting)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'wire-installation-points', '4.1', 'Wire Installation (Socket, Switch & Lighting)', 'የሽቦ ዝርጋታ (ሶኬት፣ ስዊች እና መብራት)',
  'point', 32.00, 1.00, 'etb_range',
  650.00, 1100.00, 450.00, 750.00,
  NULL, NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-magnetic-light', '4.2', 'Gypsum Magnetic Light', 'ማግኔቲክ መብራት (ለጂፕሰም ቦርድ)',
  'meter', 18.00, 1.00, 'etb_range',
  1800.00, 3200.00, 450.00, 700.00,
  NULL, NULL, NULL, 2, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-aluminium-light', '4.2', 'Gypsum Aluminium Profile Light', 'አልሙኒየም ፕሮፋይል መብራት',
  'meter', 22.00, 1.00, 'etb_range',
  1100.00, 2000.00, 350.00, 600.00,
  NULL, NULL, NULL, 3, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-spot-light', '4.2', 'Spot Light (Single)', 'ነጠላ ስፖት ላይት',
  'point', 24.00, 1.00, 'etb_range',
  550.00, 1150.00, 250.00, 450.00,
  NULL, NULL, NULL, 4, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'gypsum-shadow-light', '4.2', 'Shadow Light (Concealed Cove)', 'ሻዶው መብራት (የተደበቀ)',
  'meter', 28.00, 1.00, 'etb_range',
  750.00, 1450.00, 300.00, 550.00,
  NULL, NULL, NULL, 5, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'main-lighting-socket-breaker', '4.3', 'Main Light, Socket, Switch & Breaker Fitting', 'ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር ገጠማ',
  'set', 1.00, 1.00, 'quality_quote',
  0.00, 0.00, 0.00, 0.00,
  NULL,
  'Depends on Material Quality (chandeliers, sockets, switches & breaker brand selection)',
  'በሚመረጠው የእቃ ጥራት (ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር) ይወሰናል',
  6, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';

-- 05. Sanitary Work (5.1 PPR Line, 5.2 Fitting Works Quote)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'ppr-line-installation', '5.1', 'PPR Water Line Installation', 'የPPR ቧንቧ መስመር ዝርጋታ',
  'meter', 45.00, 1.00, 'etb_range',
  600.00, 1100.00, 450.00, 750.00,
  NULL, NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'sanitary-work';

INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'sanitary-fixture-fitting', '5.2', 'Sanitary Fitting (WC, HW, FD, Shower & Accessories)', 'የሳኒተሪ እቃዎች ገጠማ (WC, HW, FD, ሻወር እና መለዋወጫዎች)',
  'set', 2.00, 1.00, 'quality_quote',
  0.00, 0.00, 0.00, 0.00,
  NULL,
  'Depends on Material Quality (WC, Hand Washbasin, Floor Drain, Shower & Accessories)',
  'በሚመረጠው የሳኒተሪ እቃ ጥራት (WC፣ መታጠቢያ፣ ሻወር እና መለዋወጫዎች) ይወሰናል',
  2, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'sanitary-work';

-- 06. Aluminium Window and Door (Silver / Black / Brown)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'aluminium-window-door-work', '6', 'Aluminium Window & Door', 'የአልሙኒየም መስኮት እና በር',
  'sqm', 22.00, 1.00, 'etb_range',
  7200.00, 9500.00, 1800.00, 2600.00,
  '[{"id":"silver","labelEn":"Silver Profile","labelAm":"ሲልቨር አልሙኒየም","materialMinOverride":7200,"materialMaxOverride":9500,"laborMinOverride":1800,"laborMaxOverride":2600},{"id":"black","labelEn":"Black Profile","labelAm":"ጥቁር አልሙኒየም","materialMinOverride":8400,"materialMaxOverride":11200,"laborMinOverride":2000,"laborMaxOverride":2800},{"id":"brown","labelEn":"Brown Profile","labelAm":"ቡናማ አልሙኒየም","materialMinOverride":8000,"materialMaxOverride":10600,"laborMinOverride":1900,"laborMaxOverride":2700}]',
  NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'aluminium-window-door';

-- 07. Internal Painting (Jotun / SILCOT / Local product)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'internal-painting-work', '7', 'Internal Wall & Ceiling Painting', 'የውስጥ ግድግዳ እና ጣሪያ ቀለም',
  'sqm', 280.00, 1.00, 'etb_range',
  480.00, 780.00, 260.00, 420.00,
  '[{"id":"jotun","labelEn":"Jotun","labelAm":"ጆቱን (Jotun)","materialMinOverride":480,"materialMaxOverride":780,"laborMinOverride":260,"laborMaxOverride":420},{"id":"silcot","labelEn":"SILCOT","labelAm":"ሲልኮት (SILCOT)","materialMinOverride":440,"materialMaxOverride":720,"laborMinOverride":250,"laborMaxOverride":400},{"id":"local","labelEn":"Local Product","labelAm":"የሀገር ውስጥ ቀለም","materialMinOverride":240,"materialMaxOverride":420,"laborMinOverride":220,"laborMaxOverride":360}]',
  NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'internal-painting';

-- 08. External Painting (Jotun / Contextra / Quartz)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'external-painting-work', '8', 'External Facade Painting', 'የውጭ ግድግዳ ቀለም',
  'sqm', 160.00, 1.00, 'etb_range',
  620.00, 950.00, 350.00, 550.00,
  '[{"id":"jotun-ext","labelEn":"Jotun Exterior","labelAm":"ጆቱን (Jotun)","materialMinOverride":620,"materialMaxOverride":950,"laborMinOverride":350,"laborMaxOverride":550},{"id":"contextra","labelEn":"Contextra","labelAm":"ኮንቴክስትራ (Contextra)","materialMinOverride":680,"materialMaxOverride":1050,"laborMinOverride":380,"laborMaxOverride":580},{"id":"quartz","labelEn":"Quartz","labelAm":"ኳርትዝ (Quartz)","materialMinOverride":750,"materialMaxOverride":1200,"laborMinOverride":420,"laborMaxOverride":650}]',
  NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'external-painting';

-- 09. Special Painting (SILCOT Turkey / ADOLIS Italy)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'special-painting-work', '9', 'Special Decorative Painting', 'ልዩ ዲኮሬቲቭ ቀለም',
  'sqm', 45.00, 1.00, 'etb_range',
  1250.00, 1950.00, 650.00, 980.00,
  '[{"id":"silcot-turkey","labelEn":"SILCOT (Turkey)","labelAm":"ሲልኮት ቱርክ (SILCOT Turkey)","materialMinOverride":1250,"materialMaxOverride":1950,"laborMinOverride":650,"laborMaxOverride":980},{"id":"adolis-italy","labelEn":"ADOLIS (Italy)","labelAm":"አዶሊስ ጣሊያን (ADOLIS Italy)","materialMinOverride":1650,"materialMaxOverride":2650,"laborMinOverride":800,"laborMaxOverride":1250}]',
  NULL, NULL, 1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'special-painting';

-- 10. Other Decoration Work (Quote / Depends on Material Quality)
INSERT INTO `estimator_trade_items` (
  `estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`,
  `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`,
  `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`,
  `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`
)
SELECT t.id, 'other-decoration-work', '10', 'Other Decoration Work (Custom Design & Features)', 'ሌሎች የማስዋቢያ ሥራዎች',
  'quote', 1.00, 1.00, 'quality_quote',
  0.00, 0.00, 0.00, 0.00,
  NULL,
  'Depends on custom design, CNC/timber cladding, TV wall panels & material quality',
  'በተመረጠው ዲዛይን፣ የእንጨት/ብረት ማስዋቢያ እና የእቃ ጥራት መሰረት ዋጋው ይወሰናል',
  1, 1
FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'other-decoration';

-- -----------------------------------------------------------------------------
-- 4. Sync `services` Table to Clean 01–10 Owner Finishing Breakdown (on initial upgrade)
-- -----------------------------------------------------------------------------
UPDATE `services`
SET `deleted_at` = NOW(), `is_published` = 0
WHERE @mhf_has_trade_items = 0
  AND `slug` IN (
    'aluminum-metal-works',
    'painting-decorative-works',
    'cornice-gypsum-works',
    'electrical-lighting-installation',
    'plumbing-water-line-works',
    'floor-wall-tiling'
  );

INSERT INTO `services` (
  `slug`, `title_en`, `title_am`, `description_en`, `description_am`,
  `price_from`, `price_to`, `unit`, `is_published`, `sort_order`, `deleted_at`
)
SELECT
  src.`slug`, src.`title_en`, src.`title_am`, src.`description_en`, src.`description_am`,
  src.`price_from`, src.`price_to`, src.`unit`, 1, src.`sort_order`, NULL
FROM (
  SELECT 'gypsum-board' AS `slug`, 'Gypsum Board' AS `title_en`, 'የጂፕሰም ቦርድ ሥራዎች' AS `title_am`, 'China Board, Local Board, and Gypsum Frame (ፍሬም) ceiling and wall partitions.' AS `description_en`, 'የቻይና ጂፕሰም ቦርድ፣ የሀገር ውስጥ ጂፕሰም ቦርድ እና የጂፕሰም ፍሬም ሥራዎች።' AS `description_am`, 600.00 AS `price_from`, 2300.00 AS `price_to`, 'm2 / m' AS `unit`, 1 AS `sort_order`
  UNION ALL SELECT 'gypsum-chack', 'Gypsum Chack (Wall & Cornice)', 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)', 'Smooth gypsum chack leveling and cornice finishing for interior walls and ceilings.', 'ለውስጥ ግድግዳ እና ኮርኒስ የሚሰራ የጂፕሰም ቻክ ማስተካከያ እና ፊኒሺንግ ሥራ።', 580.00, 940.00, 'm2', 2
  UNION ALL SELECT 'ceramic-skirting', 'Ceramic Works with Skirting', 'የሴራሚክ እና ስከርቲንግ ሥራዎች', 'Floor and wall tiling with matching skirting in Local, Indian, or China ceramic grades.', 'የሀገር ውስጥ፣ የህንድ እና የቻይና ሴራሚክ ወለል/ግድግዳ ንጣፍ ከስከርቲንግ ጋር።', 2100.00, 5350.00, 'm2', 3
  UNION ALL SELECT 'electrical-fitting', 'Electrical Installation & Fitting', 'የኤሌክትሪክ ዝርጋታ እና ገጠማ', '4.1 Wire points (socket/switch/light); 4.2 Gypsum magnetic, aluminium, spot & shadow lights; 4.3 Main light, socket, switch & breaker fitting (depends on material quality).', '4.1 የሽቦ ዝርጋታ፣ 4.2 ለጂፕሰም ቦርድ ማግኔቲክ/አልሙኒየም/ስፖት/ሻዶው መብራቶች፣ 4.3 ዋና መብራትና ብሬከር ገጠማ (በእቃ ጥራት የሚወሰን)።', 800.00, 3900.00, 'point / m', 4
  UNION ALL SELECT 'sanitary-work', 'Sanitary Work (ቧንቧ ስራ)', 'የቧንቧ እና ሳኒተሪ ሥራዎች', '5.1 PPR water line installation; 5.2 Sanitary fittings (WC, HW, FD, shower & accessories — depends on material quality).', '5.1 የPPR ቧንቧ መስመር ዝርጋታ፣ 5.2 የWC፣ HW፣ FD፣ ሻወር እና መለዋወጫዎች ገጠማ (በእቃ ጥራት የሚወሰን)።', 1050.00, 1850.00, 'm / set', 5
  UNION ALL SELECT 'aluminium-window-door', 'Aluminium Window & Door', 'የአልሙኒየም መስኮት እና በር', 'Custom fabricated sliding and casement aluminium windows & doors in Silver, Black, or Brown profiles.', 'በሲልቨር፣ በጥቁር እና በቡናማ አልሙኒየም የሚዘጋጁ ዘመናዊ መስኮቶች እና በሮች።', 9000.00, 14000.00, 'm2', 6
  UNION ALL SELECT 'internal-painting', 'Internal Painting', 'የውስጥ ቀለም ሥራዎች', 'Washable and durable interior wall & ceiling painting using Jotun, SILCOT, or Local products.', 'በጆቱን፣ በሲልኮት ወይም በሀገር ውስጥ ምርቶች የሚሰራ የውስጥ ግድግዳ እና ጣሪያ ቀለም።', 460.00, 1200.00, 'm2', 7
  UNION ALL SELECT 'external-painting', 'External Painting', 'የውጭ ቀለም ሥራዎች', 'Weather-resistant exterior facade finishes using Jotun Exterior, Contextra, or Quartz coatings.', 'በጆቱን፣ በኮንቴክስትራ እና በኳርትዝ የሚሰራ የውጭ ግድግዳ መከላከያ ቀለም።', 970.00, 1850.00, 'm2', 8
  UNION ALL SELECT 'special-painting', 'Special Painting', 'ልዩ ዲኮሬቲቭ ቀለሞች', 'Signature imported decorative wall textures including SILCOT (Turkey) and ADOLIS (Italy).', 'ልዩ የቱርክ ሲልኮት (SILCOT Turkey) እና የጣሊያን አዶሊስ (ADOLIS Italy) ዲኮሬቲቭ ቀለሞች።', 1900.00, 3900.00, 'm2', 9
  UNION ALL SELECT 'other-decoration', 'Other Decoration Work', 'ሌሎች የማስዋቢያ ሥራዎች', 'Bespoke architectural wall accents, TV units, timber slatting, and custom finishing details quoted by specification.', 'ልዩ የግድግዳ ማስዋቢያዎች፣ የቲቪ ፓኔሎች እና በዲዛይን ጥራት የሚወሰኑ ሥራዎች።', NULL, NULL, 'quote', 10
) AS src
WHERE @mhf_has_trade_items = 0
ON DUPLICATE KEY UPDATE
  `title_en` = VALUES(`title_en`),
  `title_am` = VALUES(`title_am`),
  `description_en` = VALUES(`description_en`),
  `description_am` = VALUES(`description_am`),
  `price_from` = VALUES(`price_from`),
  `price_to` = VALUES(`price_to`),
  `unit` = VALUES(`unit`),
  `is_published` = 1,
  `sort_order` = VALUES(`sort_order`),
  `deleted_at` = NULL;
