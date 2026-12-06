-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Creates DB-driven estimator tables (`estimator_trades`,
-- `estimator_trade_materials`), seeds default labor base rates + material
-- consumption formulas linked to `materials`, and stores property/tier
-- multipliers in `settings`.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

USE `mhf_db`;

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `estimator_trades` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trade_key` VARCHAR(100) NOT NULL,
  `label_en` VARCHAR(160) NOT NULL,
  `label_am` VARCHAR(160) NOT NULL,
  `labor_min_per_day` DECIMAL(12,2) NOT NULL DEFAULT 600.00,
  `labor_max_per_day` DECIMAL(12,2) NOT NULL DEFAULT 1000.00,
  `base_days` INT NOT NULL DEFAULT 10,
  `crew_size` INT NOT NULL DEFAULT 3,
  `labor_min_per_sqm` DECIMAL(12,2) NOT NULL DEFAULT 500.00,
  `labor_max_per_sqm` DECIMAL(12,2) NOT NULL DEFAULT 800.00,
  `labor_billing_mode` VARCHAR(20) NOT NULL DEFAULT 'per_day',
  `sort_order` INT NOT NULL DEFAULT 1,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_estimator_trade_key` (`trade_key`),
  KEY `idx_estimator_trades_active` (`deleted_at`, `is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `estimator_trade_materials` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `estimator_trade_id` BIGINT UNSIGNED NOT NULL,
  `material_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `category_fallback` VARCHAR(40) NOT NULL DEFAULT 'cement',
  `units_per_sqm` DECIMAL(10,4) NOT NULL DEFAULT 1.0000,
  `sort_order` INT NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_etm_trade` (`estimator_trade_id`, `sort_order`),
  KEY `idx_etm_material` (`material_id`),
  CONSTRAINT `fk_etm_trade`
    FOREIGN KEY (`estimator_trade_id`) REFERENCES `estimator_trades` (`id`)
    ON DELETE CASCADE,
  CONSTRAINT `fk_etm_material`
    FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`)
    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 1. Seed 6 Finishing Trades with Per-Day & Per-m² Labor Rates
-- -----------------------------------------------------------------------------
INSERT INTO `estimator_trades` (
  `trade_key`, `label_en`, `label_am`,
  `labor_min_per_day`, `labor_max_per_day`, `base_days`, `crew_size`,
  `labor_min_per_sqm`, `labor_max_per_sqm`, `labor_billing_mode`,
  `sort_order`, `is_active`
) VALUES
  ('Cornice & Gypsum Works',      'Cornice & Gypsum',     'ኮርኒስና ጂፕሰም',        600.00, 1000.00, 11, 4, 600.00,  900.00, 'per_sqm', 1, 1),
  ('Painting & Decorative Works', 'Painting & Decorative','ቀለምና ማስዋቢያ',         600.00, 1000.00, 10, 3, 380.00,  620.00, 'per_sqm', 2, 1),
  ('Floor & Wall Tiling',         'Floor & Wall Tiling',  'የወለልና ግድግዳ ንጣፍ',   600.00, 1000.00, 14, 4, 750.00, 1100.00, 'per_sqm', 3, 1),
  ('Electrical & Lighting',       'Electrical & Lighting','ኤሌክትሪክና መብራት',      600.00, 1000.00,  9, 3, 450.00,  680.00, 'per_day', 4, 1),
  ('Plumbing & Water Line',       'Plumbing & Water Line','ቧንቧና የውሃ መስመር',     600.00, 1000.00,  8, 3, 420.00,  650.00, 'per_day', 5, 1),
  ('Aluminum & Metal Works',      'Aluminum & Metal',     'አልሙኒየምና ብረታ ብረት',  600.00, 1000.00, 10, 4, 520.00,  820.00, 'per_sqm', 6, 1)
ON DUPLICATE KEY UPDATE
  `label_en` = VALUES(`label_en`),
  `label_am` = VALUES(`label_am`);

-- -----------------------------------------------------------------------------
-- 2. Seed Material Usage Recipes per Trade (only if table is currently empty)
--    Resolves actual material_id rows in `materials` by SKU/name or keeps
--    category_fallback so live DB supplier prices feed the calculation.
-- -----------------------------------------------------------------------------
SET @has_recipes := (SELECT COUNT(*) FROM `estimator_trade_materials`);

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku IN ('MAT-GYP-02', 'MAT-GYP-01') OR mc.slug = 'gypsum')
   ORDER BY CASE WHEN m.sku = 'MAT-GYP-02' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'gypsum', 0.3800, 1
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Cornice & Gypsum Works';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-GYP-03' OR mc.slug = 'gypsum')
   ORDER BY CASE WHEN m.sku = 'MAT-GYP-03' THEN 0 ELSE 1 END, m.id DESC LIMIT 1),
  'gypsum', 0.8500, 2
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Cornice & Gypsum Works';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-PNT-01' OR mc.slug = 'paint')
   ORDER BY CASE WHEN m.sku = 'MAT-PNT-01' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'paint', 0.0500, 1
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Painting & Decorative Works';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-PNT-03' OR mc.slug = 'paint')
   ORDER BY CASE WHEN m.sku = 'MAT-PNT-03' THEN 0 ELSE 1 END, m.id DESC LIMIT 1),
  'paint', 0.0900, 2
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Painting & Decorative Works';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-TIL-01' OR mc.slug = 'tiles')
   ORDER BY CASE WHEN m.sku = 'MAT-TIL-01' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'tiles', 1.0500, 1
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Floor & Wall Tiling';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-CEM-03' OR mc.slug = 'cement')
   ORDER BY CASE WHEN m.sku = 'MAT-CEM-03' THEN 0 ELSE 1 END, m.id DESC LIMIT 1),
  'cement', 0.2200, 2
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Floor & Wall Tiling';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-CEM-02' OR mc.slug = 'cement')
   ORDER BY CASE WHEN m.sku = 'MAT-CEM-02' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'cement', 0.1400, 3
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Floor & Wall Tiling';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-ELC-01' OR mc.slug = 'electrical')
   ORDER BY CASE WHEN m.sku = 'MAT-ELC-01' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'electrical', 0.0250, 1
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Electrical & Lighting';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-ELC-02' OR mc.slug = 'electrical')
   ORDER BY CASE WHEN m.sku = 'MAT-ELC-02' THEN 0 ELSE 1 END, m.id DESC LIMIT 1),
  'electrical', 0.3000, 2
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Electrical & Lighting';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-PLM-01' OR mc.slug = 'plumbing')
   ORDER BY CASE WHEN m.sku = 'MAT-PLM-01' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'plumbing', 0.2800, 1
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Plumbing & Water Line';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-PLM-02' OR mc.slug = 'plumbing')
   ORDER BY CASE WHEN m.sku = 'MAT-PLM-02' THEN 0 ELSE 1 END, m.id DESC LIMIT 1),
  'plumbing', 0.0200, 2
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Plumbing & Water Line';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-WOD-01' OR mc.slug = 'wood')
   ORDER BY CASE WHEN m.sku = 'MAT-WOD-01' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'wood', 0.0500, 1
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Aluminum & Metal Works';

INSERT INTO `estimator_trade_materials` (`estimator_trade_id`, `material_id`, `category_fallback`, `units_per_sqm`, `sort_order`)
SELECT t.id,
  (SELECT m.id FROM `materials` m INNER JOIN `material_categories` mc ON mc.id = m.category_id
   WHERE m.deleted_at IS NULL AND (m.sku = 'MAT-HDW-02' OR mc.slug = 'hardware')
   ORDER BY CASE WHEN m.sku = 'MAT-HDW-02' THEN 0 ELSE 1 END, m.id ASC LIMIT 1),
  'hardware', 0.1200, 2
FROM `estimator_trades` t WHERE @has_recipes = 0 AND t.trade_key = 'Aluminum & Metal Works';

-- -----------------------------------------------------------------------------
-- 3. Seed Property Type & Finish Tier Multipliers into `settings`
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  (
    'estimator_property_multipliers',
    '[{"id":"Apartment","labelEn":"Apartment / Condo","labelAm":"አፓርትመንት / ኮንዶሚኒየም","multiplier":1.0},{"id":"Villa","labelEn":"Private Villa","labelAm":"ቪላ / የግል መኖሪያ","multiplier":1.08},{"id":"Commercial","labelEn":"Commercial / G+","labelAm":"የንግድ ህንፃ / G+","multiplier":1.12}]',
    'estimator'
  ),
  (
    'estimator_tier_multipliers',
    '[{"id":"standard","labelEn":"Standard","labelAm":"መደበኛ (Standard)","descEn":"Clean local/regional grades","descAm":"ጥራት ያለው መደበኛ ደረጃ","multiplier":1.0},{"id":"modern","labelEn":"Modern Plus","labelAm":"ዘመናዊ (Modern Plus)","descEn":"Decorative paint & LED coves","descAm":"ዲኮሬቲቭ ቀለም እና የውስጥ መብራት","multiplier":1.32},{"id":"executive","labelEn":"Executive","labelAm":"ልዩ (Executive)","descEn":"Imported stone & custom joinery","descAm":"የውጭ እብነበረድ እና ልዩ ዲዛይን","multiplier":1.72}]',
    'estimator'
  );
