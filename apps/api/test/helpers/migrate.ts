import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';

export const MIGRATIONS_DIR = join(__dirname, '..', '..', 'prisma', 'migrations');

export function migrationFiles(): { name: string; sql: string }[] {
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(MIGRATIONS_DIR, d.name, 'migration.sql')))
    .map((d) => d.name)
    .sort()
    .map((name) => ({
      name,
      sql: readFileSync(join(MIGRATIONS_DIR, name, 'migration.sql'), 'utf8'),
    }));
}

const clean = (url: string) => {
  const u = new URL(url);
  u.searchParams.delete('schema');
  return u.toString();
};

/**
 * Engine-free migration runner used by the tests (and `pnpm db:apply-sql`): creates the database if
 * needed, wipes the `public` schema and replays every prisma/migrations/<name>/migration.sql in order.
 * Day-to-day development uses `prisma migrate dev/deploy` — this exists so CI and sandboxes without
 * Prisma's schema-engine binary can still build a database from the very same SQL files.
 */
export async function rebuildDatabase(databaseUrl: string): Promise<string[]> {
  const url = new URL(clean(databaseUrl));
  const dbName = decodeURIComponent(url.pathname.slice(1));
  const admin = new URL(url);
  admin.pathname = '/postgres';

  const a = new Client({ connectionString: admin.toString() });
  await a.connect();
  const exists = await a.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (exists.rowCount === 0) await a.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
  await a.end();

  const c = new Client({ connectionString: url.toString() });
  await c.connect();
  try {
    await c.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    const applied: string[] = [];
    for (const m of migrationFiles()) {
      await c.query(m.sql);
      applied.push(m.name);
    }
    return applied;
  } finally {
    await c.end();
  }
}
