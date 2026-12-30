import { requireSession } from "./session";
import { count, sources, type Choice, type CountLoader } from "./register-count-model";
export type { Choice, CountLoader } from "./register-count-model";

export function registerCounts(page:unknown,fields:string):CountLoader|undefined {
  const source=page && typeof page==="object"?sources.get(page):undefined;
  if(!source) return;
  return async function loadCounts(choices:Choice[]) {
    "use server";
    const allowed=fields.split(" ");
    if(!Array.isArray(choices)||choices.length>32||choices.some(pair=>!Array.isArray(pair)||pair.length!==2||
      !allowed.includes(pair[0])||typeof pair[1]!=="string"||pair[1].length>200)) throw Error("Filtre invalide");
    const {api}=await requireSession();
    const results:(number|null)[]=[];
    let index=0;
    async function worker(){
      while(index<choices.length){
        const i=index++;
        try { results[i]=await count(api,source!,choices[i]); }
        catch { results[i]=null; }
      }
    }
    await Promise.all(Array.from({length:Math.min(4,choices.length)},worker));
    return results;
  };
}
