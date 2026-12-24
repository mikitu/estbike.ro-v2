import { cookies } from "next/headers";
import { ApiError } from "../../../packages/api-client";
import { createWebsiteAccountClient } from "../../../packages/api-client/server";
import { websiteApiBase } from "./website-api";

export const accountChallengeCookie = "estbike_account_challenge";
export const accountSessionCookie = "estbike_account_session";

export const accountCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;

export async function websiteAccountClient() {
  const base = await websiteApiBase();
  const secret = process.env.ESTBIKE_WEB_AUTH_SECRET;
  if (!base || !secret) return;
  return createWebsiteAccountClient(base, secret);
}

export async function websiteAccount() {
  const token = (await cookies()).get(accountSessionCookie)?.value;
  if (!token) return { status: "guest" } as const;
  try {
    const client = await websiteAccountClient();
    if (client) return { status: "signed-in", profile: await client.profile(token) } as const;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return { status: "guest" } as const;
  }
  return { status: "unavailable" } as const;
}
