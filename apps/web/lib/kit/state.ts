import type { UniverseId } from "../adventure";
import { activities, budgetRanges, kitExperience, kitLevels, kitSeasons, kitTemplates, sizeLabels, validUniverse, type Experience, type KitSeason, type Level, type SizeType } from "./config";

export type KitChoice = { productId: string; variantId?: string; automatic?: true };
export type KitConfig = {
  version: 1; universe: UniverseId; activity: string; season: KitSeason; experience: Experience; budget: number;
  mode: "strict" | "target"; level: Level; sizes: Partial<Record<SizeType, string>>;
  owned: string[]; enabled: string[]; omitted: string[]; excluded: string[]; choices: Record<string, KitChoice>; vehicleId?: string; definitionId?: string; vehicleVariantId?: string;
  // Manual vehicle details are ephemeral; only an explicit preference is shared.
};
export type SavedKit = { id: string; name: string; config: KitConfig; total: number; updatedAt: string };
export const defaultConfig = (universe: UniverseId = "moto"): KitConfig => ({
  version: 1, universe, activity: activities[universe][0][0], season: universe === "snow" ? "iarna" : "vara",
  experience: "incepator", budget: budgetRanges[universe].initial * 100, mode: "target", level: "balanced",
  sizes: {}, owned: [], enabled: [], omitted: [], excluded: [], choices: {},
});
export const limitBudget = 5_000_000;
export const minBudget = 100;
export const kitId = (value: unknown): value is string => typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9-]{0,127}$/.test(value);
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export function validateKit(value: unknown, shared = false): KitConfig | undefined {
  const raw = record(value);
  if (raw.version !== 1 || !validUniverse(raw.universe)) return;
  const current = defaultConfig(raw.universe);
  const slots = new Set(kitTemplates[current.universe].map(({ id }) => id));
  const slotList = (values: unknown) => Array.isArray(values) ? [...new Set(values.filter((item): item is string => typeof item === "string" && slots.has(item)))] : [];
  const sizes = Object.fromEntries(Object.entries(record(raw.sizes)).filter(([key, value]) => Object.hasOwn(sizeLabels,key) && typeof value === "string" && /^(?:XS|S|M|L|XL|XXL|[3-5]\d|[SMLX]{1,3} \([5-6]\d–[5-6]\d cm\))$/.test(value)));
  const choices = Object.fromEntries(Object.entries(record(raw.choices)).flatMap(([key, value]) => {
    const choice = record(value);
    return (slots.has(key) || key === "origin") && kitId(choice.productId) && (choice.variantId === undefined || kitId(choice.variantId))
      ? [[key, { productId: choice.productId, variantId: choice.variantId, automatic: choice.automatic === true ? true as const : undefined }]] : [];
  }));
  return {
    ...current, activity: activities[current.universe].some(([id]) => id === raw.activity) ? raw.activity as string : current.activity,
    season: kitSeasons.some(([id]) => id === raw.season) ? raw.season as KitSeason : current.season,
    experience: kitExperience.some(([id]) => id === raw.experience) ? raw.experience as Experience : current.experience,
    level: kitLevels.some(([id]) => id === raw.level) ? raw.level as Level : current.level,
    budget: typeof raw.budget === "number" && Number.isSafeInteger(raw.budget) && raw.budget >= minBudget && raw.budget <= limitBudget ? raw.budget : current.budget,
    mode: raw.mode === "strict" ? "strict" : "target",
    sizes, owned: slotList(raw.owned), enabled: slotList(raw.enabled), omitted: slotList(raw.omitted),
    excluded: Array.isArray(raw.excluded) ? raw.excluded.filter(kitId).slice(0, 20) : [], choices,
    vehicleVariantId: kitId(raw.vehicleVariantId) ? raw.vehicleVariantId : undefined,
    definitionId: kitId(raw.definitionId) ? raw.definitionId : undefined,
    vehicleId: !shared && kitId(raw.vehicleId) ? raw.vehicleId : undefined,
  };
}
export const readShare = (value?: string) => {
  if (!value || value.length > 6000) return;
  try { return validateKit(JSON.parse(value), true); } catch { return undefined; }
};
export function toSharedQuery(config: KitConfig) {
  const sanitized = validateKit(config,true);
  return new URLSearchParams({ kit: JSON.stringify(sanitized), sursa: "shared_kit" });
}
export const entryPoints = ["homepage","equipment_navigation","universe_page","my_garage","product_detail","adventure_hub","customer_account","shared_kit","vehicle_discovery"] as const;
type Entry = typeof entryPoints[number];
export function trackKit(event: "opened" | "universe" | "activity" | "budget" | "generated" | "replaced" | "owned" | "alternative" | "compared" | "saved" | "reopened" | "shared" | "added" | "consultation" | "abandoned", universe: UniverseId, entry?: string) {
  const source = entryPoints.find((value: Entry) => value === entry);
  window.dispatchEvent(new CustomEvent("estbike:kit", { detail: { event, universe, source } }));
}
