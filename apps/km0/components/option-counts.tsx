"use client";

import { createContext, useEffect, type RefObject } from "react";
import type { CountLoader } from "../lib/register-counts";

export const OptionCounts=createContext<CountLoader|undefined>(undefined);
export const withCount=(label:string,count?:number|null)=>count==null?label:label+" ("+count.toLocaleString("ro-RO")+")";

// Native selects and the searchable popover both use option.label and option.disabled.
// Keep the original values intact for URL submission, cancellation and browser history.
export function useOptionCounts(form:RefObject<HTMLElement|null>,load?:CountLoader) {
  useEffect(()=>{
    if(!load||!form.current) return;
    let cancelled=false;
    const choices=Array.from(form.current.querySelectorAll<HTMLSelectElement>("select[name]"))
      .filter(select=>!select.disabled && !["limit","sort","offset","order","direction","view"].includes(select.name))
      .flatMap(select=>Array.from(select.options).filter(o=>!o.disabled).map(option=>({
        option,name:select.name,value:option.value,title:option.label,hint:option.title,prior:option.getAttribute("label"),
      })));
    const pending=choices.slice();
    const target=form.current;
    function prioritise(event:Event) {
      const element=event.target;
      if(element instanceof HTMLSelectElement) pending.sort((a,b)=>Number(b.name===element.name)-Number(a.name===element.name));
    }
    async function update() {
      while(!cancelled && pending.length) {
        const batch=pending.splice(0,32);
        try {
          const counts=await load!(batch.map(({name,value})=>[name,value]));
          if(cancelled) return;
          batch.forEach(({option,value,title},i)=>{
            const count=counts[i];
            if(option.value!==value) return;
            if(count==null) {option.title="Numărul de rezultate nu este disponibil";return;}
            option.label=withCount(title,count);
            // An empty value always lets the user remove a filter.
            option.disabled=count===0 && value!=="";
          });
        } catch { return; }
      }
    }
    target.addEventListener("focusin",prioritise);
    const timer=setTimeout(update,60);
    return ()=>{
      cancelled=true;
      clearTimeout(timer);
      target.removeEventListener("focusin",prioritise);
      for(const {option,prior,hint} of choices) {
        option.title=hint;
        if(prior===null) option.removeAttribute("label"); else option.label=prior;
        option.disabled=false;
      }
    };
  },[form,load]);
}
