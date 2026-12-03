import type { UniverseId } from "./adventure";

type OffRoadDetails = {
  terrain: string;
  vehicleTypes: readonly ("ATV" | "SSV")[];
};

type WinterDetails = {
  activity: "Snowmobile";
  terrain: string;
};

type LandRoutePublication = (
  | { universe: Exclude<UniverseId, "atv-ssv" | "snow" | "marine">; publicationStatus: "prototype" | "published"; offRoad?: never; winter?: never }
  | { universe: "atv-ssv"; publicationStatus: "prototype"; offRoad: OffRoadDetails & { access: "unverified" }; winter?: never }
  | { universe: "atv-ssv"; publicationStatus: "published"; offRoad: OffRoadDetails & { access: "verified"; permissions: string; restrictions: string }; winter?: never }
  | { universe: "snow"; publicationStatus: "prototype"; winter: WinterDetails & { access: "unverified" }; offRoad?: never }
  | {
      universe: "snow";
      publicationStatus: "published";
      winter: WinterDetails & {
        access: "verified";
        permissions: string;
        seasonalRestrictions: string;
        snowAndWeatherConditions: string;
        avalancheInformation: string;
        checkedAt: string;
      };
      offRoad?: never;
    }) & { marine?: never };

type MarineDetails = {
  waterBody: "Deltă" | "Lac" | "Mare";
};

type MarineRoutePublication =
  | {
      universe: "marine";
      publicationStatus: "prototype";
      marine: MarineDetails & { access: "unverified"; illustratedActivity: string };
    }
  | {
      universe: "marine";
      publicationStatus: "published";
      marine: MarineDetails & {
        access: "verified";
        supportedWatercraft: readonly string[];
        supportedActivities: readonly string[];
        launchLocations: string;
        marinaAvailability: string;
        navigationRestrictions: string;
        protectedAreaRestrictions: string;
        seasonalAvailability: string;
        weatherConditions: string;
        waterConditions: string;
        permits: string;
        accessPermissions: string;
        safetyInformation: string;
        verifiedAt: string;
        verificationSources: readonly [string, ...string[]];
      };
    };

type RoutePublication = LandRoutePublication | (MarineRoutePublication & { offRoad?: never; winter?: never });

export type AdventureRoute = RoutePublication & {
  slug: string;
  title: string;
  region: string;
  description: string;
  image: string;
  imageAlt: string;
  distanceKm: number;
  difficulty: "Ușor" | "Mediu" | "Dificil";
  cycling?: {
    discipline: "MTB" | "Road" | "Gravel" | "E-Bike" | "Urban";
    surface: string;
  };
  elevationGain?: number;
  coordinates?: readonly [number, number];
  gpx: { status: "unavailable" | "planned" } | { status: "published"; url: string };
};

export const motoRoutes: readonly AdventureRoute[] = [
  {
    slug: "transalpina",
    title: "Transalpina",
    universe: "moto",
    region: "Munții Parâng",
    description: "O propunere de tură pe șosea montană printre pajiști alpine și creste deschise.",
    image: "routes/transalpina.webp",
    imageAlt: "Ilustrație a unui drum sinuos printre pajiști alpine",
    distanceKm: 148,
    difficulty: "Mediu",
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "transfagarasan",
    title: "Transfăgărășan",
    universe: "moto",
    region: "Munții Făgăraș",
    description: "O propunere de tură pe serpentine, într-un peisaj alpin cu văi adânci.",
    image: "routes/transfagarasan.webp",
    imageAlt: "Ilustrație a serpentinelor dintr-o vale alpină",
    distanceKm: 90,
    difficulty: "Mediu",
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "cheile-bicazului",
    title: "Cheile Bicazului",
    universe: "moto",
    region: "Carpații Orientali",
    description: "O propunere de tură pe asfalt, printre pereți de stâncă și păduri de conifere.",
    image: "routes/cheile-bicazului.webp",
    imageAlt: "Ilustrație a unei șosele printre pereți de stâncă și conifere",
    distanceKm: 37,
    difficulty: "Ușor",
    gpx: { status: "unavailable" },
    publicationStatus: "prototype",
  },
  {
    slug: "maramures-adventure",
    title: "Maramureș Adventure",
    universe: "moto",
    region: "Maramureș",
    description: "Un concept de tură printre dealuri împădurite și peisaje montane din nordul țării.",
    image: "routes/maramures-adventure.webp",
    imageAlt: "Ilustrație de peisaj montan împădurit la apus",
    distanceKm: 210,
    difficulty: "Dificil",
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
];

export const veloRoutes: readonly AdventureRoute[] = [
  {
    slug: "piatra-craiului-mtb",
    title: "Piatra Craiului MTB",
    universe: "velo",
    region: "Piatra Craiului",
    description: "O propunere de tură MTB pe poteci stâncoase, cu priveliști spre creste alpine.",
    image: "routes/velo-piatra-craiului.webp",
    imageAlt: "Ilustrație cu doi cicliști pe o potecă alpină",
    distanceKm: 42,
    difficulty: "Mediu",
    cycling: { discipline: "MTB", surface: "potecă stâncoasă" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "transbucegi-road",
    title: "Transbucegi Road",
    universe: "velo",
    region: "Munții Bucegi",
    description: "O propunere de tură pe șosea montană, printre pajiști și curbe largi.",
    image: "routes/velo-transbucegi.webp",
    imageAlt: "Ilustrație a unei șosele sinuoase printre pajiști și culmi montane",
    distanceKm: 56,
    difficulty: "Mediu",
    cycling: { discipline: "Road", surface: "asfalt" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "cicloturul-apusenilor",
    title: "Cicloturul Apusenilor",
    universe: "velo",
    region: "Munții Apuseni",
    description: "Un concept de ciclotur prin pădure, pe poteci și drumuri de pietriș.",
    image: "routes/velo-apuseni.webp",
    imageAlt: "Ilustrație a unui drum de pietriș printr-o pădure verde",
    distanceKm: 110,
    difficulty: "Dificil",
    cycling: { discipline: "Gravel", surface: "pietriș și drum forestier" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "delta-dunarii-bike",
    title: "Delta Dunării Bike",
    universe: "velo",
    region: "Delta Dunării",
    description: "Un concept de tură pe teren plat, în apropierea apei.",
    image: "routes/velo-delta-dunarii.webp",
    imageAlt: "Ilustrație a unui luciu de apă la apus, cu o pasarelă din lemn",
    distanceKm: 35,
    difficulty: "Ușor",
    cycling: { discipline: "Gravel", surface: "drum neasfaltat" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
];

export const atvRoutes: readonly AdventureRoute[] = [
  {
    slug: "valea-doftanei-off-road",
    title: "Valea Doftanei Off-Road",
    universe: "atv-ssv",
    region: "Valea Doftanei",
    description: "Concept editorial de destinație off-road, cu teren forestier accidentat.",
    image: "routes/atv-valea-doftanei.webp",
    imageAlt: "Scenă ilustrativă cu un ATV pe un drum forestier",
    distanceKm: 48,
    difficulty: "Mediu",
    offRoad: { access: "unverified", terrain: "drum forestier accidentat", vehicleTypes: ["ATV", "SSV"] },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "muntii-bucegi-atv",
    title: "Munții Bucegi ATV",
    universe: "atv-ssv",
    region: "Munții Bucegi",
    description: "Concept editorial despre un peisaj alpin cu drumuri neasfaltate.",
    image: "routes/atv-bucegi.webp",
    imageAlt: "Scenă ilustrativă cu urme de drum prin văi și pajiști alpine",
    distanceKm: 72,
    difficulty: "Dificil",
    offRoad: { access: "unverified", terrain: "teren alpin stâncos", vehicleTypes: ["ATV"] },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "padurea-calimani",
    title: "Pădurea Călimani",
    universe: "atv-ssv",
    region: "Călimani",
    description: "Concept editorial ilustrat cu un cadru de toamnă la marginea pădurii.",
    image: "routes/atv-calimani.webp",
    imageAlt: "Scenă ilustrativă cu un ATV într-o pădure cu frunziș de toamnă",
    distanceKm: 56,
    difficulty: "Mediu",
    offRoad: { access: "unverified", terrain: "teren forestier", vehicleTypes: ["ATV", "SSV"] },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "tara-lapusului-adventure",
    title: "Țara Lăpușului Adventure",
    universe: "atv-ssv",
    region: "Țara Lăpușului",
    description: "Concept editorial despre dealuri rurale și drumuri de pământ în lumină de apus.",
    image: "routes/atv-tara-lapusului.webp",
    imageAlt: "Scenă ilustrativă cu un drum de pământ printre dealuri la apus",
    distanceKm: 95,
    difficulty: "Dificil",
    offRoad: { access: "unverified", terrain: "drum neasfaltat pe dealuri", vehicleTypes: ["ATV", "SSV"] },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
];

export const snowRoutes: readonly AdventureRoute[] = [
  {
    slug: "snow-muntii-rodnei",
    title: "Munții Rodnei",
    universe: "snow",
    region: "Munții Rodnei",
    description: "Concept editorial ilustrat printr-un peisaj alpin larg, cu urme în zăpadă.",
    image: "routes/snow-rodnei.webp",
    imageAlt: "Scenă ilustrativă cu un snowmobil într-o vale alpină înzăpezită",
    distanceKm: 72,
    difficulty: "Mediu",
    winter: { activity: "Snowmobile", terrain: "vale alpină deschisă", access: "unverified" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "snow-masivul-calimani",
    title: "Masivul Călimani",
    universe: "snow",
    region: "Masivul Călimani",
    description: "Concept editorial cu o vale înzăpezită, încadrată de păduri de conifere.",
    image: "routes/snow-calimani.webp",
    imageAlt: "Scenă ilustrativă cu un snowmobil printre conifere și creste înzăpezite",
    distanceKm: 48,
    difficulty: "Dificil",
    winter: { activity: "Snowmobile", terrain: "vale montană și pădure", access: "unverified" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "snow-muntii-harghita",
    title: "Munții Harghita",
    universe: "snow",
    region: "Munții Harghita",
    description: "Concept editorial ilustrat printr-un cadru de iarnă într-o pădure de conifere.",
    image: "routes/snow-harghita.webp",
    imageAlt: "Scenă ilustrativă cu un snowmobil în pădure, printre brazi încărcați de zăpadă",
    distanceKm: 65,
    difficulty: "Mediu",
    winter: { activity: "Snowmobile", terrain: "teren forestier înzăpezit", access: "unverified" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
  {
    slug: "snow-parang",
    title: "Parâng Snow Adventure",
    universe: "snow",
    region: "Munții Parâng",
    description: "Concept editorial ilustrat printr-un peisaj de iarnă deschis, la apus.",
    image: "routes/snow-parang.webp",
    imageAlt: "Scenă ilustrativă cu un snowmobil pe zăpadă, sub un cer portocaliu la apus",
    distanceKm: 90,
    difficulty: "Dificil",
    winter: { activity: "Snowmobile", terrain: "teren alpin deschis", access: "unverified" },
    gpx: { status: "planned" },
    publicationStatus: "prototype",
  },
];

export const marineDestinations: readonly AdventureRoute[] = [
  {
    slug: "marine-delta-dunarii",
    title: "Delta Dunării",
    universe: "marine",
    region: "Delta Dunării",
    description: "Concept editorial despre canalele și peisajele Deltei Dunării.",
    image: "routes/marine-destination-delta-dunarii.webp",
    imageAlt: "Imagine generată cu o barcă de agrement pe un canal mărginit de vegetație",
    distanceKm: 120,
    difficulty: "Ușor",
    gpx: { status: "planned" },
    publicationStatus: "prototype",
    marine: { waterBody: "Deltă", access: "unverified", illustratedActivity: "Ambarcațiuni de agrement" },
  },
  {
    slug: "marine-lacul-bicaz",
    title: "Lacul Bicaz",
    universe: "marine",
    region: "Izvorul Muntelui",
    description: "Concept editorial despre un lac de munte înconjurat de versanți împăduriți.",
    image: "routes/marine-destination-bicaz.webp",
    imageAlt: "Imagine generată cu un lac albastru între pereți de stâncă și păduri",
    distanceKm: 45,
    difficulty: "Mediu",
    gpx: { status: "planned" },
    publicationStatus: "prototype",
    marine: { waterBody: "Lac", access: "unverified", illustratedActivity: "Explorarea lacului" },
  },
  {
    slug: "marine-lacul-colibita",
    title: "Lacul Colibița",
    universe: "marine",
    region: "Munții Bârgăului",
    description: "Concept editorial despre peisajul lacului Colibița și crestele din jur.",
    image: "routes/marine-destination-colibita.webp",
    imageAlt: "Imagine generată cu un lac înconjurat de pădure și o ambarcațiune în depărtare",
    distanceKm: 38,
    difficulty: "Ușor",
    gpx: { status: "planned" },
    publicationStatus: "prototype",
    marine: { waterBody: "Lac", access: "unverified", illustratedActivity: "Explorarea lacului" },
  },
  {
    slug: "marine-marea-neagra",
    title: "Marea Neagră Adventure",
    universe: "marine",
    region: "Litoralul Mării Negre",
    description: "Concept editorial despre peisajele de coastă și activitățile nautice.",
    image: "routes/marine-destination-marea-neagra.webp",
    imageAlt: "Imagine generată cu un jet ski pe apă deschisă, la apus",
    distanceKm: 60,
    difficulty: "Mediu",
    gpx: { status: "planned" },
    publicationStatus: "prototype",
    marine: { waterBody: "Mare", access: "unverified", illustratedActivity: "Jet ski" },
  },
];

export const routeDetailSlug = (slug: string) => "traseu-" + slug;
