-- =============================================================================
-- Modern Home Finishing (Tilahun Building Contractor) - Real Company Data Update
-- Replaces placeholder/sample settings, company profile, team, services, and
-- project showcase rows with verified company details.
-- Idempotent and compatible with MySQL 8.0+ and MariaDB 10.4+.
-- =============================================================================

USE `mhf_db`;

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
