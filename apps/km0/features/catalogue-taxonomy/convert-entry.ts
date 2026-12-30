"use server";

import { revalidatePath } from "next/cache";
import { ApiError } from "../../../../packages/api-client";
import { requireSession } from "../../lib/session";

export type DemoEntry = { id: string; name: string } & (
  | { kind: "brand"; version: number }
  | { kind: "category"; parentId: string | null }
);

export async function convertEntry(entry: DemoEntry) {
  const { api } = await requireSession();
  try {
    const params = { id: entry.id };
    if (entry.kind === "brand") {
      await api.patch("/v1/staff/product-brands/{id}/convert-demo", {
        params, body: { confirm: true, expectedVersion: entry.version },
      });
    } else if (entry.kind === "category") {
      await api.patch("/v1/staff/categories/{id}/convert-demo", {
        params, body: { confirm: true, expectedName: entry.name, expectedParentId: entry.parentId },
      });
    } else return "Tip de înregistrare invalid.";
    revalidatePath("/operatiuni/[[...slug]]", "page");
    return null;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 403) return "Nu ai permisiunea necesară pentru conversie.";
      if (error.status === 409) return "Datele s-au schimbat sau conversia nu mai este disponibilă. Reîncarcă fișa.";
    }
    return "Conversia nu a putut fi confirmată. Verifică fișa înainte să încerci din nou.";
  }
}
