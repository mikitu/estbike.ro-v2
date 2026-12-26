import { cookies } from "next/headers";
import { ApiError } from "../../../../../packages/api-client";
import { accountSessionCookie, websiteAccountClient } from "../../../lib/website-account";

export async function POST(request:Request) {
  const headers={"Cache-Control":"private, no-store"};
  const fail=(status:number)=>new Response(null,{status,headers});
  const origin=request.headers.get("origin");
  if (!origin || new URL(origin).host!==request.headers.get("host") ||
      !request.headers.get("content-type")?.startsWith("application/json")) return fail(403);
  const token=(await cookies()).get(accountSessionCookie)?.value;
  if (!token) return fail(401);
  try {
    const client=await websiteAccountClient();
    if(client) return Response.json(await client.preparation(token,await request.json()),{headers});
  } catch(error) {
    if(error instanceof ApiError) return fail(error.status);
  }
  return fail(503);
}
