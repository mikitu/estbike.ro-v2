import { universes, type UniverseId } from "../adventure";
import { normalizeSearch } from "../shop/types";
import { vehicleRepository } from "./data";
import type { DirectoryQuery } from "./directory";
import { manufacturerContent, manufacturerUniverseImages } from "./manufacturers";
import type { VehicleBrand, VehicleEntry } from "./types";

const searchable=(value:string)=>normalizeSearch(value).replace(/[^a-z0-9]/g,"");

const representativeByType:Readonly<Record<string,string>>={
  motocicleta:"universes/moto.webp",scuter:"vehicles/urban-scooter-demo.webp",
  bicicleta:"disciplines/velo-gravel.webp","e-bike":"disciplines/velo-e-bike.webp",
  atv:"disciplines/atv-recreational.webp",ssv:"disciplines/ssv-utility.webp",utv:"disciplines/ssv-utility.webp",
  snowmobil:"disciplines/snow-snowmobile.webp","jet-ski":"disciplines/marine-jet-ski.webp",ambarcatiune:"disciplines/marine-boats.webp",
};

export type DirectoryCard={
  brand:VehicleBrand;
  count:number;
  universes:UniverseId[];
  image:string;
  representative:boolean;
};

export function directoryResults(query:DirectoryQuery){
  const byBrand=new Map<string,VehicleEntry[]>();
  const byUniverse=new Map<UniverseId,Set<string>>();
  for(const entry of vehicleRepository.all()){
    const {brand,definition}=entry;
    const entries=byBrand.get(brand.id)??[];
    entries.push(entry);
    byBrand.set(brand.id,entries);
    const brands=byUniverse.get(definition.universe)??new Set<string>();
    brands.add(brand.id);
    byUniverse.set(definition.universe,brands);
  }
  const name=searchable(query.search);
  const results=vehicleRepository.brands().flatMap((brand):DirectoryCard[]=>{
    if(name&&![brand.name,brand.slug,...(brand.aliases??[])].some(alias=>searchable(alias).includes(name)))return [];
    const entries=(byBrand.get(brand.id)??[]).filter(({definition})=>
      (!query.universe||definition.universe===query.universe)&&(!query.type||definition.typeId===query.type));
    if(!entries.length)return [];
    const content=manufacturerContent[brand.id];
    const featured=entries.find(entry=>entry.listing.featuredRank!==undefined);
    const context=featured??entries[0];
    const configured=content?.directoryImages?.[context.definition.universe];
    const directoryImage=configured&&(!query.type||!configured.type||configured.type===query.type)?configured:undefined;
    const image=directoryImage?.file??featured?.definition.image;
    return [{
      brand,
      count:entries.length,
      universes:universes.filter(({slug})=>entries.some(({definition})=>definition.universe===slug)).map(({slug})=>slug),
      image:image??representativeByType[context.definition.typeId]??manufacturerUniverseImages[context.definition.universe],
      representative:directoryImage?.illustrative??!image,
    }];
  });
  const alphabet=(a:DirectoryCard,b:DirectoryCard)=>a.brand.name.localeCompare(b.brand.name,"ro");
  results.sort((a,b)=>{
    switch(query.sort){
      case "nume-desc":return alphabet(b,a);
      case "modele-desc":return b.count-a.count||alphabet(a,b);
      case "modele-asc":return a.count-b.count||alphabet(a,b);
      default:return alphabet(a,b);
    }
  });
  return {results,counts:Object.fromEntries(universes.map(({slug})=>[slug,byUniverse.get(slug)?.size??0])) as Record<UniverseId,number>};
}
