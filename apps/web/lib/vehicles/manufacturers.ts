import type { UniverseId } from "../adventure";

export const manufacturerTabs = [
  ["modele", "Modele"],
  ["despre", "Despre producător"],
  ["tehnologii", "Tehnologii"],
  ["accesorii", "Accesorii OEM"],
  ["documente", "Documente"],
  ["service", "Service & garanție"],
] as const;
export type ManufacturerTab = typeof manufacturerTabs[number][0];

type HighlightIcon = "heritage" | "range" | "equipment" | "technology";
type ManufacturerContent = {
  headline?: readonly string[];
  introduction?: string;
  hero?: string;
  heroAlt?: string;
  heritageImage?: string;
  highlights?: readonly { icon: HighlightIcon; label: string }[];
  heritage?: string;
  technologies?: readonly { title: string; description: string; universes?: readonly UniverseId[] }[];
  editorialSlugs?: readonly string[];
  preferredModel?: string;
  directoryImages?: Partial<Record<UniverseId,{file:string;type?:string;illustrative?:boolean}>>;
};

export const manufacturerContent: Readonly<Record<string, ManufacturerContent | undefined>> = {
  suzuki: {
    headline: ["Libertate", "fără limită"],
    introduction: "Motociclete pentru aventura și plăcerea de a explora, de la touring la traseele off-road. Descoperă gama demonstrativă Suzuki.",
    hero: "vehicles/manufacturers/suzuki-hero.webp",
    heroAlt: "Imagine ilustrativă cu un V-Strom galben și albastru pe un traseu montan la apus.",
    heritageImage: "vehicles/manufacturers/suzuki-heritage.webp",
    highlights: [
      { icon: "heritage", label: "Inginerie japoneză" },
      { icon: "range", label: "Adventure, Street și Touring" },
      { icon: "equipment", label: "Configurații de explorat" },
      { icon: "technology", label: "Tehnologie pe fiecare model" },
    ],
    heritage: "Descoperă familiile de modele Suzuki, de la V-Strom pentru aventură și touring la GSX pentru șosea. Compară configurațiile din showroom și verifică detaliile oficiale ale anului și versiunii care te interesează.",
    technologies: [
      { title: "Motor și transmisie", description: "Compară configurația motorului, cilindreea și transmisia din fișa fiecărui model. Datele tehnice ale prototipului necesită confirmare." },
      { title: "Suspensie și ergonomie", description: "Consultă fișa variantei selectate pentru dimensiuni, poziția de condus și echipare, apoi verifică aceste date în documentația producătorului." },
      { title: "Comenzi și afișaj", description: "Explorează detaliile de bord și echipare disponibile în galeria modelului. Dotările diferă în funcție de versiune și de anul modelului." },
    ],
    editorialSlugs: ["moto-echipament-touring", "moto-trasee-adventure"],
    preferredModel: "vstrom-800de",
    directoryImages: {moto:{file:"vehicles/suzuki-detail/action.webp",type:"motocicleta"}},
  },
  kymco: {
    hero: "vehicles/urban-scooter-demo.webp",
    heroAlt: "Fotografie ilustrativă cu un scuter urban",
    directoryImages:{moto:{file:"vehicles/urban-scooter-demo.webp",type:"scuter",illustrative:true}},
  },
  bayliner:{directoryImages:{marine:{file:"disciplines/marine-boats.webp",type:"ambarcatiune",illustrative:true}}},
  quicksilver:{directoryImages:{marine:{file:"disciplines/marine-boats.webp",type:"ambarcatiune",illustrative:true}}},
};

export function manufacturerTab(value: string | string[] | undefined): ManufacturerTab {
  if (value === "service-garantie") return "service";
  return manufacturerTabs.find(([id]) => id === value)?.[0] ?? "modele";
}

export const manufacturerUniverseImages: Record<UniverseId, string> = {
  moto: "universes/moto.webp",
  velo: "universes/velo.webp",
  "atv-ssv": "universes/atv-ssv.webp",
  snow: "universes/snow.webp",
  marine: "universes/marine.webp",
};
