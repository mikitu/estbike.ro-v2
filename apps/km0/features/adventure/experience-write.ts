import type { AdventureRecord, AdventureWrite } from "./config";
export type ExperienceWrite = Extract<AdventureWrite, { kind: "experience" }>;
export type ExperienceDetails = ExperienceWrite["details"];

export function experienceContent(form: FormData, previous?: AdventureRecord): ExperienceWrite {
  const read = (name: string) => String(form.get(name) ?? "").trim();
  const optional = (name: string) => read(name) || undefined;
  const num = (name: string) => (read(name) ? Number(read(name)) : undefined);
  const values = (name: string) => [...new Set(form.getAll(name).map(String).filter(Boolean))];
  const { subtitle, ...details } = previous?.details ?? {};
  const draft: ExperienceWrite = {
    kind: "experience",
    title: previous?.title ?? "",
    summary: previous?.summary ?? "",
    slug: previous?.slug ?? "",
    subtitle: typeof subtitle === "string" ? subtitle : undefined,
    featured: previous?.featured,
    editorialConcept: previous?.editorialConcept,
    expectedRevision: num("revision"),
    universes: previous?.universes ?? [],
    disciplines: previous?.disciplines,
    blocks: previous?.blocks,
    organiserId: previous?.organiserId ?? undefined,
    supportingOrganisers: previous?.supportingOrganisers,
    links: previous?.links.map(({ id, role }) => ({ id, role: role as "destination" | "route" | "related" })),
    seoTitle: previous?.seoTitle ?? undefined,
    seoDescription: previous?.seoDescription ?? undefined,
    details: details as ExperienceDetails,
  };
  switch (read("experienceTab")) {
    case "general": {
      const editorialConcept = form.has("editorialConcept");
      if (editorialConcept && !previous) draft.details.mode = "information";
      return {
        ...draft,
        title: read("title"),
        summary: read("summary"),
        slug: read("slug"),
        subtitle: optional("subtitle"),
        editorialConcept,
        featured: form.has("featured"),
        universes: values("universe") as ExperienceWrite["universes"],
        disciplines: values("discipline").map((value) => JSON.parse(value)),
      };
    }
    case "editorial":
      return { ...draft, blocks: JSON.parse(read("blocks")) };
    case "itinerar":
      return {
        ...draft,
        dailyTipIds: values("dailyTip"),
        details: {
          ...draft.details,
          nights: num("nights"),
          audience: optional("audience"),
          activity: optional("activity"),
          difficulty: optional("difficulty"),
          technicalDifficulty: optional("technicalDifficulty"),
          assessmentSource: optional("assessmentSource"),
          verification: optional("notes") ? { notes: read("notes"), verifiedOn: optional("verifiedOn") } : undefined,
          points: values("point-row").map((i) => {
            const key = "point-" + i + "-";
            const latitude = num(key + "latitude"),
              longitude = num(key + "longitude");
            return {
              name: read(key + "name"),
              description: optional(key + "description"),
              position:
                latitude === undefined && longitude === undefined
                  ? undefined
                  : { latitude: latitude!, longitude: longitude! },
            };
          }),
          itinerary: JSON.parse(read("itinerary")),
          featuredMediaId: optional("featuredMediaId"),
          kitMediaId: optional("kitMediaId"),
        },
      };
    case "conditii": {
      const min = num("planningDurationMin"),
        max = num("planningDurationMax"),
        amount = num("price");
      return {
        ...draft,
        details: {
          ...draft.details,
          type: optional("experienceType"),
          participationLevel: optional("participationLevel"),
          minimumAge: num("minimumAge"),
          durationMinutes: num("durationMinutes"),
          seasons: values("season"),
          planningDurationMinutes: min === undefined && max === undefined ? undefined : { min: min!, max: max! },
          discoveryRank: num("discoveryRank"),
          minimumParticipants: num("minimumParticipants"),
          maximumParticipants: num("maximumParticipants"),
          eligibility: optional("eligibility"),
          safety: optional("safety"),
          cancellation: optional("cancellation"),
          schedule: optional("schedule"),
          meetingInstructions: optional("meetingInstructions"),
          operationalStatus: read("operationalStatus") as ExperienceDetails["operationalStatus"],
          mode: read("mode") as ExperienceDetails["mode"],
          pricing: read("pricing") as ExperienceDetails["pricing"],
          indicativePrice:
            amount === undefined ? undefined : { amountMinor: Math.round(amount * 100), currency: read("currency") },
        },
      };
    }
    case "asocieri":
      return {
        ...draft,
        organiserId: optional("organiserId"),
        supportingOrganisers: values("supportingOrganiser"),
        guideIds: values("guideId"),
        links: (["destination", "route", "related"] as const).flatMap((role) =>
          values("link-" + role).map((id) => ({ role, id })),
        ),
      };
    case "publicare":
      return { ...draft, seoTitle: optional("seoTitle"), seoDescription: optional("seoDescription") };
    default:
      throw new Error("Secțiune necunoscută");
  }
}
