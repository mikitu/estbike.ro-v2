"use server";

import type { paths } from "../../../../packages/contracts/api";
import { websiteApiBase } from "../website-api";

type EnquiryInput = paths["/v1/public/sales/enquiries"]["post"]["requestBody"]["content"]["application/json"];

export async function submitVehicleEnquiry(input: EnquiryInput, idempotencyKey: string): Promise<{ id: string } | { error: string }> {
  const base = await websiteApiBase();
  if (!base) return { error: "Serviciul de solicitări este momentan indisponibil. Reîncearcă mai târziu." };
  try {
    const response = await fetch(new URL("/v1/public/sales/enquiries", base), {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(input),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (response.ok) {
      const receipt: { id?: string } = await response.json();
      if (receipt.id) return { id: receipt.id };
    }
    if (response.status === 400) return { error: "Verifică informațiile introduse și încearcă din nou." };
  } catch {
    // Keep the form and its retry key if the API is temporarily unavailable.
  }
  return { error: "Nu am putut confirma înregistrarea solicitării. Încearcă din nou." };
}
