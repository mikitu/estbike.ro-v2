"use server";

import { redirect } from "next/navigation";
import { ApiError } from "../../../packages/api-client";
import { clearSession, localConfig, readSession, setSession, validAccessCode } from "./session";
import { createKm0Api } from "./staff-api";
import { clearPendingEmail, emailSessionConfig, pendingEmail, rememberPendingEmail, requestEmailCode, verifyEmailCode } from "./email-session";

async function requestAndRememberCode(config: NonNullable<ReturnType<typeof emailSessionConfig>>, email: string) {
  await requestEmailCode(config, email);
  await rememberPendingEmail(config, email);
}

export async function requestAccessCode(form: FormData) {
  const config = emailSessionConfig();
  if (!config) redirect("/?access=unavailable");
  const rawEmail = form.get("email");
  if (typeof rawEmail !== "string" || rawEmail.length > 254) redirect("/?access=email");
  const email = rawEmail.trim().toLowerCase();
  try {
    await requestAndRememberCode(config, email);
  } catch (error) {
    redirect(error instanceof ApiError && error.status === 400 ? "/?access=email" : "/?access=request-unavailable");
  }
  redirect("/?access=sent");
}

export async function resendAccessCode() {
  const config = emailSessionConfig();
  if (!config) redirect("/?access=request-unavailable");
  const email = await pendingEmail(config);
  if (!email) redirect("/?access=elapsed");
  try {
    await requestAndRememberCode(config, email);
  } catch {
    redirect("/?access=resend-unavailable");
  }
  redirect("/?access=resent");
}

export async function confirmAccessCode(form: FormData) {
  const config = emailSessionConfig();
  if (!config) redirect("/?access=unavailable");
  const email = await pendingEmail(config);
  if (!email) redirect("/?access=elapsed");
  let verified;
  try {
    verified = await verifyEmailCode(config, email, form.get("code"));
  } catch (error) {
    redirect(error instanceof ApiError && [400, 401].includes(error.status) ? "/?access=code" : "/?access=verify-unavailable");
  }
  if (!verified) redirect("/?access=code");
  redirect("/operatiuni");
}

export async function changeAccessEmail() {
  const config = emailSessionConfig();
  if (config) await clearPendingEmail(config);
  redirect("/");
}

export async function login(form: FormData) {
  const config = localConfig();
  const code = form.get("code");
  if (!config || typeof code !== "string" || !validAccessCode(config.code, code)) redirect("/?access=invalid");
  try {
    const session = await createKm0Api(config.baseUrl, config.token).post("/v1/staff/session/local-login", {});
    await setSession(config, session.expiresAt);
  } catch (error) {
    redirect(error instanceof ApiError && error.status === 401 ? "/?access=expired" : "/?access=unavailable");
  }
  redirect("/operatiuni");
}

export async function logout() {
  try {
    const session = await readSession();
    if (session) await session.api.post("/v1/staff/session/logout", {});
  } catch {
    await clearSession();
    redirect("/?access=logout");
  }
  await clearSession();
  redirect("/");
}
