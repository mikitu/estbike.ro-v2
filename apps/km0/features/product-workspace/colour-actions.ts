"use server";
import { ApiError } from "../../../../packages/api-client";
import { requireSession } from "../../lib/session";

export async function updateColourComponents(id: string, expectedVersion: number, name: string, components: string[]) {
  const { api } = await requireSession();
  try {
    await api.patch("/v1/staff/products/{id}/colour-components", {
      params: { id }, body: { expectedVersion, options: [{ name, components }] },
    });
    return { ok: true as const };
  } catch (error) {
    if (error instanceof ApiError && error.status === 409)
      return { ok: false as const, message: "Fișa a fost modificată. Reîncarcă produsul și verifică opțiunile." };
    if (error instanceof ApiError && error.status === 403)
      return { ok: false as const, message: "Nu ai permisiunea de a modifica acest produs." };
    return { ok: false as const, message: "Culorile nu au fost salvate. Verifică valorile și încearcă din nou." };
  }
}
