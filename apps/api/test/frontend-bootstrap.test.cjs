const assert = require('node:assert/strict');
const { test } = require('node:test');
const { assertBootstrapTarget, fixtureId } = require('../scripts/frontend-bootstrap/seed.cjs');
const { references } = require('../scripts/frontend-bootstrap/references.cjs');

test('frontend bootstrap requires an explicit isolated development database', () => {
  const DATABASE_URL = 'postgresql://dev@localhost:5432/estbike_local';
  assert.equal(assertBootstrapTarget({ ENVIRONMENT: 'development', DATABASE_URL }), 'estbike_local');
  for (const env of [
    { DATABASE_URL },
    { ENVIRONMENT: 'test', DATABASE_URL },
    { ENVIRONMENT: 'production', DATABASE_URL },
    { ENVIRONMENT: 'development', NODE_ENV: 'production', DATABASE_URL },
    { ENVIRONMENT: 'development', DATABASE_URL: DATABASE_URL.replace('localhost', 'rds.example.test') },
    { ENVIRONMENT: 'development', DATABASE_URL: DATABASE_URL.replace('estbike_local', 'estbike') },
  ]) assert.throws(() => assertBootstrapTarget(env), /Frontend bootstrap requires/);
});

test('canonical demo IDs are stable and qualify a legacy identity by universe', () => {
  const first = fixtureId('vehicles', 'atv-ssv/demo-polaris-trail-140-demo');
  assert.match(first, /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(fixtureId('vehicles', 'atv-ssv/demo-polaris-trail-140-demo'), first);
  assert.notEqual(fixtureId('vehicles', 'snow/demo-polaris-trail-140-demo'), first);
});

test('source compatibility remains evidence when the target is ambiguous', () => {
  const named = { manufacturer: 'Polaris', model: 'Demo', type: 'ATV', year: '2026' };
  const rows = [
    { collection: 'products', key: 'product', payload: {
      slug: 'product', universeIds: [], relatedProductIds: [], complementaryProductIds: [], recommendedProductIds: [],
    } },
    { collection: 'vehicles', key: 'one', payload: named },
    { collection: 'vehicles', key: 'two', payload: named },
    { collection: 'product-compatibility', key: 'product/0', payload: {
      productId: 'product', rule: { manufacturer: 'Polaris', model: 'Demo', vehicleType: 'ATV', year: 2026, isFictional: true },
    } },
  ];
  const report = references(rows);
  assert.equal(report.issues[0].relationship, 'vehicle-definition');
  assert.deepEqual(report.links, [['product-compatibility', 'product/0', 'product', 'products', 'product']]);
});
