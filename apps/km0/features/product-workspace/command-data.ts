import type { FitmentPage } from "./compatibility-actions";
import type { Currency, PricingData } from "./pricing-data";
import type { InventoryData } from "./inventory-data";

export type OverviewCompatibility = { mode: FitmentPage["mode"] } | { unavailable: true };

export function overviewPrices(data: PricingData) {
  const currencies = [...new Set(data.rows.map(row => row.currency))];
  return currencies.map(currency => {
    const rows = data.rows.filter(row => row.currency === currency);
    let min = BigInt(rows[0].amountMinor), max = min;
    for (const row of rows) {
      const amount = BigInt(row.amountMinor);
      if (amount < min) min = amount;
      if (amount > max) max = amount;
    }
    return { currency, min: String(min), max: String(max), covered: new Set(rows.map(row => row.variantId)).size };
  }).sort((a, b) => currencyOrder(a.currency) - currencyOrder(b.currency));
}

function currencyOrder(currency: Currency) {
  return currency === "RON" ? 0 : 1;
}

export function overviewInventory(data: InventoryData, variantCount: number) {
  return {
    warehouses: data.locations.filter(location => location.capabilities.includes("warehouse")).length,
    inStock: data.variants.filter(variant => BigInt(variant.physical) > 0n).length,
    zero: data.variants.filter(variant => BigInt(variant.physical) === 0n).length,
    unknown: variantCount - data.variants.length,
  };
}

export function configuredProductSections(data: {
  media: readonly { role: string }[];
  pricing?: PricingData | null;
}, skuCount?: number) {
  return {
    photo: data.media.some(image => image.role === "product"),
    skus: skuCount === undefined ? undefined : skuCount > 0,
    price: data.pricing ? Boolean(data.pricing.base || data.pricing.rows.length) : undefined,
  };
}
