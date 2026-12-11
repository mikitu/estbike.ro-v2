import { readSession } from "../../lib/session";

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path");
  if (!path) return new Response(null, { status: 404 });
  const session = await readSession();
  if (!session) return new Response(null, { status: 401 });
  const file = await session.api.showroomDemoImage({ path });
  const headers = new Headers({ "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox; default-src 'none'" });
  const mime = file.headers.get("Content-Type");
  if (file.ok && mime) headers.set("Content-Type", mime);
  return new Response(file.ok ? file.body : null, { status: file.status, headers });
}
