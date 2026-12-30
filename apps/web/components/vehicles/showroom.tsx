import type {BrandContent,DocumentCatalogue,OemCatalogue,Range} from "./brand-content";
import Link from "next/link";
import { WebPagination } from "../pagination";
import { Bike,CarFront,Ship,Snowflake } from "lucide-react";
import { universes } from "../../lib/adventure";
import { vehicleBrandPath,vehicleLink,vehicleLocations,vehicleSegments,vehicleStatuses,vehicleTypes,vehiclesPath } from "../../lib/vehicles/config";
import { convertVehiclePrice } from "../../lib/vehicles/currency";
import { vehicleRepository } from "../../lib/vehicles/data";
import { displacementRange,displacementRanges,filterVehicles,mainVariant,parseVehicleQuery,serializeVehicleQuery,techFields,type VehicleSearchParams } from "../../lib/vehicles/query";
import { websiteListing } from "../../lib/website-api";
import type { VehicleEntry, VehicleBrand } from "../../lib/vehicles/types";
import { ArrowLink,Photo } from "../visuals";
import { VehicleCard } from "./card";
import { ActiveVehicleFilters,UniverseSelectorLink,VehicleFilters,VehicleToolbar,type Facet } from "./filters";
import { ShowroomClosing } from "./showroom-closing";
import { CompareTray } from "./saved";
import "./showroom.css";

const icons={moto:Bike,velo:Bike,"atv-ssv":CarFront,snow:Snowflake,marine:Ship};
const compactLabels={moto:"MOTO",velo:"BICICLETE","atv-ssv":"ATV & SSV",snow:"SNOW",marine:"MARINE"};

function isScooterCatalogue(query:ReturnType<typeof parseVehicleQuery>){
  return query.universe==="moto"&&query.types.length===1&&query.types[0]==="scuter";
}

export function ShowroomHero({scooters=false}:{scooters?:boolean}={}){
  if(scooters)return <section className="vehicle-hero vehicle-hero-scooters">
    <Photo file="vehicles/urban-scooter-demo.webp" alt="Imagine ilustrativă cu un scuter" sizes="(max-width: 680px) 700px, 100vw" preload />
    <div className="vehicle-wrap"><p className="eyebrow">Showroom EST BIKE</p><h1>Scutere</h1>
      <span className="vehicle-brush" aria-hidden="true" /><p>Explorează și compară modelele pentru oraș, navetă și ieșirile de weekend.</p></div>
  </section>;

  return <section className="vehicle-hero">
    <Photo file="hero/vehicle-discovery-hero.webp" alt="Motociclist pe o creastă stâncoasă la apus" sizes="100vw" preload />
    <div className="vehicle-wrap"><p className="eyebrow">Vehicle Discovery</p><h1>Descoperă<br />vehiculul potrivit <em>pentru aventura ta.</em></h1>
      <span className="vehicle-brush" aria-hidden="true" /><p>Explorează modelele disponibile, compară, configurează și solicită o ofertă personalizată.</p></div>
  </section>;
}
export function FeaturedVehicles(){
  const featured=vehicleRepository.featured();
  const items=[featured[0],featured[2],featured[6],featured[9]];
  return <section className="vehicle-page vehicle-home vehicle-wrap">
    <header><div><h2 className="vehicle-title">Descoperă vehiculul potrivit</h2><p>Explorează modelele disponibile pentru următoarea ta aventură.</p></div><ArrowLink href={vehicleLink({sursa:"homepage"})}>Vezi toate vehiculele</ArrowLink></header>
    <ul className="vehicle-grid">{items.map(item=><li key={item.definition.id}><VehicleCard entry={item} compact /></li>)}</ul>
  </section>;
}

export type ApiShowroom = {
  manufacturerCounts?: Record<string,number>;
  ranges?:Range[];
  experience?:BrandContent;
  documents?:DocumentCatalogue;
  oem?:OemCatalogue;
  query: ReturnType<typeof parseVehicleQuery>;
  items: VehicleEntry[];
  facets: Facet[];
  bounds: [number, number];
  total: number;
  totalPages: number;
  technicalSort: string[];
  universeCounts: Record<string, number>;
};

export async function Showroom({params}:{params:VehicleSearchParams}){
  const remote=await websiteListing<ApiShowroom>(vehiclesPath,params);
  const query=remote?.query??parseVehicleQuery(params);
  const all=vehicleRepository.all();
  return <main id="continut" className="vehicle-page"><ShowroomHero scooters={isScooterCatalogue(query)} />
    <div className="vehicle-wrap">
      <nav className="vehicle-universes" aria-label="Universul vehiculului">
        {universes.map(({slug})=>{const Icon=icons[slug];return <UniverseSelectorLink key={slug} universe={slug} active={slug===query.universe}>
          <Icon aria-hidden="true" /><span>{compactLabels[slug]}<small>({remote?.universeCounts[slug]??all.filter(item=>item.definition.universe===slug).length})</small></span>
        </UniverseSelectorLink>;})}
      </nav>
      <VehicleCatalogue query={query} supplied={remote} />
    </div>
    <ShowroomClosing universe={query.universe} />
  </main>;
}

/** Render the listing already requested by the parent, falling back to the local catalogue. */
export function VehicleCatalogue({query:initialQuery,brand,supplied}:{query:ReturnType<typeof parseVehicleQuery>;brand?:VehicleBrand;supplied?:ApiShowroom}){
  const remote=supplied;
  const query=remote?.query??initialQuery;
  const all=vehicleRepository.all();
  const entries=all.filter(item=>item.definition.universe===query.universe&&(!brand||item.brand.id===brand.id));
  const results=remote?[]:filterVehicles(query,true,undefined,brand?.id);
  const facet=(key:string,title:string,options:readonly (readonly [string,string])[],value:(item:typeof all[number])=>string|string[]):Facet=>{
    const matching=filterVehicles(query,true,key,brand?.id);
    return {key,title,choices:options.map(([id,label])=>({value:id,label,count:matching.filter(item=>[value(item)].flat().includes(id)).length}))};
  };
  const path=brand?vehicleBrandPath(brand.slug):vehiclesPath;
  const paramsFor=(page:number)=>path+"?"+serializeVehicleQuery({...query,page});
  const present=(options:readonly (readonly [string,string])[], read:(item:typeof all[number])=>string)=>brand?options.filter(([id])=>entries.some(entry=>read(entry)===id)):options;
  const typeFacet=facet("tip","Tip vehicul",present(vehicleTypes[query.universe],item=>item.definition.typeId),item=>item.definition.typeId);
  const facets=remote?.facets??[
    ...(!brand?[facet("marca","Producător",vehicleRepository.brands().filter(brand=>brand.universeIds.includes(query.universe)).map(brand=>[brand.id,brand.name]),item=>item.brand.id)]:[]),
    ...(typeFacet.choices.length>1?[typeFacet]:[]),
    facet("segment",brand?"Categorie":"Tip / Segment",present(vehicleSegments[query.universe],item=>item.definition.segment),item=>item.definition.segment),
    ...Object.entries(techFields).flatMap(([key,[label,unit]])=>{
      if(brand&&key==="cilindree"){
        const read=(item:typeof all[number])=>displacementRange(item.definition.specs.cilindree);
        const groups=present(displacementRanges,read);
        return groups.length?[facet(key,label,groups,read)]:[];
      }
      const values=[...new Set(entries.flatMap(item=>item.definition.specs[key]!==undefined?[String(item.definition.specs[key])]:[]))].sort((a,b)=>a.localeCompare(b,"ro",{numeric:true}));
      return values.length?[facet(key,label,values.map(id=>[id,id+(unit?" "+unit:"")]),item=>String(item.definition.specs[key]??""))]:[];
    }),
    facet("an","An model",[...new Set(entries.map(item=>item.definition.year))].sort().reverse().map(year=>[year,year]),item=>item.definition.year),
    facet("stoc","Disponibilitate",present(vehicleStatuses,item=>mainVariant(item.listing).availability),item=>mainVariant(item.listing).availability),
    facet("locatie","Locație",vehicleLocations,item=>[...mainVariant(item.listing).locationIds]),
  ];
  const prices=entries.flatMap(({listing})=>listing.price?[convertVehiclePrice(listing.price,query.currency)/100]:[]);
  const floor=Math.max(query.currency==="EUR"?0:100,Math.floor(Math.min(...(prices.length?prices:[0]))/100)*100);
  const ceiling=Math.max(floor+100,Math.ceil(Math.max(...(prices.length?prices:[0]))/100)*100);
  const perPage=6;
  const total=remote?.total??results.length;
  const pages=remote?.totalPages??Math.max(1,Math.ceil(results.length/perPage));
  const page=Math.min(query.page,pages);
  return <div className="vehicle-columns" data-listing-source={remote?"api":"fixture"}>
        <VehicleFilters key={query.search} query={query} facets={facets} bounds={remote?.bounds??[floor,ceiling]} manufacturer={Boolean(brand)} />
        <section className="vehicle-results" aria-label="Modele disponibile">
          <VehicleToolbar key={query.search} query={query} count={total} manufacturer={Boolean(brand)} label={brand?"Gama "+brand.name:isScooterCatalogue(query)?"Scutere":"Vehicule "+compactLabels[query.universe]} technicalSort={remote?.technicalSort??["cilindree","putere"].filter(key=>entries.every(item=>typeof item.definition.specs[key]==="number"))} />
          <ActiveVehicleFilters query={query} facets={facets} />
          {total?<ul className="vehicle-grid" data-view={query.view}>{(remote?.items??results.slice((page-1)*perPage,page*perPage)).map(item=><li key={item.definition.id}><VehicleCard entry={item} showManufacturer={!brand} manufacturerScoped={Boolean(brand)} query={{...query,page}} /></li>)}</ul>
            :<div className="vehicle-panel vehicle-empty"><h3>Niciun model pentru această selecție</h3><p>Schimbă filtrele sau caută după numele modelului.</p><Link className="vehicle-button outline" href={vehicleLink({univers:query.universe},path)}>Resetează filtrele</Link></div>}
          <CompareTray hideEmpty={Boolean(brand)} />
          <WebPagination page={page} pageSize={perPage} total={total} label="Pagini vehicule" href={paramsFor} scroll={false}/>
          <div className="vehicle-results-footer">
            <p className="vehicle-note">{remote?.items.some(item=>!item.listing.isDemo)?"Imagini ilustrative. Disponibilitatea și echiparea se confirmă la cerere.":"Modele, specificații, stocuri, fotografii și curs valutar demonstrative."}</p>
            <div><Link href={vehicleLink({univers:query.universe,moneda:query.currency,tip:isScooterCatalogue(query)?"scuter":undefined},vehiclesPath+"/marci")}>Vezi mărcile</Link><Link href={vehiclesPath+"/favorite"}>Vehicule favorite</Link></div>
          </div>
        </section>
      </div>;
}
