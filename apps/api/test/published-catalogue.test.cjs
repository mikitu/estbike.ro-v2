const test = require('node:test');
const assert = require('node:assert/strict');
const { publishedCatalogue } = require('../dist/modules/website/published-catalogue');

test('unrelated pages and other universes do not query VELO inventory', async () => {
  for (const path of ['/vehicule', '/echipamente', '/echipamente/piese-consumabile']) {
    assert.equal(await publishedCatalogue({}, path, {univers:'moto'}), undefined);
  }
});

test('published detail is read-only and excludes supplier fields', async () => {
  const database = {pool:{query: async (sql, values) => {
    assert.deepEqual(values, ['cube-a']);
    assert.match(sql, /NOT p.is_demo AND p.published_at IS NOT NULL/);
    assert.match(sql, /s.visible_on_website/);
    return {rows:[{id:'a',slug:'cube-a',sku:'A',name:'Cube A',brand:'cube',category:'biciclete',
      published:new Date(),cost:123,variants:[{sku:'A1',size:'XS'}]}]};
  }}};
  const page = await publishedCatalogue(database, '/produse/cube-a', {});
  const item = page.sections[0].payload;
  assert.equal(item.isDemo,false);
  assert.equal(item.publicationStatus,'published');
  assert.equal(item.catalogueOnly,true);
  assert.equal(item.variants[0].availability,'unavailable');
  assert.equal(item.cost,undefined);
  assert.deepEqual(item.sizes,['XS']);
  assert.equal(item.primaryImage,'');
});
