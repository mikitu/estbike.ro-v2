import { z } from 'zod';
import { label } from '../../core/commercial';

const tags = z.array(label).max(30);
export const storefrontFields = z.strictObject({
  universeIds: z.array(z.enum(['moto', 'velo', 'atv-ssv', 'snow', 'marine'])).max(5),
  productTypes: tags,
  materials: tags,
  ridingStyles: tags,
  allowPreorder: z.boolean(),
});

export type StorefrontFields = z.infer<typeof storefrontFields>;

export function storefrontFieldsOf(value: Partial<StorefrontFields> | null): StorefrontFields {
  return {
    universeIds: value?.universeIds ?? [],
    productTypes: value?.productTypes ?? [],
    materials: value?.materials ?? [],
    ridingStyles: value?.ridingStyles ?? [],
    allowPreorder: value?.allowPreorder ?? false,
  };
}

export const limitedStockMax = 3;

export function catalogueAvailability(quantity: number, allowPreorder: boolean): "preorder" | "unavailable" | "limited" | "in-stock" {
  if (quantity === 0) return allowPreorder ? 'preorder' : 'unavailable';
  return quantity <= limitedStockMax ? 'limited' : 'in-stock';
}
