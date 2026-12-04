-- =============================================================================
-- Modern Home Finishing (MHF) - Reference Seed Data
-- Safe for BOTH live and test databases.
-- Contains NO admin users and NO passwords (use create_owner.php via CLI).
-- Compatible with MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

USE `mhf_db`;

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
