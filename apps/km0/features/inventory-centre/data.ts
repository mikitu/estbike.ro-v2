import type { components } from "../../../../packages/contracts/api";
import type { Km0Api } from "../../lib/staff-api";
import type { Product, Workspace } from "../product-workspace/types";
import type { Variant } from "../product-workspace/variant-data";

export type StockRow = components["schemas"]["StockRecord"];
export type Location = components["schemas"]["Location"];
export type VariantProduct = { product: Product; variant: Variant; data?: Workspace };

export function inventoryCatalogue(api: Km0Api, enabled: boolean) {
  const products = new Map<string, Promise<readonly Product[]>>();
  const details = new Map<string, Promise<Product | undefined>>();
  const workspaces = new Map<string, Promise<Workspace | undefined>>();

  function candidates(q: string) {
    const key = q.trim().slice(0, 120);
    const pending = products.get(key);
    if (pending) return pending;
    const result = api.get("/v1/staff/products", { query: { q: key, limit: 10 } }).then(({ items }) =>
      Promise.all(items.map(({ id }) => {
        const pending = details.get(id);
        if (pending) return pending;
        const result = api.get("/v1/staff/products/{id}", { params: { id } }).catch(() => undefined);
        details.set(id, result);
        return result;
      })),
    ).then(items => items.filter(item => item !== undefined)).catch(() => []);
    products.set(key, result);
    return result;
  }

  async function resolve(variantId: string, sku: string, name?: string): Promise<VariantProduct | undefined> {
    if (!enabled) return undefined;
    // Catalogue search only narrows candidates. The stock relationship always comes from the variant UUID.
    const match = (rows: readonly Product[]) => rows.find(item => item.variants.some(variant => variant.id === variantId));
    const product = (name && match(await candidates(name))) || match(await candidates(sku));
    const variant = product && product.variants.find(item => item.id === variantId);
    if (!product || !variant) return undefined;
    let workspace = workspaces.get(product.id);
    if (!workspace) {
      workspace = api.get("/v1/staff/products/{id}/workspace", { params: { id: product.id } })
        .then(data => data.version === product.version ? data : undefined).catch(() => undefined);
      workspaces.set(product.id, workspace);
    }
    return { product, variant, data: await workspace };
  }

  return { resolve };
}

export async function stockRows(catalogue: ReturnType<typeof inventoryCatalogue>, items: readonly StockRow[]) {
  const rows: { item: StockRow; metadata?: VariantProduct }[] = [];
  for (let index = 0; index < items.length; index += 8) {
    rows.push(...await Promise.all(items.slice(index, index + 8).map(async item => ({
      item, metadata: await catalogue.resolve(item.variantId, item.sku, item.product),
    }))));
  }
  return rows;
}
