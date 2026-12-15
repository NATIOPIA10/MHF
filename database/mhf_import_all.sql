-- Modern Home Finishing (MHF) - Combined Portable SQL Import
-- Target: any pre-created MySQL 8.0+ / MariaDB 10.4+ database (e.g. `mhf`)
SET NAMES utf8mb4;

-- >>> BEGIN 001_schema.sql <<<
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
-- >>> END 001_schema.sql <<<

-- >>> BEGIN 002_seed_reference.sql <<<
-- =============================================================================
-- Modern Home Finishing (MHF) - Reference Seed Data
-- Safe for BOTH live and test databases.
-- Contains NO admin users and NO passwords (use create_owner.php via CLI).
-- Compatible with MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================



SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- 1. Material Categories (8 standard finishing categories)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `material_categories` (`id`, `slug`, `name_en`, `name_am`, `icon`, `sort_order`) VALUES
  (1, 'cement',     'Cement & Mortar',        'ሲሚንቶ እና ሞርታር',         'Package',    1),
  (2, 'tiles',      'Tiles & Stone',          'ሴራሚክ እና ድንጋይ',          'Grid3x3',    2),
  (3, 'paint',      'Paint & Coatings',       'ቀለም እና መከላከያዎች',       'Paintbrush', 3),
  (4, 'gypsum',     'Gypsum & Ceilings',      'ጂፕሰም እና ጣሪያ',           'Layers',     4),
  (5, 'electrical', 'Electrical & Lighting',  'ኤሌክትሪክ እና መብራት',       'Zap',        5),
  (6, 'plumbing',   'Plumbing & Sanitary',    'ቧንቧ እና ሳኒታሪ',           'Droplets',   6),
  (7, 'wood',       'Wood & Laminates',       'እንጨት እና ላሚኔት',          'Trees',      7),
  (8, 'hardware',   'Hardware & Fasteners',   'ሃርድዌር እና መገጣጠሚያዎች',    'Wrench',     8);

-- -----------------------------------------------------------------------------
-- 2. Default Site Settings (placeholder/empty values to customize in Admin)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('contact_phone',            '',                              'contact'),
  ('contact_email',            '',                              'contact'),
  ('office_address_en',        'Addis Ababa, Ethiopia',         'contact'),
  ('office_address_am',        'አዲስ አበባ፣ ኢትዮጵያ',              'contact'),
  ('working_hours_en',         'Mon - Sat, 8:30 AM - 6:00 PM',  'contact'),
  ('working_hours_am',         'ሰኞ - ቅዳሜ፣ 2:30 - 12:00',       'contact'),
  ('hero_headline_en',         'Modern Home Finishing',         'hero'),
  ('hero_headline_am',         'ሞደርን ሆም ፊኒሺንግ',              'hero'),
  ('hero_subtitle_en',         '',                              'hero'),
  ('hero_subtitle_am',         '',                              'hero'),
  ('social_tiktok_url',        '',                              'social'),
  ('social_tiktok_enabled',    '0',                             'social'),
  ('social_telegram_url',      '',                              'social'),
  ('social_telegram_enabled',  '0',                             'social'),
  ('social_youtube_url',       '',                              'social'),
  ('social_youtube_enabled',   '0',                             'social'),
  ('social_facebook_url',      '',                              'social'),
  ('social_facebook_enabled',  '0',                             'social'),
  ('social_instagram_url',     '',                              'social'),
  ('social_instagram_enabled', '0',                             'social'),
  ('alert_recipient_email',    '',                              'notifications'),
  ('alert_from_name',          'Modern Home Finishing',         'notifications'),
  ('stale_price_days',         '14',                            'pricing');

-- -----------------------------------------------------------------------------
-- 3. Single-Row Company Profile (empty placeholders ready for owner editing)
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `company_profile` (
  `id`,
  `story_en`,
  `story_am`,
  `mission_en`,
  `mission_am`,
  `vision_en`,
  `vision_am`,
  `years_experience`,
  `projects_completed`,
  `happy_clients`
) VALUES (
  1,
  '',
  NULL,
  '',
  NULL,
  '',
  NULL,
  0,
  0,
  0
);
-- >>> END 002_seed_reference.sql <<<

-- >>> BEGIN 005_real_company_data.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor) - Real Company Data Update
-- Replaces placeholder/sample settings, company profile, team, services, and
-- project showcase rows with verified company details.
-- Idempotent and compatible with MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================



SET NAMES utf8mb4;

-- -----------------------------------------------------------------------------
-- 1. Real Site Settings (Contact, Address, Hero & Verified Social Channels)
-- -----------------------------------------------------------------------------
INSERT INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('contact_phone',           '+251 960 131 020',                                         'contact'),
  ('office_address_en',       'Addis Ababa, opposite Lebu Medhane Alem',                  'contact'),
  ('office_address_am',       'አዲስ አበባ፣ ለቡ መድኃኔዓለም ፊት ለፊት',                           'contact'),
  ('working_hours_en',           'Mon – Sat · 8:30 AM – 6:00 PM',                                                     'contact'),
  ('working_hours_am',        'ሰኞ - ቅዳሜ፣ 2:30 - 12:00',                                  'contact'),
  ('hero_headline_en',        'Modern Home Finishing',                                    'hero'),
  ('hero_headline_am',        'ሞደርን ሆም ፊኒሺንግ',                                         'hero'),
  ('hero_subtitle_en',        'Building, Interior & Exterior Finishing Works',            'hero'),
  ('hero_subtitle_am',        'የህንፃ፣ የውስጥ እና የውጭ ፊኒሺንግ ሥራዎች',                          'hero'),
  ('license_name',               'TILAHUN BUILDING CONTRACTOR',                                                                         'general'),
  ('established_ec',             '2010 E.C.',                                                                                           'general'),
  ('value_quality_title_en',     'High Quality',                                                                                        'profile'),
  ('value_quality_title_am',     'ከፍተኛ ጥራት',                                                                                          'profile'),
  ('value_quality_desc_en',      'We deliver all our work with great care, ensuring that high quality standards are maintained.',        'profile'),
  ('value_quality_desc_am',      'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።',                          'profile'),
  ('value_punctuality_title_en', 'Punctuality',                                                                                         'profile'),
  ('value_punctuality_title_am', 'ሰዓት አክባሪነት',                                                                                         'profile'),
  ('value_punctuality_desc_en',  'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.',         'profile'),
  ('value_punctuality_desc_am',  'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።',                         'profile'),
  ('track_record_en',            'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.', 'profile'),
  ('track_record_am',            'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።', 'profile'),
  ('real_estate_projects',       'Trakon Real Estate, Noh Real Estate, Reality Real Estate, Palm Real Estate, Hosea Real Estate',         'profile'),
  ('addis_areas',                'Lebu, Jemo, Likanda, Bulbula, Bole, Gerji, Ayat, Haile Garment, Enkulal Fabrika, Piazza, Arat Kilo, Alem Bank, Legetafo', 'profile'),
  ('regional_cities',            'Adama, Ambo, Welenchiti, Harar, Dire Dawa',                                                          'profile'),
  ('social_tiktok_url',          'https://www.tiktok.com/@modernfinishing2026',                                                         'social'),
  ('social_tiktok_enabled',      '1',                                                                                                   'social'),
  ('social_telegram_url',        'https://t.me/Homefinishing',                                                                          'social'),
  ('social_telegram_enabled',    '1',                                                                                                   'social'),
  ('social_instagram_url',       'https://www.instagram.com/modernfinishing2026/',                                                      'social'),
  ('social_instagram_enabled',   '1',                                                                                                   'social'),
  ('social_facebook_url',        'https://www.facebook.com/modernfinishing2026',                                                        'social'),
  ('social_facebook_enabled',    '1',                                                                                                   'social'),
  ('social_youtube_url',         'https://www.youtube.com/@modernfinishing2026',                                                        'social'),
  ('social_youtube_enabled',     '1',                                                                                                   'social'),
  ('alert_from_name',            'Modern Home Finishing - Tilahun Building Contractor',                                                 'notifications')
ON DUPLICATE KEY UPDATE
  `setting_value` = VALUES(`setting_value`);

-- -----------------------------------------------------------------------------
-- 2. Company Profile (Est. 2010 E.C., Vision, Mission, 18+ Years Leadership)
-- -----------------------------------------------------------------------------
INSERT INTO `company_profile` (
  `id`, `story_en`, `story_am`, `mission_en`, `mission_am`, `vision_en`, `vision_am`,
  `years_experience`, `projects_completed`, `happy_clients`
) VALUES (
  1,
  'Established in 2010 E.C., Modern Home Finishing (Tilahun Building Contractor) is a leading firm specializing in building finishing, interior design, and decoration. Renowned for completing residential homes, apartments, villas, and modern commercial buildings to a high standard, the firm is led by General Manager Engineer Tilahun Geremew—bringing over 18 years of extensive construction and finishing experience. By combining high-quality materials, modern technologies, and skilled craftsmanship, we turn our clients’ dreams into reality.',
  'በ2010 ዓ.ም. የተመሰረተው ሞደርን ሆም ፊኒሺንግ (ጥላሁን የህንፃ ስራ ተቋራጭ) በህንፃ ማጠናቀቂያ፣ የውስጥ ዲዛይን እና ማስዋብ ሥራዎች ላይ የተሰማራ ግንባር ቀደም ድርጅት ነው። የመኖሪያ ቤቶችን፣ አፓርትመንቶችን፣ ቪላዎችን እና ዘመናዊ የንግድ ህንፃዎችን በከፍተኛ ጥራትና ውበት በማጠናቀቅ ይታወቃል። በዘርፉ ከ18 ዓመት በላይ ሰፊ ልምድ ባላቸው ዋና ስራ አስኪያጅ ኢንጂነር ጥላሁን ገረመው እየተመራ፣ ጥራት ያላቸውን ቁሳቁሶች፣ ዘመናዊ ቴክኖሎጂዎችን እና የባለሙያዎቻችንን ክህሎት በማቀናጀት የደንበኞቻችንን ህልም እውን እናደርጋለን።',
  'To provide our clients with modern, reliable, and high-quality finishing services at an affordable price.',
  'ለደንበኞቻችን ዘመናዊ፣ አስተማማኝ እና ከፍተኛ ጥራት ያለው የማጠናቀቂያ አገልግሎት በተመጣጣኝ ዋጋ ማቅረብ።',
  'To become a leading and highly-regarded institution in Ethiopia and East Africa, recognized for excellence and quality in building finishing and interior design works.',
  'በህንፃ ማጠናቀቂያ እና የውስጥ ዲዛይን ሥራዎች በላቀ ጥራትና ብቃት የሚታወቅ፣ በኢትዮጵያና በምስራቅ አፍሪካ ግንባር ቀደም እና ተመራጭ ተቋም መሆን።',
  18,
  120,
  110
)
ON DUPLICATE KEY UPDATE
  `story_en`         = VALUES(`story_en`),
  `story_am`         = VALUES(`story_am`),
  `mission_en`       = VALUES(`mission_en`),
  `mission_am`       = VALUES(`mission_am`),
  `vision_en`        = VALUES(`vision_en`),
  `vision_am`        = VALUES(`vision_am`),
  `years_experience` = VALUES(`years_experience`);

-- -----------------------------------------------------------------------------
-- 3. General Manager (Team Member #1) & Portrait Media
-- -----------------------------------------------------------------------------
INSERT INTO `media` (
  `original_name`, `stored_name`, `mime_type`, `size_bytes`, `alt_en`, `alt_am`, `deleted_at`
) VALUES (
  'photo_2026-12-03_13-17-24_25cb5e1e.jpg',
  '/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg',
  'image/jpeg',
  95521,
  'Engineer Tilahun Geremew, General Manager of Modern Home Finishing',
  'ኢንጂነር ጥላሁን ገረመው፣ የሞደርን ሆም ፊኒሺንግ ዋና ስራ አስኪያጅ',
  NULL
)
ON DUPLICATE KEY UPDATE
  `alt_en`     = VALUES(`alt_en`),
  `alt_am`     = VALUES(`alt_am`),
  `deleted_at` = NULL;

SET @gm_media_id := (
  SELECT `id` FROM `media`
  WHERE `stored_name` = '/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg'
  LIMIT 1
);

INSERT INTO `team_members` (`id`, `name`, `role_en`, `role_am`, `bio_en`, `bio_am`, `photo_id`, `sort_order`, `is_published`) VALUES
  (
    1,
    'Engineer Tilahun Geremew',
    'General Manager',
    'ዋና ስራ አስኪያጅ',
    'Over 18 years of extensive experience in the construction and building finishing sector, leading Modern Home Finishing (Tilahun Building Contractor, est. 2010 E.C.).',
    'በግንባታ እና በህንፃ ማጠናቀቂያ ዘርፍ ከ18 ዓመት በላይ ሰፊ ልምድ ያላቸው የሞደርን ሆም ፊኒሺንግ (ጥላሁን የህንፃ ስራ ተቋራጭ) ዋና ስራ አስኪያጅ።',
    @gm_media_id,
    1,
    1
  )
ON DUPLICATE KEY UPDATE
  `name`         = VALUES(`name`),
  `role_en`      = VALUES(`role_en`),
  `role_am`      = VALUES(`role_am`),
  `bio_en`       = VALUES(`bio_en`),
  `bio_am`       = VALUES(`bio_am`),
  `photo_id`     = COALESCE(`photo_id`, VALUES(`photo_id`)),
  `is_published` = 1,
  `deleted_at`   = NULL;

-- -----------------------------------------------------------------------------
-- 4. Official 6 Services Offered
-- -----------------------------------------------------------------------------
INSERT INTO `services` (`id`, `slug`, `title_en`, `title_am`, `description_en`, `description_am`, `is_published`, `sort_order`) VALUES
  (1, 'aluminum-metal-works',            'Aluminum and Metal Works',            'የአልሙኒየም እና የብረታ ብረት ሥራዎች', 'Modern Aluminum Windows and Doors; Various Metal Works and Security-Related Installations.', 'ዘመናዊ የአልሙኒየም መስኮቶችና በሮች እንዲሁም የተለያዩ የብረታ ብረት እና የደህንነት ሥራዎች።', 1, 1),
  (2, 'painting-decorative-works',       'Painting and Decorative Works',       'የቀለም እና የማስዋቢያ ሥራዎች',        'Interior Paints: Turkish and Italian decorative paints. Exterior Paints: Contextra, Jotun, Granite Finish & Quartz Paint.', 'የውስጥ ቀለሞች (የቱርክና የጣሊያን ዲኮሬቲቭ) እና የውጭ ቀለሞች (ኮንቴክስትራ፣ ጆቱን፣ ግራናይት ፊኒሽ እና ኳርትዝ)።', 1, 2),
  (3, 'cornice-gypsum-works',            'Cornice and Gypsum Works',            'የኮርኒስ እና የጂፕሰም ሥራዎች',       'Installation and finishing of modern gypsum designs; works involving integrated lighting.', 'ዘመናዊ የጂፕሰም ዲዛይኖችን እና ኮርኒሶችን ከተቀናጀ መብራት ጋር መግጠምና ማጠናቀቅ።', 1, 3),
  (4, 'electrical-lighting-installation','Electrical and Lighting Installation','የኤሌክትሪክ እና የመብራት ገጠማ',       'Complete electrical wiring; spotlights, LED strips, and chandeliers installation.', 'ሙሉ የኤሌክትሪክ ዝርጋታ፣ ስፖትላይቶች፣ የኤልኢዲ ስትሪፖች እና ቻንድለር መብራቶች ገጠማ።', 1, 4),
  (5, 'plumbing-water-line-works',       'Plumbing and Water Line Works',       'የቧንቧ እና የውሃ መስመር ሥራዎች',      'Plumbing installation for modern bathrooms and kitchens; installation and repair of sanitary fixtures.', 'ለዘመናዊ መታጠቢያ ቤቶች እና ኩሽናዎች የቧንቧ ዝርጋታ እና የሳኒተሪ ዕቃዎች ገጠማና ጥገና።', 1, 5),
  (6, 'floor-wall-tiling',               'Floor and Wall Tiling',               'የወለል እና የግድግዳ ንጣፍ ሥራዎች',    'Ceramic and Granite Tiling Works; Parquet Flooring Works.', 'የሴራሚክ እና የግራናይት ንጣፍ ሥራዎች እንዲሁም የፓርኬ ወለል ንጣፍ ሥራዎች።', 1, 6)
ON DUPLICATE KEY UPDATE
  `title_en`       = VALUES(`title_en`),
  `title_am`       = VALUES(`title_am`),
  `description_en` = VALUES(`description_en`),
  `description_am` = VALUES(`description_am`),
  `is_published`   = 1,
  `sort_order`     = VALUES(`sort_order`);

-- -----------------------------------------------------------------------------
-- 5. Replace Sample Project Rows (IDs 1..5) with Real Showcase Entries
-- -----------------------------------------------------------------------------
INSERT INTO `projects` (
  `id`, `title_en`, `title_am`, `description_en`, `description_am`,
  `trade`, `location`, `area_sqm`, `year`, `status`, `is_featured`, `sort_order`
) VALUES
  (1, 'Lebu & Jemo Modern Cornice & Gypsum Ceilings', 'ለቡ እና ጀሞ ዘመናዊ የጂፕሰምና ኮርኒስ ጣሪያ', 'Installation and finishing of multi-tier modern gypsum designs with integrated LED strip and spotlight illumination across G+4 apartments and residences.', 'በለቡ እና ጀሞ G+4 አፓርትመንቶች እና መኖሪያ ቤቶች የተሰራ ዘመናዊ የጂፕሰምና ኮርኒስ ጣሪያ ከተቀናጀ መብራት ጋር።', 'gypsum', 'Lebu & Jemo, Addis Ababa', 220.00, 2025, 'published', 1, 1),
  (2, 'Bole & Gerji Ceramic, Granite & Parquet Tiling', 'ቦሌ እና ገርጂ የሴራሚክ፣ ግራናይት እና ፓርኬ ንጣፍ', 'Precision floor and wall ceramic tiling, natural granite treads, and parquet flooring works delivered for residential villas and real estate developments.', 'በቦሌ እና ገርጂ ቪላዎችና ሪል እስቴቶች የተሰራ የሴራሚክ፣ ግራናይት ደረጃ እና ፓርኬ ወለል ንጣፍ።', 'ceramic', 'Bole & Gerji, Addis Ababa', 260.00, 2025, 'published', 1, 2),
  (3, 'Ayat & Bulbula Aluminum Doors & Security Metal Works', 'አያት እና ቡልቡላ የአልሙኒየም መስኮትና በር ሥራ', 'Modern aluminum windows and doors, precision glazing, and architectural metal and security-related installations for family villas and G+3 buildings.', 'በአያት እና ቡልቡላ ቪላዎች እና G+3 ህንፃዎች የተገጠሙ ዘመናዊ የአልሙኒየም መስኮቶች፣ በሮች እና የደህንነት ብረታ ብረት ሥራዎች።', 'furniture', 'Ayat & Bulbula, Addis Ababa', 180.00, 2026, 'published', 1, 3),
  (4, 'CMC & Piazza Decorative Paint, Electrical & Chandeliers', 'ሲኤምሲ እና ፒያሳ ዲኮሬቲቭ ቀለም እና የመብራት ገጠማ', 'Turkish and Italian interior decorative finishes paired with Contextra and Jotun exterior coatings, complete wiring, spotlights, LED strips, and chandeliers.', 'የቱርክ እና የጣሊያን የውስጥ ዲኮሬቲቭ ቀለሞች፣ ኮንቴክስትራ/ጆቱን የውጭ ቀለም እና ሙሉ የኤሌክትሪክና ቻንድለር ገጠማ።', 'paint-electrical', 'CMC & Piazza, Addis Ababa', 340.00, 2026, 'published', 1, 4),
  (5, 'G+5 Real Estate Bathroom & Kitchen Plumbing Works', 'G+5 ሪል እስቴት የመታጠቢያ እና ኩሽና ቧንቧ ሥራ', 'Full water line piping, bathroom and kitchen plumbing installations, and sanitary fixture fitting across multi-story apartment developments.', 'በG+5 የሪል እስቴት አፓርትመንቶች የተከናወነ ዘመናዊ የመታጠቢያ እና ኩሽና ቧንቧ ዝርጋታ እና የሳኒተሪ ዕቃዎች ገጠማ።', 'plumbing', 'Lebu & Legetafo, Addis Ababa', 195.00, 2026, 'published', 1, 5)
ON DUPLICATE KEY UPDATE
  `title_en`       = VALUES(`title_en`),
  `title_am`       = VALUES(`title_am`),
  `description_en` = VALUES(`description_en`),
  `description_am` = VALUES(`description_am`),
  `trade`          = VALUES(`trade`),
  `location`       = VALUES(`location`),
  `area_sqm`       = VALUES(`area_sqm`),
  `year`           = VALUES(`year`),
  `status`         = 'published',
  `is_featured`    = VALUES(`is_featured`),
  `sort_order`     = VALUES(`sort_order`),
  `deleted_at`     = NULL;
-- >>> END 005_real_company_data.sql <<<

-- >>> BEGIN 006_clean_sample_properties.sql <<<
-- =============================================================================
-- Modern Home Finishing (TILAHUN BUILDING CONTRACTOR)
-- 006_clean_sample_properties.sql
-- Removes clearly fictional "Sample ..." property listings seeded by 003_seed_sample.sql
-- while preserving any real property listings added through the Admin portal.
-- Foreign keys automatically cascade property_features/property_images and set
-- inquiries.property_id = NULL on linked inquiries.
-- =============================================================================

SET NAMES utf8mb4;

START TRANSACTION;

DELETE FROM `properties`
WHERE `title_en` LIKE 'Sample %';

COMMIT;
-- >>> END 006_clean_sample_properties.sql <<<

-- >>> BEGIN 007_clean_broken_media.sql <<<
-- Modern Home Finishing (MHF)
-- Cleanup migration for any corrupted/truncated base64 `data:image/` strings saved to
-- `media.stored_name` (VARCHAR 191) or `settings.brand_logo` prior to server-side
-- `/uploads/` file storage.
-- Idempotent and safe to run multiple times on mhf_db.

UPDATE `projects` p
INNER JOIN `media` m ON m.id = p.cover_media_id
SET p.cover_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `ads` a
INNER JOIN `media` m ON m.id = a.image_media_id
SET a.image_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `suppliers` s
INNER JOIN `media` m ON m.id = s.logo_media_id
SET s.logo_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `partners` pt
INNER JOIN `media` m ON m.id = pt.logo_media_id
SET pt.logo_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

DELETE pi
FROM `project_images` pi
INNER JOIN `media` m ON m.id = pi.media_id
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

DELETE pri
FROM `property_images` pri
INNER JOIN `media` m ON m.id = pri.media_id
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `media`
SET `deleted_at` = COALESCE(`deleted_at`, NOW())
WHERE `stored_name` LIKE 'data:image/%'
  AND CHAR_LENGTH(`stored_name`) <= 191;

UPDATE `settings`
SET `setting_value` = ''
WHERE `setting_key` = 'brand_logo'
  AND `setting_value` LIKE 'data:image/%'
  AND CHAR_LENGTH(`setting_value`) <= 191;
-- >>> END 007_clean_broken_media.sql <<<

-- >>> BEGIN 008_clean_sample_dashboard_data.sql <<<
-- =============================================================================
-- Modern Home Finishing (TILAHUN BUILDING CONTRACTOR)
-- 008_clean_sample_dashboard_data.sql
-- Removes leftover fictional seed rows imported from 003_seed_sample.sql
-- ("Sample ...", @example.test, example_demo / exampledemo) while preserving
-- all real company profile data, real uploaded projects/properties, real
-- inquiries, site settings, and admin user accounts.
-- Safe & idempotent: checks FK order for material_prices/price_history/price_imports.
-- =============================================================================



SET NAMES utf8mb4;

START TRANSACTION;

-- 1. Remove sample notification logs & fictional inquiries from 003_seed_sample.sql
DELETE FROM `notification_log`
WHERE `to_email` LIKE '%@example.test'
   OR `subject` LIKE '%Sample Customer%';

DELETE FROM `inquiries`
WHERE `customer_name` LIKE 'Sample Customer %'
   OR `email` LIKE '%@example.test';

-- 2. Remove fictional sample ads & sample social posts
DELETE FROM `ads`
WHERE `title_en` LIKE 'Sample %';

DELETE FROM `social_posts`
WHERE `caption_en` LIKE 'Sample %'
   OR `url` LIKE '%example_demo%'
   OR `url` LIKE '%exampledemo%';

-- 3. Remove fictional sample properties, projects & partners (if any remain)
DELETE FROM `properties`
WHERE `title_en` LIKE 'Sample %';

DELETE FROM `projects`
WHERE `title_en` LIKE 'Sample %';

DELETE FROM `partners`
WHERE `name_en` LIKE 'Sample %';

-- 4. Remove sample materials & suppliers in FK-safe order (RESTRICT constraints)
DELETE ph FROM `price_history` ph
LEFT JOIN `materials` m ON m.id = ph.material_id
LEFT JOIN `suppliers` s ON s.id = ph.supplier_id
WHERE m.name_en LIKE 'Sample %'
   OR s.name_en LIKE 'Sample %'
   OR s.email LIKE '%@%-sample.example.test';

DELETE mp FROM `material_prices` mp
LEFT JOIN `materials` m ON m.id = mp.material_id
LEFT JOIN `suppliers` s ON s.id = mp.supplier_id
WHERE m.name_en LIKE 'Sample %'
   OR s.name_en LIKE 'Sample %'
   OR s.email LIKE '%@%-sample.example.test';

DELETE pi FROM `price_imports` pi
INNER JOIN `suppliers` s ON s.id = pi.supplier_id
WHERE s.name_en LIKE 'Sample %'
   OR s.email LIKE '%@%-sample.example.test';

DELETE FROM `materials`
WHERE `name_en` LIKE 'Sample %';

DELETE FROM `suppliers`
WHERE `name_en` LIKE 'Sample %'
   OR `email` LIKE '%@%-sample.example.test';

COMMIT;
-- >>> END 008_clean_sample_dashboard_data.sql <<<

-- >>> BEGIN 009_general_manager_photo.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 009_general_manager_photo.sql
-- Registers Engineer Tilahun Geremew's General Manager portrait in `media`
-- and links it to `team_members` (id = 1). Safe & idempotent.
-- =============================================================================



SET NAMES utf8mb4;

START TRANSACTION;

INSERT INTO `media` (
  `original_name`,
  `stored_name`,
  `mime_type`,
  `size_bytes`,
  `alt_en`,
  `alt_am`,
  `deleted_at`
) VALUES (
  'photo_2026-12-03_13-17-24_25cb5e1e.jpg',
  '/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg',
  'image/jpeg',
  95521,
  'Engineer Tilahun Geremew, General Manager of Modern Home Finishing',
  'ኢንጂነር ጥላሁን ገረመው፣ የሞደርን ሆም ፊኒሺንግ ዋና ስራ አስኪያጅ',
  NULL
)
ON DUPLICATE KEY UPDATE
  `alt_en`     = VALUES(`alt_en`),
  `alt_am`     = VALUES(`alt_am`),
  `deleted_at` = NULL;

SET @gm_media_id := (
  SELECT `id`
  FROM `media`
  WHERE `stored_name` = '/assets/aistudio/photo_2026-12-03_13-17-24_25cb5e1e.jpg'
  LIMIT 1
);

INSERT INTO `team_members` (
  `id`, `name`, `role_en`, `role_am`, `bio_en`, `bio_am`, `photo_id`, `sort_order`, `is_published`
) VALUES (
  1,
  'Engineer Tilahun Geremew',
  'General Manager',
  'ዋና ስራ አስኪያጅ',
  'Over 18 years of extensive experience in the construction and building finishing sector, leading Modern Home Finishing (Tilahun Building Contractor, est. 2010 E.C.).',
  'በግንባታ እና በህንፃ ማጠናቀቂያ ዘርፍ ከ18 ዓመት በላይ ሰፊ ልምድ ያላቸው የሞደርን ሆም ፊኒሺንግ (ጥላሁን የህንፃ ስራ ተቋራጭ) ዋና ስራ አስኪያጅ።',
  @gm_media_id,
  1,
  1
)
ON DUPLICATE KEY UPDATE
  `name`         = VALUES(`name`),
  `role_en`      = VALUES(`role_en`),
  `role_am`      = VALUES(`role_am`),
  `photo_id`     = VALUES(`photo_id`),
  `is_published` = 1,
  `deleted_at`   = NULL;

COMMIT;
-- >>> END 009_general_manager_photo.sql <<<

-- >>> BEGIN 010_company_credentials.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 010_company_credentials.sql
-- Stores official Business License Name and Year Established (2010 E.C.) in
-- `settings` so the public website & Admin Dashboard read them from MySQL.
-- =============================================================================



SET NAMES utf8mb4;

INSERT INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('license_name',   'TILAHUN BUILDING CONTRACTOR', 'general'),
  ('established_ec', '2010 E.C.',                   'general')
ON DUPLICATE KEY UPDATE
  `setting_value` = VALUES(`setting_value`),
  `deleted_at`    = NULL;
-- >>> END 010_company_credentials.sql <<<

-- >>> BEGIN 011_core_values_and_story.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Updates company_profile.story_en to the polished overview and stores
-- bilingual Core Values (High Quality & Punctuality) in settings.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================



SET NAMES utf8mb4;

UPDATE `company_profile`
SET
  `story_en` = 'Established in 2010 E.C., Modern Home Finishing (Tilahun Building Contractor) is a leading firm specializing in building finishing, interior design, and decoration. Renowned for completing residential homes, apartments, villas, and modern commercial buildings to a high standard, the firm is led by General Manager Engineer Tilahun Geremew—bringing over 18 years of extensive construction and finishing experience. By combining high-quality materials, modern technologies, and skilled craftsmanship, we turn our clients’ dreams into reality.',
  `story_am` = 'በ2010 ዓ.ም. የተመሰረተው ሞደርን ሆም ፊኒሺንግ (ጥላሁን የህንፃ ስራ ተቋራጭ) በህንፃ ማጠናቀቂያ፣ የውስጥ ዲዛይን እና ማስዋብ ሥራዎች ላይ የተሰማራ ግንባር ቀደም ድርጅት ነው። የመኖሪያ ቤቶችን፣ አፓርትመንቶችን፣ ቪላዎችን እና ዘመናዊ የንግድ ህንፃዎችን በከፍተኛ ጥራትና ውበት በማጠናቀቅ ይታወቃል። በዘርፉ ከ18 ዓመት በላይ ሰፊ ልምድ ባላቸው ዋና ስራ አስኪያጅ ኢንጂነር ጥላሁን ገረመው እየተመራ፣ ጥራት ያላቸውን ቁሳቁሶች፣ ዘመናዊ ቴክኖሎጂዎችን እና የባለሙያዎቻችንን ክህሎት በማቀናጀት የደንበኞቻችንን ህልም እውን እናደርጋለን።'
WHERE `id` = 1 AND `deleted_at` IS NULL;

INSERT INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('value_quality_title_en',     'High Quality', 'profile'),
  ('value_quality_title_am',     'ከፍተኛ ጥራት', 'profile'),
  ('value_quality_desc_en',      'We deliver all our work with great care, ensuring that high quality standards are maintained.', 'profile'),
  ('value_quality_desc_am',      'ሁሉንም ሥራዎቻችንን ከፍተኛ የጥራት ደረጃቸውን በጠበቀ መልኩ እና በጥንቃቄ እናከናውናለን።', 'profile'),
  ('value_punctuality_title_en', 'Punctuality', 'profile'),
  ('value_punctuality_title_am', 'ሰዓት አክባሪነት', 'profile'),
  ('value_punctuality_desc_en',  'We deliver the work entrusted to us with high quality and within the agreed-upon timeframe.', 'profile'),
  ('value_punctuality_desc_am',  'የተረከብነውን ሥራ በጥራት እና በተስማማንበት የጊዜ ሰሌዳ ውስጥ አጠናቀን እናስረክባለን።', 'profile')
ON DUPLICATE KEY UPDATE
  `setting_value` = VALUES(`setting_value`),
  `deleted_at`    = NULL;
-- >>> END 011_core_values_and_story.sql <<<

-- >>> BEGIN 012_track_record_and_coverage.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Adds bilingual Track Record & Key Projects plus Project Execution Coverage
-- (Addis Ababa districts & regional cities) to settings.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================



SET NAMES utf8mb4;

INSERT INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('track_record_en',      'Successfully completed and handed over apartments, real estate developments, villas, condominiums, and large-scale G+3, G+4, and G+5 buildings—alongside numerous individual residential homes over the past 8 years.', 'profile'),
  ('track_record_am',      'አፓርትመንቶችን፣ የሪል እስቴት ልማቶችን፣ ቪላዎችን፣ ኮንዶሚኒየሞችን እና ትላልቅ G+3፣ G+4 እና G+5 ህንፃዎችን እንዲሁም ባለፉት 8 ዓመታት በርካታ የግል መኖሪያ ቤቶችን በከፍተኛ ጥራት አጠናቀን አስረክበናል።', 'profile'),
  ('real_estate_projects', 'Trakon Real Estate, Noh Real Estate, Reality Real Estate, Palm Real Estate, Hosea Real Estate', 'profile'),
  ('addis_areas',          'Lebu, Jemo, Likanda, Bulbula, Bole, Gerji, Ayat, Haile Garment, Enkulal Fabrika, Piazza, Arat Kilo, Alem Bank, Legetafo', 'profile'),
  ('regional_cities',      'Adama, Ambo, Welenchiti, Harar, Dire Dawa', 'profile')
ON DUPLICATE KEY UPDATE
  `setting_value` = VALUES(`setting_value`),
  `deleted_at`    = NULL;
-- >>> END 012_track_record_and_coverage.sql <<<

-- >>> BEGIN 013_real_linked_companies.sql <<<
-- =============================================================================
-- Modern Home Finishing (TILAHUN BUILDING CONTRACTOR)
-- 013_real_linked_companies.sql
-- Populates the `partners` table with MHF's verified real estate development
-- partners from the official company profile (Trakon Real Estate, Noh Real
-- Estate, Reality Real Estate, Palm Real Estate, Hosea Real Estate).
--
-- Notes:
--   - Idempotent: safe to run multiple times without creating duplicates or
--     overwriting entries added or edited by admins.
--   - Removes leftover placeholder rows named `Sample %` from `partners` if any.
--   - Leaves `phone` empty (`''`), `email` NULL, `website` NULL, and
--     `linked_since` NULL rather than fabricating contact details or years.
-- =============================================================================



SET NAMES utf8mb4;

START TRANSACTION;

-- Remove any leftover placeholder sample partners and sample suppliers if 008 was not run yet.
DELETE FROM `partners`
WHERE `name_en` LIKE 'Sample %';

DELETE ph FROM `price_history` ph
LEFT JOIN `materials` m ON m.id = ph.material_id
LEFT JOIN `suppliers` s ON s.id = ph.supplier_id
WHERE m.name_en LIKE 'Sample %'
   OR s.name_en LIKE 'Sample %'
   OR s.email LIKE '%@%-sample.example.test';

DELETE mp FROM `material_prices` mp
LEFT JOIN `materials` m ON m.id = mp.material_id
LEFT JOIN `suppliers` s ON s.id = mp.supplier_id
WHERE m.name_en LIKE 'Sample %'
   OR s.name_en LIKE 'Sample %'
   OR s.email LIKE '%@%-sample.example.test';

DELETE pi FROM `price_imports` pi
INNER JOIN `suppliers` s ON s.id = pi.supplier_id
WHERE s.name_en LIKE 'Sample %'
   OR s.email LIKE '%@%-sample.example.test';

DELETE FROM `materials`
WHERE `name_en` LIKE 'Sample %';

DELETE FROM `suppliers`
WHERE `name_en` LIKE 'Sample %'
   OR `email` LIKE '%@%-sample.example.test';

-- 1. Trakon Real Estate
INSERT INTO `partners` (
  `name_en`, `name_am`, `description_en`, `description_am`,
  `category`, `link_type`, `phone`, `email`, `website`,
  `address_en`, `address_am`, `linked_since`, `is_featured`, `status`
)
SELECT
  'Trakon Real Estate',
  'ትራኮን ሪል እስቴት',
  'Real estate development partner for Modern Home Finishing residential apartment and finishing project handovers in Addis Ababa.',
  'ከሞደርን ሆም ፊኒሺንግ ጋር በአዲስ አበባ የመኖሪያ አፓርትመንቶች እና የፊኒሺንግ ሥራዎች አጋር የሆነ የሪል እስቴት ልማት ድርጅት።',
  'Real Estate Development',
  'partner',
  '',
  NULL,
  NULL,
  'Addis Ababa, Ethiopia',
  'አዲስ አበባ፣ ኢትዮጵያ',
  NULL,
  1,
  'published'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `partners` WHERE `name_en` = 'Trakon Real Estate'
);

-- 2. Noh Real Estate
INSERT INTO `partners` (
  `name_en`, `name_am`, `description_en`, `description_am`,
  `category`, `link_type`, `phone`, `email`, `website`,
  `address_en`, `address_am`, `linked_since`, `is_featured`, `status`
)
SELECT
  'Noh Real Estate',
  'ኖህ ሪል እስቴት',
  'Real estate development partner collaborating with Modern Home Finishing on residential apartments, condominiums, and turnkey finishing works.',
  'ከሞደርን ሆም ፊኒሺንግ ጋር በአፓርትመንቶች፣ ኮንዶሚኒየሞች እና የፊኒሺንግ ሥራዎች ላይ በጋራ የሚሰራ የሪል እስቴት አልሚ ድርጅት።',
  'Real Estate Development',
  'partner',
  '',
  NULL,
  NULL,
  'Addis Ababa, Ethiopia',
  'አዲስ አበባ፣ ኢትዮጵያ',
  NULL,
  1,
  'published'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `partners` WHERE `name_en` = 'Noh Real Estate'
);

-- 3. Reality Real Estate
INSERT INTO `partners` (
  `name_en`, `name_am`, `description_en`, `description_am`,
  `category`, `link_type`, `phone`, `email`, `website`,
  `address_en`, `address_am`, `linked_since`, `is_featured`, `status`
)
SELECT
  'Reality Real Estate',
  'ሪያሊቲ ሪል እስቴት',
  'Real estate development partner for multi-story residential finishing and interior completion packages across Addis Ababa.',
  'ከሞደርን ሆም ፊኒሺንግ ጋር በባለብዙ ፎቅ የመኖሪያ ቤቶች ፊኒሺንግ እና የውስጥ ማጠናቀቂያ ሥራዎች ላይ አጋር የሆነ የሪል እስቴት ድርጅት።',
  'Real Estate Development',
  'partner',
  '',
  NULL,
  NULL,
  'Addis Ababa, Ethiopia',
  'አዲስ አበባ፣ ኢትዮጵያ',
  NULL,
  1,
  'published'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `partners` WHERE `name_en` = 'Reality Real Estate'
);

-- 4. Palm Real Estate
INSERT INTO `partners` (
  `name_en`, `name_am`, `description_en`, `description_am`,
  `category`, `link_type`, `phone`, `email`, `website`,
  `address_en`, `address_am`, `linked_since`, `is_featured`, `status`
)
SELECT
  'Palm Real Estate',
  'ፓልም ሪል እስቴት',
  'Real estate development partner engaged on residential building finishing, interior design, and handover projects in Addis Ababa.',
  'ከሞደርን ሆም ፊኒሺንግ ጋር በመኖሪያ ህንፃዎች ፊኒሺንግ፣ የውስጥ ዲዛይን እና ርክክብ ሥራዎች ላይ አጋር የሆነ የሪል እስቴት ድርጅት።',
  'Real Estate Development',
  'partner',
  '',
  NULL,
  NULL,
  'Addis Ababa, Ethiopia',
  'አዲስ አበባ፣ ኢትዮጵያ',
  NULL,
  1,
  'published'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `partners` WHERE `name_en` = 'Palm Real Estate'
);

-- 5. Hosea Real Estate
INSERT INTO `partners` (
  `name_en`, `name_am`, `description_en`, `description_am`,
  `category`, `link_type`, `phone`, `email`, `website`,
  `address_en`, `address_am`, `linked_since`, `is_featured`, `status`
)
SELECT
  'Hosea Real Estate',
  'ሆሴዕ ሪል እስቴት',
  'Real estate development partner for Modern Home Finishing interior, exterior, and building completion works across Addis Ababa.',
  'ከሞደርን ሆም ፊኒሺንግ ጋር በአዲስ አበባ የውስጥ፣ የውጭ እና የህንፃ ማጠናቀቂያ ሥራዎች አጋር የሆነ የሪል እስቴት ድርጅት።',
  'Real Estate Development',
  'partner',
  '',
  NULL,
  NULL,
  'Addis Ababa, Ethiopia',
  'አዲስ አበባ፣ ኢትዮጵያ',
  NULL,
  1,
  'published'
FROM DUAL
WHERE NOT EXISTS (
  SELECT 1 FROM `partners` WHERE `name_en` = 'Hosea Real Estate'
);

COMMIT;
-- >>> END 013_real_linked_companies.sql <<<

-- >>> BEGIN 014_faq_items.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Creates the bilingual `faqs` table and seeds initial customer FAQs for
-- Project Timelines, Material Sourcing, and Payment Terms.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================



SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `faqs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category` ENUM('timelines', 'materials', 'payment') NOT NULL DEFAULT 'timelines',
  `question_en` VARCHAR(500) NOT NULL,
  `question_am` VARCHAR(500) NOT NULL,
  `answer_en` TEXT NOT NULL,
  `answer_am` TEXT NOT NULL,
  `highlight_en` VARCHAR(300) NOT NULL DEFAULT '',
  `highlight_am` VARCHAR(300) NOT NULL DEFAULT '',
  `action_type` ENUM('none', 'contact', 'materials') NOT NULL DEFAULT 'none',
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_published` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at` TIMESTAMP NULL DEFAULT NULL,
  `created_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  `updated_by` BIGINT UNSIGNED NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_faqs_published` (`deleted_at`, `is_published`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'timelines',
  'How long does an apartment, villa, or commercial finishing project take?',
  'የአፓርትመንት፣ የቪላ ወይም የንግድ ህንፃ ፊኒሺንግ ሥራ ምን ያህል ጊዜ ይወስዳል?',
  'Timelines depend on floor area (m²), the number of finishing trades included, and whether structural plastering and screed are already cured. Single-trade packages (such as gypsum ceiling or decorative painting) are typically completed within weeks, while full multi-trade turnkey finishing for apartments, villas, or G+ commercial floors follows a confirmed trade-by-trade calendar set right after site measurement.',
  'የፕሮጀክት ቆይታ የሚወሰነው በቤቱ ስፋት (ካሬ ሜትር)፣ በሚከናወኑት የስራ ዘርፎች ብዛት እና የግድግዳና ወለል ዝግጅት ሁኔታ ላይ ነው። ነጠላ የስራ ዘርፎች (እንደ ጂፕሰም ኮርኒስ ወይም ዲኮሬቲቭ ቀለም) በጥቂት ሳምንታት ውስጥ ሲጠናቀቁ፣ ሙሉ የአፓርትመንት፣ የቪላ ወይም የንግድ ህንፃ ፊኒሺንግ ደግሞ ከቦታ ልኬት በኋላ በሚጸድቅ ግልጽ የጊዜ ሰሌዳ ይመራል።',
  'Written trade schedule · Dedicated on-site supervision · Confirmed handover date',
  'በጽሑፍ የጸደቀ የስራ መርሐግብር · የቅርብ የቦታ ክትትል · የተረጋገጠ ርክክብ',
  'contact',
  1,
  1
WHERE NOT EXISTS (SELECT 1 FROM `faqs` LIMIT 1);

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'timelines',
  'Can we book individual trades only, and do you execute outside Addis Ababa?',
  'የተወሰኑ የስራ ዘርፎችን ብቻ ማሰራት ይቻላል? ከአዲስ አበባ ውጭስ ትሰራላችሁ?',
  'Yes. You can contract us for a single specialty—aluminum & metal works, decorative painting, gypsum ceilings, electrical, plumbing, or tiling—or combine everything under one turnkey agreement. Beyond Addis Ababa, our mobile finishing teams mobilize directly to Adama, Ambo, Welenchiti, Harar, and Dire Dawa with synchronized material dispatch.',
  'አዎን። ከአልሙኒየምና ብረታ ብረት፣ ከዲኮሬቲቭ ቀለም፣ ከጂፕሰም ኮርኒስ፣ ከኤሌክትሪክ፣ ከቧንቧ ወይም ከንጣፍ አንዱን ብቻ መምረጥ ወይም ሁሉንም በአንድ ኮንትራት ማሰራት ይችላሉ። ከአዲስ አበባ በተጨማሪ በአዳማ፣ አምቦ፣ ወለንጪቲ፣ ሐረር እና ድሬዳዋ ፕሮጀክቶችን በቀጥታ እናከናውናለን።',
  'Single-trade or full turnkey · Addis Ababa & regional sites',
  'ነጠላ ወይም ሙሉ ፊኒሺንግ · አዲስ አበባ እና የክልል ከተሞች',
  'none',
  2,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 1;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'materials',
  'Do you supply the finishing materials, or can clients provide their own?',
  'የፊኒሺንግ ቁሳቁሶችን ድርጅቱ ያቀርባል ወይስ ደንበኛው ራሱ ማቅረብ ይችላል?',
  'We support both models transparently. With material-plus-labor turnkey supply, we source verified finishes—including Turkish & Italian decorative paints, Contextra/Jotun/Granite textures, marble, porcelain tiles, aluminum profiles, and electrical/sanitary fittings—from vetted suppliers. If you already purchased materials or prefer supplying directly, we execute on a clear labor-only agreement.',
  'ሁለቱንም አማራጮች በግልጽነት እንሰራለን። ቁሳቁስና የእጅ ዋጋ አካቶ በሚሰራ ስምምነት የተረጋገጡ የቱርክና የጣሊያን ዲኮሬቲቭ ቀለሞችን፣ ኮንቴክስትራ፣ ጆተን፣ ግራናይት፣ ሴራሚክ፣ አልሙኒየም እና የኤሌክትሪክ/ቧንቧ እቃዎችን ከታመኑ አቅራቢዎች እናቀርባለን። ቁሳቁስ ራስዎ ማቅረብ ከፈለጉም በእጅ ዋጋ ብቻ በጥራት እንሰራለን።',
  'Material + labor turnkey OR labor-only · Vetted Addis Ababa & imported brands',
  'ሙሉ አቅርቦት ወይም የእጅ ዋጋ ብቻ · የተመረጡ የሀገር ውስጥና የውጭ ምርቶች',
  'materials',
  3,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 2;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'materials',
  'How are material quality, brand specifications, and market prices verified upfront?',
  'የቁሳቁስ ጥራት፣ የምርት አይነት እና የገበያ ዋጋ ከሥራ በፊት እንዴት ይረጋገጣል?',
  'Before mobilization, we inspect the site, present sample finishes and supplier options, and issue an itemized Bill of Quantities (BoQ) listing exact material specifications and unit rates separately from workmanship. You can also browse current reference ETB pricing and partner showrooms in our Materials Directory before finalizing your selection.',
  'ሥራ ከመጀመሩ በፊት ቦታውን በመመልከት የቀለምና የቁሳቁስ ናሙናዎችን እናቀርባለን፤ እንዲሁም የእቃውን ዝርዝርና የሥራ ዋጋውን በግልጽ የሚለይ Bill of Quantities (BoQ) እናዘጋጃለን። ውሳኔ ከመስጠትዎ በፊትም በድረ-ገጻችን የቁሳቁስ ዋጋ ዝርዝር ውስጥ የገበያ መረጃን ማየት ይችላሉ።',
  'Sample board review · Itemized BoQ · Transparent ETB supplier benchmarks',
  'የናሙና ምርጫ · ዝርዝር የBoQ ሰነድ · ግልጽ የገበያ ዋጋ መረጃ',
  'materials',
  4,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 3;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'payment',
  'How are payment installments scheduled from signing to final handover?',
  'ከስምምነት ጀምሮ እስከ መጨረሻ ርክክብ ድረስ ክፍያ እንዴት ይከፈላል?',
  'Payments are structured in clear, inspection-linked milestones written into your contract rather than unverified upfront lumps. After site measurement and BoQ sign-off, an initial mobilization installment starts material procurement and crew deployment; subsequent installments align with completed stage handovers (rough-in, gypsum & tiling, final finishing), with final settlement upon walk-through approval.',
  'ክፍያዎች በውሉ ላይ በተቀመጠ ግልጽ የሥራ ደረጃ (Milestone) ላይ ተመስርተው ይፈጸማሉ። ከቦታ ልኬትና ከዋጋ ስምምነት በኋላ የቅድመ ዝግጅት ክፍያ ሲፈጸም፣ ቀሪዎቹ ክፍያዎች እያንዳንዱ የሥራ ምዕራፍ (የውስጥ መስመሮች፣ ጂፕሰምና ንጣፍ፣ ቀለምና ማጠናቀቂያ) ተረጋግጦ ሲጠናቀቅ፣ የመጨረሻው ደግሞ በርክክብ ጊዜ ይከፈላል።',
  'Milestone-based schedule · Stage inspection prior to payment · Written contract',
  'በሥራ ደረጃ የተከፋፈለ ክፍያ · በፍተሻ የተረጋገጠ · በሕጋዊ ውል የተደገፈ',
  'contact',
  5,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 4;

INSERT INTO `faqs` (
  `category`, `question_en`, `question_am`, `answer_en`, `answer_am`,
  `highlight_en`, `highlight_am`, `action_type`, `sort_order`, `is_published`
)
SELECT
  'payment',
  'Is the site assessment free, and how are mid-project design changes priced?',
  'የቦታ ጉብኝትና ግምት ነፃ ነው? በሥራ መሀል ለውጥ ቢኖርስ እንዴት ይታሰባል?',
  'Office consultations at our Lebu Medhane Alem office and Addis Ababa site visits for measurement and quotation are arranged directly with our engineering team. All agreed scopes carry locked unit pricing; if you decide to add extra works or upgrade finishes mid-project, we issue a written variation cost sheet for your approval before executing the change.',
  'በለቡ መድኃኔዓለም ቢሯችን የሚደረግ ምክክር እና በአዲስ አበባ ውስጥ ለዋጋ ግምት የሚደረግ የቦታ ልኬት በቀጥታ ከምህንድስና ቡድናችን ጋር ይመቻቻል። በውሉ የተካተቱ ሥራዎች በተስማማንበት ዋጋ የሚከናወኑ ሲሆን፣ በሥራ መሀል ተጨማሪ ሥራ ወይም የማቴሪያል ለውጥ ሲጠየቅ ዋጋው በጽሑፍ ቀርቦ በፈቃድዎ ይጸድቃል።',
  'Direct engineering measurement · Written variation approval · Zero hidden charges',
  'ቀጥታ የመሐንዲስ ልኬት · በጽሑፍ የሚጸድቅ የለውጥ ዋጋ · ምንም የተደበቀ ክፍያ የለም',
  'contact',
  6,
  1
WHERE (SELECT COUNT(*) FROM `faqs`) = 5;
-- >>> END 014_faq_items.sql <<<

-- >>> BEGIN 015_estimator_rates.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Creates DB-driven estimator tables (`estimator_trades`,
-- `estimator_trade_materials`), seeds default labor base rates + material
-- consumption formulas linked to `materials`, and stores property/tier
-- multipliers in `settings`.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================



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
-- >>> END 015_estimator_rates.sql <<<

-- >>> BEGIN 016_official_email.sql <<<
-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 016_official_email.sql
-- Sets the official Modern Home Finishing contact email and alert recipient
-- email in `settings`. Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================



SET NAMES utf8mb4;

INSERT INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('contact_email',         'Modernhomefinishing27@gmail.com', 'contact'),
  ('alert_recipient_email', 'Modernhomefinishing27@gmail.com', 'notifications')
ON DUPLICATE KEY UPDATE
  `setting_value` = VALUES(`setting_value`),
  `deleted_at`    = NULL;
-- >>> END 016_official_email.sql <<<

-- >>> BEGIN 017_direct_videos.sql <<<
-- =============================================================================
-- Modern Home Finishing (MHF) - Direct Video Uploads in Reels Showcase
-- Allows uploading site-hosted videos (MP4/WebM/MOV) + custom poster images
-- directly into social_posts without requiring a social media account link.
-- =============================================================================

ALTER TABLE `social_posts`
  MODIFY COLUMN `platform` ENUM('tiktok', 'youtube', 'facebook', 'direct') NOT NULL;

SET @mhf_has_poster_col := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'social_posts'
    AND COLUMN_NAME = 'poster_media_id'
);

SET @mhf_sql_add_poster := IF(
  @mhf_has_poster_col = 0,
  'ALTER TABLE `social_posts` ADD COLUMN `poster_media_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `external_id`, ADD KEY `idx_social_posts_poster_media` (`poster_media_id`), ADD CONSTRAINT `fk_social_posts_poster_media` FOREIGN KEY (`poster_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_add_poster;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;
-- >>> END 017_direct_videos.sql <<<

-- >>> BEGIN 018_current_projects.sql <<<
-- =============================================================================
-- Modern Home Finishing (MHF) - Current / Ongoing Projects for Home Banner
-- Adds work_status ('completed' | 'ongoing'), optional progress_pct (0-100),
-- bilingual current_phase_en / current_phase_am, and show_on_banner flag.
-- =============================================================================

SET @mhf_has_work_status := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'work_status'
);

SET @mhf_sql_work_status := IF(
  @mhf_has_work_status = 0,
  "ALTER TABLE `projects` ADD COLUMN `work_status` ENUM('completed', 'ongoing') NOT NULL DEFAULT 'completed' AFTER `status`",
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_work_status;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_progress_pct := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'progress_pct'
);

SET @mhf_sql_progress_pct := IF(
  @mhf_has_progress_pct = 0,
  'ALTER TABLE `projects` ADD COLUMN `progress_pct` TINYINT UNSIGNED NULL DEFAULT NULL AFTER `work_status`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_progress_pct;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_phase_en := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'current_phase_en'
);

SET @mhf_sql_phase_en := IF(
  @mhf_has_phase_en = 0,
  'ALTER TABLE `projects` ADD COLUMN `current_phase_en` VARCHAR(160) NULL DEFAULT NULL AFTER `progress_pct`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_phase_en;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_phase_am := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'current_phase_am'
);

SET @mhf_sql_phase_am := IF(
  @mhf_has_phase_am = 0,
  'ALTER TABLE `projects` ADD COLUMN `current_phase_am` VARCHAR(160) NULL DEFAULT NULL AFTER `current_phase_en`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_phase_am;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_show_on_banner := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'show_on_banner'
);

SET @mhf_sql_show_on_banner := IF(
  @mhf_has_show_on_banner = 0,
  'ALTER TABLE `projects` ADD COLUMN `show_on_banner` TINYINT(1) NOT NULL DEFAULT 1 AFTER `is_featured`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_show_on_banner;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_work_idx := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND INDEX_NAME = 'idx_projects_work_status'
);

SET @mhf_sql_work_idx := IF(
  @mhf_has_work_idx = 0,
  'ALTER TABLE `projects` ADD KEY `idx_projects_work_status` (`work_status`, `show_on_banner`, `status`)',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_work_idx;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;
-- >>> END 018_current_projects.sql <<<

-- >>> BEGIN 019_finishing_work_items.sql <<<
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

INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-china-board', '1', 'Gypsum Board (China Board)', 'ጂፕሰም ቦርድ (የቻይና ቦርድ)', 'sqm', 100.00, 1.00, 'etb_range', 1050.00, 1450.00, 600.00, 850.00, NULL, NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-board';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-local-board', '1.1', 'Gypsum Board (Local Board)', 'ጂፕሰም ቦርድ (የሀገር ውስጥ ቦርድ)', 'sqm', 100.00, 1.00, 'etb_range', 780.00, 1100.00, 550.00, 800.00, NULL, NULL, NULL, 2, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-board';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-frame', '1.2', 'Gypsum Frame (ፍሬም)', 'የጂፕሰም ፍሬም (ፍሬም)', 'meter', 90.00, 1.00, 'etb_range', 350.00, 550.00, 250.00, 450.00, NULL, NULL, NULL, 3, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-board';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-chack-wall-cornice', '2', 'Gypsum Chack (Wall & Cornice)', 'ጂፕሰም ቻክ (ግድግዳ እና ኮርኒስ)', 'sqm', 120.00, 1.00, 'etb_range', 260.00, 420.00, 320.00, 520.00, NULL, NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'gypsum-chack';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'ceramic-with-skirting', '3', 'Ceramic Works with Skirting', 'የሴራሚክ እና ስከርቲንግ ንጣፍ', 'sqm', 100.00, 1.00, 'etb_range', 1400.00, 2100.00, 700.00, 1050.00, '[{"id":"local-ceramic","labelEn":"Local Ceramic","labelAm":"የሀገር ውስጥ ሴራሚክ","materialMinOverride":1400,"materialMaxOverride":2100,"laborMinOverride":700,"laborMaxOverride":1050},{"id":"indian-ceramic","labelEn":"Indian Ceramic","labelAm":"የህንድ ሴራሚክ","materialMinOverride":2200,"materialMaxOverride":3400,"laborMinOverride":750,"laborMaxOverride":1100},{"id":"china-ceramic","labelEn":"China Ceramic","labelAm":"የቻይና ሴራሚክ","materialMinOverride":2500,"materialMaxOverride":4200,"laborMinOverride":800,"laborMaxOverride":1150}]', NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'ceramic-skirting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'wire-installation-points', '4.1', 'Wire Installation (Socket, Switch & Lighting)', 'የሽቦ ዝርጋታ (ሶኬት፣ ስዊች እና መብራት)', 'point', 32.00, 1.00, 'etb_range', 650.00, 1100.00, 450.00, 750.00, NULL, NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-magnetic-light', '4.2', 'Gypsum Magnetic Light', 'ማግኔቲክ መብራት (ለጂፕሰም ቦርድ)', 'meter', 18.00, 1.00, 'etb_range', 1800.00, 3200.00, 450.00, 700.00, NULL, NULL, NULL, 2, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-aluminium-light', '4.2', 'Gypsum Aluminium Profile Light', 'አልሙኒየም ፕሮፋይል መብራት', 'meter', 22.00, 1.00, 'etb_range', 1100.00, 2000.00, 350.00, 600.00, NULL, NULL, NULL, 3, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-spot-light', '4.2', 'Spot Light (Single)', 'ነጠላ ስፖት ላይት', 'point', 24.00, 1.00, 'etb_range', 550.00, 1150.00, 250.00, 450.00, NULL, NULL, NULL, 4, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'gypsum-shadow-light', '4.2', 'Shadow Light (Concealed Cove)', 'ሻዶው መብራት (የተደበቀ)', 'meter', 28.00, 1.00, 'etb_range', 750.00, 1450.00, 300.00, 550.00, NULL, NULL, NULL, 5, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'main-lighting-socket-breaker', '4.3', 'Main Light, Socket, Switch & Breaker Fitting', 'ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር ገጠማ', 'set', 1.00, 1.00, 'quality_quote', 0.00, 0.00, 0.00, 0.00, NULL, 'Depends on Material Quality (chandeliers, sockets, switches & breaker brand selection)', 'በሚመረጠው የእቃ ጥራት (ዋና መብራት፣ ሶኬት፣ ስዊች እና ብሬከር) ይወሰናል', 6, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'electrical-fitting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'ppr-line-installation', '5.1', 'PPR Water Line Installation', 'የPPR ቧንቧ መስመር ዝርጋታ', 'meter', 45.00, 1.00, 'etb_range', 600.00, 1100.00, 450.00, 750.00, NULL, NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'sanitary-work';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'sanitary-fixture-fitting', '5.2', 'Sanitary Fitting (WC, HW, FD, Shower & Accessories)', 'የሳኒተሪ እቃዎች ገጠማ (WC, HW, FD, ሻወር እና መለዋወጫዎች)', 'set', 2.00, 1.00, 'quality_quote', 0.00, 0.00, 0.00, 0.00, NULL, 'Depends on Material Quality (WC, Hand Washbasin, Floor Drain, Shower & Accessories)', 'በሚመረጠው የሳኒተሪ እቃ ጥራት (WC፣ መታጠቢያ፣ ሻወር እና መለዋወጫዎች) ይወሰናል', 2, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'sanitary-work';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'aluminium-window-door-work', '6', 'Aluminium Window & Door', 'የአልሙኒየም መስኮት እና በር', 'sqm', 22.00, 1.00, 'etb_range', 7200.00, 9500.00, 1800.00, 2600.00, '[{"id":"silver","labelEn":"Silver Profile","labelAm":"ሲልቨር አልሙኒየም","materialMinOverride":7200,"materialMaxOverride":9500,"laborMinOverride":1800,"laborMaxOverride":2600},{"id":"black","labelEn":"Black Profile","labelAm":"ጥቁር አልሙኒየም","materialMinOverride":8400,"materialMaxOverride":11200,"laborMinOverride":2000,"laborMaxOverride":2800},{"id":"brown","labelEn":"Brown Profile","labelAm":"ቡናማ አልሙኒየም","materialMinOverride":8000,"materialMaxOverride":10600,"laborMinOverride":1900,"laborMaxOverride":2700}]', NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'aluminium-window-door';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'internal-painting-work', '7', 'Internal Wall & Ceiling Painting', 'የውስጥ ግድግዳ እና ጣሪያ ቀለም', 'sqm', 280.00, 1.00, 'etb_range', 480.00, 780.00, 260.00, 420.00, '[{"id":"jotun","labelEn":"Jotun","labelAm":"ጆቱን (Jotun)","materialMinOverride":480,"materialMaxOverride":780,"laborMinOverride":260,"laborMaxOverride":420},{"id":"silcot","labelEn":"SILCOT","labelAm":"ሲልኮት (SILCOT)","materialMinOverride":440,"materialMaxOverride":720,"laborMinOverride":250,"laborMaxOverride":400},{"id":"local","labelEn":"Local Product","labelAm":"የሀገር ውስጥ ቀለም","materialMinOverride":240,"materialMaxOverride":420,"laborMinOverride":220,"laborMaxOverride":360}]', NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'internal-painting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'external-painting-work', '8', 'External Facade Painting', 'የውጭ ግድግዳ ቀለም', 'sqm', 160.00, 1.00, 'etb_range', 620.00, 950.00, 350.00, 550.00, '[{"id":"jotun-ext","labelEn":"Jotun Exterior","labelAm":"ጆቱን (Jotun)","materialMinOverride":620,"materialMaxOverride":950,"laborMinOverride":350,"laborMaxOverride":550},{"id":"contextra","labelEn":"Contextra","labelAm":"ኮንቴክስትራ (Contextra)","materialMinOverride":680,"materialMaxOverride":1050,"laborMinOverride":380,"laborMaxOverride":580},{"id":"quartz","labelEn":"Quartz","labelAm":"ኳርትዝ (Quartz)","materialMinOverride":750,"materialMaxOverride":1200,"laborMinOverride":420,"laborMaxOverride":650}]', NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'external-painting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'special-painting-work', '9', 'Special Decorative Painting', 'ልዩ ዲኮሬቲቭ ቀለም', 'sqm', 45.00, 1.00, 'etb_range', 1250.00, 1950.00, 650.00, 980.00, '[{"id":"silcot-turkey","labelEn":"SILCOT (Turkey)","labelAm":"ሲልኮት ቱርክ (SILCOT Turkey)","materialMinOverride":1250,"materialMaxOverride":1950,"laborMinOverride":650,"laborMaxOverride":980},{"id":"adolis-italy","labelEn":"ADOLIS (Italy)","labelAm":"አዶሊስ ጣሊያን (ADOLIS Italy)","materialMinOverride":1650,"materialMaxOverride":2650,"laborMinOverride":800,"laborMaxOverride":1250}]', NULL, NULL, 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'special-painting';
INSERT INTO `estimator_trade_items` (`estimator_trade_id`, `item_key`, `section_code`, `label_en`, `label_am`, `unit_type`, `default_qty_per_100_sqm`, `min_qty`, `pricing_mode`, `material_min_per_unit`, `material_max_per_unit`, `labor_min_per_unit`, `labor_max_per_unit`, `variants_json`, `quality_notes_en`, `quality_notes_am`, `sort_order`, `is_active`)
SELECT t.id, 'other-decoration-work', '10', 'Other Decoration Work (Custom Design & Features)', 'ሌሎች የማስዋቢያ ሥራዎች', 'quote', 1.00, 1.00, 'quality_quote', 0.00, 0.00, 0.00, 0.00, NULL, 'Depends on custom design, CNC/timber cladding, TV wall panels & material quality', 'በተመረጠው ዲዛይን፣ የእንጨት/ብረት ማስዋቢያ እና የእቃ ጥራት መሰረት ዋጋው ይወሰናል', 1, 1 FROM `estimator_trades` t WHERE @mhf_has_trade_items = 0 AND t.`trade_key` = 'other-decoration';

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
-- >>> END 019_finishing_work_items.sql <<<

-- >>> BEGIN 020_construction_inquiry_fields.sql <<<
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
-- >>> END 020_construction_inquiry_fields.sql <<<

