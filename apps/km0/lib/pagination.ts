export const standardPageSizes = [10, 25, 50, 100] as const;
export const catalogueSearchDelay = 350;

type PageResults = { count?: number; total?: number; hasMore?: boolean };
export type NumberedPage = PageResults & (
  { offset: number; limit: number; pageNumber?: never } |
  { pageNumber: number; limit: number; offset?: never }
);
export type CursorPage = { previous?: string; next?: string; count?: number; total?: number; offset?: number; error?: boolean };
export type PageTarget = { offset: number; limit: number; pageNumber: number };
export type PageDestination = PageTarget | { cursor: string };
export type PageQueryKeys = { offset: string; limit: string };

const numbers = new Intl.NumberFormat("ro-RO");

function range(count: number | undefined, offset: number | undefined, total: number | undefined) {
  if (count === 0) return total === 0 || offset === 0 && total === undefined
    ? "0 rezultate"
    : "Niciun rezultat pe această pagină";
  if (count === undefined) return undefined;
  if (offset === undefined) return `${numbers.format(count)} rezultate pe această pagină`;
  const first = numbers.format(offset + 1);
  const last = numbers.format(offset + count);
  const positions = first === last ? first : `${first}–${last}`;
  return total === undefined ? `Rezultate ${positions}` : `${positions} din ${numbers.format(total)} rezultate`;
}

export function numberedPagination(page: NumberedPage) {
  const limit = page.limit;
  const offset = page.offset ?? (page.pageNumber - 1) * limit;
  const current = Math.floor(offset / limit) + 1;
  const last = page.total === undefined ? undefined : Math.max(1, Math.ceil(page.total / limit));
  const target = (pageNumber: number, size = limit): PageTarget => ({ pageNumber, limit: size, offset: (pageNumber - 1) * size });
  const previous = offset > 0 ? { ...target(current - 1 || 1), offset: Math.max(0, offset - limit) } : undefined;
  const next = (last === undefined ? page.hasMore : current < last)
    ? { ...target(current + 1), offset: offset + limit } : undefined;
  const nearby = [current - 1, current, current + 1].filter(number =>
    number >= 1 && (last !== undefined ? number <= last : number <= current || Boolean(next)));
  return {
    current, nearby, target, previous, next,
    first: offset > 0 ? target(1) : undefined,
    end: last !== undefined && current < last ? target(last) : undefined,
    range: range(page.count, offset, page.total),
  };
}

export function cursorPagination(page: CursorPage) {
  return {
    previous: !page.error && page.previous !== undefined ? { cursor: page.previous } : undefined,
    next: !page.error && page.next !== undefined ? { cursor: page.next } : undefined,
    range: page.error ? undefined : range(page.count, page.offset, page.total),
  };
}

export function paginationHref(base: string, state: Record<string, string | undefined>, destination?: PageDestination, includeSize = false,
  keys: PageQueryKeys = { offset: "offset", limit: "limit" }) {
  const [pathname, existing] = base.split("?");
  const query = new URLSearchParams(existing);
  for (const [key, value] of Object.entries(state)) if (value !== undefined && value !== "") query.set(key, value);
  query.delete(keys.offset);
  query.delete("cursor");
  if (destination && "cursor" in destination) query.set("cursor", destination.cursor);
  else if (destination) {
    if (destination.offset) query.set(keys.offset, String(destination.offset));
    if (includeSize) query.set(keys.limit, String(destination.limit));
  }
  return pathname + (query.size ? "?" + query.toString() : "");
}

export function filterHref(path: string, entries: Iterable<readonly [string, unknown]>) {
  const query = new URLSearchParams();
  for (const [key, value] of entries) {
    if (key === "offset" || key === "cursor" || key === "page") continue;
    if (typeof value === "string" && value.trim()) query.append(key, value.trim());
  }
  return path + (query.size ? "?" + query.toString() : "");
}
