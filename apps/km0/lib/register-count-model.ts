import type { Km0Api } from "./staff-api";


type Source = { path: Parameters<Km0Api["get"]>[0]; params?: Record<string,string>; query: Record<string,string>; total?: number };
export type Choice = [string,string];
export type CountLoader = (choices: Choice[]) => Promise<(number|null)[]>;

// Only the server can choose the GET operation and the base query. Never capture a bearer or result rows.
export const sources = new WeakMap<object,Source>();
export function rememberRegister(page:unknown,path:Source["path"],params?:object,query?:object) {
  if (!page || typeof page!=="object" || !("items" in page)) return;
  const total="total" in page && typeof page.total==="number" ? page.total : undefined;
  sources.set(page,{path,params:params && {...params},total,query:Object.fromEntries(
    Object.entries(query??{}).filter(([,v])=>v!==undefined).map(([key,v])=>[key,String(v)]))});
}

export function candidate(source:Source,field:string,value:string) {
  const query={...source.query},params={...source.params};
  delete query.offset; delete query.limit;
  if(field==="location" && source.path.includes("{locationId}")) {
    if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)) return;
    params.locationId=value;
  } else if(value && !(field==="queue"&&value==="all")) query[field]=value;
  else delete query[field];
  if(field==="archived" && value==="false") delete query.archived;
  if(field==="categoryId" && !value) delete query.descendants;
  if(source.path.startsWith("/v1/staff/catalogue/") && query.status && !query.scope) query.scope="all";
  if(source.path==="/v1/staff/showroom-manager/models") {
    if(field==="universe") delete query.vehicleType;
    if(query.universe==="moto" && query.discipline?.toLowerCase()!=="scuter") query.excludeDiscipline="Scuter";
    else delete query.excludeDiscipline;
  }
  return {params,query};
}

export async function count(api:Km0Api,source:Source,choice:Choice) {
  const next=candidate(source,...choice);
  if(!next) return null;
  const {params,query}=next;
  if(source.total!==undefined && Object.entries({...query,...source.query}).every(([k])=>
    k==="offset" || k==="limit" || query[k]===source.query[k]) && params.locationId===source.params?.locationId) return source.total;
  // Older registers expose hasMore instead of a total. Never present a partial page as a count.
  const limit=source.total===undefined?100:1;
  // Probe page boundaries exponentially, then bisect an overshoot. This also
  // works with a server-side page size cap and costs O(log pages) reads.
  let offset=0, low=0, high:number|undefined, step=limit;
  for(;;) {
    const result=await api.get(source.path,{params,query:{...query,limit,offset}} as Parameters<Km0Api["get"]>[1]);
    if(!result || typeof result!=="object") return null;
    if("total" in result && typeof result.total==="number") return result.total;
    if(!("items" in result) || !Array.isArray(result.items) || !("hasMore" in result)) return null;
    const size=result.items.length;
    if(!result.hasMore && (size || !offset)) return offset+size;
    if(result.hasMore) {
      if(!size) return null;
      if(!offset) step=size;
      low=offset+size;
    } else high=offset;
    if(high!==undefined && low>=high) return low===high?low:null;
    offset=high===undefined?Math.min(100000,offset?offset*2:step):low+Math.floor((high-low)/(2*step))*step;
    if(offset<low) return null;
  }
}
