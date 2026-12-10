import { developmentAutoLogin, readSession, localConfig } from "../../../lib/session";
import { reference } from "../../../lib/presentation";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = reference((await params).id),
    session = await readSession(),
    config = localConfig() ?? await developmentAutoLogin();
  if (!id || !config || !session?.principal.permissions.includes("products.read"))
    return new Response(null, { status: 404 });
  const file = await fetch(config.baseUrl + "/v1/staff/product-media/" + id, {
    headers: { Authorization: "Bearer " + config.token },
    cache: "no-store",
  });
  return new Response(file.ok ? file.body : null, {
    status: file.status,
    headers: {
      "Content-Type": file.headers.get("Content-Type") ?? "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
