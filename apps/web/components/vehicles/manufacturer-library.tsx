"use client";
import {BrandResources} from "./brand-resources";
import {Bike,BookOpen,CircleArrowDown,Files,FileText,Layers,RotateCcw,Search,Settings,ShieldCheck,Wrench} from "lucide-react";
import {WebPagination} from "../pagination";
import {normalizeSearch} from "../../lib/shop/types";
import {ManufacturerEnquiry} from "./manufacturer-navigation";
import {useFinder} from "./finder-controls";
import type {BrandProps,DocumentCatalogue,PublicDocument} from "./brand-content";
import "./vehicle-detail.css";

const labels:Record<string,string>={manual:"Manual de utilizare",technical:"Fișă tehnică",installation:"Montaj",catalogue:"Catalog",brochure:"Broșură",oem_catalogue:"Catalog OEM",warranty:"Garanție",service:"Service",certificate:"Certificat",bulletin:"Buletin tehnic",other:"Alte documente"};
const groups:[string,typeof Bike,string[]][]=[
  ["Toate documentele",Layers,[]],["Manuale de utilizare",Bike,["manual"]],["Ghiduri tehnice",Settings,["technical","installation","certificate"]],
  ["Cataloage și broșuri",BookOpen,["catalogue","brochure","oem_catalogue"]],["Garanție",ShieldCheck,["warranty"]],
  ["Întreținere și service",Wrench,["service","bulletin"]],["Alte documente",Files,["other"]]
];
const scopeLabel=(s:PublicDocument["scopes"][number])=>[s.name??"Document general al producătorului",s.generation,s.year,s.label].filter(Boolean).join(" · ");
export function ManufacturerDocuments({brand,universe,data,resourcePhoto}:BrandProps&{resourcePhoto:{photo?:string;alt:string};data?:DocumentCatalogue}){
  const f=useFinder(data?.models??[],brand.name);
  const type=f.get("tip-document"),lang=f.get("limba"),q=f.get("cauta"),version=f.get("versiune");
  const group=groups.find(g=>g[2][0]===f.get("grupa")&&(!type||g[2].includes(type)))??groups[0];
  const docs=data?.items??[];
  const matches=docs.filter(d=>(!lang||lang===d.language)&&(!version||version===d.version)&&
    normalizeSearch([d.title,d.reference,d.description,d.language,d.version,labels[d.type],...d.scopes.map(scopeLabel)].join(" ")).includes(normalizeSearch(q))&&
    d.scopes.some(s=>(!f.model||s.model===f.model.slug)&&(!f.year||s.year===f.year)&&(!f.variant||s.variant===f.variant.id)));
  const filtered=matches.filter(d=>(!group[2].length||group[2].includes(d.type))&&(!type||type===d.type));
  if(f.get("ordine")==="data")filtered.sort((a,b)=>(b.date??"").localeCompare(a.date??""));
  const page=Math.max(1,Math.min(Math.ceil(filtered.length/8),Number.parseInt(f.get("pagina"))||1));
  const details={...f.details,documentType:labels[type]??group[0],language:lang,version,search:q.slice(0,120)};
  return <section className="brand-section finder docs-center">
    <BrandResources {...resourcePhoto}>
    <h2 className="vehicle-title">Documente {brand.name}</h2>
    <p className="brand-summary">Documentație, ghiduri și resurse pentru modelele {brand.name}. Selectează categoria sau folosește filtrele pentru a găsi documentele potrivite.</p>
    </BrandResources>
    {!data?<p role="alert">Documentele nu au putut fi încărcate. <button onClick={()=>location.reload()}>Reîncearcă</button></p>:<>
    {f.garage}
    <div className="docs-layout">
      <nav aria-label="Categorii de documente">{groups.map(g=>{
        const [name,Icon,types]=g;
        const count=matches.filter(d=>!types.length||types.includes(d.type)).length;
        if(types[0]==="other"&&!docs.some(d=>d.type==="other"))return null;
        return <button key={name} aria-pressed={g===group} onClick={()=>f.set({grupa:types[0],"tip-document":""})}><Icon/>{name}<span>{count}</span></button>;
      })}</nav>
      <div className="docs-main">
        <div className="docs-toolbar"><label><Search/><input type="search" value={q} aria-label="Caută în documente" placeholder="Caută în documente…" maxLength={120} onChange={e=>f.set({cauta:e.target.value},false,true)}/></label>
          {f.controls.slice(0,2)}
          <select aria-label="Tip document" value={type} onChange={e=>f.set({"tip-document":e.target.value,grupa:""})}><option value="">Tip document</option>
            {Object.entries(labels).map(([key,name])=><option key={key} value={key}>{name}</option>)}</select>
          <button onClick={()=>f.set({},true)}><RotateCcw/>Resetează</button>
        </div>
        {(f.model||docs.length>0)&&<div className="docs-more">
          {f.variants.length>0&&f.controls[2]}
          {(["language","version"] as const).map(key=>{
            const choices=Array.from(new Set(docs.map(d=>d[key]).filter(Boolean)));
            const field=key==="language"?"limba":"versiune";
            return choices.length>0&&<label key={key}>{key==="language"?"Limbă":"Versiune"}<select value={f.get(field)} onChange={e=>f.set({[field]:e.target.value})}><option value="">Toate</option>{choices.map(v=><option key={v}>{v}</option>)}</select></label>;
          })}
          {docs.length>1&&<label>Ordonează<select value={f.get("ordine")} onChange={e=>f.set({ordine:e.target.value})}><option value="">Titlu</option><option value="data">Data documentului</option></select></label>}
        </div>}
        <div aria-live="polite" className="docs-results">{filtered.length?<>
          {filtered.slice((page-1)*8,page*8).map(d=><article key={d.external??d.file}>
            <FileText/><div><h3>{d.title}</h3><p>{[labels[d.type],d.reference,d.language,d.version,d.date,d.bytes&&Math.ceil(d.bytes/1024)+" KB"].filter(Boolean).join(" · ")}</p>
              {d.scopes.map(s=><p key={scopeLabel(s)}>{scopeLabel(s)}</p>)}{d.description&&<details><summary>Detalii</summary>{d.description}</details>}</div>
            {d.external?<a href={d.external} target="_blank" rel="noopener noreferrer">Resursă externă ↗</a>:<a href={"/documente-showroom/"+d.file} download>Descarcă PDF</a>}
          </article>)}
          <WebPagination page={page} pageSize={8} total={filtered.length} href={n=>f.url({pagina:String(n)})}/>
        </>:<div className="docs-empty">
          <div aria-hidden><Files/><CircleArrowDown/></div>
          <div><h3>{docs.length?"Niciun document pentru filtrele alese":"Nu există documente disponibile"}</h3>
            <p>{docs.length?"Încearcă alte filtre sau consultă documentele generale.":"Momentan nu sunt publicate documente pentru "+brand.name+". Spune-ne pentru ce model ai nevoie de informații."}</p>
            <ManufacturerEnquiry brand={brand} universe={universe} topic="documente" action="Solicită un document" details={details} definitionId={f.model?.id} variantId={f.variant?.id}/>
          </div></div>}</div>
      </div>
    </div></>}
  </section>;
}
