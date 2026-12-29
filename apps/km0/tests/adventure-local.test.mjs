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

test("Experience calendar renders complete Monday-first ranges and a paginated agenda", {skip:!base||!cookieFile}, async () => {
  const cookie=(await readFile(cookieFile,"utf8")).trim();
  for (const [view,days] of [["agenda",35],["month",35],["week",7]]) {
    const url=new URL("/operatiuni/adventure-calendar?date=2027-01-11&limit=10&view="+view,base);
    const response=await fetch(url,{headers:{cookie:"km0_local_session="+cookie}});
    assert.equal(response.status,200);
    const html=await response.text();
    assert.match(html,/Afișare calendar/);
    assert.equal((html.match(/class="cal-cell"/g)??[]).length,days);
    assert.match(html,/luni, 11 ianuarie 2027/);
    if (view==="agenda") {
      assert.match(html,/class="cal-row"/);
      assert.ok((html.match(/class="cal-row"/g)??[]).length<=10);
    } else assert.match(html,/class="cal-event"/);
  }
});

test("Verification queue preserves filters, links to editors and handles empty results", {skip:!base||!cookieFile}, async () => {
  const cookie=(await readFile(cookieFile,"utf8")).trim();
  async function registry(query) {
    const url=new URL("/operatiuni/adventure-verificare?"+query,base);
    const response=await fetch(url,{headers:{cookie:"km0_local_session="+cookie}});
    assert.equal(response.status,200);
    return response.text();
  }
  const html=await registry("queue=attention&limit=10");
  assert.match(html,/Publicate cu probleme/);
  assert.match(html,/class="queue-action"/);
  assert.match(html,/\?tab=(gpx|acces|media|asocieri)/);
  assert.ok((html.match(/class="queue-row"/g)??[]).length<=10);
  const empty=await registry("queue=all&issue=absent-"+Date.now());
  assert.match(empty,/Nicio fișă pentru filtrele alese/);
  assert.doesNotMatch(empty,/class="queue-row"/);
});

test("Adventure registers expose actionable totals and accessible row headers", {skip:!base||!cookieFile}, async () => {
  const cookie=(await readFile(cookieFile,"utf8")).trim();
  for(const section of ["articole","sfaturi","destinatii","trasee","experiente","solicitari","organizatori"]) {
    const url=new URL("/operatiuni/adventure-"+section+"?limit=10",base);
    const response=await fetch(url,{headers:{cookie:"km0_local_session="+cookie}});
    assert.equal(response.status,200);
    const html=await response.text();
    assert.match(html,/class="queue-stats"/,section);
    assert.match(html,/class="queue-top"/,section);
    assert.match(html,/scope="row"/,section);
    assert.match(html,/aria-label="Rezultate pe pagină"/,section);
  }
});
