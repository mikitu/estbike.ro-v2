const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');
const { createApp } = require('../dist/app.module');

test('catalogue projections, canonical GTIN, and safe operations over HTTP', async t => {
  const database = process.env.TEST_DATABASE_URL;
  assert.ok(database, 'Use TEST_DATABASE_URL for isolated integration tests');
  const url = new URL(database);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  const schema = 'test_catalogue_' + randomUUID().replaceAll('-', '');
  const pool = new Pool({ connectionString: database });
  url.searchParams.set('options', '-c search_path=' + schema);
  Object.assign(process.env, { DATABASE_URL: url.href, ENVIRONMENT: 'development', DEV_STAFF_SESSIONS_ENABLED: 'true',
    API_DOCS_ENABLED: 'true', BNR_IMPORT_ENABLED: 'false', NODE_ENV: 'test', LOG_LEVEL: 'silent' });
  let app;
  t.after(async () => {
    try { await app?.close(); }
    finally {
      await pool.query('DROP SCHEMA IF EXISTS ' + schema + ' CASCADE');
      await pool.end();
    }
  });
  await pool.query('CREATE SCHEMA ' + schema);
  const cwd = join(__dirname, '..');
  const cli = (script, ...args) => execFileSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' }).trim();
  cli('dist/migrate.js');
  cli('dist/migrate.js');
  const admin = cli('dist/dev-session.js', 'catalogue-admin@example.test', 'operator');
  const peer = cli('dist/dev-session.js', 'catalogue-peer@example.test', 'operator');
  const viewer = cli('dist/dev-session.js', 'catalogue-viewer@example.test', 'viewer');
  app = await createApp();
  app.useLogger(false);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();

  const request = async (path, method = 'GET', status = 200, body, token = admin) => {
    const result = await fetch(base + path, { method, headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body) });
    const json = await result.json();
    assert.equal(result.status, status, path + ' ' + JSON.stringify(json));
    return json;
  };
  const create = (path, body) => request('/v1/staff/' + path, 'POST', 201, body);
  const path = '/v1/staff/catalogue';
  const { id: parentCategory } = await create('categories', { name: 'Accesorii' });
  const { id: category } = await create('categories', { name: 'Căști', parentId: parentCategory });
  const { id: brandId } = await create('product-brands', { name: 'Marcă test' });
  const { id: product } = await create('products', { categoryId: category, name: 'Cască Test', storefront: { universeIds: ['moto'], productTypes: [], materials: [], ridingStyles: [], allowPreorder: false } });
  const { id: other } = await create('products', { categoryId: category, name: '=Raport' });
  const { id: first } = await create('products/' + product + '/variants', { sku: 'CODE-QA-S', label: 'S / Negru', attributes: { size: 'S', colour: 'Negru' } });
  const { id: second } = await create('products/' + product + '/variants', { sku: 'CODE-QA-M', label: 'M / Portocaliu', attributes: { size: 'M', colour: 'Portocaliu' } });
  const { id: depot } = await create('locations', { name: 'Depozit CA', capabilities: ['warehouse'] });
  await create('inventory/' + depot + '/movements', { variantId: first, delta: 4, reason: 'Date izolate pentru test' });
  await create('pricing/variants/' + first + '/history', { currency: 'RON', amountMinor: '139900' });
  await create('pricing/variants/' + second + '/history', { currency: 'RON', amountMinor: '140900' });

  await t.test('pagination, media fallback, rollups, scope and permissions', async () => {
    await request(path + '/products', 'GET', 403, undefined, viewer);
    const document = await request('/openapi.json');
    assert(document.paths[path + '/products'].get.parameters.find(item => item.name === 'descendants'));
    const listing = await request(path + '/products?categoryId=' + parentCategory + '&descendants=1&limit=1&sort=name-desc');
    assert.equal(listing.total, 2);
    assert.equal(listing.items.length, 1);
    assert(listing.hasMore);
    assert.equal((await request(path + '/products?categoryId=' + parentCategory)).total, 0);
    assert.equal((await request(path + '/products?universe=moto')).total, 1);
    const canonical = (await request(path + '/products?q=CODE-QA-S')).items[0];
    assert.equal(canonical.id, product);
    assert.equal(canonical.skuCount, 2);
    assert.deepEqual(canonical.prices, [{ currency: 'RON', min: '139900', max: '140900' }]);
    assert.equal(canonical.physical, '4');
    assert.equal(canonical.image, null);
    assert.equal((await request(path + '/variants?productId=' + product)).total, 2);
    assert.equal((await request(path + '/variants?q=CODE-QA')).total, 2);
    await pool.query(`UPDATE ${schema}.product_variants SET is_demo=true WHERE id=$1`, [first]);
    const variants = path + '/variants?productId=' + product;
    assert.deepEqual((await request(variants + '&scope=demo')).items.map(item => item.id), [first]);
    assert.equal((await request(variants + '&scope=operational')).total, 1);
    assert.equal((await request(variants + '&scope=all')).total, 2);
    await pool.query(`UPDATE ${schema}.product_variants SET is_demo=false WHERE id=$1`, [first]);
    const summary = await request(path + '/summary');
    assert.equal(summary.products, 2);
    assert.equal(summary.variants, 2);
    assert.equal(summary.withoutGtin, 2);
  });

  await t.test('GTIN is string-safe, unique and versioned across representations', async () => {
    const changed = await request(path + '/variants/' + first + '/identity', 'PATCH', 200, {
      gtin: '012345678905', mpn: 'MPN-S-24', expectedVersion: 1,
    });
    assert.equal(changed.version, 2);
    for (const q of ['012345678905', '00012345678905', 'MPN-S-24']) {
      assert.deepEqual((await request(path + '/products?q=' + q)).items.map(item => item.id), [product]);
      assert.deepEqual((await request(path + '/variants?q=' + q)).items.map(item => item.id), [first]);
    }
    assert.equal((await request(path + '/variants?q=012345678905')).items[0].gtin, '012345678905');
    assert.equal((await request(path + '/variants?gtin=missing')).total, 1);
    await request(path + '/variants/' + second + '/identity', 'PATCH', 409, { gtin: '00012345678905', mpn: null, expectedVersion: 2 });
    await request(path + '/variants/' + second + '/identity', 'PATCH', 400, { gtin: '012345678906', mpn: null, expectedVersion: 2 });
    await request(path + '/variants/' + second + '/identity', 'PATCH', 409, { gtin: null, mpn: null, expectedVersion: 1 });
  });

  await t.test('preview, atomic execution, retry, publication blocker and operator history', async () => {
    const change = { type: 'brand', brandId };
    const targets = [{ id: product, version: 2 }, { id: other, version: 1 }];
    const preview = await request(path + '/bulk-preview', 'POST', 201, { targets, change });
    assert(preview.eligible);
    await request(path + '/bulk', 'POST', 409, { targets, change, requestId: randomUUID() });
    const execution = { targets, change, requestId: preview.previewId };
    const confirmed = await request(path + '/bulk', 'POST', 201, execution);
    assert.deepEqual(await request(path + '/bulk', 'POST', 201, execution), confirmed);
    assert.equal((await request(path + '/products?brandId=' + brandId)).total, 2);
    assert.equal((await request(path + '/bulk')).items.length, 1);
    const invalid = { targets: [{ id: product, version: 3 }, { id: other, version: 2 }], change: { type: 'publish' } };
    const blocked = await request(path + '/bulk-preview', 'POST', 201, invalid);
    assert(!blocked.eligible);
    await request(path + '/bulk', 'POST', 409, { ...invalid, requestId: randomUUID() });
    assert.equal((await request(path + '/products?status=published')).total, 0);
    assert.equal((await request(path + '/bulk', 'GET', 200, undefined, peer)).items.length, 0);
  });

  await t.test('exports preserve identifiers and preference views stay private and versioned', async () => {
    const { csv, count } = await request(path + '/export', 'POST', 201, {
      view: 'variants', scope: 'selection', ids: [first], filters: { limit: 25, offset: 0 },
    });
    assert.equal(count, 1);
    assert.match(csv, /"012345678905"/);
    const exported = await request(path + '/export', 'POST', 201, { view: 'products', scope: 'page', filters: {} });
    assert(exported.csv.includes('"\'=Raport"'));
    const configuration = { columns: { produse: ['brand', 'status'] }, views: [
      { id: randomUUID(), name: 'Căști și GTIN', filters: { categoryId: category, limit: 50, gtin: 'present' } },
    ] };
    const saved = await request(path + '/views', 'POST', 201, { revision: 0, configuration });
    assert.equal(saved.revision, 1);
    assert.deepEqual(await request(path + '/views'), saved);
    assert.equal((await request(path + '/views', 'GET', 200, undefined, peer)).revision, 0);
    await request(path + '/views', 'POST', 409, { revision: 0, configuration });
    assert.equal((await request(path + '/smartbill')).status, 'unavailable');
  });

  await t.test('supplier identifiers remain separate and bulk lifecycle shares publication rules', async () => {
    const { id: supplierId } = await create('suppliers', { code: 'catalogue-fixture', name: 'Furnizor test' });
    const association = { supplierId, supplierSku: null, supplierReference: 'FURN-01234', expectedVersion: 3 };
    const mapping = await request(path + '/variants/' + first + '/suppliers', 'POST', 201, association);
    assert.equal(mapping.version, 4);
    await request(path + '/variants/' + second + '/suppliers', 'POST', 409, { ...association, expectedVersion: 4 });
    assert.deepEqual((await request(path + '/products?q=FURN-01234&supplierId=' + supplierId)).items.map(x => x.id), [product]);
    assert.deepEqual((await request(path + '/variants?q=FURN-01234')).items.map(x => [x.id, x.sku, x.gtin]),
      [[first, 'CODE-QA-S', '012345678905']]);
    const { id: collidingSku } = await create('products/' + other + '/variants', {
      sku: '012345678905', label: 'Collision fixture', attributes: {},
    });
    assert.notEqual(first, collidingSku);
    assert.deepEqual((await request(path + '/variants?q=012345678905')).items.map(x => x.id), [first]);

    const execute = async (version, change) => {
      const targets = [{ id: product, version }];
      const preview = await request(path + '/bulk-preview', 'POST', 201, { targets, change });
      assert(preview.eligible);
      await request(path + '/bulk', 'POST', 201, { targets, change, requestId: preview.previewId });
    };
    await execute(4, { type: 'category', categoryId: parentCategory });
    assert.deepEqual((await request(path + '/products?categoryId=' + parentCategory)).items.map(x => x.id), [product]);
    await execute(5, { type: 'publish' });
    assert.deepEqual((await request(path + '/products?status=published')).items.map(x => x.id), [product]);
    await execute(6, { type: 'unpublish' });
    assert.deepEqual((await request(path + '/products?status=unpublished')).items.map(x => x.id), [product]);
  });

  await t.test('visible catalogue totals match the lists and keep legacy publication scope', async () => {
    await pool.query(`UPDATE ${schema}.products SET is_demo=true, published_at=now(), first_published_at=now() WHERE id=$1`, [other]);
    const summary = await request(path + '/summary');
    assert.equal(summary.products, 1);
    assert.equal(summary.published, 0);
    assert.equal(summary.demoProducts, 1);
    assert.deepEqual(summary.visible, { products: 2, published: 1, drafts: 0, variants: 3, withoutGtin: 2 });
    assert.equal((await request(path + '/products?limit=1')).total, summary.visible.products);
    assert.equal((await request(path + '/variants?gtin=missing&limit=1')).total, summary.visible.withoutGtin);
    assert.equal((await request(path + '/products?status=published')).total, 0);
    assert.deepEqual((await request(path + '/products?status=published&scope=all')).items.map(x => x.id), [other]);
  });
  await t.test('demo conversion requires real references, permission and a current preview', async () => {
    const { id: demoBrand } = await create('product-brands', { name: 'Demo Brand' });
    const { id: demoCategory } = await create('categories', { name: 'Demo Category' });
    await pool.query(`UPDATE ${schema}.product_brands SET is_demo=true WHERE id=$1`, [demoBrand]);
    await pool.query(`UPDATE ${schema}.product_categories SET is_demo=true WHERE id=$1`, [demoCategory]);
    await pool.query(`UPDATE ${schema}.products SET category_id=$2,brand_id=$3,demo_currency='RON',
      demo_price_minor=9900,demo_stock_quantity=3 WHERE id=$1`, [other, demoCategory, demoBrand]);
    await pool.query(`UPDATE ${schema}.product_variants SET is_demo=true,demo_price_minor=9900,demo_stock_quantity=3 WHERE product_id=$1`, [other]);
    const { items: [demo], total } = await request(path + '/products?scope=demo&status=published');
    assert.equal(total, 1);
    assert.ok(demo.demoCategory && demo.demoBrand);
    const targets = [{ id: other, version: demo.version }];
    const change = { type: 'convertDemo', categoryId: category, brandId };
    const preview = body => request(path + '/bulk-preview', 'POST', 201, body);
    await request(path + '/bulk-preview', 'POST', 403, { targets, change }, viewer);
    assert.equal((await preview({ targets, change: { ...change, brandId: demoBrand } })).eligible, false);
    assert.equal((await preview({ targets, change: { type: 'convertDemo' } })).eligible, false);
    const { previewId } = await preview({ targets, change });
    assert.ok(previewId);
    const body = { targets, change, requestId: previewId };
    await request(path + '/bulk', 'POST', 409, body, peer);
    await request(path + '/bulk', 'POST', 403, body, viewer);
    const execute = () => request(path + '/bulk', 'POST', 201, body);
    const results = await Promise.all([execute(), execute()]);
    assert.deepEqual(results[0], results[1]);
    assert.equal((await request(path + '/products?scope=demo')).total, 0);
    const real = (await request(path + '/products?scope=operational')).items.find(item => item.id === other);
    assert.equal(real.version, demo.version + 1);
    assert.equal(real.status, 'unpublished');
    assert.equal(real.brand, 'Marcă test');
    assert.equal(real.category, 'Căști');
    assert.equal((await preview({ targets: [{ id: other, version: real.version }], change })).eligible, false);
    const cleared = await pool.query(`SELECT 1 FROM ${schema}.products p JOIN ${schema}.product_variants v ON v.product_id=p.id
      WHERE p.id=$1 AND NOT v.is_demo AND p.demo_price_minor IS NULL AND p.demo_currency IS NULL AND p.demo_stock_quantity IS NULL
        AND v.demo_price_minor IS NULL AND v.demo_stock_quantity IS NULL`, [other]);
    assert.equal(cleared.rowCount, 1);
    assert.equal((await pool.query(`SELECT 1 FROM ${schema}.audit_events WHERE action='catalogue.bulk.convertDemo' AND resource_id=$1`, [other])).rowCount, 1);
    await pool.query(`UPDATE ${schema}.products SET is_demo=true WHERE id=$1`, [product]);
    const row = (await request(path + '/products?scope=demo')).items[0];
    assert.match((await preview({ targets: [{ id: product, version: row.version }], change })).items[0].issue, /stocul/);
  });
  await t.test('brand and category conversions preserve linked demo records and require one current confirmation', async () => {
    const { id: brand } = await create('product-brands', { name: 'Marcă demo izolată', description: 'Profil' });
    const { id: root } = await create('categories', { name: 'Ramură demo' });
    const { id: child } = await create('categories', { name: 'Categorie demo izolată', parentId: root });
    await pool.query(`UPDATE ${schema}.product_brands SET is_demo=true WHERE id=$1`, [brand]);
    await pool.query(`UPDATE ${schema}.product_categories SET is_demo=true WHERE id IN ($1,$2)`, [root, child]);
    await pool.query(`UPDATE ${schema}.products SET brand_id=$2,category_id=$3 WHERE id=$1`, [product, brand, child]);
    const brandPath = '/v1/staff/product-brands/' + brand + '/convert-demo';
    const categoryPath = id => '/v1/staff/categories/' + id + '/convert-demo';
    const convertBrand = { expectedVersion: 1, confirm: true };
    const convertRoot = { expectedName: 'Ramură demo', expectedParentId: null, confirm: true };
    const convertChild = { expectedName: 'Categorie demo izolată', expectedParentId: root, confirm: true };
    await request(brandPath, 'PATCH', 403, convertBrand, viewer);
    await request(categoryPath(root), 'PATCH', 403, convertRoot, viewer);
    await request(brandPath, 'PATCH', 400, { expectedVersion: 1 });
    await request(brandPath, 'PATCH', 409, { ...convertBrand, expectedVersion: 2 });
    await request(categoryPath(root), 'PATCH', 409, { ...convertRoot, expectedName: 'Alt nume' });
    await request(categoryPath(child), 'PATCH', 409, convertChild);
    await request(categoryPath(root), 'PATCH', 200, convertRoot);
    await request(categoryPath(root), 'PATCH', 409, convertRoot);
    await request(categoryPath(child), 'PATCH', 409, { ...convertChild, expectedParentId: null });
    const compete = token => fetch(base + brandPath, { method: 'PATCH',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(convertBrand) });
    assert.deepEqual((await Promise.all([compete(admin), compete(peer)])).map(r => r.status).sort(), [200, 409]);
    const current = (await request('/v1/staff/product-brands')).items.find(item => item.id === brand);
    assert.ok(!current.isDemo && current.version === 2 && current.description === 'Profil');
    const linked = async () => (await request(path + '/products?scope=demo&brandId=' + brand + '&categoryId=' + child)).items[0];
    assert.equal((await linked()).demoCategory, true);
    await request(categoryPath(child), 'PATCH', 200, convertChild);
    const item = await linked();
    assert.ok(item.id === product && !item.demoBrand && !item.demoCategory && item.isDemo);
    const audit = await pool.query(`SELECT action FROM ${schema}.audit_events WHERE resource_id IN ($1,$2,$3)
      AND action IN ('catalogue.brand.convertDemo','catalogue.category.convertDemo')`, [brand, root, child]);
    assert.equal(audit.rowCount, 3);
  });
});

test('SmartBill adapter uses the documented exact product code and preserves unknown results', async () => {
  const { smartBillConfig, verifySmartBillGtin } = require('../dist/modules/catalogue/smartbill-catalogue');
  assert.equal(smartBillConfig({ SMARTBILL_CATALOGUE_COMPANY: 'RO123', SMARTBILL_CATALOGUE_TOKEN: 'fixture' }), undefined);
  const config = smartBillConfig({ SMARTBILL_CATALOGUE_CODE_IS_GTIN: 'true', SMARTBILL_CATALOGUE_COMPANY: 'RO123',
    SMARTBILL_CATALOGUE_TOKEN: 'fixture' });
  const match = { id: 'prod_fixture', code: '012345678905', isService: false };
  const mock = (items, next = null) => async (url, options) => {
    assert.equal(url.href, 'https://ws.smartbill.ro/SBORO/api/v3/companies/RO123/products?code=012345678905&limit=2');
    assert.equal(options.headers.authorization, 'Bearer fixture');
    assert.equal(options.redirect, 'error');
    return Response.json({ items, pagination: { next, previous: null } });
  };
  assert.deepEqual(await verifySmartBillGtin(config, match.code, mock([match])), { status: 'matched', externalReference: match.id });
  assert.deepEqual(await verifySmartBillGtin(config, match.code, mock([{ ...match, isService: true }])), { status: 'not_found', externalReference: null });
  assert.deepEqual(await verifySmartBillGtin(config, match.code, mock([match], 'opaque')), { status: 'conflict', externalReference: null });
  await assert.rejects(verifySmartBillGtin(config, match.code, async () => Response.json({}, { status: 429 })), { status: 502 });
});
