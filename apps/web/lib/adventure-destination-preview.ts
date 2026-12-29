import { readFile } from "node:fs/promises";
import { headers } from "next/headers";
import type { PublicAdventureCard } from "../../../packages/api-client/adventure";
import { adventureRead } from "./adventure-hub";
import type { DestinationDetails, DestinationRecord, DestinationRelation } from "./adventure-destination";

type Relation = { id: string; slug: string };
type PreviewManifest = {
  version: 1;
  target: Relation;
  content: { title: string; summary: string; subtitle?: string; details: DestinationDetails };
  media: (DestinationRecord["media"][number] & { provenance?: string; licenseUrl?: string; rights: string })[];
  relations: { routes: Relation[]; experiences: Relation[]; collections: Relation[]; destinations: Relation[] };
};

const local = new Set(["localhost", "127.0.0.1", "[::1]"]);

export async function localPreviewFile<T>(path: string | undefined): Promise<T | undefined> {
  const apiHost = URL.parse(process.env.ESTBIKE_API_BASE_URL ?? "")?.hostname;
  if (!path || !apiHost || !local.has(apiHost) || process.env.NODE_ENV !== "development") return;
  const requestHost = URL.parse("http://" + (await headers()).get("host"))?.hostname;
  if (!requestHost || !local.has(requestHost)) return;
  return JSON.parse(await readFile(path, "utf8")) as T;
}

type ProposedMedia = DestinationRecord["media"][number] & { provenance?: string; licenseUrl?: string; rights: string };

function clearedMedia(media: ProposedMedia[]) {
  return media.filter(media => media.rights === "cleared").map(({
    id, role, reference, alt, caption, credit, illustrative, provenance, licenseUrl,
  }) => ({ id, role, reference, alt, caption, credit, illustrative, sourceUrl: provenance, licenseUrl }));
}

type CoverManifest = { version: 1; records: { id: string; slug: string; media: ProposedMedia }[] };

export async function previewDestinationCards<T extends Pick<PublicAdventureCard, "id" | "slug" | "title" | "summary" | "details" | "hero">>(items: T[]) {
  const [covers, editorial] = await Promise.all([
    localPreviewFile<CoverManifest>(process.env.ESTBIKE_DESTINATION_COVERS_PREVIEW_MANIFEST),
    localPreviewFile<PreviewManifest>(process.env.ESTBIKE_DESTINATION_PREVIEW_MANIFEST),
  ]);
  return items.map(item => {
    const proposed = covers?.version === 1 ? covers.records.find(record => record.id === item.id && record.slug === item.slug) : undefined;
    const content = editorial?.version === 1 && editorial.target.id === item.id && editorial.target.slug === item.slug ? editorial.content : undefined;
    const candidate = proposed && (!item.hero || item.hero.id === proposed.media.id) ? [proposed.media]
      : content && editorial ? editorial.media.filter(media => media.role === "hero") : [];
    const hero = clearedMedia(candidate)[0];
    if (!hero && !content) return item;
    return { ...item, hero: hero ?? item.hero, title: content?.title ?? item.title, summary: content?.summary ?? item.summary,
      details: { ...item.details, ...content?.details } };
  });
}

async function destinationPreview(item: DestinationRecord): Promise<DestinationRecord | undefined> {
  if (item.isDemo) return;
  const manifest = await localPreviewFile<PreviewManifest>(process.env.ESTBIKE_DESTINATION_PREVIEW_MANIFEST);
  if (manifest?.version !== 1 || manifest.target.id !== item.id || manifest.target.slug !== item.slug) return;
  const { title, summary, subtitle, details } = manifest.content;
  const { relations } = manifest;
  const resolve = async (kind: PublicAdventureCard["kind"], entries: Relation[]) => {
    const records = await Promise.all(entries.map(async ({ id, slug }) => {
      const response = await adventureRead(client => client.detail(kind, slug));
      const record = response.data;
      if (!record || record.id !== id || record.isDemo) return null;
      const { title, summary, universes, details, position, hero, editorialConcept, isDemo, disciplines, geometry } = record;
      return { id, kind, slug, title, summary, universes, details, position, hero, editorialConcept, isDemo, disciplines, geometry };
    }));
    return records.filter(record => record !== null);
  };
  const [routes, experiences, collections, destinations] = await Promise.all([
    resolve("route", relations.routes), resolve("experience", relations.experiences),
    resolve("season", relations.collections), resolve("destination", relations.destinations),
  ]);
  const proposed = clearedMedia(manifest.media);
  const replaced = new Set(proposed.map(media => media.id));
  const media = [...proposed, ...item.media.filter(existing => !replaced.has(existing.id))];

  const canonical = item.destinationLinks;
  const merge = (existing: DestinationRelation[] = [], additions: DestinationRelation[]) =>
    [...new Map([...existing, ...additions].map(record => [record.id, record])).values()];
  return {
    ...item, title, summary, details: { ...item.details, ...details, subtitle },
    media, hero: proposed.find(media => media.role === "hero") ?? item.hero,
    destinationLinks: {
      routes: merge(canonical?.routes, routes),
      experiences: merge(canonical?.experiences, experiences),
      collections: merge(canonical?.collections, collections),
      destinations: merge(canonical?.destinations, destinations),
    },
  } satisfies DestinationRecord;
}

export async function loadDestination(slug: string): Promise<{
  data?: DestinationRecord; missing?: true; unavailable?: true; draft?: boolean;
}> {
  const result = await adventureRead(client => client.detail("destination", slug));
  if (!result.data) return result;
  const draft = await destinationPreview(result.data);
  const record = draft ?? result.data;
  const relations = record.destinationLinks;
  const [card, ...destinations] = await previewDestinationCards([record, ...(relations?.destinations ?? [])]);
  // Preserve the full record when the list also includes compact relationship projections.
  const hero = card.hero;
  const media = hero && hero !== record.hero && !record.media.some(item => item.id === hero.id)
    ? [hero, ...record.media] : record.media;
  return {
    data: { ...record, hero, media, destinationLinks: relations && {
      ...relations,
      destinations: relations.destinations.map((related, index) => ({
        ...related, hero: destinations[index]?.hero ?? related.hero,
      })),
    } },
    draft: Boolean(draft),
  };
}
