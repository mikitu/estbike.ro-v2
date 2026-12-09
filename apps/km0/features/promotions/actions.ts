"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import { hasAllPermissions } from "../../lib/access";
import type { MutationResult } from "../../lib/mutation";
import { reference } from "../../lib/presentation";
import { requireSession } from "../../lib/session";
import { bucharestInstant, decimalMinor, partnerNames, promotionHref, promotionPath, targetNames, type CampaignInput, type CampaignState,
  type CodeInput, type PartnerInput, type PolicyEdit, type PolicyInput, type Simulation, type SimulationInput, type Target } from "./model";

class FormIssue extends Error {}
const field = (form: FormData, key: string) => String(form.get(key) ?? "").trim() || undefined;
const flag = (form: FormData, key: string) => form.get(key) === "1";
function optionalId(form: FormData, key: string) {
  const value = field(form, key);
  if (value && !reference(value)) throw new FormIssue("Alege o înregistrare din selector.");
  return value;
}
function count(form: FormData, key: string, maximum = 1_000_000_000) {
  const value = field(form, key);
  if (!value) return undefined;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > maximum) {
    throw new FormIssue("Completează limitele și cantitățile cu numere întregi pozitive.");
  }
  return Number(value);
}
function amount(form: FormData, key: string) {
  const value = field(form, key);
  if (!value) return undefined;
  const minor = decimalMinor(value);
  if (minor === undefined) throw new FormIssue("Completează sumele cu cel mult două zecimale.");
  return minor;
}
function percentage(form: FormData, key: string) {
  const minor = amount(form, key);
  if (minor !== undefined && Number(minor) > 10_000) throw new FormIssue("Procentul trebuie să fie între 0 și 100.");
  return minor === undefined ? undefined : Number(minor);
}
function windowFor(form: FormData) {
  const convert = (name: string) => {
    const value = field(form, name);
    if (!value) return undefined;
    const instant = bucharestInstant(value);
    if (!instant) throw new FormIssue("Alege o dată și o oră validă în fusul Europe/Bucharest, în afara intervalului de schimbare a orei.");
    return instant;
  };
  const startsAt = convert("startsAt");
  const endsAt = convert("endsAt");
  if (startsAt && endsAt && Date.parse(startsAt) >= Date.parse(endsAt)) throw new FormIssue("Sfârșitul trebuie să fie după început.");
  return { startsAt, endsAt };
}
function currency(form: FormData): CampaignInput["configuration"]["currency"] {
  return field(form, "currency") === "EUR" ? "EUR" : "RON";
}
function readTargets(form: FormData): Target[] {
  const targets = form.getAll("targetRow").map(row => {
    const prefix = "target-" + row + "-";
    const kind = field(form, prefix + "kind") as Target["kind"] | undefined;
    const id = optionalId(form, prefix + "id");
    const mode = field(form, prefix + "mode");
    if (!kind || !Object.hasOwn(targetNames, kind) || !id || (mode !== "include" && mode !== "exclude")) {
      throw new FormIssue("Completează sau elimină fiecare regulă de eligibilitate.");
    }
    return { kind, id, mode, descendants: kind === "category" && flag(form, prefix + "descendants") || undefined } satisfies Target;
  });
  if (targets.length > 200 || new Set(targets.map(rule => [rule.kind, rule.id, rule.mode].join(":"))).size !== targets.length) {
    throw new FormIssue("Verifică regulile de eligibilitate duplicate și limita de 200 de reguli.");
  }
  return targets;
}
function campaignInput(form: FormData): CampaignInput {
  const name = field(form, "name");
  if (!name) throw new FormIssue("Introdu denumirea campaniei.");
  const type = field(form, "discountType");
  const value = type === "fixed" ? amount(form, "fixed") : percentage(form, "percentage");
  if (!value || value === "0") throw new FormIssue("Completează valoarea pozitivă a reducerii selectate.");
  const maximumDiscountMinor = amount(form, "maximumDiscount");
  if (maximumDiscountMinor === "0") throw new FormIssue("Plafonul reducerii trebuie să fie pozitiv sau lăsat liber.");
  return { name, configuration: {
    ...windowFor(form), currency: currency(form),
    discount: typeof value === "string" ? { type: "fixed", amountMinor: value } : { type: "percentage", basisPoints: value },
    publicDescription: field(form, "publicDescription"), internalDescription: field(form, "internalDescription"),
    commercialApprovalReference: field(form, "approvalReference"), maximumDiscountMinor,
    minimumBasketMinor: amount(form, "minimumBasket"), minimumEligibleMinor: amount(form, "minimumEligible"),
    minimumEligibleQuantity: count(form, "minimumQuantity"), maxRedemptions: count(form, "maxRedemptions") ?? null,
    perCustomer: count(form, "perCustomer"), customerMode: flag(form, "verified") ? "verified" : "any",
    allowPublicPromotion: flag(form, "allowPublicPromotion"), targets: readTargets(form),
  } };
}

function failure(error: unknown, conflict = "Înregistrarea s-a schimbat sau acțiunea este incompatibilă cu starea curentă. Reîncarcă și verifică datele.") {
  if (error instanceof FormIssue) return error.message;
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return "Contul tău nu are permisiunea necesară.";
    if (error.status === 400 || error.status === 422) return "Datele au fost refuzate. Verifică valorile și legăturile selectate.";
    if (error.status === 404) return "Înregistrarea nu mai este disponibilă.";
    if (error.status === 409) return conflict;
  }
  return "Operațiunea nu a putut fi finalizată. Încearcă din nou.";
}

export async function saveCampaign(id: string | undefined, version: number | undefined, _state: MutationResult, form: FormData): Promise<MutationResult> {
  const { api, principal } = await requireSession();
  if (!hasAllPermissions(principal, ["promotions.manage"])) return { message: "Contul tău nu are permisiunea necesară." };
  let campaignId: string;
  try {
    const body = campaignInput(form);
    campaignId = id && version
      ? (await api.patch("/v1/staff/promotions/campaigns/{id}", { params: { id }, body: { ...body, expectedVersion: version } })).id
      : (await api.post("/v1/staff/promotions/campaigns", { body })).id;
  } catch (error) { return { message: failure(error) }; }
  revalidatePath(promotionPath);
  redirect(promotionHref({ view: "campanii", campaign: campaignId, saved: "1" }));
}

export async function updateCampaignState(id: string, version: number, state: CampaignState["state"]): Promise<MutationResult> {
  const { api, principal } = await requireSession();
  const grant = state === "paused" ? "promotions.pause" : state === "archived" ? "promotions.archive" : "promotions.approve";
  if (!hasAllPermissions(principal, [grant])) return { message: "Contul tău nu are permisiunea necesară." };
  try {
    await api.patch("/v1/staff/promotions/campaigns/{id}/state", { params: { id }, body: { state, expectedVersion: version } });
  } catch (error) {
    return { message: failure(error, "Verifică versiunea, starea și, pentru activare, perioada și referința de aprobare.") };
  }
  revalidatePath(promotionPath);
  redirect(promotionHref({ view: "campanii", campaign: id, saved: "1" }));
}

export async function saveCode(id: string, _previous: MutationResult, form: FormData): Promise<MutationResult> {
  const { api, principal } = await requireSession();
  if (!hasAllPermissions(principal, ["promotions.codes"])) return { message: "Contul tău nu are permisiunea necesară." };
  try {
    const body: CodeInput = { ...windowFor(form), code: field(form, "code"), customerId: optionalId(form, "customerId"),
      partnerId: optionalId(form, "partnerId"), maxRedemptions: count(form, "maxRedemptions") ?? null, perCustomer: count(form, "perCustomer") };
    if (body.code && (body.customerId || body.maxRedemptions === 1)) throw new FormIssue("Lasă codul liber pentru generare automată la ofertele personale sau de unică folosință.");
    const created = await api.post("/v1/staff/promotions/campaigns/{id}/codes", { params: { id }, body });
    revalidatePath(promotionPath);
    return { message: "Codul a fost creat. Copiază-l acum. După ce închizi formularul, codul va fi afișat mascat.", references: { "Cod de reducere": created.code } };
  } catch (error) { return { message: failure(error, "Codul există deja sau campania este arhivată.") }; }
}

export async function toggleCode(id: string, codeId: string, active: boolean): Promise<MutationResult> {
  const { api, principal } = await requireSession();
  if (!hasAllPermissions(principal, ["promotions.codes"])) return { message: "Contul tău nu are permisiunea necesară." };
  try { await api.patch("/v1/staff/promotions/campaigns/{id}/codes/{codeId}", { params: { id, codeId }, body: { active } }); }
  catch (error) { return { message: failure(error) }; }
  revalidatePath(promotionPath);
  redirect(promotionHref({ view: "coduri", campaign: id, saved: "1" }));
}

export async function savePolicy(id: string | undefined, version: number | undefined, _previous: MutationResult, form: FormData): Promise<MutationResult> {
  const { api, principal } = await requireSession();
  if (!hasAllPermissions(principal, ["promotions.policies", "promotions.margin"])) return { message: "Contul tău nu are permisiunea necesară." };
  try {
    const approvalReference = field(form, "approvalReference");
    if (!approvalReference) throw new FormIssue("Introdu referința aprobării comerciale.");
    const configuration: Omit<PolicyEdit, "expectedVersion"> = {
      ...windowFor(form), approvalReference, allowCode: flag(form, "allowCode"), allowPublicPromotion: flag(form, "allowPublicPromotion"),
      maximumBasisPoints: percentage(form, "maximum"), minimumGrossMarginBasisPoints: percentage(form, "minimumMargin"),
    };
    if (id && version) await api.patch("/v1/staff/promotions/policies/{id}", { params: { id }, body: { ...configuration, expectedVersion: version } });
    else {
      const scope = field(form, "scope");
      const targetId = optionalId(form, "scopeTarget");
      if ((scope !== "brand" && scope !== "product" && scope !== "variant") || !targetId) throw new FormIssue("Alege entitatea căreia i se aplică politica.");
      const body: PolicyInput = { ...configuration, scope, targetId };
      await api.post("/v1/staff/promotions/policies", { body });
    }
  } catch (error) { return { message: failure(error) }; }
  revalidatePath(promotionPath);
  redirect(promotionHref({ view: "politici", saved: "1" }));
}

export async function savePartner(_previous: MutationResult, form: FormData): Promise<MutationResult> {
  const { api, principal } = await requireSession();
  if (!hasAllPermissions(principal, ["promotions.partners"])) return { message: "Contul tău nu are permisiunea necesară." };
  try {
    const name = field(form, "name");
    const kind = field(form, "kind") as PartnerInput["kind"] | undefined;
    if (!name || !kind || !Object.hasOwn(partnerNames, kind)) throw new FormIssue("Completează numele și tipul partenerului.");
    await api.post("/v1/staff/promotions/partners", { body: { name, kind } });
  } catch (error) { return { message: failure(error) }; }
  revalidatePath(promotionPath);
  redirect(promotionHref({ view: "performanta", report: "parteneri", saved: "1" }));
}

export type SimulationState = { message?: string; result?: Simulation; labels?: Record<string, string> };
export async function runSimulation(_previous: SimulationState, form: FormData): Promise<SimulationState> {
  const { api, principal } = await requireSession();
  if (!hasAllPermissions(principal, ["promotions.simulate"])) return { message: "Contul tău nu are permisiunea necesară." };
  try {
    const code = field(form, "code");
    const labels: Record<string, string> = {};
    const lines = form.getAll("simulationRow").map(row => {
      const prefix = "line-" + row + "-";
      const variantId = optionalId(form, prefix + "variant");
      const quantity = count(form, prefix + "quantity", 999);
      if (!variantId || !quantity) throw new FormIssue("Alege varianta și cantitatea pentru fiecare linie.");
      const label = field(form, prefix + "variantLabel");
      if (label) labels[variantId] = label.slice(0, 200);
      return { variantId, quantity };
    });
    if (!code || !lines.length || new Set(lines.map(line => line.variantId)).size !== lines.length) {
      throw new FormIssue("Introdu codul și adaugă fiecare variantă o singură dată.");
    }
    const body: SimulationInput = { code, lines, currency: currency(form), customerId: optionalId(form, "customerId") };
    return { result: await api.post("/v1/staff/promotions/simulate", { body }), labels };
  } catch (error) { return { message: failure(error) }; }
}
