# Modern Home Finishing (MHF) — Database Setup & Operations Guide

This folder contains the portable **MySQL 8.0+ / MariaDB 10.4+** schema, seed scripts, least-privilege user setup, and CLI owner bootstrap script for Modern Home Finishing.

---

## Files Overview

| File | Purpose | Import on Live? |
| --- | --- | --- |
| `001_schema.sql` | Creates `mhf_db`, all 28 InnoDB (`utf8mb4_unicode_ci`) tables, and 4 views. | **Yes** |
| `002_seed_reference.sql` | Reference material categories, placeholder settings keys, and 1 empty `company_profile` row. | **Yes** |
| `003_seed_sample.sql` | Clearly fictional test data (6 suppliers, 24 materials, prices, 5 projects, 9 properties, 4 ads, 6 posts, 14 inquiries). | **NO — Local/Test only** |
| `004_db_user.sql` | Creates least-privilege `mhf_app` user (`SELECT, INSERT, UPDATE, DELETE` only). | Local/VPS only (use Plesk UI on shared host) |
| `create_owner.php` | CLI-only PHP script to create an `owner` user with `password_hash()`. | **Yes (via SSH/CLI)** |
| `ERD.md` | Mermaid entity-relationship diagram and table directory. | Documentation |

---

## 1. Local Setup on Windows (Laragon)

1. **Start Services**
   - Open Laragon and click **Start All** (or start **MySQL / MariaDB** and **Apache/Nginx**).
2. **Import SQL Files in Order**
   - **Option A — HeidiSQL (built into Laragon):**
     1. Click **Database** in Laragon to open HeidiSQL and connect as `root`.
     2. Open **File → Run SQL file...** and run in strict order:
        1. `001_schema.sql`
        2. `002_seed_reference.sql`
        3. `003_seed_sample.sql` *(optional, for local testing only)*
        4. Edit `004_db_user.sql` locally to replace `REPLACE_WITH_STRONG_RANDOM_PASSWORD`, then run it (do **not** commit the edited password).
   - **Option B — phpMyAdmin or CLI:**
     ```powershell
     mysql -u root < database/001_schema.sql
     mysql -u root < database/002_seed_reference.sql
     mysql -u root < database/003_seed_sample.sql
     ```
3. **Configure DB Credentials Outside Web Root**
   - Create an external config file outside your `www/` document root (for example `C:\laragon\mhf-config\db.php`):
     ```php
     <?php
     return [
         'host'   => '127.0.0.1',
         'port'   => '3306',
         'dbname' => 'mhf_db',
         'user'   => 'mhf_app',
         'pass'   => 'YOUR_LOCAL_DB_PASSWORD',
     ];
     ```
   - Or set environment variables in Laragon Terminal (`MHF_DB_HOST`, `MHF_DB_PORT`, `MHF_DB_NAME`, `MHF_DB_USER`, `MHF_DB_PASS`).
4. **Create the Initial Owner Account**
   - Open Laragon Terminal (`cmder` or PowerShell) in the project root and run:
     ```powershell
     php database/create_owner.php
     ```
   - Enter the owner name, email, and a strong password (minimum 12 characters with uppercase, lowercase, digit, and symbol).

---

## 2. Deployment on Shared Linux Hosting (Plesk)

Your Plesk plan provides **3 databases**: **live**, **test**, and **spare**. Keep `database/` **outside** `httpdocs/` (for example `/var/www/vhosts/yourdomain.com/database/` and `/var/www/vhosts/yourdomain.com/mhf-config/db.php`).

1. **Create Databases & Users in Plesk**
   - Go to **Plesk → Websites & Domains → Databases**.
   - Create your database (e.g., `mhf_live`, `mhf_test`, `mhf_spare`).
   - Under **User Management**, create a dedicated DB user for each database. Restrict permissions to **Data only** (`SELECT, INSERT, UPDATE, DELETE`) if Plesk offers custom privilege toggles. Do **not** run `004_db_user.sql` in phpMyAdmin on shared hosting.
2. **Adjust Database Name During Import (Important on Plesk)**
   - Shared hosting normally prefixes database names (e.g., `pleskuser_mhf_live`) and blocks `CREATE DATABASE` inside phpMyAdmin.
   - Before importing on Plesk:
     1. Select the target database (`mhf_test` first, then `mhf_live`) in **phpMyAdmin**.
     2. Temporarily remove or comment out `CREATE DATABASE IF NOT EXISTS mhf_db ...;` and `USE mhf_db;` at the top of `001_schema.sql` and `002_seed_reference.sql` (or copy them to a temporary import snippet), then import via the **Import** tab with character set `utf8mb4`.
   - **Never** import `003_seed_sample.sql` onto the `live` database.
3. **Create the Owner Account**
   - Connect via SSH to your Plesk account, point `MHF_DB_CONFIG` to your external config file outside `httpdocs/`, and run:
     ```bash
     MHF_DB_CONFIG=/var/www/vhosts/yourdomain.com/mhf-config/db.php php database/create_owner.php
     ```
   - If SSH is disabled on your Plesk plan, run `create_owner.php` locally pointed at a remote/tunneled MySQL connection if enabled, or generate the `password_hash()` output via PHP CLI locally and insert via a parameterized one-off script on `test` before promoting.

---

## 3. Backups & Restores (`mysqldump`)

Always back up **before** running any migration or manual update.

```bash
# Full backup of live database (recommended before deployments)
mysqldump -h 127.0.0.1 -u mhf_backup_user -p \
  --single-transaction --routines=0 --triggers=0 --default-character-set=utf8mb4 \
  mhf_live > mhf_live_$(date +%F_%H%M).sql

# Compressed backup
mysqldump -h 127.0.0.1 -u mhf_backup_user -p \
  --single-transaction --default-character-set=utf8mb4 \
  mhf_live | gzip > mhf_live_$(date +%F).sql.gz

# Schema-only backup
mysqldump -h 127.0.0.1 -u mhf_backup_user -p --no-data mhf_live > schema_backup.sql

# Restore into the SPARE or TEST database first to verify backup integrity
mysql -h 127.0.0.1 -u root -p --default-character-set=utf8mb4 mhf_spare < mhf_live_2026-12-04.sql
```

> **Note:** On shared Plesk hosting, you can also use **Plesk → Databases → Export Dump / Import Dump**.

---

## 4. Safe Future Schema Changes (Migrations)

- **Never edit** `001_schema.sql` or any previously deployed SQL file after it has been applied to `test` or `live`.
- Create forward-only numbered files in `database/`:
  - `005_add_property_video_url.sql`
  - `006_add_material_sort_order.sql`
- Always test migrations in order:
  1. Local Laragon MySQL/MariaDB
  2. Plesk **test** database (`mhf_test`)
  3. Snapshot **live** (`mhf_live`) into **spare** (`mhf_spare`) or a `.sql.gz` dump
  4. Apply migration to **live** (`mhf_live`)

---

## 5. Notes and Assumptions

- **Trigger-free & Procedure-free Design:** `price_history` audit rows, `activity_log` entries, and sequential `reference_code` values (`MF-2026-0001`) are created inside PHP PDO transactions (`BEGIN` / `COMMIT`) rather than MySQL triggers or stored procedures. This avoids `SUPER` / `DEFINER` privilege errors during `mysqldump` restores and shared-host imports.
- **No JSON Columns:** Child tables (`property_features`, `inquiry_trades`, `project_images`, `property_images`) replace JSON arrays so SQL queries, indexes, and foreign keys work identically on MySQL 8.0 and MariaDB 10.4+.
- **Reserved Keyword Safety:** Columns use `setting_key`, `setting_value`, `setting_group`, `rate_key`, `is_read`, and `sort_order` to avoid SQL reserved words (`KEY`, `VALUE`, `GROUP`, `READ`, `ORDER`).
- **Developer Checklist Before Live Launch:**
  1. Confirm exact database engine & version in Plesk (**MySQL 8.0.x** vs **MariaDB 10.4.x–10.11.x**) — older MySQL 8.0.15 or earlier parses `CHECK` without enforcing it; PHP must also validate numeric bounds (`price_etb >= 0`, `min_order >= 1`).
  2. Verify whether Plesk grants `CREATE VIEW` privilege to the user importing `001_schema.sql` in phpMyAdmin.
  3. Confirm whether SSH CLI access is enabled on Plesk for `create_owner.php`, and verify `mbstring` + `pdo_mysql` PHP extensions are active (PHP 8.1+ recommended).
  4. Verify `max_allowed_packet` and phpMyAdmin upload limit if importing larger dumps later.
