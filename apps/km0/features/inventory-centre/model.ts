export const stockPath = "/operatiuni/stocuri";
export const movementPath = "/operatiuni/miscari";
export type InventoryTab = "stocuri" | "locatii" | "miscari" | "rezervari" | "rapoarte";
export type InventoryQuery = Record<string, string | undefined>;

export function inventoryTab(movements: boolean, view?: string): InventoryTab {
  if (movements || view === "miscari") return "miscari";
  if (view === "locatii" || view === "rezervari" || view === "rapoarte") return view;
  return "stocuri";
}

export function inventoryHref(base: string, state: InventoryQuery = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(state)) if (value) query.set(key, value);
  return base + (query.size ? "?" + query.toString() : "");
}

export function completeStock(page?: {
  offset: number;
  hasMore: boolean;
  items: readonly { variantId: string; physicalQuantity: number; reservedQuantity?:number }[];
}) {
  if (!page || page.offset !== 0 || page.hasMore) return undefined;
  const positions = new Map(page.items.map(item => [item.variantId, item]));
  if (positions.size !== page.items.length) return undefined;
  let physical = 0n;
  let reserved = 0n;
  let knownReservations = true;
  let positive = 0;
  let zero = 0;
  for (const item of positions.values()) {
    const quantity = item.physicalQuantity;
    physical += BigInt(quantity);
    if (item.reservedQuantity === undefined) knownReservations = false;
    else reserved += BigInt(item.reservedQuantity);
    if (quantity > 0) positive++;
    if (quantity === 0) zero++;
  }
  return { physical: positions.size ? physical : null, reserved: knownReservations ? reserved : null, positive, zero };
}
