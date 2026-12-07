import { normalizeSearch } from "./shop/types";
export type SearchResult={href:string;name:string;category:"Produs"|"Vehicul"|"Producător"|"Categorie"|"Articol";keywords:string};
export function matchGlobalSearch(index:readonly SearchResult[], query:string,limit:number) {
  const cleaned=normalizeSearch(query).replaceAll("-"," ").trim();
  const terms=cleaned.split(/\s+/).filter(Boolean);
  if(cleaned.length<2)return [];
  return index.flatMap(entry=>{
    const name=normalizeSearch(entry.name).replaceAll("-"," ");
    const text=name+" "+normalizeSearch(entry.keywords).replaceAll("-"," ");
    if(!terms.every(term=>text.includes(term)))return [];
    const score=(name.startsWith(cleaned)?10:name.includes(cleaned)?7:0)+terms.filter(term=>name.includes(term)).length;
    return [{entry,score}];
  }).sort((a,b)=>b.score-a.score).slice(0,limit).map(({entry})=>entry);
}
