"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, Bike, CarFront, Grid3X3, List, MessageCircle, Search, Ship, Snowflake } from "lucide-react";
import { universes, type UniverseId } from "../../lib/adventure";
import { trackVehicle } from "../../lib/vehicles/analytics";
import { directoryHref, directoryLabel, directoryPath, directorySort, directoryTypes, type DirectoryQuery } from "../../lib/vehicles/directory";
import { ModalFrame } from "../modal-frame";
import { VehicleEnquiryForm } from "./actions";

const icons={moto:Bike,velo:Bike,"atv-ssv":CarFront,snow:Snowflake,marine:Ship};

export function DirectoryFilters({query,counts}:{query:DirectoryQuery;counts:Record<UniverseId,number>}){
  const router=useRouter();
  const [universe,setUniverse]=useState(query.universe);
  const [type,setType]=useState(query.type??"");
  const [search,setSearch]=useState(query.search);
  const selectUniverse=(next?:UniverseId)=>{
    const nextType=directoryTypes(next).some(([id])=>id===type)?type:undefined;
    setUniverse(next);
    setType(nextType??"");
    trackVehicle("directory-universe",{universe:next});
    const href=directoryHref({...query,universe:next,type:nextType,search:search.trim()});
    router.push(href,{scroll:false});
  };
  return <section className="directory-filters vehicle-panel" aria-label="Filtre pentru mărci">
    <form className="directory-form vehicle-form" action={directoryPath} onSubmit={event=>{
      event.preventDefault();
      trackVehicle("directory-filter",{universe,value:type||undefined});
      if(search.trim())trackVehicle("directory-search",{universe});
      router.push(directoryHref({...query,universe,type:type||undefined,search:search.trim()}),{scroll:false});
    }}>
      <label>Univers<select name="univers" aria-label="Univers" value={universe??""} onChange={event=>selectUniverse(universes.find(item=>item.slug===event.target.value)?.slug)}>
        <option value="">Toate universurile</option>{universes.map(item=><option key={item.slug} value={item.slug}>{item.name}</option>)}
      </select></label>
      <label>Tip vehicul<select name="tip" aria-label="Tip vehicul" value={type} onChange={event=>{setType(event.target.value);trackVehicle("directory-type",{universe,value:event.target.value||undefined});}}>
        <option value="">Toate tipurile</option>{directoryTypes(universe).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></label>
      <label className="directory-search">Nume producător<span><input type="search" name="q" placeholder="Caută un producător…" value={search} maxLength={90} onChange={event=>setSearch(event.target.value)} /><Search aria-hidden="true" /></span></label>
      {query.sort!=="relevanta"&&<input type="hidden" name="sortare" value={query.sort} />}
      {query.view==="list"&&<input type="hidden" name="vedere" value="lista" />}
      <button type="submit" className="vehicle-button primary">Filtrează mărcile</button>
    </form>
    <div className="directory-universes" aria-label="Selectează universul">
      {universes.map(item=>{const Icon=icons[item.slug];return <button key={item.slug} type="button" aria-pressed={universe===item.slug} onClick={()=>selectUniverse(item.slug)}>
        <Icon aria-hidden="true" /><span className="directory-universe-copy"><strong>{directoryLabel(item)}</strong><span>({counts[item.slug]})</span></span>
      </button>;})}
    </div>
  </section>;
}

export function DirectoryToolbar({query,count,source}:{query:DirectoryQuery;count:number;source?:string}){
  const router=useRouter();
  const universe=universes.find(item=>item.slug===query.universe);
  const hasSearch=Boolean(query.search);
  useEffect(()=>{trackVehicle("directory-view",{source:source&&["universe_navigation","universe_page","vehicle_discovery","footer"].includes(source)?source:undefined});},[source]);
  useEffect(()=>{if(!count)trackVehicle("directory-empty",{universe:query.universe,count});},[count,hasSearch,query.universe]);
  return <div className="directory-toolbar vehicle-toolbar">
    <div><h2 className="vehicle-title">{universe?(universe.slug==="velo"?"Mărci de biciclete":"Mărci "+directoryLabel(universe)):"Toate mărcile"}</h2><span aria-live="polite">{count} {count===1?"producător disponibil":"producători disponibili"}</span></div>
    <div className="vehicle-toolbar-actions">
      <label>Sortează după <select aria-label="Sortează după" value={query.sort} onChange={event=>{
        const sort=directorySort.find(([id])=>id===event.target.value)?.[0]??"relevanta";
        trackVehicle("directory-sort",{universe:query.universe,value:sort});
        router.push(directoryHref({...query,sort}),{scroll:false});
      }}>{directorySort.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
      <div role="group" aria-label="Afișare mărci">
        {([["grid","Grilă",Grid3X3],["list","Listă",List]] as const).map(([view,label,Icon])=><button key={view} type="button" aria-label={label} aria-pressed={view===query.view} onClick={()=>{
          trackVehicle("directory-view-mode",{universe:query.universe,value:view});
          router.push(directoryHref({...query,view}),{scroll:false});
        }}><Icon aria-hidden="true" /></button>)}
      </div>
    </div>
  </div>;
}

/** Load the dynamic manufacturer route on navigation to avoid speculative showroom queries. */
export function DirectoryBrandLink({href,slug,universe,source,children}:{href:string;slug:string;universe?:UniverseId;source:string;children:ReactNode}){
  return <Link className="directory-card" prefetch={false} href={href} onClick={()=>trackVehicle("directory-brand",{entry:slug,universe,source})}>{children}</Link>;
}

export function DirectoryConsultation({query}:{query:DirectoryQuery}){
  const [open,setOpen]=useState(false);
  const title="Contactează un specialist";
  return <>
    <button type="button" className="vehicle-button outline directory-contact" onClick={()=>{setOpen(true);trackVehicle("directory-consultation",{universe:query.universe});}}>
      <MessageCircle aria-hidden="true" />{title}<ArrowRight aria-hidden="true" />
    </button>
    {open&&<ModalFrame title={title} className="vehicle-dialog" close={()=>setOpen(false)}>
      <VehicleEnquiryForm type="information" context={{universe:query.universe,origin:"manufacturer_directory",entryPath:directoryPath}} onSuccess={()=>trackVehicle("manufacturer-enquiry",{universe:query.universe,source:"manufacturer_directory"})}>
        <div className="vehicle-form-fields">
          <label>Producătorul căutat<input name="brandPreference" defaultValue={query.search} maxLength={90} /></label>
          <label>Univers<select name="universe" aria-label="Univers" defaultValue={query.universe??""}><option value="">Alege universul</option>{universes.map(item=><option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
          <label>Tip vehicul<input name="vehicleType" defaultValue={directoryTypes(query.universe).find(([id])=>id===query.type)?.[1]} maxLength={80} /></label>
          <label>Model (opțional)<input name="modelPreference" maxLength={90} /></label>
        </div>
      </VehicleEnquiryForm>
    </ModalFrame>}
  </>;
}
