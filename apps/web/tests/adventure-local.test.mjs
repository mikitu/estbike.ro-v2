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
