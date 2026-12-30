import assert from "node:assert/strict";
import { test } from "node:test";

const web = process.env.SHOWROOM_WEB_TEST_URL;
const api = process.env.ESTBIKE_API_BASE_URL;

/** Read the server-rendered tab, excluding Next.js hydration data. */
async function tabTotal(path, params) {
  const response = await fetch(new URL(path + "?" + params, web));
  assert.equal(response.status, 200, path);
  const html = (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  return html.match(/Modele \((\d+)\)/)?.[1];
}

/** Use the public catalogue as an independent source of per-brand totals. */
async function catalogue(path, params) {
  const url = new URL("/v1/public/website/page", api);
  url.search = new URLSearchParams({path, ...params}).toString();
  const response = await fetch(url);
  assert.equal(response.status, 200, url.href);
  return (await response.json()).listing;
}

test("manufacturer tabs match public counts including zero, pagination and secondary tabs", {skip: !web || !api}, async t => {
  const failures = [];
  let checked = 0;
  for (const univers of ["velo","moto","atv-ssv","snow","marine"]) {
    const listing = await catalogue("/vehicule", {univers});
    const brands = listing.facets.find(facet => facet.key === "marca").choices;
    const expected = new Map(brands.map(({value,count}) => [value,count]));
    // The directory also links published profiles that have no models in the facets yet.
    const directory = await fetch(new URL("/vehicule/marci?univers="+univers, web));
    assert.equal(directory.status, 200);
    const links = (await directory.text()).matchAll(/href="\/vehicule\/marca\/([a-z0-9-]+)\?/g);
    for (const [,slug] of links) {
      const canonical = slug === "segway-powersports" ? "segway" : slug;
      if (!expected.has(slug)) expected.set(slug, (await catalogue("/vehicule/marca/"+canonical, {univers})).total);
    }
    if (expected.has("segway")) expected.set("segway-powersports", expected.get("segway"));
    for (const [brand,total] of expected) {
      const cases = [new URLSearchParams({univers,sursa:"universe_page"})];
      if (brand === "orbea" || brand === "linhai") {
        cases.push(new URLSearchParams({univers,tab:"despre"}));
        if (total > 6) cases.push(new URLSearchParams({univers,pagina:"2"}));
      }
      for (const params of cases) {
        const actual = await tabTotal("/vehicule/marca/"+brand, params);
        checked++;
        if (actual !== String(total)) failures.push({brand,params:String(params),total,actual});
      }
    }
    t.diagnostic(univers + " – " + expected.size + " brands checked");
  }
  assert.ok(checked > 0);
  assert.deepEqual(failures, []);
});
