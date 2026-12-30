const { createHash } = require('node:crypto');
const { Database } = require('../../dist/core/database');
const { databaseUrl } = require('../../dist/core/config');
const { extract } = require('./extract.cjs');
const { indexRecords, references } = require('./references.cjs');

function fixtureId(collection, key) {
  const bytes = createHash('sha256').update(JSON.stringify(['estbike.web.bootstrap.v1', collection, key])).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = bytes.toString('hex');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function assertBootstrapTarget(env = process.env) {
  if (env.ENVIRONMENT !== 'development' || env.NODE_ENV === 'production') {
    throw new Error('Frontend bootstrap requires explicit ENVIRONMENT=development and a local PostgreSQL database.');
  }
  const url = new URL(databaseUrl(env));
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname) || !/^[a-z0-9_]+_(?:local|dev)$/.test(name)) {
    throw new Error('Frontend bootstrap requires loopback PostgreSQL and a database ending in _local or _dev.');
  }
  return name;
}

// Table and column identifiers are fixed by these projections. All source values are bound parameters.
async function project(connection, table, row, fields) {
  const keys = Object.keys(fields);
  const params = keys.map((_, index) => '$' + (index + 2));
  const assignments = keys.map(key => table === 'vehicles' && ['model', 'discipline'].includes(key)
    ? `${key} = CASE WHEN vehicles.profile ? 'description' THEN vehicles.${key} ELSE EXCLUDED.${key} END`
    : key + ' = EXCLUDED.' + key);
  const id = fixtureId(row.collection, row.key);
  let result;
  try {
    result = await connection.query(
      `INSERT INTO ${table} (id, is_demo, ${keys.join(', ')})
       VALUES ($1, TRUE, ${params.join(', ')})
       ON CONFLICT (id) DO UPDATE SET ${assignments.join(', ')}
       WHERE ${table}.is_demo = TRUE
       RETURNING id`, [id, ...Object.values(fields)],
    );
  } catch (error) {
    if (error.code === '23505') {
      throw new Error('Conflicting canonical identity in ' + table + ' for ' + row.key + '. Existing records were preserved.');
    }
    throw error;
  }
  if (!result.rowCount) {
    // Reuse only the identity of an explicitly converted fixture. Never rewrite its operational fields.
    const kind = { manufacturers: 'manufacturers', vehicles: 'models', vehicle_variants: 'configurations' }[table];
    const action = table === 'products' ? 'catalogue.bulk.convertDemo'
      : table === 'product_variants' ? 'catalogue.variant.convertDemo'
      : table === 'product_brands' ? 'catalogue.brand.convertDemo'
      : table === 'product_categories' ? 'catalogue.category.convertDemo'
      : kind && 'showroom.' + kind + '.convert_demo';
    if (!action || !(await connection.query(
      'SELECT 1 FROM audit_events WHERE resource_id=$1 AND action=$2 LIMIT 1',
      [id, action],
    )).rowCount) throw new Error('Refusing to overwrite a non-demo canonical record in ' + table);
  }
  row.canonicalId = id;
  return id;
}

async function projectCatalogue(connection, index) {
  const group = name => index.get(name);
  function key(collection, id) {
    const row = group(collection)?.get(id);
    if (!row?.canonicalId) throw new Error('Missing canonical dependency ' + collection + '/' + id);
    return row.canonicalId;
  }

  for (const row of group('manufacturers').values()) {
    const item = row.payload;
    await project(connection, 'manufacturers', row, { slug: item.slug, name: item.name, description: item.description });
  }
  for (const row of group('vehicles').values()) {
    const item = row.payload;
    await project(connection, 'vehicles', row, {
      manufacturer_id: key('manufacturers', item.brandId), slug: item.slug, model: item.model, universe: item.universe,
      discipline: typeof item.segment === 'string' && item.segment.length <= 120 ? item.segment : null,
    });
  }
  for (const row of group('vehicle-variants').values()) {
    const { variant, universe, definitionId, listingId } = row.payload;
    const vehicle = group('vehicles').get(universe + '/' + definitionId);
    const listing = group('vehicle-listings').get(universe + '/' + listingId);
    const variantId = await project(connection, 'vehicle_variants', row, {
      vehicle_id: key('vehicles', universe + '/' + definitionId),
      code: variant.id, label: variant.version, model_year: Number(variant.year),
      specifications: JSON.stringify(variant.specs ?? vehicle.payload.specs),
    });
    // The DB listing row configures one variant. The frontend listing group is stored once as its own document.
    await project(connection, 'vehicle_listings', { collection: 'variant-commercial-config', key: row.key }, {
      variant_id: variantId, sale_mode: variant.mode ?? listing.payload.listing.mode,
    });
    listing.canonicalId = vehicle.canonicalId;
  }
  for (const row of group('product-brands').values()) {
    await project(connection, 'product_brands', row, { slug: row.payload.id, name: row.payload.name });
  }
  for (const row of group('product-categories').values()) {
    await project(connection, 'product_categories', row, { slug: row.payload.id, name: row.payload.name });
  }
  for (const row of group('products').values()) {
    const item = row.payload;
    await project(connection, 'products', row, {
      brand_id: key('product-brands', item.brandId), category_id: key('product-categories', item.categoryId),
      slug: item.slug, name: item.name, description: item.description, source_sku: item.sku,
      source_subcategory: item.subcategoryId, demo_price_minor: item.price,
      demo_currency: item.currency, demo_stock_quantity: item.stockQuantity,
      catalogue_facets: JSON.stringify({
        universeIds: item.universeIds, productTypes: item.attributes.tip ?? [], materials: item.materials,
        ridingStyles: item.attributes.stil ?? [], allowPreorder: item.availability === 'preorder',
      }),
    });
  }
  for (const row of group('product-variants').values()) {
    const { productId, variant } = row.payload;
    await project(connection, 'product_variants', row, {
      product_id: key('products', productId), sku: variant.sku,
      label: [variant.size, variant.colour].filter(Boolean).join(' · ') || variant.sku,
      attributes: JSON.stringify(Object.fromEntries(Object.entries({ size: variant.size, colour: variant.colour, image: variant.image }).filter(([, value]) => value !== undefined))),
      demo_price_minor: variant.price, demo_stock_quantity: variant.stockQuantity,
    });
  }
  for (const row of group('store-locations').values()) {
    // The fixture describes store location and contact information, without warehouse or workshop grants.
    await project(connection, 'business_locations', row, { slug: row.payload.slug, name: row.payload.name, capabilities: '[]' });
  }
}

function addDiagnostics(snapshot, diagnostics) {
  const collections = {
    'reference-diagnostics': diagnostics.issues,
    'media-references': diagnostics.media,
  };
  for (const [collection, rows] of Object.entries(collections)) {
    snapshot.groups[collection] = { audience: 'staff', sources: ['derived from original fixtures'], count: rows.length };
    rows.forEach((payload, ordinal) => snapshot.records.push({
      collection, key: String(ordinal), source: 'derived from original fixtures', ordinal, payload,
    }));
  }
}

async function seed() {
  const name = assertBootstrapTarget();
  const snapshot = await extract();
  const diagnostics = references(snapshot.records);
  addDiagnostics(snapshot, diagnostics);
  const database = await Database.create();
  try {
    await database.transaction(async connection => {
      const { rows: [target] } = await connection.query(
        "SELECT current_database() AS name, host(inet_server_addr()) AS address, pg_is_in_recovery() AS recovery",
      );
      if (target.name !== name || !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(target.address) || target.recovery) {
        throw new Error('Refusing frontend bootstrap against an unexpected PostgreSQL target.');
      }
      await connection.query("SELECT pg_advisory_xact_lock(hashtext('estbike-frontend-bootstrap'))");
      const existing = await connection.query('SELECT collection, source_key FROM frontend_demo_records');
      const index = indexRecords(snapshot.records);
      if (existing.rows.some(row => !index.get(row.collection)?.has(row.source_key))) {
        throw new Error('The source removed or renamed previously imported identities. Reconcile those records explicitly before reseeding.');
      }
      await projectCatalogue(connection, index);

      for (const [collection, info] of Object.entries(snapshot.groups)) {
        await connection.query(
          `INSERT INTO frontend_demo_collections (name, audience, sources) VALUES ($1, $2, $3)
           ON CONFLICT (name) DO UPDATE SET audience = EXCLUDED.audience, sources = EXCLUDED.sources`,
          [collection, info.audience, JSON.stringify(info.sources)],
        );
      }
      for (let start = 0; start < snapshot.records.length; start += 100) {
        const rows = snapshot.records.slice(start, start + 100).map(row => ({
          collection: row.collection, source_key: row.key, source_file: row.source, ordinal: row.ordinal,
          payload: row.payload, canonical_id: row.canonicalId ?? null,
        }));
        await connection.query(
          `INSERT INTO frontend_demo_records (collection, source_key, source_file, ordinal, payload, canonical_id)
           SELECT collection, source_key, source_file, ordinal, payload, canonical_id
           FROM jsonb_to_recordset($1::jsonb) AS row (
             collection text, source_key text, source_file text, ordinal integer, payload jsonb, canonical_id uuid
           )
           ON CONFLICT (collection, source_key) DO UPDATE SET
             source_file = EXCLUDED.source_file, ordinal = EXCLUDED.ordinal, payload = EXCLUDED.payload, canonical_id = EXCLUDED.canonical_id`,
          [JSON.stringify(rows)],
        );
      }
      await connection.query('SELECT initialize_product_specifications()');
      // Replace only the derived link index. Fixture rows and operational records are retained.
      await connection.query('DELETE FROM frontend_demo_links');
      for (let start = 0; start < diagnostics.links.length; start += 500) {
        const links = diagnostics.links.slice(start, start + 500).map(
          ([from_collection, from_key, relationship, to_collection, to_key]) => ({ from_collection, from_key, relationship, to_collection, to_key }),
        );
        await connection.query(
          `INSERT INTO frontend_demo_links (from_collection, from_key, relationship, to_collection, to_key)
           SELECT from_collection, from_key, relationship, to_collection, to_key
           FROM jsonb_to_recordset($1::jsonb) AS row (
             from_collection text, from_key text, relationship text, to_collection text, to_key text
           )`, [JSON.stringify(links)],
        );
      }
    });
    console.log(JSON.stringify({
      database: name, originalCollections: Object.fromEntries(Object.entries(snapshot.groups).map(([key, value]) => [key, value.count])),
      links: diagnostics.links.length, unresolvedRelationships: diagnostics.issues.length, sourceFiles: snapshot.inventory.length,
    }, null, 2));
  } finally {
    await database.onApplicationShutdown();
  }
}

module.exports = { addDiagnostics, assertBootstrapTarget, fixtureId, seed };
if (require.main === module) seed().catch(error => {
  console.error(error instanceof Error ? error.message : 'Frontend bootstrap failed');
  process.exitCode = 1;
});
