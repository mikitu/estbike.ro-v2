import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { catalogueHref, catalogueView, preferenceFilters, reorderColumns, visibleSelection } from "../features/product-catalogue/model.ts";

test("catalogue routes preserve default and dedicated workspace bookmarks", () => {
  equal(catalogueHref(), "/operatiuni/produse");
  equal(catalogueView("smartbill"), "smartbill");
  equal(catalogueView("unsupported"), "produse");
  equal(catalogueHref({ view: "variante", q: "Mărime S / SKU", limit: 25 }), "/operatiuni/produse?view=variante&q=M%C4%83rime+S+%2F+SKU&limit=25");
});

test("saved configurations restrict state to structured filters and sortable fields", () => {
  const categoryId = "adb15ad3-64b0-87f6-b0d2-cadf1671ac5e";
  const stored = preferenceFilters({ view: "variante", categoryId, descendants: "1", gtin: "missing",
    stock: "unknown", sort: "brand", q: "operator input", limit: "50", offset: "20", productId: "other", status: "bad" });
  equal(stored.categoryId, categoryId);
  equal(stored.descendants, "1");
  equal(stored.limit, 50);
  equal(stored.sort, "brand");
  equal(stored.gtin, "missing");
  equal(stored.stock, "unknown");
  equal(stored.status, undefined);
  equal(Object.hasOwn(stored, "q"), false);
  equal(Object.hasOwn(stored, "offset"), false);
  equal(Object.hasOwn(stored, "productId"), false);
});

test("selection is unique and never includes items from a different page", () => {
  deepEqual(visibleSelection(["old", "one", "one", "two"], ["one", "current"]), ["one"]);
  deepEqual(visibleSelection(["old"], ["one", "current"]), []);
});

test("column configuration has bounded keyboard-driven reordering", () => {
  deepEqual(reorderColumns(["brand", "stock", "price"], "price", -1), ["brand", "price", "stock"]);
  deepEqual(reorderColumns(["brand", "stock"], "brand", -1), ["brand", "stock"]);
  deepEqual(reorderColumns(["brand", "stock"], "missing", 1), ["brand", "stock"]);
});
