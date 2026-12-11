"use client";

import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import { useId,useState,type ReactNode } from "react";
import { FilterToolbar } from "../../components/filter-toolbar";

export function RegistryFilters({path,label,resetHref,children,advanced,active=[]}:{
  path:string;label:string;resetHref:string;children:ReactNode;advanced?:ReactNode;
  active?:{key:string;label:string;href:string;advanced:boolean}[];
}) {
  const [open,setOpen]=useState(false);
  const id=useId();
  const advancedCount=active.filter(filter=>filter.advanced).length;
  return <FilterToolbar path={path} label={label} resetHref={resetHref} className="showroom-filters">
    {children}
    {advanced&&<button type="button" className="km0-action" aria-expanded={open} aria-controls={id}
      onClick={()=>setOpen(!open)}><SlidersHorizontal size={16}/> Filtre avansate{advancedCount>0&&<span>{advancedCount}</span>}</button>}
    <button className="km0-action" type="submit">Aplică filtrele</button>
    {advanced&&<div id={id} className="showroom-advanced" hidden={!open}>{advanced}</div>}
    {active.length>0&&<ul className="showroom-filter-chips" aria-label="Filtre aplicate">{active.map(filter=><li key={filter.key}>
      <Link href={filter.href} aria-label={"Elimină filtrul "+filter.label}>{filter.label}<X size={13}/></Link>
    </li>)}</ul>}
  </FilterToolbar>;
}
