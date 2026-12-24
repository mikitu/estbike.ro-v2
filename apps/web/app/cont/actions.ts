"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import { accountLogin, accountPath } from "../../lib/account-navigation";
import { accountChallengeCookie, accountCookieOptions, accountSessionCookie, websiteAccountClient } from "../../lib/website-account";

type FormState = { error?: string };
const unavailable = { error: "Accesul prin e-mail este momentan indisponibil. Încearcă din nou mai târziu." };

export async function requestAccountCode(_previous: FormState, form: FormData): Promise<FormState> {
  const email = form.get("email");
  if (typeof email !== "string" || !email.trim() || email.length > 254) return { error: "Introdu o adresă de e-mail validă." };
  try {
    const client = await websiteAccountClient();
    if (!client) return unavailable;
    const { challengeId } = await client.requestCode({ email });
    (await cookies()).set(accountChallengeCookie, challengeId, { ...accountCookieOptions, maxAge: 600 });
  } catch (error) {
    if (error instanceof ApiError && error.status === 400) return { error: "Introdu o adresă de e-mail validă." };
    if (error instanceof ApiError && error.status === 429) return { error: "Ai solicitat recent un cod. Așteaptă înainte să încerci din nou." };
    return unavailable;
  }
  redirect(accountLogin + "?pas=cod");
}

export async function verifyAccountCode(_previous: FormState, form: FormData): Promise<FormState> {
  const jar = await cookies();
  const challengeId = jar.get(accountChallengeCookie)?.value;
  const code = form.get("code");
  if (!challengeId) return { error: "Codul a expirat. Solicită un cod nou." };
  if (typeof code !== "string" || !/^\d{6}$/.test(code)) return { error: "Introdu cele șase cifre din e-mail." };
  try {
    const client = await websiteAccountClient();
    if (!client) return unavailable;
    const { token, expiresAt } = await client.verifyCode({ challengeId, code });
    jar.set(accountSessionCookie, token, { ...accountCookieOptions, expires: new Date(expiresAt) });
    jar.delete(accountChallengeCookie);
  } catch (error) {
    if (error instanceof ApiError && [400, 401].includes(error.status)) {
      return { error: "Codul este incorect sau nu mai este valabil. Verifică e-mailul ori solicită alt cod." };
    }
    return unavailable;
  }
  redirect(accountPath);
}

export async function logoutAccount(): Promise<FormState> {
  const jar = await cookies();
  const token = jar.get(accountSessionCookie)?.value;
  if (token) {
    try {
      const client = await websiteAccountClient();
      if (!client) return { error: "Sesiunea nu a putut fi închisă. Încearcă din nou." };
      await client.logout(token);
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) return { error: "Sesiunea nu a putut fi închisă. Încearcă din nou." };
    }
  }
  jar.delete(accountSessionCookie);
  jar.delete(accountChallengeCookie);
  redirect(accountLogin);
}
