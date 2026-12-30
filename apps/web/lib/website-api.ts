import { headers } from "next/headers";

type Query = Record<string, string | string[] | undefined>;

type PageSection = { section: string; collection: string; key: string; payload: unknown };
type WebsitePage<T> = {
  sections: PageSection[];
  listing: T | null;
  data?: { hiddenFromStorefront?: boolean; hiddenProductSlugs?: string[] };
};

export async function websiteApiBase() {
  let base = process.env.ESTBIKE_API_BASE_URL;
  if (!base) {
    const host = (await headers()).get("host");
    if (host === "localhost:3002" || host === "127.0.0.1:3002") base = "http://127.0.0.1:3003";
  }
  return base;
}

/** Load public page data, distinguishing a confirmed missing manufacturer from temporary failures. */
export async function websitePage<T = unknown>(path: string, params: Query = {}, onMissingManufacturer?: () => void): Promise<WebsitePage<T> | undefined> {
  const base=await websiteApiBase();
  if (!base) return;
  const url = new URL("/v1/public/website/page", base);
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : value ? [value] : []) url.searchParams.append(key, item);
  }
  url.searchParams.set("path", path);
  try {
    const result = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(3000) });
    if (result.ok) return await result.json();
    if (onMissingManufacturer && result.status === 404 && (await result.json()).message === "Manufacturer not found") {
      onMissingManufacturer();
    }
  } catch {
    // The existing demo remains browseable while the development API is offline.
  }
}

export async function websiteListing<T>(path: string, params: Query): Promise<T | undefined> {
  return (await websitePage<T>(path, params))?.listing ?? undefined;
}

export function sectionPayload<T>(page: WebsitePage<unknown> | undefined, section: string) {
  return page?.sections.find(item => item.section === section)?.payload as T | undefined;
}
