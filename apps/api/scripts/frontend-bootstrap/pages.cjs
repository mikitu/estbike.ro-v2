const { readFileSync, existsSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');
const ts = require('typescript');
const { Database } = require('../../dist/core/database');
const { extract } = require('./extract.cjs');
const { indexRecords } = require('./references.cjs');
const { assertBootstrapTarget } = require('./seed.cjs');

const webRoot = resolve(__dirname, '../../../web');

function pageManifest(snapshot) {
  const index = indexRecords(snapshot.records);
  const group = key => [...(index.get(key)?.values() ?? [])];
  const config = key => index.get('source-config')?.get(key)?.payload.value;
  const staffConfig = key => index.get('staff-source-config')?.get(key)?.payload.value;
  const known = new Set(snapshot.inventory.map(item => item.file));
  const pages = new Map();
  const customer = /^\/(?:cont|cos|checkout|comanda-confirmata|favorite|my-garage|build-your-kit\/salvate|vehicule\/(?:favorite|compara))(?:\/|$)/;
  const shop = /^\/(?:echipamente|oferte|cautare|service\/(?:piese-consumabile|outlet))(?:\/|$)/;
  const showroom = /^(?:\/vehicule|\/vehicule\/marca\/[^/]+)$/;
  const directory = '/vehicule/marci';

  function kind(path) {
    if (customer.test(path)) return 'customer-shell';
    if (shop.test(path)) return 'shop';
    if (showroom.test(path)) return 'showroom';
    if (path === directory) return 'directory';
    if (path === '/adventure-hub' || path === '/adventure-hub/articole' || path.startsWith('/adventure-hub/adventure-365')) return 'editorial';
    return 'content';
  }
  function add(path, template, options = {}) {
    if (pages.has(path)) throw new Error('Duplicate website path: ' + path);
    pages.set(path, { path, template, kind: options.redirectTo ? 'redirect' : kind(path), ...options, bindings: [] });
  }
  function bind(page, section, row) {
    if (row && snapshot.groups[row.collection].audience === 'public'
      && !page.bindings.some(item => item.section === section && item.collection === row.collection && item.key === row.key)) {
      page.bindings.push({ section, collection: row.collection, key: row.key });
    }
  }
  function bindGroup(page, section, collection, predicate = () => true) {
    for (const row of group(collection)) if (predicate(row.payload)) bind(page, section, row);
  }
  function bindConfig(page, section, keys) {
    for (const key of keys) bind(page, section, index.get('source-config')?.get(key));
  }

  for (const file of known) {
    if (!file.startsWith('app/') || !file.endsWith('/page.tsx')) continue;
    const path = '/' + file.slice(4, -'/page.tsx'.length);
    if (!path.includes('[')) add(path, file, path === '/adventure-map'
      ? { redirectTo: '/descopera/adventure-map', data: { statusCode: 307 } } : {});
  }
  for (const { key } of group('product-categories')) add('/echipamente/' + key, 'app/echipamente/[category]/page.tsx', { data: { category: key } });
  for (const { payload } of group('product-routes')) add(payload.path, 'app/produse/[slug]/page.tsx', { data: { primary: ['products', payload.productId] } });
  for (const { payload } of group('vehicle-routes')) add(payload.path, 'app/vehicule/[brandSlug]/[modelSlug]/page.tsx', { data: { primary: ['vehicles', payload.vehicleKey] } });
  for (const { payload } of group('manufacturer-routes')) add(payload.path, 'app/vehicule/marca/[brandSlug]/page.tsx', { data: { brand: payload.manufacturerId, primary: ['manufacturers', payload.manufacturerId] } });
  for (const { payload } of group('article-routes')) add(payload.path, 'app/adventure-hub/articole/[slug]/page.tsx', { data: { primary: ['articles', payload.articleId] } });
  const discovery = group('discovery-pages');
  for (const { payload } of group('discovery-routes')) {
    const entry = discovery.find(row => row.payload.slug === payload.slug);
    add(payload.path, 'app/descopera/[slug]/page.tsx', { redirectTo: payload.redirectTo,
      data: { ...(entry && { primary: ['discovery-pages', entry.key] }), ...(payload.statusCode && { statusCode: payload.statusCode }) } });
  }
  for (const { key } of group('adventure-seasons')) add('/adventure-hub/adventure-365/' + key, 'app/adventure-hub/adventure-365/[season]/page.tsx', { data: { season: key } });
  for (const { slug } of config('service/config#serviceSections')) add('/service/' + slug, 'app/service/[section]/page.tsx');
  for (const section of Object.keys(config('club/navigation#clubSections'))) add('/adventure-club/' + section, 'app/adventure-club/[section]/page.tsx');
  for (const section of Object.keys(staffConfig('garage/navigation#garagePages'))) add('/my-garage/' + section, 'app/my-garage/[...segments]/page.tsx');
  add('/my-garage/vehicule/adauga', 'app/my-garage/[...segments]/page.tsx');
  add('/my-garage/vehicule/[id]', 'app/my-garage/[...segments]/page.tsx');
  add('/my-garage/vehicule/[id]/editare', 'app/my-garage/[...segments]/page.tsx');
  add('/comanda-confirmata/[orderId]', 'app/comanda-confirmata/[orderId]/page.tsx');

  const cms = index.get('cms-source');
  const resolveImport = (file, specifier) => {
    if (!specifier.startsWith('.')) return undefined;
    const base = resolve(webRoot, dirname(file), specifier);
    return [base, base + '.ts', base + '.tsx', join(base, 'index.ts'), join(base, 'index.tsx')]
      .map(file => file.slice(webRoot.length + 1)).find(file => known.has(file));
  };
  const dependencyCache = new Map();
  function dependencies(file, visited = new Set()) {
    if (visited.has(file) || !known.has(file)) return visited;
    visited.add(file);
    if (!dependencyCache.has(file)) {
      const imports = ts.preProcessFile(readFileSync(join(webRoot, file), 'utf8'), true, true).importedFiles;
      dependencyCache.set(file, imports.map(item => resolveImport(file, item.fileName)).filter(Boolean));
    }
    for (const child of dependencyCache.get(file)) dependencies(child, visited);
    return visited;
  }

  for (const page of pages.values()) {
    if (!existsSync(join(webRoot, page.template))) throw new Error('Missing Next.js route ' + page.template);
    if (page.kind === 'redirect') continue;
    const primary = page.data?.primary;
    if (primary) {
      const record = index.get(primary[0])?.get(primary[1]);
      if (!record) throw new Error('Missing page record ' + page.path);
      bind(page, 'detail', record);
      if (primary[0] === 'vehicles') {
        bindGroup(page, 'vehicle-listing', 'vehicle-listings', item => item.universe + '/' + item.listing.definitionId === primary[1]);
        bind(page, 'manufacturer', index.get('manufacturers')?.get(record.payload.brandId));
      }
      if (primary[0] === 'products') {
        bind(page, 'product-category', index.get('product-categories')?.get(record.payload.categoryId));
        bind(page, 'product-brand', index.get('product-brands')?.get(record.payload.brandId));
      }
      if (primary[0] === 'manufacturers') bindConfig(page, 'manufacturer-content', ['vehicles/manufacturers#manufacturerContent']);
    }
    bind(page, 'category', index.get('product-categories')?.get(page.data?.category));
    bind(page, 'season', index.get('adventure-seasons')?.get(page.data?.season));
    bind(page, 'universe', index.get('universe-landings')?.get(page.path.slice(1)));
    for (const component of dependencies(page.template)) {
      if (component.startsWith('app/') || component.startsWith('components/')) bind(page, 'presentation', cms.get(component));
    }
    for (const component of ['app/layout.tsx', 'components/header.tsx', 'components/footer.tsx']) bind(page, 'site-chrome', cms.get(component));
    if (page.path === '/') {
      for (const collection of ['homepage-hero-slides','adventure-universes','adventure-seasons','store-locations']) bindGroup(page, 'homepage', collection);
      bindConfig(page,'homepage', ['home#products', 'home#articles', 'home#features','home#navigation']);
      bindGroup(page, 'featured-vehicles', 'vehicle-listings', item => item.listing.featuredRank !== undefined);
    }
    if (page.path === '/despre-noi') bindConfig(page, 'about', ['about#aboutContent','about#aboutGallery','business#businessContact']);
    if (page.path.startsWith('/service')) {
      bindGroup(page, 'service-categories', 'service-categories');
      bindGroup(page, 'store-locations', 'store-locations');
      bindConfig(page, 'service-settings', ['service/config#serviceSections','service/config#serviceVehicles',
        'service/config#serviceUniverses','business#businessContact','components/service/landing.tsx#benefits','components/service/landing.tsx#steps']);
    }
    if (page.path.startsWith('/build-your-kit')) {
      bindGroup(page, 'kit-templates', 'kit-templates');
      bindGroup(page, 'kit-defaults', 'kit-defaults');
      bindConfig(page, 'kit-settings', group('source-config').filter(row => row.key.startsWith('kit/')).map(row => row.key));
    }
    if (page.path.startsWith('/adventure-club')) {
      for (const collection of ['club-earning-rules','club-rewards','club-achievements','adventure-events']) bindGroup(page, 'club', collection);
      bindConfig(page, 'club-settings', group('source-config').filter(row => row.key.startsWith('club/')).map(row => row.key));
    }
    if (page.path === '/adventure-hub/adventure-365') bindGroup(page, 'seasons', 'adventure-seasons');
    if (page.path === '/descopera/adventure-map') bindGroup(page, 'destinations', 'adventure-routes');
    if (page.path === '/evenimente') bindGroup(page, 'events', 'adventure-events');
    if (page.path === '/checkout') bindConfig(page, 'checkout-settings', ['shop/store#deliveryOptions','shop/store#paymentOptions']);
  }
  return [...pages.values()];
}

async function seedPages() {
  const name = assertBootstrapTarget();
  const snapshot = await extract();
  const pages = pageManifest(snapshot);
  const db = await Database.create();
  try {
    await db.transaction(async connection => {
      const { rows: [target] } = await connection.query("SELECT current_database() AS name, host(inet_server_addr()) AS address, pg_is_in_recovery() AS recovery");
      if (target.name !== name || !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(target.address) || target.recovery) throw new Error('Unexpected PostgreSQL target.');
      await connection.query("SELECT pg_advisory_xact_lock(hashtext('estbike-frontend-bootstrap'))");
      const all = new Set(pages.map(page => page.path));
      const { rows } = await connection.query('SELECT path FROM website_demo_pages');
      if (rows.some(row => !all.has(row.path))) throw new Error('Existing page paths were removed from source. Reconcile them explicitly.');
      const metadata = pages.map(page => ({ path: page.path, template: page.template, page_kind: page.kind,
        redirect_to: page.redirectTo ?? null, page_data: page.data ?? {} }));
      await connection.query(
        `INSERT INTO website_demo_pages (path,template,page_kind,redirect_to,page_data)
         SELECT path,template,page_kind,redirect_to,page_data
         FROM jsonb_to_recordset($1::jsonb) AS r(path text,template text,page_kind text,redirect_to text,page_data jsonb)
         ON CONFLICT(path) DO UPDATE SET template=EXCLUDED.template,page_kind=EXCLUDED.page_kind,
           redirect_to=EXCLUDED.redirect_to,page_data=EXCLUDED.page_data`, [JSON.stringify(metadata)],
      );
      await connection.query('DELETE FROM website_demo_bindings');
      const bindings = pages.flatMap(page => page.bindings.map((row, position) => ({
        path: page.path, section: row.section, collection: row.collection, source_key: row.key, position,
      })));
      for (let start = 0; start < bindings.length; start += 500) {
        await connection.query(
          `INSERT INTO website_demo_bindings(path,section,collection,source_key,position)
           SELECT path,section,collection,source_key,position
           FROM jsonb_to_recordset($1::jsonb) AS r(path text,section text,collection text,source_key text,position integer)`,
          [JSON.stringify(bindings.slice(start, start + 500))],
        );
      }
      console.log(JSON.stringify({ database: name, paths: pages.length, bindings: bindings.length }, null, 2));
    });
  } finally {
    await db.onApplicationShutdown();
  }
}

module.exports = { pageManifest };
if (require.main === module) seedPages().catch(error => { console.error(error.message); process.exitCode = 1; });
