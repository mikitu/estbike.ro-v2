const assert = require('node:assert/strict');
const { test } = require('node:test');
const { stageCsv } = require('../dist/modules/suppliers/import-csv');

const header = 'sku,name,currency,amount_minor,supplier_quantity';

test('checks each CSV header column rather than comparing joined strings', () => {
  assert.throws(() => stageCsv(`"${header}"\nA,Demo,EUR,999,2`, new Map()), /Expected the supplier CSV header/);
});

test('quarantines every duplicate SKU and leaves missing detection independent', () => {
  const previous = new Map([
    ['A', { sku: 'A', name: 'Demo', currency: 'EUR', amountMinor: '1', supplierQuantity: 1 }],
    ['B', { sku: 'B', name: 'Old', currency: 'EUR', amountMinor: '2', supplierQuantity: 2 }],
  ]);
  const staged = stageCsv(`${header}\nA,Demo,EUR,3,1\nA,Duplicate,EUR,4,1\nC,"Demo, new",RON,999999999999999,0`, previous);
  assert.deepEqual(staged.map(row => [row.sku, row.change]),
    [['A', 'invalid'], ['A', 'invalid'], ['C', 'new'], ['B', 'missing']]);
  assert.equal(staged[2].normalized.amountMinor, '999999999999999');
});
