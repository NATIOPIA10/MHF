import 'dotenv/config';
import {bootstrapOwnerFromEnvIfNeeded, getPool, resolveDbConfig, runDatabaseMigrations} from '../src/server/db';

async function main() {
  const cfg = resolveDbConfig();
  if (!cfg) {
    console.error('Error: No MySQL database configuration found. Set DATABASE_URL, MYSQL_URL, or MHF_DB_* env vars.');
    process.exit(1);
  }

  console.log(`[MHF Migrate] Connecting to MySQL "${cfg.database}" at ${cfg.host}:${cfg.port}...`);
  const {applied} = await runDatabaseMigrations(cfg);
  console.log(`[MHF Migrate] Applied ${applied.length} SQL files:`);
  for (const file of applied) {
    console.log(`  - ${file}`);
  }

  const createdOwner = await bootstrapOwnerFromEnvIfNeeded();
  if (createdOwner) {
    console.log('[MHF Migrate] Bootstrapped initial owner account from MHF_OWNER_EMAIL.');
  }

  await getPool()?.end();
  console.log('[MHF Migrate] Done.');
}

main().catch(async (err) => {
  console.error('[MHF Migrate] Failed:', err instanceof Error ? err.message : err);
  await getPool()?.end().catch(() => {});
  process.exit(1);
});
