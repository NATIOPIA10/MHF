import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import mysql, {type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket} from 'mysql2/promise';

export interface DbConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
}

const MIGRATION_FILES = [
  '001_schema.sql',
  '002_seed_reference.sql',
  '005_real_company_data.sql',
  '006_clean_sample_properties.sql',
  '007_clean_broken_media.sql',
  '008_clean_sample_dashboard_data.sql',
  '009_general_manager_photo.sql',
  '010_company_credentials.sql',
  '011_core_values_and_story.sql',
  '012_track_record_and_coverage.sql',
  '013_real_linked_companies.sql',
  '014_faq_items.sql',
  '015_estimator_rates.sql',
  '016_official_email.sql',
  '017_direct_videos.sql',
  '018_current_projects.sql',
  '019_finishing_work_items.sql',
  '020_construction_inquiry_fields.sql',
];

export function resolveDbConfig(): DbConfig | null {
  const urlCandidate =
    process.env.MHF_DB_URL?.trim() ||
    process.env.MYSQL_URL?.trim() ||
    process.env.DATABASE_URL?.trim() ||
    '';

  if (urlCandidate) {
    try {
      const parsed = new URL(urlCandidate);
      if (parsed.protocol.startsWith('mysql') && parsed.hostname) {
        const database = decodeURIComponent(parsed.pathname.replace(/^\/+/, ''));
        if (database) {
          return {
            host: parsed.hostname,
            port: parsed.port ? Number(parsed.port) : 3306,
            database,
            user: decodeURIComponent(parsed.username || 'root'),
            password: decodeURIComponent(parsed.password || ''),
          };
        }
      }
    } catch {
      // Fall through to individual environment variables
    }
  }

  const host = process.env.MHF_DB_HOST?.trim() || process.env.MYSQL_HOST?.trim() || '';
  const database = process.env.MHF_DB_NAME?.trim() || process.env.MYSQL_DATABASE?.trim() || '';
  const user = process.env.MHF_DB_USER?.trim() || process.env.MYSQL_USER?.trim() || '';
  const password = process.env.MHF_DB_PASS ?? process.env.MYSQL_PASSWORD ?? '';
  const portRaw = process.env.MHF_DB_PORT?.trim() || process.env.MYSQL_PORT?.trim() || '3306';

  if (host && database && user) {
    return {
      host,
      port: Number(portRaw) || 3306,
      database,
      user,
      password,
    };
  }

  return null;
}

let pool: Pool | null = null;
let initializedSchema = false;
let schemaInitPromise: Promise<void> | null = null;

function getMysqlAuthOptions() {
  const sslEnabled = process.env.MHF_DB_SSL === 'true';
  return {
    ...(sslEnabled ? {ssl: {rejectUnauthorized: false}} : {}),
    allowPublicKeyRetrieval: process.env.MHF_DB_ALLOW_PUBLIC_KEY_RETRIEVAL !== 'false',
  };
}

export function getPool(): Pool | null {
  if (pool) return pool;
  const cfg = resolveDbConfig();
  if (!cfg) return null;

  pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    database: cfg.database,
    user: cfg.user,
    password: cfg.password,
    charset: 'utf8mb4',
    waitForConnections: true,
    connectionLimit: 10,
    connectTimeout: 4000,
    dateStrings: true,
    ...getMysqlAuthOptions(),
  });

  return pool;
}

export async function queryRows<T extends RowDataPacket = RowDataPacket>(
  sql: string,
  params: unknown[] = [],
  conn?: PoolConnection,
): Promise<T[]> {
  const target = (conn ?? getPool()) as PoolConnection | null;
  if (!target) throw new Error('Database pool is not configured');
  const [rows] = await target.query<T[]>(sql, params);
  return rows;
}

export async function queryOne<T extends RowDataPacket = RowDataPacket>(
  sql: string,
  params: unknown[] = [],
  conn?: PoolConnection,
): Promise<T | null> {
  const rows = await queryRows<T>(sql, params, conn);
  return rows[0] ?? null;
}

export async function execSql(
  sql: string,
  params: unknown[] = [],
  conn?: PoolConnection,
): Promise<ResultSetHeader> {
  const target = (conn ?? getPool()) as PoolConnection | null;
  if (!target) throw new Error('Database pool is not configured');
  const [res] = await target.execute<ResultSetHeader>(sql, params as Parameters<PoolConnection['execute']>[1]);
  return res;
}

export async function withTransaction<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const activePool = getPool();
  if (!activePool) throw new Error('Database pool is not configured');
  const conn = await activePool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export function sanitizeSqlForTargetDb(sql: string): string {
  return sql
    .replace(/CREATE\s+DATABASE\s+IF\s+NOT\s+EXISTS[^;]*;/gi, '')
    .replace(/USE\s+`?mhf_db`?\s*;/gi, '');
}

export async function runDatabaseMigrations(
  cfg?: DbConfig,
  filesOverride?: string[],
): Promise<{applied: string[]}> {
  const resolved = cfg ?? resolveDbConfig();
  if (!resolved) {
    throw new Error('No MySQL database configuration found in environment variables.');
  }

  const conn = await mysql.createConnection({
    host: resolved.host,
    port: resolved.port,
    database: resolved.database,
    user: resolved.user,
    password: resolved.password,
    charset: 'utf8mb4',
    multipleStatements: true,
    connectTimeout: 8000,
    ...getMysqlAuthOptions(),
  });

  const dbDir = path.resolve(process.cwd(), 'database');
  const filesToRun = filesOverride ?? MIGRATION_FILES;
  const applied: string[] = [];

  try {
    for (const file of filesToRun) {
      const fullPath = path.join(dbDir, file);
      if (!fs.existsSync(fullPath)) continue;
      const rawSql = fs.readFileSync(fullPath, 'utf8');
      const cleanSql = sanitizeSqlForTargetDb(rawSql).trim();
      if (!cleanSql) continue;
      await conn.query(cleanSql);
      applied.push(file);
    }
  } finally {
    await conn.end();
  }

  return {applied};
}

export async function bootstrapOwnerFromEnvIfNeeded(targetPool?: Pool): Promise<boolean> {
  const p = targetPool ?? getPool();
  if (!p) return false;

  const emailRaw = process.env.MHF_OWNER_EMAIL?.trim().toLowerCase() ?? '';
  const password = process.env.MHF_OWNER_PASSWORD ?? '';
  const name = process.env.MHF_OWNER_NAME?.trim() || 'Admin Owner';
  if (!emailRaw || !password) return false;

  const [countRows] = await p.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM users WHERE deleted_at IS NULL');
  const count = Number(countRows[0]?.cnt ?? 0);
  if (count > 0) return false;

  const hash = await bcrypt.hash(password, 10);
  const [res] = await p.execute<ResultSetHeader>(
    'INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)',
    [name.slice(0, 120), emailRaw.slice(0, 191), hash, 'owner'],
  );
  await p.execute(
    'INSERT INTO activity_log (user_id, action, module, record_id, summary) VALUES (?, ?, ?, ?, ?)',
    [res.insertId, 'create', 'users', String(res.insertId), 'Bootstrapped initial owner account from environment'],
  );
  console.log(`[MHF] Created initial owner account: ${emailRaw}`);
  return true;
}

export async function ensureSchemaAndSeed(): Promise<void> {
  if (initializedSchema) return;
  if (schemaInitPromise) return schemaInitPromise;

  schemaInitPromise = (async () => {
    const p = getPool();
    if (!p) return;

    const [usersTables] = await p.query<RowDataPacket[]>("SHOW TABLES LIKE 'users'");
    const [estTables] = await p.query<RowDataPacket[]>("SHOW TABLES LIKE 'estimator_trades'");
    const [estItemTables] = await p.query<RowDataPacket[]>("SHOW TABLES LIKE 'estimator_trade_items'");
    let hasWorkStatus = false;
    let hasDesiredStyle = false;
    if (usersTables.length > 0) {
      const [cols] = await p.query<RowDataPacket[]>("SHOW COLUMNS FROM `projects` LIKE 'work_status'");
      hasWorkStatus = cols.length > 0;
      const [inqCols] = await p.query<RowDataPacket[]>("SHOW COLUMNS FROM `inquiries` LIKE 'desired_style'");
      hasDesiredStyle = inqCols.length > 0;
    }

    const incrementalFiles: string[] = [];
    if (usersTables.length > 0) {
      if (estTables.length === 0) incrementalFiles.push('015_estimator_rates.sql');
      if (!hasWorkStatus) incrementalFiles.push('018_current_projects.sql');
      if (estItemTables.length === 0) incrementalFiles.push('019_finishing_work_items.sql');
      if (!hasDesiredStyle) incrementalFiles.push('020_construction_inquiry_fields.sql');
    }

    const forceAll = process.env.MHF_AUTO_MIGRATE === 'force';
    const autoEnabled = process.env.MHF_AUTO_MIGRATE !== 'false';
    if (forceAll || (autoEnabled && usersTables.length === 0)) {
      const {applied} = await runDatabaseMigrations();
      console.log(`[MHF] Applied ${applied.length} database SQL files.`);
    } else if (autoEnabled && incrementalFiles.length > 0) {
      const {applied} = await runDatabaseMigrations(undefined, incrementalFiles);
      console.log(`[MHF] Applied incremental database migrations: ${applied.join(', ')}`);
    }

    await p.query(`
      CREATE TABLE IF NOT EXISTS \`media_blobs\` (
        \`stored_name\` VARCHAR(191) NOT NULL,
        \`mime_type\` VARCHAR(80) NOT NULL DEFAULT 'image/jpeg',
        \`size_bytes\` INT UNSIGNED NOT NULL DEFAULT 0,
        \`data\` LONGBLOB NOT NULL,
        \`created_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`stored_name\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await bootstrapOwnerFromEnvIfNeeded(p);
    initializedSchema = true;
  })().catch((err) => {
    schemaInitPromise = null;
    throw err;
  });

  return schemaInitPromise;
}

export async function checkDbHealth(): Promise<boolean> {
  const p = getPool();
  if (!p) return false;

  try {
    await p.query('SELECT 1');
    await ensureSchemaAndSeed();
    return true;
  } catch (err) {
    console.error('[MHF DB Health Error]', err instanceof Error ? err.message : err);
    return false;
  }
}
