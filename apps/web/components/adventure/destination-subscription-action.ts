"use server";

import { ApiError } from "../../../../packages/api-client";
import { adventureClient } from "../../lib/adventure-hub";

export async function sendDestinationSubscription(slug: string, form: FormData, captchaToken: string) {
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim();
  if (!form.has("consent")) return { error: "Confirmă că ai citit informarea privind datele personale." };
  if (!name || !email) return { error: "Completează numele și adresa de e-mail." };

  const client = await adventureClient();
  if (!client) return { error: "Înscrierile sunt temporar indisponibile. Încearcă din nou." };
  try {
    await client.subscribeDestination(slug, {
      name, email, captchaToken, consentAccepted: true, consentReference: "adventure-destination-notification-v1",
    });
    return { received: true };
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return { error: "Verifică datele completate și încearcă din nou." };
    if (error instanceof ApiError && error.status === 429) return { error: "Ai făcut prea multe încercări. Încearcă din nou mai târziu." };
    return { error: "Înscrierea nu a putut fi înregistrată. Încearcă din nou." };
  }
}
