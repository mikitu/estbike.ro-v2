import { z } from "zod";
import { demoContentEnabled } from "../../core/config";
import type { Database } from "../../core/database";
import type { StaffPrincipal } from "../identity/session.guard";

const balance = z.object({
  locationId: z.uuid(),
  variantId: z.uuid(),
  sku: z.string(),
  quantity: z.number().int(),
  lastMovementId: z.uuid().nullable(),
  lastUpdated: z.string().nullable(),
});
const warehouse = z.object({
  id: z.uuid(),
  name: z.string(),
  capabilities: z.array(z.string()),
  isDemo: z.boolean(),
  physical: z.string().nullable(),
});
export const inventory = z.object({
  locations: z.array(warehouse),
  balances: z.array(balance),
  variants: z.array(z.object({ id: z.uuid(), physical: z.string() })),
  physical: z.string().nullable(),
});

type Location = Omit<z.infer<typeof warehouse>, "physical">;
type Balance = z.infer<typeof balance>;

export async function readProductInventory(database: Database, staff: StaffPrincipal, productId: string) {
  const { rows: locations } = await database.pool.query<Location & { balances: Omit<Balance, "locationId">[] }>(
    `SELECT l.id,l.name,l.capabilities,l.is_demo AS "isDemo",COALESCE(positions.balances,'[]'::jsonb) AS balances
     FROM business_locations l
     LEFT JOIN LATERAL (
       SELECT jsonb_agg(jsonb_build_object('variantId',v.id,'sku',v.sku,'quantity',s.physical_quantity,
          'lastMovementId',last.id,'lastUpdated',last.recorded_at)) AS balances
       FROM stock_records s JOIN product_variants v ON v.id=s.variant_id
       LEFT JOIN LATERAL (
         SELECT m.id,m.recorded_at FROM stock_movements m WHERE m.location_id=s.location_id AND m.variant_id=s.variant_id
         ORDER BY m.recorded_at DESC,m.id DESC LIMIT 1
       ) last ON true
       WHERE s.location_id=l.id AND v.product_id=$3 AND (NOT v.is_demo OR $4)
     ) positions ON l.capabilities @> '["warehouse"]'::jsonb
     WHERE l.active AND (NOT l.is_demo OR $4)
       AND ($1 OR EXISTS (SELECT 1 FROM staff_location_assignments a WHERE a.location_id=l.id AND a.staff_id=$2))
     ORDER BY l.name,l.id`,
    [staff.permissions.includes("locations.all"), staff.id, productId, demoContentEnabled()],
  );
  const variants = new Map<string, bigint>();
  const balances: Balance[] = [];
  let physical = 0n;
  const rollup = locations.map(({ balances: positions, ...location }) => {
    let total = 0n;
    for (const item of positions) {
      const quantity = BigInt(item.quantity);
      total += quantity;
      balances.push({ ...item, locationId: location.id });
      variants.set(item.variantId, (variants.get(item.variantId) ?? 0n) + quantity);
    }
    physical += total;
    return { ...location, physical: positions.length ? total.toString() : null };
  });
  return {
    locations: rollup,
    balances,
    variants: [...variants].map(([id, amount]) => ({ id, physical: amount.toString() })),
    physical: balances.length ? physical.toString() : null,
  };
}
