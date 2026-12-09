import type { components } from "../../../../packages/contracts/api";
export type Product = components["schemas"]["ProductDetail"];
export type Workspace = components["schemas"]["ProductWorkspace"];
export type Card = components["schemas"]["RelationshipCard"];
export type Media = Workspace["media"][number];
export type Directory = { id: string; name: string };
export type { Tab } from "./navigation";
export const money = (minor: string | null) =>
  minor === null
    ? "Neînregistrat"
    : new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(Number(minor) / 100);
export const universes = {
  moto: "Moto",
  velo: "Velo",
  "atv-ssv": "ATV & SSV",
  marine: "Marine",
  snow: "Snow",
} as const;
export const availability = {
  "in-stock": "În stoc",
  limited: "Stoc limitat",
  preorder: "Precomandă",
  unavailable: "Indisponibil",
};
export function imageUrl(file: string, website: string) {
  return file.startsWith("managed/")
    ? "/product-media/" + encodeURIComponent(file.slice(8))
    : website + "/assets/" + file.split("/").map(encodeURIComponent).join("/");
}
export function move<T>(list: T[], i: number, direction: number) {
  const next = [...list];
  const j = i + direction;
  if (j < 0 || j >= list.length) return list;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
