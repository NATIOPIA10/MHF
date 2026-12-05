-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Adds bilingual Track Record & Key Projects plus Project Execution Coverage
-- (Addis Ababa districts & regional cities) to settings.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

USE `mhf_db`;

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
