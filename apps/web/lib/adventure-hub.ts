import { createAdventureClient, type AdventureBrowseQuery, type PublicAdventureCard, type PublicAdventureRecord } from "../../../packages/api-client/adventure";
import { ApiError } from "../../../packages/api-client";
import { universes, type UniverseId } from "./adventure";
import { websiteApiBase } from "./website-api";

export const adventureKinds = { destination:"Destinație",route:"Traseu",experience:"Experiență",article:"Articol",season:"Colecție" } as const;
export const adventurePaths = { destination:"destinatii",route:"trasee",experience:"experiente",article:"articole",season:"adventure-365" } as const;
export const adventureUniverseNames = { moto:"MOTO",velo:"VELO","atv-ssv":"ATV & SSV",snow:"SNOW",marine:"WATER & MARINE" } as const;
export const adventureUniverseDetails = {
  moto:"Ture moto și adventure touring",velo:"MTB, gravel și ciclism","atv-ssv":"Experiențe în teren variat",
  snow:"Aventuri de iarnă",marine:"Jet ski, bărci și aventuri pe apă",
} as const;
export const detailHref=(kind: PublicAdventureCard["kind"],slug:string)=>"/adventure-hub/"+adventurePaths[kind]+"/"+encodeURIComponent(slug);
export const browseHref=(filter:Record<string,string|undefined>={})=>{
  const query=new URLSearchParams();
  for (const [key,value] of Object.entries(filter)) if (value) query.set(key,value);
  return "/adventure-hub/exploreaza"+(query.size?"?"+query:"");
};

export async function adventureClient() {
  const base = await websiteApiBase();
  return base ? createAdventureClient(base) : undefined;
}
export async function adventureRead<T>(load:(client:NonNullable<Awaited<ReturnType<typeof adventureClient>>>)=>Promise<T>) {
  const client = await adventureClient();
  try { return client ? {data:await load(client)} as const : {unavailable:true} as const; }
  catch (error) {
    return error instanceof ApiError && error.status===404 ? {missing:true} as const : {unavailable:true} as const;
  }
}

export function adventureFilters(raw:Record<string,string|string[]|undefined>,scoped?:UniverseId) {
  const one=(key:string)=>{
    const value=raw[key];
    return typeof value==="string"?value.trim().slice(0,200)||undefined:undefined;
  };
  const kind=Object.keys(adventureKinds).find(item=>item===one("kind")) as AdventureBrowseQuery["kind"];
  const universe=scoped??universes.find(item=>item.slug===one("universe"))?.slug;
  const q=one("q"),activity=one("activity"),region=one("region"),difficulty=one("difficulty");
  const destinationSlug = one("destination");
  const destination = destinationSlug && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(destinationSlug) && destinationSlug.length <= 100 ? destinationSlug : undefined;
  const sort=one("sort")==="title"?"title":one("sort")==="updated"?"updated":"featured";
  const view=one("view")==="list"?"list":one("view")==="map"?"map":"cards";
  const limit=[12,24,48].includes(Number(one("limit")))?Number(one("limit")):12;
  const page=Math.min(Math.floor(2147483647/limit),Math.max(1,Number.parseInt(one("page")??"1",10)||1));
  return {filters:{kind,universe,q,activity,region,difficulty,destination,includeConcepts:kind === "route" || destination ? "true" as const : undefined,sort,limit,offset:(page-1)*limit} satisfies AdventureBrowseQuery,
    state:{kind,universe,q,activity,region,difficulty,destination,sort,view,limit:String(limit)},view,page,limit};
}

export const mediaHref = (media:{id:string;reference:string|null}) => media.reference ?? "/adventure-media/"+media.id;

export const routePhotoCreditPrefix = "Foto · ";

export function routeSourceLinks(blocks: PublicAdventureRecord["blocks"]) {
  return blocks.flatMap(({ type, heading, text }) => {
    if (type !== "related" || !heading) return [];
    const link = URL.parse(text);
    return link?.protocol === "https:" ? [{ label: heading, href: link.href }] : [];
  });
}

export function routePointPhoto(media: PublicAdventureRecord["media"], pointName: string) {
  const normalized = (text: string) => text.trim().normalize("NFC").toLocaleLowerCase("ro");
  const name = normalized(pointName);
  return media.find(entry => {
    if (entry.role !== "gallery" || entry.illustrative || !entry.caption) return false;
    const caption = normalized(entry.caption);
    return caption === name || [" · ", " — ", " – ", " - "].some(separator => caption.startsWith(name + separator));
  });
}

export type RoutePoint = { name: string; description?: string; position?: { latitude: number; longitude: number } };

export function publicRoutePoints(details: PublicAdventureRecord["details"]): RoutePoint[] {
  if (!Array.isArray(details.points)) return [];
  return details.points.flatMap((entry: unknown) => {
    if (!entry || typeof entry !== "object" || !("name" in entry) || typeof entry.name !== "string") return [];
    const description = "description" in entry && typeof entry.description === "string" ? entry.description : undefined;
    const coordinate = "position" in entry ? entry.position : undefined;
    let position: RoutePoint["position"];
    if (coordinate && typeof coordinate === "object" && "latitude" in coordinate && "longitude" in coordinate &&
      typeof coordinate.latitude === "number" && Math.abs(coordinate.latitude) <= 90 &&
      typeof coordinate.longitude === "number" && Math.abs(coordinate.longitude) <= 180) {
      position = { latitude: coordinate.latitude, longitude: coordinate.longitude };
    }
    return [{ name: entry.name, description, position }];
  });
}

export const roDate = (value:string,timezone="Europe/Bucharest") => new Intl.DateTimeFormat("ro-RO",{
  timeZone:timezone,dateStyle:"medium",timeStyle:"short",
}).format(new Date(value));

export function localAdventurePreview() {
  const url = URL.parse(process.env.ESTBIKE_API_BASE_URL ?? "");
  return process.env.NODE_ENV === "development" && process.env.ADVENTURE_WEB_DEMO_ENABLED === "true"
    && !!url && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
}

export const sessionState = {
  scheduled:"Programată", open:"Deschisă în scenariu", full:"Completă",
  completed:"Încheiată", cancelled:"Anulată", postponed:"Amânată",
} as const;
