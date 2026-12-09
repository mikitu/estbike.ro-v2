import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { matchesWebsiteRoute, websitePages } from "../lib/website-pages.ts";

test("KM0 maps every public Next.js page exactly once", () => {
  const root = fileURLToPath(new URL("../../web/app/", import.meta.url));
  const routes = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((file) => file.isFile() && file.name === "page.tsx")
    .map((file) => "/" + relative(root, file.parentPath).split(sep).filter((part) => !part.startsWith("(")).join("/"))
    .sort();
  const ids = websitePages.map((page) => page.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(websitePages.map((page) => page.route).sort(), routes);
});

test("dynamic page lookups accept only addresses matching the selected route", () => {
  assert.ok(matchesWebsiteRoute("/vehicule/[brandSlug]/[modelSlug]", "/vehicule/suzuki/v-strom-800de"));
  assert.ok(matchesWebsiteRoute("/my-garage/[...segments]", "/my-garage/vehicule/123/editare"));
  assert.ok(!matchesWebsiteRoute("/my-garage/[...segments]", "/my-garage"));
  assert.ok(!matchesWebsiteRoute("/produse/[slug]", "/produse/test?promo=true"));
  assert.ok(!matchesWebsiteRoute("/produse/[slug]", "/produse/test/editare"));
  assert.ok(!matchesWebsiteRoute("/produse/[slug]", "//produse/test"));
});
