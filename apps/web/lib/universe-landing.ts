import { editorialHref, journalPath } from "./editorial/links";
import type { Metadata } from "next";
import { universeHref, type UniverseId } from "./adventure";
import { atvRoutes, marineDestinations, motoRoutes, snowRoutes, veloRoutes, type AdventureRoute } from "./adventure-routes";
import { asset, atvArticles, atvProducts, catalogueSearch, categories, discover, marineArticles, marineProducts, motoArticles, motoIntercom, products, snowArticles, snowProducts, veloArticles, veloProducts, type Article, type EquipmentCategory, type Product } from "./home";
import { marineActivities } from "./marine-activities";
import { categoryHref, offersHref } from "./shop/types";

export type LandingLink = { label: string; href: string };

export type UniverseDiscipline = {
  name: string;
  description: string;
  image: string;
  imageAlt: string;
  href: string;
};

export type ExperienceContent = {
  eyebrow: string;
  heading: readonly [string, string];
  description: readonly [string, string?];
  image: string;
  imageAlt: string;
  action: LandingLink;
};

export type UniverseLanding = {
  id: UniverseId;
  title: string;
  seo: { title: string; description: string };
  hero: {
    eyebrow?: string;
    image: string;
    imageAlt: string;
    subtitle: string;
    description: string;
    offers: LandingLink;
  };
  disciplines: readonly UniverseDiscipline[];
  disciplineLabel?: string;
  equipment: { title: string; items: readonly EquipmentCategory[]; browse: LandingLink; directory?: string };
  picks: { eyebrow: string; description: string; items: readonly Product[] };
  routes: { title: string; description: string; items: readonly AdventureRoute[]; browse: LandingLink; note?: string; directorySlug?: string; returnLabel?: string };
  editorial: { title: string; description: string; items: readonly Article[]; browse: LandingLink };
  experience: ExperienceContent;
};

const motoCategoryImages: Record<string, string> = {
  protectie: "categories/moto-protectie.webp",
  bagaje: "categories/moto-bagaje.webp",
  accesorii: "categories/moto-accesorii.webp",
  "piese-consumabile": "categories/moto-piese.webp",
};

export const motoLanding = {
  id: "moto",
  title: "MOTO",
  seo: {
    title: "MOTO — Echipamente, accesorii și aventură",
    description: "Descoperă universul MOTO EST BIKE ADVENTURE: echipamente pentru Adventure, Touring, Street, Sport și Off-road, trasee, ghiduri și experiențe pentru motocicliști.",
  },
  hero: {
    image: "hero/moto-hero.webp",
    imageAlt: "Motociclist cu echipament negru și portocaliu pe o motocicletă de adventure, în munți la apus",
    subtitle: "Adventure. Touring. Street. Sport. Off-road.",
    description: "Echipamente, accesorii și soluții complete pentru orice stil de riding. De la expediții pe munte, la touring, street, sport sau off-road.",
    offers: { label: "Vezi ofertele", href: offersHref("moto") },
  },
  disciplines: [
    { name: "Adventure", description: "Expediții · Travel · Off-grid", image: "disciplines/moto-adventure.webp", imageAlt: "Motocicletă adventure echipată pentru un traseu stâncos", href: catalogueSearch("moto adventure") },
    { name: "Touring", description: "Confort · Distanțe lungi · Echipare completă", image: "disciplines/moto-touring.webp", imageAlt: "Motocicletă de touring pe o șosea montană", href: catalogueSearch("moto touring") },
    { name: "Street", description: "Urban · Commuting · Versatilitate", image: "disciplines/moto-street.webp", imageAlt: "Motocicletă naked înclinată într-un viraj", href: catalogueSearch("moto street") },
    { name: "Sport", description: "Performanță · Viteză · Control", image: "disciplines/moto-sport.webp", imageAlt: "Motocicletă sport în viraj pe circuit", href: catalogueSearch("moto sport") },
    { name: "Off-road", description: "Enduro · Cross · Explorare", image: "disciplines/moto-off-road.webp", imageAlt: "Motocicletă enduro pe un traseu cu praf", href: catalogueSearch("moto off-road") },
  ],
  equipment: {
    title: "Echipamente pentru motocicliști",
    items: categories.filter(({ universes }) => universes.includes("moto")).map((category) => ({
      ...category,
      href: categoryHref(category.slug, "moto"),
      image: motoCategoryImages[category.slug] ?? category.image,
    })),
    browse: { label: "Vezi toate categoriile MOTO", href: categoryHref(undefined, "moto") },
  },
  picks: {
    eyebrow: "MOTO Picks",
    description: "Echipamente testate, alese pentru motocicliștii pasionați.",
    items: [...products.filter(({ universes }) => universes.includes("moto")), motoIntercom],
  },
  routes: {
    title: "Trasee & Experiențe MOTO",
    description: "Selecție de destinații pentru ture moto. Fotografiile și datele din fișe sunt ilustrative.",
    items: motoRoutes,
    browse: { label: "Explorează toate traseele", href: discover("trasee-moto") },
  },
  editorial: {
    title: "Adventure Hub — MOTO",
    description: "Teste, ghiduri, trasee și povești din universul moto.",
    items: motoArticles,
    browse: { label: "Explorează toate articolele", href: editorialHref(journalPath, { universe: "moto" }) },
  },
  experience: {
    eyebrow: "MOTO Experience",
    heading: ["Pregătește-ți", "următoarea aventură"],
    description: ["Echipament. Trasee. Comunitate. Evenimente.", "Totul într-un singur loc."],
    image: "community/moto-experience-panorama.webp",
    imageAlt: "Motociclist cu cască în mână privind apusul de pe o creastă stâncoasă",
    action: { label: "Intră în comunitatea MOTO", href: "/#comunitate" },
  },
} satisfies UniverseLanding;

const veloEquipment = [
  ["casti", "Căști"],
  ["ochelari", "Ochelari"],
  ["imbracaminte", "Îmbrăcăminte"],
  ["incaltaminte", "Încălțăminte"],
  ["manusi", "Mănuși"],
  ["rucsacuri", "Rucsacuri"],
  ["accesorii", "Accesorii"],
  ["piese", "Piese & Consumabile"],
].map(([slug, name]): EquipmentCategory => ({
  slug,
  name,
  href: categoryHref(slug === "piese" ? "piese-consumabile" : slug, "velo"),
  image: "categories/velo-" + slug + ".webp",
  universes: ["velo"],
}));

export const veloLanding = {
  id: "velo",
  title: "BICICLETE",
  seo: {
    title: "Biciclete, echipamente și aventură",
    description: "Descoperă bicicletele EST BIKE ADVENTURE: MTB, Road, Gravel, E-Bike și Urban, echipamente pentru cicliști, trasee, ghiduri și experiențe.",
  },
  hero: {
    eyebrow: "Universul bicicletelor",
    image: "hero/velo-hero.webp",
    imageAlt: "Ciclist în echipament negru și portocaliu coborând pe o potecă stâncoasă în munți",
    subtitle: "MTB. Road. Gravel. E-Bike. Urban.",
    description: "Biciclete, echipamente și accesorii pentru orice stil de pedalat. De la trasee montane și aventură, la șosea, gravel, e-bike sau deplasări urbane.",
    offers: { label: "Vezi ofertele", href: offersHref("velo") },
  },
  disciplines: [
    { name: "MTB", description: "Trail · Enduro · All-Mountain", image: "disciplines/velo-mtb.webp", imageAlt: "Ciclist MTB coborând pe o potecă stâncoasă prin pădure", href: categoryHref("biciclete", "velo") + "&stil=MTB" },
    { name: "Road", description: "Șosea · Performanță · Anduranță", image: "disciplines/velo-road.webp", imageAlt: "Ciclist pe o șosea de munte", href: categoryHref("biciclete", "velo") + "&stil=Road" },
    { name: "Gravel", description: "Versatil · Aventură · Mixed Terrain", image: "disciplines/velo-gravel.webp", imageAlt: "Ciclist cu bicicletă gravel pe un drum neasfaltat", href: categoryHref("biciclete", "velo") + "&stil=Gravel" },
    { name: "E-Bike", description: "Asistență electrică · Explorează mai mult", image: "disciplines/velo-e-bike.webp", imageAlt: "Ciclist pe o bicicletă electrică într-un peisaj alpin", href: categoryHref("biciclete", "velo") + "&stil=E-Bike" },
    { name: "Urban", description: "Mobilitate · Commuting · Lifestyle", image: "disciplines/velo-urban.webp", imageAlt: "Ciclist urban trecând pe lângă clădiri moderne", href: categoryHref("biciclete", "velo") + "&stil=Urban" },
  ],
  equipment: {
    title: "Echipamente pentru cicliști",
    items: veloEquipment,
    browse: { label: "Vezi toate categoriile de ciclism", href: categoryHref(undefined, "velo") },
    directory: "Alege o categorie pentru a căuta echipament de ciclism în magazin.",
  },
  picks: {
    eyebrow: "Recomandări pentru biciclete",
    description: "Echipamente testate, alese pentru pasionații de ciclism.",
    items: veloProducts,
  },
  routes: {
    title: "Trasee & experiențe cu bicicleta",
    description: "Selecție de destinații pentru ture pe bicicletă. Fotografiile generate și datele din fișe sunt ilustrative.",
    items: veloRoutes,
    browse: { label: "Explorează toate traseele", href: discover("trasee-velo") },
  },
  editorial: {
    title: "Adventure Hub — Biciclete",
    description: "Teste, ghiduri, trasee și povești din lumea ciclismului.",
    items: veloArticles,
    browse: { label: "Explorează toate articolele", href: editorialHref(journalPath, { universe: "velo" }) },
  },
  experience: {
    eyebrow: "Experiențe pe bicicletă",
    heading: ["Pedalează", "spre noi aventuri"],
    description: ["Trasee. Echipament. Comunitate. Evenimente.", "Totul pentru pasionații de ciclism."],
    image: "community/velo-experience.webp",
    imageAlt: "Ciclist lângă bicicletă privind apusul de pe o creastă stâncoasă",
    action: { label: "Intră în comunitatea de ciclism", href: "/#comunitate" },
  },
} satisfies UniverseLanding;

const atvCatalogue = categoryHref(undefined, "atv-ssv");

const atvEquipment = [
  ["casti", "Căști", "atv-casti.webp"],
  ["ochelari", "Ochelari", "protectie-hd.webp"],
  ["imbracaminte", "Îmbrăcăminte", "imbracaminte-hd.webp"],
  ["incaltaminte", "Încălțăminte", "incaltaminte-hd.webp"],
  ["manusi", "Mănuși", "atv-manusi.webp"],
  ["trolii", "Trolii", "atv-trolii.webp"],
  ["bagaje", "Cutii & Bagaje", "atv-bagaje.webp"],
  ["iluminare", "Iluminare", "atv-iluminare.webp"],
  ["anvelope", "Anvelope", "atv-anvelope.webp"],
  ["suspensie", "Suspensie", "atv-suspensie.webp"],
].map(([slug, name, image]): EquipmentCategory => ({
  slug,
  name,
  href: categoryHref(slug, "atv-ssv"),
  image: "categories/" + image,
  universes: ["atv-ssv"],
}));

export const atvLanding = {
  id: "atv-ssv",
  title: "ATV & SSV",
  seo: {
    title: "ATV & SSV — Off-road, echipamente și aventură",
    description: "Descoperă universul ATV & SSV EST BIKE ADVENTURE: vehicule off-road, echipamente, accesorii, ghiduri, destinații și experiențe pentru orice teren.",
  },
  hero: {
    eyebrow: "Universul",
    image: "hero/atv-ssv-hero.webp",
    imageAlt: "SSV negru-portocaliu urmat de un ATV pe un drum accidentat, cu noroi și munți în fundal",
    subtitle: "ATV. SSV. Utility. Sport. Accesorii.",
    description: "Putere, tracțiune și libertate pentru orice teren.\nATV-uri și SSV-uri, echipamente, accesorii și soluții complete pentru muncă, aventură sau tura de weekend.",
    offers: { label: "Vezi ofertele", href: offersHref("atv-ssv") },
  },
  disciplines: [
    { name: "ATV", description: "Recreațional · Touring · Trail", image: "disciplines/atv-recreational.webp", imageAlt: "ATV cu rider în echipament negru și portocaliu pe un drum forestier", href: atvCatalogue },
    { name: "SSV", description: "Sport · Adventure · Work", image: "universes/atv-ssv.webp", imageAlt: "SSV negru-portocaliu pe teren accidentat", href: atvCatalogue },
    { name: "Utility", description: "Muncă · Transport · Gospodărie", image: "disciplines/ssv-utility.webp", imageAlt: "Vehicul utilitar cu benă încărcată cu lemne pe un drum rural", href: atvCatalogue },
    { name: "Sport", description: "Performanță · Viteză · Control", image: "disciplines/atv-sport.webp", imageAlt: "Pilot pe un ATV sport trecând printr-un nor de praf", href: catalogueSearch("ATV sport") },
  ],
  equipment: {
    title: "Echipamente & Accesorii ATV & SSV",
    items: atvEquipment,
    browse: { label: "Vezi toate categoriile ATV & SSV", href: categoryHref(undefined, "atv-ssv") },
    directory: "Alege o categorie pentru a căuta echipamente și accesorii off-road în magazin.",
  },
  picks: {
    eyebrow: "ATV & SSV Picks",
    description: "Echipamente și accesorii testate pentru aventură off-road.",
    items: atvProducts,
  },
  routes: {
    title: "Trasee & Experiențe ATV & SSV",
    description: "Concepte de destinații, cu date orientative și imagini generate. Accesul motorizat și restricțiile locale urmează să fie verificate înainte de publicarea traseelor.",
    items: atvRoutes,
    browse: { label: "Explorează toate traseele", href: discover("trasee-atv-ssv") },
    note: "Destinații demonstrative · Imagini ilustrative · Acces motorizat neverificat",
  },
  editorial: {
    title: "Adventure Hub — ATV & SSV",
    description: "Teste, ghiduri, trasee și povești din universul ATV & SSV.",
    items: atvArticles,
    browse: { label: "Explorează toate articolele", href: editorialHref(journalPath, { universe: "atv-ssv" }) },
  },
  experience: {
    eyebrow: "ATV & SSV Experience",
    heading: ["Explorează", "fără limite"],
    description: ["Trasee. Echipamente. Comunitate. Evenimente.", "Aventura off-road te așteaptă!"],
    image: "community/atv-ssv-experience.webp",
    imageAlt: "Un SSV și un ATV pe o creastă stâncoasă, cu valea montană la apus",
    action: { label: "Intră în comunitatea ATV & SSV", href: "/#comunitate" },
  },
} satisfies UniverseLanding;

const snowEquipment = [
  ["casti", "Căști"],
  ["ochelari", "Ochelari"],
  ["imbracaminte", "Îmbrăcăminte"],
  ["incaltaminte", "Încălțăminte"],
  ["manusi", "Mănuși"],
  ["protectie", "Protecție"],
  ["rucsacuri", "Rucsacuri"],
  ["incalzire", "Încălzire"],
  ["piese", "Piese & Consumabile"],
].map(([slug, name]): EquipmentCategory => ({
  slug,
  name,
  href: categoryHref(slug === "piese" ? "piese-consumabile" : slug, "snow"),
  image: "categories/snow-" + slug + ".webp",
  universes: ["snow"],
}));

export const snowLanding = {
  id: "snow",
  title: "SNOW",
  disciplineLabel: "Categorii SNOW",
  seo: {
    title: "SNOW — Snowmobile, echipamente și aventuri de iarnă",
    description: "Descoperă universul SNOW EST BIKE ADVENTURE: snowmobile, echipamente tehnice, accesorii, ghiduri, destinații și experiențe pentru aventurile de iarnă.",
  },
  hero: {
    eyebrow: "Universul",
    image: "hero/snow-hero.webp",
    imageAlt: "Pilot în echipament negru și portocaliu pe un snowmobil care ridică zăpadă, cu munți înzăpeziți în fundal",
    subtitle: "Snowmobile. Echipament. Accesorii.",
    description: "Tot ce ai nevoie pentru aventuri de iarnă în siguranță și cu performanță. Snowmobile, echipamente tehnice și accesorii pentru zăpadă, munte și expediții.",
    offers: { label: "Vezi ofertele", href: offersHref("snow") },
  },
  disciplines: [
    { name: "Snowmobile", description: "Trail · Mountain · Utility", image: "disciplines/snow-snowmobile.webp", imageAlt: "Snowmobil negru-portocaliu în zăpadă adâncă la apus", href: discover("oferte-snow") },
    { name: "Echipamente", description: "Îmbrăcăminte · Protecție · Tehnic", image: "disciplines/snow-equipment.webp", imageAlt: "Pilot cu echipament tehnic de iarnă, în fața crestelor înzăpezite", href: "#echipamente" },
    { name: "Accesorii", description: "Întreținere · Upgrade · Transport", image: "disciplines/snow-accessories.webp", imageAlt: "Prim-plan cu șenila unui snowmobil ridicând pulbere de zăpadă", href: discover("echipamente-snow") },
    { name: "Destinații", description: "Trasee · Expediții · Experiențe", image: "disciplines/snow-destinations.webp", imageAlt: "Traseu înzăpezit printre conifere și vârfuri alpine", href: "#trasee" },
  ],
  equipment: {
    title: "Echipamente pentru aventuri de iarnă",
    items: snowEquipment,
    browse: { label: "Vezi toate categoriile SNOW", href: categoryHref(undefined, "snow") },
    directory: "Alege o categorie pentru a căuta echipament și accesorii de iarnă în magazin.",
  },
  picks: {
    eyebrow: "SNOW Picks",
    description: "Echipamente testate, alese pentru aventurile pe zăpadă.",
    items: snowProducts,
  },
  routes: {
    title: "Trasee & Experiențe SNOW",
    description: "Concepte de destinații de iarnă cu imagini ilustrative. Publicarea traseelor depinde de verificarea accesului motorizat, a restricțiilor sezoniere, a condițiilor de zăpadă și a informațiilor privind riscul de avalanșă.",
    items: snowRoutes,
    browse: { label: "Explorează toate traseele", href: discover("trasee-snow") },
    note: "Destinații demonstrative · Imagini ilustrative · Acces motorizat și condiții de iarnă neverificate",
  },
  editorial: {
    title: "Adventure Hub — SNOW",
    description: "Teste, ghiduri, trasee și povești din universul snow.",
    items: snowArticles,
    browse: { label: "Explorează toate articolele", href: editorialHref(journalPath, { universe: "snow" }) },
  },
  experience: {
    eyebrow: "SNOW Experience",
    heading: ["Adrenalină", "pe zăpadă"],
    description: ["Trasee. Echipament. Comunitate. Evenimente.", "Experiențe de iarnă la nivelul următor."],
    image: "community/snow-experience.webp",
    imageAlt: "Pilot pe un snowmobil, pe o creastă înzăpezită deasupra munților la apus",
    action: { label: "Intră în comunitatea SNOW", href: "/#comunitate" },
  },
} satisfies UniverseLanding;

const marineEquipment = [
  ["life-vest", "Veste de salvare", "veste-salvare"],
  ["wetsuit", "Costume & Neopren", "costume-neopren"],
  ["clothing", "Îmbrăcăminte", "imbracaminte"],
  ["footwear", "Încălțăminte", "incaltaminte"],
  ["gloves", "Mănuși", "manusi"],
  ["glasses", "Ochelari", "ochelari"],
  ["dry-bag", "Accesorii și echipare", "accesorii"],
  ["propeller", "Piese & Consumabile", "piese-consumabile"],
].map(([slug, name, category]): EquipmentCategory => ({
  slug,
  name,
  href: categoryHref(category, "marine"),
  image: "categories/marine-" + slug + ".webp",
  universes: ["marine"],
}));

const marineDestinationDirectory = "destinatii-marine";

export const marineLanding = {
  id: "marine",
  title: "WATER & MARINE",
  disciplineLabel: "Activități nautice",
  seo: {
    title: "WATER & MARINE — Jet Ski, ambarcațiuni și echipamente nautice",
    description: "Descoperă universul WATER & MARINE EST BIKE ADVENTURE: jet ski-uri, ambarcațiuni, sporturi nautice, echipamente, accesorii, ghiduri și destinații pentru aventurile pe apă.",
  },
  hero: {
    eyebrow: "Universul",
    image: "hero/marine-hero.webp",
    imageAlt: "Pilot cu vestă portocalie, pe un jet ski negru și portocaliu, cu stropi pe un lac la apus",
    subtitle: "Jet Ski. Ambarcațiuni. Echipamente. Accesorii.",
    description: "Tot ce ai nevoie pentru aventuri pe apă: jet ski-uri, ambarcațiuni, echipamente de siguranță și accesorii de top pentru lac, râu sau mare.",
    offers: { label: "Vezi ofertele", href: offersHref("marine") },
  },
  disciplines: marineActivities.map((activity) => ({ ...activity, href: discover(activity.slug) })),
  equipment: {
    title: "Echipamente pentru activități pe apă",
    items: marineEquipment,
    browse: { label: "Vezi toate categoriile MARINE", href: categoryHref(undefined, "marine") },
    directory: "Explorează echipamente și accesorii pentru activități pe apă. Verifică specificațiile și destinația produsului cu producătorul sau magazinul.",
  },
  picks: {
    eyebrow: "Marine Picks",
    description: "Echipamente și accesorii pentru aventurile pe apă.",
    items: marineProducts,
  },
  routes: {
    title: "Destinații & experiențe MARINE",
    description: "Destinații ilustrative pentru viitoare materiale editoriale. Activitățile permise, accesul la apă, restricțiile și condițiile de navigație urmează să fie verificate.",
    items: marineDestinations,
    browse: { label: "Explorează toate destinațiile", href: discover(marineDestinationDirectory) },
    directorySlug: marineDestinationDirectory,
    returnLabel: "Toate destinațiile MARINE",
    note: "Destinații demonstrative · Imagini generate · Activități și acces motorizat neverificate",
  },
  editorial: {
    title: "Adventure Hub — MARINE",
    description: "Teste, ghiduri, destinații și povești din universul marine.",
    items: marineArticles,
    browse: { label: "Explorează toate articolele", href: editorialHref(journalPath, { universe: "marine" }) },
  },
  experience: {
    eyebrow: "Marine Experience",
    heading: ["Descoperă", "Libertatea pe apă"],
    description: ["Ambarcațiuni. Sporturi nautice. Echipamente.", "Destinații. Totul pentru pasionații de aventuri marine."],
    image: "community/marine-experience-banner.webp",
    imageAlt: "Consola și volanul unei bărci de agrement, cu soarele reflectat în largul apei",
    action: { label: "Intră în comunitatea MARINE", href: discover("comunitate-marine") },
  },
} satisfies UniverseLanding;

export const universeLandings: readonly UniverseLanding[] = [motoLanding, veloLanding, atvLanding, snowLanding, marineLanding];

export function universeMetadata(landing: UniverseLanding): Metadata {
  const title = landing.seo.title + " | EST BIKE ADVENTURE";
  const url = universeHref(landing.id);

  return {
    title: { absolute: title },
    description: landing.seo.description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description: landing.seo.description,
      locale: "ro_RO",
      siteName: "Est Bike Adventure",
      type: "website",
      url,
      images: [{ url: asset(landing.hero.image), alt: landing.hero.imageAlt }],
    },
  };
}
