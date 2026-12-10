const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { randomBytes, randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { test } = require('node:test');
const { promisify } = require('node:util');
const { Pool } = require('pg');
const { createApp } = require('../dist/app.module');

const run = promisify(execFile);
const apiPath = '/v1/requests';
const origin = 'https://www.estbike.ro';
const quote = {
  kind: 'vehicle-enquiry',
  enquiryType: 'quote',
  contact: { name: 'Ana Pop', phone: '', email: 'ana@example.test' },
  context: { model: '450MT', price: 20000 },
};

test('request workflow over HTTP and PostgreSQL', async t => {
  assert.ok(process.env.TEST_DATABASE_URL, 'Set TEST_DATABASE_URL to a dedicated local PostgreSQL test instance.');
  const root = join(__dirname, '..');
  const url = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'Use a local PostgreSQL test instance.');
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const schema = 'test_' + randomUUID().replaceAll('-', '');
  const token = randomBytes(32).toString('hex');
  url.searchParams.set('options', '-c search_path=' + schema);
  process.env.DATABASE_URL = url.toString();
  process.env.STAFF_TOKENS = JSON.stringify({ 'operator-test': token });
  process.env.PUBLIC_ORIGINS = origin;
  process.env.LOG_LEVEL = 'silent';
  process.env.API_DOCS_ENABLED = 'true';
  process.env.DEV_STAFF_SESSIONS_ENABLED = 'true';
  process.env.NODE_ENV = 'test';
  process.env.ENVIRONMENT = 'development';

  let app;
  let base;
  t.after(async () => {
    try {
      await app?.close();
      await pool.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
    } finally {
      await pool.end();
    }
  });
  await pool.query(`CREATE SCHEMA ${schema}`);

  async function start() {
    app = await createApp();
    app.useLogger(false);
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  }

  async function call(path, method, expected, options = {}) {
    const headers = new Headers(options.headers);
    if (options.staff) headers.set('authorization', 'Bearer ' + token);
    if (options.body) headers.set('content-type', 'application/json');
    if (options.key) headers.set('idempotency-key', options.key);
    const response = await fetch(base + path, {
      method,
      headers,
      body: options.body && JSON.stringify(options.body),
    });
    const body = response.status === 204 ? undefined : await response.json();
    if (expected !== undefined) {
      assert.equal(response.status, expected, JSON.stringify(body));
    }
    return { response, body };
  }

  let quoteReceipt;
  let appointmentId;
  const appointmentPath = () => apiPath + '/' + appointmentId;
  const futureDate = `${new Date().getUTCFullYear() + 1}-06-15`;
  const appointment = {
    kind: 'appointment',
    vehicle: { type: 'motocicletă', manufacturer: 'CFMOTO', model: '450MT' },
    categoryId: 'alta',
    description: 'Revizie periodică',
    preferredDate: futureDate,
    contact: { name: 'Ana Pop', phone: '+40 700 111 222' },
  };

  await start();
  await t.test('health reflects schema readiness and migrations can be rerun', async () => {
    await call('/health', 'GET', 503);
    await call('/health/ready', 'GET', 503);
    await call('/health/live', 'GET', 200);
    const spec = await call('/openapi.json', 'GET', 200);
    assert.equal(spec.body.openapi, '3.1.0');
    assert.deepEqual(spec.body.paths[apiPath].get.security, [{ staffBearer: [] }]);
    assert.ok(spec.body.components.schemas.Request.allOf[0].anyOf.length);
    const docs = await fetch(base + '/docs');
    assert.equal(docs.status, 200);
    assert.match(await docs.text(), /swagger-ui-bundle/);
    const correlated = await call('/health/live', 'GET', 200, { headers: { 'x-request-id': 'integration-check' } });
    assert.equal(correlated.response.headers.get('x-request-id'), 'integration-check');
    // Begin with the original migration and persist an existing request before upgrading.
    const baseline = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      const sql = await readFile(join(root, 'db/001_requests.sql'), 'utf8');
      await baseline.query(sql);
      await baseline.query('CREATE TABLE schema_migrations (name text PRIMARY KEY)');
      await baseline.query('INSERT INTO schema_migrations (name) VALUES ($1)', ['001_requests.sql']);
      await call('/health', 'GET', 200);
      await call('/health/ready', 'GET', 503);
      const { body: saved } = await call(apiPath, 'POST', 201, { body: quote, key: 'baseline-record' });
      const before = await call(apiPath + '/' + saved.id, 'GET', 200, { staff: true });
      await run(process.execPath, ['dist/migrate.js'], { cwd: root });
      await run(process.execPath, ['dist/migrate.js'], { cwd: root });
      await call('/health/ready', 'GET', 200);
      const after = await call(apiPath + '/' + saved.id, 'GET', 200, { staff: true });
      assert.deepEqual(after.body, before.body);
      const replayed = await call(apiPath, 'POST', 201, { body: quote, key: 'baseline-record' });
      assert.deepEqual(replayed.body, saved);
      // Keep later fixture assertions independent of the migration check.
      for (const table of ['request_status_history', 'quote_requests', 'requests']) {
        const column = table === 'requests' ? 'id' : 'request_id';
        await baseline.query(`DELETE FROM ${table} WHERE ${column} = $1`, [saved.id]);
      }
    } finally {
      await baseline.end();
    }
    const { body } = await call('/health', 'GET', 200);
    assert.deepEqual(body, { status: 'ok' });
  });

  await t.test('public intake validates data and safely handles parallel retries', async () => {
    const key = randomUUID();
    const [first, replay, secondReplay] = await Promise.all([
      call(apiPath, 'POST', 201, { body: quote, key }),
      call(apiPath, 'POST', 201, { body: { ...quote, context: { price: 20000, model: '450MT' } }, key }),
      call(apiPath, 'POST', 201, { body: quote, key }),
    ]);
    assert.deepEqual(first.body, replay.body);
    assert.deepEqual(first.body, secondReplay.body);
    assert.deepEqual(Object.keys(first.body).sort(), ['createdAt', 'id', 'kind', 'status']);
    assert.equal(first.body.status, 'requested');
    quoteReceipt = first.body;

    await call(apiPath, 'POST', 409, { body: { ...quote, message: 'Alt mesaj' }, key });
    await call(apiPath, 'POST', 400, { body: { ...quote, status: 'completed' } });
    await call(apiPath, 'POST', 400, { body: { ...quote, contact: { name: 'Ana' } } });
    await call(apiPath, 'POST', 400, { body: { ...appointment, preferredDate: '2020-01-01' } });
    await call(apiPath, 'POST', 400, { body: { ...appointment, preferredDate: '2030-02-30' } });
    const { body } = await call(apiPath, 'POST', 201, { body: appointment });
    assert.equal(body.status, 'awaiting_confirmation');
    appointmentId = body.id;
  });

  await t.test('staff guards protect records, with browser CORS scoped to public intake', async () => {
    const denied = await call(apiPath, 'GET', 401);
    assert.equal(denied.response.headers.get('cache-control'), 'no-store');
    await call(appointmentPath(), 'GET', 401, { headers: { authorization: 'Bearer ' + 'f'.repeat(64) } });
    await call(appointmentPath() + '/status', 'PATCH', 401, { body: { status: 'completed', expectedVersion: 1 } });
    const allowed = await call(apiPath, 'OPTIONS', 204, {
      headers: { origin, 'access-control-request-method': 'POST' },
    });
    assert.equal(allowed.response.headers.get('access-control-allow-origin'), origin);
    const restricted = await call(apiPath, 'GET', 200, { staff: true, headers: { origin } });
    assert.equal(restricted.response.headers.get('access-control-allow-origin'), null);
  });

  await t.test('staff listing filters by type and status and paginates', async () => {
    const page = await call(apiPath + '?limit=1', 'GET', 200, { staff: true });
    assert.equal(page.body.hasMore, true);
    assert.equal(page.body.items[0].id, appointmentId);
    const next = await call(apiPath + '?limit=1&offset=1', 'GET', 200, { staff: true });
    assert.equal(next.body.hasMore, false);
    const { id, createdAt, updatedAt, status, version, ...listedQuote } = next.body.items[0];
    assert.deepEqual({ id, createdAt, status }, { id: quoteReceipt.id, createdAt: quoteReceipt.createdAt, status: quoteReceipt.status });
    assert.equal(updatedAt, createdAt);
    assert.equal(version, 1);
    assert.deepEqual(listedQuote, quote);
    const filtered = await call(apiPath + '?kind=appointment&status=awaiting_confirmation', 'GET', 200, { staff: true });
    assert.deepEqual(filtered.body.items.map(item => item.id), [appointmentId]);
    const empty = await call(apiPath + '?kind=appointment&status=requested', 'GET', 200, { staff: true });
    assert.deepEqual(empty.body.items, []);
    await call(apiPath + '?limit=101', 'GET', 400, { staff: true });
    await call(apiPath + '/' + randomUUID(), 'GET', 404, { staff: true });
  });

  await t.test('concurrent staff edits leave one consistent version and durable history', async () => {
    const initial = await call(appointmentPath(), 'GET', 200, { staff: true });
    assert.deepEqual(initial.body.history, [{
      fromStatus: null, toStatus: 'awaiting_confirmation', changedAt: initial.body.createdAt, changedBy: null,
    }]);
    const update = { status: 'confirmed', expectedVersion: 1, confirmedDate: futureDate, note: 'Confirmat telefonic' };
    const attempts = await Promise.all([
      call(appointmentPath() + '/status', 'PATCH', undefined, { body: update, staff: true }),
      call(appointmentPath() + '/status', 'PATCH', undefined, { body: update, staff: true }),
    ]);
    assert.deepEqual(attempts.map(result => result.response.status).sort(), [200, 409]);
    const saved = attempts.find(result => result.response.status === 200).body;
    assert.equal(saved.version, 2);
    assert.equal(saved.preferredDate, futureDate);
    assert.deepEqual(saved.vehicle, appointment.vehicle);
    assert.deepEqual(saved.contact, appointment.contact);
    assert.equal(saved.confirmedDate, futureDate);
    assert.deepEqual(saved.history.at(-1), {
      fromStatus: 'awaiting_confirmation', toStatus: 'confirmed',
      changedBy: 'operator-test', note: 'Confirmat telefonic', changedAt: saved.updatedAt,
    });
    const noop = await call(appointmentPath() + '/status', 'PATCH', 200, {
      body: { status: 'confirmed', expectedVersion: 2 }, staff: true,
    });
    assert.deepEqual(noop.body, saved);
    await app.close();
    await start();
    const afterRestart = await call(appointmentPath(), 'GET', 200, { staff: true });
    assert.deepEqual(afterRestart.body, saved);
  });

  await t.test('staff sessions enforce permissions, locations, revocation and production isolation', async () => {
    const locations = '/v1/staff/locations';
    const issue = async (email, role, locationId) => {
      const args = ['dist/dev-session.js', email, role];
      if (locationId) args.push(locationId);
      const { stdout } = await run(process.execPath, args, { cwd: root });
      return { headers: { authorization: 'Bearer ' + stdout.trim(), 'x-request-id': 'staff-test' } };
    };
    const op = await issue('operator@example.test', 'operator');
    const { body: profile } = await call('/v1/staff/me', 'GET', 200, op);
    assert.ok(profile.permissions.includes('locations.manage'));
    const beforeLogin = Date.now();
    const { body: localSession } = await call('/v1/staff/session/local-login', 'POST', 200, op);
    const expiry = Date.parse(localSession.expiresAt);
    assert.ok(expiry >= beforeLogin + 86400000 - 1000 && expiry <= Date.now() + 86400000 + 1000);
    await call(locations, 'GET', 401, { staff: true });
    const locationBody = { slug: 'demo-workshop', name: 'Demo Workshop', capabilities: ['workshop'] };
    const { body: location } = await call(locations, 'POST', 201, { ...op, body: locationBody });
    await call(locations, 'POST', 409, { ...op, body: locationBody });
    await call(locations, 'POST', 201, { ...op, body: { ...locationBody, slug: 'second-workshop' } });
    assert.equal((await call(locations, 'GET', 200, op)).body.items.length, 2);
    const viewer = await issue('viewer@example.test', 'viewer', location.id);
    assert.deepEqual((await call(locations, 'GET', 200, viewer)).body.items, [location]);
    await call(locations, 'POST', 403, { ...viewer, body: locationBody });
    await call('/v1/staff/session/logout', 'POST', 204, viewer);
    await call('/v1/staff/me', 'GET', 401, viewer);
    const { rows: events } = await pool.query(
      `SELECT action FROM ${schema}.audit_events WHERE request_id = $1 ORDER BY action`, ['staff-test'],
    );
    await call('/v1/staff/session/local-login', 'POST', 401, viewer);
    assert.deepEqual(events.map(event => event.action), ['identity.local_login', 'identity.logout', 'locations.create', 'locations.create']);

    await app.close();
    process.env.NODE_ENV = 'production';
    await start();
    await call('/v1/staff/me', 'GET', 401, op);
    await call('/openapi.json', 'GET', 404);
    await assert.rejects(run(process.execPath, ['dist/dev-session.js', 'operator@example.test', 'operator'], { cwd: root }));
    await app.close();
    process.env.NODE_ENV = 'test';
    process.env.ENVIRONMENT = 'test';
    await start();
    await call('/openapi.json', 'GET', 404);
    assert.equal((await fetch(base + '/docs')).status, 404);
  });

  await t.test('canonical commercial entities support private drafts, published reads and unique SKUs', async () => {
    const { stdout } = await run(process.execPath,
      ['dist/dev-session.js', 'catalogue@example.test', 'operator'], { cwd: root });
    const options = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const post = async (path, body, expected = 201) => (await call('/v1/staff/' + path, 'POST', expected, { ...options, body })).body;
    const publicGet = (path, expected = 200) => call('/v1/public/' + path, 'GET', expected);
    const customer = await post('customers', { name: 'Demo customer', email: 'customer@example.test' });
    assert.ok(customer.id);
    await call('/v1/staff/customers/' + customer.id, 'GET', 401);
    assert.equal((await call('/v1/staff/customers/' + customer.id, 'GET', 200, options)).body.email, 'customer@example.test');

    const mfr = await post('manufacturers', { slug: 'demo-brand', name: 'Demo Brand' });
    const vehicle = await post('vehicles', { manufacturerId: mfr.id, slug: 'demo-vehicle', model: 'Demo Vehicle', universe: 'velo' });
    await publicGet('vehicles/' + vehicle.id, 404);
    await publicGet('manufacturers/demo-brand', 404);
    await post('vehicles/' + vehicle.id + '/publish', undefined, 409);
    await post('manufacturers/' + mfr.id + '/publish');
    const variant = await post('vehicles/' + vehicle.id + '/variants',
      { code: 'demo-spec', label: 'Demo variant', modelYear: 2026, specifications: { material: 'aluminium' }, saleMode: 'quote_required' });
    await post('vehicles/' + vehicle.id + '/publish');
    assert.equal((await publicGet('vehicles/' + vehicle.id)).body.variants[0].listing.id, variant.listingId);
    assert.equal((await publicGet('manufacturers/demo-brand')).body.id, mfr.id);
    assert.equal((await publicGet('manufacturers/demo-brand/vehicles')).body.items[0].id, vehicle.id);

    const category = await post('categories', { slug: 'demo-category', name: 'Demo category' });
    const subcategory = await post('categories', { slug: 'demo-subcategory', name: 'Demo subcategory', parentId: category.id });
    assert.deepEqual((await publicGet('categories')).body.items, []);
    const product = await post('products', { slug: 'demo-product', name: 'Demo product', categoryId: subcategory.id });
    await post('products/' + product.id + '/publish', undefined, 409);
    await post('products/' + product.id + '/variants', { sku: 'demo-001', label: 'Default', attributes: { weight: 2 } });
    await post('products/' + product.id + '/variants', { sku: 'DEMO-001', label: 'Duplicate', attributes: {} }, 409);
    await post('products/' + product.id + '/publish');
    assert.equal((await publicGet('products/' + product.id)).body.variants[0].sku, 'DEMO-001');
    assert.deepEqual((await publicGet('categories')).body.items.map(item => item.id), [category.id, subcategory.id]);
  });

  await t.test('domain workflows share legacy IDs, idempotency, versions and real dashboard totals', async () => {
    const { stdout } = await run(process.execPath,
      ['dist/dev-session.js', 'operations@example.test', 'operator'], { cwd: root });
    const opts = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const { body: staff } = await call('/v1/staff/me', 'GET', 200, opts);
    const sales = '/v1/staff/sales/enquiries';
    const workshop = '/v1/staff/workshop/appointments';
    const key = randomUUID();
    const receipt = await call(apiPath, 'POST', 201, { body: quote, key });
    const quoteBody = { ...quote };
    delete quoteBody.kind;
    const replay = await call('/v1/public/sales/enquiries', 'POST', 201, { body: quoteBody, key });
    assert.deepEqual(replay.body, receipt.body);
    const quotePath = sales + '/' + receipt.body.id;
    await call(quotePath + '/assignment', 'POST', 201, { ...opts, body: { staffId: staff.id, expectedVersion: 1 } });
    const legacy = await call(apiPath + '/' + receipt.body.id, 'GET', 200, { staff: true });
    const assigned = await call(quotePath, 'GET', 200, opts);
    assert.equal(legacy.body.version, 2);
    assert.equal(assigned.body.assignedTo, staff.id);
    assert.equal(assigned.body.assignments[0].version, legacy.body.version);
    await call(quotePath + '/assignment', 'POST', 409, { ...opts, body: { staffId: staff.id, expectedVersion: 1 } });
    const serviceBody = { ...appointment };
    delete serviceBody.kind;
    const { body: locations } = await call('/v1/staff/locations', 'GET', 200, opts);
    const workshopLocation = locations.items[0];
    const locationQuote = await call('/v1/public/sales/enquiries','POST',201,{body:{...quoteBody,
      context:{...quoteBody.context,preferredLocation:workshopLocation.slug}}});
    const restrictedEmail='scoped-sales@example.test';
    await run(process.execPath,['dist/dev-session.js',restrictedEmail,'viewer'],{cwd:root});
    await pool.query(`INSERT INTO ${schema}.staff_roles(code) VALUES('fixture-sales')`);
    await pool.query(`INSERT INTO ${schema}.staff_role_permissions(role_code,permission) VALUES('fixture-sales','sales.enquiries.read')`);
    const {rows:[restricted]}=await pool.query(`SELECT id FROM ${schema}.staff_accounts WHERE email=$1`,[restrictedEmail]);
    await pool.query(`INSERT INTO ${schema}.staff_account_roles(staff_id,role_code) VALUES($1,'fixture-sales')`,[restricted.id]);
    const options=sales+'/assignees?requestId='+locationQuote.body.id;
    assert.ok(!(await call(options,'GET',200,opts)).body.items.some(item=>item.id===restricted.id));
    const assign=body=>call(sales+'/'+locationQuote.body.id+'/assignment','POST',body.status,
      {...opts,body:{staffId:restricted.id,expectedVersion:1}});
    await assign({status:404});
    await pool.query(`INSERT INTO ${schema}.staff_location_assignments(staff_id,location_id) VALUES($1,$2)`,[restricted.id,workshopLocation.id]);
    assert.ok((await call(options,'GET',200,opts)).body.items.some(item=>item.id===restricted.id));
    await assign({status:201});
    assert.deepEqual((await call(sales+'?assignedTo='+restricted.id,'GET',200,opts)).body.items.map(item=>item.id),[locationQuote.body.id]);

    const intake = await call('/v1/public/workshop/appointment-requests', 'POST', 201,
      { body: { ...serviceBody, workshopLocationId: workshopLocation.slug } });
    const byLocation = await call('/v1/staff/dashboard?locationId=' + workshopLocation.id, 'GET', 200, opts);
    assert.deepEqual(byLocation.body, { pendingAppointments: 1 });
    const byDate = await call('/v1/staff/dashboard?until=2000-01-01', 'GET', 200, opts);
    assert.deepEqual(byDate.body, { newEnquiries: 0, pendingAppointments: 0 });
    await call(sales + '/' + intake.body.id, 'GET', 404, opts);
    const prior = await call('/v1/staff/dashboard', 'GET', 200, opts);
    await call(workshop + '/' + intake.body.id + '/confirm', 'POST', 201,
      { ...opts, body: { expectedVersion: 1, confirmedDate: futureDate } });
    const after = await call('/v1/staff/dashboard', 'GET', 200, opts);
    assert.equal(after.body.pendingAppointments, prior.body.pendingAppointments - 1);
    const service = await call(apiPath + '/' + intake.body.id, 'GET', 200, { staff: true });
    assert.equal(service.body.confirmedDate, futureDate);
    assert.equal(service.body.history[1].changedBy, staff.id);
  });

  await t.test('CSV staging, currency records and concurrent physical stock movements remain distinct', async () => {
    const { stdout } = await run(process.execPath,
      ['dist/dev-session.js', 'supply@example.test', 'operator'], { cwd: root });
    const options = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const post = (path, body, expected = 201) => call('/v1/staff/' + path, 'POST', expected, { ...options, body });
    const { body: supplier } = await post('suppliers', { code: 'supplier-demo', name: 'Fixture supplier' });
    const source = 'supplier-sources/' + supplier.sourceId + '/imports';
    const first = await readFile(join(__dirname, 'fixtures/supplier-first.csv'), 'utf8');
    const second = await readFile(join(__dirname, 'fixtures/supplier-second.csv'), 'utf8');
    assert.equal((await post(source, { csv: first })).body.counts.new, 2);
    const { body: batch } = await post(source, { csv: second });
    assert.deepEqual(batch.counts, { new: 1, changed: 1, unchanged: 0, missing: 1, invalid: 1 });
    const importPath = '/v1/staff/imports/' + batch.id;
    const { body: staged } = await call(importPath + '/rows', 'GET', 200, options);
    assert.equal(staged.items[0].normalized.amountMinor, '1299');
    assert.equal(staged.items[0].normalized.name, 'Demo, protective sleeve');
    await post('imports/' + batch.id + '/review');
    await post('imports/' + batch.id + '/review', undefined, 409);
    await post('pricing/exchange-rates', {
      baseCurrency: 'EUR', quoteCurrency: 'RON', rate: '4.12345678', effectiveDate: '2026-01-01', source: 'Fixture',
    });
    await post('pricing/rules', { code: 'fixture-markup', type: 'markup', basisPoints: 2500 });
    await post('pricing/rules', { code: 'bad-margin', type: 'gross_margin', basisPoints: 10000 }, 400);

    const { body: listing } = await call('/v1/public/products', 'GET', 200);
    assert.equal(listing.items.length, 1);
    const { body: product } = await call('/v1/public/products/' + listing.items[0].id, 'GET', 200);
    const variantId = product.variants[0].id;
    const pricePath = 'pricing/variants/' + variantId + '/history';
    await post(pricePath, { currency: 'RON', amountMinor: '123456789123456' });
    assert.equal((await call('/v1/staff/' + pricePath, 'GET', 200, options)).body.items[0].amountMinor, '123456789123456');

    const { body: warehouse } = await post('locations', { slug: 'demo-warehouse', name: 'Demo Warehouse', capabilities: ['warehouse'] });
    const inventory = 'inventory/' + warehouse.id;
    const move = { variantId, delta: 4, reason: 'Fixture stock' };
    await Promise.all([post(inventory + '/movements', move), post(inventory + '/movements', move)]);
    await post(inventory + '/movements', { ...move, delta: -9 }, 409);
    const { body: stock } = await call('/v1/staff/' + inventory + '/stock', 'GET', 200, options);
    assert.equal(stock.items[0].physicalQuantity, 8);
    const { rows: movements } = await pool.query(
      `SELECT COUNT(*) AS total FROM ${schema}.stock_movements WHERE location_id = $1`, [warehouse.id],
    );
    assert.equal(Number(movements[0].total), 2);
    const get = async path => (await call('/v1/staff/' + path, 'GET', 200, options)).body;
    assert.equal((await get('suppliers?q=Fixture')).items[0].sourceId, supplier.sourceId);
    assert.equal((await get('supplier-sources?q=' + supplier.sourceId)).items[0].id, supplier.sourceId);
    const rename = { ...options, body: { name: 'Updated supplier', expectedName: 'Fixture supplier' } };
    await call('/v1/staff/suppliers/' + supplier.id, 'PATCH', 200, rename);
    await call('/v1/staff/suppliers/' + supplier.id, 'PATCH', 409, rename);
    assert.equal((await get('suppliers?q=Updated')).items[0].sourceId, supplier.sourceId);
    assert.equal((await get('imports?q=' + batch.id + '&supplierId=' + supplier.id + '&sourceId=' + supplier.sourceId)).items[0].status, 'reviewed');
    assert.deepEqual((await get('imports?q=' + batch.id + '&supplierId=' + supplier.sourceId)).items, []);
    assert.equal((await get('pricing/exchange-rates?q=Fixture&source=Fixture')).items[0].rate, '4.12345678');
    assert.deepEqual((await get('pricing/exchange-rates?q=Fixture&source=Fict')).items, []);
    assert.equal((await get('pricing/rules?q=markup')).items[0].basisPoints, 2500);
    assert.equal((await get('pricing/variants?q=' + product.variants[0].sku)).items[0].id, variantId);
    assert.equal((await get('catalogue-options/skus?q=' + variantId)).items[0].id, variantId);
    const history = await get(inventory + '/movements?q=fixture&limit=1');
    assert.equal(history.hasMore, true);
    assert.equal(history.items[0].sku, stock.items[0].sku);
    const next = await get(inventory + '/movements?q=fixture&limit=1&offset=1');
    assert.notEqual(next.items[0].id, history.items[0].id);
    assert.deepEqual((await get(inventory + '/stock?q=no-match')).items, []);
    await call('/v1/staff/' + inventory + '/movements', 'GET', 401);
    const { stdout: viewer } = await run(process.execPath, ['dist/dev-session.js', 'register-viewer@example.test', 'viewer'], { cwd: root });
    for (const route of ['suppliers', 'imports', 'compatibility', 'pricing/exchange-rates', inventory + '/movements']) {
      await call('/v1/staff/' + route, 'GET', 403, { headers: { authorization: 'Bearer ' + viewer.trim() } });
    }
  });

  await t.test('public compatibility uses reviewed canonical variants and hides private evidence', async () => {
    const { stdout } = await run(process.execPath,
      ['dist/dev-session.js', 'fit@example.test', 'operator'], { cwd: root });
    const options = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const { body: vehicles } = await call('/v1/public/vehicles', 'GET', 200);
    const { body: vehicle } = await call('/v1/public/vehicles/' + vehicles.items[0].id, 'GET', 200);
    const { body: products } = await call('/v1/public/products', 'GET', 200);
    const { body: product } = await call('/v1/public/products/' + products.items[0].id, 'GET', 200);
    const pair = { vehicleVariantId: vehicle.variants[0].id, productVariantId: product.variants[0].id };
    const route = '/v1/public/compatibility?' + new URLSearchParams(pair);
    assert.deepEqual((await call(route, 'GET', 200)).body, { verdict: 'unknown' });
    const staffRoute = '/v1/staff/compatibility';
    const body = { ...pair, verdict: 'compatible', evidence: 'Integration test source' };
    await call(staffRoute, 'POST', 401, { body });
    await call(staffRoute, 'POST', 201, { ...options, body });
    assert.equal((await call(staffRoute, 'GET', 200, options)).body.items[0].evidence, body.evidence);
    const choices = await call('/v1/staff/catalogue-options/vehicle-variants?q=' + encodeURIComponent(vehicle.model), 'GET', 200, options);
    assert.ok(choices.body.items.some(item => item.id === pair.vehicleVariantId));
    assert.deepEqual((await call(route, 'GET', 200)).body, { verdict: 'compatible' });
    await call(staffRoute, 'POST', 201, { ...options, body: { ...body, verdict: 'unknown' } });
    assert.deepEqual((await call(route, 'GET', 200)).body, { verdict: 'unknown' });
  });

  await t.test('frontend bootstrap content is development-only and respects audience', async () => {
    const demoId = randomUUID();
    await pool.query(
      `INSERT INTO ${schema}.manufacturers (id, slug, name, is_demo) VALUES ($1, 'fixture-bootstrap', 'Fixture Bootstrap', TRUE)`, [demoId],
    );
    await pool.query(
      `INSERT INTO ${schema}.frontend_demo_collections (name, audience, sources)
       VALUES ('public-fixture', 'public', '[]'), ('staff-fixture', 'staff', '[]')`,
    );
    await pool.query(
      `INSERT INTO ${schema}.frontend_demo_records (collection, source_key, source_file, ordinal, payload)
       VALUES ('public-fixture', 'example', 'source.ts', 0, '{"name":"Demo"}'),
              ('staff-fixture', 'example', 'source.ts', 0, '{"name":"Staff fixture"}')`,
    );
    await call('/v1/public/demo-content', 'GET', 404);
    await call('/v1/public/manufacturers/fixture-bootstrap', 'GET', 404);

    await app.close();
    process.env.ENVIRONMENT = 'development';
    await start();
    const { body: manufacturer } = await call('/v1/public/manufacturers/fixture-bootstrap', 'GET', 200);
    assert.equal(manufacturer.isDemo, true);
    const { body } = await call('/v1/public/demo-content/public-fixture/example', 'GET', 200);
    assert.deepEqual(body.payload, { name: 'Demo' });
    await call('/v1/public/demo-content/staff-fixture', 'GET', 404);
    await call('/v1/staff/demo-content/staff-fixture', 'GET', 401);
    const { stdout } = await run(process.execPath,
      ['dist/dev-session.js', 'bootstrap-test@example.test', 'operator'], { cwd: root });
    const { body: staff } = await call('/v1/staff/demo-content/staff-fixture', 'GET', 200, {
      headers: { authorization: 'Bearer ' + stdout.trim() },
    });
    assert.deepEqual(staff.items[0].payload, { name: 'Staff fixture' });
  });

  await t.test('staff product filters and versioned edits use the full catalogue', async () => {
    const { stdout } = await run(process.execPath, ['dist/dev-session.js', 'product-editor@example.test', 'operator'], { cwd: root });
    const auth = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const products = '/v1/staff/products';
    const create = async (endpoint, body) => (await call('/v1/staff/' + endpoint, 'POST', 201, { ...auth, body })).body;
    const category = await create('categories', { name: 'Echipament test', slug: 'test-equipment-filter' });
    const otherCategory = await create('categories', { name: 'Accesorii test', slug: 'test-accessory-filter' });
    const first = await create('products', { name: 'A Casca', slug: 'filter-base', categoryId: category.id });
    const second = await create('products', { name: 'Z Cască de tură', slug: 'filter-tour', categoryId: category.id });
    const other = await create('products', { name: 'Cască secundară', slug: 'filter-other', categoryId: otherCategory.id });
    const before = await call(products + '?limit=1&status=draft&categoryId=' + category.id, 'GET', 200, auth);
    assert.equal(before.body.items[0].id, first.id);
    assert.equal(before.body.items[0].categoryName, 'Echipament test');
    assert.equal(before.body.hasMore, true);
    const scoped = await call(products + '?q=CASCA%20DE%20TURA&limit=1&status=draft&categoryId=' + category.id, 'GET', 200, auth);
    assert.deepEqual(scoped.body.items.map(item => item.id), [second.id]);
    assert.equal(scoped.body.hasMore, false);
    assert.ok(!(await call(products + '?q=casca&categoryId=' + category.id, 'GET', 200, auth)).body.items.some(item => item.id === other.id));
    assert.deepEqual((await call(products + '?q=%25', 'GET', 200, auth)).body.items, []);
    await call(products + '?status=unknown', 'GET', 400, auth);
    await call(products + '?q=casca', 'GET', 401);
    await create('products/' + second.id + '/variants', { sku: 'kilometru-qa-31', label: 'XL', attributes: {} });
    const bySku = await call(products + '?q=metru-qa', 'GET', 200, auth);
    assert.deepEqual(bySku.body.items.map(item => item.id), [second.id]);

    const itemPath = products + '/' + second.id;
    const updated = { name: 'Cască revizuită', slug: 'filter-tour', description: 'Text actualizat', categoryId: category.id, expectedVersion: 1 };
    await call(itemPath, 'PATCH', 401, { body: updated });
    const edits = await Promise.all([updated, { ...updated, name: 'Cască revizuită din altă filă' }].map(body =>
      call(itemPath, 'PATCH', undefined, { ...auth, body }),
    ));
    assert.deepEqual(edits.map(item => item.response.status).sort(), [200, 409]);
    const stored = await call(itemPath, 'GET', 200, auth);
    assert.equal(stored.body.version, 2);
    assert.equal(stored.body.description, 'Text actualizat');
    const publication = await create('products/' + second.id + '/publish');
    await call(itemPath, 'PATCH', 409, { ...auth, body: { ...updated, slug: 'new-public-url', expectedVersion: publication.version } });
    const published = await call(products + '?status=published&categoryId=' + category.id, 'GET', 200, auth);
    assert.deepEqual(published.body.items.map(item => item.id), [second.id]);
    await call('/v1/public/products?q=casca', 'GET', 400);
  });

  await t.test('directory profiles preserve slugs, media, import sources and optimistic edits', async () => {
    const { stdout } = await run(process.execPath, ['dist/dev-session.js', 'directory-editor@example.test', 'operator'], { cwd: root });
    const auth = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const create = async (path, body) => (await call('/v1/staff/' + path, 'POST', 201, { ...auth, body })).body;
    const brand = { name: 'Șosea', description: 'Echipamente', logo: 'https://example.test/sigla.png' };
    const created = await Promise.all([create('product-brands', brand), create('product-brands', brand)]);
    const brands = (await call('/v1/staff/product-brands', 'GET', 200, auth)).body.items.filter(item => created.some(c => c.id === item.id));
    assert.deepEqual(brands.map(b => b.slug).sort(), ['sosea', 'sosea-2']);
    assert.equal(brands[0].description, brand.description);
    const path = '/v1/staff/product-brands/' + brands[0].id;
    assert.equal((await call(path + '/logo', 'GET', 200, auth)).body.logo, brand.logo);
    const body = { name: 'Redenumită', expectedName: brand.name, expectedVersion: 1, logo: null };
    await call(path, 'PATCH', 200, { ...auth, body });
    await call(path, 'PATCH', 409, { ...auth, body });
    assert.equal((await call(path + '/logo', 'GET', 200, auth)).body.logo, null);
    await call('/v1/staff/product-brands', 'POST', 400, { ...auth, body: { name: 'Imagine invalidă', logo: 'abc' } });
    const profile = { email: 'contact@example.test', integration: 'api' };
    const supplier = await create('suppliers', { name: 'Piese', code: 'piese-test', profile });
    assert.deepEqual((await call('/v1/staff/suppliers?q=' + supplier.id, 'GET', 200, auth)).body.items[0].profile, profile);
    const batch = await create('supplier-sources/' + supplier.sourceId + '/imports', {
      rows: [{ sku: 'TEST-1', name: 'Vizieră, M', currency: 'RON', amountMinor: '9900', supplierQuantity: 2 }],
    });
    assert.equal(batch.counts.new, 1);
  });

  await t.test('catalogue editor persists storefront options and reads commercial filters from their source', async () => {
    const { stdout } = await run(process.execPath, ['dist/dev-session.js', 'storefront-editor@example.test', 'operator'], { cwd: root });
    const auth = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const create = async (endpoint, body, expected = 201) => (await call('/v1/staff/' + endpoint, 'POST', expected, { ...auth, body })).body;
    const category = await create('categories', { slug: 'storefront-facet-fixture', name: 'Echipamente tură' });
    const brand = await create('product-brands', { slug: 'storefront-brand-fixture', name: 'Marcă test filtre' });
    const storefront = { universeIds: ['moto', 'velo'], productTypes: ['Cască'], materials: ['Carbon'], ridingStyles: ['Touring'], allowPreorder: true };
    const entry = await create('products', { slug: 'storefront-facet-product', name: 'Cască tură', categoryId: category.id, brandId: brand.id, storefront });
    const path = '/v1/staff/products/' + entry.id;
    const variant = await create('products/' + entry.id + '/variants', { sku: 'STORE-FILTER-TEST', label: 'M roșu', attributes: { size: 'M', colour: 'Roșu', weight: 2 } });
    const initial = (await call(path, 'GET', 200, auth)).body;
    const attrs = (await call('/v1/staff/product-attributes?categoryId=' + category.id, 'GET', 200, auth)).body.items;
    assert.ok(attrs.some(item => item.key === 'materials' && item.value === 'Carbon' && item.productCount === 1));
    assert.ok(attrs.some(item => item.key === 'size' && item.value === 'M' && item.level === 'sku'));
    assert.deepEqual(initial.storefront, storefront);
    assert.equal(initial.brandName, 'Marcă test filtre');
    assert.deepEqual(initial.filterFacts, {
      sizes: ['M'], colours: ['Roșu'], colourComponents: { 'Roșu': ['Roșu'] },
      variantDimensions: [{ key: 'size', values: ['M'] }, { key: 'colour', values: ['Roșu'] }], priceMinor: null, compareAtMinor: null,
      availability: 'preorder', discounted: null, averageRating: null, compatibleVehicles: [],
    });

    await call(path + '/variants/' + variant.id, 'PATCH', 200, { ...auth, body: { size: 'L', colour: null, expectedVersion: 1 } });
    await call(path + '/variants/' + variant.id, 'PATCH', 409, { ...auth, body: { size: 'S', colour: 'Negru', expectedVersion: 1 } });
    await call(path + '/variants/' + randomUUID(), 'PATCH', 404, { ...auth, body: { size: 'S', colour: 'Negru', expectedVersion: 2 } });
    await create('pricing/variants/' + variant.id + '/history', { currency: 'RON', amountMinor: '12500', compareAtMinor: '15000' });
    await create('pricing/variants/' + variant.id + '/history', { currency: 'RON', amountMinor: '12500', compareAtMinor: '10000' }, 400);
    const warehouse = await create('locations', { slug: 'catalogue-test-warehouse', name: 'Catalog test', capabilities: ['warehouse'] });
    await create('inventory/' + warehouse.id + '/movements', { variantId: variant.id, delta: 2, reason: 'Test filtre' });
    const after = (await call(path, 'GET', 200, auth)).body;
    assert.deepEqual(after.variants[0].attributes, { size: 'L', weight: 2 });
    assert.equal(after.filterFacts.availability, 'limited');
    assert.equal(after.filterFacts.discounted, true);
    assert.equal(after.filterFacts.priceMinor, '12500');
    assert.equal(after.filterFacts.compareAtMinor, '15000');
    assert.deepEqual(after.filterFacts.colours, []);
  });
  await t.test('product workspace validates scoped edits, revisions, audited media and private delivery', async () => {
    const login = async role => {
      const session = await run(process.execPath, ['dist/dev-session.js', role+'-presentation@example.test', role], {cwd:root});
      return {headers:{authorization:'Bearer '+session.stdout.trim()}};
    };
    const auth=await login('operator'), viewer=await login('viewer');
    const post=async(endpoint,data)=> (await call('/v1/staff/'+endpoint,'POST',201,{...auth,body:data})).body;
    const category=await post('categories',{name:'Presentation test category'});
    const a=await post('products',{name:'Workspace test',categoryId:category.id}), b=await post('products',{name:'Related test',categoryId:category.id});
    const path='/v1/staff/products/'+a.id, workspace=path+'/workspace';
    let version=1;
    const save=async (change,status=200,session=auth)=>{
      const {body}=await call(workspace,'PATCH',status,{...session,body:{expectedVersion:version,...change}});
      if(status===200)version=body.version;
    };
    const read=async()=>(await call(workspace,'GET',200,auth)).body;
    assert.equal((await read()).preview,false);
    const fields={section:'identity',name:'Revised name',categoryId:category.id,brandId:null,description:'Long description',shortDescription:'Short description',storefront:{universeIds:['moto'],productTypes:[],materials:[],ridingStyles:[],allowPreorder:false}};
    await save(fields,403,viewer);await save(fields);await save({...fields,expectedVersion:1},409);
    const specs=[{name:'Material',value:'Composite'},{name:'Ventilație',value:'Reglabilă'}];
    await save({section:'specifications',specifications:specs});
    await save({section:'specifications',specifications:[specs[0],specs[0]]},400);
    await save({section:'relations',relatedProductIds:[a.id],complementaryProductIds:[]},400);
    await save({section:'relations',relatedProductIds:[b.id,b.id],complementaryProductIds:[]},400);
    const c=await post('products',{name:'Complementary fixture',categoryId:category.id});
    const choicePath=path+'/choices';
    const options=(await call(choicePath+'?q=Related&publication=draft&availability=unknown','GET',200,auth)).body;
    assert.equal(options.items[0].id,b.id);
    assert.equal(options.items[0].availability,null);
    assert.equal(options.items[0].websitePath,null);
    assert.ok(!(await call(choicePath+'?q=Revised','GET',200,auth)).body.items.some(card=>card.id===a.id));
    await save({section:'relations',relatedProductIds:[b.id,c.id],complementaryProductIds:[c.id,b.id]});
    await save({section:'relations',relatedProductIds:[c.id,b.id],complementaryProductIds:[c.id,b.id]});
    const ordered=await read();
    assert.deepEqual(ordered.related.map(card=>card.id),[c.id,b.id]);
    assert.deepEqual(ordered.complementary.map(card=>card.id),[c.id,b.id]);
    await save({section:'relations',relatedProductIds:[b.id],complementaryProductIds:[]});
    assert.equal((await call('/v1/staff/products/'+c.id,'GET',200,auth)).body.id,c.id);
    await save({section:'media',media:[{src:'unowned.webp',alt:'',role:'product',caption:'',colours:[]}]},400);
    const result = await read();
    assert.equal(result.related[0].key, b.id);
    assert.deepEqual(result.specifications.map(({ name, value }) => ({ name, value })), specs);
    assert.equal(result.shortDescription, 'Short description');
    assert.ok(result.history.some(h=>h.action==='catalogue.product.relations'));
    assert.equal((await call(path,'GET',200,auth)).body.description,fields.description);
    if(process.env.AWS_ENDPOINT_URL!=='http://127.0.0.1:4567'||process.env.AWS_S3_BUCKET!=='estbike-media-dev')return;
    const sharp=require('sharp'),source=await sharp({create:{width:12,height:8,channels:3,background:'#eee'}}).png().toBuffer();
    async function upload(bytes,replaceSrc){
      const authorization=await post('products/'+a.id+'/uploads',{filename:'fixture.png',type:'image/png',bytes:bytes.length,expectedVersion:version,replaceSrc});
      const form=new FormData();
      Object.entries(authorization.fields).forEach(([k,v])=>form.append(k,v));
      form.append('file',new Blob([bytes],{type:'image/png'}),'fixture.png');
      const response=await fetch(authorization.url,{method:'POST',body:form});
      assert.ok(response.ok,await response.text());
      return authorization.uploadId;
    }
    const invalid=await upload(Buffer.from('not an image'));
    await call(path+'/uploads/complete','POST',400,{...auth,body:{uploadId:invalid,expectedVersion:version}});
    const uploadId=await upload(source);
    const complete=await post('products/'+a.id+'/uploads/complete',{uploadId,expectedVersion:version});
    version=complete.version;
    const saved=await read();assert.equal(saved.media[0].src,'managed/'+uploadId);assert.equal(saved.uploads[0].width,12);
    const image=await fetch(base+'/v1/staff/product-media/'+uploadId,{headers:auth.headers});
    assert.equal(image.status,200);assert.deepEqual(Buffer.from(await image.arrayBuffer()),source);
    assert.equal((await fetch(base+'/v1/public/product-media/'+uploadId)).status,404);
    const secondUpload=await upload(source);
    version=(await post('products/'+a.id+'/uploads/complete',{uploadId:secondUpload,expectedVersion:version})).version;
    await post('products/'+a.id+'/variants',{sku:'PIM-MEDIA-QA',label:'Orange',attributes:{colour:'Orange'}});
    version=(await call(path,'GET',200,auth)).body.version;
    const {media:photos}=await read();
    await save({section:'media',media:[{...photos[1],alt:'Main orange',colours:['Orange']},photos[0]]});
    const reordered=await read();
    assert.equal(reordered.media[0].src,'managed/'+secondUpload);
    assert.deepEqual(reordered.media[0].colours,['Orange']);
    const replacementBytes=await sharp({create:{width:12,height:8,channels:3,background:'#ee7c18'}}).png().toBuffer();
    const replacementId=await upload(replacementBytes,reordered.media[0].src);
    await call(path+'/uploads/complete','POST',409,{...auth,body:{uploadId:replacementId,expectedVersion:version-1}});
    version=(await post('products/'+a.id+'/uploads/complete',{uploadId:replacementId,expectedVersion:version})).version;
    const replacement=await read();
    assert.deepEqual(replacement.media,[{...reordered.media[0],src:'managed/'+replacementId},reordered.media[1]]);
    assert.deepEqual(Buffer.from(await (await fetch(base+'/v1/staff/product-media/'+replacementId,auth)).arrayBuffer()),replacementBytes);
    assert.equal((await fetch(base+'/v1/staff/product-media/'+secondUpload,auth)).status,200);
    version=(await post('products/'+a.id+'/publish',{})).version;
    assert.equal((await fetch(base+'/v1/public/product-media/'+replacementId)).status,200);
    assert.equal((await fetch(base+'/v1/public/product-media/'+secondUpload)).status,404);
    await save({section:'media',media:[]});
    assert.equal((await fetch(base+'/v1/public/product-media/'+replacementId)).status,404);
    assert.equal((await read()).media.length,0);
    assert.equal((await fetch(base+'/v1/public/product-media/'+secondUpload)).status,404);
    assert.equal((await fetch(base+'/v1/staff/product-media/'+uploadId,{headers:auth.headers})).status,200);
  });

  await t.test('specifications reuse attributes, retain independent values, and migrate existing edits', async () => {
    const { stdout } = await run(process.execPath, ['dist/dev-session.js', 'specifications@example.test', 'operator'], { cwd: root });
    const auth = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const create = async (endpoint, body) => (await call('/v1/staff/' + endpoint, 'POST', 201, { ...auth, body })).body;
    const category = await create('categories', { name: 'Specification migration category' });
    const a = await create('products', { name: 'Spec product A', categoryId: category.id });
    const b = await create('products', { name: 'Spec product B', categoryId: category.id });
    const endpoint = id => '/v1/staff/products/' + id;
    const read = async id => (await call(endpoint(id) + '/workspace', 'GET', 200, auth)).body;
    const search = async (id, query) => (await call(endpoint(id) + '/attribute-choices?q=' + encodeURIComponent(query), 'GET', 200, auth)).body.items;
    const save = async (id, expectedVersion, specifications, code=200) => call(endpoint(id) + '/workspace', 'PATCH', code,
      { ...auth, body: { section: 'specifications', expectedVersion, specifications } });
    const fixture = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      await fixture.query("UPDATE products SET presentation=$2 WHERE id=$1", [a.id, JSON.stringify({
        specifications: [{ name: 'Înălțime utilă', value: '10 cm' }, { name: 'Masă proprie', value: '1 kg' }],
      })]);
      await fixture.query('SELECT initialize_product_specifications()');
      await fixture.query('SELECT initialize_product_specifications()');
    } finally { await fixture.end(); }
    const initial = (await read(a.id)).specifications;
    assert.deepEqual(initial.map(item => item.name), ['Înălțime utilă', 'Masă proprie']);
    const height = (await search(b.id, 'inaltime'))[0];
    assert.deepEqual(height, { id: initial[0].attributeId, name: 'Înălțime utilă' });
    await save(b.id, 1, [{ attributeId: height.id, name: height.name, value: '20 cm' }]);
    await save(b.id, 2, [{ name: 'INALTIME    utila', value: '21 cm' }]);
    assert.deepEqual((await read(b.id)).specifications, [{ attributeId: height.id, name: height.name, value: '21 cm', visible:true,filterKey:null }]);
    assert.equal((await read(a.id)).specifications[0].value, '10 cm');
    await save(b.id, 3, [{ attributeId: randomUUID(), name: 'Atribut de rollback', value: '1' }], 400);
    assert.deepEqual(await search(b.id, 'Atribut de rollback'), []);
    await save(b.id, 3, [{ name: height.name, value: '1' }, { name: 'inaltime utila', value: '2' }], 400);
    await save(b.id, 3, [{ name: 'Tip garnitură', value: 'Silicon' }]);
    const replacement = (await read(b.id)).specifications[0];
    assert.deepEqual(await search(a.id, 'garnitura'), [{ id: replacement.attributeId, name: replacement.name }]);
    await save(b.id, 3, [], 409);
    await save(b.id, 4, []);
    assert.deepEqual((await read(b.id)).specifications, []);
    assert.deepEqual(await search(a.id, 'garnitura'), [{ id: replacement.attributeId, name: replacement.name }]);
  });
  await t.test('technical specs maintain visibility, order and linked catalogue values', async () => {
    const {stdout}=await run(process.execPath,['dist/dev-session.js','spec-presentation@example.test','operator'],{cwd:root});
    const auth={headers:{authorization:'Bearer '+stdout.trim()}};
    const post=async(path,body)=>(await call('/v1/staff/'+path,'POST',201,{...auth,body})).body;
    const category=await post('categories',{name:'Specification presentation category'});
    const storefront={universeIds:[],productTypes:[],materials:['Fibră de carbon'],ridingStyles:[],allowPreorder:false};
    const product=await post('products',{name:'Specification presentation product',categoryId:category.id,storefront});
    const base='/v1/staff/products/'+product.id, path=base+'/workspace';
    let version=1;
    async function patch(data,status=200){
      const result=await call(path,'PATCH',status,{...auth,body:{expectedVersion:version,...data}});
      if(status===200)version=result.body.version;
    }
    const read=async()=>(await call(path,'GET',200,auth)).body;
    const payload={id:'spec-presentation-product',slug:'spec-presentation-product',name:'Specification presentation product',
      shortDescription:'Fixture',description:'Fixture',price:100,stockQuantity:0,variants:[],sizes:[],colours:[],specifications:{},variantImages:{},compatibility:[],attributes:{},discountPercentage:0};
    const db=new Pool({connectionString:process.env.DATABASE_URL});
    try{
      await db.query('UPDATE products SET is_demo=true WHERE id=$1',[product.id]);
      await db.query("INSERT INTO frontend_demo_collections VALUES ('products','public','[]') ON CONFLICT DO NOTHING");
      await db.query("INSERT INTO frontend_demo_records(collection,source_key,source_file,ordinal,payload,canonical_id) VALUES ('products','spec-presentation-product','test',0,$1,$2)",[payload,product.id]);
      await db.query("INSERT INTO website_demo_pages(path,template,page_kind) VALUES('/produse/spec-presentation-product','test','content')");
      await db.query("INSERT INTO website_demo_bindings VALUES('/produse/spec-presentation-product','detail','products','spec-presentation-product',0)");
    } finally {await db.end();}
    const specs=[{name:'Ventilație',value:'Deschideri frontale'},{name:'Material',value:'Fibră de carbon',visible:false}];
    await patch({section:'specifications',specifications:specs});
    let current=await read();
    assert.equal(current.specifications[1].filterKey,'materials');
    assert.equal(current.specifications[1].visible,false);
    assert.deepEqual(current.categoryAttributes.find(item=>item.name==='Material').uses,['specification','filter']);
    let publicDetail=(await call('/v1/public/website/page?path=/produse/spec-presentation-product','GET',200)).body.sections[0].payload;
    assert.deepEqual(publicDetail.specifications,{'Ventilație':'Deschideri frontale'});
    assert.deepEqual(publicDetail.materials,['Fibră de carbon']);
    await patch({section:'filterAttributes',key:'materials',values:['FIBRA DE CARBON','Fibră de carbon']});
    current=await read();
    assert.equal(current.specifications[1].value,'Fibră de carbon');
    const configured=current.specifications.map(({filterKey,...row})=>row);
    await patch({section:'specifications',specifications:[{...configured[1],value:'Compozit',visible:true},configured[0]]});
    publicDetail=(await call('/v1/public/website/page?path=/produse/spec-presentation-product','GET',200)).body.sections[0].payload;
    assert.deepEqual(Object.keys(publicDetail.specifications),['Material','Ventilație']);
    assert.equal(publicDetail.specifications.Material,'Compozit');
    assert.deepEqual(publicDetail.materials,['Compozit']);
    await patch({section:'filterAttributes',key:'materials',values:[]});
    current=await read();
    assert.equal(current.specifications[0].value,'Compozit');
    assert.equal(current.specifications[0].filterKey,null);
  });
  await t.test('product inventory rolls up authorised balances and adjustments retain zero and revision history', async () => {
    const login=async(email,role,location)=>{
      const {stdout}=await run(process.execPath,['dist/dev-session.js',email,role,...(location?[location]:[])],{cwd:root});
      return { headers:{authorization:'Bearer '+stdout.trim()} };
    };
    const auth=await login('inventory-panel@example.test','operator');
    const post=async(path,body,status=201)=>(await call('/v1/staff/'+path,'POST',status,{...auth,body})).body;
    const category=await post('categories',{name:'Inventory panel category'});
    const product=await post('products',{name:'Inventory panel product',categoryId:category.id});
    const one=await post('products/'+product.id+'/variants',{sku:'INVENTORY-PANEL-ONE',label:'One',attributes:{size:'S'}});
    const two=await post('products/'+product.id+'/variants',{sku:'INVENTORY-PANEL-TWO',label:'Two',attributes:{size:'M'}});
    const unused=await post('products/'+product.id+'/variants',{sku:'INVENTORY-PANEL-UNKNOWN',label:'Unknown',attributes:{size:'L'}});
    const a=await post('locations',{name:'Inventory test warehouse A',capabilities:['warehouse']});
    const b=await post('locations',{name:'Inventory test warehouse B',capabilities:['warehouse']});
    const viewer=await login('inventory-panel-viewer@example.test','viewer',a.id);
    const dbAccess=new Pool({connectionString:process.env.DATABASE_URL});
    try{
      await dbAccess.query("INSERT INTO staff_role_permissions(role_code,permission) VALUES ('viewer','products.read'),('viewer','inventory.read') ON CONFLICT DO NOTHING");
    }finally{await dbAccess.end();}
    const workspace='/v1/staff/products/'+product.id+'/workspace';
    const read=async(session)=>(await call(workspace,'GET',200,session)).body.inventory;
    assert.equal((await read(auth)).physical,null);
    const movements=id=>'inventory/'+id+'/movements';
    const first=await post(movements(a.id),{variantId:one.id,delta:4,reason:'Count A',expectedMovementId:null});
    await post(movements(a.id),{variantId:one.id,delta:1,reason:'Stale',expectedMovementId:null},409);
    await post(movements(a.id),{variantId:one.id,delta:-5,reason:'Would go negative',expectedMovementId:first.id},409);
    await post(movements(a.id),{variantId:one.id,delta:-4,reason:'Confirmed empty',expectedMovementId:first.id});
    await post(movements(a.id),{variantId:two.id,delta:2,reason:'Second SKU'});
    await post(movements(b.id),{variantId:one.id,delta:7,reason:'Other location'});
    const overall=await read(auth);
    assert.equal(overall.physical,'9');
    assert.equal(overall.variants.find(row=>row.id===one.id).physical,'7');
    assert.equal(overall.variants.find(row=>row.id===unused.id),undefined);
    assert.equal(overall.balances.find(row=>row.locationId===a.id&&row.variantId===one.id).quantity,0);
    const scoped=await read(viewer);
    assert.equal(scoped.physical,'2');
    assert.deepEqual(scoped.locations.map(location=>location.id),[a.id]);
    const history=(await call('/v1/staff/'+movements(a.id)+'?variantId='+one.id,'GET',200,viewer)).body.items;
    assert.equal(history.length,2);
    assert.equal(history[0].physicalBefore,4);
    assert.equal(history[0].physicalAfter,0);
    assert.equal(history[0].operator,'Development staff');
    const exact = (await call('/v1/staff/' + movements(a.id) + '?movementId=' + first.id, 'GET', 200, viewer)).body.items;
    assert.deepEqual(exact.map(item => item.id), [first.id]);
    const otherWarehouse = (await call('/v1/staff/' + movements(b.id) + '?movementId=' + first.id, 'GET', 200, auth)).body.items;
    assert.deepEqual(otherWarehouse, []);
    await call('/v1/staff/'+movements(b.id)+'?variantId='+one.id,'GET',403,viewer);
    await call('/v1/staff/'+movements(a.id),'POST',403,{...viewer,body:{variantId:one.id,delta:1,reason:'Denied'}});
  });
  await t.test('product pricing separates imported amounts from recorded prices and rejects concurrent overwrites', async () => {
    async function login(email, role) {
      const { stdout } = await run(process.execPath, ['dist/dev-session.js', email, role], { cwd:root });
      return { headers: { authorization:'Bearer '+stdout.trim() } };
    }
    const operator=await login('pricing-panel@example.test','operator');
    const viewer=await login('pricing-panel-viewer@example.test','viewer');
    const post=async(path,body,status=201)=>(await call('/v1/staff/'+path,'POST',status,{...operator,body})).body;
    const category=await post('categories',{name:'Pricing panel test'});
    const product=await post('products',{name:'Imported pricing test',categoryId:category.id});
    const a=await post('products/'+product.id+'/variants',{sku:'PRICE-PANEL-A',label:'A',attributes:{size:'A'}});
    const b=await post('products/'+product.id+'/variants',{sku:'PRICE-PANEL-B',label:'B',attributes:{size:'B'}});
    const pricingDb=new Pool({ connectionString:process.env.DATABASE_URL });
    try {
      await pricingDb.query("UPDATE products SET is_demo=true,demo_currency='RON',demo_price_minor=139900 WHERE id=$1",[product.id]);
      await pricingDb.query("UPDATE product_variants SET demo_price_minor=CASE WHEN id=$1 THEN 139900 ELSE 140900 END WHERE product_id=$2",[a.id,product.id]);
      await pricingDb.query("INSERT INTO staff_role_permissions(role_code,permission) VALUES ('viewer','products.read') ON CONFLICT DO NOTHING");
    } finally { await pricingDb.end(); }
    const workspace='/v1/staff/products/'+product.id+'/workspace';
    let pricing=(await call(workspace,'GET',200,operator)).body.pricing;
    assert.deepEqual(pricing.base,{currency:'RON',amountMinor:'139900',referenceMinor:null});
    assert.equal(pricing.rows.find(row=>row.variantId===b.id).differenceMinor,'1000');
    assert.ok(pricing.rows.every(row=>row.source==='demo' && row.priceId===null && row.recordedAt===null));
    assert.equal((await call(workspace,'GET',200,viewer)).body.pricing,null);
    const path='pricing/variants/'+a.id+'/history';
    await call('/v1/staff/'+path,'GET',403,viewer);
    await call('/v1/staff/'+path,'POST',403,{...viewer,body:{currency:'RON',amountMinor:'141000',expectedPriceId:null}});
    const responses=await Promise.all([
      call('/v1/staff/'+path,'POST',undefined,{...operator,body:{currency:'RON',amountMinor:'141000',compareAtMinor:'150000',expectedPriceId:null}}),
      call('/v1/staff/'+path,'POST',undefined,{...operator,body:{currency:'RON',amountMinor:'141000',compareAtMinor:'150000',expectedPriceId:null}}),
    ]);
    assert.deepEqual(responses.map(entry=>entry.response.status).sort(),[201,409]);
    await post(path,{currency:'EUR',amountMinor:'20125',expectedPriceId:null});
    pricing=(await call(workspace,'GET',200,operator)).body.pricing;
    const row=pricing.rows.find(row=>row.variantId===a.id&&row.currency==='RON');
    assert.equal(row.source,'registry');
    assert.equal(row.differenceMinor,'1100');
    assert.equal(row.referenceMinor,'150000');
    assert.equal(row.operator,'Development staff');
    assert.equal(pricing.rows.find(row=>row.currency==='EUR').differenceMinor,null);
    assert.equal(pricing.rows.find(row=>row.variantId===b.id).amountMinor,'140900');
    await post(path,{currency:'RON',amountMinor:'142000',expectedPriceId:row.priceId});
    const history=(await call('/v1/staff/'+path+'?limit=2','GET',200,operator)).body;
    assert.equal(history.items[0].amountMinor,'142000');
    assert.equal(history.items[0].operator,'Development staff');
    assert.equal(history.hasMore,true);
    const currencyHistory = (await call('/v1/staff/' + path + '?currency=EUR', 'GET', 200, operator)).body;
    assert.deepEqual(currencyHistory.items.map(item => [item.currency, item.amountMinor]), [['EUR', '20125']]);
    await call('/v1/staff/' + path + '?currency=USD', 'GET', 400, operator);
  });
  await t.test('guided variants are atomic, versioned, and keep stable SKU identities on option edits', async () => {
    const { stdout } = await run(process.execPath, ['dist/dev-session.js', 'variant-batch@example.test', 'operator'], { cwd: root });
    const auth = { headers: { authorization: 'Bearer ' + stdout.trim() } };
    const post = async (endpoint, body, expected=201) => (await call('/v1/staff/'+endpoint,'POST',expected,{...auth,body})).body;
    const category = await post('categories',{name:'Variant workflow test'});
    const p = await post('products',{name:'Variant workflow product',categoryId:category.id});
    const variants = 'products/'+p.id+'/variants';
    const raw = '/v1/staff/products/'+p.id;
    const detail = async () => (await call(raw,'GET',200,auth)).body;
    const first = await post(variants,{sku:'VAR-WORKFLOW-S-RED',label:'Original SKU label',attributes:{size:'S',colour:'Roșu',image:'products/red.webp'}});
    await post(variants,{sku:'VAR-WORKFLOW-S-BLUE',label:'Other SKU',attributes:{size:'S',colour:'Albastru',image:'products/blue.webp'}});
    const original = await detail();
    assert.equal(original.variants.length,2);
    assert.deepEqual(original.filterFacts.variantDimensions.map(d=>d.key),['size','colour']);
    const entry = (sku,size,colour) => ({sku,attributes:{size,colour}});
    await post(variants,{expectedVersion:original.version,variants:[
      entry('VAR-WORKFLOW-XL-RED','XL','Roșu'),entry('VAR-WORKFLOW-DUP','S','Roșu'),
    ]},409);
    assert.equal((await detail()).variants.length,2);
    const batch = {expectedVersion:original.version,variants:[
      entry('VAR-WORKFLOW-XL-RED','XL','Roșu'),entry('VAR-WORKFLOW-XL-BLUE','XL','Albastru'),
    ]};
    const created = await post(variants,batch);
    assert.equal(created.variants.length,2);
    assert.equal(created.version,original.version+1);
    assert.equal((await detail()).variants.find(v=>v.id===created.variants[0].id).label,'Variant workflow product — XL — Roșu');
    await post(variants,batch,409);
    await post(variants,{expectedVersion:created.version,variants:[
      entry('VAR-WORKFLOW-XXL-RED','XXL','Roșu'),entry('VAR-WORKFLOW-S-RED','XXL','Albastru'),
    ]},409);
    assert.equal((await detail()).variants.length,4);
    await call(raw+'/workspace','PATCH',200,{...auth,body:{section:'variantOption',key:'colour',from:'Roșu',to:'Roșu intens',expectedVersion:created.version}});
    const current = await detail();
    const stable = current.variants.find(v=>v.id===first.id);
    assert.equal(stable.label,'Original SKU label');
    assert.equal(stable.sku,'VAR-WORKFLOW-S-RED');
    assert.equal(stable.attributes.colour,'Roșu intens');
    assert.deepEqual(current.filterFacts.colourComponents['Roșu intens'],['Roșu']);
    await post('products/'+p.id+'/publish',{});
    await post(variants,{expectedVersion:current.version,variants:[entry('VAR-WORKFLOW-XXL-RED','XXL','Roșu intens')]},409);
  });
  await t.test('colour components filter a product once across sizes and retain colourway identity and photographs', async () => {
    async function session(role) {
      const { stdout } = await run(process.execPath, ['dist/dev-session.js', role + '-colour@example.test', role], { cwd: root });
      return {headers: {authorization: 'Bearer ' + stdout.trim()}};
    }
    const auth = await session('operator');
    const viewer = await session('viewer');
    const label = 'Negru / Portocaliu';
    const create = async (endpoint, body) => (await call('/v1/staff/' + endpoint, 'POST', 201, {...auth, body})).body;
    const category = await create('categories', {name:'Colour test category'});
    const product = await create('products', {name:'Colour test helmet',categoryId:category.id});
    const basePath = '/v1/staff/products/' + product.id;
    for (const size of ['S', 'M']) await create('products/' + product.id + '/variants', {
      sku:'COLOUR-TEST-' + size, label:size, attributes:{size,colour:label},
    });
    const persisted = new Pool({connectionString:process.env.DATABASE_URL});
    const payload = {id:'colour-test',slug:'colour-test',name:'Colour test helmet',sku:'COLOUR-TEST',
      colours:[label],materials:[],sizes:['S','M'],attributes:{},universeIds:[],compatibility:[],
      variants:['S','M'].map(size => ({sku:'COLOUR-TEST-'+size,size,colour:label,price:100,stockQuantity:1})),
      price:100,stockQuantity:2,averageRating:0,discountPercentage:0,variantImages:{[label]:'products/test.webp'}};
    try {
      await persisted.query('UPDATE products SET is_demo=true WHERE id=$1',[product.id]);
      await persisted.query("INSERT INTO frontend_demo_collections VALUES ('products', 'public', '[]') ON CONFLICT DO NOTHING");
      await persisted.query("INSERT INTO frontend_demo_records(collection,source_key,source_file,ordinal,payload,canonical_id) VALUES ('products','colour-test','test',0,$1,$2)", [payload,product.id]);
      await persisted.query("INSERT INTO website_demo_pages(path,template,page_kind) VALUES('/echipamente','test','shop') ON CONFLICT DO NOTHING");
    } finally { await persisted.end(); }
    async function browse(colour) {
      const { body } = await call('/v1/public/website/page?path=/echipamente&culoare=' + encodeURIComponent(colour), 'GET', 200);
      return body.listing;
    }
    const before = (await call(basePath,'GET',200,auth)).body;
    assert.deepEqual(before.filterFacts.colourComponents[label],['Negru','Portocaliu']);
    for (const colour of ['Negru','Portocaliu',label]) {
      const listing = await browse(colour);
      assert.deepEqual(listing.items.map(p=>p.slug),['colour-test']);
      const facets = listing.groups.find(group=>group.key==='culoare').options;
      assert.equal(facets.find(option=>option.value===colour).count,1);
    }
    const updatePath=basePath+'/colour-components';
    const change={expectedVersion:before.version,options:[{name:label,components:['negru','Arămiu']}]};
    await call(updatePath,'PATCH',403,{...viewer,body:change});
    await call(updatePath,'PATCH',400,{...auth,body:{...change,options:[{name:'Inexistent',components:['Alb']}]}});
    await call(updatePath,'PATCH',400,{...auth,body:{...change,options:[{name:label,components:['Alb','alb']}]}});
    await call(updatePath,'PATCH',200,{...auth,body:change});
    await call(updatePath,'PATCH',409,{...auth,body:change});
    const after=(await call(basePath,'GET',200,auth)).body;
    assert.deepEqual(after.filterFacts.colourComponents[label],['Negru','Arămiu']);
    assert.deepEqual(after.variants,before.variants);
    assert.equal((await browse('Portocaliu')).total,0);
    const result=(await browse('Arămiu')).items[0];
    assert.deepEqual(result.variantImages,payload.variantImages);
    assert.deepEqual(result.colours,[label]);
    assert.deepEqual(result.variants.map(v=>v.sku),payload.variants.map(v=>v.sku));
  });

  await t.test('product compatibility records scoped audited rules and resolves explicit exceptions', async () => {
    async function login(email, role) {
      const { stdout } = await run(process.execPath, ['dist/dev-session.js', email, role], { cwd: root });
      return { headers: { authorization: 'Bearer ' + stdout.trim() } };
    }
    const auth = await login('fitment-workspace@example.test', 'operator');
    const viewer = await login('fitment-viewer@example.test', 'viewer');
    const create = async (path, body) => (await call('/v1/staff/' + path, 'POST', 201, { ...auth, body })).body;
    const category = await create('categories', { name: 'Fitment fixture category' });
    const product = await create('products', { name: 'Fitment fixture product', categoryId: category.id });
    const productPath = 'products/' + product.id;
    const basePath = '/v1/staff/' + productPath + '/compatibility';
    const makeVariant = sku => create(productPath + '/variants', { sku, label: sku, attributes: { size: sku } });
    const a = await makeVariant('FITMENT-A'), b = await makeVariant('FITMENT-B');
    await create(productPath + '/publish', {});
    const { body: vehicles } = await call('/v1/public/vehicles', 'GET', 200);
    const { body: vehicle } = await call('/v1/public/vehicles/' + vehicles.items[0].id, 'GET', 200);
    const vehicleVariantId = vehicle.variants[0].id;
    const read = async (query = '') => (await call(basePath + query, 'GET', 200, auth)).body;
    const publicVerdict = async productVariantId => (await call('/v1/public/compatibility?' +
      new URLSearchParams({ vehicleVariantId, productVariantId }), 'GET', 200)).body;
    async function configure(mode, expectedVersion, rest = {}, status = 200, session = auth) {
      return (await call(basePath, 'PATCH', status, { ...session, body: { mode, expectedVersion, ...rest } })).body;
    }
    const add = async (body, expected = 201) => (await call(basePath + '/rules', 'POST', expected, { ...auth, body })).body;
    const rule = { vehicleVariantId, productVariantId: null, expectedRuleId: null, verdict: 'compatible', evidence: 'Isolated fitment fixture' };
    await call(basePath, 'GET', 403, viewer);
    const empty = await read();
    assert.equal(empty.mode, null);
    assert.equal(empty.summary.compatible, 0);
    await add(rule, 409);
    await configure('vehicle_specific', empty.version, {}, 403, viewer);
    let settings = await configure('vehicle_specific', empty.version);
    await configure('vehicle_specific', empty.version, {}, 409);
    await add({ ...rule, evidence: '' }, 400);
    await add({ ...rule, productVariantId: randomUUID() }, 400);
    const created = await add(rule);
    await add(rule, 409);
    assert.deepEqual(await publicVerdict(a.id), { verdict: 'compatible' });
    assert.deepEqual(await publicVerdict(b.id), { verdict: 'compatible' });
    const exception = { ...rule, productVariantId: a.id, verdict: 'incompatible' };
    const sku = await add(exception);
    await configure('not_applicable', settings.version, {}, 409);
    assert.deepEqual(await publicVerdict(a.id), { verdict: 'incompatible' });
    assert.deepEqual(await publicVerdict(b.id), { verdict: 'compatible' });
    const filtered = await read('?scope=sku&verdict=incompatible&limit=1&year=' + vehicle.variants[0].modelYear);
    assert.equal(filtered.items[0].id, sku.id);
    assert.equal(filtered.items[0].exception, true);
    assert.equal(filtered.summary.compatible, 1);
    assert.equal(filtered.summary.rules, 2);
    const first = await read('?limit=1');
    assert.equal(first.hasMore, true);
    assert.notEqual((await read('?limit=1&offset=1')).items[0].id, first.items[0].id);
    await add({ ...exception, expectedRuleId: sku.id, archived: true });
    assert.deepEqual(await publicVerdict(a.id), { verdict: 'compatible' });
    const scopedHistory = new URLSearchParams({ vehicleVariantId, productVariantId: a.id });
    const audit = (await call(basePath + '/history?' + scopedHistory, 'GET', 200, auth)).body;
    assert.deepEqual(audit.items.map(item => item.archived), [true, false]);
    assert.equal((await read('?archived=true')).items.length, 1);
    const conditional = await add({ ...rule, expectedRuleId: created.id, conditions: 'Adaptor tehnic necesar' });
    assert.deepEqual(await publicVerdict(a.id), { verdict: 'unknown' });
    await add({ ...rule, expectedRuleId: conditional.id, archived: true });
    settings = await configure('not_applicable', settings.version);
    assert.equal((await read()).mode, 'not_applicable');
    settings = await configure('universal', settings.version, { conditions: 'Montaj pe suport de 22 mm', source: 'Fișă de test' });
    assert.equal((await read()).conditions, 'Montaj pe suport de 22 mm');
    await add(rule, 400);
    await add({ ...rule, verdict: 'incompatible' });
    assert.deepEqual(await publicVerdict(b.id), { verdict: 'incompatible' });
  });


  await t.test('SEO overrides are independent from publication and established URLs stay stable', async () => {
    async function login(email, role) {
      const { stdout } = await run(process.execPath, ['dist/dev-session.js', email, role], { cwd: root });
      return { headers: { authorization: 'Bearer ' + stdout.trim() } };
    }
    const auth = await login('seo-fixture@example.test', 'operator');
    const viewer = await login('seo-viewer@example.test', 'viewer');
    const create = async (path, body) => (await call('/v1/staff/' + path, 'POST', 201, { ...auth, body })).body;
    const category = await create('categories', { name: 'SEO fixture category' });
    const product = await create('products', { categoryId: category.id, name: 'Accesoriu SEO', description: 'Descriere de catalog' });
    const taken = await create('products', { categoryId: category.id, name: 'URL rezervat pentru test' });
    const route = '/v1/staff/products/' + product.id;
    const read = async () => (await call(route + '/workspace', 'GET', 200, auth)).body;
    const raw = async id => (await call('/v1/staff/products/'+id, 'GET', 200, auth)).body;
    const initial = await read();
    assert.equal(initial.seo.automatic.title, 'Accesoriu SEO | EST BIKE');
    assert.equal(initial.seo.automatic.description, 'Descriere de catalog');
    assert.equal(initial.seo.canonicalUrl, 'https://estbike.ro/produse/accesoriu-seo');
    assert.equal(initial.publication.status, 'draft');
    assert.equal(initial.publication.blocker, 'sku_required');
    await call(route + '/publish', 'POST', 409, { ...auth, body: { expectedVersion: initial.version } });

    const overrides = { title: 'Titlu personalizat pentru test', description: null, socialTitle: null,
      socialDescription: 'Descriere pentru distribuire', socialImage: null, allowIndexing: false };
    const save = (status, version, extras = {}, session = auth) => call(route + '/workspace', 'PATCH', status,
      { ...session, body: { section: 'seo', expectedVersion: version, overrides, ...extras } });
    await save(403, initial.version, {}, viewer);
    await save(400, initial.version, { slug: 'slug invalid' });
    await save(409, initial.version, { slug: (await raw(taken.id)).slug });
    await save(400, initial.version, { overrides: { ...overrides, socialImage: 'products/not-owned.webp' } });
    const { body: saved } = await save(200, initial.version, { slug: 'accesoriu-seo-actualizat' });
    await save(409, initial.version);
    let workspace = await read();
    assert.deepEqual(workspace.seo.settings, overrides);
    assert.equal(workspace.publication.status, 'draft');
    assert.equal(workspace.seo.path, '/produse/accesoriu-seo-actualizat');
    assert.equal((await raw(product.id)).description, 'Descriere de catalog');
    assert.equal((await raw(product.id)).publishedAt, null);
    await create('products/' + product.id + '/variants', {
      expectedVersion: saved.version, variants: [{ sku: 'SEO-ISOLATED-SKU', attributes: { size: 'M' } }],
    });
    workspace = await read();
    assert.equal(workspace.publication.blocker, null);
    assert.equal(workspace.publication.skuCount, 1);
    await call(route + '/publish', 'POST', 409, { ...auth, body: { expectedVersion: saved.version } });
    await call(route + '/publish', 'POST', 403, { ...viewer, body: { expectedVersion: workspace.version } });
    const { body: published } = await call(route + '/publish', 'POST', 201, { ...auth, body: { expectedVersion: workspace.version } });
    assert.ok(published.publishedAt);
    const { body: retry } = await call(route + '/publish', 'POST', 201, auth);
    assert.deepEqual(retry, published);
    await call('/v1/public/products/' + product.id, 'GET', 200);
    await save(409, published.version, { slug: 'url-after-publication' });
    await call(route + '/unpublish', 'POST', 403, viewer);
    const { body: withdrawn } = await call(route + '/unpublish', 'POST', 201, { ...auth, body: { expectedVersion: published.version } });
    assert.equal(withdrawn.publishedAt, null);
    await call('/v1/public/products/' + product.id, 'GET', 404);
    await save(409, withdrawn.version, { slug: 'url-after-withdrawal' });
    await save(200, withdrawn.version, { overrides: { ...overrides, title: null } });
    workspace = await read();
    assert.equal(workspace.publication.status, 'unpublished');
    assert.equal(workspace.publication.slugEditable, false);
    assert.equal(workspace.publication.firstPublishedAt, published.publishedAt);
    assert.deepEqual(workspace.publication.history.map(item => item.action), ['catalogue.product.unpublish', 'catalogue.product.publish']);
    assert.equal(workspace.seo.settings.title, null);
    assert.equal(workspace.seo.settings.socialDescription, overrides.socialDescription);
    assert.equal((await raw(product.id)).variants[0].sku, 'SEO-ISOLATED-SKU');
  });

});
