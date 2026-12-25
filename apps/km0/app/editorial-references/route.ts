import { readSession } from "../../lib/session";
import { ApiError } from "../../../../packages/api-client";
import type { operations } from "../../../../packages/contracts/api";

type Query = NonNullable<operations["listEditorialReferences"]["parameters"]["query"]>;

export async function GET(request:Request) {
  const session = await readSession();
  if (!session) return new Response(null,{status:401});
  const params = new URL(request.url).searchParams;
  const query = {kind:params.get("kind"),q:params.get("q")||undefined,demo:params.get("demo")||undefined,
    limit:10,offset:Number(params.get("offset")??0)} as Query;
  try {
    const page = await session.api.get("/v1/staff/adventure/editorial/references",{query});
    return Response.json(page,{headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    return new Response(null,{status:error instanceof ApiError?error.status:502});
  }
}
