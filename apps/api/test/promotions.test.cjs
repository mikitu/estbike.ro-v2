const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { join } = require('node:path');
const { test } = require('node:test');
const { Pool } = require('pg');
const { createApp } = require('../dist/app.module');
const { PromotionCheckout } = require('../dist/modules/promotions/checkout');
const { PromotionQuotes } = require('../dist/modules/promotions/quotes');
const { calculate, refundMerchandise } = require('../dist/modules/promotions/calculation');

test('minor-unit allocation is stable across input order and exact across partial returns', () => {
  const brandId = randomUUID();
  const ids = [randomUUID(), randomUUID(), randomUUID()].sort();
  const lines = ids.map(variantId => ({
    variantId, productId: randomUUID(), brandId, categoryIds: [], priceId: null,
    unitMinor: '101', publicPromotion: false, quantity: 1,
  }));
  const config = { discount: { type: 'fixed', amountMinor: '100' }, targets: [] };
  const policies = [{ scope: 'brand', targetId: brandId, allowCode: true }];
  const forward = calculate(lines, config, policies);
  const reverse = calculate([...lines].reverse(), config, policies);
  assert.equal(forward.discountMinor, '100');
  assert.deepEqual(forward.lines.map(item => item.discountMinor), ['34', '33', '33']);
  assert.deepEqual(reverse.lines.reverse(), forward.lines);
  assert.equal(refundMerchandise({ quantity: 3, totalMinor: '100' }, 0, 1), '33');
  assert.equal(refundMerchandise({ quantity: 3, totalMinor: '100' }, 1, 2), '67');
  assert.throws(() => refundMerchandise({ quantity: 3, totalMinor: '100' }, 2, 2), RangeError);
});

test('promotion engine over HTTP and PostgreSQL', async t => {
  const database = new URL(process.env.TEST_DATABASE_URL);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(database.hostname));
  const namespace = 'test_promotions_' + randomUUID().replaceAll('-', '');
  const rootPool = new Pool({ connectionString: database.href });
  database.searchParams.set('options', '-c search_path=' + namespace);
  const db = new Pool({ connectionString: database.href });
  Object.assign(process.env, {
    DATABASE_URL: database.href, ENVIRONMENT: 'development', NODE_ENV: 'test',
    API_DOCS_ENABLED: 'true', DEV_STAFF_SESSIONS_ENABLED: 'true', BNR_IMPORT_ENABLED: 'false', LOG_LEVEL: 'silent',
  });
  let app;
  t.after(async () => {
    await app?.close();
    await db.end();
    await rootPool.query('DROP SCHEMA IF EXISTS ' + namespace + ' CASCADE');
    await rootPool.end();
  });
  await rootPool.query('CREATE SCHEMA ' + namespace);
  const cli = (file, ...args) => execFileSync(process.execPath, [file, ...args], { cwd: join(__dirname, '..'), encoding: 'utf8' }).trim();
  cli('dist/migrate.js');
  cli('dist/migrate.js');
  const operator = cli('dist/dev-session.js', 'promo-operator@example.test', 'operator');
  const viewer = cli('dist/dev-session.js', 'promo-viewer@example.test', 'viewer');
  app = await createApp();
  app.useLogger(false);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const call = async (path, method = 'GET', data, status = 200, token = operator) => {
    const response = await fetch(base + path, { method, headers: { 'content-type': 'application/json',
      ...(token && { authorization: 'Bearer ' + token }) }, ...(data && { body: JSON.stringify(data) }) });
    const body = await response.json();
    assert.equal(response.status, status, path + ' ' + JSON.stringify(body));
    return body;
  };
  const path = '/v1/staff/promotions';
  const { id: parent } = await call('/v1/staff/categories', 'POST', { name: 'Moto Test' }, 201);
  const { id: child } = await call('/v1/staff/categories', 'POST', { name: 'Căști Test', parentId: parent }, 201);
  const { id: brand } = await call('/v1/staff/product-brands', 'POST', { name: 'Marcă test' }, 201);
  const { id: otherBrand } = await call('/v1/staff/product-brands', 'POST', { name: 'Altă marcă' }, 201);
  const { id: customer } = await call('/v1/staff/customers', 'POST', { name: 'Customer Test', email: 'customer@example.test' }, 201);
  const { id: partner } = await call(path + '/partners', 'POST', { name: 'Partner Test', kind: 'club' }, 201);
  const { id: product } = await call('/v1/staff/products', 'POST', { name: 'Cască Test', categoryId: child }, 201);
  const { id: otherProduct } = await call('/v1/staff/products', 'POST', { name: 'Geacă Test', categoryId: child }, 201);
  const addVariant = async (owner, sku, price) => {
    const { id } = await call('/v1/staff/products/' + owner + '/variants', 'POST', { sku, label: sku, attributes: {} }, 201);
    await call('/v1/staff/pricing/variants/' + id + '/history', 'POST', { currency: 'RON', amountMinor: price }, 201);
    return id;
  };
  const helmet = await addVariant(product, 'HELMET', '10001');
  const excludedSize = await addVariant(product, 'HELMET-XL', '11000');
  const jacket = await addVariant(otherProduct, 'JACKET', '8000');
  await db.query('UPDATE products SET brand_id=$2, published_at=clock_timestamp() WHERE id=$1', [product, brand]);
  await db.query('UPDATE products SET brand_id=$2, published_at=clock_timestamp() WHERE id=$1', [otherProduct, otherBrand]);
  const policies = scope => ({ scope, allowCode: true, allowPublicPromotion: true, approvalReference: 'TEST' });
  await call(path + '/policies', 'POST', { ...policies('brand'), targetId: brand }, 201);
  await call(path + '/policies', 'POST', { ...policies('brand'), targetId: otherBrand }, 201);
  const original = { currency: 'RON', lines: [{ variantId: helmet, quantity: 1 }, { variantId: jacket, quantity: 1 }] };
  const quote = (code, cart = original, status) => call('/v1/public/cart/calculate', 'POST', { ...cart, code }, status ?? 200, '');
  const campaign = async (configuration = {}, code = 'STANDARD' + randomUUID().slice(0, 6), codeOptions = {}, state = 'active') => {
    const created = await call(path + '/campaigns', 'POST', { name: 'Fixture', configuration: {
      currency: 'RON', discount: { type: 'percentage', basisPoints: 1000 }, maxRedemptions: null, customerMode: 'any',
      allowPublicPromotion: false, commercialApprovalReference: 'REVIEW-TEST', targets: [], ...configuration,
    } }, 201);
    const codes = await call(path + '/campaigns/' + created.id + '/codes', 'POST', { code, maxRedemptions: null, ...codeOptions }, 201);
    const latest = state ? await call(path + '/campaigns/' + created.id + '/state', 'PATCH', { state, expectedVersion: created.version }) : created;
    return { id: latest.id, version: latest.version, code: codes.code };
  };

  await t.test('Showroom vehicles are rejected by the retail cart while retail SKUs remain eligible', async () => {
    const manufacturer = await call('/v1/staff/manufacturers','POST',{name:'Vehicle fixture'},201);
    const model = await call('/v1/staff/vehicles','POST',{manufacturerId:manufacturer.id,model:'Retail boundary fixture',universe:'moto'},201);
    const configuration = await call('/v1/staff/vehicles/'+model.id+'/variants','POST',{
      code:'showroom-fixture',label:'Standard',modelYear:2026,specifications:{},saleMode:'quote_required',
    },201);
    const linked = await call('/v1/staff/products','POST',{name:'Showroom vehicle retail alias',categoryId:child},201);
    const linkedSku = await addVariant(linked.id,'VEHICLE-SKU','1899000');
    await db.query('UPDATE products SET published_at=clock_timestamp() WHERE id=$1',[linked.id]);
    await db.query("INSERT INTO frontend_demo_collections(name,audience,sources) VALUES ('vehicle-listings','public','[]'), ('products','public','[]')");
    await db.query(`INSERT INTO frontend_demo_records(collection,source_key,source_file,ordinal,payload,canonical_id)
      VALUES ('vehicle-listings','vehicle','fixture',0,'{}',$1), ('products','alias','fixture',0,'{}',$2)`,[model.id,linked.id]);
    await db.query(`INSERT INTO frontend_demo_links(from_collection,from_key,relationship,to_collection,to_key)
      VALUES ('vehicle-listings','vehicle','shop-product','products','alias')`);
    for (const variantId of [configuration.id,linkedSku]) {
      const rejection = await quote(undefined,{currency:'RON',lines:[{variantId,quantity:1}]},400);
      assert.match(rejection.message,/basket line is unavailable/);
    }
    assert.equal((await quote(undefined)).outcome,'no_code');
  });

  await t.test('mixed basket uses canonical scopes and leaves catalogue prices untouched', async () => {
    const promotion = await campaign({ targets: [
      { mode: 'include', kind: 'brand', id: brand },
      { mode: 'include', kind: 'category', id: parent, descendants: true },
      { mode: 'include', kind: 'product', id: product },
      { mode: 'exclude', kind: 'variant', id: excludedSize },
    ] }, 'HELMET10');
    const result = await quote('helmet10', { ...original, lines: [...original.lines, { variantId: excludedSize, quantity: 1 }] });
    assert.equal(result.outcome, 'accepted');
    assert.deepEqual(result.lines.map(item => item.discountMinor), ['1000', '0', '0']);
    assert.equal(result.merchandiseTotalMinor, '28001');
    assert.equal((await quote()).subtotalMinor, '18001');
    assert.equal((await quote('one-invalid-code')).outcome, 'invalid_code');
    assert.equal((await quote(promotion.code, { ...original, lines: [{ variantId: helmet, quantity: 2 }] })).discountMinor, '2000');
    assert.equal((await quote(promotion.code, { ...original, discountMinor: '9000' }, 400)).statusCode, 400);
    const catalogue = await call('/v1/public/products/' + product);
    assert.equal(catalogue.filterFacts.priceMinor, '10001');
  });

  await t.test('fixed cap, minimums, validity boundaries and lifecycle authorization', async () => {
    const promo = await campaign({ discount: { type: 'fixed', amountMinor: '1001' }, maximumDiscountMinor: '501',
      minimumBasketMinor: '17000', minimumEligibleQuantity: 2 });
    assert.equal((await quote(promo.code)).discountMinor, '501');
    assert.equal((await quote(promo.code, { ...original, lines: [original.lines[0]] })).outcome, 'minimum_not_reached');
    const future = await campaign({ startsAt: new Date(Date.now() + 3_600_000).toISOString() }, undefined, {}, 'scheduled');
    assert.equal((await quote(future.code)).outcome, 'not_started');
    const expired = await campaign({}, undefined, { endsAt: new Date(Date.now() - 60_000).toISOString() });
    assert.equal((await quote(expired.code)).outcome, 'expired');
    await call(path + '/campaigns/' + promo.id + '/state', 'PATCH', { state: 'paused', expectedVersion: promo.version }, 403, viewer);
    await call(path + '/campaigns/' + promo.id + '/state', 'PATCH', { state: 'paused', expectedVersion: promo.version });
    assert.equal((await quote(promo.code)).outcome, 'unavailable');
  });

  await t.test('stacking, policy caps, conflicting policy and missing costs fail closed', async () => {
    const single = { ...original, lines: [original.lines[0]] };
    const pricePath = '/v1/staff/pricing/variants/' + helmet + '/history';
    await call(pricePath, 'POST', { currency: 'RON', amountMinor: '10000', compareAtMinor: '12000' }, 201);
    const noStack = await campaign();
    assert.equal((await quote(noStack.code, single)).outcome, 'public_promotion_conflict');
    const stack = await campaign({ allowPublicPromotion: true });
    assert.equal((await quote(stack.code, single)).discountMinor, '1000');
    const policy = await call(path + '/policies', 'POST', { ...policies('variant'), targetId: helmet, maximumBasisPoints: 200 }, 201);
    assert.equal((await quote(stack.code, single)).discountMinor, '200');
    await call(path + '/policies/' + policy.id, 'PATCH', { allowCode: false, allowPublicPromotion: true, approvalReference: 'TEST',
      expectedVersion: policy.version });
    assert.equal((await quote(stack.code, single)).outcome, 'no_eligible_products');
    const menu = await call(path + '/policies');
    const { version } = menu.items.find(item => item.id === policy.id);
    await call(path + '/policies/' + policy.id, 'PATCH', { allowCode: true, allowPublicPromotion: true, approvalReference: 'TEST',
      expectedVersion: version, minimumGrossMarginBasisPoints: 2000 });
    assert.equal((await quote(stack.code, single)).outcome, 'no_eligible_products');
    await call(path + '/policies/' + policy.id, 'PATCH', { allowCode: true, allowPublicPromotion: true, approvalReference: 'TEST',
      expectedVersion: version + 1 });
    await call(pricePath, 'POST', { currency: 'RON', amountMinor: '10001' }, 201);
  });

  await t.test('verified customer, single-use, safe simulation and campaign/partner reporting', async () => {
    const privateCode = await campaign({ perCustomer: 1 }, undefined, { code: undefined, maxRedemptions: 1, customerId: customer, partnerId: partner });
    assert.equal((await quote(privateCode.code)).outcome, 'invalid_code');
    const capped = await campaign({ perCustomer: 1 });
    assert.equal((await quote(capped.code)).outcome, 'customer_not_eligible');
    const simulate = { ...original, code: privateCode.code, customerId: customer };
    assert.equal((await call(path + '/simulate', 'POST', simulate)).outcome, 'accepted');
    assert.equal((await call(path + '/campaigns/' + privateCode.id + '/report')).reserved, 0);
    const checkout = app.get(PromotionCheckout);
    const quotes = app.get(PromotionQuotes);
    const cart = { ...original, code: privateCode.code };
    const accepted = await quotes.quote(cart, customer);
    const input = { cart, verifiedCustomerId: customer, checkoutKey: randomUUID(), acceptedCalculationId: accepted.calculationId };
    const initial = await checkout.reserve(input);
    const reservation = initial.reservation;
    assert.equal(reservation.status, 'reserved');
    assert.deepEqual(await checkout.reserve(input), initial);
    await assert.rejects(checkout.reserve({ ...input, acceptedCalculationId: 'a'.repeat(64) }), /different confirmation/);
    const orderId = randomUUID();
    await checkout.confirm(reservation.id, orderId);
    assert.equal((await checkout.confirm(reservation.id, orderId)).status, 'confirmed');
    assert.equal((await quotes.quote(cart, customer)).outcome, 'limit_reached');
    const timed = { ...original, code: capped.code };
    const scoped = await quotes.quote(timed, customer);
    const customerHold = await checkout.reserve({ cart: timed, verifiedCustomerId: customer,
      checkoutKey: randomUUID(), acceptedCalculationId: scoped.calculationId });
    await checkout.confirm(customerHold.reservation.id, randomUUID());
    assert.equal((await quotes.quote(timed, customer)).outcome, 'limit_reached');
    const confirmed = await call(path + '/partners/' + partner + '/report');
    assert.equal(confirmed.confirmed, 1);
    assert.equal(confirmed.currencies[0].confirmedDiscountMinor, accepted.discountMinor);
    const audit = await db.query("SELECT action,source,actor_id FROM audit_events WHERE resource_id=$1 ORDER BY recorded_at", [reservation.id]);
    assert.deepEqual(audit.rows.map(event => event.action).sort(),
      ['promotions.attribution.record', 'promotions.redemption.confirm', 'promotions.redemption.reserve']);
    const history = await call(path + '/campaigns/' + privateCode.id + '/history');
    assert(history.items.some(event => event.action === 'promotions.redemption.confirm' && event.actorId === null));
    await call(path + '/campaigns/' + privateCode.id + '/history', 'GET', undefined, 403, viewer);
    assert(audit.rows.every(event => event.source === 'checkout' && event.actor_id === null));
  });

  await t.test('revalidation, racing reservations, payment failure, cancellation and expired holds', async () => {
    const promo = await campaign({ maxRedemptions: 1 });
    const checkout = app.get(PromotionCheckout);
    const cart = { ...original, code: promo.code };
    const old = await quote(promo.code);
    const jacketPrice = '/v1/staff/pricing/variants/' + jacket + '/history';
    await call(jacketPrice, 'POST', { currency: 'RON', amountMinor: '8100' }, 201);
    const request = (calculationId) => ({ cart, checkoutKey: randomUUID(), acceptedCalculationId: calculationId });
    assert.equal((await checkout.reserve(request(old.calculationId))).kind, 'reconfirm');
    const current = await quote(promo.code);
    const attempts = await Promise.all([checkout.reserve(request(current.calculationId)), checkout.reserve(request(current.calculationId))]);
    const held = attempts.find(attempt => attempt.kind === 'reservation');
    const rejected = attempts.find(attempt => attempt.kind === 'reconfirm');
    assert(held);
    assert.equal(rejected.quote.outcome, 'limit_reached');
    assert.equal((await checkout.release(held.reservation.id, 'payment_failed')).status, 'released');
    const next = await checkout.reserve(request(current.calculationId));
    assert.equal((await checkout.release(next.reservation.id, 'cancelled')).status, 'released');
    const expired = await checkout.reserve(request(current.calculationId));
    await db.query("UPDATE promotion_redemptions SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1", [expired.reservation.id]);
    await assert.rejects(checkout.confirm(expired.reservation.id, randomUUID()), /expired/);
    const final = await checkout.reserve(request(current.calculationId));
    assert.equal((await checkout.confirm(final.reservation.id, randomUUID())).status, 'confirmed');
    await assert.rejects(checkout.release(final.reservation.id, 'cancelled'), /settled/);
    assert.equal((await call(path + '/campaigns/' + promo.id + '/report')).released, 3);
  });

  await t.test('OpenAPI exposes the public and staff contracts', async () => {
    const openapi = await call('/openapi.json');
    assert(openapi.paths['/v1/public/cart/calculate'].post.responses['429']);
    assert(openapi.paths[path + '/campaigns/{id}/codes/{codeId}'].patch.parameters.some(parameter => parameter.name === 'codeId'));
    assert.equal(openapi.paths[path + '/simulate'].post.security[0].staffSession.length, 0);
  });
});
