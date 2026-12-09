import { readSession } from "../../../lib/session";
import { reference } from "../../../lib/presentation";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = reference((await params).id);
  const session = await readSession();
  if (!id || !session?.principal.permissions.includes("products.read")) return new Response(null, { status: 404 });
  const { logo } = await session.api.get("/v1/staff/product-brands/{id}/logo", { params: { id } });
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (logo?.startsWith("https://")) return new Response(null, { status: 302, headers: { ...headers, Location: logo } });
  const image = logo?.match(/^data:(image\/(?:png|jpeg|webp));base64,(.+)$/);
  if (!image) return new Response(null, { status: 404 });
  return new Response(Buffer.from(image[2], "base64"), { headers: { ...headers, "Content-Type": image[1], "X-Content-Type-Options": "nosniff" } });
}
