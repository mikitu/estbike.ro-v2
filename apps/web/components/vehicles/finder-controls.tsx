"use client";
import {useSearchParams} from "next/navigation";
import {useGarageVehicles} from "../service/garage-store";
import type {OemModel} from "./brand-content";
import {normalizeSearch} from "../../lib/shop/types";

type Patch=Record<string,string|undefined>;
export function useFinder(models:OemModel[],brand:string){
  const search=useSearchParams();
  const get=(k:string)=>search.get(k)??"";
  const url=(values:Patch={},reset=false)=>{
    const next=new URLSearchParams(search);
    next.delete("pagina");
    if(reset)for(const key of Array.from(next.keys()))if(!["univers","tab","catalog","sursa"].includes(key))next.delete(key);
    for(const [key,value] of Object.entries(values))if(value)next.set(key,value);else next.delete(key);
    return "?"+next.toString();
  };
  function set(values:Patch,reset=false,replace=false){
    const href=url(values,reset);
    if(replace)window.history.replaceState(null,"",href);
    else window.history.pushState(null,"",href);
  }
  const model=models.find(m=>m.slug===get("model"));
  const years=Array.from(new Set([...(model?.years??[]),...(model?.variants??[]).flatMap(v=>v.year?[v.year]:[])])).sort((a,b)=>b-a);
  const year=years.find(y=>String(y)===get("an"));
  const variants=model?.variants.filter(v=>v.year===year||(!v.year&&!years.length))??[];
  const variant=variants.find(v=>v.id===get("varianta"));
  const vehicles=useGarageVehicles().flatMap(v=>{
    if(normalizeSearch(v.manufacturer)!==normalizeSearch(brand))return [];
    const match=models.find(m=>v.definitionId===m.id)??models.find(m=>normalizeSearch(m.name)===normalizeSearch(v.model));
    return match?[{saved:v,match}]:[];
  });
  function choose(id:string){
    const entry=vehicles.find(v=>v.saved.id===id);
    if(!entry)return;
    const {match,saved}=entry;
    const exact=match.variants.filter(v=>String(v.year)===saved.year&&v.label===saved.version);
    set({model:match.slug,an:saved.year,varianta:exact.length===1?exact[0].id:undefined,cautat:undefined});
  }
  const garage=vehicles.length>0&&<label className="finder-garage">Alege din My Garage
    <select value="" onChange={e=>choose(e.target.value)}><option value="">Alege vehiculul</option>
      {vehicles.map(({saved:v})=><option key={v.id} value={v.id}>{[v.nickname,v.model,v.year,v.version].filter(Boolean).join(" · ")}</option>)}</select></label>;
  const controls=[
    <label key="model">Model {brand}<select value={model?.slug??""} onChange={e=>set({model:e.target.value,an:"",varianta:"",cautat:""})}>
      <option value="">Model {brand}</option>{models.map(m=><option key={m.slug} value={m.slug}>{m.name}</option>)}</select></label>,
    <label key="year">An model<select disabled={!years.length} value={year??""} onChange={e=>set({an:e.target.value,varianta:"",cautat:""})}>
      <option value="">An model</option>{years.map(y=><option key={y}>{y}</option>)}</select></label>,
    <label key="variant">Configurație<select disabled={!variants.length} value={variant?.id??""} onChange={e=>set({varianta:e.target.value,cautat:""})}>
      <option value="">Configurație</option>{variants.map(v=><option key={v.id} value={v.id}>{v.label}</option>)}</select></label>
  ];
  return {get,set,url,model,year,variant,variants,years,controls,garage,
    details:{model:model?.name,year:year?.toString(),configuration:variant?.label}};
}
