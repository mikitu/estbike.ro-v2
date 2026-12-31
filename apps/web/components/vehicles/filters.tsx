"use client";

import Link from "next/link";
import { usePathname,useRouter } from "next/navigation";
import { useState,useSyncExternalStore } from "react";
import { Grid3X3,List,Search,SlidersHorizontal,X } from "lucide-react";
import type { UniverseId } from "../../lib/adventure";
import { trackVehicle } from "../../lib/vehicles/analytics";
import { vehicleLink } from "../../lib/vehicles/config";
import { formatVehiclePrice } from "../../lib/vehicles/currency";
import { serializeVehicleQuery,vehicleSort,type VehicleQuery } from "../../lib/vehicles/query";

export type Facet={key:string;title:string;choices:{value:string;label:string;count:number}[]};
function useFilters(query:VehicleQuery){
  const router=useRouter();
  const pathname=usePathname();
  return (key:string,value:string|string[]|undefined)=>{
    const params=serializeVehicleQuery(query);
    if(key!=="pagina")params.delete("pagina");
    if(value===undefined||!value.length)params.delete(key);
    else params.set(key,Array.isArray(value)?value.join(","):value);
    router.push(pathname+"?"+params.toString(),{scroll:false});
    trackVehicle(key==="sortare"?"sort":key==="vedere"?"view":"filter",{universe:query.universe});
  };
}
function choiceState(query:VehicleQuery,key:string):string[]{
  const facets:Record<string,string[]|undefined>={marca:query.brands,tip:query.types,segment:query.segments,stoc:query.statuses,locatie:query.locations,an:query.years,...query.technical};
  return facets[key]??[];
}
function updateChoice(query:VehicleQuery,key:string,id:string){
  const existing=choiceState(query,key);
  return existing.includes(id)?existing.filter(value=>value!==id):[...existing,id];
}
function FacetGroup({facet,query,manufacturer=false}:{facet:Facet;query:VehicleQuery;manufacturer?:boolean}){
  const [search,setSearch]=useState("");
  const [expanded,setExpanded]=useState(false);
  const filter=useFilters(query);
  const active=choiceState(query,facet.key);
  const filtered=facet.choices.filter(item=>item.label.toLowerCase().includes(search.toLowerCase()));
  const collapsedCount=manufacturer&&["segment","stoc"].includes(facet.key)?facet.choices.length:facet.key==="stoc"?1:facet.key==="segment"?5:6;
  const displayed=expanded||search?filtered:filtered.slice(0,collapsedCount);
  const choices=[...displayed,...filtered.filter(item=>active.includes(item.value)&&!displayed.includes(item))];
  return <details className="vehicle-facet" open={active.length>0||(manufacturer?["segment","cilindree","an","stoc"]:["marca","segment","stoc"]).includes(facet.key)}>
    <summary>{facet.title}</summary>
    {facet.key==="marca"&&expanded&&<label className="vehicle-facet-search">Caută producător<input value={search} onChange={event=>setSearch(event.target.value)} type="search" /></label>}
    {choices.map(item=><label className="vehicle-check" key={item.value}><input type="checkbox" key={item.value+":"+active.includes(item.value)} defaultChecked={active.includes(item.value)}
      onChange={()=>filter(facet.key,updateChoice(query,facet.key,item.value))} /><span>{item.label} <span className="vehicle-option-count">({item.count})</span></span></label>)}
    {facet.choices.length>collapsedCount&&<button className="vehicle-text" type="button" onClick={()=>{setExpanded(!expanded);if(expanded)setSearch("");}}>{expanded?"Vezi mai puține":"Vezi toate"}</button>}
  </details>;
}
function PriceFilter({query,bounds,onCurrency}:{query:VehicleQuery;bounds:[number,number];onCurrency:(value:string)=>void}){
  const router=useRouter();
  const pathname=usePathname();
  const rangeMin=Math.min(query.min??bounds[0],bounds[0]);
  const rangeMax=Math.max(query.max??bounds[1],bounds[1]);
  const [low,setLow]=useState(String(query.min??bounds[0]));
  const [high,setHigh]=useState(String(query.max??bounds[1]));
  const minValue=Math.min(Number(low)||0,Number(high)||rangeMax);
  const maxValue=Math.max(Number(low)||0,Number(high)||rangeMax);
  return <details className="vehicle-facet vehicle-price-filter" open>
    <summary>Preț</summary>
    <form onSubmit={event=>{
      event.preventDefault();
      const params=serializeVehicleQuery(query);params.delete("pagina");
      if(low)params.set("pretMin",String(Math.min(Number(low),Number(high)||Number(low))));
      else params.delete("pretMin");
      if(high)params.set("pretMax",String(Math.max(Number(low)||0,Number(high))));
      else params.delete("pretMax");
      router.push(pathname+"?"+params.toString(),{scroll:false});trackVehicle("filter",{universe:query.universe});
    }}>
      <div className="vehicle-range">
        <div style={{left:(minValue-rangeMin)/(rangeMax-rangeMin)*100+"%",right:(rangeMax-maxValue)/(rangeMax-rangeMin)*100+"%"}} />
        <input type="range" min={rangeMin} max={rangeMax} value={minValue} aria-label="Interval preț minim" onChange={event=>setLow(String(Math.min(Number(event.target.value),maxValue)))} />
        <input type="range" min={rangeMin} max={rangeMax} value={maxValue} aria-label="Interval preț maxim" onChange={event=>setHigh(String(Math.max(Number(event.target.value),minValue)))} />
      </div>
      <div className="vehicle-price-range-label">{formatVehiclePrice(minValue*100,query.currency)} – {formatVehiclePrice(maxValue*100,query.currency)}</div>
      <details className="vehicle-price-manual"><summary>Interval și monedă</summary>
        <label className="vehicle-currency">Monedă preț<select aria-label="Monedă preț" value={query.currency} onChange={event=>onCurrency(event.target.value)}><option value="EUR">EUR</option><option value="RON">RON</option></select></label>
        <div className="vehicle-price-inputs"><label>Minim<input type="number" min="0" max="9999999" value={low} onChange={event=>setLow(event.target.value)} /></label>
          <label>Maxim<input type="number" min="0" max="9999999" value={high} onChange={event=>setHigh(event.target.value)} /></label></div>
      </details>
      <button type="submit" className="vehicle-button outline">Aplică prețul</button>
    </form>
  </details>;
}

const mobileFilterQuery="(max-width: 680px)";
const subscribeMobile=(listener:()=>void)=>{
  const media=window.matchMedia(mobileFilterQuery);
  media.addEventListener("change",listener);
  return ()=>media.removeEventListener("change",listener);
};
export function VehicleFilters({query,facets,bounds,manufacturer=false}:{query:VehicleQuery;facets:Facet[];bounds:[number,number];manufacturer?:boolean}){
  const replace=useFilters(query);
  const router=useRouter();
  const pathname=usePathname();
  const mobile=useSyncExternalStore(subscribeMobile,()=>matchMedia(mobileFilterQuery).matches,()=>false);
  const [mobileOpen,setMobileOpen]=useState(false);
  const [search,setSearch]=useState(query.search);
  const groups=(keys:string[])=>facets.filter(facet=>keys.includes(facet.key)).map(facet=><FacetGroup key={query.universe+facet.key} facet={facet} query={query} manufacturer={manufacturer} />);
  return <details className="vehicle-filters vehicle-panel" tabIndex={mobile?undefined:0} open={!mobile||mobileOpen}>
    <summary className="vehicle-filters-title" onClick={event=>{event.preventDefault();if(mobile)setMobileOpen(!mobileOpen);}}><span className="vehicle-title"><SlidersHorizontal aria-hidden="true" />Filtrare modele</span></summary>
    <div className="vehicle-filters-body">
      <button className="vehicle-reset vehicle-text" type="button" onClick={()=>router.push(vehicleLink({univers:query.universe},pathname),{scroll:false})}>Resetează</button>
      {groups(manufacturer?["segment","cilindree","an"]:["marca","tip","segment","cilindree","an"])}
      {manufacturer&&groups(["stoc"])}
      {!manufacturer&&<details className="vehicle-facet"><summary>Caracteristici tehnice</summary>
        {groups(facets.filter(facet=>!["marca","tip","segment","cilindree","an","stoc","locatie"].includes(facet.key)).map(facet=>facet.key))}
      </details>}
      <PriceFilter key={[query.universe,query.currency,query.min,query.max].join("-")} query={query} bounds={bounds} onCurrency={currency=>{
        const params=serializeVehicleQuery(query);params.delete("pretMin");params.delete("pretMax");params.delete("pagina");params.set("moneda",currency);
        router.push(pathname+"?"+params.toString(),{scroll:false});
      }} />
      {manufacturer?<details className="vehicle-facet"><summary>Alte filtre</summary>
        {groups(facets.filter(facet=>!["marca","segment","cilindree","an","stoc"].includes(facet.key)).map(facet=>facet.key))}
      </details>:groups(["stoc","locatie"])}
      <details className="vehicle-facet" open={Boolean(query.search)}><summary>Caută un model</summary>
        <form className="vehicle-search-inline" onSubmit={event=>{event.preventDefault();replace("q",search.trim());}}>
          <label className="sr-only" htmlFor="vehicle-query">Caută un model</label><input id="vehicle-query" type="search" value={search} placeholder="Caută un model" onChange={event=>setSearch(event.target.value)} />
          <button type="submit" aria-label="Caută modele"><Search aria-hidden="true" /></button>
        </form>
      </details>
      {query.search&&<button className="vehicle-text" type="button" onClick={()=>replace("q",undefined)}>Șterge căutarea</button>}
    </div>
  </details>;
}

export function VehicleToolbar({query,count,label,technicalSort,manufacturer=false}:{query:VehicleQuery;count:number;label:string;technicalSort:string[];manufacturer?:boolean}){
  const filter=useFilters(query);
  return <>
    <div className="vehicle-toolbar">
      <div><h2 className="vehicle-title">{label}</h2><span aria-live="polite">{count} {manufacturer?(count===1?"model disponibil":"modele disponibile"):(count===1?"model găsit":"modele găsite")}</span></div>
      <div className="vehicle-toolbar-actions">
        <label>Sortează după <select aria-label="Sortează după" value={query.sort} onChange={event=>filter("sortare",event.target.value)}>
          {vehicleSort.filter(([id])=>!["cilindree","putere"].includes(id)||technicalSort.includes(id)).map(([id,label])=><option value={id} key={id}>{label}</option>)}</select></label>
        <div role="group" aria-label="Afișare modele"><button type="button" aria-label="Grilă" aria-pressed={query.view==="grid"} onClick={()=>filter("vedere",undefined)}><Grid3X3 aria-hidden="true" /></button>
          <button type="button" aria-label="Listă" aria-pressed={query.view==="list"} onClick={()=>filter("vedere","lista")}><List aria-hidden="true" /></button></div>
      </div>
    </div>

  </>;
}

export function ActiveVehicleFilters({query,facets}:{query:VehicleQuery;facets:Facet[]}){
  const filter=useFilters(query);
  const active=facets.flatMap(facet=>facet.choices.filter(choice=>choiceState(query,facet.key).includes(choice.value)).map(choice=>({key:facet.key,...choice})));
  if(!query.search&&!active.length&&query.min===undefined&&query.max===undefined)return null;
  return <div className="vehicle-chips" aria-label="Filtre active">
    {query.search&&<button type="button" onClick={()=>filter("q",undefined)}>{query.search}<X aria-hidden="true" /></button>}
    {active.map(choice=><button type="button" key={choice.key+choice.value} onClick={()=>filter(choice.key,updateChoice(query,choice.key,choice.value))}>{choice.label}<X aria-hidden="true" /></button>)}
    {query.min!==undefined&&<button type="button" onClick={()=>filter("pretMin",undefined)}>Min {formatVehiclePrice(query.min*100,query.currency)}<X aria-hidden="true" /></button>}
    {query.max!==undefined&&<button type="button" onClick={()=>filter("pretMax",undefined)}>Max {formatVehiclePrice(query.max*100,query.currency)}<X aria-hidden="true" /></button>}
  </div>;
}

export function UniverseSelectorLink({universe,children,active}:{universe:UniverseId;children:React.ReactNode;active:boolean}){
  return <Link href={vehicleLink({univers:universe})} aria-current={active?"page":undefined} scroll={false} onClick={()=>trackVehicle("universe",{universe})}>{children}</Link>;
}
