import { universes, type UniverseId } from "../adventure";
import { vehicleTypes, vehiclesPath, vehicleLink } from "./config";
import type { VehicleSearchParams } from "./query";

export const directoryPath=vehiclesPath+"/marci";
export const directorySort=[
  ["relevanta","Relevanță"],["nume-asc","Nume A–Z"],["nume-desc","Nume Z–A"],
  ["modele-desc","Cele mai multe modele"],["modele-asc","Cele mai puține modele"],
] as const;
export type DirectoryQuery={
  universe?:UniverseId;
  type?:string;
  search:string;
  sort:typeof directorySort[number][0];
  view:"grid"|"list";
};
const allTypes=[...new Map(Object.values(vehicleTypes).flat().map(option=>[option[0],option])).values()];
export const directoryTypes=(universe?:UniverseId)=>universe?vehicleTypes[universe]:allTypes;
export const directoryLabel=(universe:typeof universes[number])=>universe.slug==="marine"?"MARINE":universe.name;
const plain=(value:string|string[]|undefined)=>typeof value==="string"?value:undefined;

export function readDirectoryQuery(params:VehicleSearchParams):DirectoryQuery {
  const universe=universes.find(({slug})=>slug===plain(params.univers))?.slug;
  return {
    universe,
    type:directoryTypes(universe).find(([id])=>id===plain(params.tip))?.[0],
    search:plain(params.q)?.trim().slice(0,90)??"",
    sort:directorySort.find(([key])=>key===plain(params.sortare))?.[0]??"relevanta",
    view:plain(params.vedere)==="lista"?"list":"grid",
  };
}

export function directoryHref(query:DirectoryQuery){
  return vehicleLink({univers:query.universe,tip:query.type,q:query.search,sortare:query.sort==="relevanta"?undefined:query.sort,vedere:query.view==="list"?"lista":undefined},directoryPath);
}
