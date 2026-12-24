import type { UniverseId, VehicleType } from "../adventure";

export const servicePath = "/service";
export const garagePath = "/my-garage";

export const serviceSections = [
  { slug: "programare", title: "Programare service" },
  { slug: "piese-consumabile", title: "Piese & Consumabile" },
  { slug: "cerere-produs", title: "Cerere produs" },
  { slug: "compatibilitate", title: "Compatibilitate vehicul" },
  { slug: "outlet", title: "Outlet piese" },
  { slug: "feedback", title: "Feedback service" },
] as const;
export type ServiceSection = (typeof serviceSections)[number]["slug"];
export function serviceHref(section: ServiceSection, params: Record<string, string | undefined> = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => { if (value) query.set(key, value); });
  return servicePath + "/" + section + (query.size ? "?" + query : "");
}

type ServiceVehicle = VehicleType | "scuter" | "e-bike" | "alt";
export const serviceVehicles = [
  { value: "motocicletă", label: "Motocicletă", universe: "moto" },
  { value: "scuter", label: "Scuter", universe: "moto" },
  { value: "bicicletă", label: "Bicicletă", universe: "velo" },
  { value: "e-bike", label: "E-Bike", universe: "velo" },
  { value: "ATV", label: "ATV", universe: "atv-ssv" },
  { value: "SSV", label: "SSV / UTV", universe: "atv-ssv" },
  { value: "snowmobil", label: "Snowmobile", universe: "snow" },
  { value: "jet ski", label: "Jet Ski", universe: "marine" },
  { value: "ambarcațiune", label: "Ambarcațiune", universe: "marine" },
  { value: "alt", label: "Alt vehicul", universe: undefined },
] as const satisfies readonly { value: ServiceVehicle; label: string; universe: UniverseId | undefined }[];
export type ServiceVehicleType = (typeof serviceVehicles)[number]["value"];

export const serviceUniverses = {
  moto: { vehicle: "motocicletă", description: "Service & întreținere" },
  velo: { vehicle: "bicicletă", description: "Revizii și reglaje" },
  "atv-ssv": { vehicle: "ATV", description: "Întreținere și upgrade-uri" },
  snow: { vehicle: "snowmobil", description: "Pregătire sezonieră" },
  marine: { vehicle: "jet ski", description: "Service și mentenanță" },
} as const satisfies Record<UniverseId, { vehicle: ServiceVehicleType; description: string }>;

export const serviceCategories = [
  { id: "intretinere", title: "Întreținere periodică", description: "Schimburi ulei, filtre, verificări complete", image: "maintenance", icon: "oil" },
  { id: "frane", title: "Sistem de frânare", description: "Plăcuțe, discuri, lichid de frână", image: "brakes", icon: "disc" },
  { id: "suspensie", title: "Suspensie și rulare", description: "Revizii, reglaje, recondiționări", image: "suspension", icon: "suspension" },
  { id: "diagnoza", title: "Diagnoză și reparații", description: "Identificare probleme, reparații mecanice și electrice", image: "diagnostics", icon: "engine" },
  { id: "upgrade", title: "Upgrade-uri și personalizare", description: "Evacuări, protecții, accesorii, kituri", image: "upgrades", icon: "wrench" },
  { id: "sezonier", title: "Pregătire sezonieră", description: "Iarnă / vară, depozitare, verificări dedicate", image: "seasonal", icon: "snow" },
] as const;

export type ServiceCategoryId = (typeof serviceCategories)[number]["id"];
export const serviceCataloguePath = servicePath + "/servicii";
export const serviceCategoryHref = (id: ServiceCategoryId) => serviceCataloguePath + "/" + id;

export const serviceParts = ["piese-consumabile", "accesorii", "iluminare", "trolii", "anvelope", "suspensie"];
export const specialistParts = new Set(["piese-consumabile", "anvelope", "suspensie"]);

export const requiresFitCheck = (product: { categoryId: string; requiresFitCheck?: boolean }) => Boolean(product.requiresFitCheck) || specialistParts.has(product.categoryId);
