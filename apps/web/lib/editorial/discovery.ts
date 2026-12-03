import type { SeasonId, UniverseId } from "../adventure";

interface DemonstrationEvent {
  slug: string;
  title: string;
  date: string;
  universes: readonly UniverseId[];
  season: SeasonId;
  location: string;
  description: string;
  status: "fictional";
}

export const demoEvents: readonly DemonstrationEvent[] = [
  { slug: "cheile-nerei", title: "Tura de primăvară — Cheile Nerei", date: "2027-04-24", universes: ["moto"], season: "primavara", location: "Caraș-Severin", description: "Concept pentru o întâlnire moto de primăvară. Traseul și condițiile de acces sunt în verificare.", status: "fictional" },
  { slug: "piatra-craiului", title: "MTB Adventure — Piatra Craiului", date: "2027-05-29", universes: ["velo"], season: "primavara", location: "Brașov", description: "Concept pentru o întâlnire MTB, cu un atelier de pregătire a echipamentului.", status: "fictional" },
  { slug: "test-ride-day", title: "Test Ride Day — Echipamente", date: "2027-06-19", universes: [], season: "vara", location: "Locație de stabilit", description: "Concept pentru o zi de prezentare a echipamentului din toate universurile.", status: "fictional" },
  { slug: "atelier-nautic", title: "Atelier de echipare nautică", date: "2027-07-17", universes: ["marine"], season: "vara", location: "Locație de stabilit", description: "Concept de întâlnire despre echipare și depozitarea accesoriilor pentru apă.", status: "fictional" },
  { slug: "atelier-atv", title: "Atelier off-road de toamnă", date: "2027-09-25", universes: ["atv-ssv"], season: "toamna", location: "Locație de stabilit", description: "Concept de atelier despre pregătirea vehiculului pentru teren accidentat.", status: "fictional" },
  { slug: "atelier-snow", title: "Pregătiri pentru sezonul SNOW", date: "2027-12-11", universes: ["snow"], season: "iarna", location: "Locație de stabilit", description: "Concept de întâlnire despre echipare și organizarea bagajelor de iarnă.", status: "fictional" },
];

export const seasonIntros: Record<SeasonId, string> = {
  primavara: "Zilele mai lungi redeschid planurile pentru poteci și șosele. Explorează echiparea pentru temperaturi schimbătoare și alege o primă ieșire pe măsura ritmului tău.",
  vara: "Descoperă idei pentru aventuri pe apă, de la echipare la locuri de documentat. Verifică activitățile permise și condițiile locale înaintea unei ieșiri.",
  toamna: "Culorile toamnei și lumina scurtă schimbă ritmul pe teren. Explorează echiparea pentru noroi și frig și pregătește alternativa de întoarcere.",
  iarna: "Zăpada schimbă peisajul și planificarea. Descoperă echipamentele de sezon și idei de documentare, cu accesul motorizat și condițiile în verificare.",
};
export const previewEventHref = (slug: string) => "/evenimente?previzualizare=" + slug;
