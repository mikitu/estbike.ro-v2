import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { apiTransport } from "../../../packages/api-client";
import type { operations } from "../../../packages/contracts/api";
import { applicationMode } from "./access";

const loopbacks = ["localhost", "127.0.0.1", "[::1]"];
const hex = /^[a-f0-9]{64}$/;
const sessionToken = /^ks_[A-Za-z0-9_-]{43}$/;
const emailCode = /^[0-9]{6}$/;
const codeLifetimeMs = 15 * 60 * 1000;
type Verified = operations["verifyStaffEmailLogin"]["responses"][200]["content"]["application/json"];
type Accepted = operations["startStaffEmailLogin"]["responses"][202]["content"]["application/json"];

export function emailSessionConfig() {
  if (applicationMode(process.env) !== "email") return;
  const { ESTBIKE_API_BASE_URL: baseUrl, KM0_ORIGIN: origin, KM0_SESSION_SECRET: secret, KM0_AUTH_BRIDGE_SECRET: bridge } = process.env;
  if (!baseUrl || !origin || !secret || !bridge || !hex.test(secret) || !hex.test(bridge) || secret === bridge) return;
  try {
    const api = new URL(baseUrl);
    const site = new URL(origin);
    const secure = site.protocol === "https:";
    if (site.origin !== origin || (!secure && (site.protocol !== "http:" || !loopbacks.includes(site.hostname) ||
      process.env.NODE_ENV === "production"))) return;
    if (api.username || api.password || !(api.protocol === "https:" || api.protocol === "http:" && loopbacks.includes(api.hostname))) return;
    return {
      baseUrl, bridge, key: Buffer.from(secret, "hex"), secure,
      cookie: secure ? "__Host-km0_session" : "km0_email_session",
      pendingCookie: secure ? "__Host-km0_pending_email" : "km0_pending_email",
    };
  } catch {
    return;
  }
}

type Config = NonNullable<ReturnType<typeof emailSessionConfig>>;

function seal(config: Config, name: string, data: object) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", config.key, iv);
  cipher.setAAD(Buffer.from(name));
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(data)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString("base64url");
}

async function unseal<T>(config: Config, name: string): Promise<T | undefined> {
  const value = (await cookies()).get(name)?.value;
  if (!value || !/^[A-Za-z0-9_-]{50,600}$/.test(value)) return;
  try {
    const encoded = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", config.key, encoded.subarray(0, 12));
    decipher.setAAD(Buffer.from(name));
    decipher.setAuthTag(encoded.subarray(12, 28));
    const data = Buffer.concat([decipher.update(encoded.subarray(28)), decipher.final()]);
    return JSON.parse(data.toString()) as T;
  } catch {
    return;
  }
}

function cookieOptions(config: Config) {
  return { httpOnly: true, sameSite: "strict" as const, secure: config.secure, path: "/" };
}

export async function rememberPendingEmail(config: Config, email: string) {
  const expiresAt = Date.now() + codeLifetimeMs;
  const value = seal(config, config.pendingCookie, { email, expiresAt });
  (await cookies()).set(config.pendingCookie, value, { ...cookieOptions(config), expires: new Date(expiresAt) });
}

export async function pendingEmail(config: Config) {
  const pending = await unseal<{ email: string; expiresAt: number }>(config, config.pendingCookie);
  if (pending && typeof pending.email === "string" && pending.expiresAt > Date.now()) return pending.email;
}

export async function clearPendingEmail(config: Config) {
  (await cookies()).set(config.pendingCookie, "", { ...cookieOptions(config), maxAge: 0 });
}

export function requestEmailCode(config: Config, email: string) {
  return apiTransport(config.baseUrl)<Accepted>("/v1/staff/session/email/start", {
    method: "POST", headers: { "x-km0-auth-key": config.bridge }, body: JSON.stringify({ email }),
  }, { requestId: randomUUID() });
}

export async function verifyEmailCode(config: Config, email: string, code: unknown) {
  if (typeof code !== "string" || !emailCode.test(code)) return false;
  const session = await apiTransport(config.baseUrl)<Verified>("/v1/staff/session/email/verify", {
    method: "POST", headers: { "x-km0-auth-key": config.bridge }, body: JSON.stringify({ email, code }),
  }, { requestId: randomUUID() });
  const expires = new Date(session.expiresAt);
  if (!sessionToken.test(session.token) || !(expires.getTime() > Date.now())) throw new Error("Invalid KM0 session");
  const value = seal(config, config.cookie, session);
  (await cookies()).set(config.cookie, value, { ...cookieOptions(config), expires });
  await clearPendingEmail(config);
  return true;
}

export async function readEmailToken(config: Config) {
  const session = await unseal<Verified>(config, config.cookie);
  if (session && sessionToken.test(session.token) && Date.parse(session.expiresAt) > Date.now()) return session.token;
}
