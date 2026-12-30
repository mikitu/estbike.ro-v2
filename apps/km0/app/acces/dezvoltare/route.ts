import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../../packages/api-client";
import { developmentAutoLogin, readSession, setSession } from "../../../lib/session";
import { createKm0Api } from "../../../lib/staff-api";

export async function GET(req: Request) {
  const config = await developmentAutoLogin();
  const request = await headers();
  if (!config || request.has("purpose") || request.has("sec-purpose") || request.has("next-router-prefetch")) {
    return new Response(null, { status: 404 });
  }

  let failure: "expired" | "unavailable" | undefined;
  try {
    if (!await readSession()) {
      const api = createKm0Api(config.baseUrl, config.token);
      const principal = await api.get("/v1/staff/me", {});
      if (principal.email !== config.email) failure = "unavailable";
      else {
        const session = await api.post("/v1/staff/session/local-login", {});
        await setSession(config, session.expiresAt, true);
      }
    }
  } catch (error) {
    failure = error instanceof ApiError && error.status === 401 ? "expired" : "unavailable";
  }
  const next = new URL(req.url).searchParams.get("next");
  redirect(failure ? "/?access=" + failure : next === "noutati-furnizori" ? "/operatiuni/noutati-furnizori" : "/operatiuni");
}

export function HEAD() {
  return new Response(null, { status: 405, headers: { allow: "GET" } });
}
