/* Usage: pnpm --filter @wysp/api db:check-drift   (DATABASE_URL must point at a migrated database) */
import { Client } from 'pg';
import { compareDatabaseWithPrismaSchema } from '../test/helpers/schema-compare';

async function main() {
  const url = new URL(process.env.DATABASE_URL ?? '');
  url.searchParams.delete('schema');
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  const problems = await compareDatabaseWithPrismaSchema(db);
  await db.end();
  if (problems.length) {
    console.error(`Schema drift (${problems.length}):\n - ${problems.join('\n - ')}`);
    process.exit(1);
  }
  console.log(
    'OK: database structure matches prisma/schema.prisma (tables, columns, nullability, types, enums, keys).',
  );
}
void main();
