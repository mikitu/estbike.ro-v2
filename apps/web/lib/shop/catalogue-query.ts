import { universes } from "../adventure";
import type { ShopProduct } from "./types";

export const sortOptions = [
  ["recomandate", "Recomandate"], ["noutati", "Cele mai noi"],
  ["pret-crescator", "Preț crescător"], ["pret-descrescator", "Preț descrescător"],
  ["populare", "Cele mai populare"], ["evaluare", "Cele mai bine evaluate"],
  ["reduceri", "Cele mai mari reduceri"],
] as const;
export type CatalogueRoute = "/echipamente" | "/oferte" | "/cautare" | "/service/piese-consumabile" | "/service/outlet";
export type CatalogueParams = Record<string, string | string[] | undefined>;
export type CatalogueView = "grid" | "list";
export type CatalogueSort = (typeof sortOptions)[number][0];

export const choiceKeys = [
  "categorie", "univers", "brand", "disponibilitate", "marime", "culoare", "tip", "material", "stil", "compatibilitate",
] as const;
export type ChoiceKey = (typeof choiceKeys)[number];

export interface CatalogueQuery {
  vehicleId?: string;
  vehicleVariant?: string;
  vehicleFit?: "verified"|"review"|"incompatible";
  choices: Record<ChoiceKey, string[]>;
  search: string;
  min: number | null;
  max: number | null;
  rating: number | null;
  discounted: boolean;
  sort: CatalogueSort;
  view: CatalogueView;
  page: number;
}

function values(params: CatalogueParams, name: string) {
  const value = params[name];
  return [...new Set((Array.isArray(value) ? value : value ? [value] : []).flatMap((entry) => entry.split(","))
    .map((entry) => entry.trim()).filter(Boolean))].slice(0, 30);
}

function first(params: CatalogueParams, name: string) {
  const value = params[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function numberParam(value: string, max: number) {
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(value)) return null;
  const parsed = Number(value.replace(",", "."));
  return parsed >= 0 && parsed <= max ? parsed : null;
}

export function readCatalogueQuery(params: CatalogueParams, category?: string): CatalogueQuery {
  const choices = Object.fromEntries(choiceKeys.map((key) => [key, values(params, key)])) as CatalogueQuery["choices"];
  if (category) choices.categorie = [...new Set([category, ...choices.categorie])];
  choices.univers = choices.univers.filter((value) => universes.some(({ slug }) => slug === value));
  const firstPrice = numberParam(first(params, "pret-min"), 1_000_000);
  const lastPrice = numberParam(first(params, "pret-max"), 1_000_000);
  const rating = numberParam(first(params, "evaluare"), 5);
  const page = numberParam(first(params, "pagina"), 1_000_000);
  const fit=first(params,"potrivire");
  return {
    choices,
    vehicleId: first(params,"oem")==="1" ? first(params,"definitie").slice(0,128)||undefined : undefined,
    vehicleVariant: first(params,"varianta").slice(0,128)||undefined,
    vehicleFit: fit==="verified"||fit==="review"||fit==="incompatible"?fit:undefined,
    search: first(params, "q").slice(0, 120),
    min: firstPrice !== null && lastPrice !== null ? Math.min(firstPrice, lastPrice) : firstPrice,
    max: firstPrice !== null && lastPrice !== null ? Math.max(firstPrice, lastPrice) : lastPrice,
    rating: rating && rating > 0 ? rating : null,
    discounted: first(params, "reduceri") === "1",
    sort: sortOptions.find(([id]) => id === first(params, "sort"))?.[0] ?? "recomandate",
    view: first(params, "afisare") === "lista" ? "list" : "grid",
    page: page ? Math.max(1, Math.floor(page)) : 1,
  };
}

export function catalogueHref(route: CatalogueRoute, query: CatalogueQuery) {
  const params = new URLSearchParams();
  if (query.vehicleId) { params.set("definitie",query.vehicleId); params.set("oem","1"); if(query.vehicleVariant)params.set("varianta",query.vehicleVariant); if(query.vehicleFit)params.set("potrivire",query.vehicleFit); }
  if (query.search) params.set("q", query.search);
  const singleCategory = route === "/echipamente" && query.choices.categorie.length === 1
    ? query.choices.categorie[0] : null;
  for (const key of choiceKeys) {
    if (key === "categorie" && singleCategory) continue;
    for (const value of query.choices[key]) params.append(key, value);
  }
  if (query.min !== null) params.set("pret-min", String(query.min));
  if (query.max !== null) params.set("pret-max", String(query.max));
  if (query.rating !== null) params.set("evaluare", String(query.rating));
  if (query.discounted) params.set("reduceri", "1");
  if (query.sort !== "recomandate") params.set("sort", query.sort);
  if (query.view === "list") params.set("afisare", "lista");
  if (query.page > 1) params.set("pagina", String(query.page));
  const suffix = params.toString();
  return route + (singleCategory ? "/" + encodeURIComponent(singleCategory) : "") + (suffix ? "?" + suffix : "");
}

export function productChoices(product: ShopProduct, key: ChoiceKey): readonly string[] {
  switch (key) {
    case "categorie": return [product.categoryId];
    case "univers": return product.universeIds;
    case "brand": return [product.brandId];
    case "disponibilitate": return [product.availability];
    case "marime": return product.sizes;
    case "culoare":
      return product.filterColours ?? [...new Set(product.colours.flatMap(option => option.split("/").map(value => value.trim()).filter(Boolean)))];
    case "tip": return product.attributes.tip ?? [];
    case "material": return product.materials;
    case "stil": return product.attributes.stil ?? [];
    case "compatibilitate":
      return [...new Set(product.compatibility.map(({ manufacturer, model }) => manufacturer + " " + model))];
  }
}

// Previously shared links can contain a complete colourway instead of a component.
export function catalogueFacetValues(product: ShopProduct, key: ChoiceKey, selected: readonly string[]) {
  const choices = productChoices(product, key);
  if (key !== "culoare") return choices;
  const legacy = product.colours.filter(label => label.includes("/") && selected.includes(label));
  return [...new Set([...choices, ...legacy])];
}

export function selectCatalogue(items: readonly ShopProduct[], query: CatalogueQuery, except?: ChoiceKey) {
  return items.filter((product) => (
    choiceKeys.every((key) => key === except || !query.choices[key].length
      || catalogueFacetValues(product, key, query.choices[key]).some((value) => query.choices[key].includes(value)))
    && (query.min === null || product.price >= Math.round(query.min * 100))
    && (query.max === null || product.price <= Math.round(query.max * 100))
    && (query.rating === null || product.averageRating >= query.rating)
    && (!query.discounted || product.discountPercentage > 0)
  ));
}

export function orderCatalogue(items: readonly ShopProduct[], sort: CatalogueSort) {
  const bySort: Record<CatalogueSort, (a: ShopProduct, b: ShopProduct) => number> = {
    recomandate: (a, b) => Number(b.isFeatured) - Number(a.isFeatured),
    noutati: (a, b) => b.createdAt.localeCompare(a.createdAt),
    "pret-crescator": (a, b) => a.price - b.price,
    "pret-descrescator": (a, b) => b.price - a.price,
    populare: (a, b) => b.reviewCount - a.reviewCount,
    evaluare: (a, b) => b.averageRating - a.averageRating || b.reviewCount - a.reviewCount,
    reduceri: (a, b) => b.discountPercentage - a.discountPercentage || a.price - b.price,
  };
  return [...items].sort(bySort[sort]);
}
