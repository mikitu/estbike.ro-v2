"use server";

import { revalidatePath } from "next/cache";
import { ApiError } from "../../../../packages/api-client";
import type { operations } from "../../../../packages/contracts/api";
import { requireSession } from "../../lib/session";
import type { BulkInput, ExportInput, Preferences } from "./contracts";

function failure(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 403) return { ok: false as const, message: "Contul tău nu are permisiunea pentru această acțiune." };
    if (error.status === 409) return { ok: false as const, message: "Datele s-au modificat sau identificatorul este deja asociat. Verifică informațiile și încearcă din nou." };
    if (error.status === 400) return { ok: false as const, message: "Verifică valorile introduse. API-ul a respins cererea." };
    if (error.status === 404) return { ok: false as const, message: "Înregistrarea nu mai este disponibilă." };
  }
  return { ok: false as const, message: "Operațiunea nu a putut fi confirmată de API." };
}

export async function exportCatalogue(body: ExportInput) {
  const { api } = await requireSession();
  try { return { ok: true as const, data: await api.post("/v1/staff/catalogue/export", { body }) }; }
  catch (error) { return failure(error); }
}

export async function previewCatalogueBulk(body: BulkInput) {
  const { api } = await requireSession();
  try { return { ok: true as const, data: await api.post("/v1/staff/catalogue/bulk-preview", { body }) }; }
  catch (error) { return failure(error); }
}

export async function executeCatalogueBulk(body: BulkInput & { requestId: string }) {
  const { api } = await requireSession();
  try {
    const data = await api.post("/v1/staff/catalogue/bulk", { body });
    revalidatePath("/operatiuni/[[...slug]]", "page");
    return { ok: true as const, data };
  } catch (error) { return failure(error); }
}

export async function patchCatalogueIdentity(id: string, body: operations["catalogueIdentity"]["requestBody"]["content"]["application/json"]) {
  const { api } = await requireSession();
  try {
    await api.patch("/v1/staff/catalogue/variants/{id}/identity", { params: { id }, body });
    revalidatePath("/operatiuni/[[...slug]]", "page");
    return { ok: true as const };
  } catch (error) { return failure(error); }
}

export async function saveCataloguePreferences(revision: number, configuration: Preferences) {
  const { api } = await requireSession();
  try { return { ok: true as const, data: await api.post("/v1/staff/catalogue/views", { body: { revision, configuration } }) }; }
  catch (error) {
    const current = await api.get("/v1/staff/catalogue/views", {}).catch(() => undefined);
    return { ...failure(error), current };
  }
}

export async function linkCatalogueSupplier(id: string, body: operations["linkCatalogueSupplier"]["requestBody"]["content"]["application/json"]) {
  const { api } = await requireSession();
  try {
    await api.post("/v1/staff/catalogue/variants/{id}/suppliers", { params: { id }, body });
    revalidatePath("/operatiuni/[[...slug]]", "page");
    return { ok: true as const };
  } catch (error) { return failure(error); }
}

export async function verifyCatalogueSmartBill(id: string, expectedVersion: number) {
  const { api } = await requireSession();
  try {
    const data = await api.post("/v1/staff/catalogue/smartbill/variants/{id}/verify", { params: { id }, body: { expectedVersion } });
    revalidatePath("/operatiuni/[[...slug]]", "page");
    return { ok: true as const, data };
  } catch (error) { return failure(error); }
}
