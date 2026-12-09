"use server";

import { ApiError } from "../../../../packages/api-client";
import { requireSession } from "../../lib/session";
import type { Options } from "./variant-data";

function failure(error: unknown) {
  const messages: Record<string, string> = {
    "Variant combination already exists": "Combinația există deja.",
    "Product version changed": "Fișa s-a modificat între timp. Reîncarcă produsul și încearcă din nou.",
    "Variants can only be added before publication": "Poți adăuga variante cât timp produsul este ciornă.",
    "A record with this identifier already exists": "Cel puțin un cod SKU este deja folosit.",
  };
  if (error instanceof ApiError) {
    if (error.status === 403) return "Nu ai permisiunea să modifici variantele.";
    if (error.status === 400) return "Verifică codurile SKU și valorile opțiunilor.";
    return messages[error.message] ?? "Salvarea a fost respinsă. Verifică datele actuale ale produsului.";
  }
  return "Rezultatul salvării nu a putut fi confirmat. Reîncarcă fișa înainte să retrimiți.";
}

export async function createVariants(
  id: string,
  expectedVersion: number,
  variants: { sku: string; attributes: Options }[],
) {
  const { api } = await requireSession();
  try {
    await api.post("/v1/staff/products/{id}/variants", { params: { id }, body: { expectedVersion, variants } });
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: failure(error) };
  }
}

export async function editVariantOptions(
  id: string,
  variantId: string,
  expectedVersion: number,
  size: string | null,
  colour: string | null,
) {
  const { api } = await requireSession();
  try {
    await api.patch("/v1/staff/products/{id}/variants/{variantId}", {
      params: { id, variantId },
      body: { expectedVersion, size, colour },
    });
    return { ok: true as const };
  } catch (error) {
    return { ok: false as const, message: failure(error) };
  }
}

export async function catalogueFilterColours() {
  const { api } = await requireSession();
  const page = await api.get("/v1/staff/product-attributes", { query: { q: "colour", limit: 100 } });
  return [
    ...new Set(
      page.items
        .filter((item) => item.key === "colour")
        .flatMap((item) =>
          item.value
            .split("/")
            .map((part) => part.trim())
            .filter(Boolean),
        ),
    ),
  ];
}
