const { readdirSync, readFileSync, realpathSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { extname, join, relative } = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = realpathSync(join(__dirname, '../../../web'));
const source = name => join(root, name);
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const jsonValue = value => JSON.parse(JSON.stringify(value, (_, item) => item instanceof Set ? [...item] : item));
const sorted = list => list.sort((a, b) => a < b ? -1 : a > b ? 1 : 0);

function files(path) {
  return sorted(readdirSync(path, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? files(join(path, entry.name)) : entry.isFile() ? [join(path, entry.name)] : [],
  ));
}

const localDeclarations = {
  'app/descopera/[slug]/page.tsx': ['entries'],
  'components/hero.tsx': ['slides'],
  'components/shop/catalogue-page.tsx': ['buildFacets'],
  'components/service/landing.tsx': ['benefits', 'steps'],
  'components/vehicles/manufacturer-universe-selector.tsx': ['photos'],
};

async function loadFrontend(run) {
  const extensions = ['.ts', '.tsx', '.css'];
  const previous = new Map(extensions.map(ext => [ext, Module._extensions[ext]]));
  const cached = new Set(Object.keys(require.cache));
  for (const ext of extensions) {
    Module._extensions[ext] = (module, filename) => {
      if (!filename.startsWith(root + '/') || filename.includes('/node_modules/')) {
        const loader = previous.get(ext);
        if (!loader) throw new Error('Unsupported import from ' + filename);
        return loader(module, filename);
      }
      if (ext === '.css') return;
      let text = readFileSync(filename, 'utf8');
      const exports = localDeclarations[relative(root, filename)];
      if (exports) text += '\nexport { ' + exports.join(', ') + ' };\n';
      const compiled = ts.transpileModule(text, {
        fileName: filename,
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
      });
      module._compile(compiled.outputText, filename);
    };
  }
  try {
    return await run(name => require(source(name)));
  } finally {
    for (const [ext, loader] of previous) {
      if (loader) Module._extensions[ext] = loader;
      else delete Module._extensions[ext];
    }
    for (const key of Object.keys(require.cache)) {
      if (!cached.has(key) && key.startsWith(root + '/')) delete require.cache[key];
    }
  }
}

const configurationModules = [
  'about', 'account-navigation', 'adventure', 'business', 'club/content', 'club/data', 'club/navigation',
  'editorial/discovery', 'editorial/previews', 'editorial/types', 'garage/data', 'garage/navigation',
  'home', 'kit/config', 'kit/state', 'marine-activities', 'navigation-menus', 'repository-editorial',
  'search', 'service/config', 'shop/catalogue-data', 'shop/catalogue-query', 'shop/repository', 'shop/store', 'shop/types',
  'universe-landing', 'vehicles/config', 'vehicles/currency', 'vehicles/detail-data', 'vehicles/directory',
  'vehicles/manufacturers', 'vehicles/query',
];
const privateModules = new Set(['account-navigation', 'garage/data', 'garage/navigation']);
const presentationFields = new Set([
  'alt', 'aria-label', 'description', 'eyebrow', 'file', 'href', 'image', 'label',
  'placeholder', 'src', 'subtitle', 'summary', 'text', 'title', 'name', 'caption', 'badge', 'cta', 'address', 'tagline',
]);

function cmsFragments(file, text) {
  const ast = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const fragments = [];
  function visit(node) {
    const start = node.getStart(ast);
    const parent = node.parent;
    let kind;
    let value;
    if (ts.isJsxText(node) && node.getText(ast).trim()) {
      kind = 'text';
      value = node.getText(ast);
    } else if (ts.isStringLiteralLike(node) && parent && !ts.isImportDeclaration(parent)) {
      const property = (ts.isPropertyAssignment(parent) || ts.isJsxAttribute(parent)) && parent.name.getText(ast);
      const jsxExpression = ts.isJsxExpression(parent) && (ts.isJsxElement(parent.parent) || ts.isJsxFragment(parent.parent));
      const cssClass = ts.isJsxAttribute(parent) && property === 'className';
      if (jsxExpression || presentationFields.has(property)
        || (!cssClass && /\.(?:avif|gif|gpx|jpe?g|png|svg|webp|pdf)(?:[?#]|$)/i.test(node.text))
        || (ts.isVariableDeclaration(parent) && presentationFields.has(parent.name.getText(ast)))) {
        kind = property || 'literal';
        value = node.text;
      }
    }
    if (kind) fragments.push({ kind, value, start, line: ast.getLineAndCharacterOfPosition(start).line + 1 });
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return fragments;
}

function findServiceFallback(file) {
  const ast = ts.createSourceFile(file, readFileSync(source(file), 'utf8'), ts.ScriptTarget.Latest, true);
  let record;
  function visit(node) {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(ast) === 'option') {
      const value = node.openingElement.attributes.properties.find(attribute =>
        ts.isJsxAttribute(attribute) && attribute.name.getText(ast) === 'value'
        && attribute.initializer && ts.isStringLiteral(attribute.initializer));
      if (value?.initializer.text === 'alta') {
        record = { id: value.initializer.text, title: node.children.map(child => child.getText(ast)).join('') };
      }
    }
    if (!record) ts.forEachChild(node, visit);
  }
  visit(ast);
  if (!record) throw new Error('The service form fallback changed. Reconcile the source category mapping.');
  return record;
}

function extract() {
  return loadFrontend(async load => {
    const groups = {};
    const records = [];
    const add = (collection, file, rows, key, audience = 'public') => {
      if (!groups[collection]) groups[collection] = { audience, sources: [], count: 0 };
      if (groups[collection].audience !== audience) throw new Error('Inconsistent visibility for ' + collection);
      if (!groups[collection].sources.includes(file)) groups[collection].sources.push(file);
      const keys = new Set(records.filter(row => row.collection === collection).map(row => row.key));
      rows.forEach((value, index) => {
        const id = String(key(value, index));
        if (!id.trim() || id === 'undefined' || keys.has(id)) {
          throw new Error('Invalid or duplicate source identity in ' + collection + ': ' + id);
        }
        keys.add(id);
        records.push({ collection, key: id, source: file, ordinal: groups[collection].count++, payload: jsonValue(value) });
      });
    };
    const slug = value => value.slug;
    const id = value => value.id;
    const vehicles = load('lib/vehicles/data.ts').vehicleRepository;
    const catalogue = load('lib/shop/repository.ts').catalogueRepository;
    const editorial = load('lib/repository-editorial.ts').editorialRepository;
    const vehicleFile = 'lib/vehicles/data.ts';
    const productFile = 'lib/shop/repository.ts';
    const shopConfig = load('lib/shop/catalogue-data.ts');
    add('manufacturers', vehicleFile, vehicles.brands(), id);
    add('vehicles', vehicleFile, vehicles.definitions(), value => value.universe + '/' + value.id);
    add('vehicle-listings', vehicleFile, vehicles.all().map(({ definition, listing }) => ({ universe: definition.universe, listing })), value => value.universe + '/' + value.listing.id);
    add('vehicle-variants', vehicleFile, vehicles.all().flatMap(({ definition, listing }) =>
      listing.variants.map(variant => ({ universe: definition.universe, listingId: listing.id, definitionId: listing.definitionId, variant }))), value => value.universe + '/' + value.variant.id);
    add('products', productFile, catalogue.all(), id);
    add('product-variants', productFile, catalogue.all().flatMap(product =>
      product.variants.map(variant => ({ productId: product.id, variant }))), value => value.productId + '/' + value.variant.id);
    add('product-compatibility', productFile, catalogue.all().flatMap(product => product.compatibility.map((rule, index) =>
      ({ productId: product.id, index, rule }))), value => value.productId + '/' + value.index);
    add('product-reviews', productFile, catalogue.all().flatMap(product => product.reviews.map(review =>
      ({ productId: product.id, review }))), value => value.productId + '/' + value.review.id);
    add('product-questions', productFile, catalogue.all().flatMap(product => product.questions.map(question =>
      ({ productId: product.id, question }))), value => value.productId + '/' + value.question.id);
    add('product-brands', 'lib/shop/catalogue-data.ts', shopConfig.shopBrands, id);
    add('product-categories', 'lib/shop/catalogue-data.ts', shopConfig.shopCategories, id);
    add('articles', 'lib/repository-editorial.ts', editorial.all(), slug);
    add('adventure-routes', 'lib/adventure-routes.ts', editorial.destinations(), slug);
    add('adventure-events', 'lib/editorial/discovery.ts', load('lib/editorial/discovery.ts').demoEvents, slug);
    const adventure = load('lib/adventure.ts');
    add('adventure-universes', 'lib/adventure.ts', adventure.universes, slug);
    add('adventure-seasons', 'lib/adventure.ts', adventure.adventureSeasons, slug);
    add('universe-landings', 'lib/universe-landing.ts', load('lib/universe-landing.ts').universeLandings, id);
    add('service-categories', 'lib/service/config.ts', load('lib/service/config.ts').serviceCategories, id);
    const serviceForm = 'components/service/request-form.tsx';
    add('service-categories', serviceForm, [findServiceFallback(serviceForm)], id);
    add('store-locations', 'lib/business.ts', load('lib/business.ts').stores, slug);
    const club = load('lib/club/data.ts');
    add('club-earning-rules', 'lib/club/data.ts', club.earningRules, id);
    add('club-rewards', 'lib/club/data.ts', club.rewards, id);
    add('club-achievements', 'lib/club/data.ts', club.achievements, id);
    const kit = load('lib/kit/config.ts');
    add('kit-templates', 'lib/kit/config.ts', Object.entries(kit.kitTemplates).map(([universe, slots]) => ({ universe, slots })), value => value.universe);
    add('kit-defaults', 'lib/kit/state.ts', adventure.universes.map(({ slug }) => load('lib/kit/state.ts').defaultConfig(slug)), value => value.universe);
    const garage = load('lib/garage/data.ts').demoGarage;
    for (const [name, items] of Object.entries(garage)) add('garage-' + name, 'lib/garage/data.ts', items, id, 'staff');
    const discovery = 'app/descopera/[slug]/page.tsx';
    // Use index-qualified keys when the UI intentionally resolves duplicate legacy slugs by first match.
    const discoveryPage = load(discovery);
    add('discovery-pages', discovery, discoveryPage.entries, (entry, index) => entry.slug + '/' + index);
    const slugs = new Set(discoveryPage.generateStaticParams().map(({ slug }) => slug));
    const discoverSource = readFileSync(source(discovery), 'utf8');
    for (const match of discoverSource.matchAll(/slug === "([^"]+)"/g)) slugs.add(match[1]);
    const discoveryRoutes = await Promise.all([...slugs].map(async slug => {
      const path = '/descopera/' + slug;
      try {
        await discoveryPage.default({ params: Promise.resolve({ slug }), searchParams: Promise.resolve({}) });
        return { path, slug };
      } catch (error) {
        const match = /^NEXT_REDIRECT;[^;]+;(.*);(\d+);$/.exec(error.digest);
        if (!match) throw error;
        return { path, slug, redirectTo: match[1], statusCode: Number(match[2]) };
      }
    }));
    add('discovery-routes', discovery, discoveryRoutes, row => row.path);

    const { vehicleBrandPath, vehicleModelPath } = load('lib/vehicles/config.ts');
    const vehicleRoutes = new Map(vehicles.all().map(({ definition, brand }) =>
      [vehicleModelPath(brand.slug, definition.slug), { brand: brand.slug, model: definition.slug }]));
    vehicleRoutes.set(vehicleModelPath('suzuki', 'v-strom-800de'), { brand: 'suzuki', model: 'v-strom-800de' });
    add('vehicle-routes', vehicleFile, [...vehicleRoutes].map(([path, { brand, model }]) => {
      const { definition } = vehicles.byPath(brand, model);
      return { path, vehicleKey: definition.universe + '/' + definition.id };
    }), row => row.path);
    add('manufacturer-routes', vehicleFile, vehicles.brands().map(brand => ({ path: vehicleBrandPath(brand.slug), manufacturerId: brand.id })), row => row.path);
    const { productHref } = load('lib/shop/types.ts');
    add('product-routes', productFile, catalogue.all().map(product => ({ path: productHref(product.slug), productId: product.id })), row => row.path);
    const { articlePath } = load('lib/editorial/links.ts');
    add('article-routes', 'lib/repository-editorial.ts', editorial.all().map(article => ({ path: articlePath(article.slug), articleId: article.slug })), row => row.path);

    for (const filename of configurationModules) {
      const file = 'lib/' + filename + '.ts';
      const config = Object.entries(load(file)).filter(([, value]) => typeof value !== 'function' && value !== undefined);
      const isPrivate = privateModules.has(filename);
      add(isPrivate ? 'staff-source-config' : 'source-config', file,
        config.map(([name, value]) => ({ name, value })), item => filename + '#' + item.name, isPrivate ? 'staff' : 'public');
    }

    const hero = 'components/hero.tsx';
    add('homepage-hero-slides', hero, load(hero).slides, id);
    for (const file of ['components/service/landing.tsx', 'components/vehicles/manufacturer-universe-selector.tsx']) {
      const values = load(file);
      add('source-config', file, localDeclarations[file].map(name => ({ name, value: values[name] })),
        item => file + '#' + item.name);
    }

    const inventory = ['app', 'components', 'lib'].flatMap(dir => files(source(dir)))
      .filter(path => ['.ts', '.tsx', '.css'].includes(extname(path))).map(path => {
        const file = relative(root, path);
        const bytes = readFileSync(path);
        const text = bytes.toString('utf8');
        const fragments = extname(path) === '.css'
          ? [...text.matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(match => ({ kind: 'url', value: match[2], start: match.index }))
          : cmsFragments(file, text);
        if (fragments.length) {
          const privateCopy = /(?:^|\/)(cont|account|my-garage|garage|checkout|comanda-confirmata)(?:\/|\.)/.test(file);
          add(privateCopy ? 'staff-cms-source' : 'cms-source', file, [{ file, fragments }], row => row.file, privateCopy ? 'staff' : 'public');
        }
        return { file, sha256: digest(bytes), contentLiterals: fragments.length };
      });

    const publicMedia = files(source('public')).map(path => {
      const file = relative(source('public'), path);
      const bytes = readFileSync(path);
      return { url: '/' + file, sizeBytes: bytes.length, sha256: digest(bytes) };
    });
    add('media', 'public', publicMedia, item => item.url);
    for (const file of ['ASSETS.md', ...publicMedia.filter(item => /\.md$/i.test(item.url)).map(item => 'public' + item.url)]) {
      add('media-provenance', file, [{ file, markdown: readFileSync(source(file), 'utf8') }], item => item.file, 'staff');
    }
    return { groups, records, inventory };
  });
}

module.exports = { extract, loadFrontend };
if (require.main === module) extract().then(snapshot => {
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify(snapshot));
  else console.log(JSON.stringify(Object.fromEntries(Object.entries(snapshot.groups).map(([name, group]) => [name, group.count])), null, 2));
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
