type Universe = {
  slug: string;
  name: string;
  shortName: string;
  disciplines: readonly string[];
  image: string;
  summary: string;
  search: string;
  eventActivity: string;
  vehicles: readonly string[];
};

export const universes = [
  {
    slug: "moto",
    name: "MOTO",
    shortName: "Moto",
    disciplines: ["Adventure", "Touring", "Street"],
    image: "universes/moto.webp",
    summary: "Descoperă echipamentul pentru ture adventure, distanțe lungi, oraș și off-road.",
    search: "moto",
    eventActivity: "ture moto",
    vehicles: ["motocicletă"],
  },
  {
    slug: "velo",
    name: "BICICLETE",
    shortName: "Biciclete",
    disciplines: ["MTB", "Gravel", "E-Bike", "Urban"],
    image: "universes/velo.webp",
    summary: "Explorează biciclete și echipamente pentru poteci, gravel și naveta prin oraș.",
    search: "bicicleta",
    eventActivity: "evenimente de ciclism",
    vehicles: ["bicicletă"],
  },
  {
    slug: "atv-ssv",
    name: "ATV & SSV",
    shortName: "ATV & SSV",
    disciplines: ["ATV", "SSV", "Off-road"],
    image: "universes/atv-ssv.webp",
    summary: "Explorează universul ATV și SSV, de la ieșiri recreaționale pe teren accidentat la utilizări practice.",
    search: "ATV",
    eventActivity: "aventuri ATV și SSV",
    vehicles: ["ATV", "SSV"],
  },
  {
    slug: "snow",
    name: "SNOW",
    shortName: "Snow",
    disciplines: ["Snowmobile", "Echipament", "Accesorii"],
    image: "universes/snow.webp",
    summary: "Descoperă universul snowmobilelor și echiparea pentru aventuri pe zăpadă.",
    search: "snowmobile",
    eventActivity: "aventuri de iarnă",
    vehicles: ["snowmobil"],
  },
  {
    slug: "marine",
    name: "WATER & MARINE",
    shortName: "Marine",
    disciplines: ["Jet Ski", "Ambarcațiuni", "Echipament"],
    image: "universes/marine.webp",
    summary: "Explorează aventurile pe apă, de la jet ski la ambarcațiuni și echipament nautic.",
    search: "jet ski",
    eventActivity: "activități nautice",
    vehicles: ["jet ski", "ambarcațiune"],
  },
] as const satisfies readonly Universe[];

export type UniverseId = (typeof universes)[number]["slug"];
export const universeHref = (universe: UniverseId) => `/${universe}` as const;

export type VehicleType = (typeof universes)[number]["vehicles"][number];

export const adventureSeasons = [
  { slug: "primavara", title: "Primăvară", label: "Moto & Biciclete", icon: "sprout", image: "seasons/primavara.webp", universes: ["moto", "velo"] },
  { slug: "vara", title: "Vară", label: "Water & Marine", icon: "sun", image: "seasons/vara.webp", universes: ["marine"] },
  { slug: "toamna", title: "Toamnă", label: "ATV & SSV", icon: "leaf", image: "seasons/toamna.webp", universes: ["atv-ssv"] },
  { slug: "iarna", title: "Iarnă", label: "Snow", icon: "snowflake", image: "seasons/iarna.webp", universes: ["snow"] },
] as const satisfies readonly {
  slug: string;
  title: string;
  label: string;
  icon: string;
  image: string;
  universes: readonly UniverseId[];
}[];

export type SeasonId = (typeof adventureSeasons)[number]["slug"];
