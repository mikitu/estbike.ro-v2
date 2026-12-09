import { z } from "zod";
import type { Database } from "../../core/database";

export const currency = z.enum(["RON", "EUR"]);
// The caller supplies static SQL column expressions.
export function currentVariantPrice(variant: string, currencyExpression: string) {
  return `SELECT id, amount_minor, compare_at_minor FROM product_price_history
    WHERE variant_id = ${variant} AND currency = ${currencyExpression}
    ORDER BY recorded_at DESC, id DESC LIMIT 1`;
}

const money = z.object({ currency, amountMinor: z.string(), referenceMinor: z.string().nullable() });
const variantPrice = money.extend({
  variantId: z.uuid(),
  priceId: z.uuid().nullable(),
  source: z.enum(["registry", "demo"]),
  differenceMinor: z.string().nullable(),
  recordedAt: z.string().nullable(),
  operator: z.string().nullable(),
});
export const productPrices = z.object({
  base: money.nullable(),
  rows: z.array(variantPrice),
});

export async function readProductPrices(
  database: Database,
  productId: string,
  demoReference: number | undefined,
) {
  const [baseResult, rowsResult] = await Promise.all([
    database.pool.query<{ currency: z.infer<typeof currency>; amountMinor: string }>(
      `SELECT demo_currency AS currency, demo_price_minor::text AS "amountMinor" FROM products
       WHERE id=$1 AND is_demo AND demo_currency IS NOT NULL AND demo_price_minor IS NOT NULL`,
      [productId],
    ),
    database.pool.query<Omit<z.infer<typeof variantPrice>, "differenceMinor">>(
      `WITH sku AS (
        SELECT v.id, v.demo_price_minor, p.demo_currency
        FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.product_id=$1
      ), latest AS (
        SELECT DISTINCT ON (h.variant_id,h.currency) h.*
        FROM product_price_history h JOIN sku ON sku.id=h.variant_id
        ORDER BY h.variant_id,h.currency,h.recorded_at DESC,h.id DESC
      )
      SELECT h.variant_id AS "variantId", h.id AS "priceId", h.currency, h.amount_minor::text AS "amountMinor",
        h.compare_at_minor::text AS "referenceMinor", 'registry' AS source, h.recorded_at AS "recordedAt",
        staff.display_name AS operator
      FROM latest h JOIN staff_accounts staff ON staff.id=h.recorded_by
      UNION ALL
      SELECT sku.id,NULL,sku.demo_currency,sku.demo_price_minor::text,NULL,'demo',NULL,NULL
      FROM sku WHERE sku.demo_price_minor IS NOT NULL AND sku.demo_currency IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM latest WHERE variant_id=sku.id AND currency=sku.demo_currency)
      ORDER BY "recordedAt" DESC NULLS LAST, "priceId" DESC`,
      [productId],
    ),
  ]);
  const price = baseResult.rows[0];
  const referenceMinor =
    price &&
    demoReference !== undefined &&
    Number.isSafeInteger(demoReference) &&
    BigInt(demoReference) > BigInt(price.amountMinor)
      ? String(demoReference)
      : null;
  const base = price ? { ...price, referenceMinor } : null;
  return {
    base,
    rows: rowsResult.rows.map((row) => ({
      ...row,
      differenceMinor:
        base && row.currency === base.currency
          ? (BigInt(row.amountMinor) - BigInt(base.amountMinor)).toString()
          : null,
    })),
  };
}
