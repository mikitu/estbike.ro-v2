"use client";

import Image from "next/image";
import type { components } from "../../../packages/contracts/api";
import { ChevronDown, X } from "lucide-react";
import { OptionCounts, withCount } from "./option-counts";
import { useContext, useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { findOptions, findShowroomOptions, type OptionKind, type ShowroomOptionContext } from "../lib/catalogue-options";
import { catalogueSearchDelay } from "../lib/pagination";
import { PaginationControls } from "./pagination";

export type CatalogueOption = { id:string; label:string; productIdentity?:components["schemas"]["VehicleFitmentOption"]; logoId?:string; logoSrc?:string; isDemo?:boolean; reason?:"demo"|"archived"|"listing_exists"|null };
type Option = CatalogueOption & { count?:number|null };
const reasons = {
  demo:"Înregistrare demonstrativă. Asocierile acceptă doar date operaționale.",
  archived:"Înregistrare arhivată.",
  listing_exists:"Configurația are deja o listare comercială.",
};

export function CatalogueCombobox({kind,name,label,selected,required=true,showroom,scope: optionScope,onSelection,applyOnSelection=false}:{
  kind:OptionKind;name:string;label:string;selected?:Option;required?:boolean;showroom?:ShowroomOptionContext;
  applyOnSelection?:boolean;
  scope?:string;
  onSelection?:(option:Option|undefined)=>void;
}) {
  const loadCounts=useContext(OptionCounts);
  const id=useId();
  const input=useRef<HTMLInputElement>(null);
  const hidden=useRef<HTMLInputElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const apply=useRef(false);
  const [choice,setChoice]=useState(selected);
  const [term,setTerm]=useState("");
  const [open,setOpen]=useState(false);
  const [offset,setOffset]=useState(0);
  const [active,setActive]=useState(-1);
  const [retry,setRetry]=useState(0);
  const [state,setState]=useState<{status:"loading"|"ready"|"error";items:Option[];hasMore:boolean}>({
    status:"loading",items:[],hasMore:false,
  });
  const shownChoice=choice?.id===selected?.id ? choice??selected : choice;
  const allowed=Boolean(shownChoice&&!shownChoice.reason);
  const scope=showroom?.scope;
  const usage=showroom?.usage;
  useEffect(()=>{
    input.current?.setCustomValidity(shownChoice?.reason ? reasons[shownChoice.reason] :
      required&&!allowed ? "Alege o opțiune din rezultate." : "");
  },[allowed,required,shownChoice?.reason]);
  useEffect(()=>{
    if(open) input.current?.focus();
  },[open]);
  useEffect(()=>{
    if(apply.current) {
      apply.current=false;
      hidden.current?.form?.requestSubmit();
    }
  },[choice]);
  useEffect(()=>{
    const form=hidden.current?.form;
    if (!form||required||(!applyOnSelection&&usage!=="browse")) return;
    function reset() {
      setChoice(undefined);setTerm("");setOffset(0);setActive(-1);setOpen(false);
    }
    form.addEventListener("reset",reset);
    return ()=>form.removeEventListener("reset",reset);
  },[applyOnSelection,required,usage]);
  useEffect(()=>{
    if (!open) return;
    let current=true;
    const timer=setTimeout(async()=>{
      setState({status:"loading",items:[],hasMore:false});
      try {
        const showroomPage=(kind==="manufacturer"||applyOnSelection||usage)&&(kind==="manufacturer"||kind==="vehicleModel"||kind==="vehicle")
          ? await findShowroomOptions(kind,term.trim(),offset,{scope:loadCounts&&usage==="browse"?"all":scope,usage:usage??"associate"},shownChoice?.id)
          : undefined;
        const page=showroomPage??await findOptions(kind,term.trim(),offset,optionScope);
        if (!current) return;
        const selected=showroomPage?.selected;
        const options=loadCounts&&selected&&!term&&!offset&&!page.items.some(item=>item.id===selected.id)
          ? [selected,...page.items] : page.items;
        const counts=loadCounts?await loadCounts(options.map(item=>[name,item.id])).catch(()=>[]):[];
        if (!current) return;
        setState({status:"ready",items:options.map((item,i)=>({...item,count:counts[i]})),hasMore:page.hasMore});
        if (showroomPage?.selected) {
          const resolved=showroomPage.selected;
          setChoice(prev=>prev?.id===resolved.id ? resolved : prev);
        }
      } catch {
        if (current) setState({status:"error",items:[],hasMore:false});
      }
    },term ? catalogueSearchDelay : 0);
    return ()=>{current=false;clearTimeout(timer);};
  },[loadCounts,name,applyOnSelection,kind,offset,open,optionScope,retry,scope,shownChoice?.id,term,usage]);
  useEffect(()=>{
    if(active>=0) document.getElementById(id+"-"+active)?.scrollIntoView({block:"nearest"});
  },[active,id]);

  const selectedInScope=shownChoice&&(scope==="demo"?shownChoice.isDemo:scope==="operational"?!shownChoice.isDemo:true);
  const items=!term&&offset===0&&selectedInScope&&shownChoice&&!state.items.some(item=>item.id===shownChoice.id)
    ? [shownChoice,...state.items] : state.items;
  const current=items[active];
  function choose(item:Option) {
    if(item.reason||item.count===0)return;
    apply.current=applyOnSelection&&shownChoice?.id!==item.id;
    setChoice(item);setTerm("");setOffset(0);setOpen(false);setActive(-1);
    trigger.current?.focus();
    onSelection?.(item);
  }
  function onKey(event:KeyboardEvent<HTMLInputElement>) {
    if(event.key==="Escape"&&open) {
      event.preventDefault();event.stopPropagation();setOpen(false);setActive(-1);
      trigger.current?.focus();
    } else if(event.key==="ArrowDown"||event.key==="ArrowUp") {
      event.preventDefault();setOpen(true);
      const step=event.key==="ArrowDown"?1:-1;
      let next=active<0 && step===-1?0:active;
      for(let i=0;i<items.length;i++){
        next=(next+step+items.length)%items.length;
        if(items[next].count!==0&&!items[next].reason){setActive(next);break;}
      }
    } else if(event.key==="Enter"&&open) {
      event.preventDefault();
      if(current)choose(current);
    }
  }

  function clear() {
    apply.current=applyOnSelection&&Boolean(shownChoice);
    setChoice(undefined);onSelection?.(undefined);setTerm("");setOffset(0);setActive(-1);
    setOpen(false);trigger.current?.focus();
  }
  const placeholder = required ? "Alege din rezultate" :
    kind === "manufacturer" ? "Toți producătorii" : kind === "vehicleModel" ? "Toate modelele" :
    kind === "salesAssignee" ? "Toți responsabilii" : "Nicio selecție";
  const searchInput=<input ref={input} id={id} type="search" role="combobox"
    aria-label={"Caută "+label.toLocaleLowerCase("ro")}
    value={term}
    aria-expanded={open} aria-controls={id+"-list"} aria-autocomplete="list" aria-required={required}
    aria-activedescendant={open&&current ? id+"-"+active : undefined}
    aria-describedby={shownChoice?.reason ? id+"-reason" : undefined}
    placeholder={"Caută "+label.toLocaleLowerCase("ro")+"…"} maxLength={120} autoComplete="off"
    onInvalid={event=>{event.preventDefault();setOpen(true);}}
    onClick={()=>setOpen(true)} onKeyDown={onKey}
    onChange={event=>{setTerm(event.target.value);setOffset(0);setActive(-1);setOpen(true);setState({status:"loading",items:[],hasMore:false});}}/>;
  return <div className="catalogue-picker catalogue-combobox" data-dropdown onBlur={event=>{
    if(!event.currentTarget.contains(event.relatedTarget)){setOpen(false);setActive(-1);}
  }}>
    <label htmlFor={id+"-trigger"}>{label}</label>
    <input ref={hidden} type="hidden" name={name} value={allowed ? shownChoice?.id : ""}/>
    <div className="catalogue-combobox-field">
      <button ref={trigger} id={id+"-trigger"} className="km0-action catalogue-combobox-trigger" type="button"
        aria-expanded={open} aria-controls={open ? id+"-list" : undefined} aria-haspopup="listbox" title={shownChoice?.label}
        onKeyDown={event=>{if(event.key==="ArrowDown"){event.preventDefault();setOpen(true);}}}
        onClick={()=>{setOpen(!open);setActive(-1);}}>
        {shownChoice&&<OptionLogo item={shownChoice}/>}
        <span>{shownChoice?.label ?? placeholder}</span><ChevronDown size={16}/>
      </button>
      {shownChoice&&<button className="catalogue-combobox-clear" type="button" aria-label={"Șterge selecția: "+label}
        onClick={clear}><X size={15}/></button>}
    </div>
    {shownChoice?.reason&&<small id={id+"-reason"}>{reasons[shownChoice.reason]}</small>}
    <div className="catalogue-combobox-popup" hidden={!open}>
      <div className="catalogue-combobox-search">{searchInput}</div>
      {open&&<><ul role="listbox" id={id+"-list"} aria-label={label} aria-busy={state.status==="loading"}>
        {items.map((item,index)=><li key={item.id} role="option" id={id+"-"+index} data-active={active===index||undefined}
          aria-selected={shownChoice?.id===item.id} aria-disabled={item.count===0||Boolean(item.reason)||undefined}
          onMouseDown={event=>event.preventDefault()} onClick={()=>choose(item)}>
          <OptionLogo item={item}/>
          <span>{withCount(item.label,item.count)}{item.reason?<small>{reasons[item.reason]}</small>:item.isDemo?<small>Date demonstrative</small>:null}</span>
        </li>)}
      </ul>
      {state.status==="loading"&&<p role="status">Se încarcă…</p>}
      {state.status==="error"&&<p role="alert">Lista nu a putut fi încărcată.{" "}
        <button type="button" onClick={()=>setRetry(value=>value+1)}>Reîncearcă</button></p>}
      {state.status==="ready"&&!items.length&&<p role="status">Nicio opțiune pentru această căutare.</p>}
      <PaginationControls compact hideSingle label={"Paginare "+label.toLocaleLowerCase("ro")}
        busy={state.status==="loading"} error={state.status==="error"}
        page={{limit:20,offset,count:state.items.length,hasMore:state.hasMore}}
        onChange={page=>{setOffset(page.offset);setActive(-1);input.current?.focus();}}/></>}
    </div>
  </div>;
}

function OptionLogo({item}:{item:Option}) {
  const src=item.logoId?"/showroom-media/"+item.logoId:item.logoSrc;
  if(!src) return null;
  return <Image className="catalogue-combobox-logo" src={src} width={32} height={22} alt="" unoptimized/>;
}
