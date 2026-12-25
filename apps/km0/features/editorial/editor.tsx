"use client";

import { ArrowDown, ArrowUp, ClipboardPlus, Eye, List, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { ArticleBlock, EditorialContract, ReferenceOption, StaffArticle } from "../../../../packages/api-client/editorial";
import { publicationLabels } from "../adventure/config";
import { advanceArticle, articleMediaRights, saveArticle, uploadArticleMedia, type LifecycleInput } from "./actions";
import { Field, type Schema } from "./fields";

type Document = StaffArticle["draft"]["document"];
type Mode = "settings" | "blocks" | "preview" | "history";
type Viewport = "desktop" | "tablet" | "mobile";

export function EditorialEditor({item,registry,canManage,canPublish,assetOrigin}:{
  item:StaffArticle;registry:EditorialContract;canManage:boolean;canPublish:boolean;assetOrigin:string;
}) {
  const router = useRouter();
  const [draft,setDraft] = useState(item.draft);
  const [dirty,setDirty] = useState(false);
  const [mode,setMode] = useState<Mode>("blocks");
  const [selected,setSelected] = useState(item.draft.document.blocks[0]?.id);
  const [type,setType] = useState<ArticleBlock["type"]>("rich-text");
  const [viewport,setViewport] = useState<Viewport>("desktop");
  const [message,setMessage] = useState("");
  const [uploaded,setUploaded] = useState<{id:string;alt?:string}>();
  const [pending,start] = useTransition();
  const doc = draft.document;
  const block = doc.blocks.find(entry=>entry.id===selected);
  const entry = registry.blocks.find(option=>option.type===block?.type);
  const canEdit = canManage && item.publication!=="archived" && item.workingState!=="review";
  const product = doc.blocks.find(b=>b.type==="product-specifications" && !b.hidden);
  const ref = product?.type==="product-specifications" ? product.content.reference : undefined;
  const [catalogue,setCatalogue] = useState<ReferenceOption>();
  useEffect(()=>{
    if (!ref?.id) return;
    const controller = new AbortController();
    const query = new URLSearchParams({kind:ref.kind,q:ref.id,demo:String(item.isDemo)});
    fetch("/editorial-references?"+query,{signal:controller.signal}).then(r=>r.json())
      .then(result=>setCatalogue(result.items?.find((r:ReferenceOption)=>r.id===ref.id)))
      .catch(()=>{if (!controller.signal.aborted) setCatalogue(undefined);});
    return ()=>controller.abort();
  },[ref?.id,ref?.kind,item.isDemo]);
  const options = {catalogue:catalogue?.id===ref?.id?catalogue:undefined,demo:item.isDemo,assetOrigin,sections:doc.blocks.flatMap(entry=>entry.heading?[{id:entry.id,heading:entry.heading}]:[]),
    templateLabels:Object.fromEntries(registry.templates.map(template=>[template.id,template.label]))};
  const manifestSchema = registry.manifest as Schema;
  const documentSchema = manifestSchema.properties?.document;
  const previewUrl = "/editorial-preview/"+item.id;
  const statuses = item.workingState?publicationLabels[item.workingState]:"Fără ciornă";

  useEffect(()=>{
    if (!dirty) return;
    function unload(event:BeforeUnloadEvent) { event.preventDefault(); }
    function intercept(event:MouseEvent) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button!==0) return;
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (link && !link.target && !link.getAttribute("href")?.startsWith("#") &&
        !window.confirm("Renunți la modificările nesalvate?")) event.preventDefault();
    }
    window.addEventListener("beforeunload",unload);
    document.addEventListener("click",intercept,true);
    return ()=>{
      window.removeEventListener("beforeunload",unload);
      document.removeEventListener("click",intercept,true);
    };
  },[dirty]);
  function updateDoc<K extends keyof Document>(key:K,value:Document[K]) {
    setDirty(true);
    setDraft(previous=>({...previous,document:{...previous.document,[key]:value}}));
  }
  function updateBlock(id:string,update:Partial<ArticleBlock>) {
    updateDoc("blocks",doc.blocks.map(entry=>entry.id===id?{...entry,...update} as ArticleBlock:entry));
  }
  function move(index:number,to:number) {
    const ordered = [...doc.blocks];
    [ordered[index],ordered[to]] = [ordered[to],ordered[index]];
    updateDoc("blocks",ordered);
  }
  function add() {
    const definition = registry.blocks.find(block=>block.type===type);
    if (!definition) return;
    const id = crypto.randomUUID();
    updateDoc("blocks",[...doc.blocks,{id,type,schemaVersion:1,heading:definition.label,content:definition.initial} as ArticleBlock]);
    setSelected(id);
  }
  function duplicate(index:number) {
    const original = doc.blocks[index];
    const {anchor:oldAnchor,...copy} = original;
    void oldAnchor;
    const id = crypto.randomUUID();
    updateDoc("blocks",[...doc.blocks.slice(0,index+1),{...structuredClone(copy),id},...doc.blocks.slice(index+1)]);
    setSelected(id);
  }
  function remove(index:number) {
    const removed = doc.blocks[index];
    updateDoc("blocks",doc.blocks.filter((_,i)=>i!==index));
    setDraft(previous=>({...previous,document:{...previous.document,highlights:previous.document.highlights.filter(item=>item.blockId!==removed.id)}}));
    if (selected===removed.id) setSelected(doc.blocks[index+1]?.id??doc.blocks[index-1]?.id);
  }
  function save() {
    start(async ()=>{
      const result = await saveArticle(item.id,{...draft,expectedVersion:item.version});
      setMessage(result.message);
      if (result.ok) {setDirty(false);router.refresh();}
    });
  }
  function advance(action:LifecycleInput["action"],revision?:number) {
    if (action==="archive" && !window.confirm("Arhivezi articolul și îl retragi din WEB?")) return;
    if (action==="restore" && !window.confirm("Creezi o ciornă din această revizie?")) return;
    start(async ()=>{
      const result = await advanceArticle(item.id,{action,revision,expectedVersion:item.version});
      setMessage(result.message);
      if (result.ok) router.refresh();
    });
  }

  return <section className="edkm-studio">
    <div className="table-card edkm-toolbar">
      <div><strong>{item.title}</strong><p>{publicationLabels[item.publication]} · {statuses} · Revizia {item.workingRevision??item.publishedRevision}
        {item.isDemo?" · Demo":""}</p></div>
      <div className="edkm-controls">
        {doc.relationships.filter(r=>r.kind==="vehicle").map(r=><a key={r.id} className="km0-action" href={"/operatiuni/vehicule/"+r.id} target="_blank" rel="noreferrer">Fișa vehiculului</a>)}
        {canEdit && <button type="button" className="action-button" disabled={!dirty||pending} onClick={save}>Salvează ciorna</button>}
        {canManage && item.workingState==="draft" && item.publication!=="archived" &&
          <button type="button" className="km0-action" disabled={dirty||pending} onClick={()=>advance("submit")}>Trimite spre verificare</button>}
        {canPublish && item.workingState==="review" && item.publication!=="archived" &&
          <button type="button" className="action-button" disabled={dirty||pending} onClick={()=>advance("publish")}>Publică</button>}
        {canPublish && (item.workingState==="review"||item.publication==="archived") &&
          <button type="button" className="km0-action" disabled={dirty||pending} onClick={()=>advance("reopen")}>Redeschide ciorna</button>}
        {canPublish && item.publication!=="archived" &&
          <button type="button" className="km0-action" disabled={dirty||pending} onClick={()=>advance("archive")}>Arhivează</button>}
      </div>
    </div>
    {(message||dirty) && <p role="status" className="notice">{dirty?"Modificări nesalvate. ":""}{message}</p>}
    <nav className="edkm-modes" aria-label="Editor articol">
      {([["blocks","Blocuri"],["settings","Setări"],["preview","Previzualizare"],["history","Revizii"]] as const).map(([id,label])=>
        <button key={id} className="km0-action" type="button" aria-pressed={mode===id} onClick={()=>setMode(id)}>{label}</button>)}
    </nav>
    {mode==="blocks" && <div className="edkm-layout">
      <section className="table-card edkm-panel">
        <h2><List size={19}/> Structura articolului</h2>
        <ol className="edkm-block-list">{doc.blocks.map((item,index)=><li key={item.id} data-selected={selected===item.id || undefined}>
          <button className="edkm-block-select" type="button" aria-pressed={selected===item.id} onClick={()=>setSelected(item.id)}>
            <strong>{item.heading||registry.blocks.find(def=>def.type===item.type)?.label}</strong>
            <span>{registry.blocks.find(def=>def.type===item.type)?.label}{item.hidden?" · Ascuns":""}</span>
          </button>
          {canEdit && <div className="edkm-controls">
            <button type="button" className="km0-action" aria-label={"Mută blocul "+(index+1)+" în sus"} disabled={!index} onClick={()=>move(index,index-1)}><ArrowUp size={15}/></button>
            <button type="button" className="km0-action" aria-label={"Mută blocul "+(index+1)+" în jos"} disabled={index===doc.blocks.length-1} onClick={()=>move(index,index+1)}><ArrowDown size={15}/></button>
            <button type="button" className="km0-action" aria-label={"Duplică blocul "+(index+1)} disabled={doc.blocks.length>=80} onClick={()=>duplicate(index)}><ClipboardPlus size={15}/></button>
            <button type="button" className="km0-action" aria-label={"Elimină blocul "+(index+1)} onClick={()=>remove(index)}><Trash2 size={15}/></button>
          </div>}
        </li>)}</ol>
        {canEdit && <div className="edkm-add">
          <label>Bibliotecă<select value={type} onChange={event=>setType(event.target.value as ArticleBlock["type"])}>
            {[...new Set(registry.blocks.map(block=>block.group))].map(group=><optgroup label={group} key={group}>
              {registry.blocks.filter(block=>block.group===group).map(block=><option key={block.type} value={block.type}>{block.label}</option>)}
            </optgroup>)}
          </select></label>
          <button type="button" className="km0-action" disabled={doc.blocks.length>=80} onClick={add}><Plus size={18}/> Adaugă bloc</button>
        </div>}
      </section>
      <section className="table-card edkm-panel">
        <h2>{entry?.label??"Configurare bloc"}</h2>
        {block && entry ? <fieldset disabled={!canEdit||pending} className="edkm-form" key={block.id}>
          <div className="edkm-form-row">
            <label>Titlu secțiune<input value={block.heading??""} maxLength={240} onChange={event=>updateBlock(block.id,{heading:event.target.value||undefined})}/></label>
            <label>Ancoră (opțional)<input value={block.anchor??""} maxLength={100} onChange={event=>updateBlock(block.id,{anchor:event.target.value||undefined})}/></label>
          </div>
          <label>Așezare<select value={block.placement??""} onChange={event=>updateBlock(block.id,{placement:(event.target.value||undefined) as ArticleBlock["placement"]})}>
            <option value="">În coloana articolului</option><option value="side">Lângă secțiunea precedentă</option><option value="sidebar">În bara laterală</option><option value="wide">Pe toată lățimea, spre final</option>
          </select></label>
          <label className="edkm-check"><input type="checkbox" checked={Boolean(block.hidden)} onChange={event=>updateBlock(block.id,{hidden:event.target.checked})}/>Ascunde blocul</label>
          {Object.entries((entry.schema as Schema).properties??{}).map(([name,schema])=>
            <Field key={name} {...options} schema={schema} name={name} value={(block.content as Record<string,unknown>)[name]}
              optional={!(entry.schema as Schema).required?.includes(name)} onChange={next=>updateBlock(block.id,{content:{...block.content,[name]:next}} as Partial<ArticleBlock>)}/>)}
        </fieldset> : <p>Selectează sau adaugă un bloc.</p>}
      </section>
    </div>}
    {mode==="settings" && <div className="edkm-layout edkm-settings">
      <section className="table-card edkm-panel"><h2>Setări articol</h2><p>Adresă canonică: /adventure-hub/articole/{item.slug}</p>
        <fieldset className="edkm-form" disabled={!canEdit||pending}>
          <label>Adresă nouă la publicare<input value={draft.proposedSlug??""} placeholder={item.slug} maxLength={100}
            onChange={e=>{setDirty(true);setDraft({...draft,proposedSlug:e.target.value||undefined});}}/></label>
          {item.slugHistory.length>0 && <p>Adrese anterioare (301) · {item.slugHistory.join(", ")}</p>}
          {Object.entries(documentSchema?.properties??{}).filter(([name])=>name!=="blocks").map(([name,schema])=>
            <Field key={name} {...options} name={name} schema={schema} value={doc[name as keyof Document]}
              optional={!documentSchema?.required?.includes(name)} onChange={value=>updateDoc(name as keyof Document,value as never)}/>)}
          <label>Note interne<textarea value={draft.notes??""} maxLength={4000} onChange={event=>{setDirty(true);setDraft({...draft,notes:event.target.value||undefined});}}/></label>
          <label>Rezumatul modificărilor<input value={draft.changeSummary??""} maxLength={240} onChange={event=>{setDirty(true);setDraft({...draft,changeSummary:event.target.value||undefined});}}/></label>
        </fieldset>
      </section>
      {canManage && <section className="table-card edkm-panel"><h2>Încarcă imagine</h2>
        <form className="edkm-form" action={form=>start(async ()=>{
          const result = await uploadArticleMedia(item.id,form);
          setMessage(result.message);
          if (result.asset) setUploaded({id:result.asset,alt:String(form.get("alt")??"")||undefined});
        })}>
          <label>Fișier JPG, PNG sau WebP<input name="file" type="file" accept="image/jpeg,image/png,image/webp" required/></label>
          <label>Proveniență și drepturi<input name="provenance" required maxLength={240}/></label>
          <label>Text alternativ<input name="alt" maxLength={240}/></label>
          <label className="edkm-check"><input name="illustrative" type="checkbox"/>Imagine ilustrativă</label>
          <button className="km0-action" disabled={pending}>Încarcă imaginea</button>
        </form>
        {uploaded && <div className="edkm-controls">
          {canEdit && <button type="button" className="km0-action" onClick={()=>updateDoc("hero",{mediaRef:uploaded.id,alt:uploaded.alt})}>Setează ca imagine principală</button>}
          {canPublish && <button type="button" className="km0-action" onClick={()=>start(async()=>{
            setMessage((await articleMediaRights(item.id,uploaded.id,"cleared",uploaded.alt)).message);
            router.refresh();
          })}>Aprobă drepturile</button>}
        </div>}
      </section>}
    </div>}
    {mode==="preview" && <section className="table-card edkm-panel">
      <div className="edkm-controls">
        {(["desktop","tablet","mobile"] as const).map(size=><button key={size} type="button" className="km0-action" aria-pressed={size===viewport}
          onClick={()=>setViewport(size)}>{{desktop:"Desktop",tablet:"Tabletă",mobile:"Mobil"}[size]}</button>)}
        <a className="km0-action" href={previewUrl} target="_blank" rel="noreferrer"><Eye size={16}/> Ecran complet</a>
      </div>
      {dirty && <p>Previzualizarea folosește ultima ciornă salvată.</p>}
      <iframe key={item.version} className="edkm-preview" data-size={viewport} src={previewUrl+"?v="+item.version} title="Previzualizare WEB articol"/>
    </section>}
    {mode==="history" && <section className="table-card edkm-panel">
      <h2>Istoric revizii</h2><ol className="edkm-history">{item.revisions.map(revision=><li key={revision.number}>
        <strong>Revizia {revision.number} · {publicationLabels[revision.state]}</strong>
        <p>{revision.author} · {new Date(revision.createdAt).toLocaleDateString("ro-RO",{timeZone:"Europe/Bucharest"})}</p>
        {revision.changeSummary && <p>{revision.changeSummary}</p>}
        {item.publishedRevision===revision.number && <p>Revizia publicată</p>}
        <div className="edkm-controls">
          <a className="km0-action" target="_blank" rel="noreferrer" href={previewUrl+"?revision="+revision.number}>Deschide revizia</a>
          {canPublish && <button type="button" className="km0-action" disabled={dirty||pending} onClick={()=>advance("restore",revision.number)}>Restaurează în ciornă</button>}
        </div>
      </li>)}</ol>
    </section>}
    {(item.validation.errors.length>0 || item.validation.warnings.length>0) && <section className="table-card edkm-panel">
      <h2>Validarea ultimei salvări</h2>
      {item.validation.errors.length>0 && <><strong>Necesare înainte de publicare</strong><ul>{item.validation.errors.map((error,i)=><li key={i}>{error}</li>)}</ul></>}
      {item.validation.warnings.length>0 && <><strong>Avertismente</strong><ul>{item.validation.warnings.map((warning,i)=><li key={i}>{warning}</li>)}</ul></>}
    </section>}
  </section>;
}
