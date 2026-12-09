export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params,
    base = process.env.ESTBIKE_API_BASE_URL;
  if (!base || !/^[\da-f-]{36}$/i.test(id)) return new Response(null, { status: 404 });
  const file = await fetch(new URL("/v1/public/product-media/" + id, base), { cache: "no-store" });
  return new Response(file.ok ? file.body : null, {
    status: file.status,
    headers: {
      "Content-Type": file.headers.get("Content-Type") ?? "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
