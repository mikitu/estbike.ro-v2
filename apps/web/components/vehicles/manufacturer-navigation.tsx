"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { normalizeSearch } from "../../lib/shop/types";
import { trackVehicle } from "../../lib/vehicles/analytics";
import { type ManufacturerTab } from "../../lib/vehicles/manufacturers";
import type { VehicleBrand, VehicleEntry } from "../../lib/vehicles/types";
import { vehicleBrandPath, vehicleLink } from "../../lib/vehicles/config";
import { garagePath } from "../../lib/service/config";
import { ModalFrame } from "../modal-frame";
import { RecommendationFields, VehicleEnquiryForm } from "./actions";
import { useGarageVehicles } from "../service/garage-store";

const entrySources=new Set(["universe_navigation","universe_page","manufacturer_directory","vehicle_discovery","vehicle_details","homepage","global_search","adventure_hub","my_garage","footer"]);
const normalizeSource=(value?:string)=>value&&entrySources.has(value)?value:undefined;

/** Load the dynamic manufacturer route on navigation to avoid speculative showroom queries. */
export function ManufacturerNavigation({brand, active, links, source}:{
  brand:VehicleBrand; active:ManufacturerTab; source?:string;
  links:readonly { id:ManufacturerTab; label:string; href:string }[];
}){
  const tabs = useRef<HTMLElement>(null);
  useEffect(()=>{trackVehicle("manufacturer-tab", {entry:brand.slug, tab:active});},[brand.slug,active]);
  useEffect(()=>{trackVehicle("manufacturer", {entry:brand.slug,source:normalizeSource(source)});},[brand.slug,source]);

  useEffect(() => {
    const navigation = tabs.current;
    const current = navigation?.querySelector<HTMLAnchorElement>('[aria-current="page"]');
    if (!navigation || !current) return;
    const start = current.offsetLeft;
    const end = start + current.offsetWidth;
    if (start < navigation.scrollLeft) navigation.scrollLeft = start;
    else if (end > navigation.scrollLeft + navigation.clientWidth) navigation.scrollLeft = end - navigation.clientWidth;
  }, [active]);

  return <nav ref={tabs} className="manufacturer-tabs" aria-label={"Informații "+brand.name}>
    {links.map(({id,label,href})=><Link key={id} href={href} prefetch={false} aria-current={active===id?"page":undefined} scroll={false}>
      {label}
    </Link>)}
  </nav>;
}

export function ManufacturerGarage({brand, entries}:{brand:VehicleBrand;entries:readonly VehicleEntry[]}){
  const saved=useGarageVehicles().find(item=>normalizeSearch(item.manufacturer)===normalizeSearch(brand.name));
  if(!saved)return null;
  const match=entries.find(({definition})=>definition.id===saved.definitionId)
    ??entries.find(({definition})=>normalizeSearch(definition.model)===normalizeSearch(saved.model)&&definition.year===saved.year);
  const details=match?vehicleLink({tab:"accesorii",model:match.definition.slug,an:match.definition.year,univers:match.definition.universe},vehicleBrandPath(brand.slug)):undefined;
  return <aside className="vehicle-panel manufacturer-garage">
    <span>În My Garage · <strong>{saved.manufacturer} {saved.model}</strong></span>
    {details&&<Link href={details} className="vehicle-text" scroll={false}>Vezi accesoriile pentru model</Link>}
    <Link href={garagePath} className="vehicle-text">Deschide My Garage</Link>
  </aside>;
}


export function ManufacturerEnquiry({brand,universe,topic,definitionId,variantId,details,action,recommendation}:{
  brand:VehicleBrand; universe:VehicleEntry["definition"]["universe"]; topic:"gamă"|"accesorii"|"service"|"tehnologii"|"documente"; details?:Record<string,string|undefined>;action?:string;recommendation?:boolean;
  definitionId?:string; variantId?:string;
}){
  const [open,setOpen]=useState(false);
  const label=action??(topic==="tehnologii"?"Solicită informații tehnice":topic==="gamă"?"Solicită informații despre "+brand.name:topic==="accesorii"?"Întreabă despre accesorii":"Întreabă despre întreținere");
  return <>
    <button type="button" className="vehicle-button outline" onClick={()=>setOpen(true)}><MessageCircle aria-hidden="true" />{label}</button>
    {open&&<ModalFrame title={label} className="vehicle-dialog" close={()=>setOpen(false)}>
      {details&&Object.values(details).some(Boolean)&&<p>{Object.values(details).filter(Boolean).join(" · ")}</p>}
      <VehicleEnquiryForm type={recommendation?"recommendation":"information"} context={{
        ...details,manufacturerId:brand.id,manufacturer:brand.name,origin:"manufacturer",entryPath:vehicleBrandPath(brand.slug),topic,universe,definitionId,variantId,
      }} onSuccess={()=>trackVehicle("manufacturer-enquiry",{entry:brand.id,universe})}>{recommendation&&<RecommendationFields universe={universe} brandName={brand.name}/>}</VehicleEnquiryForm>
    </ModalFrame>}
  </>;
}
