import type { operations } from "../../../../packages/contracts/api";

type Body<T extends keyof operations> = operations[T] extends { requestBody: { content: { "application/json": infer V } } } ? V : never;
type Reply<T extends keyof operations, Code extends number = 200> = operations[T] extends { responses: Record<Code, { content: { "application/json": infer V } }> } ? V : never;

export type Campaign = Reply<"getPromotionCampaign">;
export type CampaignInput = Body<"createPromotionCampaign">;
export type CampaignState = Body<"changePromotionState">;
export type Target = CampaignInput["configuration"]["targets"][number];
export type CodeInput = Body<"createPromotionCode">;
export type Policy = Reply<"listPromotionPolicies">["items"][number];
export type PolicyInput = Body<"createPromotionPolicy">;
export type PolicyEdit = Body<"editPromotionPolicy">;
export type Partner = Reply<"listPromotionPartners">["items"][number];
export type PartnerInput = Body<"createPromotionPartner">;
export type SimulationInput = Body<"simulatePromotion">;
export type Simulation = Reply<"simulatePromotion">;
export type Report = Reply<"getPromotionCampaignReport">;
export type Query = Record<string, string | undefined>;

export const promotionPath = "/operatiuni/promotii";
export const statusNames = {
  draft: "Ciornă", scheduled: "Programată", active: "Activă", paused: "Suspendată", archived: "Arhivată", expired: "Expirată",
} satisfies Record<Campaign["effectiveStatus"], string>;

export const targetNames = { brand: "Marcă", category: "Categorie", product: "Produs", variant: "Variantă", customer: "Client" } satisfies Record<Target["kind"], string>;
export const partnerNames = {
  influencer: "Influencer", ambassador: "Ambasador", affiliate: "Afiliat", club: "Club", community: "Comunitate", commercial: "Partener comercial",
} satisfies Record<Partner["kind"], string>;

export const outcomeNames = {
  no_code: "Fără cod", accepted: "Cod aplicabil", invalid_code: "Cod necunoscut sau indisponibil",
  expired: "Perioada de valabilitate a expirat", not_started: "Perioada de valabilitate nu a început",
  unavailable: "Cod indisponibil", customer_not_eligible: "Clientul nu îndeplinește condițiile",
  no_eligible_products: "Coșul nu conține produse eligibile", minimum_not_reached: "Pragul minim nu a fost atins",
  limit_reached: "Limita de utilizare a fost atinsă", public_promotion_conflict: "Codul nu se cumulează cu o reducere publică",
  currency_mismatch: "Moneda codului diferă de moneda coșului",
} satisfies Record<Simulation["outcome"], string>;

export function promotionHref(query: Query = {}, path = promotionPath) {
  const params = new URLSearchParams(Object.entries(query).flatMap(([key, value]) => value ? [[key, value]] : []));
  return params.size ? path + "?" + params.toString() : path;
}

export function decimalMinor(value: string) {
  const [whole, fraction = ""] = value.trim().replace(",", ".").split(".");
  return /^\d{1,19}$/.test(whole) && /^\d{0,2}$/.test(fraction) && /^\d+[.,]?\d{0,2}$/.test(value.trim())
    ? (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))).toString() : undefined;
}

export function minorInput(value?: string) {
  if (!value) return "";
  return (BigInt(value) / 100n).toString() + "," + (BigInt(value) % 100n).toString().padStart(2, "0");
}

export function promotionMoney(value: string, currency: CampaignInput["configuration"]["currency"]) {
  const amount = BigInt(value);
  const formatter = new Intl.NumberFormat("ro-RO", { style: "currency", currency });
  return formatter.formatToParts(amount / 100n).map(part =>
    part.type === "fraction" ? (amount % 100n).toString().padStart(2, "0") : part.value).join("");
}

export function discountLabel(configuration: CampaignInput["configuration"]) {
  const discount = configuration.discount;
  return discount.type === "fixed" ? promotionMoney(discount.amountMinor, configuration.currency)
    : new Intl.NumberFormat("ro-RO", { style: "percent", maximumFractionDigits: 2 }).format(discount.basisPoints / 10_000);
}

const bucharest = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Bucharest", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3, hourCycle: "h23",
});

export function localDateInput(value?: string | null) {
  return value ? bucharest.format(new Date(value)).replace(" ", "T").replace(",", ".") : "";
}

export function bucharestInstant(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/.test(value)) return undefined;
  const wallClock = Date.parse(value + "Z");
  if (!Number.isFinite(wallClock)) return undefined;
  const canonical = new Date(wallClock).toISOString().slice(0, -1);
  if (!canonical.startsWith(value)) return undefined;
  const offsetAt = (time: number) => Date.parse(localDateInput(new Date(time).toISOString()) + "Z") - time;
  const offsets = new Set([offsetAt(wallClock - 86_400_000), offsetAt(wallClock + 86_400_000)]);
  const valid = [...offsets].map(offset => new Date(wallClock - offset).toISOString())
    .filter(instant => localDateInput(instant) === canonical);
  return valid.length === 1 ? valid[0] : undefined;
}
