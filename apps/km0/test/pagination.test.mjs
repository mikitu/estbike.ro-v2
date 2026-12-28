import { deepStrictEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { cursorPagination, filterHref, numberedPagination, paginationHref, paginationSlots } from "../../../packages/ui/pagination-model.ts";

const path = "/operatiuni/produse";

test("offset pagination has a disabled first and previous control on the first page", () => {
  const page = numberedPagination({ offset: 0, limit: 25, count: 25, total: 64 });
  equal(page.first, undefined);
  equal(page.previous, undefined);
  deepStrictEqual(page.nearby, [1, 2]);
  equal(page.next.offset, 25);
  equal(page.end.offset, 50);
  equal(page.range, "1–25 din 64 rezultate");
});

test("page-number input reaches the authoritative last page and disables forward navigation", () => {
  const page = numberedPagination({ pageNumber: 3, limit: 25, count: 14, total: 64 });
  equal(page.current, 3);
  deepStrictEqual(page.nearby, [2, 3]);
  equal(page.previous.offset, 25);
  equal(page.first.offset, 0);
  equal(page.next, undefined);
  equal(page.end, undefined);
  equal(page.range, "51–64 din 64 rezultate");
});

test("changing size returns to the first page while retaining search, filters and selection", () => {
  const page = numberedPagination({ offset: 50, limit: 25, total: 100 });
  const href = paginationHref(path + "?offset=50&cursor=old", { q: "helmet", status: "draft", productId: "selected", sort: "name" }, page.target(1, 50), true);
  const query = new URL(href, "https://example.test").searchParams;
  deepStrictEqual(Object.fromEntries(query), { q: "helmet", status: "draft", productId: "selected", sort: "name", limit: "50" });
});

test("changing search or filters drops paging while keeping context and nonempty filters", () => {
  equal(filterHref(path, [["q", "  Airoh "], ["status", "draft"], ["brand", ""], ["offset", "50"], ["page", "3"], ["cursor", "old"], ["limit", "25"]]),
    path + "?q=Airoh&status=draft&limit=25");
  equal(filterHref(path, [["q", ""], ["status", ""], ["productId", "selected"], ["offset", "25"]]),
    path + "?productId=selected");
});

test("hasMore exposes the next page and a range without inventing a total or last page", () => {
  const page = numberedPagination({ offset: 25, limit: 25, count: 25, hasMore: true });
  deepStrictEqual(page.nearby, [1, 2, 3]);
  equal(page.next.offset, 50);
  equal(page.end, undefined);
  equal(page.range, "Rezultate 26–50");
  const tail = numberedPagination({ offset: 50, limit: 25, count: 4, hasMore: false });
  deepStrictEqual(tail.nearby, [2, 3]);
  equal(tail.next, undefined);
  equal(tail.end, undefined);
});

test("cursor targets remain opaque and retain filters", () => {
  const page = cursorPagination({ previous: "p+", next: "n/=", count: 10 });
  deepStrictEqual(page.previous, { cursor: "p+" });
  equal(page.range, "10 rezultate pe această pagină");
  equal(paginationHref(path, { category: "casti", offset: "25" }, page.next), path + "?category=casti&cursor=n%2F%3D");
});

test("distinguishes no matches on the first page from an empty noninitial page", () => {
  const empty = numberedPagination({ offset: 0, limit: 25, count: 0, total: 0 });
  equal(empty.range, "0 rezultate");
  equal(empty.next ?? empty.end ?? empty.previous ?? empty.first, undefined);
  const outOfRange = numberedPagination({ offset: 50, limit: 25, count: 0, hasMore: false });
  equal(outOfRange.range, "Niciun rezultat pe această pagină");
  equal(outOfRange.first.offset, 0);
});

test("an API error hides the result count and makes old cursor targets unavailable", () => {
  const page = cursorPagination({ previous: "old", next: "old", count: 0, total: 0, error: true });
  deepStrictEqual(page, { previous: undefined, next: undefined, range: undefined });
});

test("known results collapse ranges without duplicating anchors or creating single-item gaps", () => {
  deepStrictEqual(paginationSlots(8, 24), [1, "earlier", 7, 8, 9, "later", 24]);
  deepStrictEqual(paginationSlots(1, 24), [1, 2, 3, "later", 24]);
  deepStrictEqual(paginationSlots(24, 24), [1, "earlier", 22, 23, 24]);
  deepStrictEqual(paginationSlots(7, 24, 2), [1, "earlier", 5, 6, 7, 8, 9, "later", 24]);
  deepStrictEqual(paginationSlots(2, 5), [1, 2, 3, 4, 5]);
  deepStrictEqual(paginationSlots(1, 1), [1]);
});

test("unknown totals offer the supported next page while stale known offsets can recover", () => {
  deepStrictEqual(paginationSlots(4, undefined, 1, true), [3, 4, 5]);
  deepStrictEqual(paginationSlots(4, undefined, 1, false), [3, 4]);
  const stale = numberedPagination({ pageNumber: 50, limit: 25, count: 0, total: 64 });
  equal(stale.previous.pageNumber, 3);
  equal(stale.next, undefined);
});
