-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 016_official_email.sql
-- Sets the official Modern Home Finishing contact email and alert recipient
-- email in `settings`. Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

USE `mhf_db`;

SET NAMES utf8mb4;

INSERT INTO `settings` (`setting_key`, `setting_value`, `setting_group`) VALUES
  ('contact_email',         'Modernhomefinishing27@gmail.com', 'contact'),
  ('alert_recipient_email', 'Modernhomefinishing27@gmail.com', 'notifications')
ON DUPLICATE KEY UPDATE
  `setting_value` = VALUES(`setting_value`),
  `deleted_at`    = NULL;
