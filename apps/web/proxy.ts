import { NextRequest, NextResponse } from "next/server";
import { createEditorialClient } from "../../packages/api-client/editorial";
import { articlePath } from "./lib/editorial/links";

export async function proxy(request:NextRequest) {
  const url = request.nextUrl.clone();
  const slug = url.pathname.split("/").at(-1);
  const base = process.env.ESTBIKE_API_BASE_URL ?? (url.port==="3002" && ["localhost","127.0.0.1"].includes(url.hostname) ? "http://127.0.0.1:3003" : undefined);
  if (!base || !slug || !/^[a-z0-9-]{1,100}$/.test(slug)) return NextResponse.next();
  if (url.pathname.startsWith("/produse/")) {
    const endpoint = new URL("/v1/public/website/page", base);
    endpoint.searchParams.set("path", url.pathname);
    try {
      const response = await fetch(endpoint, { cache:"no-store", signal:AbortSignal.timeout(4000) });
      const target = response.ok ? (await response.json()).redirectTo : null;
      if (typeof target === "string" && /^\/vehicule\/(cube|orbea)\/[a-z0-9-]+$/.test(target)) {
        url.pathname = target;
        return NextResponse.redirect(url, 308);
      }
    } catch {
      // A temporary API outage must not permanently redirect an active product.
    }
    return NextResponse.next();
  }
  const result = await createEditorialClient(base).redirect(slug).catch(()=>undefined);
  if (!result?.slug || result.slug===slug) return NextResponse.next();
  url.pathname = articlePath(result.slug);
  return NextResponse.redirect(url,301);
}

export const config = { matcher:["/adventure-hub/articole/:slug","/descopera/:slug","/produse/cube-:code","/produse/orbea-:code"] };
