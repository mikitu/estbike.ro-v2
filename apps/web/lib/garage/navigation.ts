import { garagePath } from "../service/config";

export const garagePages = {
  vehicule: "Vehiculele mele", programari: "Programări service", mentenanta: "Mentenanță & alerte",
  "istoric-service": "Istoric service", documente: "Documente", compatibilitate: "Compatibilitate", oferte: "Oferte pentru tine",
} as const;
export type GaragePage = keyof typeof garagePages;
export type GarageRoute = { section: GaragePage; view?: "add" | "edit" | "vehicle"; id?: string };

export const garageHref = (section: string, id?: string) => section ? garagePath + "/" + section + (id ? "?vehicul=" + encodeURIComponent(id) : "") : garagePath;
