import type { Workspace } from "./types";

export type InventoryData = NonNullable<Workspace["inventory"]>;
export type Warehouse = InventoryData["locations"][number];

const number = new Intl.NumberFormat("ro-RO");

export function units(value: string | number | bigint | null | undefined) {
  return value === undefined || value === null ? "—" : number.format(BigInt(value)) + " buc.";
}

export const capabilities: Record<string, string> = {
  warehouse: "Depozit",
  retail: "Magazin",
  showroom: "Showroom",
  workshop: "Atelier",
  collection: "Punct de colectare",
};
