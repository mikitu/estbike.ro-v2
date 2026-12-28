import assert from "node:assert/strict";
import { test } from "node:test";
import { bucharestInstant, decimalMinor, localDateInput, promotionMoney } from "../features/promotions/model.ts";
import { paginationHref } from "../../../packages/ui/pagination-model.ts";

test("formats exact minor units and validates operator decimals", () => {
  assert.equal(decimalMinor("12,30"), "1230");
  assert.equal(decimalMinor("12.345"), undefined);
  assert.equal(decimalMinor("0"), "0");
  assert.equal(promotionMoney("1230", "RON").replace(/\s/g, " "), "12,30 RON");
  assert.match(promotionMoney("900719925474099311", "RON"), /,11/);
});

test("campaign windows use Bucharest time and reject invalid and ambiguous wall time", () => {
  assert.equal(bucharestInstant("2026-12-09T15:00"), "2026-12-09T13:00:00.000Z");
  assert.equal(localDateInput("2026-07-10T13:00:00.123Z"), "2026-07-10T16:00:00.123");
  assert.equal(bucharestInstant("2026-03-29T03:30"), undefined);
  assert.equal(bucharestInstant("2026-10-25T03:30"), undefined);
  assert.equal(bucharestInstant("2026-02-31T10:00"), undefined);
});

test("paging campaign code rows preserves the campaign directory's position", () => {
  const href = paginationHref("/operatiuni/promotii", { view: "coduri", campaign: "abc", offset: "75", limit: "25" },
    { offset: 10, limit: 10, pageNumber: 2 }, true, { offset: "codeOffset", limit: "codeLimit" });
  const params = new URL(href, "http://localhost").searchParams;
  assert.equal(params.get("offset"), "75");
  assert.equal(params.get("codeOffset"), "10");
  assert.equal(params.get("codeLimit"), "10");
  assert.equal(params.get("campaign"), "abc");
});
