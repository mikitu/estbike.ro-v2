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
  for (const [slug, activity] of [["delta-dunarii-bike", "touring"], ["transbucegi-road", "road"], ["colinele-dobrogei", "gravel"], ["prin-satele-sasesti-ale-transilvaniei", "gravel"]]) {
    const response = await get("/adventure-hub/trasee/" + slug);
    assert.equal(response.status, 200, slug);
    const html = await response.text();
    assert.match(html, new RegExp(`src="/assets/adventure/velo/${activity}-kit-illustration\\.webp"`), slug);
    assert.match(html, new RegExp(`href="/build-your-kit\\?univers=velo&amp;activitate=${activity}&amp;sursa=adventure_hub"`), slug);
  }
});

test("Clisura Dunării shows a planning overlay on both maps without navigation", {skip: !base}, async () => {
  const slug = "clisura-dunarii";
  for (const path of [`/adventure-hub/trasee/${slug}`, `/adventure-map?traseu=${slug}`]) {
    const response = await get(path);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Traseu orientativ/);
    assert.match(html, /clisura-relief\.webp/);
    assert.match(html, /Golful Mraconia/);
    assert.doesNotMatch(html, /Descarcă GPX|GPX oficial|href="[^"]*\.gpx"/i);
  }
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

test("Saschiz gravel keeps its village stops and kit without navigation", {skip: !base}, async () => {
  const slug = "o-zi-pe-dealurile-tarnavelor";
  const response = await get("/adventure-hub/trasee/" + slug);
  assert.equal(response.status, 200);
  const html = await response.text();
  const map = await get("/adventure-map?traseu=" + slug);
  assert.equal(map.status, 200);
  for (const page of [html, await map.text()]) {
    assert.match(page, /Traseu orientativ/);
    assert.match(page, /tarnave-relief\.webp/);
    assert.doesNotMatch(page, /Descarcă GPX|GPX oficial|href="[^"]*\.gpx"/i);
  }
  for (const village of ["Saschiz", "Cloașterf", "Criț"]) assert.ok(html.includes(village));
  for (const stop of [1, 2, 3]) assert.ok(html.includes(`traseu=${slug}&amp;reper=${stop}#harta`));
  assert.match(html, /activitate=gravel&amp;sursa=adventure_hub/);
  assert.match(html, /gravel-kit-illustration\.webp/);
});

for (const [slug, relief, landmark] of [
  ["ocolul-lacului-colibita", "colibita-relief.webp", "Barajul Colibița"],
  ["prin-padurile-si-dealurile-brasovului", "brasov-relief.webp", "Pietrele lui Solomon"],
  ["maramures-drumuri-si-sate", "breb-relief.webp", "Hoteni"],
  ["transalpina-pe-doua-roti", "transalpina-relief.webp", "Rânca"],
  ["printre-padurile-bucovinei", "bucovina-relief.webp", "Voroneț"],
  ["valea-prahovei-pe-doua-roti", "sinaia-relief.webp", "Bulevardul Carol I"],
  ["colinele-dobrogei", "babadag-relief.webp", "Slava Cercheză"],
]) {
  test(`${slug} shows planning context without GPX on both maps`, { skip: !base }, async () => {
    for (const path of [`/adventure-hub/trasee/${slug}`, `/adventure-map?traseu=${slug}`]) {
      const response = await get(path);
      assert.equal(response.status, 200);
      const html = await response.text();
      assert.match(html, /Traseu orientativ/);
      assert.ok(html.includes(relief), path);
      assert.ok(html.includes(landmark), path);
      assert.doesNotMatch(html, /Descarcă GPX|GPX oficial|href="[^"]*\.gpx"/i);
    }
  });
}

test("Colibița has a closed planning loop with no repeated interior nodes", async () => {
  const { readFile } = await import("node:fs/promises");
  const line = JSON.parse(await readFile(new URL("../components/adventure/colibita-planning-line.json", import.meta.url), "utf8"));
  assert.deepEqual(line[0], line.at(-1));
  assert.equal(new Set(line.map(point => point.join(","))).size, line.length - 1);
  assert.ok(line.every(([lon, lat]) => lon > 24.87 && lon < 24.98 && lat > 47.13 && lat < 47.19));
});

test("Saxon villages links to the gravel pressure guide and the VELO parts category", { skip: !base }, async () => {
  const route = await get("/adventure-hub/trasee/prin-satele-sasesti-ale-transilvaniei");
  assert.equal(route.status, 200);
  const readings = (await route.text()).match(/<ul class="rf-readings">([\s\S]*?)<\/ul>/)?.[1];
  assert.ok(readings, "Missing related guides");
  const links = Array.from(readings.matchAll(/href="([^"]+)"/g), match => match[1]);
  assert.deepEqual(links.slice(0, 2), [
    "/adventure-hub/articole/presiune-pneuri-gravel",
    "/adventure-hub/articole/trusa-pana",
  ]);

  const guide = await get(links[0]);
  assert.equal(guide.status, 200);
  const parts = (await guide.text()).match(/<h3>Accesorii tubeless<\/h3>\s*<p>[^<]*<\/p>\s*<a [^>]*href="([^"]+)"/)?.[1];
  assert.equal(parts, "/echipamente/piese-consumabile?univers=velo");
  const category = await get(parts);
  assert.equal(category.status, 200);
  assert.equal(category.url, new URL(parts, base).href);
  assert.match(await category.text(), /<title>Piese &amp; Consumabile/);
});

for (const [slug, count] of [["tura-cu-cortul-retezat", 1], ["bikepacking-prin-transilvania", 2]]) {
  test(`${slug} keeps separate editorial segments on both maps without a navigable track`, {skip:!base}, async () => {
    const detail = await (await get("/adventure-hub/experiente/" + slug)).text();
    const map = await (await get("/adventure-map?experienta=" + slug)).text();
    assert.equal(detail.match(/<g [^>]*data-planning-line/g)?.length, count);
    assert.match(detail, /Itinerar orientativ/);
    assert.equal(map.match(/<polyline class="am-planning-track"/g)?.length, count);
    assert.match(map, /Traseu orientativ/);
    assert.doesNotMatch(map, /<polyline class="am-track"|href="[^"]*\.gpx/i);
  });
}

for (const circuit of ["apuseni-gravel", "bucovina-mtb"]) test(`${circuit} is one clockwise loop with no repeated interior nodes`, async () => {
  const { readFile } = await import("node:fs/promises");
  const segments = JSON.parse(await readFile(new URL(`../components/adventure/${circuit}-planning-line.json`, import.meta.url), "utf8"));
  assert.equal(segments.length, 1);
  const [line] = segments;
  assert.deepEqual(line.at(-1), line[0]);
  assert.equal(new Set(line.map(point => point.join(","))).size, line.length - 1);
  const area = line.slice(1).reduce((sum, [x, y], i) => sum + line[i][0] * y - x * line[i][1], 0);
  assert.ok(area < 0);
});
