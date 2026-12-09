import type { Options, Params, UniverseId } from './models';
import type { VehicleContext } from './vehicle-query';
import { normalizeSearch } from './shop-types';

export function first(params: Params, key: string) {
  const value = params[key];
  return Array.isArray(value) ? value[0] : value;
}

type Article = {
  slug: string; title: string; summary: string; category: string; universes: UniverseId[];
  seasons: string[]; tags: string[]; previewDate: string; views: number; featured?: boolean;
};

const normal = (value: string) => normalizeSearch(value);
export function editorialListing(articles: Article[], context: Pick<VehicleContext, 'universes'>,
  categories: Record<string, { id: string; label: string }>, seasons: { slug: string }[], params: Params, pathSeason?: string) {
  const universe = context.universes.find(item => item.slug === first(params, 'univers'))?.slug;
  const category = Object.values(categories).find(item => item.id === first(params, 'categorie'))?.id;
  const season = pathSeason ?? seasons.find(item => item.slug === first(params, 'sezon'))?.slug;
  const search = first(params, 'q')?.trim().slice(0, 120) ?? '';
  const terms = normal(search).split(/\s+/).filter(Boolean);
  const sortParam = first(params, 'sort');
  const sort = sortParam === 'noi' || sortParam === 'citite' ? sortParam : 'recomandate';
  const matches = articles.filter(item => (!universe || item.universes.includes(universe)) && (!season || item.seasons.includes(season))
    && (!category || categories[item.category]?.id === category) && terms.every(term => normal(
      [item.title, item.summary, item.category, categories[item.category]?.label, ...item.tags,
        ...context.universes.filter(universe => item.universes.includes(universe.slug)).map(universe => universe.name)].join(' '),
    ).includes(term)));
  matches.sort((a, b) => sort === 'noi' ? b.previewDate.localeCompare(a.previewDate)
    : sort === 'citite' ? b.views - a.views : Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  const totalPages = Math.max(1, Math.ceil(matches.length / 12));
  const requestedPage = Number(first(params, 'pagina'));
  const page = Number.isSafeInteger(requestedPage) ? Math.max(1, Math.min(totalPages, requestedPage)) : 1;
  return { query: { universe, category, season, search, sort, page }, total: matches.length, totalPages,
    facets: { universes: context.universes, categories: Object.values(categories), seasons }, items: matches.slice((page - 1) * 12, page * 12) };
}

type ManufacturerContent = Record<string, { directoryImages?: Partial<Record<UniverseId, { file: string; type?: string; illustrative?: boolean }>> }>;
export function directoryListing(context: VehicleContext, params: Params, manufacturerContent: ManufacturerContent,
  images: Record<UniverseId, string>, representative: Record<string, string>, sortOptions: Options) {
  const raw = (key: string) => typeof params[key] === 'string' ? params[key] : undefined;
  const universe = context.universes.find(item => item.slug === raw('univers'))?.slug;
  const types = universe ? context.vehicleTypes[universe] :
    [...new Map(Object.values(context.vehicleTypes).flat().map(option => [option[0], option])).values()];
  const type = types.find(([id]) => id === raw('tip'))?.[0];
  const search = raw('q')?.trim().slice(0, 90) ?? '';
  const searchable = (value: string) => normal(value).replace(/[^a-z0-9]/g, '');
  const sort = sortOptions.find(([id]) => id === raw('sortare'))?.[0] ?? 'relevanta';
  const view = raw('vedere') === 'lista' ? 'list' : 'grid';
  const items = context.brands.flatMap(brand => {
    if (search && ![brand.name, brand.slug, ...(brand.aliases ?? [])].some(name => searchable(name).includes(searchable(search)))) return [];
    const entries = context.all.filter(({ definition, brand: owner }) => owner.id === brand.id
      && (!universe || definition.universe === universe) && (!type || definition.typeId === type));
    if (!entries.length) return [];
    const featured = entries.find(entry => entry.listing.featuredRank !== undefined);
    const definition = (featured ?? entries[0]).definition;
    const config = manufacturerContent[brand.id]?.directoryImages?.[definition.universe];
    const picture = config && (!type || !config.type || config.type === type) ? config : undefined;
    const image = picture?.file ?? featured?.definition.image;
    return [{ brand, count: entries.length,
      universes: context.universes.filter(({ slug }) => entries.some(item => item.definition.universe === slug)).map(({ slug }) => slug),
      image: image ?? representative[definition.typeId] ?? images[definition.universe],
      representative: picture?.illustrative ?? !image }];
  });
  const alphabet = (a: typeof items[number], b: typeof items[number]) => a.brand.name.localeCompare(b.brand.name, 'ro');
  items.sort((a, b) => sort === 'nume-desc' ? alphabet(b, a)
    : sort === 'modele-desc' ? b.count - a.count || alphabet(a, b)
      : sort === 'modele-asc' ? a.count - b.count || alphabet(a, b) : alphabet(a, b));
  const counts = Object.fromEntries(context.universes.map(({ slug }) => [slug,
    new Set(context.all.filter(item => item.definition.universe === slug).map(item => item.brand.id)).size]));
  return { query: { universe, type, search, sort, view }, items, counts, types, sortOptions, total: items.length };
}
