import {
  Bike, CalendarDays, CarFront, CircleGauge, CircleHelp,
  Compass, Disc3, Footprints, Glasses, Hand, Heart, Layers, Mail, Map,
  MapPin, Package, Shield, Ship, Shirt, Snowflake, Tag, Ticket, Users, Wrench,
  type LucideIcon,
} from "lucide-react";
import {
  adventureClub, adventureMap, categories, community, companyLinks, events, offers, vehicleNavigation,
} from "./home";
import { hubPath } from "./editorial/links";
import { kitHref } from "./kit/config";
import { serviceHref, servicePath, serviceSections } from "./service/config";
import { categoryHref } from "./shop/types";
import { scootersPath, vehicleLink, vehiclesPath } from "./vehicles/config";
import { directoryPath } from "./vehicles/directory";

type MenuLink = { name: string; href: string };
type MenuShortcut = MenuLink & { Icon: LucideIcon };
type MenuCard = MenuShortcut & { description: string; image: string };

export type NavigationMenu = {
  id: string;
  name: string;
  title: string;
  description: string;
  image: string;
  Icon: LucideIcon;
  cards: readonly MenuCard[];
  shortcutTitle: string;
  shortcuts: readonly MenuShortcut[];
  groups?: { title: string; items: readonly { name: string; links: readonly MenuLink[] }[] };
};

const themes = {
  moto: { Icon: Bike, description: "Adventure, touring, street și off-road", image: "disciplines/moto-adventure.webp" },
  velo: { Icon: Bike, description: "MTB, șosea, gravel, e-bike și urban", image: "universes/velo.webp" },
  "atv-ssv": { Icon: CarFront, description: "ATV, SSV și UTV pentru trasee și utilitate", image: "universes/atv-ssv.webp" },
  snow: { Icon: Snowflake, description: "Snowmobile pentru munte și trasee de iarnă", image: "universes/snow.webp" },
  marine: { Icon: Ship, description: "Jet ski, ambarcațiuni și sporturi nautice", image: "universes/marine.webp" },
};

const scooterCard = {
  name: "Scutere",
  href: scootersPath,
  Icon: CircleGauge,
  description: "Modele pentru oraș și navetă",
  image: "vehicles/urban-scooter-demo.webp",
};

const order = ["moto", "scutere", "atv-ssv", "snow", "marine", "velo"] as const;
const vehicleCards = order.flatMap(key => {
  if (key === "scutere") return [scooterCard];

  const group = vehicleNavigation.find(item => item.slug === key);
  return group ? [{ ...themes[key], name: group.name, href: group.landing }] : [];
});

const vehicleShortcuts = [
  { name: "Toate vehiculele", href: vehiclesPath, Icon: Layers },
  { name: "Mărci de vehicule", href: directoryPath, Icon: Tag },
  { name: "Mărci de scutere", href: vehicleLink({ univers: "moto", tip: "scuter" }, directoryPath), Icon: CircleGauge },
];

const equipmentDetails = {
  casti: { Icon: Shield, description: "Căști pentru moto, biciclete și off-road" },
  imbracaminte: { Icon: Shirt, description: "Jachete, pantaloni și straturi tehnice" },
  incaltaminte: { Icon: Footprints, description: "Cizme și încălțăminte pentru aventură" },
  manusi: { Icon: Hand, description: "Mănuși pentru stiluri și sezoane diferite" },
  protectie: { Icon: Glasses, description: "Ochelari și protecții pentru traseu" },
  bagaje: { Icon: Package, description: "Genți și rucsacuri pentru drum lung" },
} satisfies Record<string, { Icon: LucideIcon; description: string }>;

function hasEquipmentCard(slug: string): slug is keyof typeof equipmentDetails {
  return Object.hasOwn(equipmentDetails, slug);
}

const equipmentCards = categories.flatMap(category =>
  hasEquipmentCard(category.slug) ? [{ ...category, ...equipmentDetails[category.slug] }] : [],
);

const equipmentShortcuts = [
  { name: "Toate echipamentele", href: categoryHref(), Icon: Layers },
  { name: "Build Your Kit", href: kitHref({ sursa: "equipment_navigation" }), Icon: Package },
  ...categories.filter(category => !hasEquipmentCard(category.slug)).map(category => ({
    ...category,
    Icon: category.slug === "accesorii" ? Package : Wrench,
  })),
  { name: "Oferte", href: offers, Icon: Tag },
];

const serviceDetails = {
  programare: { Icon: CalendarDays, image: "workshop", description: "Trimite o cerere de programare la atelier" },
  "piese-consumabile": { Icon: Disc3, image: "maintenance", description: "Găsește piese și consumabile pentru vehiculul tău" },
  "cerere-produs": { Icon: Package, image: "upgrades", description: "Cere ajutor pentru un produs pe care îl cauți" },
  compatibilitate: { Icon: CircleHelp, image: "diagnostics", description: "Solicită verificarea compatibilității unei piese" },
  outlet: { Icon: Tag, image: "brakes", description: "Explorează selecția de piese și accesorii" },
  feedback: { Icon: Mail, image: "suspension", description: "Spune-ne cum a fost experiența la service" },
} satisfies Record<(typeof serviceSections)[number]["slug"], { Icon: LucideIcon; image: string; description: string }>;

const serviceCards = serviceSections.map(({ slug, title }) => {
  const { Icon, description, image } = serviceDetails[slug];
  return { name: title, href: serviceHref(slug), Icon, description, image: "services/service-" + image + ".webp" };
});

const [about, stores, contact] = companyLinks;
const exploreCards = [
  { name: "Adventure Hub", href: hubPath, Icon: Compass, description: "Destinații, trasee verificate și experiențe", image: "hero/adventure-hub-hero.webp" },
  { name: "Trasee și experiențe", href: hubPath + "/exploreaza", Icon: Map, description: "Caută în toate universurile", image: "hero/snow-hero.webp" },
  { ...adventureMap, Icon: Map, description: "Descoperă trasee și destinații", image: "routes/transalpina.webp" },
  { ...events, Icon: CalendarDays, description: "Vezi calendarul de ture și întâlniri", image: "community/ride-together.webp" },
  { ...community, Icon: Users, description: "Descoperă comunitatea EST BIKE", image: "community/moto-experience-panorama.webp" },
  { ...adventureClub, Icon: Ticket, description: "Membership, puncte și beneficii", image: "club/adventure-club-hero.webp" },
  { ...about, Icon: Compass, description: "Povestea și valorile EST BIKE ADVENTURE", image: "hero/about-hero.webp" },
];

export const navigationMenus = [
  {
    id: "vehicle-menu", name: "Vehicule", title: "Descoperă vehiculele",
    description: "Alege universul potrivit pentru următoarea ta aventură.",
    image: "account/account-menu-hero.webp", Icon: Compass,
    cards: vehicleCards, shortcutTitle: "Showroom", shortcuts: vehicleShortcuts,
    groups: { title: "Explorează pe categorii", items: vehicleNavigation },
  },
  {
    id: "equipment-menu", name: "Echipamente și accesorii", title: "Explorează echipamentele",
    description: "Găsește echipamentul potrivit pentru următoarea ieșire.",
    image: "hero/catalogue-hero.webp", Icon: Package,
    cards: equipmentCards, shortcutTitle: "Acces rapid", shortcuts: equipmentShortcuts,
  },
  {
    id: "service-menu", name: "Service", title: "Service & Workshop",
    description: "Programări, piese și asistență pentru vehiculul tău.",
    image: "hero/service-hero.webp", Icon: Wrench,
    cards: serviceCards, shortcutTitle: "Atelier", shortcuts: [
      { name: "Service & Workshop", href: servicePath, Icon: Wrench },
      { ...stores, Icon: MapPin },
      { ...contact, Icon: Mail },
    ],
  },
  {
    id: "explore-menu", name: "Explorează", title: "Descoperă aventura",
    description: "Trasee, evenimente și povești din comunitate.",
    image: "community/about-manifesto-banner.webp", Icon: Compass,
    cards: exploreCards, shortcutTitle: "Acces rapid", shortcuts: [
      { name: "Favorite", href: "/favorite", Icon: Heart },
      { ...stores, Icon: MapPin },
      { ...contact, Icon: Mail },
    ],
  },
] as const satisfies readonly NavigationMenu[];

export function isMenuLocation(menu: NavigationMenu, pathname: string) {
  return [...menu.cards, ...menu.shortcuts].some(({ href }) => {
    if (!href.startsWith("/") || href.includes("#")) return false;
    const path = href.split("?")[0];
    return pathname === path || pathname.startsWith(path + "/");
  });
}
