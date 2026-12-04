-- =============================================================================
-- Modern Home Finishing (MHF) - Least-Privilege Application Database User
-- Target Compatibility: MySQL 8.0+ AND MariaDB 10.4+
--
-- SHARED HOSTING (PLESK) NOTE:
-- On Plesk shared Linux hosting, tenant accounts normally do not have global
-- CREATE USER or GRANT privileges in phpMyAdmin/SQL. On Plesk, create the
-- database user directly inside:
--   Plesk -> Websites & Domains -> Databases -> User Management -> Add Database User
-- Assign it only to the target database (live, test, or spare) and restrict
-- permissions to Data (SELECT, INSERT, UPDATE, DELETE) whenever Plesk offers
-- custom privilege granularity.
--
-- LOCAL DEVELOPMENT (LARAGON / DEDICATED MYSQL):
-- 1. Replace 'REPLACE_WITH_STRONG_RANDOM_PASSWORD' with a unique, high-entropy
--    password (at least 24 random characters).
-- 2. Never commit the edited password to Git.
-- 3. Grant ONLY data manipulation privileges (no DROP, ALTER, CREATE, or GRANT).
-- =============================================================================

CREATE USER IF NOT EXISTS 'mhf_app'@'localhost'
  IDENTIFIED BY 'REPLACE_WITH_STRONG_RANDOM_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON `mhf_db`.*
  TO 'mhf_app'@'localhost';

-- If PHP connects over 127.0.0.1 TCP instead of Unix socket, you may also need:
CREATE USER IF NOT EXISTS 'mhf_app'@'127.0.0.1'
  IDENTIFIED BY 'REPLACE_WITH_STRONG_RANDOM_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON `mhf_db`.*
  TO 'mhf_app'@'127.0.0.1';

FLUSH PRIVILEGES;
