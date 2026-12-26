import { adventureSeasons, universes, type UniverseId } from "./adventure";
import { atvRoutes, marineDestinations, motoRoutes, snowRoutes, veloRoutes } from "./adventure-routes";
import { articles as homePreviews, motoArticles as moto, veloArticles as velo, atvArticles as atv, snowArticles as snow, marineArticles as marine } from "./editorial/previews";
import { frontArticles, topicsArticles } from "./editorial/stories";
import { editorialCategories, type Article, type EditorialSeed, type PreviewArticle } from "./editorial/types";
import type { EditorialQuery } from "./editorial/links";

const groups = [homePreviews, moto, velo, atv, snow, marine];
const defaultSeason = { moto: "primavara", velo: "primavara", "atv-ssv": "toamna", snow: "iarna", marine: "vara" } as const;
const featurePriority = ["transalpina-legenda", "shoei-hornet-adv-review", "ghid-atv"];
const journalPriority = ["traseu-montan", "ghete-galed-adventure-gtx", "echipament-tura-trei-zile", "o-noapte-la-2000-m"];
const products: Record<string, readonly string[]> = {
  "shoei-hornet-adv-review": ["shoei-hornet-adv-06"],
  "ghid-atv": ["warn-vrx-45", "rigid-sr-series-20"],
  "velo-trek-fuel-ex": ["trek-fuel-ex-8", "garmin-edge-840"],
  "snow-equipment-guide": ["klim-ripsa-jacket", "fxr-x-cross-boa"],
  "marine-jet-ski-selection-guide": ["seadoo-motion-vest", "ortlieb-dry-bag-30l"],
  "echipament-tura-trei-zile": ["kriega-r30", "givi-trekker-outback-58l"],
};
const notes: Record<string, string> = {
  "traseu-montan": "Compară o traversare alpină, un defileu, o regiune de dealuri și două ieșiri scurte în jurul aceleiași baze. Distanța spune puțin despre timpul petrecut în localități și la opriri.",
  "shoei-hornet-adv-review": "La probă, urmărește cum se așază obrajii și fruntea după câteva minute. Încearcă deschiderea vizierei cu mănuși și verifică dacă cozorocul îți schimbă câmpul vizual.",
  "ghid-atv": "Pentru utilizare practică, compară sarcina admisă și configurația suporturilor. Pentru agrement, compară raza de întoarcere, poziția la ghidon și accesul la comenzi.",
  "ghid-mtb": "Pregătește o listă cu potecile pe care le parcurgi cel mai des și cu porțiunile care te obosesc. Compară geometria și echiparea în raport cu acele ieșiri, apoi probează mărimea.",
  "moto-bmw-r1300gs": "Compară poziția la ghidon în șezut și în picioare. La o probă statică, urmărește cum ajungi la sol și cât de ușor manevrezi motocicleta atunci când are bagaje.",
  "moto-echipament-touring": "Începe cu lucrurile pe care le vei purta multe ore. Verifică suprapunerea dintre pantaloni și geacă în poziția de condus și accesul la buzunare când porți mănuși.",
  "moto-trasee-adventure": "Separă porțiunile asfaltate de cele de pietriș și caută alternative pentru etapele lungi. Include un plan de întoarcere și o rezervă de timp pentru opriri.",
  "velo-trek-fuel-ex": "Uită-te la poziția în urcare și la libertatea de mișcare în coborâre. Notează și reglajele suspensiei, deoarece ele schimbă senzația de control.",
  "velo-alegere-bicicleta": "Estimează proporția de asfalt, pietriș și potecă. Compară poziția, volumul pneurilor și cât de ușor adaptezi bicicleta la transport sau la bagaje.",
  "velo-trasee-romania": "Compară suprafața, diferența de nivel și punctele de ieșire din traseu. Adaugă timp pentru opriri și pentru alegerea unei variante mai scurte.",
  "atv-canam-maverick-review": "Verifică zona pasagerilor, accesul în cabină și spațiul rămas după montarea bagajelor. Condițiile de test trebuie stabilite înainte de a discuta concluzii.",
  "atv-vs-ssv-guide": "Un ATV și un SSV cer moduri diferite de folosire a spațiului. Compară numărul de locuri, accesul la comenzi, transportul și limitele din documentație.",
  "atv-romania-offroad-routes": "Construiește lista de idei pornind de la tipuri de peisaj. Verifică separat dreptul de acces motorizat, statutul drumului și restricțiile aplicabile.",
  "snow-skidoo-summit-review": "O fișă poate compara poziția de pilotaj, accesul la comenzi cu mănuși și ce echipament poți fixa la bord. Condițiile de zăpadă se documentează înaintea oricărei probe.",
  "snow-equipment-guide": "Probează casca și ochelarii împreună, apoi verifică gulerul și mănușile. Un strat de rezervă ar trebui să fie accesibil fără să desfaci tot rucsacul.",
  "snow-romania-routes": "Tratează starea zăpezii, zona de acces și timpul de lumină ca informații distincte. Pentru activități reale, urmărește sursele locale privind accesul și riscurile.",
  "marine-seadoo-gtx-review": "Poți evalua poziția de condus și de pasager, spațiul de depozitare și accesul la comenzi. Pentru caracteristici consultă documentația variantei exacte.",
  "marine-jet-ski-selection-guide": "Alege întâi tipul de utilizare: o plimbare scurtă, ieșire cu pasager sau transport frecvent pe remorcă. Verifică apoi dimensiunile și cerințele declarate.",
  "marine-romania-destinations": "Lacul, delta și litoralul au condiții diferite. Pentru o vizită reală confirmă din surse locale activitățile permise, starea apei și restricțiile sezoniere.",
};
const viewCounts: Record<string, number> = { "traseu-montan": 4210, "shoei-hornet-adv-review": 2145, "ghid-atv": 1980 };
const kitConfigurations: Record<string, NonNullable<Article["kitConfiguration"]>> = {
  "moto-echipament-touring": { univers: "moto", activitate: "adventure", sezon: "vara" },
  "echipament-tura-trei-zile": { univers: "moto", activitate: "adventure", sezon: "vara" },
  "ghid-mtb": { univers: "velo", activitate: "mtb", sezon: "primavara" },
  "ghid-atv": { univers: "atv-ssv", activitate: "off-road", sezon: "toamna" },
  "snow-equipment-guide": { univers: "snow", activitate: "trail", sezon: "iarna" },
  "marine-jet-ski-selection-guide": { univers: "marine", activitate: "jet-ski", sezon: "vara" },
};
const equipmentCategories: Record<string, string> = {
  "shoei-hornet-adv-review": "casti",
  "moto-echipament-touring": "imbracaminte",
  "snow-equipment-guide": "imbracaminte",
  "marine-jet-ski-selection-guide": "veste-salvare",
  "ghid-atv": "accesorii",
};
function fromPreview(item: PreviewArticle): EditorialSeed {
  const review = item.category === "Review";
  const destination = item.category === "Trasee" || item.category === "Destinații";
  return {
    ...item,
    title: item.slug === "traseu-montan" ? "Top 5 trasee moto de aventură din România" : item.title,
    image: item.image ?? "editorial/" + item.slug + ".webp",
    imageAlt: item.imageAlt ?? "Imagine ilustrativă pentru " + item.title,
    tags: [item.category],
    views: viewCounts[item.slug],
    equipmentCategory: equipmentCategories[item.slug],
    body: [
      { id: "criterii", title: review ? "Ce merită evaluat" : "Cum pregătești documentarea", text: notes[item.slug] },
      { id: "verificare", title: review ? "Stadiul testului" : "Înainte de plecare", text: review
        ? "Acest material ilustrează criterii de evaluare. Testul și specificațiile comerciale rămân de confirmat."
        : destination
          ? "Itinerarele, accesul și condițiile sunt în verificare. Consultă sursele actuale și regulile locale înaintea unei activități reale. Fișierele GPX sunt nepublicate."
          : "Notează echipamentul pe care îl folosești deja și ce vrei să verifici înainte de următoarea ieșire. O probă te ajută să păstrezi doar schimbările care îți simplifică pregătirile." },
    ],
  };
}

const library: Article[] = [...frontArticles, ...groups.flatMap(group => group.map(fromPreview)), ...topicsArticles].map((seed, index) => ({
  ...seed,
  gpx: false,
  prototype: true,
  caption: "Imagine ilustrativă din biblioteca EST BIKE ADVENTURE.",
  tags: seed.tags ?? [seed.category],
  seasons: seed.seasons ?? seed.universes.map(id => defaultSeason[id]),
  author: "Redacția Adventure Hub",
  previewDate: new Date(Date.UTC(2026, 10, 22 - index)).toISOString().slice(0, 10),
  views: seed.views ?? 620 + index * 73 % 2300,
  kitConfiguration: seed.kitConfiguration ?? kitConfigurations[seed.slug],
  vehicleDiscovery: seed.vehicleDiscovery ?? ({
    "moto-bmw-r1300gs": { universe:"moto",segment:"adventure" },"moto-echipament-touring": { universe:"moto",segment:"touring" },
    "ghid-mtb": { universe:"velo",segment:"mtb" },"velo-trek-fuel-ex": { universe:"velo",segment:"mtb",definitionId:"demo-trek-fuel-ex-8" },
    "atv-canam-maverick-review": { universe:"atv-ssv",segment:"utility",definitionId:"demo-can-am-maverick-trail" },
    "snow-skidoo-summit-review": { universe:"snow",segment:"mountain",definitionId:"demo-ski-doo-summit" },
    "marine-seadoo-gtx-review": { universe:"marine",segment:"recreational",definitionId:"demo-sea-doo-gtx" },
  } as Record<string,Article["vehicleDiscovery"]>)[seed.slug],
  publicationStatus: "prototype",
  verification: "illustrative",
  relatedProductSlugs: products[seed.slug] ?? [],
  relatedDestinationSlugs: seed.relatedDestinationSlugs ?? [],
}));

const bySlug = new Map(library.map(item => [item.slug, item]));
const destinations = [...motoRoutes, ...veloRoutes, ...atvRoutes, ...snowRoutes, ...marineDestinations];
const normalize = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

export function filterArticles(query: EditorialQuery) {
  const terms = normalize(query.search ?? "").trim().split(/\s+/).filter(Boolean);
  const found = library.filter(item => {
    if (query.universe && !item.universes.includes(query.universe)) return false;
    if (query.season && !item.seasons.includes(query.season)) return false;
    if (query.category && editorialCategories[item.category].id !== query.category) return false;
    const corpus = normalize([item.title, item.summary, item.category, editorialCategories[item.category].label, ...item.tags, ...universes.filter(u => item.universes.includes(u.slug)).map(u => u.name)].join(" "));
    return terms.every(term => corpus.includes(term));
  });
  if (query.sort === "noi") return found.sort((a, b) => b.previewDate.localeCompare(a.previewDate));
  if (query.sort === "citite") return found.sort((a, b) => b.views - a.views);
  return found.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
}

function prioritize(items: readonly Article[], priorities: readonly string[]) {
  const ordered = priorities.flatMap(slug => items.filter(item => item.slug === slug));
  return [...ordered, ...items.filter(item => !priorities.includes(item.slug))];
}

export const editorialRepository = {
  all: () => library as readonly Article[],
  get: (slug: string) => bySlug.get(slug),
  featured: (universe?: UniverseId) => prioritize(filterArticles({ universe }), featurePriority).slice(0, 3),
  journal: (query: EditorialQuery) => prioritize(filterArticles(query), journalPriority).slice(0, 4),
  related: (article: Article) => filterArticles({ universe: article.universes[0] }).filter(item => item.slug !== article.slug).slice(0, 3),
  destinations: (universe?: UniverseId) => destinations.filter(item => !universe || item.universe === universe),
  season: (slug: string) => adventureSeasons.find(season => season.slug === slug),
};

function curated(items: readonly PreviewArticle[]) {
  return items.map(item => ({ ...bySlug.get(item.slug)!, title: item.title, gpx: item.gpx, prototype: item.prototype }));
}
export const articles = curated(homePreviews);
export const featuredArticles = articles.filter(item => item.featured);
export const motoArticles = curated(moto);
export const veloArticles = curated(velo);
export const atvArticles = curated(atv);
export const snowArticles = curated(snow);
export const marineArticles = curated(marine);
