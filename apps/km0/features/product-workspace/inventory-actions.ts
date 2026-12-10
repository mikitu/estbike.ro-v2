"use server";

import { ApiError } from "../../../../packages/api-client";
import { requireSession } from "../../lib/session";

export async function moveVariantStock(
  locationId: string,
  variantId: string,
  delta: number,
  reason: string,
  expectedMovementId: string | null,
) {
  const { api } = await requireSession();
  try {
    const result = await api.post("/v1/staff/inventory/{locationId}/movements", {
      params: { locationId },
      body: { variantId, delta, reason, expectedMovementId },
    });
    return { ok: true as const, ...result };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 409 && error.message === "Stock changed")
        return {
          ok: false as const,
          conflict: true,
          message: "Soldul s-a schimbat. Verifică noul sold și recalculează ajustarea.",
        };
      if (error.status === 409 && error.message === "Stock adjustment would consume held quantities")
        return { ok: false as const, message: "Ajustarea ar reduce stocul sub cantitatea rezervată. Verifică rezervările active." };
      if (error.status === 409)
        return { ok: false as const, message: "Ajustarea ar duce soldul în afara limitelor admise." };
      if (error.status === 403)
        return { ok: false as const, message: "Nu ai permisiunea de a ajusta stocul în acest depozit." };
      if (error.status === 400)
        return { ok: false as const, message: "Verifică motivul și cantitatea mișcării." };
    }
    return {
      ok: false as const,
      message: "Mișcarea nu a putut fi confirmată. Verifică istoricul înainte de a retrimite.",
    };
  }
}

export async function variantMovements(locationId: string, variantId: string, offset: number) {
  const { api } = await requireSession();
  try {
    return {
      ok: true as const,
      ...(await api.get("/v1/staff/inventory/{locationId}/movements", {
        params: { locationId },
        query: { variantId, offset, limit: 6 },
      })),
    };
  } catch {
    return { ok: false as const };
  }
}
