import { normalizeSearch } from "./types";
import type { UniverseId, VehicleType } from "../adventure";

type Category = { id: string; name: string; universeIds: readonly UniverseId[]; image: string; item: string; materials: string[]; range: [number, number]; sizing?: "wear" | "helmet" | "shoe" | "bike"; fit?: boolean };

export const shopCategories = [
  { id: "casti", name: "Căști", universeIds: ["moto", "velo", "atv-ssv", "snow"], image: "categories/casti-hd.webp", item: "Cască", materials: ["Compozit", "Policarbonat", "Fibră de carbon"], range: [249, 3400], sizing: "helmet" },
  { id: "imbracaminte", name: "Îmbrăcăminte", universeIds: ["moto", "velo", "atv-ssv", "snow", "marine"], image: "categories/imbracaminte-hd.webp", item: "Jachetă tehnică", materials: ["Poliester", "Nailon", "Textil laminat"], range: [169, 3100], sizing: "wear" },
  { id: "incaltaminte", name: "Încălțăminte", universeIds: ["moto", "velo", "atv-ssv", "snow", "marine"], image: "categories/incaltaminte-hd.webp", item: "Încălțăminte tehnică", materials: ["Microfibră", "Textil", "Piele sintetică"], range: [179, 1900], sizing: "shoe" },
  { id: "manusi", name: "Mănuși", universeIds: ["moto", "velo", "atv-ssv", "snow", "marine"], image: "categories/manusi-hd.webp", item: "Mănuși", materials: ["Textil", "Piele sintetică", "Nailon"], range: [79, 590], sizing: "wear" },
  { id: "protectie", name: "Protecție", universeIds: ["moto", "snow"], image: "categories/moto-protectie.webp", item: "Protecție tehnică", materials: ["Nailon", "Poliuretan"], range: [149, 1000], sizing: "wear" },
  { id: "bagaje", name: "Bagaje", universeIds: ["moto", "atv-ssv"], image: "categories/bagaje-hd.webp", item: "Sistem de bagaje", materials: ["Aluminiu", "Nailon", "Polimer"], range: [249, 2399], fit: true },
  { id: "accesorii", name: "Accesorii", universeIds: ["moto", "velo", "atv-ssv", "snow", "marine"], image: "categories/accesorii-hd.webp", item: "Accesoriu", materials: ["Aluminiu", "Polimer", "Textil"], range: [49, 1600], fit: true },
  { id: "piese-consumabile", name: "Piese & Consumabile", universeIds: ["moto", "velo", "snow", "marine"], image: "categories/piese-consumabile-hd.webp", item: "Kit de întreținere", materials: ["Oțel", "Aluminiu", "Polimer"], range: [29, 900], fit: true },
  { id: "biciclete", name: "Biciclete", universeIds: ["velo"], image: "products/trek-fuel-ex-8-hd.webp", item: "Bicicletă", materials: ["Aluminiu", "Fibră de carbon"], range: [2599, 17599], sizing: "bike" },
  { id: "ochelari", name: "Ochelari", universeIds: ["velo", "atv-ssv", "snow", "marine"], image: "categories/velo-ochelari.webp", item: "Ochelari sport", materials: ["Policarbonat", "Poliuretan"], range: [89, 699] },
  { id: "rucsacuri", name: "Rucsacuri", universeIds: ["velo", "snow"], image: "categories/velo-rucsacuri.webp", item: "Rucsac tehnic", materials: ["Nailon", "Poliester"], range: [149, 799] },
  { id: "iluminare", name: "Iluminare", universeIds: ["velo", "atv-ssv"], image: "categories/atv-iluminare.webp", item: "Sistem de iluminare", materials: ["Aluminiu", "Polimer"], range: [99, 1500], fit: true },
  { id: "trolii", name: "Trolii", universeIds: ["atv-ssv"], image: "categories/atv-trolii.webp", item: "Troliu", materials: ["Oțel", "Aluminiu"], range: [499, 2990], fit: true },
  { id: "anvelope", name: "Anvelope", universeIds: ["atv-ssv"], image: "categories/atv-anvelope.webp", item: "Anvelopă off-road", materials: ["Cauciuc"], range: [399, 1299], fit: true },
  { id: "suspensie", name: "Suspensie", universeIds: ["atv-ssv"], image: "categories/atv-suspensie.webp", item: "Amortizor", materials: ["Aluminiu", "Oțel"], range: [699, 2499], fit: true },
  { id: "incalzire", name: "Încălzire", universeIds: ["snow"], image: "categories/snow-incalzire.webp", item: "Sistem de încălzire", materials: ["Textil", "Polimer"], range: [99, 1099] },
  { id: "veste-salvare", name: "Veste de salvare", universeIds: ["marine"], image: "categories/marine-life-vest.webp", item: "Vestă de flotabilitate", materials: ["Nailon", "Spumă"], range: [159, 790], sizing: "wear" },
  { id: "costume-neopren", name: "Costume & Neopren", universeIds: ["marine"], image: "categories/marine-wetsuit.webp", item: "Costum de neopren", materials: ["Neopren"], range: [299, 1599], sizing: "wear" },
] satisfies Category[];

export function shopCategory(id: string): Category | undefined {
  return shopCategories.find((category) => category.id === id);
}

export const catalogueHeroImage = "hero/catalogue-hero.webp";

export const universeProfiles = {
  moto: { count: 120, brands: ["Airoh", "Shoei", "Klim", "Bell", "LS2", "HJC", "Schuberth", "REV’IT!", "Sidi", "Kriega", "Cardo", "Givi"], styles: ["Adventure", "Touring", "Street", "Off-road", "Sport"] },
  velo: { count: 100, brands: ["Garmin", "Castelli", "Shimano", "Evoc", "Lezyne", "Trek", "Giro", "Oakley", "Topeak"], styles: ["MTB", "Gravel", "Road", "E-Bike", "Urban"] },
  "atv-ssv": { count: 80, brands: ["Warn", "Klim", "Airoh", "Givi", "Rigid", "Maxxis", "Fox", "O’Neal"], styles: ["Trail", "Utility", "Sport", "Off-road"] },
  snow: { count: 60, brands: ["Airoh", "Klim", "FXR", "BCA", "Sena", "509", "Scott"], styles: ["Trail", "Mountain", "Utility"] },
  marine: { count: 60, brands: ["Sea-Doo", "Mares", "GoPro", "Ortlieb", "JL Audio", "Jobe", "Helly Hansen", "Gill"], styles: ["Jet Ski", "Ambarcațiuni", "Wake", "SUP"] },
} satisfies Record<UniverseId, { count: number; brands: string[]; styles: string[] }>;

export const brandSlug = (brand: string) => normalizeSearch(brand).replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
export const shopBrands = [...new Set([...Object.values(universeProfiles).flatMap(({ brands }) => brands), "Motul", "DID", "Brembo", "K&N", "EST BIKE Demo"])]
  .sort((a, b) => a.localeCompare(b, "ro")).map((name) => ({ id: brandSlug(name), name }));
export const findBrand = (id: string) => shopBrands.find((brand) => brand.id === id)?.name ?? id;

export const categoryImages: Partial<Record<UniverseId, Record<string, string>>> = {
  moto: { casti: "products/airoh-commander-2.webp", manusi: "products/kit-moto-adventure-glove.webp", imbracaminte: "products/revit-sand-4-h2o-hd.webp", incaltaminte: "products/sidi-adventure-2-hd.webp", bagaje: "products/kriega-r30-hd.webp" },
  velo: { casti: "categories/velo-casti.webp", imbracaminte: "products/castelli-endurance-jersey.webp", incaltaminte: "products/shimano-xc7.webp", manusi: "categories/velo-manusi.webp", ochelari: "categories/velo-ochelari.webp", rucsacuri: "products/evoc-trail-pro-16.webp", iluminare: "products/lezyne-pro-drive-1600.webp", accesorii: "products/garmin-edge-840.webp", "piese-consumabile": "categories/velo-piese.webp" },
  "atv-ssv": { casti: "categories/atv-casti.webp", ochelari: "categories/protectie-hd.webp", manusi: "categories/atv-manusi.webp", trolii: "products/warn-vrx-45.webp", bagaje: "products/givi-trekker-outback-58l.webp", iluminare: "products/rigid-sr-series-20.webp" },
  snow: { casti: "products/airoh-aviator-3-snow.webp", ochelari: "categories/snow-ochelari.webp", imbracaminte: "products/klim-ripsa-jacket.webp", incaltaminte: "products/fxr-x-cross-boa.webp", manusi: "categories/snow-manusi.webp", protectie: "categories/snow-protectie.webp", rucsacuri: "categories/snow-rucsacuri.webp", accesorii: "products/bca-tracker-4.webp", "piese-consumabile": "categories/snow-piese.webp" },
  marine: { "veste-salvare": "products/seadoo-motion-vest.webp", "costume-neopren": "products/mares-flexa-54.webp", imbracaminte: "categories/marine-clothing.webp", incaltaminte: "categories/marine-footwear.webp", manusi: "categories/marine-gloves.webp", ochelari: "categories/marine-glasses.webp", accesorii: "products/ortlieb-dry-bag-30l.webp", "piese-consumabile": "categories/marine-propeller.webp" },
};

export const fictionalVehicles: Record<UniverseId, { type: VehicleType; make: string; models: string[] }[]> = {
  moto: [{ type: "motocicletă", make: "Nordika", models: ["Trail 650", "Summit 900"] }],
  velo: [{ type: "bicicletă", make: "Vektor", models: ["Gravel 30", "Ridge 29"] }],
  "atv-ssv": [{ type: "ATV", make: "Terra Nova", models: ["Ridge 500", "Traverse 700"] }, { type: "SSV", make: "Terra Nova", models: ["Dune 900", "Dune 1000"] }],
  snow: [{ type: "snowmobil", make: "Polar Trail", models: ["Ridge 600", "Traverse 850"] }],
  marine: [{ type: "jet ski", make: "Blue Current", models: ["Wave 900", "Wave 1100"] }, { type: "ambarcațiune", make: "Blue Current", models: ["Lagoon 420", "Lagoon 500"] }],
};
