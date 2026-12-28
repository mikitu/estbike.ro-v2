import type { UniverseId } from "../../lib/adventure";

const discoveryPaths: Partial<Record<UniverseId, string>> = { velo: "/descopera/trasee-velo" };
export const discoveryPageSize = 6;
export const discoverySorts = {
  recommended: "Recomandate",
  distance: "Distanță",
  difficulty: "Dificultate",
  duration: "Durată",
  recent: "Publicate recent",
} as const;

type Sort = keyof typeof discoverySorts;
export type DiscoverySearchParams = Record<string, string | string[] | undefined>;
export type DiscoveryState = {
  q?: string;
  kind?: "route" | "experience";
  discipline?: string;
  region?: string;
  difficulty?: string;
  technicalDifficulty?: string;
  surface?: string;
  minKm?: string;
  maxKm?: string;
  minDuration?: string;
  maxDuration?: string;
  electric?: "true";
  sort?: Sort;
  pagina?: string;
};

export function discoveryHref(universe: UniverseId, query: DiscoveryState = {}) {
  const params = new URLSearchParams();
  const path = discoveryPaths[universe] ?? "/adventure-hub/exploreaza";
  if (!discoveryPaths[universe]) params.set("universe", universe);
  for (const [key, value] of Object.entries(query)) {
    if (value && !(key === "sort" && value === "recommended") && !(key === "pagina" && value === "1")) params.set(key, value);
  }
  return path + (params.size ? "?" + params.toString() : "");
}

export function discoveryState(raw: DiscoverySearchParams) {
  const read = (key: string) => typeof raw[key] === "string" ? raw[key].trim().slice(0, 120) || undefined : undefined;
  const number = (key: string, multiplier: number, max: number) => {
    const value = read(key);
    if (!value || !/^\d+(?:\.\d+)?$/.test(value) || Number(value) > max) return undefined;
    return Math.round(Number(value) * multiplier) / multiplier;
  };
  let minKm = number("minKm", 1000, 10_000), maxKm = number("maxKm", 1000, 10_000);
  let minDuration = number("minDuration", 1, 10_000_000), maxDuration = number("maxDuration", 1, 10_000_000);
  if (minKm != null && maxKm != null && minKm > maxKm) [minKm, maxKm] = [maxKm, minKm];
  if (minDuration != null && maxDuration != null && minDuration > maxDuration) [minDuration, maxDuration] = [maxDuration, minDuration];
  const kind = read("kind");
  const sort = (Object.keys(discoverySorts) as Sort[]).find(item => item === read("sort"));
  const page = Math.max(1, number("pagina", 1, 1_000_000) ?? 1);
  const state: DiscoveryState = {
    q: read("q"), kind: kind === "route" || kind === "experience" ? kind : undefined,
    discipline: read("discipline"), region: read("region"), difficulty: read("difficulty"),
    technicalDifficulty: read("technicalDifficulty"), surface: read("surface"), electric: read("electric") === "true" ? "true" : undefined,
    minKm: minKm?.toString(), maxKm: maxKm?.toString(), minDuration: minDuration?.toString(), maxDuration: maxDuration?.toString(),
    sort, pagina: page > 1 ? String(page) : undefined,
  };
  return {
    page, state,
    query: {
      q: state.q, kind: state.kind, discipline: state.discipline, region: state.region, difficulty: state.difficulty,
      technicalDifficulty: state.technicalDifficulty, surface: state.surface, electric: state.electric, sort: state.sort,
      limit: discoveryPageSize, offset: (page - 1) * discoveryPageSize,
      minDistance: minKm == null ? undefined : Math.round(minKm * 1000),
      maxDistance: maxKm == null ? undefined : Math.round(maxKm * 1000), minDuration, maxDuration,
    },
  };
}
