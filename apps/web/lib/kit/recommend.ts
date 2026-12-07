import type { VehicleSnapshot } from "../service/requests";
import { requiresFitCheck } from "../service/config";
import { evaluateCompatibility } from "../shop/compatibility";
import { catalogueRepository } from "../shop/repository";
import { normalizeSearch, type ShopProduct, type ShopVariant } from "../shop/types";
import { activities, approximateTolerance, kitRules, kitTemplates, type Slot } from "./config";
import type { KitChoice, KitConfig } from "./state";

export type Candidate = {
  product: ShopProduct; variants: ShopVariant[]; quote?: ShopVariant; price: number; available: boolean;
  score: number; reasons: string[]; fit: ReturnType<typeof evaluateCompatibility> | undefined;
};
export type KitItem = { slot: Slot; candidate?: Candidate; variant?: ShopVariant; owned: boolean; manual: boolean; issue?: string };
const stock = (item: ShopProduct | ShopVariant) => item.stockQuantity > 0 && item.availability !== "unavailable" && item.availability !== "preorder";
const normalize = (values: readonly string[]) => normalizeSearch(values.join(" "));
export function kitSlots(config: KitConfig): Slot[] {
  const slots: Slot[] = kitTemplates[config.universe];
  const origin = config.choices.origin && catalogueRepository.getById(config.choices.origin.productId);
  return config.choices.origin ? [...slots, {id:"origin",label:"Produs de pornire",category:origin?.categoryId ?? "",quantity:1,weight:1}] : slots;
}
function matchesSlot(slot: Slot, product: ShopProduct) {
  if (slot.productIds && !slot.productIds.includes(product.id)) return false;
  if (slot.productKind === "trousers") return product.subcategoryId === "pantaloni";
  return slot.productKind !== "upper" || product.subcategoryId !== "pantaloni";
}
export function sourceSlot(config: KitConfig, product: ShopProduct) {
  return kitTemplates[config.universe].find(slot => slot.category === product.categoryId && matchesSlot(slot,product))?.id ?? "origin";
}

export function candidatesFor(slot: Slot, config: KitConfig, vehicle?: VehicleSnapshot): Candidate[] {
  const size = slot.size ? config.sizes[slot.size] : undefined;
  const activity = activities[config.universe].find(([id]) => id === config.activity)?.[1] ?? config.activity;
  return catalogueRepository.all().filter(product => product.categoryId === slot.category
    && product.universeIds.includes(config.universe) && matchesSlot(slot,product)).map(product => {
    const variants = product.variants.filter(item => stock(item) && (!size || item.size === size))
      .sort((a,b) => a.price - b.price || a.id.localeCompare(b.id));
    const quote = variants[0];
    const available = product.variants.length ? variants.length > 0 : stock(product);
    const searchable = normalize([...Object.values(product.attributes).flat(), product.name]);
    const activityMatch = searchable.includes(normalizeSearch(activity)) || (config.activity === "adventure" && searchable.includes("adventure"));
    const seasonMatch = kitRules.seasonTerms[config.season].some(term => searchable.includes(term));
    const fit = slot.fit || requiresFitCheck(product) ? evaluateCompatibility(vehicle,product.compatibility,true) : undefined;
    const reasons = [
      activityMatch ? "Stil sau utilizare în catalog" : "",
      seasonMatch ? "Caracteristică sezonieră din catalogul demo" : "",
      size && available ? "Mărime disponibilă" : "",
      fit?.status === "verified" ? fit.label : "",
    ].filter(Boolean);
    const relevance = Number(activityMatch) * kitRules.activityWeight + Number(seasonMatch) * kitRules.seasonWeight;
    const featureWeight = config.level === "premium" ? kitRules.featureWeight * Object.keys(product.specifications).length : 0;
    const preferredWeight = Number(kitRules.preferred.includes(product.slug)) * kitRules.selectedDemoWeight;
    const seedWeight = config.level === "balanced" ? preferredWeight : preferredWeight / 2;
    const verifiedWeight = fit?.status === "verified" ? kitRules.verifiedWeight : 0;
    const availableWeight = available && (quote ?? product).availability === "in-stock" ? kitRules.stockWeight : 0;
    const complexityWeight = config.experience === "incepator" && product.variants.length <= 10 ? 2 : 0;
    const price = quote?.price ?? product.price;
    const premiumFeatures = config.level === "premium" && product.isFeatured ? 11 : 0;
    return { product, variants, quote, price, available, fit, reasons, score: (relevance + featureWeight + seedWeight + verifiedWeight + availableWeight + complexityWeight + premiumFeatures) * slot.weight };
  }).sort((a,b) => {
    if (config.level === "budget") return a.price - b.price || b.score - a.score || a.product.slug.localeCompare(b.product.slug);
    return b.score - a.score || a.price - b.price || a.product.slug.localeCompare(b.product.slug);
  });
}

export const itemPrice = (item: KitItem) => item.owned ? 0 : (item.variant?.price ?? item.candidate?.price ?? 0) * item.slot.quantity;
export const itemName = (item: KitItem) => item.owned ? "Deja în echipamentul tău" : item.candidate?.product.name ?? "Fără produs";
const autoEligible = (item: Candidate) => item.available && (!item.fit || item.fit.status === "verified") && !(item.fit?.verified?.requiredProductIds?.length);

function manualItem(slot: Slot, choice: KitChoice, candidates: Candidate[]): KitItem {
  const candidate = candidates.find(item => item.product.id === choice.productId);
  const variant = candidate?.variants.find(item => item.id === choice.variantId);
  let issue;
  if (!candidate) issue = "Produsul nu mai este disponibil pentru acest slot.";
  else if (!candidate.available) issue = "Produsul sau mărimea selectată este indisponibilă.";
  else if (choice.variantId && !variant) issue = "Varianta salvată sau aleasă nu mai este disponibilă.";
  else if (candidate.fit && candidate.fit.status !== "verified") issue = candidate.fit.label;
  else if (candidate.fit?.verified?.requiredProductIds?.length) issue = "Verifică piesele necesare pentru montaj.";
  return { slot, candidate, variant, owned:false, manual:true, issue };
}

type Combination = { cost: number; score: number; picks: Candidate[] };
// Keep the cheapest path at each score. A path with both higher cost
// and lower relevance cannot improve a later combination.
function optimal(groups: { slot: Slot; options: Candidate[] }[], limit: number, budgetKit: boolean): Candidate[] {
  const cheapest = groups.map(({ options }) => options.reduce((best, item) => item.price < best.price ? item : best));
  const minimum = groups.reduce((total, { slot }, index) => total + cheapest[index].price * slot.quantity, 0);
  if (budgetKit || minimum > limit) return cheapest;
  let frontier: Combination[] = [{ cost:0, score:0, picks:[] }];
  for (const { slot, options } of groups) {
    const byCost = new Map<number, Combination>();
    for (const plan of frontier) for (const pick of options) {
      const cost = plan.cost + pick.price * slot.quantity;
      const score = plan.score + pick.score;
      if (cost <= limit && (byCost.get(cost)?.score ?? -1) < score) byCost.set(cost,{ cost, score, picks:[...plan.picks,pick] });
    }
    let scoreSoFar = -1;
    frontier = [...byCost.values()].sort((a,b) => a.cost - b.cost).filter(item => {
      if (item.score <= scoreSoFar) return false;
      scoreSoFar = item.score;
      return true;
    });
  }
  return frontier.at(-1)?.picks ?? cheapest;
}

export function calculateKit(config: KitConfig, vehicle?: VehicleSnapshot) {
  const display = kitSlots(config);
  const autoSlots: { slot: Slot; options: Candidate[] }[] = [];
  const selected = new Map<string, KitItem>();
  const optional: { slot: Slot; options: Candidate[] }[] = [];
  const locked = new Set(Object.entries(config.choices).filter(([key]) => !config.owned.includes(key)).map(([, choice]) => choice.productId));
  const limit = config.mode === "strict" ? config.budget : Math.round(config.budget * (1 + approximateTolerance));
  for (const slot of display) {
    const choice = config.choices[slot.id];
    if (config.owned.includes(slot.id)) {
      selected.set(slot.id,{slot,owned:true,manual:false});
      continue;
    }
    const automaticallyOptional = config.level !== "budget" && !config.omitted.includes(slot.id) && (
      (kitRules.optionalActivity[config.activity]?.includes(slot.id) && config.experience !== "incepator") ||
      kitRules.optionalSeason[config.season].includes(slot.id)
    );
    if (!slot.required && !choice && !config.enabled.includes(slot.id) && !automaticallyOptional) continue;
    const options = candidatesFor(slot,config,vehicle);
    if (choice) {
      selected.set(slot.id,manualItem(slot,choice,options));
      continue;
    }
    const eligible = options.filter(item => autoEligible(item) && !locked.has(item.product.id) && !config.excluded.includes(item.product.id));
    if (slot.required && eligible.length) autoSlots.push({slot,options:eligible});
    else if (!slot.required && eligible.length) optional.push({slot,options:eligible});
    else if (slot.required || config.enabled.includes(slot.id)) selected.set(slot.id,{slot,owned:false,manual:false,issue: slot.fit ? "Pentru această piesă este necesară verificarea compatibilității." : "Niciun produs disponibil pentru selecția curentă."});
  }
  const base = [...selected.values()].reduce((sum,item) => sum + itemPrice(item),0);
  const picks = optimal(autoSlots,limit - base,config.level === "budget");
  let total = base;
  autoSlots.forEach(({slot},index) => {
    const item = {slot,candidate:picks[index],owned:false,manual:false};
    selected.set(slot.id,item);
    total += itemPrice(item);
  });
  for (const {slot,options} of optional) {
    const candidate = options.find(item => total + item.price * slot.quantity <= limit);
    if (candidate) {
      const item = {slot,candidate,owned:false,manual:false};
      selected.set(slot.id,item);
      total += itemPrice(item);
    } else if (config.enabled.includes(slot.id)) selected.set(slot.id,{slot,owned:false,manual:false,issue:"Opțiunea nu încape în bugetul curent."});
  }
  const items = display.flatMap(slot => { const item = selected.get(slot.id); return item ? [item] : []; });
  const missing = items.filter(item => item.slot.required && !item.owned && (!item.candidate?.available || Boolean(item.issue)));
  const included = items.filter(item => !item.owned && item.candidate);
  return { items, included, missing, total, difference: total - config.budget, limit, aboveLimit: total > limit };
}

export function kitBasketError(kit: ReturnType<typeof calculateKit>, config: KitConfig): string | undefined {
  if (kit.missing.length) return "Completează toate sloturile obligatorii înainte de a adăuga kit-ul.";
  if (config.mode === "strict" && kit.aboveLimit) return "Kit-ul depășește bugetul maxim. Ajustează bugetul sau selecția.";
  if (!kit.included.length) return "Adaugă cel puțin un produs în configurație.";
  const issue = kit.items.find(item => item.issue && (item.candidate || item.manual || item.slot.required));
  if (issue) return issue.slot.label + " · " + issue.issue;
}
