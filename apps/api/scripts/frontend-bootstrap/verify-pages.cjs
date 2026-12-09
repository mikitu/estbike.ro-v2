const assert = require('node:assert/strict');
const { extract, loadFrontend } = require('./extract.cjs');
const { pageManifest } = require('./pages.cjs');

const base = new URL(process.env.BOOTSTRAP_API_URL ?? 'http://127.0.0.1:3003');
const clean = value => JSON.parse(JSON.stringify(value));
async function request(path, params = {}) {
  const url = new URL('/v1/public/website/page', base);
  for (const [name, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) if (item !== undefined) url.searchParams.append(name, item);
  }
  url.searchParams.set('path', path);
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  assert.equal(response.status, 200, path + ' ' + JSON.stringify(params));
  return await response.json();
}

async function verify() {
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(base.hostname));
  const manifest = pageManifest(await extract());
  let sections = 0;
  for (let start = 0; start < manifest.length; start += 12) {
    await Promise.all(manifest.slice(start, start + 12).map(async expected => {
      const path = expected.path.replaceAll('[id]', 'page-verification').replaceAll('[orderId]', 'page-verification');
      const result = await request(path);
      assert.equal(result.path, path);
      assert.equal(result.kind, expected.kind, path);
      assert.equal(result.template, expected.template, path);
      assert.equal(result.redirectTo, expected.redirectTo ?? null, path);
      assert.equal(result.sections.length, expected.bindings.length, path);
      assert.ok(result.isDemo);
      assert.ok(!result.sections.some(row => row.collection.startsWith('staff-') || row.collection.startsWith('garage-')), path);
      sections += result.sections.length;
    }));
  }
  let filters = 0;
  await loadFrontend(async load => {
    const repo = load('lib/shop/repository.ts').catalogueRepository;
    const { serviceParts } = load('lib/service/config.ts');
    const { readCatalogueQuery, selectCatalogue, orderCatalogue } = load('lib/shop/catalogue-query.ts');
    const { buildFacets } = load('components/shop/catalogue-page.tsx');
    for (const [path, params, category] of [
      ['/echipamente', {}],
      ['/echipamente/casti', { univers: 'moto', 'pret-max': '800', sort: 'pret-crescator' }, 'casti'],
      ['/echipamente', { univers: ['moto','velo'], brand: ['airoh','trek'], disponibilitate: 'in-stock', pagina: '4' }],
      ['/echipamente', { marime: 'S (55–56 cm)', culoare: 'Negru / Portocaliu' }],
      ['/echipamente', { brand: 'missing-filter', 'pret-min': '10000', 'pret-max': '11000' }],
      ['/oferte', { univers: 'velo', evaluare: '4,2', afisare: 'lista' }],
      ['/service/piese-consumabile', { univers: 'moto', sort: 'noutati' }],
      ['/service/outlet', { 'pret-min': '250' }],
      ['/cautare', { q: 'Airoh', univers: 'moto' }],
    ]) {
      const q = readCatalogueQuery(params, category);
      let eligible = q.search ? repo.search(q.search) : repo.all();
      if (path.startsWith('/service/')) eligible = eligible.filter(item => serviceParts.includes(item.categoryId));
      if (path === '/oferte' || path === '/service/outlet') eligible = eligible.filter(item => item.discountPercentage > 0);
      const results = orderCatalogue(selectCatalogue(eligible, q), q.sort);
      const remote = (await request(path, params)).listing;
      assert.equal(remote.total, results.length, path);
      assert.deepEqual(remote.groups, buildFacets(eligible, q), path);
      const size = q.view === 'list' ? 12 : 8;
      const page = Math.min(q.page, Math.max(1, Math.ceil(results.length / size)));
      assert.deepEqual(remote.items, clean(results.slice((page - 1) * size, page * size)), path);
      if (path === '/cautare') assert.deepEqual(remote.discovery, clean(load('lib/search.ts').globalSearchResults(q.search)));
      filters++;
    }

    const vehicle = load('lib/vehicles/data.ts').vehicleRepository;
    const { parseVehicleQuery, filterVehicles, displacementRange, mainVariant } = load('lib/vehicles/query.ts');
    for (const [path, params, brand] of [
      ['/vehicule', { univers: 'moto', tip: 'scuter' }],
      ['/vehicule', { univers: 'velo', moneda: 'RON', pretMin: '1000', sortare: 'pret-desc', pagina: '2' }],
      ['/vehicule', { univers: 'atv-ssv', marca: 'cfmoto', locatie: 'furnizor', stoc: 'confirm' }],
      ['/vehicule', { univers: 'snow', vedere: 'lista', sortare: 'cilindree' }],
      ['/vehicule/marca/suzuki', { univers: 'moto', cilindree: '401-800' }, vehicle.brand('suzuki')],
      ['/vehicule/marca/polaris', { univers: 'snow', pagina: '99' }, vehicle.brand('polaris')],
    ]) {
      const q = parseVehicleQuery(params, brand);
      const results = filterVehicles(q, true, undefined, brand?.id);
      const remote = (await request(path, params)).listing;
      assert.equal(remote.total, results.length, path);
      const page = Math.min(q.page, Math.max(1, Math.ceil(results.length / 6)));
      assert.deepEqual(remote.items, clean(results.slice((page - 1) * 6, page * 6)), path);
      for (const facet of remote.facets) {
        const eligible = filterVehicles(q, true, facet.key, brand?.id);
        const values = item => {
          if (facet.key === 'marca') return [item.brand.id];
          if (facet.key === 'tip') return [item.definition.typeId];
          if (facet.key === 'segment') return [item.definition.segment];
          if (facet.key === 'stoc') return [mainVariant(item.listing).availability];
          if (facet.key === 'locatie') return mainVariant(item.listing).locationIds;
          if (facet.key === 'an') return [item.definition.year];
          return [brand && facet.key === 'cilindree' ? displacementRange(item.definition.specs.cilindree)
            : String(item.definition.specs[facet.key] ?? '')];
        };
        for (const choice of facet.choices) {
          assert.equal(choice.count, eligible.filter(item => values(item).includes(choice.value)).length, path + ' ' + facet.key);
        }
      }
      filters++;
    }
    const dirParams = { univers: 'atv-ssv', tip: 'atv', sortare: 'modele-desc' };
    const dir = (await request('/vehicule/marci', dirParams)).listing;
    const original = load('lib/vehicles/directory-results.ts').directoryResults(load('lib/vehicles/directory.ts').readDirectoryQuery(dirParams));
    assert.deepEqual(dir.items, clean(original.results));
    assert.deepEqual(dir.counts, original.counts);
    filters++;

    const editorial = { univers: 'moto', sort: 'noi', pagina: '2' };
    const query = load('lib/editorial/query.ts').editorialQuery(editorial);
    const articles = load('lib/repository-editorial.ts').filterArticles(query);
    const articleResponse = (await request('/adventure-hub/articole', editorial)).listing;
    assert.equal(articleResponse.total, articles.length);
    assert.deepEqual(articleResponse.items, clean(articles.slice(12, 24)));
    filters++;
  });
  const redirect = await request('/adventure-map', { univers: 'moto' });
  assert.equal(redirect.redirectTo, '/descopera/adventure-map?univers=moto');
  console.log(JSON.stringify({ verifiedPages: manifest.length, verifiedSections: sections, filterScenarios: filters }, null, 2));
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
