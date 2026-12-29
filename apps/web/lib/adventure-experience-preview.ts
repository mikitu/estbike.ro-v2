import type { PublicAdventureRecord } from "../../../packages/api-client/adventure";
import { adventureRead } from "./adventure-hub";
import { localPreviewFile } from "./adventure-destination-preview";

type Proposal = {
  version: number;
  target: { id: string; slug: string };
  input: Pick<PublicAdventureRecord, "title" | "summary" | "blocks" | "details" | "editorialConcept"> & { dailyTipIds?: string[] };
  relations: ({ role: string } & Pick<PublicAdventureRecord, "kind" | "id" | "slug">)[];
  media: (PublicAdventureRecord["media"][number] & { rights: string })[];
  draftTip?: { content: string; universe: string };
};

export async function loadExperience(
  slug: string,
): Promise<{
  data?: PublicAdventureRecord & { previewTip?: Proposal["draftTip"] };
  missing?: true;
  unavailable?: true;
  draft?: boolean;
}> {
  const response = await adventureRead((client) => client.detail("experience", slug));
  const record = response.data;
  if (!record || record.isDemo || !record.editorialConcept) return response;
  const draft = await localPreviewFile<Proposal>(process.env.ESTBIKE_EXPERIENCE_PREVIEW_MANIFEST);
  if (
    draft?.version !== 1 ||
    draft.target.id !== record.id ||
    draft.target.slug !== slug ||
    !draft.input.editorialConcept
  )
    return response;
  const links = await Promise.all(
    draft.relations.map(async ({ kind, id, slug }) => {
      const { data } = await adventureRead((client) => client.detail(kind, slug));
      return data?.id === id && !data.isDemo ? { kind, slug, title: data.title } : null;
    }),
  );
  const related = [...record.related];
  for (const link of links)
    if (link && !related.some((r) => r.kind === link.kind && r.slug === link.slug)) related.push(link);
  const { title, summary, blocks, details } = draft.input;
  const publicDetails = Object.fromEntries(
    Object.entries(details).filter(([key]) => !["verification", "meetingInstructions", "discoveryRank"].includes(key)),
  );
  const photos = draft.media.filter(
    (m) =>
      m.rights === "cleared" &&
      m.reference?.startsWith("/assets/adventure/") &&
      !record.media.some((r) => r.id === m.id),
  );
  return {
    data: {
      ...record,
      title,
      summary,
      blocks,
      details: publicDetails,
      related,
      dailyTipIds: draft.input.dailyTipIds ?? record.dailyTipIds,
      linkedRouteIds: draft.relations.filter((r) => r.role === "route").map((r) => r.id),
      media: [...record.media, ...photos],
      previewTip:
        draft.draftTip && record.universes.some((u) => u === draft.draftTip?.universe) ? draft.draftTip : undefined,
    },
    draft: true,
  };
}
