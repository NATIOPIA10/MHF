-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- 009_general_manager_photo.sql
-- Registers Engineer Tilahun Geremew's General Manager portrait in `media`
-- and links it to `team_members` (id = 1). Safe & idempotent.
-- =============================================================================

USE `mhf_db`;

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
