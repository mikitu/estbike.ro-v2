import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "../../../packages/api-client";
import { applicationMode } from "./access";
import { createKm0Api } from "./staff-api";
import { emailSessionConfig, readEmailToken } from "./email-session";

const cookie = "km0_local_session";

export function localConfig() {
  if (applicationMode(process.env) !== "local-api") return;
  const baseUrl = process.env.ESTBIKE_API_BASE_URL;
  const token = process.env.KM0_DEV_STAFF_TOKEN;
  const code = process.env.KM0_DEV_ACCESS_CODE;
  if (!baseUrl || !token || !/^ks_[A-Za-z0-9_-]{43}$/.test(token) || !code || !/^[\x21-\x7e]{32,128}$/.test(code)) return;
  try {
    const url = new URL(baseUrl);
    if (!["http:", "https:"].includes(url.protocol) || !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) || url.username || url.password) return;
    return { baseUrl, token, code };
  } catch {
    return;
  }
}

function hash(key: string, value: string) {
  return createHmac("sha256", key).update(value).digest();
}

export function validAccessCode(expected: string, supplied: string) {
  return supplied.length <= 128 && timingSafeEqual(hash(expected, expected), hash(expected, supplied));
}

export async function setSession(config: NonNullable<ReturnType<typeof localConfig>>, expiresAt: string) {
  const expires = new Date(expiresAt);
  const expiry = Math.floor(expires.getTime() / 1000);
  const signature = hash(config.token, "km0:" + expiry).toString("hex");
  (await cookies()).set(cookie, expiry + "." + signature, {
    httpOnly: true, sameSite: "strict", path: "/", expires,
  });
}

export async function clearSession() {
  const config = emailSessionConfig();
  const jar = await cookies();
  if (config) jar.set(config.cookie, "", { httpOnly: true, sameSite: "strict", secure: config.secure, path: "/", maxAge: 0 });
  jar.delete(cookie);
}

export async function readSession() {
  const email = emailSessionConfig();
  if (email) {
    const token = await readEmailToken(email);
    if (token) return staffSession(email.baseUrl, token);
    return;
  }
  const config = localConfig();
  const value = (await cookies()).get(cookie)?.value;
  if (!config || !value) return;
  const match = /^(\d{10})\.([a-f0-9]{64})$/.exec(value);
  if (!match || Number(match[1]) <= Date.now() / 1000 ||
      !timingSafeEqual(hash(config.token, "km0:" + match[1]), Buffer.from(match[2], "hex"))) return;
  return staffSession(config.baseUrl, config.token);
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
