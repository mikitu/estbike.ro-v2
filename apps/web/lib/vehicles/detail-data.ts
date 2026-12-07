import type { VehicleDefinition, VehicleVariant } from "./types";

export const suzukiDefinitionId = "demo-suzuki-vstrom-800de";
export const suzukiMedia = "vehicles/suzuki-detail/";
export const suzukiAccessorySlugs = ["givi-trekker-outback-58l", "demo-set-cutii-laterale", "demo-parbriz-touring", "demo-scut-motor", "demo-crash-bars", "demo-sa-confort"] as const;

export const suzukiGallery = [
  { src: suzukiMedia + "main.webp", alt: "Suzuki V-Strom 800DE galben și albastru, pe o creastă la apus" },
  { src: suzukiMedia + "front.webp", alt: "Far și parbriz, vedere frontală" },
  { src: suzukiMedia + "dashboard.webp", alt: "Detaliu ilustrativ al instrumentarului" },
  { src: suzukiMedia + "engine.webp", alt: "Detaliu ilustrativ al motorului" },
  { src: suzukiMedia + "wheel.webp", alt: "Roata față și sistemul de frânare" },
];

export const suzukiDetail = {
  introduction: "Suzuki V-Strom 800DE este o motocicletă adventure touring pentru ture pe asfalt și drumuri neasfaltate. Descoperă configurațiile, datele tehnice și accesoriile disponibile pentru verificare.",
  summary: "Motocicletă adventure touring pentru excursii lungi, asfalt și drumuri neasfaltate.",
  overviewTitle: "Aventură fără compromisuri",
  actionImage: suzukiMedia + "action.webp",
  highlights: ["Adventure touring și off-road", "Motor bicilindric de 776 cm³", "Roată față de 21 de inci", "Moduri de rulare", "Controlul tracțiunii", "Selecție de accesorii pentru verificare"],
  features: [
    { title: "Instrumentar digital", description: "Afișajul grupează informațiile de rulare și setările motocicletei.", image: suzukiMedia + "dashboard.webp" },
    { title: "Motor bicilindric", description: "Fișa demonstrativă prezintă motorul de 776 cm³ și transmisia cu șase trepte.", image: suzukiMedia + "engine.webp" },
    { title: "Roată față de 21″", description: "Configurația ilustrată folosește o roată față cu spițe. Verifică echiparea versiunii înainte de comandă.", image: suzukiMedia + "wheel.webp" },
  ],
} satisfies NonNullable<VehicleDefinition["detail"]>;

export const suzukiVariants: readonly VehicleVariant[] = [
  { id: suzukiDefinitionId + "-v1", version: "Standard", year: "2024", colour: "Galben / Albastru", colourId: "galben-albastru", image: suzukiGallery[0].src, availability: "on-order", locationIds: ["furnizor"], inventorySource: "demo" },
  { id: suzukiDefinitionId + "-v2", version: "Standard", year: "2024", colour: "Negru", colourId: "negru", image: suzukiMedia + "black.webp", availability: "confirm", locationIds: ["furnizor"], inventorySource: "demo", price: { amount: 1319000, currency: "EUR", vat: "unverified" } },
  { id: suzukiDefinitionId + "-v3", version: "Standard", year: "2024", colour: "Alb", colourId: "alb", image: suzukiMedia + "white.webp", availability: "preorder", locationIds: ["furnizor"], inventorySource: "demo" },
];

export function pickVehicleVariant(variants: readonly VehicleVariant[], defaultId: string, criteria: { id?: string; year?: string; colour?: string } = {}) {
  return variants.find(item => item.id === criteria.id && (!criteria.year || item.year === criteria.year) && (!criteria.colour || item.colourId === criteria.colour))
    ?? (criteria.year || criteria.colour ? variants.find(item => (!criteria.year || item.year === criteria.year) && (!criteria.colour || item.colourId === criteria.colour)) : undefined)
    ?? variants.find(item => item.id === defaultId) ?? variants[0];
}
