import assert from "node:assert/strict";
import { test } from "node:test";

const base = process.env.ADVENTURE_WEB_TEST_URL;
if (base && !["127.0.0.1","localhost","[::1]"].includes(new URL(base).hostname))
  throw new Error("Use a local WEB instance.");
const get = path => fetch(new URL(path,base));

test("Adventure public entry points preserve navigation and show honest empty states", {skip:!base}, async () => {
  const hub = await get("/adventure-hub");
  assert.equal(hub.status,200);
  const html = await hub.text();
  assert.match(html,/Destinații recomandate/);
  assert.match(html,/Trasee verificate/);
  assert.match(html,/adventure-hub\/exploreaza/);

  const snow = await get("/descopera/trasee-snow");
  assert.equal(snow.status,200);
  assert.match(await snow.text(),/Destinații de explorat/);

  const browse = await get("/adventure-hub/exploreaza?universe=snow&q=qa-adventure");
  assert.equal(browse.status,200);
  assert.match(await browse.text(),/Nu există rezultate pentru filtrele selectate/);
});

test("The route index includes public editorial route proposals", {skip:!base}, async () => {
  const index = await get("/adventure-hub/trasee");
  assert.equal(index.status, 200);
  assert.match(await index.text(), /href="\/adventure-hub\/trasee\/[^"]+"/);

  const filtered = await get("/adventure-hub/trasee?q=Delta+Dun%C4%83rii+Bike");
  assert.equal(filtered.status, 200);
  const html = await filtered.text();
  assert.match(html, /href="\/adventure-hub\/trasee\/delta-dunarii-bike"/);
  assert.match(html, /Idee de tură/);
});

test("Route Detail pairs discipline-specific kit photos with the matching configurator", {skip:!base}, async () => {
  for (const [slug, activity] of [["delta-dunarii-bike", "touring"], ["transbucegi-road", "road"]]) {
    const response = await get("/adventure-hub/trasee/" + slug);
    assert.equal(response.status, 200, slug);
    const html = await response.text();
    assert.match(html, new RegExp(`src="/assets/adventure/velo/${activity}-kit-illustration\\.webp"`), slug);
    assert.match(html, new RegExp(`href="/build-your-kit\\?univers=velo&amp;activitate=${activity}&amp;sursa=adventure_hub"`), slug);
  }

  const gravel = await get("/adventure-hub/trasee/colinele-dobrogei");
  assert.equal(gravel.status, 200);
  const html = await gravel.text();
  assert.doesNotMatch(html, /class="rf-panel rf-kit"/);
  assert.match(html, /href="\/build-your-kit\?univers=velo&amp;activitate=gravel&amp;sursa=adventure_hub"/);
});

test("Ciucaș shows a planning overlay on both maps without navigation", {skip: !base}, async () => {
  const slug = "pe-sub-crestele-ciucasului";
  for (const path of [`/adventure-hub/trasee/${slug}`, `/adventure-map?traseu=${slug}`]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Traseu orientativ/);
    assert.match(html, /ciucas-relief\.webp/);
    assert.match(html, /Poiana Stânii/);
    assert.doesNotMatch(html, /Descarcă GPX|GPX oficial|href="[^"]*\.gpx"/i);
  }
});
