import { rebuildDatabase } from './helpers/migrate';

export default async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL ?? 'postgresql://wysp:wysp@localhost:5432/wysp_test';
  const applied = await rebuildDatabase(url);
  console.log(`\n[test db] rebuilt from ${applied.length} migrations: ${applied.join(', ')}`);
}
