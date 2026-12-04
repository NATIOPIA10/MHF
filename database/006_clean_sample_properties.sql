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
