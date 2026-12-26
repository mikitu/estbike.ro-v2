"use client";
/* eslint-disable @next/next/no-img-element -- Shared WEB and KM0 asset URLs. */
import { ArrowRight, ClipboardCheck, Check, ChevronDown, Download, Ellipsis, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Article, ArticleBlock, ReferenceOption } from "../../../../packages/api-client/editorial";
import type { operations } from "../../../../packages/contracts/api";
import { kitHref } from "../../lib/kit/config";
import { articlePath } from "../../lib/editorial/links";

export type Checklist=Extract<ArticleBlock,{type:"preparation"}>;
export type Entry=Checklist["content"]["groups"][number]["entries"][number];
type Snapshot=operations["websitePreparation"]["responses"][200]["content"]["application/json"];
type State=Snapshot["states"][number];
export type Progress=Record<string,State>;
export const requirements={required:"Esențial",recommended:"Recomandat",conditional:"Condiționat",optional:"Opțional"};
export const label=(i:Entry)=>i.title+(i.quantity?" ("+i.quantity+" "+(i.unit??"buc.")+")":"");
const endpoint="/cont/pregatire";

function useProgress(block:Checklist,articleId:string,revision:number,preview:boolean) {
  const [progress,setProgress]=useState<Progress>({});
  const [mode,setMode]=useState<"loading"|"guest"|"account"|"memory"|"preview">(preview?"preview":"loading");
  const [newItems,setNew]=useState<string[]>([]);
  const [message,setMessage]=useState("");
  const [transfer,setTransfer]=useState<Progress>();
  const version=useRef<string|null>(null);
  const queue=useRef(Promise.resolve());
  const failed=useRef(false);
  const checklistId=block.id;
  const key="estbike:preparation:v1:"+articleId+":"+checklistId;
  const ids=block.content.groups.flatMap(g=>g.entries.map(i=>i.itemId));
  const identifiers=ids.join(",");
  useEffect(()=>{
    if(preview) return;
    const controller=new AbortController();
    const current=identifiers.split(",");
    function restore(snapshot:Snapshot) {
      return Object.fromEntries(snapshot.states.filter(s=>current.includes(s.itemId)&&["ready","pending","skip"].includes(s.status)).map(s=>[s.itemId,s]));
    }
    async function load(){
      let guest:Progress={}, guestRevision=revision;
      let local=true;
      try {
        const raw=localStorage.getItem(key);
        if(raw){const saved=JSON.parse(raw);guest=restore(saved);guestRevision=saved.revision;}
      } catch {local=false;}
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({articleId,checklistId,revision}),signal:controller.signal});
      if(controller.signal.aborted) return;
      let restored=guest, previous=guestRevision;
      if(response.ok){
        const saved:Snapshot=await response.json();
        if(controller.signal.aborted) return;
        restored=restore(saved); previous=saved.revision;
        version.current=saved.version;
        if(Object.values(guest).some(s=>s.intent||s.status!=="pending")) setTransfer(guest);
        setMode("account");
      } else if(response.status===401) setMode(local?"guest":"memory");
      else throw Error();
      if(previous<revision && Object.keys(restored).length) setNew(current.filter(id=>!restored[id]));
      setProgress(restored);
    }
    load().catch(()=>{if(!controller.signal.aborted)setMode("memory");});
    return ()=>controller.abort();
  },[key,identifiers,preview,articleId,checklistId,revision]);

  function save(next:Progress,reset=false,migrate=false) {
    setProgress(next);
    setNew([]);
    if(message)return;
    const states=reset?[]:ids.map(itemId=>next[itemId]??{itemId,status:"pending"});
    if(mode==="guest"){
      try {if(reset)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify({revision,states}));}
      catch {setMode("memory");}
    }
    if(mode==="account"){
      queue.current=queue.current.then(async()=>{
        if(failed.current) return;
        const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({articleId,checklistId,revision,save:{states,version:version.current}})});
        if(!response.ok) throw Error();
        version.current=(await response.json()).version;
        if(migrate){setTransfer(undefined);localStorage.removeItem(key);}
      }).catch(()=>{failed.current=true;setMessage("Modificările nu s-au salvat. Reîncarcă lista înainte să continui.");});
    }
  }
  return {progress,mode,message,newItems,transfer,save};
}

export function Preparation({block,images,icons,references,articleId,revision,preview,universe,slug,highlights}:{
  block:Checklist;images:Record<string,string>;icons:ReactNode[];references:ReferenceOption[];articleId:string;
  revision:number;preview:boolean;universe:Article["primaryUniverse"];slug:string;highlights:Article["document"]["highlights"];
}){
  const {compact,groups,groupChoice,title,description,kit,activity,season,days}=block.content;
  const [open,setOpen]=useState<string|undefined>(groups[0]?.groupId);
  const [selectedGroup,setSelectedGroup]=useState<string>();
  const [detail,setDetail]=useState<string>();
  const [pdfError,setPdfError]=useState(false);
  const {progress,mode,save,message,newItems,transfer}=useProgress(block,articleId,revision,preview);
  const selectionKey="estbike:preparation:group:"+articleId+":"+block.id;
  useEffect(()=>{
    if(preview || !groupChoice) return;
    const frame=requestAnimationFrame(()=>{
      try {
        const groupId=localStorage.getItem(selectionKey);
        if(groupId && groupChoice.groupIds.includes(groupId)) setSelectedGroup(groupId);
      } catch { /* The current selection remains available in memory. */ }
    });
    return ()=>cancelAnimationFrame(frame);
  },[groupChoice,preview,selectionKey]);
  const choices=groupChoice?.groupIds;
  const applicableGroups=groups.filter(g=>!choices?.includes(g.groupId)||g.groupId===selectedGroup);
  const entries=applicableGroups.flatMap(g=>g.entries);
  const count=(items:Entry[])=>items.filter(i=>progress[i.itemId]?.status==="ready").length+" / "+items.filter(i=>progress[i.itemId]?.status!=="skip").length;
  const ref=(id?:string)=>references.find(r=>r.id===id);
  const punctureKit=kit?.purpose==="velo-puncture" && universe==="velo";
  const setups=kit?.tyreSetupGroups;
  const tyreSetup= punctureKit && setups && selectedGroup
    ? selectedGroup===setups.camera?"camera":selectedGroup===setups.tubeless?"tubeless":undefined
    : undefined;
  const kitUrl=kitHref({univers:universe,activitate:activity,sezon:season,sursa:"pregatire",scop:punctureKit?"trusa-pana":undefined,montaj:tyreSetup});
  function update(itemId:string,patch:Partial<State>){
    save({...progress,[itemId]:{...progress[itemId],status:progress[itemId]?.status??"pending",itemId,...patch}});
  }
  const intro={loading:"Bifează ce ai pregătit.",account:"Progres salvat în contul tău.",guest:"Bifează ce ai pregătit. Se salvează în acest browser.",memory:"Progres disponibil doar pe această pagină.",preview:"Previzualizare fără salvare."};
  const panelId=(id:string)=>"grup-"+block.id+"-"+id;
  function selectGroup(groupId:string) {
    setSelectedGroup(groupId);
    setOpen(groupId);
    setDetail(undefined);
    if(!preview) {
      try {localStorage.setItem(selectionKey,groupId);} catch { /* Selection still works for this visit. */ }
    }
  }
  return <>
    {!compact && <div className="prep-list" data-group-choice={groupChoice?true:undefined}>
      {description && <p>{description}</p>}
      {groups.map((g,index)=><button className="prep-row" key={g.groupId} type="button"
        aria-controls={applicableGroups.includes(g)?panelId(g.groupId)+"-lista":undefined}
        onClick={()=>{
          if(choices?.includes(g.groupId)) selectGroup(g.groupId);
          else setOpen(g.groupId);
          requestAnimationFrame(()=>document.getElementById(panelId(g.groupId))?.focus());
        }}>
        {g.image && images[g.image.mediaRef] && <img src={images[g.image.mediaRef]} alt={g.image.alt??""}/>}
        <strong>{icons[index]}{g.title}</strong>
        <span>{g.entries.map(i=><span key={i.itemId}><Check/>{label(i)}</span>)}</span>
        <ArrowRight/>
      </button>)}
    </div>}
    <div className="prep-side" data-compact={compact||undefined}>
      <div className="prep-panel">
        <header>{compact?<ClipboardCheck/>:<Check/>}<div><h2>{compact?block.heading??title:title}</h2>{(!compact||message||mode==="memory")&&<p role="status">{message||intro[mode]}</p>}</div><strong aria-live="polite">{groupChoice&&!selectedGroup?"":count(entries)}</strong></header>
        {groupChoice && <fieldset className="prep-group-choice">
          <legend>{groupChoice.label}</legend>
          {groups.filter(g=>choices?.includes(g.groupId)).map(g=><label key={g.groupId}>
            <input type="radio" name={selectionKey} checked={selectedGroup===g.groupId} onChange={()=>selectGroup(g.groupId)}/>{g.title}
          </label>)}
        </fieldset>}
        {transfer && <button type="button" onClick={()=>{
          if(confirm("Importăm bifele din browser? Păstrăm alegerile deja făcute în cont.")){
            const merged={...transfer};
            for(const state of Object.values(progress)) if(state.status!=="pending"||state.intent) merged[state.itemId]=state;
            save(merged,false,true);
          }
        }}>Importă progresul din browser</button>}
        {groups.map((g,index)=>{
          if(!applicableGroups.includes(g)) return null;
          const active=compact||open===g.groupId;
          return <div className="prep-group" key={g.groupId}>
            {!compact&&<button id={panelId(g.groupId)} type="button" aria-expanded={active} aria-controls={panelId(g.groupId)+"-lista"}
              onClick={()=>setOpen(active?undefined:g.groupId)}>{icons[index]}<b>{g.title}</b> ({count(g.entries)})<ChevronDown/></button>}
            <div hidden={!active} id={panelId(g.groupId)+"-lista"}>
              {g.description && <p>{g.description}</p>}
              {g.entries.map(i=>{
                const id=i.itemId, state=progress[id], skipped=state?.status==="skip";
                const links=[ref(i.category?.id??g.category?.id),ref(i.article?.id),...(i.recommendations??[]).map(r=>ref(r.reference?.id))];
                return <div key={id} className="prep-entry">
                  <label><input type="checkbox" disabled={mode==="loading"} checked={state?.status==="ready"}
                    onChange={e=>update(id,{status:e.target.checked?"ready":"pending"})}/>
                    <span>{label(i)}{skipped?" · Nu se aplică":state?.intent==="owned"?" · Dețin":state?.intent==="explore"?" · De cumpărat":newItems.includes(id)?" · Nou":""}</span></label>
                  <button type="button" aria-label={"Opțiuni pentru "+i.title} aria-expanded={detail===id} onClick={()=>setDetail(detail===id?undefined:id)}><Ellipsis/></button>
                  {detail===id && <div className="prep-options">
                    <b>{requirements[i.requirement]}</b> {[i.condition,i.description,i.notes].filter(Boolean).join(" ")}
                    <fieldset disabled={mode==="loading"}>
                      <label><input type="checkbox" checked={skipped} onChange={()=>update(id,{status:skipped?"pending":"skip"})}/>Nu se aplică</label>
                      <select aria-label={"Achiziție pentru "+i.title} disabled={skipped} value={state?.intent??""} onChange={e=>update(id,{intent:(e.target.value||undefined) as State["intent"]})}>
                        <option value="">Fără alegere</option><option value="owned">Dețin deja</option><option value="explore">De achiziționat</option>
                      </select>
                    </fieldset>
                    {links.map(r=>r?.href?<a key={r.id} href={r.href}>{r.title} ↗</a>:null)}
                  </div>}
                </div>;
              })}
            </div>
          </div>;
        })}
        {!compact&&<footer>
          <button type="button" disabled={mode==="loading"} onClick={()=>{
            if(!Object.values(progress).some(i=>i.status!=="pending"||i.intent)||confirm("Resetezi toate bifele și alegerile din listă?")) save({},true);
          }}><RotateCcw/>Resetează lista</button>
          <button type="button" disabled={mode==="loading"||Boolean(groupChoice&&!selectedGroup)} onClick={async()=>{
            setPdfError(false);
            try {await (await import("./preparation-pdf")).download({...block.content,groups:applicableGroups},progress,highlights,preview?undefined:new URL(articlePath(slug),location.origin).href);}
            catch {setPdfError(true);}
          }}><Download/>Descarcă checklist (PDF)</button>
        </footer>}
        {pdfError && <p role="alert">Descărcarea a eșuat. Încearcă din nou.</p>}
      </div>
      {kit && <div className="prep-kit" data-illustrated={kit.image&&images[kit.image.mediaRef]?true:undefined}>
        {kit.image && images[kit.image.mediaRef] && <img src={images[kit.image.mediaRef]} alt={kit.image.alt??""}/>}
        <div><h2>{kit.title}</h2><p>{kit.description}</p>
          <a href={kitUrl} className="ed-action" onClick={e=>{
            if(preview){e.preventDefault();return;}
            const slots=entries.flatMap(i=>i.kitSlot && progress[i.itemId]?.status!=="skip" && progress[i.itemId]?.intent?[{slot:i.kitSlot,intent:progress[i.itemId].intent}]:[]);
            try {sessionStorage.setItem("estbike:kit:preparation",JSON.stringify({articleId,checklistId:block.id,days,universe,slots,created:Date.now()}));} catch { /* The public trip context still works. */ }
          }}>{kit.actionLabel}<ArrowRight/></a></div>
      </div>}
    </div>
  </>;
}
