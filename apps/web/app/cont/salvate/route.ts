import { cookies } from "next/headers";
import { ApiError } from "../../../../../packages/api-client";
import { accountSessionCookie, websiteAccountClient } from "../../../lib/website-account";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const token = (await cookies()).get(accountSessionCookie)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  try {
    const client = await websiteAccountClient();
    if (client) return Response.json(await client.savedLists(token), { headers });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return new Response(null, { status: 401, headers });
  }
  return new Response(null, { status: 503, headers });
}
