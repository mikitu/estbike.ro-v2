import "server-only";

import type { components } from "../../../../packages/contracts/api";
import type { RegisterQuery } from "../../components/register";
import { loadBrands, loadCategories } from "../catalogue-taxonomy/data";
import { reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import type { FitmentPage, FitmentQuery } from "../product-workspace/compatibility-actions";
import type { Product } from "../product-workspace/types";

type ProductRow = components["schemas"]["Product"];
export type Directory = Awaited<ReturnType<typeof readDirectory>>;
export type Entry = { product: ProductRow; image?: string; fitment?: FitmentPage };
const limit = 8;
export const statuses = { published: "Publicate", draft: "Ciorne", demo: "Demonstrative" } as const;

export async function readDirectory(api: Km0Api, query: RegisterQuery) {
  const offset = Number(query.offset);
  const q = query.q?.trim().slice(0, 120) || undefined;
  const categoryId = reference(query.categoryId);
  const brandId = reference(query.brandId);
  const status = query.status && Object.hasOwn(statuses, query.status) ? query.status as keyof typeof statuses : undefined;
  const [page, brands, categories] = await Promise.all([
    api.get("/v1/staff/products", { query: {
      offset: Number.isSafeInteger(offset) && offset > 0 && offset <= 2147483647 ? offset : 0, limit, q, categoryId, brandId, status,
    } }),
    loadBrands(api),
    loadCategories(api),
  ]);
  return { page, brands, categories, filters: { q, categoryId, brandId, status } };
}

export async function readFitment(api: Km0Api, id: string, query: FitmentQuery) {
  return api.get("/v1/staff/products/{id}/compatibility", { params: { id }, query });
}

async function productImage(api: Km0Api, id: string) {
  const workspace = await api.get("/v1/staff/products/{id}/workspace", { params: { id } });
  return workspace.media.find(image => image.role === "product")?.src;
}

export async function readEntry(api: Km0Api, product: ProductRow, selected: boolean, verification: boolean): Promise<Entry> {
  const [image, fitment] = await Promise.all([
    productImage(api, product.id).catch(() => undefined),
    readFitment(api, product.id, { limit: selected ? 10 : 1, ...(selected && verification ? { needsReview: "true" } : {}) })
      .catch(() => undefined),
  ]);
  return { product, image, fitment };
}

export async function readSelected(api: Km0Api, id: string, entry?: Entry) {
  const [product, image] = await Promise.all([
    api.get("/v1/staff/products/{id}", { params: { id } }),
    entry ? entry.image : productImage(api, id).catch(() => undefined),
  ]);
  return { product, image };
}

export type SelectedProduct = Product;
