import assert from "node:assert/strict";
import { test } from "node:test";

const base = process.env.KM0_TEST_URL ?? "http://127.0.0.1:3011";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname)) throw new Error("Use only a local KM0 instance.");

const get = (path, options = {}) => fetch(new URL(path, base), { redirect: "manual", ...options });

test("management routes require an API-backed session, even with a forged cookie", async () => {
  for (const cookie of [undefined, `km0_local_session=9999999999.${"f".repeat(64)}`]) {
    const response = await get("/operatiuni/clienti", { headers: cookie ? { cookie } : undefined });
    const html = await response.text();
    assert.ok(response.headers.get("location") === "/" || /NEXT_REDIRECT|<meta[^>]+url=\//i.test(html));
    assert.doesNotMatch(html, /Adaugă client|DEV_STAFF_TOKEN|ks_[A-Za-z0-9_-]{43}/);
  }
});

test("only the access page is available without a session and indexing is disabled", async () => {
  const response = await get("/");
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /Intră în KM0/);
  assert.match(html, /noindex, nofollow/);
  assert.doesNotMatch(html, /ks_[A-Za-z0-9_-]{43}/);
});

test("protected write attempts without the expected origin are rejected", async () => {
  const html = await (await get("/")).text();
  const action = html.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(action, "Run KM0 in local-api mode to exercise the login server action");
  const form = new FormData();
  form.set(action, "");
  form.set("code", process.env.KM0_TEST_ACCESS_CODE ?? "malicious-test-origin");
  const response = await get("/", { method: "POST", headers: { origin: "https://example.test" }, body: form });
  assert.ok(response.status >= 400);
  assert.equal(response.headers.get("set-cookie"), null);
});

test("limited staff can view locations but cannot see or open CRM", { skip: process.env.KM0_TEST_VIEWER !== "true" }, async () => {
  const html = await (await get("/")).text();
  const action = html.match(/name="(\$ACTION_ID_[^"]+)"/)?.[1];
  assert.ok(action && process.env.KM0_TEST_ACCESS_CODE);
  const form = new FormData();
  form.set(action, "");
  form.set("code", process.env.KM0_TEST_ACCESS_CODE);
  const login = await get("/", { method: "POST", headers: { origin: new URL(base).origin }, body: form });
  const cookie = login.headers.getSetCookie().find((entry) => entry.startsWith("km0_local_session="));
  assert.ok(cookie);
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Strict/i);
  const headers = { cookie: cookie.split(";")[0] };
  const locations = await (await get("/operatiuni/locatii", { headers })).text();
  assert.match(locations, /Magazine și locații/);
  assert.doesNotMatch(locations, /href="\/operatiuni\/clienti"|Adaugă locație/);
  const denied = await (await get("/operatiuni/clienti", { headers })).text();
  assert.match(denied, /Acces restricționat/);
  assert.doesNotMatch(denied, /Client de verificare KM0|Adaugă client|ks_[A-Za-z0-9_-]{43}/);
});
