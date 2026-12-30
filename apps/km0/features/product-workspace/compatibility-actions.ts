"use server";

import { ApiError } from "../../../../packages/api-client";
import type { paths } from "../../../../packages/contracts/api";
import { requireSession } from "../../lib/session";

const base = "/v1/staff/products/{id}/compatibility";
type Endpoint = paths[typeof base];
type Rules = paths["/v1/staff/products/{id}/compatibility/rules"];
type History = paths["/v1/staff/products/{id}/compatibility/history"];
export type FitmentQuery = NonNullable<Endpoint["get"]["parameters"]["query"]>;
import { registerCounts, type CountLoader } from "../../lib/register-counts";
export type FitmentPage = Endpoint["get"]["responses"][200]["content"]["application/json"] & { counts?:CountLoader };
export type FitmentRule = FitmentPage["items"][number];
export type FitmentChange = Rules["post"]["requestBody"]["content"]["application/json"];
export type FitmentSettings = Endpoint["patch"]["requestBody"]["content"]["application/json"];

function errorText(error: unknown) {
  if (!(error instanceof ApiError)) return "API-ul de compatibilitate nu răspunde. Încearcă din nou.";
  if (error.status === 403) return "Contul tău nu are permisiunea necesară.";
  if (error.message === "Archive active rules before choosing not applicable")
    return "Arhivează regulile active înainte de a alege „Nu se aplică”.";
  if (error.message === "Archive positive rules before choosing universal")
    return "Arhivează regulile de potrivire pozitivă înainte de a alege „Universală”.";
  if (error.message === "Compatibility rule changed or already exists")
    return "Regula există deja sau s-a modificat. Reîncarcă lista și deschide regula existentă.";
  if (error.status === 409) return "Configurația s-a schimbat între timp. Reîncarcă secțiunea și verifică datele.";
  if (error.status === 400) return "Verifică vehiculul, varianta produsului și sursa evaluării.";
  return "API-ul de compatibilitate nu a confirmat operațiunea. Încearcă din nou.";
}

export async function loadFitment(id: string, query: FitmentQuery) {
  const { api } = await requireSession();
  try {
    const page=await api.get(base, { params: { id }, query });
    return { ok: true as const, data: {...page,counts:registerCounts(page,"manufacturer verdict year scope archived")} };
  } catch (error) {
    return { ok: false as const, message: errorText(error) };
  }
}

export async function saveFitmentSettings(id: string, body: FitmentSettings) {
  const { api } = await requireSession();
  try {
    await api.patch(base, { params: { id }, body });
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: errorText(error) };
  }
}

export async function saveFitmentRule(id: string, body: FitmentChange) {
  const { api } = await requireSession();
  try {
    await api.post("/v1/staff/products/{id}/compatibility/rules", { params: { id }, body });
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: errorText(error) };
  }
}

export async function loadFitmentHistory(id: string, query: History["get"]["parameters"]["query"]) {
  const { api } = await requireSession();
  try {
    return { ok: true as const, data: await api.get("/v1/staff/products/{id}/compatibility/history", { params: { id }, query }) };
  } catch (error) {
    return { ok: false as const, message: errorText(error) };
  }
}
