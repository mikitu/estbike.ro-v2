import { universes, type UniverseId } from "./adventure";

export const destinationIndexPath = "/adventure-hub/destinatii";
export const destinationPageSize = 6;
export const destinationSorts = {
  recommended: "Recomandate",
  "name-asc": "Nume A–Z",
  "name-desc": "Nume Z–A",
  recent: "Recent adăugate",
} as const;

type SearchParams = Record<string, string | string[] | undefined>;
export type DestinationDiscoveryState = {
  universe?: UniverseId;
  q?: string;
  region?: string;
  activity?: string;
  season?: string;
  sort: keyof typeof destinationSorts;
  view: "cards" | "list";
  page: number;
};
const fields = ["q", "region", "activity", "season"] as const;

export function destinationState(raw: SearchParams): DestinationDiscoveryState {
  const read = (key: string) => {
    const value = raw[key];
    return typeof value === "string" ? value.trim().slice(0, 120) || undefined : undefined;
  };
  const universe = universes.find(item => item.slug === read("universe"))?.slug;
  const rawSort = read("sort");
  const sort = rawSort && Object.hasOwn(destinationSorts, rawSort) ? rawSort as keyof typeof destinationSorts
    : rawSort === "title" ? "name-asc" : rawSort === "updated" ? "recent" : "recommended";
  const rawPage = read("page");
  const page = rawPage && /^\d+$/.test(rawPage) ? Math.min(1000000, Math.max(1, Number(rawPage))) : 1;
  return { universe, q: read("q"), region: read("region"), activity: read("activity"), season: read("season"),
    sort, view: raw.view === "list" ? "list" : "cards", page };
}

function query(state: Partial<DestinationDiscoveryState>) {
  const params = new URLSearchParams();
  if (state.universe) params.set("universe", state.universe);
  for (const name of fields) if (state[name]) params.set(name, state[name]);
  if (state.sort && state.sort !== "recommended") params.set("sort", state.sort);
  if (state.view === "list") params.set("view", state.view);
  if (state.page && state.page > 1) params.set("page", String(state.page));
  return params;
}

export function destinationIndexHref(state: Partial<DestinationDiscoveryState> = {}) {
  const params = query(state);
  return destinationIndexPath + (params.size ? "?" + params : "");
}

export function destinationDiscoveryHref(slug: string, state: DestinationDiscoveryState) {
  const params = query(state);
  return destinationIndexPath + "/" + encodeURIComponent(slug) + (params.size ? "?" + new URLSearchParams({ lista: params.toString() }) : "");
}

export function destinationDiscoveryBack(value: string | string[] | undefined) {
  if (typeof value !== "string" || value.length > 900) return destinationIndexPath;
  return destinationIndexHref(destinationState(Object.fromEntries(new URLSearchParams(value))));
}

export function destinationMapHref(state: Partial<DestinationDiscoveryState>, page?: number) {
  const params = query({ ...state, page: undefined });
  params.delete("universe");
  if (state.universe) params.set("univers", state.universe);
  params.set("tip", "destination");
  if (page && page > 1) params.set("pagina", String(page));
  return "/adventure-map?" + params;
}

export function destinationMapState(raw: SearchParams) {
  return destinationState({ ...raw, universe: raw.univers, page: raw.pagina });
}
