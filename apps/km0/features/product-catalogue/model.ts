export const cataloguePath = "/operatiuni/produse";
export const catalogueViews = ["produse", "variante", "completitudine", "smartbill", "operatiuni", "rapoarte"] as const;
export type CatalogueView = typeof catalogueViews[number];
export const statuses = { published: "Publicate", draft: "Ciorne", unpublished: "Retrase", demo: "Date demonstrative" } as const;
export const scopes = { all: "Toate înregistrările", operational: "Operaționale", demo: "Demonstrative" } as const;
export type CatalogueStatus = keyof typeof statuses;
export type CatalogueQuery = Record<string, string | undefined>;

const uid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const sizes = ["10", "25", "50", "100"];
export const universes = { moto: "Moto", velo: "Velo", "atv-ssv": "ATV & SSV", snow: "Snow", marine: "Water & Marine" } as const;
export const stocks = { positive: "Stoc fizic pozitiv", zero: "Sold fizic zero", unknown: "Sold necunoscut" } as const;
export const sorts = { name: "Nume A–Z", "name-desc": "Nume Z–A", code: "Cod", brand: "Marcă", category: "Categorie", status: "Stare" } as const;
export const issues = { "missing-photo": "Fără fotografie principală", "missing-description": "Fără descriere", "missing-sku": "Fără SKU" } as const;

export function knownKey<T extends Record<string, string>>(value: unknown, allowed: T): (keyof T & string) | undefined {
  return typeof value === "string" && Object.hasOwn(allowed, value) ? value as keyof T & string : undefined;
}

export function catalogueView(value?: string): CatalogueView {
  return catalogueViews.find(view => value === view) ?? "produse";
}

export function catalogueStatus(value?: string): CatalogueStatus | undefined {
  return knownKey(value, statuses);
}

export function catalogueHref(state: Record<string, string | number | undefined> = {}, path = cataloguePath) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) if (value !== undefined && value !== "") params.set(key, String(value));
  return path + (params.size ? "?" + params : "");
}

export function preferenceFilters(state: CatalogueQuery) {
  const { categoryId, brandId, limit } = state;
  const view = catalogueView(state.view);
  return {
    view: view === "produse" ? undefined : view,
    status: catalogueStatus(state.status),
    scope: knownKey(state.scope, scopes),
    categoryId: categoryId && uid.test(categoryId) ? categoryId : undefined,
    brandId: brandId && uid.test(brandId) ? brandId : undefined,
    supplierId: state.supplierId && uid.test(state.supplierId) ? state.supplierId : undefined,
    stock: knownKey(state.stock, stocks),
    universe: knownKey(state.universe, universes),
    sort: knownKey(state.sort, sorts),
    issue: knownKey(state.issue, issues),
    gtin: state.gtin === "missing" || state.gtin === "present" ? state.gtin as "present" | "missing" : undefined,
    descendants: categoryId && state.descendants === "1" ? "1" as const : undefined,
    limit: limit && sizes.includes(limit) ? Number(limit) : 25,
  };
}

export function reorderColumns<T extends string>(columns: readonly T[], id: T, delta: number) {
  const source = columns.indexOf(id);
  const target = source + delta;
  if (source < 0 || target < 0 || target >= columns.length) return [...columns];
  const next = [...columns];
  [next[source], next[target]] = [next[target], next[source]];
  return next;
}

export function visibleSelection(selected: readonly string[], visible: readonly string[]) {
  const allowed = new Set(visible);
  return [...new Set(selected.filter(id => allowed.has(id)))];
}
