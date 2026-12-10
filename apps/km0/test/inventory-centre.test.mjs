import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { completeStock, inventoryHref, inventoryTab, movementPath, stockPath } from "../features/inventory-centre/model.ts";

const position = (variantId, physicalQuantity, reservedQuantity) => ({ variantId, physicalQuantity, reservedQuantity });

test("a complete warehouse response distinguishes a confirmed zero from variants with physical stock", () => {
  const items = [position("a", 4, 2), position("b", 5, 1), position("c", 0, 0), position("d", 3, 0)];
  deepEqual(completeStock({ items, offset: 0, hasMore: false }), { physical: 12n, reserved: 3n, positive: 3, zero: 1 });
  deepEqual(completeStock({ items: [position("c", 0)], offset: 0, hasMore: false }), { physical: 0n, reserved: null, positive: 0, zero: 1 });
});

test("an empty position list has an unknown physical balance", () => {
  deepEqual(completeStock({ items: [], offset: 0, hasMore: false }), { physical: null, reserved: 0n, positive: 0, zero: 0 });
});

test("partial, unavailable and duplicate results cannot supply a warehouse summary", () => {
  equal(completeStock(undefined), undefined);
  equal(completeStock({ items: [position("a", 4)], offset: 0, hasMore: true }), undefined);
  equal(completeStock({ items: [position("a", 4)], offset: 25, hasMore: false }), undefined);
  equal(completeStock({ items: [position("a", 4), position("a", 5)], offset: 0, hasMore: false }), undefined);
});

test("the existing movement route remains canonical while stock tabs are shareable", () => {
  equal(inventoryTab(true, "rapoarte"), "miscari");
  equal(inventoryTab(false), "stocuri");
  equal(inventoryTab(false, "locatii"), "locatii");
  equal(inventoryTab(false, "rezervari"), "rezervari");
  equal(inventoryTab(false, "rapoarte"), "rapoarte");
  equal(inventoryHref(stockPath, { view: "locatii", location: "warehouse" }), "/operatiuni/stocuri?view=locatii&location=warehouse");
  equal(inventoryHref(movementPath, { location: "warehouse", variant: "internal-uuid", q: "SKU / A", offset: undefined }),
    "/operatiuni/miscari?location=warehouse&variant=internal-uuid&q=SKU+%2F+A");
});
