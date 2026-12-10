-- =============================================================================
-- Modern Home Finishing (MHF) - Current / Ongoing Projects for Home Banner
-- Adds work_status ('completed' | 'ongoing'), optional progress_pct (0-100),
-- bilingual current_phase_en / current_phase_am, and show_on_banner flag.
-- =============================================================================

SET @mhf_has_work_status := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'work_status'
);

SET @mhf_sql_work_status := IF(
  @mhf_has_work_status = 0,
  "ALTER TABLE `projects` ADD COLUMN `work_status` ENUM('completed', 'ongoing') NOT NULL DEFAULT 'completed' AFTER `status`",
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_work_status;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_progress_pct := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'progress_pct'
);

SET @mhf_sql_progress_pct := IF(
  @mhf_has_progress_pct = 0,
  'ALTER TABLE `projects` ADD COLUMN `progress_pct` TINYINT UNSIGNED NULL DEFAULT NULL AFTER `work_status`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_progress_pct;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_phase_en := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'current_phase_en'
);

SET @mhf_sql_phase_en := IF(
  @mhf_has_phase_en = 0,
  'ALTER TABLE `projects` ADD COLUMN `current_phase_en` VARCHAR(160) NULL DEFAULT NULL AFTER `progress_pct`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_phase_en;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_phase_am := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'current_phase_am'
);

SET @mhf_sql_phase_am := IF(
  @mhf_has_phase_am = 0,
  'ALTER TABLE `projects` ADD COLUMN `current_phase_am` VARCHAR(160) NULL DEFAULT NULL AFTER `current_phase_en`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_phase_am;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_show_on_banner := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND COLUMN_NAME = 'show_on_banner'
);

SET @mhf_sql_show_on_banner := IF(
  @mhf_has_show_on_banner = 0,
  'ALTER TABLE `projects` ADD COLUMN `show_on_banner` TINYINT(1) NOT NULL DEFAULT 1 AFTER `is_featured`',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_show_on_banner;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;

SET @mhf_has_work_idx := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'projects'
    AND INDEX_NAME = 'idx_projects_work_status'
);

SET @mhf_sql_work_idx := IF(
  @mhf_has_work_idx = 0,
  'ALTER TABLE `projects` ADD KEY `idx_projects_work_status` (`work_status`, `show_on_banner`, `status`)',
  'SELECT 1'
);

PREPARE mhf_stmt FROM @mhf_sql_work_idx;
EXECUTE mhf_stmt;
DEALLOCATE PREPARE mhf_stmt;
