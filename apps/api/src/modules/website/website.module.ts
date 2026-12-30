import {manufacturerDocuments} from './manufacturer-documents';
import {finderModels,manufacturerOem} from './manufacturer-oem';
import {publishedExperience} from '../vehicles/manufacturer-experience';
import { publishedCatalogue } from './published-catalogue';
import { publishedManufacturer, publishedShowroomSummary, publishedShowroom, showroomCandidates } from './published-showroom';
import { publicVehicleSaleMode } from '../vehicles/sale-mode';
import { BadRequestException, Controller, Get, Injectable, Module, NotFoundException, Query } from '@nestjs/common';
import type { QueryResultRow } from 'pg';
import { developmentDemoContentEnabled } from '../../core/config';
import { page, pageQuery } from '../../core/commercial';
import { Database } from '../../core/database';
import { validate } from '../../core/validation';
import { directoryListing, editorialListing, first } from './browse';
import { shopListing, vehicleListing } from './listings';
import type { Options, Params, Universe, UniverseId, VehicleBrand, VehicleDefinition, VehicleListing, VehicleEntry } from './models';
import type { ShopProduct } from './shop-types';
import { importedProducts } from './storefront-products';
import type { VehicleContext } from './vehicle-query';

interface PageRow extends QueryResultRow {
  path: string;
  template: string;
  kind: string;
  redirectTo: string | null;
  data: { season?: string; category?: string; brand?: string };
}

const selectPage = 'SELECT path, template, page_kind AS kind, redirect_to AS "redirectTo", page_data AS data FROM website_demo_pages';
const representative = {
  motocicleta: 'universes/moto.webp', scuter: 'vehicles/urban-scooter-demo.webp',
  bicicleta: 'disciplines/velo-gravel.webp', 'e-bike': 'disciplines/velo-e-bike.webp',
  atv: 'disciplines/atv-recreational.webp', ssv: 'disciplines/ssv-utility.webp', utv: 'disciplines/ssv-utility.webp',
  snowmobil: 'disciplines/snow-snowmobile.webp', 'jet-ski': 'disciplines/marine-jet-ski.webp', ambarcatiune: 'disciplines/marine-boats.webp',
};

function publicListing(row: { universe: string; listing: VehicleListing }) {
  const { listing } = row;
  return { ...row, listing: {
    ...listing, mode: publicVehicleSaleMode(listing.mode),
    variants: listing.variants.map(variant => ({
      ...variant, mode: variant.mode === undefined ? undefined : publicVehicleSaleMode(variant.mode),
    })),
  }};
}

function normalizePath(value: unknown) {
  if (typeof value !== 'string' || value.length > 500 || !value.startsWith('/') || value.startsWith('//')
    || /[?#\\%\x00-\x20]/.test(value) || value.split('/').some(segment => segment === '.' || segment === '..')) {
    throw new BadRequestException('Provide a relative website path without a query string');
  }
  return value.replace(/\/+$/, '') || '/';
}

@Injectable()
class Website {
  constructor(private readonly database: Database) {}

  private check() {
    if (!developmentDemoContentEnabled()) throw new NotFoundException('Website bootstrap content unavailable');
  }

  async pages(query: unknown) {
    this.check();
    const pagination = validate(pageQuery, query);
    const { rows } = await this.database.pool.query<PageRow>(
      selectPage + ' ORDER BY path LIMIT $1 OFFSET $2', [pagination.limit + 1, pagination.offset],
    );
    return page(rows, pagination);
  }

  async content(raw: Params) {
    const path = normalizePath(raw.path);
    const { path: _sourcePath, ...params } = raw;
    void _sourcePath;
    if (Object.keys(params).length > 40 || Object.values(params).some(value =>
      Array.isArray(value) ? value.length > 40 || value.some(item => typeof item !== 'string' || item.length > 1800) :
        typeof value !== 'string' || value.length > 1800)) throw new BadRequestException('Invalid website filters');

    const retired = /^\/produse\/((?:cube|orbea)-[a-z0-9-]+)$/.exec(path);
    if (retired) {
      const {rows:[target]} = await this.database.pool.query<{brand:string;model:string}>(`
        SELECT m.slug AS brand,v.slug AS model FROM showroom_product_redirects r
        JOIN vehicles v ON v.id=r.vehicle_id JOIN manufacturers m ON m.id=v.manufacturer_id
        WHERE r.product_slug=$1 AND NOT EXISTS (SELECT FROM products WHERE slug=$1)`,[retired[1]]);
      if (target && (await publishedShowroom(this.database,[target.brand,target.model])).length) {
        return {path,template:'app/produse/[slug]/page.tsx',kind:'showroom',
          redirectTo:'/vehicule/'+target.brand+'/'+target.model,sections:[],listing:null,data:{},isDemo:false};
      }
    }
    const match = /^\/vehicule\/([a-z0-9-]+)\/([a-z0-9-]+)$/.exec(path);
    if (match && match[1] !== 'marca') {
      const [model] = await publishedShowroom(this.database, [match[1],match[2]]);
      if (model) return {
        path,template:'app/vehicule/[brandSlug]/[modelSlug]/page.tsx',kind:'showroom',redirectTo:null,data:{},
        sections:[
          {section:'detail',collection:'vehicles',key:model.definition.id,payload:model.definition},
          {section:'manufacturer',collection:'manufacturers',key:model.brand.id,payload:model.brand},
          {section:'vehicle-listing',collection:'vehicle-listings',key:model.listing.id,payload:{listing:model.listing}},
        ],listing:null,isDemo:false,
      };
    }
    const catalogue = await publishedCatalogue(this.database, path, params);
    if (catalogue) return catalogue;
    if (!developmentDemoContentEnabled() || /^\/vehicule\/marca\/[a-z0-9-]+$/.test(path)) {
      return this.publishedVehicleListing(path,params);
    }
    const template = /^\/comanda-confirmata\/[\w-]+$/.test(path) ? '/comanda-confirmata/[orderId]'
      : /^\/my-garage\/vehicule\/[\w-]+\/editare$/.test(path) ? '/my-garage/vehicule/[id]/editare'
        : /^\/my-garage\/vehicule\/[\w-]+$/.test(path) ? '/my-garage/vehicule/[id]' : null;
    const { rows: [entry] } = await this.database.pool.query<PageRow>(
      selectPage + ' WHERE path = $1 OR path = $2 ORDER BY (path = $1) DESC LIMIT 1', [path, template],
    );
    if (!entry) throw new NotFoundException('Website page not found');

    const { rows: sections } = await this.database.pool.query(
      `SELECT b.section, b.collection, b.source_key AS key,
         CASE WHEN b.section='detail' AND r.collection='vehicles' AND r.canonical_id IS NOT NULL
         THEN r.payload || jsonb_build_object('canonicalId',r.canonical_id) ELSE r.payload END AS payload
       FROM website_demo_bindings b JOIN frontend_demo_records r
         ON r.collection = b.collection AND r.source_key = b.source_key
       JOIN frontend_demo_collections c ON c.name = r.collection AND c.audience = 'public'
       WHERE b.path = $1 ORDER BY b.position`, [entry.path],
    );
    for (const section of sections) {
      if (section.collection === 'vehicle-listings') section.payload = publicListing(section.payload);
    }
    const product = sections.find(section => section.section === 'detail' && section.collection === 'products');
    if (product) {
      const projection = await importedProducts(this.database, [{ key: product.key, payload: product.payload }]);
      product.payload = projection.products[0];
      const displayed = projection.products[0];
      const keys = [...new Set([...(displayed.relatedProductIds ?? []), ...(displayed.complementaryProductIds ?? [])])];
      if (keys.length) {
        const {rows} = await this.database.pool.query("SELECT source_key AS key,payload FROM frontend_demo_records WHERE collection='products' AND source_key=ANY($1)",[keys]);
        const recommendations = await importedProducts(this.database,rows);
        sections.push({ section:'recommendation-products',collection:'products',key:product.key,payload:recommendations.products.map(({id,slug,name,price,averageRating,reviewCount,primaryImage,universeIds,isNew,isBestseller,discountPercentage}) => ({id,slug,name,price,averageRating,reviewCount,primaryImage,universeIds,isNew,isBestseller,discountPercentage})) });
      }
      const brand = sections.find(section => section.section === 'product-brand');
      if (brand && projection.brands[0]) brand.payload = projection.brands[0];
    }
    const listing = await this.listing(entry, params);
    if (entry.redirectTo && ["/adventure-map", "/descopera/adventure-club"].includes(path)) {
      const universe = first(params, 'univers');
      if (universe && ['moto','velo','atv-ssv','snow','marine'].includes(universe)) {
        entry.redirectTo += '?' + new URLSearchParams({ univers: universe });
      }
    }
    return { ...entry, path, sections, listing: listing ?? null, isDemo: true };
  }

  /** Filter lightweight candidates, then load full details only for the requested page. */
  private async publishedVehicleListing(path: string, params: Params) {
    const slug = /^\/vehicule\/marca\/([a-z0-9-]+)$/.exec(path)?.[1];
    if (path !== '/vehicule' && !slug) throw new NotFoundException('Website bootstrap content unavailable');
    const all = await showroomCandidates(this.database, slug);
    const brands = [...new Map(all.map(item => [item.brand.slug,item.brand])).values()];
    // A published profile can precede its first public model.
    const brand = slug ? brands[0] ?? await publishedManufacturer(this.database,slug) : undefined;
    if (slug && !brand) throw new NotFoundException('Manufacturer not found');
    const universes: Universe[] = [
      {slug:'moto', name:'Motociclete', shortName:'Moto'},
      {slug:'velo', name:'Biciclete', shortName:'Velo'},
      {slug:'atv-ssv', name:'ATV și SSV', shortName:'ATV & SSV'},
      {slug:'snow', name:'Snowmobile', shortName:'Snow'},
      {slug:'marine', name:'Ambarcațiuni', shortName:'Marine'},
    ];
    const summary = slug ? await publishedShowroomSummary(this.database)
      : all.map(({definition:{universe,typeId,type,segment}}) => ({universe,typeId,type,segment,count:1}));
    const choices = (select: (item: Pick<VehicleDefinition,'typeId'|'type'|'segment'>) => readonly [string,string]): Record<UniverseId,Options> => {
      const options: Record<UniverseId,Options> = {moto:[],velo:[],'atv-ssv':[],snow:[],marine:[]};
      for (const {slug} of universes) {
        options[slug] = [...new Map(summary.filter(item => item.universe === slug)
          .map(select).filter(([id]) => id))];
      }
      return options;
    };
    const listing = vehicleListing({
      all,brands,universes,
      vehicleTypes:choices(item => [item.typeId,item.type]),
      vehicleSegments:choices(item => [item.segment,item.segment]),
      vehicleStatuses:[['confirm','Confirmă disponibilitatea']],
      vehicleLocations:[],
      rate:{units:1,scale:1},
    },params,brand);
    const ids = listing.items.map(item => item.definition.id);
    const details = await publishedShowroom(this.database, undefined, ids);
    const byId = new Map(details.map(item => [item.definition.id,item]));
    // A model unpublished between reads must disappear, never fall back to a partial candidate.
    listing.items = ids.flatMap(id => byId.get(id) ?? []);
    const experience=slug&&['despre','tehnologii','service'].includes(first(params,'tab')??'')
      ? await publishedExperience(this.database.pool,slug,listing.query.universe) : undefined;
    const documents=slug&&['documente','service'].includes(first(params,'tab')??'')?{
      models:await finderModels(this.database.pool,all.filter(e=>e.definition.universe===listing.query.universe)),
      items:await manufacturerDocuments(this.database.pool,slug,listing.query.universe)
    }:undefined;
    const oem=slug&&first(params,'tab')==='accesorii'?await manufacturerOem(this.database.pool,
      all.filter(e=>e.definition.universe===listing.query.universe)):undefined;
    const counts=brand?Object.fromEntries(universes.map(({slug})=>[slug,all.filter(e=>e.definition.universe===slug).length])):undefined;
    const ranges=brand?[...new Map(all.filter(e=>e.definition.universe===listing.query.universe&&e.definition.segment)
      .map(({definition:d})=>[d.segment,{segment:d.segment,photo:d.image!==brand.logo?d.image:undefined}])).values()]:undefined;
    return {path,template:slug?'app/vehicule/marca/[brandSlug]/page.tsx':'app/vehicule/page.tsx',
      kind:'showroom',redirectTo:null,data:{},
      sections:brand?[{section:'manufacturer',collection:'manufacturers',key:brand.id,payload:brand}]:[],
      listing:{...listing,documents,oem,experience,manufacturerCounts:counts,ranges,universeCounts:Object.fromEntries(universes.map(({slug}) => [
        slug,summary.reduce((total,item) => total + (item.universe === slug ? item.count : 0),0),
      ]))},isDemo:false};
  }

  private async listing(entry: PageRow, params: Params) {
    if (entry.path === '/evenimente') {
      const { rows } = await this.database.pool.query<{payload: {slug: string; universes: string[]}}>(
        "SELECT payload FROM frontend_demo_records WHERE collection = 'adventure-events' ORDER BY ordinal",
      );
      const rawUniverse = first(params, 'univers');
      const universe = rawUniverse && ['moto','velo','atv-ssv','snow','marine'].includes(rawUniverse) ? rawUniverse : null;
      const events = rows.map(row => row.payload);
      const items = events.filter(item => !universe || item.universes.includes(universe) || !item.universes.length);
      return { items, selected: events.find(item => item.slug === first(params, 'previzualizare')) ?? null, total: items.length };
    }
    if (entry.template === 'app/service/[section]/page.tsx' && entry.kind !== 'shop') {
      return this.serviceOptions(entry.path, params);
    }
    if (!['shop','showroom','directory','editorial'].includes(entry.kind)) return;
    const groups = entry.kind === 'editorial' ? ['articles','adventure-universes','adventure-seasons','source-config']
      : [...(entry.kind === 'shop' ? ['products','product-categories','product-brands'] : []),
        'vehicles','vehicle-listings','manufacturers','adventure-universes','source-config'];
    const { rows } = await this.database.pool.query(
      `SELECT collection, source_key AS key, payload FROM frontend_demo_records
       WHERE collection = ANY($1) ORDER BY ordinal, source_key`, [groups],
    );
    const grouped = new Map<string, QueryResultRow[]>();
    for (const row of rows) {
      const group = grouped.get(row.collection) ?? [];
      group.push(row);
      grouped.set(row.collection, group);
    }
    function records<T>(collection: string): T[] {
      return (grouped.get(collection) ?? []).map(row => row.payload as T);
    }
    const config = new Map((grouped.get('source-config') ?? []).map(row => [row.key, row.payload.value]));
    const universes = records<Universe>('adventure-universes');
    if (entry.kind === 'editorial') {
      return editorialListing(records('articles'), { universes }, config.get('editorial/types#editorialCategories'),
        records('adventure-seasons'), params, entry.data.season);
    }
    const brands = records<VehicleBrand>('manufacturers');
    const brandIndex = new Map(brands.map(item => [item.id, item]));
    const listingIndex = new Map(records<{universe: string; listing: VehicleListing}>('vehicle-listings')
      .map(publicListing).map(item => [item.universe + '/' + item.listing.definitionId, item.listing]));
    const all: VehicleEntry[] = records<VehicleDefinition>('vehicles').map(definition => ({
      definition, brand: brandIndex.get(definition.brandId)!, listing: listingIndex.get(definition.universe + '/' + definition.id)!,
    }));
    if (entry.kind === 'shop') {
      const projection = await importedProducts(this.database, (grouped.get('products') ?? [])
        .map(row => ({ key: row.key, payload: row.payload as ShopProduct })));
      const products = projection.products;
      const categories = [...new Map([...records<{ id: string; name: string }>('product-categories'), ...projection.categories]
        .map(category => [category.id, category])).values()];
      const productBrands = [...new Map([...records<{ id: string; name: string }>('product-brands'), ...projection.brands]
        .map(brand => [brand.id, brand])).values()];
      const listing = shopListing({ products, categories,
        brands: productBrands, serviceParts: config.get('service/config#serviceParts'), universes, vehicles: all },
      entry.path, params, entry.data.category);
      const query = first(params, 'q')?.trim().slice(0, 120) ?? '';
      return { ...listing, ...(entry.path === '/cautare' && { discovery: searchWebsite(config.get('search#globalSearchIndex'), query, brands, all, products) }) };
    }
    if (entry.path === '/vehicule') {
      const published = await publishedShowroom(this.database);
      const universesWithModels = new Set(published.map(item=>item.definition.universe));
      const remaining = all.filter(item=>!universesWithModels.has(item.definition.universe));
      all.splice(0,all.length,...published,...remaining);
      brands.splice(0,brands.length,...new Map(all.map(item=>[item.brand.id,item.brand])).values());
    }
    const context: VehicleContext = {
      all, brands, universes, vehicleTypes: config.get('vehicles/config#vehicleTypes'),
      vehicleSegments: config.get('vehicles/config#vehicleSegments'), vehicleStatuses: config.get('vehicles/config#vehicleStatuses'),
      vehicleLocations: config.get('vehicles/config#vehicleLocations'), rate: config.get('vehicles/currency#showroomExchangeRate'),
    };
    if (entry.kind === 'directory') {
      return directoryListing(context, params, config.get('vehicles/manufacturers#manufacturerContent'),
        config.get('vehicles/manufacturers#manufacturerUniverseImages'), representative, config.get('vehicles/directory#directorySort'));
    }
    const brand = entry.data.brand ? brandIndex.get(entry.data.brand) : undefined;
    const listing = vehicleListing(context, params, brand);
    return { ...listing, universeCounts: Object.fromEntries(universes.map(({ slug }) => [
      slug, all.filter(item => item.definition.universe === slug).length,
    ])) };
  }
  private async serviceOptions(path: string, params: Params) {
    const { rows } = await this.database.pool.query<{collection:string; key:string; payload: unknown}>(
      `SELECT collection, source_key AS key, payload FROM frontend_demo_records
       WHERE collection IN ('service-categories','products')
         OR (collection = 'source-config' AND source_key IN
           ('service/config#serviceSections','service/config#serviceVehicles','service/config#serviceParts')) ORDER BY ordinal`,
    );
    const config = <T>(key: string) => (rows.find(row => row.key === 'service/config#' + key)?.payload as {value:T})?.value;
    const categories = rows.filter(row => row.collection === 'service-categories').map(row => row.payload);
    const requested = first(params, 'produs');
    const products = rows.filter(row => row.collection === 'products').map(row => row.payload as ShopProduct);
    const selected = products.find(product => product.slug === requested);
    const serviceParts = config<string[]>('serviceParts');
    const items = path === '/service/compatibilitate' ? products.filter(item => serviceParts.includes(item.categoryId) || item.slug === requested)
      : path === '/service/cerere-produs' && selected ? [selected] : [];
    return { categories, vehicles: config('serviceVehicles'), selected: selected ?? null,
      items: items.map(item => ({ id:item.id, slug:item.slug, name:item.name, sku:item.sku,
        universes:item.universeIds, specialist:Boolean(item.requiresFitCheck) || ['piese-consumabile','anvelope','suspensie'].includes(item.categoryId),
        compatibility:item.compatibility })) };
  }

}

type SearchEntry = { name: string; keywords: string; href: string; category: string };
function searchWebsite(index: SearchEntry[], query: string, brands: VehicleBrand[], entries: VehicleContext['all'], products: ShopProduct[]) {
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll('-', ' ');
  const clean = normalize(query).trim();
  if (clean.length < 2) return [];
  const exactBrand = brands.find(brand => normalize(brand.name) === clean);
  const exactResult = exactBrand && index.find(item => item.category === 'Producător' && item.name === exactBrand.name);
  const terms = clean.split(/\s+/);
  const results = index.filter(entry => entry.category !== 'Produs').flatMap(entry => {
    const name = normalize(entry.name);
    if (!terms.every(term => (name + ' ' + normalize(entry.keywords)).includes(term))) return [];
    const score = (name.startsWith(clean) ? 10 : name.includes(clean) ? 7 : 0) + terms.filter(term => name.includes(term)).length;
    return [{ entry, score }];
  }).sort((a, b) => b.score - a.score).slice(0, 8).map(item => item.entry);
  const direct = exactResult ? [exactResult, ...results.filter(item => item.href !== exactResult.href)].slice(0, 8) : results;
  const vehicle = entries.find(item => direct.some(result => result.category === 'Vehicul'
    && result.href === '/vehicule/' + item.brand.slug + '/' + item.definition.slug));
  const accessories = vehicle?.definition.accessoryIds.flatMap(id => {
    const product = products.find(item => item.id === id || item.slug === id);
    return product ? [{ href: '/produse/' + product.slug, name: product.name, category: 'Produs', keywords: '', related: true }] : [];
  }) ?? [];
  const related = direct.filter(item => item.category === 'Producător').flatMap(result =>
    index.filter(item => item.category === 'Articol' && item.keywords.split(' ').includes(result.name))).slice(0, 2);
  return [...new Map([...direct, ...accessories.slice(0, 3), ...related].map(item => [item.href, item])).values()];
}

@Controller('v1/public/website')
class WebsiteController {
  constructor(private readonly website: Website) {}

  @Get('pages')
  pages(@Query() query: unknown) {
    return this.website.pages(query);
  }

  @Get('page')
  content(@Query() query: Params) {
    return this.website.content(query);
  }
}

@Module({ providers: [Website], controllers: [WebsiteController] })
export class WebsiteModule {}
