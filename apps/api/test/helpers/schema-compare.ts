import { getDMMF } from '@prisma/internals';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Client } from 'pg';

/**
 * Offline stand-in for `prisma migrate diff`: compares the LIVE database (built from the migration
 * SQL) with Prisma's own parse of schema.prisma (getDMMF, WASM — no engine binary needed). Catches missing/extra tables and
 * columns, nullability, base types and enum values, primary keys and unique sets.
 * It does NOT see index names or ON DELETE actions — run `pnpm --filter @wysp/api prisma:status`
 * / `migrate diff` on a machine with Prisma's engines for a complete drift check.
 */
export async function compareDatabaseWithPrismaSchema(db: Client): Promise<string[]> {
  const problems: string[] = [];
  const { datamodel } = await getDMMF({
    datamodel: readFileSync(join(__dirname, '..', '..', 'prisma', 'schema.prisma'), 'utf8'),
  });
  const { models, enums } = datamodel;

  const cols = await db.query(
    `SELECT table_name, column_name, is_nullable, data_type, udt_name
       FROM information_schema.columns WHERE table_schema = 'public'`,
  );
  const dbCols = new Map<string, { nullable: boolean; type: string; udt: string }>();
  for (const r of cols.rows) {
    dbCols.set(`${r.table_name}.${r.column_name}`, {
      nullable: r.is_nullable === 'YES',
      type: r.data_type,
      udt: r.udt_name,
    });
  }
  const dbTables = new Set(cols.rows.map((r) => r.table_name as string));

  const expectedType = (f: {
    type: string;
    kind: string;
    nativeType?: [string, string[]] | null;
  }): string[] => {
    if (f.kind === 'enum') return ['USER-DEFINED'];
    const native = f.nativeType?.[0];
    switch (f.type) {
      case 'String':
        return native === 'Uuid'
          ? ['uuid']
          : native === 'Text' || !native
            ? ['text']
            : ['character varying'];
      case 'Int':
        return ['integer'];
      case 'Boolean':
        return ['boolean'];
      case 'DateTime':
        return native === 'Date'
          ? ['date']
          : native === 'Time'
            ? ['time without time zone']
            : native === 'Timestamptz'
              ? ['timestamp with time zone']
              : ['timestamp without time zone'];
      default:
        return [f.type];
    }
  };

  const modelNames = new Set<string>();
  for (const m of models) {
    const table = m.dbName ?? m.name;
    modelNames.add(table);
    if (!dbTables.has(table)) {
      problems.push(`table missing in DB: ${table}`);
      continue;
    }
    for (const f of m.fields.filter((x) => x.kind === 'scalar' || x.kind === 'enum')) {
      const c = dbCols.get(`${table}.${f.dbName ?? f.name}`);
      if (!c) {
        problems.push(`column missing in DB: ${table}.${f.name}`);
        continue;
      }
      if (c.nullable === f.isRequired)
        problems.push(
          `nullability differs: ${table}.${f.name} (schema required=${f.isRequired}, db nullable=${c.nullable})`,
        );
      if (!expectedType(f as never).includes(c.type))
        problems.push(
          `type differs: ${table}.${f.name} (schema ${f.type}/${(f as { nativeType?: [string] }).nativeType?.[0] ?? '-'}, db ${c.type})`,
        );
      if (f.kind === 'enum' && c.udt !== f.type)
        problems.push(`enum type differs: ${table}.${f.name} (schema ${f.type}, db ${c.udt})`);
    }
    const expectedCols = new Set(
      m.fields
        .filter((x) => x.kind === 'scalar' || x.kind === 'enum')
        .map((x) => x.dbName ?? x.name),
    );
    for (const key of dbCols.keys()) {
      const [t, c] = key.split('.');
      if (t === table && !expectedCols.has(c!)) problems.push(`extra column in DB: ${table}.${c}`);
    }
  }
  for (const t of dbTables) if (!modelNames.has(t)) problems.push(`extra table in DB: ${t}`);

  // enums
  const en = await db.query(
    `SELECT t.typname, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
       FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid GROUP BY t.typname`,
  );
  const dbEnums = new Map<string, string[]>(en.rows.map((r) => [r.typname, r.labels]));
  for (const e of enums) {
    const want = e.values.map((v) => v.name).join(',');
    const have = dbEnums.get(e.dbName ?? e.name)?.join(',');
    if (have !== want)
      problems.push(`enum differs: ${e.name} (schema [${want}], db [${have ?? 'missing'}])`);
  }

  // primary keys & unique sets
  const idx = await db.query(
    `SELECT c.relname AS tbl, i.indisprimary AS pk,
            array_agg(a.attname::text ORDER BY array_position(i.indkey::int2[], a.attnum)) AS cols
       FROM pg_index i
       JOIN pg_class c ON c.oid = i.indrelid
       JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
       JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY (i.indkey)
      WHERE i.indisunique
      GROUP BY c.relname, i.indexrelid, i.indisprimary`,
  );
  const dbUnique = new Set<string>(
    idx.rows.map((r) => `${r.tbl}:${r.pk ? 'pk' : 'uq'}:${(r.cols as string[]).join(',')}`),
  );
  for (const m of models) {
    const table = m.dbName ?? m.name;
    const pk = m.primaryKey?.fields ?? m.fields.filter((f) => f.isId).map((f) => f.name);
    if (pk.length && !dbUnique.has(`${table}:pk:${pk.join(',')}`))
      problems.push(`primary key differs: ${table}(${pk.join(',')})`);
    const uniques: string[][] = [
      ...m.uniqueFields.map((u) => [...u]),
      ...m.fields.filter((f) => f.isUnique).map((f) => [f.name]),
    ];
    for (const u of uniques)
      if (!dbUnique.has(`${table}:uq:${u.join(',')}`))
        problems.push(`unique constraint missing in DB: ${table}(${u.join(',')})`);
  }
  return problems;
}
