import type { Options, Universe, UniverseId, VehicleBrand, VehicleCurrency, VehicleEntry, VehicleListing, VehiclePrice } from './models';
import { normalizeSearch } from './shop-types';

export type VehicleContext = {
  all: VehicleEntry[];
  universes: Universe[];
  brands: VehicleBrand[];
  vehicleTypes: Record<UniverseId, Options>;
  vehicleSegments: Record<UniverseId, Options>;
  vehicleStatuses: Options;
  vehicleLocations: Options;
  rate: { units: number; scale: number };
};

export function convertVehiclePrice(price: VehiclePrice, target: VehicleCurrency, rate: VehicleContext['rate']) {
  if (price.currency === target) return price.amount;
  return price.currency === 'EUR' ? Math.round(price.amount * rate.units / rate.scale) : Math.round(price.amount * rate.scale / rate.units);
}

export const techFields = {
  cilindree:["Cilindree","cm³"],putere:["Putere","CP"],transmisie:["Transmisie",""],tipMotor:["Tip motor",""],cadru:["Material cadru",""],roti:["Dimensiune roți",""],marimeCadru:["Mărime cadru",""],
  suspensie:["Suspensie",""],asistenta:["Asistență electrică",""],baterie:["Capacitatea bateriei","Wh"],tractiune:["Tracțiune",""],locuri:["Număr de locuri",""],
} as const;
export const displacementRanges=[
  ["0-400","Până la 400 cm³"],
  ["401-800","401–800 cm³"],
  ["801-plus","Peste 800 cm³"],
] as const;
export function displacementRange(value: string | number | undefined) {
  if(typeof value!=="number")return "";
  return displacementRanges[value<=400?0:value<=800?1:2][0];
}
type Tech=keyof typeof techFields;
export const vehicleSort=[["relevanta","Relevanță"],["pret-asc","Preț crescător"],["pret-desc","Preț descrescător"],["noi","Cele mai noi"],["recomandate","Recomandate"],["stoc","Disponibilitate"],["cilindree","Cilindree"],["putere","Putere"]] as const;
export const mainVariant=(listing:VehicleListing)=>listing.variants.find(item=>item.id===listing.primaryVariantId)??listing.variants[0];
export type VehicleQuery={universe:UniverseId;currency:VehicleCurrency;search:string;brands:string[];types:string[];segments:string[];statuses:string[];locations:string[];years:string[];technical:Partial<Record<Tech,string[]>>;min?:number;max?:number;sort:string;view:"grid"|"list";page:number};
export type VehicleSearchParams=Record<string,string|string[]|undefined>;
const only=(value:string|string[]|undefined)=>typeof value==="string"?value:Array.isArray(value)?value[0]??"":"";
function multi(input:string|string[]|undefined,allowed:readonly string[]){
  const values=typeof input==="string"?[input]:input??[];
  return [...new Set(values.flatMap(value=>value.split(",")).filter(value=>allowed.includes(value)))];
}
const priceInput=(value:string)=>/^\d{1,7}$/.test(value)?Number(value):undefined;
export function parseVehicleQuery(params:VehicleSearchParams, ctx:VehicleContext, brand?:VehicleBrand):VehicleQuery {
  const {all, universes, vehicleTypes, vehicleSegments, vehicleStatuses, vehicleLocations}=ctx;
  const search=only(params.q).trim().slice(0,90);
  const terms=normalizeSearch(search).split(/[\s-]+/).filter(Boolean);
  const scoped=brand?all.filter(item=>item.brand.id===brand.id):all;
  const allowedUniverses=brand?.universeIds??universes.map(item=>item.slug);
  const match=terms.length?scoped.find(item=>terms.every(term=>normalizeSearch(item.brand.name+" "+item.definition.model+" "+item.definition.slug).includes(term))):undefined;
  const universe=allowedUniverses.find(id=>id===only(params.univers))??match?.definition.universe??allowedUniverses[0]??"moto";
  const entries=scoped.filter(item=>item.definition.universe===universe);
  const attributes=Object.fromEntries(Object.keys(techFields).flatMap(key=>{
    const values=entries.flatMap(item=>key in item.definition.specs?[String(item.definition.specs[key])]:[]);
    const ranges=brand&&key==="cilindree"?entries.map(item=>displacementRange(item.definition.specs.cilindree)).filter(Boolean):[];
    const filter=multi(params[key],[...values,...ranges]);
    return filter.length?[[key,filter]]:[];
  }));
  const requestedSort=only(params.sortare);
  const usableSort=!(requestedSort==="cilindree"||requestedSort==="putere")||entries.every(item=>typeof item.definition.specs[requestedSort]==="number");
  const min=priceInput(only(params.pretMin));
  const max=priceInput(only(params.pretMax));
  const currency=only(params.moneda);
  return { universe, currency:currency==="RON"||currency==="EUR"?currency:universe==="velo"?"RON":"EUR",
    search,brands:brand?[]:multi(params.marca,entries.map(item=>item.brand.slug)),
    types:multi(params.tip,vehicleTypes[universe].map(([id])=>id)),segments:multi(params.segment,vehicleSegments[universe].map(([id])=>id)),
    statuses:multi(params.stoc,vehicleStatuses.map(([id])=>id)),locations:multi(params.locatie,vehicleLocations.map(([id])=>id)),years:multi(params.an,entries.flatMap(item=>item.listing.variants.map(v=>v.year))),
    technical:attributes,min:min!==undefined&&max!==undefined?Math.min(min,max):min,max:min!==undefined&&max!==undefined?Math.max(min,max):max,
    sort:usableSort&&vehicleSort.some(([id])=>id===requestedSort)?requestedSort:"relevanta",
    view:only(params.vedere)==="lista"?"list":"grid",page:Math.max(1,Math.min(100,Number.parseInt(only(params.pagina),10)||1)),
  };
}
export function filterVehicles(query:VehicleQuery,ctx:VehicleContext,ignored?:string,brandId?:string) {
  const {all, vehicleStatuses}=ctx;
  const terms=normalizeSearch(query.search).split(/[\s-]+/).filter(Boolean);
  const filtered=all.filter(({definition,brand,listing})=>{
    if(brandId&&brand.id!==brandId)return false;
    if(definition.universe!==query.universe)return false;
    const variant=mainVariant(listing);
    const price=variant.price??listing.price;
    const amount=price?convertVehiclePrice(price,query.currency,ctx.rate):undefined;
    const match=query.search?terms.every(term=>normalizeSearch([definition.model,definition.slug,brand.name,definition.segment,definition.typeId].join(" ")).includes(term)):true;
    const allowed=(name:string,values:string[],value:string)=>ignored===name||!values.length||values.includes(value);
    return match&&allowed("marca",query.brands,brand.id)&&allowed("tip",query.types,definition.typeId)&&allowed("segment",query.segments,definition.segment)
      &&allowed("stoc",query.statuses,variant.availability)&&listing.variants.some(v=>allowed("an",query.years,v.year))
      &&(ignored==="locatie"||!query.locations.length||variant.locationIds.some(id=>query.locations.includes(id)))
      &&(query.min===undefined||amount!==undefined&&amount>=query.min*100)&&(query.max===undefined||amount!==undefined&&amount<=query.max*100)
      &&Object.entries(query.technical).every(([key,value])=>allowed(key,value,String(definition.specs[key]??""))
        ||key==="cilindree"&&value.includes(displacementRange(definition.specs.cilindree)));
  });
  const price=(entry:VehicleEntry)=>{const value=mainVariant(entry.listing).price??entry.listing.price;return value?convertVehiclePrice(value,query.currency,ctx.rate):undefined;};
  return filtered.sort((a,b)=>{
    if(query.sort==="pret-asc"||query.sort==="pret-desc"){
      const left=price(a),right=price(b);
      if(left===undefined||right===undefined)return Number(left===undefined)-Number(right===undefined);
      return (query.sort==="pret-asc"?1:-1)*(left-right);
    }
    if(query.sort==="noi")return Number(b.definition.year)-Number(a.definition.year);
    if(query.sort==="stoc")return vehicleStatuses.findIndex(([id])=>id===mainVariant(a.listing).availability)-vehicleStatuses.findIndex(([id])=>id===mainVariant(b.listing).availability);
    if(query.sort==="cilindree"||query.sort==="putere")return Number(b.definition.specs[query.sort])-Number(a.definition.specs[query.sort]);
    if(brandId&&a.listing.manufacturerRank!==b.listing.manufacturerRank)return (a.listing.manufacturerRank??Infinity)-(b.listing.manufacturerRank??Infinity);
    return (a.listing.featuredRank??Infinity)-(b.listing.featuredRank??Infinity)||a.definition.id.localeCompare(b.definition.id);
  });
}
