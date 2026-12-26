import type { operations } from "../../../../packages/contracts/api";

export type AdventureWrite = operations["createAdventureRecord"]["requestBody"]["content"]["application/json"];
export type AdventureRecord = operations["getAdventureRecord"]["responses"][200]["content"]["application/json"];
export type AdventureSession = operations["getAdventureSession"]["responses"][200]["content"]["application/json"];
export type AdventureOrganiser = operations["getAdventureOrganiser"]["responses"][200]["content"]["application/json"];
export type AdventureSection = keyof typeof sections;

export const sections = {
  "adventure-hub": "Adventure Hub",
  "adventure-articole": "Articole & Ghiduri",
  "adventure-sfaturi": "Sfaturi Nea Gică",
  "adventure-destinatii": "Destinații",
  "adventure-trasee": "Trasee",
  "adventure-experiente": "Experiențe",
  "adventure-calendar": "Calendar experiențe",
  "adventure-solicitari": "Solicitări și participanți",
  "adventure-organizatori": "Organizatori și parteneri",
  "adventure-verificare": "Verificare și publicare",
};
export const records = { "adventure-destinatii":"destination","adventure-trasee":"route","adventure-experiente":"experience" } as const;
export const recordPaths = { destination:"adventure-destinatii",route:"adventure-trasee",experience:"adventure-experiente" } as const;
export const universeLabels = { moto:"MOTO",velo:"VELO","atv-ssv":"ATV & SSV",snow:"SNOW",marine:"WATER & MARINE" } as const;
export const publicationLabels = { draft:"Ciornă",review:"În evaluare",published:"Publicat",archived:"Arhivat" } as const;
export const statusLabels = {
  ...publicationLabels, new:"Nouă",waiting:"Așteaptă clientul",closed:"Închisă", scheduled:"Programată",
  open:"Primește cereri",full:"Completă",cancelled:"Anulată",completed:"Încheiată",postponed:"Amânată",
  confirmed:"Confirmată",interest:"Listă de interes",information:"Cerere de detalii",participation:"Cerere de participare",
  external:"Contact organizator extern", permitted:"Permis",restricted:"Restricționat",prohibited:"Interzis",unknown:"Necunoscut",
  verified:"Verificat",pending:"În așteptare",conflicting:"Dovezi contradictorii",
  prospective:"În discuție",active:"Activă",inactive:"Inactivă",planning:"În pregătire",paused:"Suspendată",ended:"Încheiată",
  unannounced:"Neanunțat",free:"Gratuit",indicative:"Orientativ",on_request:"La cerere",
} satisfies Record<string,string>;
export const pathForRecord = (kind: keyof typeof recordPaths, id: string) => "/operatiuni/" + recordPaths[kind] + "/" + id;
