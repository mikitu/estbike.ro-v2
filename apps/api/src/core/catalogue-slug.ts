import type { PoolClient } from 'pg';

type SlugTable = 'business_locations' | 'manufacturers' | 'vehicles' | 'products' | 'product_categories' | 'product_brands';

export async function createSlug(connection: PoolClient, table: SlugTable, name: string, supplied?: string) {
  // Serialize allocation through insertion in the caller's transaction, including explicit legacy slugs.
  await connection.query("SELECT pg_advisory_xact_lock(hashtext(current_schema()), hashtext($1))", [table]);
  if (supplied) return supplied;
  const limit = table === 'business_locations' ? 80 : 100;
  const base = name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .slice(0, limit).replace(/^-+|-+$/g, '') || 'articol';
  let candidate = base;
  let count = 1;
  while ((await connection.query(`SELECT 1 FROM ${table} WHERE slug = $1 LIMIT 1`, [candidate])).rowCount) {
    const suffix = '-' + ++count;
    candidate = base.slice(0, limit - suffix.length).replace(/-+$/, '') + suffix;
  }
  return candidate;
}
