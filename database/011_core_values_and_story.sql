-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor)
-- Updates company_profile.story_en to the polished overview and stores
-- bilingual Core Values (High Quality & Punctuality) in settings.
-- Safe & idempotent for MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

USE `mhf_db`;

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
