// Resolve public WEB assets used by the shared renderer within the KM0 preview.
export function GET(request: Request) {
  const origin = process.env.KM0_EDITORIAL_WEB_ORIGIN ?? process.env.ESTBIKE_SITE_BASE_URL;
  if (!origin) return new Response(null, { status: 404 });
  const target = new URL(origin);
  if (target.origin === new URL(request.url).origin) return new Response(null, { status: 404 });
  target.pathname = new URL(request.url).pathname;
  return Response.redirect(target, 307);
}
