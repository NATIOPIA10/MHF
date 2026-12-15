-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 020_construction_inquiry_fields.sql
-- Adds site_location, property_category (Residential/Commercial), and
-- desired_style (Classic/Luxury/Medium / Standard) columns to `inquiries`.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+ (no hardcoded USE db).
-- =============================================================================

SET NAMES utf8mb4;

SET @mhf_has_inq_site_location := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'inquiries'
    AND COLUMN_NAME = 'site_location'
);

SET @mhf_sql_inq_site_location := IF(
  @mhf_has_inq_site_location = 0,
  'ALTER TABLE `inquiries` ADD COLUMN `site_location` VARCHAR(191) NULL DEFAULT NULL AFTER `email`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_inq_site_location;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_inq_prop_cat := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'inquiries'
    AND COLUMN_NAME = 'property_category'
);

SET @mhf_sql_inq_prop_cat := IF(
  @mhf_has_inq_prop_cat = 0,
  'ALTER TABLE `inquiries` ADD COLUMN `property_category` VARCHAR(40) NULL DEFAULT NULL AFTER `property_type`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_inq_prop_cat;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_inq_style := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'inquiries'
    AND COLUMN_NAME = 'desired_style'
);

SET @mhf_sql_inq_style := IF(
  @mhf_has_inq_style = 0,
  'ALTER TABLE `inquiries` ADD COLUMN `desired_style` VARCHAR(60) NULL DEFAULT NULL AFTER `area_sqm`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_inq_style;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;
