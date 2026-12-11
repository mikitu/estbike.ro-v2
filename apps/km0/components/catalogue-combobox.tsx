"use client";

import Image from "next/image";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { findOptions, findShowroomOptions, type OptionKind, type ShowroomOptionContext } from "../lib/catalogue-options";
import { catalogueSearchDelay } from "../lib/pagination";
import { PaginationControls } from "./pagination";

export type CatalogueOption = { id:string; label:string; logoId?:string; logoSrc?:string; isDemo?:boolean; reason?:"demo"|"archived"|"listing_exists"|null };
type Option = CatalogueOption;
const reasons = {
  demo:"Înregistrare demonstrativă. Asocierile acceptă doar date operaționale.",
  archived:"Înregistrare arhivată.",
  listing_exists:"Configurația are deja o listare comercială.",
};

export function CatalogueCombobox({kind,name,label,selected,required=true,showroom,onSelection,applyOnSelection=false}:{
  kind:OptionKind;name:string;label:string;selected?:Option;required?:boolean;showroom?:ShowroomOptionContext;
  applyOnSelection?:boolean;
  onSelection?:(option:Option|undefined)=>void;
}) {
  const id=useId();
  const input=useRef<HTMLInputElement>(null);
  const hidden=useRef<HTMLInputElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const apply=useRef(false);
  const dropdown=kind==="manufacturer";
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
    if(dropdown&&open) input.current?.focus();
  },[dropdown,open]);
  useEffect(()=>{
    if(apply.current) {
      apply.current=false;
      hidden.current?.form?.requestSubmit();
    }
  },[choice]);
  useEffect(()=>{
    const form=hidden.current?.form;
    if (!form||required||usage!=="browse") return;
    function reset() {
      setChoice(undefined);setTerm("");setOffset(0);setActive(-1);setOpen(false);
    }
    form.addEventListener("reset",reset);
    return ()=>form.removeEventListener("reset",reset);
  },[required,usage]);
  useEffect(()=>{
    if (!open) return;
    let current=true;
    const timer=setTimeout(async()=>{
      setState({status:"loading",items:[],hasMore:false});
      try {
        const showroomPage=(dropdown||usage)&&(kind==="manufacturer"||kind==="vehicleModel"||kind==="vehicle")
          ? await findShowroomOptions(kind,term.trim(),offset,{scope,usage:usage??"associate"},shownChoice?.id)
          : undefined;
        const page=showroomPage??await findOptions(kind,term.trim(),offset);
        if (!current) return;
        setState({status:"ready",items:page.items,hasMore:page.hasMore});
        if (showroomPage?.selected) {
          const resolved=showroomPage.selected;
          setChoice(prev=>prev?.id===resolved.id ? resolved : prev);
        }
      } catch {
        if (current) setState({status:"error",items:[],hasMore:false});
      }
    },term ? catalogueSearchDelay : 0);
    return ()=>{current=false;clearTimeout(timer);};
  },[dropdown,kind,offset,open,retry,scope,shownChoice?.id,term,usage]);
  useEffect(()=>{
    if(active>=0) document.getElementById(id+"-"+active)?.scrollIntoView({block:"nearest"});
  },[active,id]);

  const selectedInScope=shownChoice&&(scope==="demo"?shownChoice.isDemo:scope==="operational"?!shownChoice.isDemo:true);
  const items=!term&&offset===0&&selectedInScope&&shownChoice&&!state.items.some(item=>item.id===shownChoice.id)
    ? [shownChoice,...state.items] : state.items;
  const current=items[active];
  function choose(item:Option) {
    if(item.reason)return;
    apply.current=applyOnSelection&&shownChoice?.id!==item.id;
    setChoice(item);setTerm("");setOffset(0);setOpen(false);setActive(-1);
    if(dropdown) trigger.current?.focus();
    onSelection?.(item);
  }
  function onKey(event:KeyboardEvent<HTMLInputElement>) {
    if(event.key==="Escape"&&open) {
      event.preventDefault();event.stopPropagation();setOpen(false);setActive(-1);
      if(dropdown) trigger.current?.focus();
    } else if(event.key==="ArrowDown"||event.key==="ArrowUp") {
      event.preventDefault();setOpen(true);
      if(items.length) setActive(active<0 ? (event.key==="ArrowDown"?0:items.length-1)
        : (active+(event.key==="ArrowDown"?1:-1)+items.length)%items.length);
    } else if(event.key==="Enter"&&open) {
      event.preventDefault();
      if(current)choose(current);
    }
  }

  function clear() {
    apply.current=applyOnSelection&&Boolean(shownChoice);
    setChoice(undefined);onSelection?.(undefined);setTerm("");setOffset(0);setActive(-1);
    if(dropdown) {setOpen(false);trigger.current?.focus();}
    else {input.current?.focus();setOpen(true);}
  }
  const searchInput=<input ref={input} id={id} type={dropdown?"search":"text"} role="combobox"
    aria-label={dropdown?"Caută "+label.toLocaleLowerCase("ro"):undefined}
    value={dropdown||open ? term : shownChoice?.label??term}
    aria-expanded={open} aria-controls={id+"-list"} aria-autocomplete="list" aria-required={required}
    aria-activedescendant={open&&current ? id+"-"+active : undefined}
    aria-describedby={shownChoice?.reason ? id+"-reason" : undefined}
    placeholder={"Caută "+label.toLocaleLowerCase("ro")+"…"} maxLength={120} autoComplete="off"
    onInvalid={dropdown?event=>{event.preventDefault();setOpen(true);input.current?.focus();}:undefined}
    onClick={()=>setOpen(true)} onKeyDown={onKey}
    onChange={event=>{setTerm(event.target.value);setOffset(0);setActive(-1);setOpen(true);setState({status:"loading",items:[],hasMore:false});}}/>;
  return <div className="catalogue-picker catalogue-combobox" data-dropdown={dropdown||undefined} onBlur={event=>{
    if(!event.currentTarget.contains(event.relatedTarget)){setOpen(false);setActive(-1);}
  }}>
    <label htmlFor={dropdown?id+"-trigger":id}>{label}</label>
    <input ref={hidden} type="hidden" name={name} value={allowed ? shownChoice?.id : ""}/>
    <div className="catalogue-combobox-field">
      {dropdown?<button ref={trigger} id={id+"-trigger"} className="km0-action catalogue-combobox-trigger" type="button"
        aria-expanded={open} aria-controls={id+"-list"} aria-haspopup="listbox"
        onKeyDown={event=>{if(event.key==="ArrowDown"){event.preventDefault();setOpen(true);}}}
        onClick={()=>{setOpen(!open);setActive(-1);}}>
        {shownChoice&&<OptionLogo item={shownChoice}/>}
        <span>{shownChoice?.label??(required?"Alege producătorul":"Toți producătorii")}</span><ChevronDown size={16}/>
      </button>:searchInput}
      {shownChoice&&<button className="catalogue-combobox-clear" type="button" aria-label={"Șterge selecția: "+label}
        onClick={clear}><X size={15}/></button>}
      {!dropdown&&<button type="button" aria-label={"Opțiuni: "+label} aria-expanded={open} onClick={()=>{
        input.current?.focus();setOpen(!open);setActive(-1);
      }}><ChevronDown size={16}/></button>}
    </div>
    {shownChoice?.reason&&<small id={id+"-reason"}>{reasons[shownChoice.reason]}</small>}
    {(open||dropdown)&&<div className="catalogue-combobox-popup" hidden={!open}>
      {dropdown&&<div className="catalogue-combobox-search">{searchInput}</div>}
      {open&&<><ul role="listbox" id={id+"-list"} aria-label={label} aria-busy={state.status==="loading"}>
        {items.map((item,index)=><li key={item.id} role="option" id={id+"-"+index} data-active={active===index||undefined}
          aria-selected={shownChoice?.id===item.id} aria-disabled={Boolean(item.reason)||undefined}
          onMouseDown={event=>event.preventDefault()} onClick={()=>choose(item)}>
          {dropdown&&<OptionLogo item={item}/>}
          <span>{item.label}{item.reason?<small>{reasons[item.reason]}</small>:item.isDemo?<small>Date demonstrative</small>:null}</span>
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
    </div>}
  </div>;
}

function OptionLogo({item}:{item:Option}) {
  const src=item.logoId?"/showroom-media/"+item.logoId:item.logoSrc;
  if(!src) return null;
  return <Image className="catalogue-combobox-logo" src={src} width={32} height={22} alt="" unoptimized/>;
}
