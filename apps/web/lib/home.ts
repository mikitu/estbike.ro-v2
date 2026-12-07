import { clubPath } from "./club/navigation";
import { vehicleLink,vehicleNav,vehiclesPath } from "./vehicles/config";
import { kitHref, savedKitsPath } from "./kit/config";
import { businessContact } from "./business";
import { serviceHref, servicePath, serviceSections } from "./service/config";
import { articlePath, hubPath, journalPath, seasonPath } from "./editorial/links";
import { universeHref, universes, type SeasonId, type UniverseId, type VehicleType } from "./adventure";
import { marineActivities } from "./marine-activities";
import { categoryHref, offersHref } from "./shop/types";

export const shop = "https://estbike.ro";
export const offers = offersHref();
export const shopSearch = "/cautare";
export const shopAccount = shop + "/echipamente/customer/account/login/";
export const shopCart = "/cos";
export const asset = (file: string) => "/assets/" + file;
export const discover = (slug: string) => "/descopera/" + slug;
export const catalogueSearch = (query: string) => shopSearch + "?q=" + encodeURIComponent(query);

const allUniverses = universes.map(({ slug }) => slug);

// Prototype associations used for discovery while the catalogue is disconnected.
export type EquipmentCategory = {
  slug: string;
  name: string;
  universes: readonly UniverseId[];
  href: string;
  image: string;
};

function category(slug: string, name: string, universes: readonly UniverseId[]): EquipmentCategory {
  return { slug, name, universes, image: "categories/" + slug + "-hd.webp", href: categoryHref(slug) };
}

export const categories = [
  category("casti", "Căști", ["moto", "velo", "atv-ssv", "snow"]),
  category("imbracaminte", "Îmbrăcăminte", allUniverses),
  category("incaltaminte", "Încălțăminte", ["moto", "velo", "atv-ssv", "snow"]),
  category("manusi", "Mănuși", ["moto", "velo", "atv-ssv", "snow"]),
  category("protectie", "Protecție", allUniverses),
  category("bagaje", "Bagaje", ["moto", "velo", "atv-ssv", "marine"]),
  category("accesorii", "Accesorii", allUniverses),
  category("piese-consumabile", "Piese & Consumabile", ["moto", "atv-ssv", "snow", "marine"]),
];

export interface Product {
  slug: string;
  name: string;
  price: number;
  rating: number;
  reviews: number;
  badge?: string;
  image?: string;
  universes: readonly UniverseId[];
  recommendation?: {
    seasons?: readonly SeasonId[];
    preferenceTags?: readonly string[];
    compatibleVehicles?: readonly VehicleType[];
    availability?: "in-stock" | "unavailable" | "unknown";
  };
}

export const products: Product[] = [
  { slug: "shoei-hornet-adv", name: "Shoei Hornet ADV", price: 2499, rating: 4.5, reviews: 24, badge: "NOU", universes: ["moto"] },
  { slug: "revit-sand-4-h2o", name: "REV’IT! Sand 4 H2O", price: 1799, rating: 5, reviews: 18, badge: "BESTSELLER", universes: ["moto"] },
  { slug: "sidi-adventure-2", name: "Sidi Adventure 2 Gore-Tex", price: 1499, rating: 4.5, reviews: 31, badge: "−10%", universes: ["moto"] },
  { slug: "kriega-r30", name: "Kriega R30", price: 1099, rating: 4.5, reviews: 12, universes: ["moto"] },
  { slug: "trek-fuel-ex-8", name: "Trek Fuel EX 8", price: 18999, rating: 4.5, reviews: 27, universes: ["velo"] },
];

export const motoIntercom: Product = {
  slug: "cardo-packtalk-edge",
  name: "Cardo Packtalk Edge",
  price: 1999,
  rating: 4.5,
  reviews: 56,
  image: "products/cardo-packtalk-edge.webp",
  universes: ["moto"],
};

export const veloProducts: Product[] = [
  { slug: "garmin-edge-840", name: "Garmin Edge 840", price: 2249, rating: 4.5, reviews: 47, badge: "NOU", image: "products/garmin-edge-840.webp", universes: ["velo"] },
  { slug: "castelli-endurance-jersey", name: "Castelli Endurance Jersey", price: 499, rating: 4, reviews: 62, badge: "BESTSELLER", image: "products/castelli-endurance-jersey.webp", universes: ["velo"] },
  { slug: "shimano-xc7", name: "Shimano XC7", price: 679, rating: 4.5, reviews: 38, badge: "−15%", image: "products/shimano-xc7.webp", universes: ["velo"] },
  { slug: "evoc-trail-pro-16", name: "Evoc Trail Pro 16", price: 799, rating: 4, reviews: 24, image: "products/evoc-trail-pro-16.webp", universes: ["velo"] },
  { slug: "lezyne-pro-drive-1600", name: "Lezyne Pro Drive 1600", price: 549, rating: 4, reviews: 31, image: "products/lezyne-pro-drive-1600.webp", universes: ["velo"] },
];

export const atvProducts: Product[] = [
  { slug: "airoh-commander-2", name: "Airoh Commander 2", price: 1399, rating: 4, reviews: 18, badge: "NOU", image: "products/airoh-commander-2.webp", universes: ["atv-ssv"] },
  { slug: "klim-dakar-pro", name: "Klim Dakar Pro", price: 2099, rating: 4.5, reviews: 27, badge: "BESTSELLER", image: "products/klim-dakar-pro.webp", universes: ["atv-ssv"] },
  { slug: "warn-vrx-45", name: "Warn VRX 45", price: 1699, rating: 4.5, reviews: 34, badge: "−15%", image: "products/warn-vrx-45.webp", universes: ["atv-ssv"] },
  { slug: "givi-trekker-outback-58l", name: "Givi Trekker Outback 58L", price: 1299, rating: 4.5, reviews: 19, image: "products/givi-trekker-outback-58l.webp", universes: ["atv-ssv"] },
  { slug: "rigid-sr-series-20", name: "RIGID SR-Series 20”", price: 1149, rating: 4, reviews: 41, image: "products/rigid-sr-series-20.webp", universes: ["atv-ssv"] },
];

export const snowProducts: Product[] = [
  { slug: "airoh-aviator-3-snow", name: "Airoh Aviator 3 Snow", price: 1999, rating: 4.5, reviews: 28, badge: "NOU", image: "products/airoh-aviator-3-snow.webp", universes: ["snow"] },
  { slug: "klim-ripsa-jacket", name: "Klim Ripsa Jacket", price: 3299, rating: 4, reviews: 64, badge: "BESTSELLER", image: "products/klim-ripsa-jacket.webp", universes: ["snow"] },
  { slug: "fxr-x-cross-boa", name: "FXR X-Cross BOA", price: 1699, rating: 4, reviews: 39, badge: "−15%", image: "products/fxr-x-cross-boa.webp", universes: ["snow"] },
  { slug: "bca-tracker-4", name: "BCA Tracker 4", price: 2249, rating: 3, reviews: 22, image: "products/bca-tracker-4.webp", universes: ["snow"] },
  { slug: "sena-50c-snow", name: "Sena 50C Snow", price: 2099, rating: 4, reviews: 47, image: "products/sena-50c-snow.webp", universes: ["snow"] },
];

export const marineProducts: Product[] = [
  { slug: "seadoo-motion-vest", name: "Sea-Doo Motion Veste", price: 799, rating: 4.5, reviews: 26, badge: "NOU", image: "products/seadoo-motion-vest.webp", universes: ["marine"] },
  { slug: "mares-flexa-54", name: "Mares Flexa 5/4", price: 1299, rating: 4.5, reviews: 48, badge: "BESTSELLER", image: "products/mares-flexa-54.webp", universes: ["marine"] },
  { slug: "gopro-hero13-black", name: "GoPro HERO13 Black", price: 2549, rating: 4.5, reviews: 72, badge: "−15%", image: "products/gopro-hero13-black.webp", universes: ["marine"] },
  { slug: "ortlieb-dry-bag-30l", name: "Ortlieb Dry Bag 30L", price: 329, rating: 4.5, reviews: 34, image: "products/ortlieb-dry-bag-30l.webp", universes: ["marine"] },
  { slug: "jl-audio-m3-650x", name: "JL Audio M3-650X", price: 1899, rating: 4.5, reviews: 19, image: "products/jl-audio-m3-650x.webp", universes: ["marine"] },
];

export const productImage = ({ slug, image }: Product) => image ?? "products/" + slug + "-hd.webp";

export const priceInLei = (price: number) =>
  new Intl.NumberFormat("ro-RO", { useGrouping: "always" }).format(price) + " lei";

export { articles, featuredArticles, motoArticles, veloArticles, atvArticles, snowArticles, marineArticles } from "./repository-editorial";
export type { Article } from "./editorial/types";

export const features = [
  { slug: "build-your-kit", icon: "kit", name: "Build Your Kit", summary: "Configurează echipamentul perfect pentru următoarea ta aventură." },
  { slug: "my-garage", icon: "garage", name: "My Garage", summary: "Adaugă motocicleta, bicicleta, ATV-ul, SSV-ul, snowmobilul, jet ski-ul sau ambarcațiunea ta." },
  { slug: "adventure-map", icon: "map", name: "Adventure Map", summary: "Descoperă trasee, destinații și locuri de aventură din toată România." },
  { slug: "adventure-club", icon: "club", name: "Adventure Club", summary: "Devino membru, adună puncte și bucură-te de beneficii exclusive." },
];

export { stores } from "./business";

type MenuLink = { name: string; href: string };
const companyLinks = [
  { name: "Despre noi", href: "/despre-noi" },
  { name: "Magazine", href: "/#magazine" },
  { name: "Contact", href: shop + "/contact/" },
];
const adventureMap = { name: "Adventure Map", href: "/adventure-map" };
const adventureClub = { name: "Adventure Club", href: clubPath };
const community = { name: "Comunitate", href: "/#comunitate" };
const events = { name: "Evenimente și ture", href: "/evenimente" };
const hubLinks = [
  { name: "Adventure Hub", href: hubPath },
  { name: "Adventure 365", href: seasonPath() },
  { name: "Articole & Ghiduri", href: journalPath },
  adventureMap,
  { name: "Review-uri", href: articlePath("review-casca") },
  events,
  adventureClub,
  community,
];

export const navigation: { name: string; landing?: string; links: MenuLink[] }[] = [
  ...universes.map(({ slug, name, shortName, disciplines, search }) => ({
    name: shortName,
    landing: universeHref(slug),
    links: [
      { name: slug==="moto"?"Explorează universul MOTO":"Universul " + name, href: universeHref(slug) },
      ...vehicleNav[slug].map(([label,key,value])=>({ name:label,href:vehicleLink({univers:slug,[key]:value}) })),
      { name: "Mărci", href: vehicleLink({ univers:slug },vehiclesPath+"/marci") },
      ...(slug==="moto"?[
        {name:"Echipamente",href:categoryHref(undefined,"moto")},{name:"Accesorii",href:categoryHref("accesorii","moto")},
        {name:"Piese & Consumabile",href:serviceHref("piese-consumabile",{univers:"moto"})},{name:"Service",href:serviceHref("programare",{univers:"moto"})},
      ]:[]),
      ...(slug === "marine"
        ? marineActivities.filter(item=>!vehicleNav.marine.some(([name])=>name.toLowerCase()===item.name.toLowerCase())).map(({ name, slug }) => ({ name, href: discover(slug) }))
        : disciplines.filter(label=>!vehicleNav[slug].some(([name])=>name===label)).map((name) => ({ name, href: catalogueSearch(name.toLowerCase() === search.toLowerCase() ? search : search + " " + name) }))),
    ],
  })),
  { name: "Echipamente", links: [{ name: "Toate echipamentele", href: categoryHref() }, { name: "Build Your Kit", href: kitHref({ sursa: "equipment_navigation" }) }, ...categories] },
  { name: "Service", landing: servicePath, links: [
    { name: "Service & Workshop", href: servicePath },
    ...serviceSections.map(({ slug, title }) => ({ name: title, href: serviceHref(slug) })),
  ] },
  { name: "Explorează", links: [
    { name: "Adventure Hub", href: hubPath },
    adventureClub,
    adventureMap,
    community,
    events,
    { name: "Favorite", href: "/favorite" },
    ...companyLinks,
  ] },
];

export const footerGroups = [
  { name: "Shopping", links: [
    ...universes.map(({ shortName, slug }) => ({ name: shortName, href: universeHref(slug) })),
    { name: "Echipamente", href: categoryHref() },
    { name: "Vehicule", href: vehiclesPath },
    { name: "Mărci de vehicule", href: vehiclesPath+"/marci" },
    { name: "Kit-urile mele", href: savedKitsPath },
    { name: "Oferte", href: offers },
  ] },
  { name: "Adventure Hub", links: hubLinks },
  { name: "Despre noi", links: [{ name: "Est Bike Adventure SRL", href: companyLinks[0].href }, ...companyLinks.slice(1), { name: businessContact.phone, href: businessContact.tel }] },
  { name: "Utile", links: [
    { name: "Service & Workshop", href: servicePath },
    { name: "Programare service", href: serviceHref("programare") },
    { name: "Livrare", href: shop + "/livrare-si-plata" },
    { name: "Retur", href: shop + "/anulare-comanda-si-retur" },
    { name: "Garanție", href: shop + "/termenii-si-conditiile" },
    { name: "Termeni & Condiții", href: shop + "/termenii-si-conditiile" },
    { name: "Politica de Confidențialitate", href: shop + "/politica-de-confidentialitate-gdpr" },
  ] },
];
