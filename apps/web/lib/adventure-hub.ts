import { createAdventureClient, type AdventureBrowseQuery, type PublicAdventureCard } from "../../../packages/api-client/adventure";
import { ApiError } from "../../../packages/api-client";
import { universes, type UniverseId } from "./adventure";
import { websiteApiBase } from "./website-api";

export const adventureKinds = { destination:"Destinație",route:"Traseu",experience:"Experiență" } as const;
export const adventurePaths = { destination:"destinatii",route:"trasee",experience:"experiente" } as const;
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
  const sort=one("sort")==="title"?"title":one("sort")==="updated"?"updated":"featured";
  const view=one("view")==="list"?"list":one("view")==="map"?"map":"cards";
  const limit=[12,24,48].includes(Number(one("limit")))?Number(one("limit")):12;
  const page=Math.min(Math.floor(2147483647/limit),Math.max(1,Number.parseInt(one("page")??"1",10)||1));
  return {filters:{kind: view==="map"?"route":kind,universe,q,activity,region,difficulty,sort,limit,offset:(page-1)*limit} satisfies AdventureBrowseQuery,
    state:{kind,universe,q,activity,region,difficulty,sort,view,limit:String(limit)},view,page,limit};
}

export const mediaHref = (media:{id:string;reference:string|null}) => media.reference ?? "/adventure-media/"+media.id;
export const roDate = (value:string,timezone="Europe/Bucharest") => new Intl.DateTimeFormat("ro-RO",{
  timeZone:timezone,dateStyle:"medium",timeStyle:"short",
}).format(new Date(value));
