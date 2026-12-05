-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 010_company_credentials.sql
-- Stores official Business License Name and Year Established (2010 E.C.) in
-- `settings` so the public website & Admin Dashboard read them from MySQL.
-- =============================================================================

USE `mhf_db`;

SET NAMES utf8mb4;

INSERT INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('license_name',   'TILAHUN BUILDING CONTRACTOR', 'general'),
  ('established_ec', '2010 E.C.',                   'general')
ON DUPLICATE KEY UPDATE
  `setting_value` = VALUES(`setting_value`),
  `deleted_at`    = NULL;
