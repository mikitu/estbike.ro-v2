import type { PublicAdventureRecord } from "../../../packages/api-client/adventure";
import { adventureRead, detailHref, mediaHref, publicRoutePoints, routePhotoCreditPrefix, routePointPhoto, routeSourceLinks } from "./adventure-hub";
import type { UniverseId } from "./adventure";
import { destinationDetails, destinationPoints } from "./adventure-destination";

import type { MapEntry, MapKind } from "./adventure-map-types";

export function mapEntryHref(kind: NonNullable<MapEntry["kind"]>, slug: string, point?: string) {
  const key = { route: "traseu", destination: "destinatie", experience: "experienta" }[kind];
  return "/adventure-map?" + new URLSearchParams(point ? { [key]: slug, reper: point } : { [key]: slug });
}

export function contextualMarkers(item: PublicAdventureRecord): MapEntry[] {
  const linked = item.linkedDestinations ?? [];
  const name = (value: string) => value.trim().normalize("NFC").toLocaleLowerCase("ro");
  const destination = item.kind === "destination";
  const results: MapEntry[] = [];
  if (item.position && (destination || !linked.some(place => place.position))) {
    results.push({ id: item.id, title: item.title, position: item.position, kind: destination ? "destination" : undefined,
      href: destination ? detailHref("destination", item.slug) : undefined, universe: item.universes[0] });
  }
  for (const place of linked) {
    if (place.position) results.push({ id: place.id, title: place.title, position: place.position, kind: "destination",
      description: place.region ?? undefined, href: detailHref("destination", place.slug) });
  }
  const sources = routeSourceLinks(item.blocks);
  const points = destination ? destinationPoints(item) : publicRoutePoints(item.details);
  points.forEach((point, index) => {
    if (!point.position) return;
    const mediaId = "mediaId" in point ? point.mediaId : undefined;
    const image = (mediaId ? item.media.find(entry => entry.id === mediaId) : routePointPhoto(item.media, point.name)) as
      (PublicAdventureRecord["media"][number] & { sourceUrl?: string; licenseUrl?: string }) | undefined;
    const creditHref = image && sources.find(source => name(source.label) === name(routePhotoCreditPrefix + point.name))?.href;
    const pointSource = destinationDetails(item).sources?.find(source =>
      source.label.startsWith("OpenStreetMap · ") && name(source.label.slice("OpenStreetMap · ".length)) === name(point.name));
    results.push({ id: item.id + ":point:" + index, title: point.name, position: point.position, description: point.description,
      openStreetMap: destination && !!pointSource,
      pointIndex: index + 1, pointSlug: "slug" in point && typeof point.slug === "string" ? point.slug : undefined,
      image: image ? mediaHref(image) : undefined, credit: image?.credit ?? undefined,
      creditHref: image?.sourceUrl ?? creditHref, licenseHref: image?.licenseUrl });
  });
  for (const place of linked) {
    place.points.forEach((point, index) => {
      if (!point.position || results.some(entry => name(entry.title) === name(point.name))) return;
      results.push({ id: place.id + ":point:" + index, title: point.name, position: point.position, description: point.description ?? undefined });
    });
  }
  const links = destination ? item.destinationLinks : undefined;
  const bounds = destination ? destinationDetails(item).bounds : undefined;
  for (const related of [...(links?.routes ?? []), ...(links?.experiences ?? [])]) {
    if (related.isDemo || (related.kind !== "route" && related.kind !== "experience")) continue;
    const first = related.geometry?.coordinates[0]?.[0];
    const position = related.position ?? (first ? { longitude: first[0], latitude: first[1] } : undefined);
    if (!position || results.some(marker => marker.position.latitude === position.latitude && marker.position.longitude === position.longitude)) continue;
    if (bounds && (position.longitude < bounds.west || position.longitude > bounds.east
      || position.latitude < bounds.south || position.latitude > bounds.north)) continue;
    results.push({ id: related.id, title: related.title, position, kind: related.kind, description: related.summary, universe: related.universes[0],
      href: detailHref(related.kind, related.slug), image: related.hero ? mediaHref(related.hero) : undefined });
  }
  return results;
}

const mapBatchSize = 100;

async function readMapItems<T>(load: (paging: { limit: number; offset: number }) => Promise<{ items: T[]; total: number }>) {
  const items: T[] = [];
  for (let offset = 0; offset <= 2147483647; offset += mapBatchSize) {
    const batch = await load({ limit: mapBatchSize, offset });
    items.push(...batch.items);
    if (!batch.items.length || offset + mapBatchSize >= batch.total) break;
  }
  return items;
}

export async function exploreDestinations(filters: {
  universe?: UniverseId; q?: string; region?: string; activity?: string; season?: string;
  sort: "recommended" | "name-asc" | "name-desc" | "recent";
}) {
  return adventureRead(async client => {
    const first = await client.destinations({ ...filters, page:1, pageSize:mapBatchSize });
    const items = [...first.items];
    for (let page = 2; page <= Math.min(first.pagination.totalPages, 10000); page++) {
      const next = await client.destinations({ ...filters, page, pageSize:mapBatchSize });
      if (next.pagination.page !== page || !next.items.length) break;
      items.push(...next.items);
    }
    return { items, facets:first.facets };
  });
}

export async function exploreMap(filters: { universe?: UniverseId; kind?: MapKind; discipline?: string; electric?: "true"; q?: string }) {
  const { universe, kind, discipline, electric, q } = filters;
  const kindFilter = kind !== "event" ? kind : undefined;
  const detailKind = kindFilter === "route" || kindFilter === "experience" ? kindFilter : undefined;
  if (kind === "event") {
    const response = await adventureRead(client => readMapItems(paging => client.sessions({ ...paging, events:"true", universe })));
    return { markers: (response.data ?? []).flatMap(item => item.position ? [{
      id: item.id, title: item.title, position: item.position, kind: "experience" as const,
      href: detailHref("experience", item.slug), slug: item.slug, universe,
    }] : []), unavailable: !response.data };
  }
  if (universe === "velo" && detailKind) {
    const response = await adventureRead(client => readMapItems(paging => client.discovery({ ...paging, universe, kind: detailKind, discipline, electric, q })));
    if (response.data) {
      const lines: number[][][] = [];
      const markers = response.data.flatMap(item => {
        if (item.isDemo) return [];
        const geometry = !item.editorialConcept ? item.geometry : null;
        if (geometry) lines.push(...geometry.coordinates);
        const first = geometry?.coordinates[0]?.[0];
        const position = item.position ?? (first ? {longitude:first[0], latitude:first[1]} : null);
        return position ? [{ id: item.id, title: item.title, position, kind: detailKind,
          href: detailHref(detailKind, item.slug), slug: item.slug, universe, description: item.summary,
          image: item.hero ? mediaHref(item.hero) : undefined, credit: item.hero?.credit ?? undefined }] : [];
      });
      return { markers, lines };
    }
  }
  const response = await adventureRead(client => readMapItems(paging => client.browse({ ...paging, kind:kindFilter, universe, discipline, q, includeConcepts:"true", sort:"title" })));
  return { markers: (response.data ?? []).flatMap(item =>
    !item.isDemo && item.position && (item.kind === "destination" || item.kind === "route" || item.kind === "experience")
      ? [{ id:item.id, title:item.title, position:item.position, kind:item.kind, href:detailHref(item.kind,item.slug), slug:item.slug,
        universe:universe ?? item.universes[0], description:item.summary,
        image:item.hero ? mediaHref(item.hero) : undefined, credit:item.hero?.credit ?? undefined }] : []),
    unavailable: !response.data };
}
