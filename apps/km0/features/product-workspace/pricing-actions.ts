"use server";

import { ApiError } from "../../../../packages/api-client";
import type { paths } from "../../../../packages/contracts/api";
import { requireSession } from "../../lib/session";

type HistoryRoute = paths["/v1/staff/pricing/variants/{id}/history"];

export async function recordVariantPrice(
  id: string,
  body: HistoryRoute["post"]["requestBody"]["content"]["application/json"],
) {
  const { api, principal } = await requireSession();
  if (!principal.permissions.includes("pricing.read"))
    return { ok: false as const, message: "Acces restricționat la prețuri." };
  try {
    await api.post("/v1/staff/pricing/variants/{id}/history", { params: { id }, body });
    return { ok: true as const };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 409)
        return {
          ok: false as const,
          conflict: true,
          message: "Prețul a fost schimbat între timp. Încarcă prețul curent înainte să continui.",
        };
      if (error.status === 400) return { ok: false as const, message: "Verifică suma și prețul de referință." };
      if (error.status === 403)
        return { ok: false as const, message: "Contul tău nu are drept de editare a prețurilor." };
    }
    return {
      ok: false as const,
      message: "Salvarea nu a putut fi confirmată. Verifică prețul curent înainte să retrimiți.",
    };
  }
}

export async function loadVariantPriceHistory(id: string, offset: number) {
  const { api } = await requireSession();
  try {
    return {
      ok: true as const,
      ...(await api.get("/v1/staff/pricing/variants/{id}/history", {
        params: { id },
        query: { offset, limit: 8 },
      })),
    };
  } catch {
    return { ok: false as const };
  }
}
