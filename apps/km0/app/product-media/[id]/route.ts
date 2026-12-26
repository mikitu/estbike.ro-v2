import { readSession } from "../../../lib/session";
import { reference } from "../../../lib/presentation";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = reference((await params).id);
  if (!id) return new Response(null, { status: 404 });

  const session = await readSession();
  if (!session?.principal.permissions.includes("products.read"))
    return new Response(null, { status: 404 });

  const file = await session.api.productMedia(id);
  return new Response(file.ok ? file.body : null, {
    status: file.status,
    headers: {
      "Content-Type": file.headers.get("Content-Type") ?? "application/octet-stream",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
