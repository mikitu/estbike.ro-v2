import type { PublicAdventureRecord } from "../../../packages/api-client/adventure";
import { adventureRead, detailHref, mediaHref, publicRoutePoints, routePhotoCreditPrefix, routePointPhoto, routeSourceLinks } from "./adventure-hub";
import type { UniverseId } from "./adventure";

import type { MapEntry, MapKind } from "./adventure-map-types";

export function mapEntryHref(kind: NonNullable<MapEntry["kind"]>, slug: string) {
  const key = { route: "traseu", destination: "destinatie", experience: "experienta" }[kind];
  return "/adventure-map?" + new URLSearchParams({ [key]: slug });
}

export function contextualMarkers(item: PublicAdventureRecord): MapEntry[] {
  const linked = item.linkedDestinations ?? [];
  const name = (value: string) => value.trim().normalize("NFC").toLocaleLowerCase("ro");
  const destination = item.kind === "destination";
  const results: MapEntry[] = [];
  if (item.position && (destination || !linked.some(place => place.position))) {
    results.push({ id: item.id, title: item.title, position: item.position, kind: destination ? "destination" : undefined,
      href: destination ? detailHref("destination", item.slug) : undefined });
  }
  for (const place of linked) {
    if (place.position) results.push({ id: place.id, title: place.title, position: place.position, kind: "destination",
      description: place.region ?? undefined, href: detailHref("destination", place.slug) });
  }
  const sources = routeSourceLinks(item.blocks);
  publicRoutePoints(item.details).forEach((point, index) => {
    if (!point.position) return;
    const image = routePointPhoto(item.media, point.name);
    const creditHref = image && sources.find(source => name(source.label) === name(routePhotoCreditPrefix + point.name))?.href;
    results.push({ id: item.id + ":point:" + index, title: point.name, position: point.position, description: point.description,
      pointIndex: index + 1, image: image ? mediaHref(image) : undefined, credit: image?.credit ?? undefined, creditHref });
  });
  for (const place of linked) {
    place.points.forEach((point, index) => {
      if (!point.position || results.some(entry => name(entry.title) === name(point.name))) return;
      results.push({ id: place.id + ":point:" + index, title: point.name, position: point.position, description: point.description ?? undefined });
    });
  }
  return results;
}

export async function exploreMap(filters: { universe?: UniverseId; kind?: MapKind; discipline?: string; electric?: "true"; page: number }) {
  const { universe, kind, discipline, electric, page } = filters;
  const paging = { limit: 48, offset: (page - 1) * 48 };
  const kindFilter = kind !== "event" ? kind : undefined;
  const detailKind = kindFilter === "route" || kindFilter === "experience" ? kindFilter : undefined;
  if (kind === "event") {
    const response = await adventureRead(client => client.sessions({ ...paging, events:"true", universe }));
    return { markers: (response.data?.items ?? []).flatMap(item => item.position ? [{
      id: item.id, title: item.title, position: item.position, kind: "experience" as const,
      href: detailHref("experience", item.slug),
    }] : []), more: (response.data?.total ?? 0) > paging.offset + paging.limit };
  }
  if (universe === "velo" && detailKind) {
    const response = await adventureRead(client => client.discovery({ ...paging, universe, kind: detailKind, discipline, electric }));
    if (response.data) {
      const lines: number[][][] = [];
      const markers = response.data.items.flatMap(item => {
        if (item.isDemo) return [];
        const geometry = !item.editorialConcept ? item.geometry : null;
        if (geometry) lines.push(...geometry.coordinates);
        const first = geometry?.coordinates[0]?.[0];
        const position = item.position ?? (first ? {longitude:first[0], latitude:first[1]} : null);
        return position ? [{ id: item.id, title: item.title, position, kind: detailKind,
          href: mapEntryHref(detailKind, item.slug) }] : [];
      });
      return { markers, lines, more: response.data.hasMore };
    }
  }
  const response = await adventureRead(client => client.browse({ ...paging, kind:kindFilter, universe, discipline, includeConcepts:"true", sort:"title" }));
  return { markers: (response.data?.items ?? []).flatMap(item =>
    !item.isDemo && item.position && (item.kind === "destination" || item.kind === "route" || item.kind === "experience")
      ? [{ id:item.id, title:item.title, position:item.position, kind:item.kind, href:mapEntryHref(item.kind,item.slug) }] : []),
    more:(response.data?.total ?? 0) > paging.offset + paging.limit, unavailable: !response.data };
}
