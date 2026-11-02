/* Engine-free fallback: rebuild DATABASE_URL's database from prisma/migrations/*.sql (DESTRUCTIVE). */
import { rebuildDatabase } from '../test/helpers/migrate';

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required');
  if (process.env.NODE_ENV === 'production')
    throw new Error('Refusing to wipe a production database');
  const applied = await rebuildDatabase(url);
  console.log(`Rebuilt database from ${applied.length} migrations:\n - ${applied.join('\n - ')}`);
}
void main();
