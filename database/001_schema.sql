-- =============================================================================
-- Modern Home Finishing (MHF) - Complete Database Schema
-- Target Compatibility: MySQL 8.0+ AND MariaDB 10.4+ (Shared Linux / Plesk / Laragon)
-- Engine & Charset    : InnoDB, utf8mb4, utf8mb4_unicode_ci
--
-- DESIGN NOTES:
-- 1. Stored-procedure-free and trigger-free design:
--    All business logic (such as recording price_history rows on price updates
--    and generating unique inquiry reference_code values like MF-2026-0001) is
--    intentionally implemented in the PHP application layer inside transactions
--    rather than in database triggers or stored routines. This keeps migrations
--    and imports completely portable on restricted shared-hosting environments.
-- 2. No JSON columns: normalized child tables are used instead for full
--    MySQL 8.0 / MariaDB 10.4+ portability.
-- 3. Soft deletes: content tables use deleted_at (NULL = active row).
-- =============================================================================

CREATE DATABASE IF NOT EXISTS `mhf_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `mhf_db`;

SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- 1. users
-- Stores admin portal accounts (Owner and Editors) and login lockout state.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` ENUM('owner', 'editor') NOT NULL DEFAULT 'editor',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_login_at` DATETIME NULL DEFAULT NULL,
  `failed_logins` INT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`),
  KEY `idx_users_role_active` (`role`, `is_active`),
  KEY `idx_users_deleted_at` (`deleted_at`),
  KEY `idx_users_created_by` (`created_by`),
  KEY `idx_users_updated_by` (`updated_by`),
  CONSTRAINT `fk_users_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_users_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. password_resets
-- Stores hashed one-time password reset tokens with expiration timestamps.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `password_resets` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `token_hash` CHAR(64) NOT NULL,
  `expires_at` DATETIME NOT NULL,
  `used_at` DATETIME NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_password_resets_token_hash` (`token_hash`),
  KEY `idx_password_resets_user_id` (`user_id`),
  KEY `idx_password_resets_expires_at` (`expires_at`),
  CONSTRAINT `fk_password_resets_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. login_attempts
-- Tracks admin authentication attempts by email and IP for rate limiting.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(191) NOT NULL,
  `ip_address` VARCHAR(45) NOT NULL,
  `attempted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `success` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `idx_login_attempts_email_time` (`email`, `attempted_at`),
  KEY `idx_login_attempts_ip_time` (`ip_address`, `attempted_at`),
  KEY `idx_login_attempts_attempted_at` (`attempted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. rate_limits
-- Generic sliding/fixed window counters for throttling public inquiry forms.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `rate_limits` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `rate_key` VARCHAR(191) NOT NULL,
  `hits` INT UNSIGNED NOT NULL DEFAULT 1,
  `window_start` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rate_limits_rate_key` (`rate_key`),
  KEY `idx_rate_limits_window_start` (`window_start`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. activity_log
-- Insert-only audit trail recording admin actions across portal modules.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `activity_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `action` ENUM('login', 'logout', 'create', 'update', 'delete', 'restore', 'import', 'setting') NOT NULL,
  `module` VARCHAR(60) NOT NULL,
  `record_id` VARCHAR(64) NULL DEFAULT NULL,
  `summary` VARCHAR(500) NOT NULL,
  `ip_address` VARCHAR(45) NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_log_user_id` (`user_id`),
  KEY `idx_activity_log_module_created` (`module`, `created_at`),
  KEY `idx_activity_log_action_created` (`action`, `created_at`),
  KEY `idx_activity_log_created_at` (`created_at`),
  CONSTRAINT `fk_activity_log_user_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. media
-- Catalog of uploaded images with dimensions, MIME type, and bilingual alt text.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `media` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `original_name` VARCHAR(255) NOT NULL,
  `stored_name` VARCHAR(191) NOT NULL,
  `mime_type` VARCHAR(80) NOT NULL,
  `size_bytes` BIGINT UNSIGNED NOT NULL,
  `width` INT UNSIGNED NULL DEFAULT NULL,
  `height` INT UNSIGNED NULL DEFAULT NULL,
  `alt_en` VARCHAR(255) NULL DEFAULT NULL,
  `alt_am` VARCHAR(255) NULL DEFAULT NULL,
  `uploaded_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_media_stored_name` (`stored_name`),
  KEY `idx_media_uploaded_by` (`uploaded_by`),
  KEY `idx_media_mime_type` (`mime_type`),
  KEY `idx_media_deleted_at` (`deleted_at`),
  CONSTRAINT `fk_media_uploaded_by` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `media_blobs` (
  `stored_name` VARCHAR(191) NOT NULL,
  `mime_type` VARCHAR(80) NOT NULL DEFAULT 'image/jpeg',
  `size_bytes` INT UNSIGNED NOT NULL DEFAULT 0,
  `data` LONGBLOB NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`stored_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 7. settings
-- Key-value store for site contact details, social links, hero text, and alerts.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `settings` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `setting_key` VARCHAR(120) NOT NULL,
  `setting_value` TEXT NULL,
  `setting_group` VARCHAR(60) NOT NULL DEFAULT 'general',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_settings_setting_key` (`setting_key`),
  KEY `idx_settings_group` (`setting_group`),
  KEY `idx_settings_deleted_at` (`deleted_at`),
  KEY `idx_settings_created_by` (`created_by`),
  KEY `idx_settings_updated_by` (`updated_by`),
  CONSTRAINT `fk_settings_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_settings_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 8. company_profile
-- Single-row company overview (story, mission, vision, and headline metrics).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `company_profile` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `story_en` TEXT NOT NULL,
  `story_am` TEXT NULL,
  `mission_en` TEXT NOT NULL,
  `mission_am` TEXT NULL,
  `vision_en` TEXT NOT NULL,
  `vision_am` TEXT NULL,
  `years_experience` INT UNSIGNED NOT NULL DEFAULT 0,
  `projects_completed` INT UNSIGNED NOT NULL DEFAULT 0,
  `happy_clients` INT UNSIGNED NOT NULL DEFAULT 0,
  `logo_media_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_company_profile_logo` (`logo_media_id`),
  KEY `idx_company_profile_deleted_at` (`deleted_at`),
  KEY `idx_company_profile_created_by` (`created_by`),
  KEY `idx_company_profile_updated_by` (`updated_by`),
  CONSTRAINT `fk_company_profile_logo_media` FOREIGN KEY (`logo_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_company_profile_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_company_profile_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 9. team_members
-- Company leadership and finishing specialists shown on the profile section.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `team_members` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `role_en` VARCHAR(120) NOT NULL,
  `role_am` VARCHAR(120) NULL DEFAULT NULL,
  `bio_en` TEXT NULL,
  `bio_am` TEXT NULL,
  `photo_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_team_members_photo_id` (`photo_id`),
  KEY `idx_team_members_pub_sort` (`is_published`, `sort_order`),
  KEY `idx_team_members_deleted_at` (`deleted_at`),
  KEY `idx_team_members_created_by` (`created_by`),
  KEY `idx_team_members_updated_by` (`updated_by`),
  CONSTRAINT `fk_team_members_photo_id` FOREIGN KEY (`photo_id`) REFERENCES `media` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_team_members_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_team_members_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 10. services
-- Finishing service offerings and optional ETB price guide ranges.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `services` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(80) NOT NULL,
  `title_en` VARCHAR(160) NOT NULL,
  `title_am` VARCHAR(160) NULL DEFAULT NULL,
  `description_en` TEXT NOT NULL,
  `description_am` TEXT NULL,
  `price_from` DECIMAL(12,2) NULL DEFAULT NULL,
  `price_to` DECIMAL(12,2) NULL DEFAULT NULL,
  `unit` VARCHAR(40) NULL DEFAULT NULL,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_services_slug` (`slug`),
  KEY `idx_services_pub_sort` (`is_published`, `sort_order`),
  KEY `idx_services_deleted_at` (`deleted_at`),
  KEY `idx_services_created_by` (`created_by`),
  KEY `idx_services_updated_by` (`updated_by`),
  CONSTRAINT `chk_services_price_range` CHECK (`price_from` IS NULL OR `price_from` >= 0),
  CONSTRAINT `fk_services_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_services_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 11. projects
-- Portfolio of completed interior finishing projects shown on the website.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `projects` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title_en` VARCHAR(200) NOT NULL,
  `title_am` VARCHAR(200) NULL DEFAULT NULL,
  `description_en` TEXT NOT NULL,
  `description_am` TEXT NULL,
  `trade` VARCHAR(60) NOT NULL,
  `location` VARCHAR(160) NOT NULL,
  `area_sqm` DECIMAL(10,2) NULL DEFAULT NULL,
  `year` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  `work_status` ENUM('completed', 'ongoing') NOT NULL DEFAULT 'completed',
  `progress_pct` TINYINT UNSIGNED NULL DEFAULT NULL,
  `current_phase_en` VARCHAR(160) NULL DEFAULT NULL,
  `current_phase_am` VARCHAR(160) NULL DEFAULT NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `show_on_banner` TINYINT(1) NOT NULL DEFAULT 1,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `cover_media_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_projects_status_featured_sort` (`status`, `is_featured`, `sort_order`),
  KEY `idx_projects_work_status` (`work_status`, `show_on_banner`, `status`),
  KEY `idx_projects_trade` (`trade`),
  KEY `idx_projects_cover_media` (`cover_media_id`),
  KEY `idx_projects_deleted_at` (`deleted_at`),
  KEY `idx_projects_created_by` (`created_by`),
  KEY `idx_projects_updated_by` (`updated_by`),
  CONSTRAINT `fk_projects_cover_media` FOREIGN KEY (`cover_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_projects_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_projects_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 12. project_images
-- Ordered gallery images belonging to each finishing project.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `project_images` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `project_id` BIGINT UNSIGNED NOT NULL,
  `media_id` BIGINT UNSIGNED NOT NULL,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_project_images_proj_media` (`project_id`, `media_id`),
  KEY `idx_project_images_project_sort` (`project_id`, `sort_order`),
  KEY `idx_project_images_media_id` (`media_id`),
  CONSTRAINT `fk_project_images_project_id` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_project_images_media_id` FOREIGN KEY (`media_id`) REFERENCES `media` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 13. suppliers
-- Linked building material suppliers displayed on materials and supplier pages.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `suppliers` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name_en` VARCHAR(180) NOT NULL,
  `name_am` VARCHAR(180) NULL DEFAULT NULL,
  `description_en` TEXT NULL,
  `description_am` TEXT NULL,
  `category` VARCHAR(60) NOT NULL,
  `link_type` ENUM('supplier', 'subcontractor', 'partner') NOT NULL DEFAULT 'supplier',
  `phone` VARCHAR(40) NOT NULL,
  `email` VARCHAR(191) NULL DEFAULT NULL,
  `website` VARCHAR(255) NULL DEFAULT NULL,
  `address_en` VARCHAR(255) NULL DEFAULT NULL,
  `address_am` VARCHAR(255) NULL DEFAULT NULL,
  `linked_since` YEAR NULL DEFAULT NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `logo_media_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_suppliers_status_featured` (`status`, `is_featured`),
  KEY `idx_suppliers_category` (`category`),
  KEY `idx_suppliers_logo_media` (`logo_media_id`),
  KEY `idx_suppliers_deleted_at` (`deleted_at`),
  KEY `idx_suppliers_created_by` (`created_by`),
  KEY `idx_suppliers_updated_by` (`updated_by`),
  CONSTRAINT `fk_suppliers_logo_media` FOREIGN KEY (`logo_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_suppliers_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_suppliers_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 14. partners
-- Non-material partner firms (designers, engineering consultants, trades).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `partners` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name_en` VARCHAR(180) NOT NULL,
  `name_am` VARCHAR(180) NULL DEFAULT NULL,
  `description_en` TEXT NULL,
  `description_am` TEXT NULL,
  `category` VARCHAR(80) NOT NULL,
  `link_type` ENUM('partner', 'subcontractor', 'consultant') NOT NULL DEFAULT 'partner',
  `phone` VARCHAR(40) NOT NULL,
  `email` VARCHAR(191) NULL DEFAULT NULL,
  `website` VARCHAR(255) NULL DEFAULT NULL,
  `address_en` VARCHAR(255) NULL DEFAULT NULL,
  `address_am` VARCHAR(255) NULL DEFAULT NULL,
  `linked_since` YEAR NULL DEFAULT NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `logo_media_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_partners_status_featured` (`status`, `is_featured`),
  KEY `idx_partners_category` (`category`),
  KEY `idx_partners_logo_media` (`logo_media_id`),
  KEY `idx_partners_deleted_at` (`deleted_at`),
  KEY `idx_partners_created_by` (`created_by`),
  KEY `idx_partners_updated_by` (`updated_by`),
  CONSTRAINT `fk_partners_logo_media` FOREIGN KEY (`logo_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_partners_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_partners_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 15. material_categories
-- Categories organizing the building materials catalog (cement, tiles, etc.).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `material_categories` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug` VARCHAR(60) NOT NULL,
  `name_en` VARCHAR(120) NOT NULL,
  `name_am` VARCHAR(120) NULL DEFAULT NULL,
  `icon` VARCHAR(60) NOT NULL DEFAULT 'Boxes',
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_material_categories_slug` (`slug`),
  KEY `idx_material_categories_sort` (`sort_order`),
  KEY `idx_material_categories_deleted_at` (`deleted_at`),
  KEY `idx_material_categories_created_by` (`created_by`),
  KEY `idx_material_categories_updated_by` (`updated_by`),
  CONSTRAINT `fk_material_categories_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_material_categories_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 16. materials
-- Building materials catalog with bilingual specifications and unit labels.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `materials` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_id` BIGINT UNSIGNED NOT NULL,
  `sku` VARCHAR(64) NULL DEFAULT NULL,
  `name_en` VARCHAR(180) NOT NULL,
  `name_am` VARCHAR(180) NULL DEFAULT NULL,
  `brand` VARCHAR(120) NOT NULL,
  `spec_en` VARCHAR(180) NOT NULL,
  `spec_am` VARCHAR(180) NULL DEFAULT NULL,
  `unit_en` VARCHAR(40) NOT NULL,
  `unit_am` VARCHAR(40) NULL DEFAULT NULL,
  `description_en` TEXT NULL,
  `description_am` TEXT NULL,
  `image_initials` VARCHAR(4) NOT NULL DEFAULT 'MT',
  `image_media_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_materials_sku` (`sku`),
  KEY `idx_materials_category_status` (`category_id`, `status`),
  KEY `idx_materials_brand` (`brand`),
  KEY `idx_materials_image_media` (`image_media_id`),
  KEY `idx_materials_deleted_at` (`deleted_at`),
  KEY `idx_materials_created_by` (`created_by`),
  KEY `idx_materials_updated_by` (`updated_by`),
  CONSTRAINT `fk_materials_category_id` FOREIGN KEY (`category_id`) REFERENCES `material_categories` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_materials_image_media` FOREIGN KEY (`image_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_materials_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_materials_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 17. material_prices
-- Current supplier quote per material (at most one active row per pair).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `material_prices` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `material_id` BIGINT UNSIGNED NOT NULL,
  `supplier_id` BIGINT UNSIGNED NOT NULL,
  `price_etb` DECIMAL(12,2) NOT NULL,
  `in_stock` TINYINT(1) NOT NULL DEFAULT 1,
  `min_order` INT UNSIGNED NOT NULL DEFAULT 1,
  `price_updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_material_prices_pair` (`material_id`, `supplier_id`),
  KEY `idx_material_prices_supplier` (`supplier_id`),
  KEY `idx_material_prices_stock_price` (`in_stock`, `price_etb`),
  KEY `idx_material_prices_updated` (`price_updated_at`),
  KEY `idx_material_prices_deleted_at` (`deleted_at`),
  KEY `idx_material_prices_created_by` (`created_by`),
  KEY `idx_material_prices_updated_by` (`updated_by`),
  CONSTRAINT `chk_material_prices_positive` CHECK (`price_etb` >= 0 AND `min_order` >= 1),
  CONSTRAINT `fk_material_prices_material` FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_material_prices_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_material_prices_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_material_prices_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 18. price_history
-- Insert-only ledger of supplier price changes (written by PHP on price updates).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `price_history` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `material_id` BIGINT UNSIGNED NOT NULL,
  `supplier_id` BIGINT UNSIGNED NOT NULL,
  `old_price` DECIMAL(12,2) NULL DEFAULT NULL,
  `new_price` DECIMAL(12,2) NOT NULL,
  `changed_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `changed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `source` ENUM('manual', 'import') NOT NULL DEFAULT 'manual',
  PRIMARY KEY (`id`),
  KEY `idx_price_history_mat_sup_time` (`material_id`, `supplier_id`, `changed_at`),
  KEY `idx_price_history_supplier` (`supplier_id`),
  KEY `idx_price_history_changed_by` (`changed_by`),
  KEY `idx_price_history_changed_at` (`changed_at`),
  CONSTRAINT `fk_price_history_material` FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_price_history_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_price_history_changed_by` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 19. price_imports
-- Audit log of CSV bulk price imports per supplier.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `price_imports` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `supplier_id` BIGINT UNSIGNED NOT NULL,
  `filename` VARCHAR(255) NOT NULL,
  `rows_total` INT UNSIGNED NOT NULL DEFAULT 0,
  `rows_applied` INT UNSIGNED NOT NULL DEFAULT 0,
  `rows_rejected` INT UNSIGNED NOT NULL DEFAULT 0,
  `imported_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `imported_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_price_imports_supplier` (`supplier_id`),
  KEY `idx_price_imports_imported_by` (`imported_by`),
  KEY `idx_price_imports_imported_at` (`imported_at`),
  CONSTRAINT `fk_price_imports_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_price_imports_imported_by` FOREIGN KEY (`imported_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 20. properties
-- Real estate properties (houses, villas, apartments, land) marketed by MHF.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `properties` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title_en` VARCHAR(220) NOT NULL,
  `title_am` VARCHAR(220) NULL DEFAULT NULL,
  `type` ENUM('villa', 'apartment', 'condominium', 'townhouse', 'land', 'commercial') NOT NULL,
  `status` ENUM('available', 'reserved', 'sold') NOT NULL DEFAULT 'available',
  `price_etb` DECIMAL(12,2) NOT NULL,
  `price_negotiable` TINYINT(1) NOT NULL DEFAULT 0,
  `area` VARCHAR(100) NOT NULL,
  `city` VARCHAR(80) NOT NULL DEFAULT 'Addis Ababa',
  `address_en` VARCHAR(255) NOT NULL,
  `address_am` VARCHAR(255) NULL DEFAULT NULL,
  `bedrooms` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `bathrooms` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `area_sqm` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `plot_sqm` DECIMAL(10,2) NULL DEFAULT NULL,
  `floors` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `parking` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `year_built` SMALLINT UNSIGNED NULL DEFAULT NULL,
  `finish_level` ENUM('basic', 'standard', 'premium') NOT NULL DEFAULT 'standard',
  `finished_by_mhf` TINYINT(1) NOT NULL DEFAULT 0,
  `description_en` TEXT NOT NULL,
  `description_am` TEXT NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `listed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_properties_status_type` (`status`, `type`),
  KEY `idx_properties_area` (`area`),
  KEY `idx_properties_price` (`price_etb`),
  KEY `idx_properties_featured_listed` (`is_featured`, `listed_at`),
  KEY `idx_properties_deleted_at` (`deleted_at`),
  KEY `idx_properties_created_by` (`created_by`),
  KEY `idx_properties_updated_by` (`updated_by`),
  CONSTRAINT `chk_properties_price_positive` CHECK (`price_etb` >= 0),
  CONSTRAINT `fk_properties_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_properties_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 21. property_features
-- Normalized list of bilingual feature highlights for each property listing.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `property_features` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `property_id` BIGINT UNSIGNED NOT NULL,
  `feature_en` VARCHAR(180) NOT NULL,
  `feature_am` VARCHAR(180) NULL DEFAULT NULL,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_property_features_prop_sort` (`property_id`, `sort_order`),
  CONSTRAINT `fk_property_features_property` FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 22. property_images
-- Ordered photos linked to each property listing.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `property_images` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `property_id` BIGINT UNSIGNED NOT NULL,
  `media_id` BIGINT UNSIGNED NOT NULL,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_property_images_prop_media` (`property_id`, `media_id`),
  KEY `idx_property_images_prop_sort` (`property_id`, `sort_order`),
  KEY `idx_property_images_media_id` (`media_id`),
  CONSTRAINT `fk_property_images_property` FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_property_images_media` FOREIGN KEY (`media_id`) REFERENCES `media` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 23. ads
-- Scheduled promotional banners rendered across designated site placements.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `ads` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title_en` VARCHAR(180) NOT NULL,
  `title_am` VARCHAR(180) NULL DEFAULT NULL,
  `text_en` TEXT NOT NULL,
  `text_am` TEXT NULL,
  `image_media_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `link_url` VARCHAR(500) NOT NULL,
  `placement` ENUM('home_banner', 'materials_page', 'between_sections') NOT NULL DEFAULT 'home_banner',
  `starts_at` DATETIME NULL DEFAULT NULL,
  `ends_at` DATETIME NULL DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_ads_active_placement_dates` (`is_active`, `placement`, `starts_at`, `ends_at`),
  KEY `idx_ads_image_media` (`image_media_id`),
  KEY `idx_ads_deleted_at` (`deleted_at`),
  KEY `idx_ads_created_by` (`created_by`),
  KEY `idx_ads_updated_by` (`updated_by`),
  CONSTRAINT `fk_ads_image_media` FOREIGN KEY (`image_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ads_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ads_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 24. social_posts
-- Curated TikTok, YouTube, and Facebook posts displayed in the reels showcase.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `social_posts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `platform` ENUM('tiktok', 'youtube', 'facebook') NOT NULL,
  `url` VARCHAR(500) NOT NULL,
  `external_id` VARCHAR(120) NULL DEFAULT NULL,
  `caption_en` VARCHAR(300) NOT NULL,
  `caption_am` VARCHAR(300) NULL DEFAULT NULL,
  `is_featured` TINYINT(1) NOT NULL DEFAULT 0,
  `sort_order` INT UNSIGNED NOT NULL DEFAULT 0,
  `status` ENUM('draft', 'published') NOT NULL DEFAULT 'published',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_social_posts_status_sort` (`status`, `is_featured`, `sort_order`),
  KEY `idx_social_posts_platform` (`platform`),
  KEY `idx_social_posts_deleted_at` (`deleted_at`),
  KEY `idx_social_posts_created_by` (`created_by`),
  KEY `idx_social_posts_updated_by` (`updated_by`),
  CONSTRAINT `fk_social_posts_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_social_posts_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 25. inquiries
-- Customer leads from quote, material price, property, and general forms.
-- Note: reference_code (e.g. MF-2026-0001) is generated by PHP in a transaction.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `inquiries` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `reference_code` VARCHAR(32) NOT NULL,
  `type` ENUM('quote', 'material_price', 'property', 'general') NOT NULL DEFAULT 'quote',
  `status` ENUM('new', 'contacted', 'quoted', 'won', 'closed') NOT NULL DEFAULT 'new',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `customer_name` VARCHAR(160) NOT NULL,
  `phone` VARCHAR(40) NOT NULL,
  `email` VARCHAR(191) NULL DEFAULT NULL,
  `site_location` VARCHAR(191) NULL DEFAULT NULL,
  `property_type` VARCHAR(80) NULL DEFAULT NULL,
  `property_category` VARCHAR(40) NULL DEFAULT NULL,
  `area_sqm` VARCHAR(40) NULL DEFAULT NULL,
  `desired_style` VARCHAR(60) NULL DEFAULT NULL,
  `message` TEXT NOT NULL,
  `material_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `supplier_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `quoted_price` DECIMAL(12,2) NULL DEFAULT NULL,
  `property_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `source_page` VARCHAR(191) NULL DEFAULT NULL,
  `ip_address` VARCHAR(45) NULL DEFAULT NULL,
  `user_agent_hash` CHAR(64) NULL DEFAULT NULL,
  `assigned_to` BIGINT UNSIGNED NULL DEFAULT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `deleted_at` DATETIME NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_inquiries_reference_code` (`reference_code`),
  KEY `idx_inquiries_status_read_created` (`status`, `is_read`, `created_at`),
  KEY `idx_inquiries_type_created` (`type`, `created_at`),
  KEY `idx_inquiries_material` (`material_id`),
  KEY `idx_inquiries_supplier` (`supplier_id`),
  KEY `idx_inquiries_property` (`property_id`),
  KEY `idx_inquiries_assigned_to` (`assigned_to`),
  KEY `idx_inquiries_deleted_at` (`deleted_at`),
  KEY `idx_inquiries_created_by` (`created_by`),
  KEY `idx_inquiries_updated_by` (`updated_by`),
  CONSTRAINT `fk_inquiries_material` FOREIGN KEY (`material_id`) REFERENCES `materials` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_inquiries_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_inquiries_property` FOREIGN KEY (`property_id`) REFERENCES `properties` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_inquiries_assigned_to` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_inquiries_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_inquiries_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 26. inquiry_trades
-- Normalized list of finishing trades selected inside a quote inquiry.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `inquiry_trades` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_id` BIGINT UNSIGNED NOT NULL,
  `trade` VARCHAR(80) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_inquiry_trades_pair` (`inquiry_id`, `trade`),
  KEY `idx_inquiry_trades_trade` (`trade`),
  CONSTRAINT `fk_inquiry_trades_inquiry` FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 27. inquiry_notes
-- Internal staff follow-up notes attached to an inquiry.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `inquiry_notes` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_id` BIGINT UNSIGNED NOT NULL,
  `user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `note` TEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_inquiry_notes_inquiry_created` (`inquiry_id`, `created_at`),
  KEY `idx_inquiry_notes_user_id` (`user_id`),
  CONSTRAINT `fk_inquiry_notes_inquiry` FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_inquiry_notes_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 28. notification_log
-- Record of outbound SMTP email notifications dispatched for new inquiries.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `notification_log` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `inquiry_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `to_email` VARCHAR(191) NOT NULL,
  `subject` VARCHAR(255) NOT NULL,
  `status` ENUM('sent', 'failed') NOT NULL DEFAULT 'sent',
  `error` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_notification_log_inquiry` (`inquiry_id`),
  KEY `idx_notification_log_status_created` (`status`, `created_at`),
  CONSTRAINT `fk_notification_log_inquiry` FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =============================================================================
-- PORTABLE VIEWS (Compatible with MySQL 8.0+ and MariaDB 10.4+)
-- =============================================================================

-- Lowest active in-stock price per published material with deterministic tie-breaking.
CREATE OR REPLACE VIEW `v_material_best_price` AS
SELECT
  m.id AS material_id,
  m.name_en AS material_name_en,
  m.name_am AS material_name_am,
  m.brand,
  m.unit_en,
  m.unit_am,
  mc.id AS category_id,
  mc.slug AS category_slug,
  mc.name_en AS category_name_en,
  mc.name_am AS category_name_am,
  mp.price_etb AS best_price_etb,
  mp.min_order,
  mp.price_updated_at,
  s.id AS supplier_id,
  s.name_en AS supplier_name_en,
  s.name_am AS supplier_name_am
FROM material_prices mp
INNER JOIN materials m ON m.id = mp.material_id
INNER JOIN material_categories mc ON mc.id = m.category_id
INNER JOIN suppliers s ON s.id = mp.supplier_id
WHERE mp.deleted_at IS NULL
  AND mp.in_stock = 1
  AND m.deleted_at IS NULL
  AND m.status = 'published'
  AND mc.deleted_at IS NULL
  AND s.deleted_at IS NULL
  AND s.status = 'published'
  AND NOT EXISTS (
    SELECT 1
    FROM material_prices mp2
    INNER JOIN suppliers s2 ON s2.id = mp2.supplier_id
    WHERE mp2.material_id = mp.material_id
      AND mp2.deleted_at IS NULL
      AND mp2.in_stock = 1
      AND s2.deleted_at IS NULL
      AND s2.status = 'published'
      AND (
        mp2.price_etb < mp.price_etb
        OR (mp2.price_etb = mp.price_etb AND mp2.supplier_id < mp.supplier_id)
      )
  );

-- Active supplier price rows not updated within the last 14 days.
CREATE OR REPLACE VIEW `v_stale_prices` AS
SELECT
  mp.id AS price_id,
  mp.material_id,
  m.name_en AS material_name_en,
  m.brand,
  mp.supplier_id,
  s.name_en AS supplier_name_en,
  s.phone AS supplier_phone,
  mp.price_etb,
  mp.in_stock,
  mp.min_order,
  mp.price_updated_at,
  TIMESTAMPDIFF(DAY, mp.price_updated_at, NOW()) AS age_days
FROM material_prices mp
INNER JOIN materials m ON m.id = mp.material_id
INNER JOIN suppliers s ON s.id = mp.supplier_id
WHERE mp.deleted_at IS NULL
  AND m.deleted_at IS NULL
  AND s.deleted_at IS NULL
  AND mp.price_updated_at < (NOW() - INTERVAL 14 DAY);

-- Aggregated inquiry counts grouped by inquiry type and workflow status.
CREATE OR REPLACE VIEW `v_inquiry_summary` AS
SELECT
  i.type,
  i.status,
  COUNT(*) AS total_count,
  SUM(CASE WHEN i.is_read = 0 THEN 1 ELSE 0 END) AS unread_count
FROM inquiries i
WHERE i.deleted_at IS NULL
GROUP BY i.type, i.status;

-- Promotional banners that are active and currently within their schedule window.
CREATE OR REPLACE VIEW `v_active_ads` AS
SELECT
  a.id,
  a.title_en,
  a.title_am,
  a.text_en,
  a.text_am,
  a.image_media_id,
  a.link_url,
  a.placement,
  a.starts_at,
  a.ends_at
FROM ads a
WHERE a.deleted_at IS NULL
  AND a.is_active = 1
  AND (a.starts_at IS NULL OR a.starts_at <= NOW())
  AND (a.ends_at IS NULL OR a.ends_at >= NOW());
