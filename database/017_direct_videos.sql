-- =============================================================================
-- Modern Home Finishing (MHF) - Direct Video Uploads in Reels Showcase
-- Allows uploading site-hosted videos (MP4/WebM/MOV) + custom poster images
-- directly into social_posts without requiring a social media account link.
-- =============================================================================

ALTER TABLE `social_posts`
  MODIFY COLUMN `platform` ENUM('tiktok', 'youtube', 'facebook', 'direct') NOT NULL;

SET @mhf_has_poster_col := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'social_posts'
    AND COLUMN_NAME = 'poster_media_id'
);

SET @mhf_sql_add_poster := IF(
  @mhf_has_poster_col = 0,
  'ALTER TABLE `social_posts` ADD COLUMN `poster_media_id` BIGINT UNSIGNED NULL DEFAULT NULL AFTER `external_id`, ADD KEY `idx_social_posts_poster_media` (`poster_media_id`), ADD CONSTRAINT `fk_social_posts_poster_media` FOREIGN KEY (`poster_media_id`) REFERENCES `media` (`id`) ON DELETE SET NULL',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_add_poster;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;
