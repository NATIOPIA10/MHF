-- Modern Home Finishing (MHF)
-- Cleanup migration for any corrupted/truncated base64 `data:image/` strings saved to
-- `media.stored_name` (VARCHAR 191) or `settings.brand_logo` prior to server-side
-- `/uploads/` file storage.
-- Idempotent and safe to run multiple times on mhf_db.

UPDATE `projects` p
INNER JOIN `media` m ON m.id = p.cover_media_id
SET p.cover_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `ads` a
INNER JOIN `media` m ON m.id = a.image_media_id
SET a.image_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `suppliers` s
INNER JOIN `media` m ON m.id = s.logo_media_id
SET s.logo_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `partners` pt
INNER JOIN `media` m ON m.id = pt.logo_media_id
SET pt.logo_media_id = NULL
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

DELETE pi
FROM `project_images` pi
INNER JOIN `media` m ON m.id = pi.media_id
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

DELETE pri
FROM `property_images` pri
INNER JOIN `media` m ON m.id = pri.media_id
WHERE m.stored_name LIKE 'data:image/%'
  AND CHAR_LENGTH(m.stored_name) <= 191;

UPDATE `media`
SET `deleted_at` = COALESCE(`deleted_at`, NOW())
WHERE `stored_name` LIKE 'data:image/%'
  AND CHAR_LENGTH(`stored_name`) <= 191;

UPDATE `settings`
SET `setting_value` = ''
WHERE `setting_key` = 'brand_logo'
  AND `setting_value` LIKE 'data:image/%'
  AND CHAR_LENGTH(`setting_value`) <= 191;
