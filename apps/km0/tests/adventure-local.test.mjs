import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const base = process.env.ADVENTURE_KM0_TEST_URL;
const cookieFile = process.env.ADVENTURE_KM0_TEST_COOKIE_FILE;
if (base && !["127.0.0.1","localhost","[::1]"].includes(new URL(base).hostname))
  throw new Error("Use a local KM0 instance.");

test("Adventure management requires a staff session and reads local fixtures", {skip:!base||!cookieFile}, async () => {
  const url = new URL("/operatiuni/adventure-destinatii?q=Rodnei",base);
  const unauthenticated = await fetch(url,{redirect:"manual"});
  assert.doesNotMatch(await unauthenticated.text(),/Munții Rodnei/);
  const cookie=(await readFile(cookieFile,"utf8")).trim();
  const response=await fetch(url,{headers:{cookie:"km0_local_session="+cookie}});
  assert.equal(response.status,200);
  const html=await response.text();
  assert.match(html,/Munții Rodnei/);
  assert.match(html,/Experiență digitală/);
  const routes=await fetch(new URL("/operatiuni/adventure-trasee/4a912137-01ec-4704-85c3-000000000022?tab=gpx",base),{
    headers:{cookie:"km0_local_session="+cookie},
  });
  assert.equal(routes.status,200);
  assert.match(await routes.text(),/Geometria înregistrată în fișierul GPX/);
});
