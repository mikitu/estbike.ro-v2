import { adventureSeasons, universes, type UniverseId } from "../adventure";

export const kitPath = "/build-your-kit";
export const savedKitsPath = kitPath + "/salvate";
export const kitSeasons = [...adventureSeasons.map(({ slug, title }) => [slug, title] as const), ["tot-anul", "Tot anul"]] as const;
export const kitExperience = [["incepator", "Începător"], ["intermediar", "Intermediar"], ["avansat", "Avansat"]] as const;
export const activities = {
  moto: [["adventure", "Adventure Touring"], ["touring", "Touring"], ["street", "Street"], ["sport", "Sport"], ["off-road", "Off-road"], ["urban", "Urban"]],
  velo: [["mtb", "MTB"], ["road", "Road"], ["gravel", "Gravel"], ["e-bike", "E-Bike"], ["bikepacking", "Bikepacking"], ["touring", "Touring"], ["urban", "Urban"], ["recreational", "Recreational"]],
  "atv-ssv": [["recreational", "Recreațional"], ["touring", "Touring"], ["utility", "Utility"], ["sport", "Sport"], ["off-road", "Off-road"]],
  snow: [["trail", "Trail"], ["mountain", "Mountain"], ["utility", "Utility"], ["expeditie", "Expediție"]],
  marine: [["jet-ski", "Jet Ski"], ["boating", "Recreational Boating"], ["wakeboard", "Wakeboard"], ["watersports", "Watersports"], ["sup", "SUP"]],
} as const satisfies Record<UniverseId, readonly (readonly [string, string])[]>;
export const budgetRanges = {
  moto: { min: 2000, max: 10000, initial: 5000 },
  velo: { min: 500, max: 5000, initial: 2500 },
  "atv-ssv": { min: 1000, max: 8000, initial: 3500 },
  snow: { min: 1500, max: 12000, initial: 5000 },
  marine: { min: 400, max: 6000, initial: 2500 },
} satisfies Record<UniverseId, { min: number; max: number; initial: number }>;
export const approximateTolerance = 0.10;
export const kitLevels = [["premium", "Echipare Premium"], ["balanced", "Echipare Balanced"], ["budget", "Echipare Budget"]] as const;
export type Level = typeof kitLevels[number][0];
export type KitSeason = typeof kitSeasons[number][0];
export type Experience = typeof kitExperience[number][0];
export const sizeLabels = { helmet: "Cască", jacket: "Geacă", trousers: "Pantaloni", gloves: "Mănuși", footwear: "Încălțăminte" } as const;
export type SizeType = keyof typeof sizeLabels;

export type Slot = { id: string; label: string; category: string; size?: SizeType; required?: boolean; fit?: boolean; productKind?: "upper" | "trousers"; productIds?: readonly string[]; quantity: number; weight: number };
const slot = (id: string, label: string, category: string, options: Omit<Slot, "id" | "label" | "category" | "quantity" | "weight"> = {}): Slot => ({ id, label, category, quantity: 1, weight: 1, ...options });
const helmet = slot("helmet","Cască","casti",{required:true,size:"helmet"});
const jacket = slot("jacket","Geacă","imbracaminte",{required:true,size:"jacket",productKind:"upper"});
const gloves = slot("gloves","Mănuși","manusi",{required:true,size:"gloves"});
const boots = slot("footwear","Încălțăminte","incaltaminte",{required:true,size:"footwear"});
const goggles = slot("goggles","Ochelari","ochelari",{required:true});
const protection = slot("protection","Protecții suplimentare","protectie");
const clothing = { ...jacket, label: "Îmbrăcăminte tehnică" };
export const kitTemplates = {
  moto: [helmet, jacket, slot("trousers","Pantaloni","imbracaminte",{required:true,size:"trousers",productKind:"trousers"}), gloves, {...boots,label:"Cizme"}, protection, slot("intercom","Sistem de comunicație","accesorii",{productIds:["cardo-packtalk-edge"]}),slot("luggage","Bagaje","bagaje",{fit:true})],
  velo: [helmet, gloves, boots, clothing, {...goggles,required:false}, slot("backpack","Rucsac","rucsacuri"), slot("light","Iluminare","iluminare"), slot("maintenance","Kit de întreținere","piese-consumabile",{fit:true})],
  "atv-ssv": [helmet, goggles, jacket, gloves, boots, slot("winch","Troliu","trolii",{fit:true}),slot("parts","Accesorii vehicul","accesorii",{fit:true})],
  snow: [helmet, goggles, {...jacket,label:"Îmbrăcăminte pentru zăpadă"}, gloves, boots, protection, slot("heat","Accesorii de încălzire","incalzire")],
  marine: [slot("flotation","Echipament de flotabilitate","veste-salvare",{required:true,size:"jacket"}),slot("wetsuit","Neopren","costume-neopren",{required:true,size:"trousers"}),{...boots,label:"Încălțăminte pentru apă"}, {...gloves,required:false},{...goggles,required:false},slot("drybag","Geantă impermeabilă","accesorii",{productIds:["ortlieb-dry-bag-30l"]})],
} satisfies Record<UniverseId, Slot[]>;

export const kitRules = {
  activityWeight: 9, seasonWeight: 13, featureWeight: 4, selectedDemoWeight: 24, stockWeight: 3, verifiedWeight: 20,
  seasonTerms: {
    vara: ["ventilatie", "respirabil", "plasa"], iarna: ["izolatie", "termic", "incalzire"],
    primavara: ["impermeabil", "membrana", "h2o", "gore-tex"], toamna: ["impermeabil", "membrana", "h2o", "gore-tex"], "tot-anul": [],
  } satisfies Record<KitSeason, string[]>,
  preferred: ["airoh-commander-2", "shoei-hornet-adv", "revit-sand-4-h2o", "moto-touring-trousers", "sidi-adventure-2", "castelli-endurance-jersey",
    "shimano-xc7", "klim-dakar-pro", "airoh-aviator-3-snow", "klim-ripsa-jacket", "fxr-x-cross-boa", "seadoo-motion-vest", "mares-flexa-54"],
  optionalActivity: { bikepacking: ["backpack", "light", "maintenance"], mtb: ["goggles"], road: ["light"], gravel: ["backpack"], touring: ["backpack", "light", "maintenance"], "e-bike": ["light"], utility: ["winch"], wakeboard: ["gloves"], sup: ["drybag"] } as Record<string, string[]>,
  optionalSeason: { iarna: ["heat"], toamna: ["light"], primavara: [], vara: [], "tot-anul": [] } as Record<KitSeason, readonly string[]>,
};
export function kitHref(params: { marca?:string; univers?: UniverseId; activitate?: string; sezon?: string; vehicleId?: string; vehicleDefinitionId?: string; vehicleVariantId?: string; productId?: string; variantId?: string; sursa?: string; articol?: string; categorie?: string; scop?: "trusa-pana"; montaj?: "camera"|"tubeless" } = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  return kitPath + (query.size ? "?" + query : "");
}
export const validUniverse = (value: unknown): value is UniverseId => universes.some(item => item.slug === value);
export const equipmentKitCategories = new Set(Object.values(kitTemplates).flat().map(item => item.category));
