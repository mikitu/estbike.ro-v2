"use server";
import { requireSession } from "../../lib/session";
import { ApiError } from "../../../../packages/api-client";
import type { paths } from "../../../../packages/contracts/api";
type ProductRoute = paths["/v1/staff/products/{id}/workspace"];
export type Change = ProductRoute["patch"]["requestBody"]["content"]["application/json"];
function message(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409 && ["Product slug is already used", "A record with this identifier already exists"].includes(error.message))
      return "Acest identificator URL este deja folosit.";
    if (error.status === 409 && error.message === "Established product URL requires a redirect")
      return "Schimbarea acestui URL necesită o redirecționare gestionată de platformă.";
    if (error.status === 400 && error.message === "Social sharing image must belong to the product gallery")
      return "Alege o imagine care aparține galeriei produsului.";
    if (error.status === 409 && error.message === "Option value already exists") return "Denumirea există deja pentru această opțiune.";
    if (error.status === 409)
      return "Produsul s-a modificat între timp. Reîncarcă fișa și verifică modificările.";
    if (error.status === 403) return "Contul tău nu are permisiunea necesară.";
    if (error.status === 400 && error.message === "Each attribute can be associated once per product")
      return "Fiecare atribut poate fi asociat o singură dată acestui produs. Elimină rândul duplicat.";
    if (error.status === 400) return "Verifică valorile introduse și eventualele dubluri.";
  }
  return "Operațiunea nu a fost confirmată de API. Încearcă din nou.";
}
export async function saveSection(id: string, change: Change) {
  const { api } = await requireSession();
  try {
    return {
      ok: true as const,
      ...(await api.patch("/v1/staff/products/{id}/workspace", { params: { id }, body: change })),
    };
  } catch (e) {
    return { ok: false as const, message: message(e) };
  }
}
export async function chooseProducts(
  id: string,
  query: NonNullable<paths["/v1/staff/products/{id}/choices"]["get"]["parameters"]["query"]>,
) {
  const { api } = await requireSession();
  return api.get("/v1/staff/products/{id}/choices", { params: { id }, query: { ...query, limit: 20 } });
}
function uploadFailure(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      if (error.message === "Product gallery is full") return { ok: false as const, reload: false, message: "Galeria a atins numărul maxim de imagini." };
      return { ok: false as const, reload: true, message: "Încărcarea a expirat sau galeria s-a schimbat. Reîncarcă fișa înainte de a relua." };
    }
    if (error.status === 403) return { ok: false as const, reload: false, message: "Contul tău nu poate încărca imagini." };
    if (error.status === 400) return { ok: false as const, reload: false, message: "Imaginea nu a trecut verificarea de format, dimensiune sau conținut." };
  }
  return { ok: false as const, reload: false, message: "API-ul nu a confirmat încărcarea. Poți reîncerca." };
}

export async function startUpload(
  id: string,
  body: paths["/v1/staff/products/{id}/uploads"]["post"]["requestBody"]["content"]["application/json"],
) {
  const { api } = await requireSession();
  try {
    return { ok: true as const, ...await api.post("/v1/staff/products/{id}/uploads", { params: { id }, body }) };
  } catch (error) {
    return uploadFailure(error);
  }
}

export async function finishUpload(id: string, uploadId: string, expectedVersion: number) {
  const { api } = await requireSession();
  try {
    return { ok: true as const, ...await api.post("/v1/staff/products/{id}/uploads/complete", {
      params: { id }, body: { uploadId, expectedVersion },
    }) };
  } catch (error) {
    return uploadFailure(error);
  }
}

export async function findSpecificationAttributes(id: string, q: string) {
  const { api } = await requireSession();
  return api.get("/v1/staff/products/{id}/attribute-choices", { params: { id }, query: { q, limit: 10 } });
}

export async function changeProductPublication(id: string, action: "publish" | "unpublish", expectedVersion: number) {
  const { api } = await requireSession();
  const path = action === "publish" ? "/v1/staff/products/{id}/publish" : "/v1/staff/products/{id}/unpublish";
  try {
    await api.post(path, { params: { id }, body: { expectedVersion } });
    return { ok: true as const };
  } catch (error) {
    const feedback = error instanceof ApiError && error.message === "Add a sellable SKU before publishing"
      ? "Adaugă cel puțin un SKU înainte de a publica produsul." : message(error);
    return { ok: false as const, message: feedback };
  }
}
