const assert = require('node:assert/strict');
const { writeFileSync } = require('node:fs');
const { Database } = require('../../dist/core/database');
const { extract } = require('./extract.cjs');
const { indexRecords, references } = require('./references.cjs');
const { addDiagnostics, assertBootstrapTarget, fixtureId } = require('./seed.cjs');

function expectFields(actual, expected, subject) {
  assert.ok(actual, 'Missing ' + subject);
  for (const [field, value] of Object.entries(expected)) assert.deepEqual(actual[field], value, subject + '.' + field);
}

async function verify() {
  const databaseName = assertBootstrapTarget();
  const api = new URL(process.env.BOOTSTRAP_API_URL ?? 'http://127.0.0.1:3003');
  assert.ok(['127.0.0.1', '[::1]', 'localhost'].includes(api.hostname) && ['http:', 'https:'].includes(api.protocol));
  assert.ok(process.env.BOOTSTRAP_STAFF_TOKEN, 'Set BOOTSTRAP_STAFF_TOKEN to a local development session.');
  const staffHeaders = { authorization: 'Bearer ' + process.env.BOOTSTRAP_STAFF_TOKEN };
  async function get(path, access = 'public', expected = 200) {
    const result = await fetch(new URL(path, api), {
      headers: access === 'staff' ? staffHeaders : undefined, redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    assert.equal(result.status, expected, path);
    return await result.json();
  }
  async function listAll(path, access) {
    const rows = [];
    for (let offset = 0;; offset += 100) {
      const page = await get(path + '?limit=100&offset=' + offset, access);
      assert.equal(page.offset, offset, path);
      assert.equal(page.limit, 100, path);
      rows.push(...page.items);
      if (!page.hasMore) return rows;
    }
  }

  const frontend = await extract();
  const diagnostics = references(frontend.records);
  addDiagnostics(frontend, diagnostics);
  const source = indexRecords(frontend.records);
  const database = await Database.create();
  try {
    const { rows } = await database.pool.query(
      `SELECT collection, source_key AS key, source_file AS source, ordinal, payload,
         canonical_id AS "canonicalId", is_demo AS "isDemo" FROM frontend_demo_records ORDER BY collection, ordinal, source_key`,
    );
    const stored = indexRecords(rows);
    const publicUrl = '/v1/public/demo-content';
    const staffUrl = '/v1/staff/demo-content';
    const publicIndex = await get(publicUrl);
    const staffIndex = await get(staffUrl, 'staff');
    await get(staffUrl, 'public', 401);
    await get(publicUrl + '/garage-vehicles', 'public', 404);
    const collectionChecks = [];
    const checks = Object.entries(frontend.groups);
    assert.equal(stored.size, checks.length);
    assert.equal(staffIndex.items.length, checks.length);
    assert.equal(publicIndex.items.length, checks.filter(([, info]) => info.audience === 'public').length);
    for (const [collection, info] of checks) {
      const expected = source.get(collection) ?? new Map();
      const inDb = stored.get(collection) ?? new Map();
      const indexEntry = (info.audience === 'public' ? publicIndex.items : staffIndex.items).find(item => item.name === collection);
      expectFields(indexEntry, { count: expected.size, isDemo: true, audience: info.audience, sources: info.sources }, collection);
      const records = await listAll((info.audience === 'public' ? publicUrl : staffUrl) + '/' + collection, info.audience);
      assert.equal(inDb.size, expected.size, collection + ' database count');
      assert.equal(records.length, expected.size, collection + ' API count');
      for (let ordinal = 0; ordinal < records.length; ordinal++) {
        const record = records[ordinal];
        const original = expected.get(record.key);
        expectFields(record, { ordinal, isDemo: true, source: original.source, payload: original.payload }, collection + '/' + record.key);
        const { collection: _collection, ...dbFields } = inDb.get(record.key);
        assert.deepEqual(record, dbFields, collection + ' PostgreSQL/API mismatch for ' + record.key);
      }
      collectionChecks.push({ entity: collection, original: expected.size, database: inDb.size, api: records.length, audience: info.audience });
    }

    const readKey = 'moto/demo-suzuki-vstrom-800de';
    expectFields(await get(publicUrl + '/vehicles/' + encodeURIComponent(readKey)),
      { payload: source.get('vehicles').get(readKey).payload }, 'URL-encoded source key');
    const rel = await database.pool.query('SELECT * FROM frontend_demo_links');
    const fields = ['from_collection', 'from_key', 'relationship', 'to_collection', 'to_key'];
    const order = edges => edges.map(value => JSON.stringify(value)).sort();
    assert.deepEqual(order(rel.rows.map(edge => fields.map(key => edge[key]))), order(diagnostics.links));
    const canonical = [
      ['manufacturers', 'manufacturers'], ['vehicles', 'vehicles'], ['vehicle-variants', 'vehicle_variants'],
      ['products', 'products'], ['product-variants', 'product_variants'], ['product-categories', 'product_categories'],
      ['product-brands', 'product_brands'], ['store-locations', 'business_locations'],
    ];
    for (const [collection, table] of canonical) {
      const { rows: projected } = await database.pool.query(`SELECT id FROM ${table} WHERE is_demo ORDER BY id`);
      assert.deepEqual(projected.map(row => row.id), [...source.get(collection).keys()].map(key => fixtureId(collection, key)).sort(), table);
    }
    const { rows: variants } = await database.pool.query(
      `SELECT a.id, a.sku, a.demo_price_minor::text AS price, a.demo_stock_quantity AS stock, p.id AS "productId"
       FROM product_variants a JOIN products p ON p.id = a.product_id WHERE a.is_demo`,
    );
    for (const item of variants) {
      const sourceRow = [...stored.get('product-variants').values()].find(row => row.canonicalId === item.id);
      const { variant, productId } = sourceRow.payload;
      expectFields(item, { sku: variant.sku, price: String(variant.price), stock: variant.stockQuantity,
        productId: fixtureId('products', productId) }, 'variant ' + item.sku);
    }
    const { rows: stocks } = await database.pool.query(
      `SELECT count(*)::int AS count FROM stock_records s JOIN product_variants p ON p.id = s.variant_id WHERE p.is_demo`,
    );
    assert.equal(stocks[0].count, 0, 'Demo stock must never become an operational stock record');
    const { rows: listings } = await database.pool.query(
      `SELECT l.variant_id AS "variantId", l.sale_mode AS "saleMode"
       FROM vehicle_listings l JOIN vehicle_variants v ON v.id = l.variant_id WHERE l.is_demo AND v.is_demo`,
    );
    assert.equal(listings.length, source.get('vehicle-variants').size);
    const listingById = new Map(listings.map(row => [row.variantId, row.saleMode]));
    for (const row of source.get('vehicle-variants').values()) {
      const { universe, listingId, variant } = row.payload;
      const group = source.get('vehicle-listings').get(universe + '/' + listingId);
      assert.equal(listingById.get(fixtureId('vehicle-variants', row.key)), variant.mode ?? group.payload.listing.mode);
    }

    const canonicalPublic = {};
    for (const [endpoint, collection] of [['manufacturers', 'manufacturers'], ['vehicles', 'vehicles'],
      ['products', 'products'], ['categories', 'product-categories']]) {
      const demo = (await listAll('/v1/public/' + endpoint, 'public')).filter(row => row.isDemo);
      assert.equal(demo.length, source.get(collection).size, endpoint);
      const expected = new Map([...source.get(collection)].map(([key, original]) => [fixtureId(collection, key), original.payload]));
      for (const record of demo) {
        const original = expected.get(record.id);
        if (collection === 'vehicles') expectFields(record, { model: original.model, slug: original.slug, universe: original.universe }, record.id);
        else expectFields(record, { name: original.name, slug: original.slug ?? original.id }, record.id);
        if (collection === 'products') expectFields(record, {
          sku: original.sku, demoPriceMinor: String(original.price), demoCurrency: original.currency, demoStockQuantity: original.stockQuantity,
          brandId: fixtureId('product-brands', original.brandId), categoryId: fixtureId('product-categories', original.categoryId),
          description: original.description,
        }, record.id);
      }
      canonicalPublic[endpoint] = demo.length;
    }
    const mediaCounts = {};
    for (const record of diagnostics.media) mediaCounts[record.status] = (mediaCounts[record.status] ?? 0) + 1;
    const report = {
      database: databaseName, checkedCollections: collectionChecks, canonicalPublic, sourceInventory: frontend.inventory,
      verifiedRelations: rel.rows.length, unresolvedRelationships: diagnostics.issues,
      mediaCounts, unmatchedMediaReferences: diagnostics.media.filter(record => record.status === 'unresolved'),
    };
    if (process.env.BOOTSTRAP_REPORT_PATH) writeFileSync(process.env.BOOTSTRAP_REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify({
      database: databaseName, collections: collectionChecks.length, records: rows.length, canonicalPublic,
      links: rel.rows.length, unresolvedRelationships: diagnostics.issues.length, mediaCounts,
    }, null, 2));
  } finally {
    await database.onApplicationShutdown();
  }
}

verify().catch(error => {
  console.error(error instanceof Error ? error.message : 'Frontend parity verification failed');
  process.exitCode = 1;
});
