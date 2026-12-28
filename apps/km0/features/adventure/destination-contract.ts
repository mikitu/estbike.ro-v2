import type { AdventureRecord, AdventureWrite } from "./config";

export type DestinationWrite = Extract<AdventureWrite,{kind:"destination"}>;
export type DestinationDetails = DestinationWrite["details"];
export type DestinationMedia = Pick<AdventureRecord["media"][number],"id"|"role"|"alt"|"caption"|"rights"|"provenance"|"detached">;

export const preparationLabels = {
  transport:"Cum ajungi", accommodation:"Cazare", food:"Mâncare și produse locale",
  park_rules:"Reguli în parc", access:"Acces și restricții", season:"Recomandări sezoniere",
} as const;
export const highlightLabels = {
  wildlife:"Faună", geology:"Geologie", culture:"Cultură locală", landscape:"Peisaj", history:"Istorie", heritage:"Patrimoniu natural",
} as const;
export const verificationLabels = {pending:"În așteptare",verified:"Verificată",needs_review:"Necesită reverificare"} as const;
export const storyBlockLabels = {
  introduction:"Introducere", highlights:"Repere", expectations:"Ce vei face", practical:"Informații practice",
  safety:"Informații de siguranță", equipment:"Echipament recomandat", faq:"Întrebări frecvente", related:"Conținut asociat",
} as const;
