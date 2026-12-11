import { setTimeout as delay } from "node:timers/promises";
import { showroomDemoMediaApi } from "../../lib/session";

export async function GET(request: Request) {
  const path = new URL(request.url).searchParams.get("path");
  if (!path) return new Response(null, { status: 404 });
  const api = await showroomDemoMediaApi();
  if (!api) return new Response(null, { status: 401 });
  let file = await api.showroomDemoImage({ path });
  if (file.status === 429) {
    await file.body?.cancel();
    await delay(800);
    file = await api.showroomDemoImage({ path });
  }
  const headers = new Headers({ "Cache-Control": file.ok ? "private, max-age=300" : "private, no-store",
    "Vary": "Cookie", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox; default-src 'none'" });
  const mime = file.headers.get("Content-Type");
  if (file.ok && mime) headers.set("Content-Type", mime);
  return new Response(file.ok ? file.body : null, { status: file.status, headers });
}
