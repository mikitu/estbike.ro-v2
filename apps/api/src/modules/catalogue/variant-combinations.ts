import { ConflictException } from "@nestjs/common";
import { z } from "zod";
import { attributes } from "../../core/commercial";

export const skuCode = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .transform((value) => value.toUpperCase());
export const optionValue = z.union([z.string().min(1).max(500), z.number(), z.boolean()]);
export const variantBatchInput = z.strictObject({
  expectedVersion: z.number().int().positive(),
  variants: z
    .array(z.strictObject({ sku: skuCode, attributes }))
    .min(1)
    .max(50),
});
export const variantDimension = z.object({ key: z.string(), values: z.array(optionValue) });
type Attributes = z.infer<typeof attributes>;
type OptionValue = z.infer<typeof optionValue>;

// Imported media and identifiers describe a SKU, but do not define its option combination.
const skuMetadata = new Set(["image", "imageurl", "ean", "gtin", "mpn", "manufacturerpartnumber", "suppliersku"]);

export function variantDimensions(rows: Attributes[]) {
  const choices = new Map<string, Set<OptionValue>>([
    ["size", new Set()],
    ["colour", new Set()],
  ]);
  for (const row of rows) {
    for (const [key, value] of Object.entries(row)) {
      if (value === "" || skuMetadata.has(key.toLowerCase().replace(/[-_.]/g, ""))) continue;
      const values = choices.get(key) ?? new Set<OptionValue>();
      values.add(value);
      choices.set(key, values);
    }
  }
  return [...choices].flatMap(([key, values]) =>
    values.size > (key === "size" || key === "colour" ? 0 : 1) ? [{ key, values: [...values] }] : [],
  );
}

export function requireNewCombinations(existing: Attributes[], incoming: Attributes[]) {
  const rows = [...existing, ...incoming];
  const keys = variantDimensions(rows).map(({ key }) => key);
  const normalize = (value: OptionValue | undefined) =>
    typeof value === "string"
      ? value.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("ro") || null
      : (value ?? null);
  const combination = (attr: Attributes) => JSON.stringify(keys.map((key) => normalize(attr[key])));
  const used = new Set(existing.map(combination));
  for (const attr of incoming) {
    const key = combination(attr);
    if (used.has(key)) throw new ConflictException("Variant combination already exists");
    used.add(key);
  }
}
