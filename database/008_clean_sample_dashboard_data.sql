-- =============================================================================
-- Modern Home Finishing (TILAHUN BUILDING CONTRACTOR)
-- 008_clean_sample_dashboard_data.sql
-- Removes leftover fictional seed rows imported from 003_seed_sample.sql
-- ("Sample ...", @example.test, example_demo / exampledemo) while preserving
-- all real company profile data, real uploaded projects/properties, real
-- inquiries, site settings, and admin user accounts.
-- Safe & idempotent: checks FK order for material_prices/price_history/price_imports.
-- =============================================================================

USE `mhf_db`;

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
