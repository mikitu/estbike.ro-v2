import type { Facet, Options, Params, ProductBrand, ShopCategory, Universe, VehicleBrand, VehicleEntry } from './models';
import type { ShopProduct } from './shop-types';
import { availabilityLabels, normalizeSearch } from './shop-types';
import { choiceKeys, orderCatalogue, catalogueFacetValues, readCatalogueQuery, selectCatalogue, type ChoiceKey } from './shop-query';
import { evaluateCompatibility } from './fit';
import { convertVehiclePrice, displacementRange, displacementRanges, filterVehicles, mainVariant, parseVehicleQuery, techFields, type VehicleContext } from './vehicle-query';

type ShopContext = {
  products: ShopProduct[]; categories: ShopCategory[]; brands: ProductBrand[];
  universes: Universe[]; vehicles: VehicleEntry[]; serviceParts: string[];
};
const titles: Record<ChoiceKey, string> = {
  categorie: 'Categorie', univers: 'Univers', brand: 'Brand', disponibilitate: 'Disponibilitate', marime: 'Mărime', culoare: 'Culoare',
  tip: 'Tip produs', material: 'Material', stil: 'Stil de riding', compatibilitate: 'Compatibilitate demonstrativă',
};

export function shopListing(context: ShopContext, path: string, params: Params, category?: string) {
  const query = readCatalogueQuery(params, context.universes, category);
  const serviceCatalogue = path.startsWith('/service/');
  const offersOnly = path === '/oferte' || path === '/service/outlet';
  const terms = normalizeSearch(query.search).trim().split(/\s+/).filter(Boolean);
  const vehicle = query.vehicleId ? [...context.vehicles].reverse().find(item => item.definition.id === query.vehicleId) : undefined;
  const variant = vehicle && (vehicle.listing.variants.find(item => item.id === query.vehicleVariant) ?? mainVariant(vehicle.listing));
  const snapshot = vehicle && variant ? { ...vehicle.definition, year: variant.year, version: variant.version } : undefined;
  const brands = new Map(context.brands.map(({ id, name }) => [id, name]));
  const categories = new Map(context.categories.map(({ id, name }) => [id, name]));
  const offered = context.products.filter(product => {
    if (serviceCatalogue && !context.serviceParts.includes(product.categoryId)) return false;
    if (offersOnly && product.discountPercentage <= 0) return false;
    if (query.vehicleId && (!(vehicle?.definition.accessoryIds.includes(product.slug) || vehicle?.definition.accessoryIds.includes(product.id))
      || (query.vehicleFit && evaluateCompatibility(snapshot, product.compatibility, true).status !== query.vehicleFit))) return false;
    if (!terms.length) return true;
    const universeNames = context.universes.filter(({ slug }) => product.universeIds.includes(slug)).flatMap(({ slug, name }) => [slug, name]);
    const text = normalizeSearch([product.name, product.sku, ...product.variants.map(({ sku }) => sku),
      brands.get(product.brandId) ?? product.brandId, categories.get(product.categoryId),
      ...Object.values(product.attributes).flat(), ...product.materials, ...universeNames, product.shortDescription].join(' '));
    return terms.every(term => text.includes(term));
  });
  const names: Partial<Record<ChoiceKey, Map<string, string>>> = {
    categorie: categories, brand: brands, disponibilitate: new Map(Object.entries(availabilityLabels)),
    univers: new Map(context.universes.map(({ slug, shortName }) => [slug, shortName.toLocaleUpperCase('ro-RO')])),
  };
  const groups = choiceKeys.map(key => {
    const counts = new Map<string, number>();
    for (const product of selectCatalogue(offered, query, key)) {
      for (const option of new Set(catalogueFacetValues(product, key, query.choices[key]))) counts.set(option, (counts.get(option) ?? 0) + 1);
    }
    const labels = names[key];
    const visible = new Set([...counts.keys(), ...query.choices[key]]);
    if (key === 'univers' || key === 'disponibilitate') for (const value of labels?.keys() ?? []) visible.add(value);
    const order = [...(labels?.keys() ?? [])];
    const options = [...visible].map(value => ({ value, name: labels?.get(value) ?? value, count: counts.get(value) ?? 0 }));
    options.sort((left, right) => ['categorie', 'univers', 'disponibilitate'].includes(key)
      ? order.indexOf(left.value) - order.indexOf(right.value)
      : right.count - left.count || left.name.localeCompare(right.name, 'ro'));
    return { key, title: titles[key], options };
  }).filter(group => group.options.length);
  const matches = orderCatalogue(selectCatalogue(offered, query), query.sort);
  const pageSize = query.view === 'list' ? 12 : 8;
  const totalPages = Math.max(1, Math.ceil(matches.length / pageSize));
  const page = Math.min(query.page, totalPages);
  const prices = offered.length ? offered.map(({ price }) => price / 100) : [0, 6000];
  const bounds = [Math.floor(Math.min(...prices, query.min ?? Infinity, query.max ?? Infinity)),
    Math.ceil(Math.max(...prices, query.min ?? 0, query.max ?? 0))];
  return { query: { ...query, page }, total: matches.length, totalPages, bounds, groups, items: matches.slice((page - 1) * pageSize, page * pageSize) };
}

export function vehicleListing(ctx: VehicleContext, params: Params, brand?: VehicleBrand) {
  const query = parseVehicleQuery(params, ctx, brand);
  const { all, vehicleTypes, vehicleSegments, vehicleStatuses, vehicleLocations } = ctx;
  const entries = all.filter(item => item.definition.universe === query.universe && (!brand || item.brand.id === brand.id));
  const results = filterVehicles(query, ctx, undefined, brand?.id);
  const facet = (key: string, title: string, options: Options, value: (item: VehicleEntry) => string | string[]): Facet => {
    const matching = filterVehicles(query, ctx, key, brand?.id);
    return { key, title, choices: options.map(([id, label]) => ({ value: id, label, count: matching.filter(item => [value(item)].flat().includes(id)).length })) };
  };
  const present = (options: Options, read: (item: VehicleEntry) => string) => brand
    ? options.filter(([id]) => entries.some(entry => read(entry) === id)) : options;
  const type = facet('tip', 'Tip vehicul', present(vehicleTypes[query.universe], item => item.definition.typeId), item => item.definition.typeId);
  const facets = [
    ...(!brand ? [facet('marca', 'Producător', ctx.brands.filter(item => item.universeIds.includes(query.universe)).map(item => [item.id, item.name]), item => item.brand.id)] : []),
    ...(type.choices.length > 1 ? [type] : []),
    facet('segment', brand ? 'Categorie' : 'Tip / Segment', present(vehicleSegments[query.universe], item => item.definition.segment), item => item.definition.segment),
    ...Object.entries(techFields).flatMap(([key, [label, unit]]) => {
      if (brand && key === 'cilindree') {
        const read = (item: VehicleEntry) => displacementRange(item.definition.specs.cilindree);
        const groups = present(displacementRanges, read);
        return groups.length ? [facet(key, label, groups, read)] : [];
      }
      const values = [...new Set(entries.flatMap(item => item.definition.specs[key] !== undefined ? [String(item.definition.specs[key])] : []))]
        .sort((left, right) => left.localeCompare(right, 'ro', { numeric: true }));
      return values.length ? [facet(key, label, values.map(id => [id, id + (unit ? ' ' + unit : '')]), item => String(item.definition.specs[key] ?? ''))] : [];
    }),
    facet('an', 'An model', [...new Set(entries.flatMap(item => item.listing.variants.map(v=>v.year)))].sort().reverse().map(year => [year, year]), item => item.listing.variants.map(v=>v.year)),
    facet('stoc', 'Disponibilitate', present(vehicleStatuses, item => mainVariant(item.listing).availability), item => mainVariant(item.listing).availability),
    facet('locatie', 'Locație', vehicleLocations, item => [...mainVariant(item.listing).locationIds]),
  ];
  const prices = entries.flatMap(({ listing }) => listing.price ? [convertVehiclePrice(listing.price, query.currency, ctx.rate) / 100] : []);
  const floor = Math.max(query.currency === 'EUR' ? 0 : 100, Math.floor(Math.min(...(prices.length ? prices : [0])) / 100) * 100);
  const ceiling = Math.max(floor + 100, Math.ceil(Math.max(...(prices.length ? prices : [0])) / 100) * 100);
  const totalPages = Math.max(1, Math.ceil(results.length / 6));
  const page = Math.min(query.page, totalPages);
  return { query: { ...query, page }, total: results.length, totalPages, bounds: [floor, ceiling], facets,
    technicalSort: ['cilindree', 'putere'].filter(key => entries.every(item => typeof item.definition.specs[key] === 'number')),
    items: results.slice((page - 1) * 6, page * 6) };
}
