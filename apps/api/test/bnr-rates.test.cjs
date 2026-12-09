const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseBnrRate } = require('../dist/modules/pricing/bnr-rates');

test('BNR imports the reference date and EUR unit quotation, including on a later calendar day', () => {
  const xml = '<DataSet><Header><Publisher>National Bank of Romania</Publisher></Header><Body><OrigCurrency>RON</OrigCurrency><Cube date="2026-12-04"><Rate currency="EUR">5.1234</Rate></Cube></Body></DataSet>';
  assert.deepEqual(parseBnrRate(xml, '2026-12-06'), { date: '2026-12-04', rate: '5.1234' });
  for (const invalid of [xml.replace('RON', 'USD'), xml.replace('EUR', 'GBP'), xml.replace('5.1234', '0'),
    xml.replace('2026-12-04', '2026-12-07'), xml.replace('currency="EUR"', 'currency="EUR" multiplier="100"'), '<html/>']) {
    assert.throws(() => parseBnrRate(invalid, '2026-12-06'));
  }
});
