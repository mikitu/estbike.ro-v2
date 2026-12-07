import type { UniverseId } from "../adventure";
import { requiresFitCheck } from "../service/config";
import type { SavedVehicle } from "../service/requests";
import { evaluateCompatibility } from "../shop/compatibility";
import type { ShopProduct } from "../shop/types";
import { getVehicleUniverse } from "./helpers";

export const fitFor = (product: ShopProduct, vehicle?: SavedVehicle) => evaluateCompatibility(vehicle, product.compatibility, requiresFitCheck(product));

export function forVehicle(products: readonly ShopProduct[], vehicle?: SavedVehicle) {
  const universe = getVehicleUniverse(vehicle);
  return universe ? products.filter(item => item.universeIds.includes(universe) || fitFor(item, vehicle).status === "verified") : products;
}

export function recommend(products: readonly ShopProduct[], vehicles: readonly SavedVehicle[], maintenance: boolean, preferredUniverse?: UniverseId) {
  const universes = new Set(vehicles.map(getVehicleUniverse));
  return products.filter(item => item.stockQuantity > 0).map((product, order) => ({
    product, order,
    score: (vehicles.some(vehicle => fitFor(product, vehicle).status === "verified") ? 20 : 0)
      + (product.universeIds.some(id => universes.has(id)) ? 8 : 0)
      + (preferredUniverse && product.universeIds.includes(preferredUniverse) ? 4 : 0)
      + (maintenance && product.categoryId === "piese-consumabile" ? 2 : 0),
  })).sort((a, b) => b.score - a.score || a.order - b.order).map(({ product }) => product);
}
