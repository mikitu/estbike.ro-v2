import "server-only";
import type { components } from "../../../../packages/contracts/api";
import type { Km0Api } from "../../lib/staff-api";
import type { Category, DirectCount } from "./model";

type Brand = components["schemas"]["ProductBrand"];

export async function loadCategories(api: Km0Api) {
  const items: Category[] = [];
  let offset = 0;
  while (true) {
    const page = await api.get("/v1/staff/categories", { query: { offset, limit: 100 } });
    items.push(...page.items);
    if (!page.hasMore) return items;
    offset += page.limit;
  }
}

export async function loadBrands(api: Km0Api) {
  const items: Brand[] = [];
  let offset = 0;
  while (true) {
    const page = await api.get("/v1/staff/product-brands", { query: { offset, limit: 100 } });
    items.push(...page.items);
    if (!page.hasMore) return items;
    offset += page.limit;
  }
}

type Product = components["schemas"]["Product"];

export async function productCounts(api: Km0Api, ids: string[], selected: string | undefined, by: "categoryId" | "brandId") {
  const counts: Record<string, DirectCount> = {};
  try {
    for (let offset = 0; offset < 500; offset += 100) {
      const page = await api.get("/v1/staff/products", { query: { offset, limit: 100 } });
      for (const item of page.items) {
        const id = item[by];
        if (id) (counts[id] ??= { value: 0, more: false }).value += 1;
      }
      if (!page.hasMore) {
        for (const id of ids) counts[id] ??= { value: 0, more: false };
        return counts;
      }
    }
  } catch {
    // Product counts are optional when the product directory is unavailable.
  }
  if (!selected) return {};
  try {
    const page = await api.get("/v1/staff/products", { query: { [by]: selected, offset: 0, limit: 100 } });
    return { [selected]: { value: page.items.length, more: page.hasMore } };
  } catch {
    return {};
  }
}

export async function productBrandPortfolio(api: Km0Api, brandId: string) {
  const items: Product[] = [];
  let hasMore = false;
  for (let offset = 0; offset < 500; offset += 100) {
    const page = await api.get("/v1/staff/products", { query: { brandId, offset, limit: 100 } });
    items.push(...page.items);
    hasMore = page.hasMore;
    if (!hasMore) break;
  }
  return { items, hasMore };
}
