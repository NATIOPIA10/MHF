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

USE `mhf_db`;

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
