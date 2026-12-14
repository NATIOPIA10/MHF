import 'dotenv/config';
import readline from 'node:readline/promises';
import bcrypt from 'bcryptjs';
import type {RowDataPacket} from 'mysql2/promise';
import {execSql, getPool, queryOne, resolveDbConfig, runDatabaseMigrations} from '../src/server/db';
import {validatePasswordStrength} from '../src/server/helpers';

async function main() {
  const cfg = resolveDbConfig();
  if (!cfg) {
    console.error('Error: No MySQL database configuration found. Set DATABASE_URL, MYSQL_URL, or MHF_DB_* env vars.');
    process.exit(1);
  }

  const pool = getPool();
  if (!pool) {
    console.error('Error: Failed to initialize database pool.');
    process.exit(1);
  }

  // Ensure schema exists before creating user
  const tables = await pool.query<RowDataPacket[]>("SHOW TABLES LIKE 'users'");
  if (tables[0].length === 0) {
    console.log('[MHF Owner] Users table missing; running migrations first...');
    await runDatabaseMigrations(cfg);
  }

  let name = process.env.MHF_OWNER_NAME?.trim() || '';
  let email = process.env.MHF_OWNER_EMAIL?.trim().toLowerCase() || '';
  let password = process.env.MHF_OWNER_PASSWORD || '';

  if (!email || !password) {
    if (!process.stdin.isTTY) {
      console.error('Error: Non-interactive shell detected. Provide MHF_OWNER_NAME, MHF_OWNER_EMAIL, and MHF_OWNER_PASSWORD.');
      process.exit(1);
    }

    const rl = readline.createInterface({input: process.stdin, output: process.stdout});
    try {
      if (!name) name = (await rl.question('Owner full name: ')).trim();
      if (!email) email = (await rl.question('Owner email address: ')).trim().toLowerCase();
      if (!password) password = await rl.question('Password (min 12 chars, upper/lower/digit/symbol): ');
    } finally {
      rl.close();
    }
  }

  if (!name) name = 'Admin Owner';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 191) {
    console.error('Error: Valid email address is required.');
    process.exit(1);
  }

  const strengthErr = validatePasswordStrength(password);
  if (strengthErr) {
    console.error(`Error: Weak password — ${strengthErr}`);
    process.exit(1);
  }

  const existing = await queryOne<RowDataPacket>('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
  if (existing) {
    console.error(`Error: A user with email '${email}' already exists.`);
    process.exit(1);
  }

  const hash = await bcrypt.hash(password, 10);
  const res = await execSql(
    'INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)',
    [name.slice(0, 120), email, hash, 'owner'],
  );
  await execSql(
    'INSERT INTO activity_log (user_id, action, module, record_id, summary) VALUES (?, ?, ?, ?, ?)',
    [res.insertId, 'create', 'users', String(res.insertId), 'Bootstrapped initial owner account via Node CLI'],
  );

  console.log(`Success: Owner account created (ID: ${res.insertId}, Email: ${email}).`);
  await pool.end();
}

main().catch(async (err) => {
  console.error('Failed to create owner account:', err instanceof Error ? err.message : err);
  await getPool()?.end().catch(() => {});
  process.exit(1);
});
