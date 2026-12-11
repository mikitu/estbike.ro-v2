import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "../../../packages/api-client";
import { applicationMode } from "./access";
import { createKm0Api } from "./staff-api";
import { emailSessionConfig, readEmailToken } from "./email-session";

const cookie = "km0_local_session";
const automaticCookie = "km0_development_session";

function localCredential() {
  if (applicationMode(process.env) !== "local-api") return;
  const baseUrl = process.env.ESTBIKE_API_BASE_URL;
  const token = process.env.KM0_DEV_STAFF_TOKEN;
  if (!baseUrl || !token || !/^ks_[A-Za-z0-9_-]{43}$/.test(token)) return;
  try {
    const url = new URL(baseUrl);
    if (!["http:", "https:"].includes(url.protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.username || url.password) return;
    return { baseUrl, token };
  } catch {
    return;
  }
}

export function localConfig() {
  const credential = localCredential();
  const code = process.env.KM0_DEV_ACCESS_CODE;
  if (credential && code && /^[\x21-\x7e]{32,128}$/.test(code)) return { ...credential, code };
}

export async function developmentAutoLogin() {
  const env = process.env;
  if (env.NODE_ENV !== "development" || env.VERCEL || env.VERCEL_ENV || env.VERCEL_TARGET_ENV ||
      (env.ENVIRONMENT && env.ENVIRONMENT !== "development") || env.KM0_DEV_AUTO_LOGIN !== "true") return;
  const credential = localCredential();
  const email = env.KM0_DEV_AUTO_LOGIN_EMAIL?.trim().toLowerCase();
  const origin = env.KM0_ORIGIN;
  // The pinned Next.js dev server supplies its origin independently of request headers.
  if (!credential || !email || !origin || origin !== env.__NEXT_PRIVATE_ORIGIN ||
      !/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(origin) ||
      !["127.0.0.1", "[::1]"].includes(new URL(credential.baseUrl).hostname)) return;
  const request = await headers();
  const host = new URL(origin).host;
  const fetchSite = request.get("sec-fetch-site");
  const forwardedFor = request.get("x-forwarded-for");
  if (request.get("host") !== host || request.get("x-forwarded-host") !== host ||
      request.get("x-forwarded-proto") !== "http" || forwardedFor !== "127.0.0.1" ||
      request.has("forwarded") || request.has("via") ||
      (request.has("origin") && request.get("origin") !== origin) ||
      (fetchSite && fetchSite !== "none" && fetchSite !== "same-origin")) return;
  return { ...credential, email };
}

function hash(key: string, value: string) {
  return createHmac("sha256", key).update(value).digest();
}

export function validAccessCode(expected: string, supplied: string) {
  return supplied.length <= 128 && timingSafeEqual(hash(expected, expected), hash(expected, supplied));
}

export async function setSession(config: { token: string }, expiresAt: string, automatic = false) {
  const expires = new Date(Math.min(Date.parse(expiresAt), automatic ? Date.now() + 12 * 60 * 60_000 : Infinity));
  const expiry = Math.floor(expires.getTime() / 1000);
  const signature = hash(config.token, (automatic ? "km0-dev:" : "km0:") + expiry).toString("hex");
  (await cookies()).set(automatic ? automaticCookie : cookie, expiry + "." + signature, {
    httpOnly: true, sameSite: "strict", path: "/", expires,
  });
}

export async function clearSession() {
  const config = emailSessionConfig();
  const jar = await cookies();
  if (config) jar.set(config.cookie, "", { httpOnly: true, sameSite: "strict", secure: config.secure, path: "/", maxAge: 0 });
  jar.delete(cookie);
  if (await developmentAutoLogin()) jar.delete(automaticCookie);
}

export async function readSession() {
  const email = emailSessionConfig();
  if (email) {
    const token = await readEmailToken(email);
    if (token) return staffSession(email.baseUrl, token);
    return;
  }
  const auto = await developmentAutoLogin();
  const jar = await cookies();
  if (auto && validLocalCookie(auto.token, jar.get(automaticCookie)?.value, "km0-dev:")) {
    const session = await staffSession(auto.baseUrl, auto.token);
    if (session?.principal.email === auto.email) return session;
  }
  const config = localConfig();
  if (config && validLocalCookie(config.token, jar.get(cookie)?.value, "km0:")) {
    return staffSession(config.baseUrl, config.token);
  }
}

function validLocalCookie(token: string, value: string | undefined, scope: string) {
  const match = /^(\d{10})\.([a-f0-9]{64})$/.exec(value ?? "");
  return match && Number(match[1]) > Date.now() / 1000 &&
    timingSafeEqual(hash(token, scope + match[1]), Buffer.from(match[2], "hex"));
}

async function staffSession(baseUrl: string, token: string) {
  const api = createKm0Api(baseUrl, token);
  try {
    return { api, principal: await api.get("/v1/staff/me", {}) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return;
    throw error;
  }
}

export async function requireSession() {
  const session = await readSession();
  if (!session) redirect("/");
  return session;
}

export async function showroomDemoMediaApi() {
  const config = emailSessionConfig();
  if (!config) return (await readSession())?.api;
  const token = await readEmailToken(config);
  // The image endpoint authenticates the staff token and checks the media grant.
  return token ? createKm0Api(config.baseUrl, token) : undefined;
}
