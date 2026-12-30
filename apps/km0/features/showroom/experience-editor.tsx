"use client";
import {useState} from "react";
import {universeLabels,type Manufacturer} from "./model";

type Content=NonNullable<Manufacturer["profile"]["experience"]>;
type Tech=Content["technologies"][number];
type Service=NonNullable<Content["ownership"]>;
const states={draft:"Ciornă",verified:"Verificat",published:"Publicat"};
const focus={frame:"Cadru",middle:"Centru",front:"Față",full:"Imagine completă"};
function field(title:string,value:string|null,change:(s:string)=>void,type="text"){
  return <label>{title}{type==="long"?<textarea rows={3} value={value??""} onChange={e=>change(e.target.value)}/>:
    <input type={type} value={value??""} onChange={e=>change(e.target.value)}/>}</label>;
}
function choices<T extends string>(title:string,value:T,options:Record<string,string>,change:(s:T)=>void){
  return <label>{title}<select value={value} onChange={e=>change(e.target.value as T)}>
    {Object.entries<string>(options).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>;
}
function action(title:string,click:()=>void){
  return <button type="button" className="km0-action" onClick={click}>{title}</button>;
}
function replace<T>(items:T[],i:number,value:T){return items.map((v,k)=>k===i?value:v)}
export function ExperienceEditor({data}:{data:Manufacturer}){
  const empty:Content={history:"",historyUrl:null,philosophy:"",philosophyUrl:null,
    photo:null,historyPhoto:null,crop:false,cards:[],articles:[],intro:"",technologies:[]};
  const [content,set]=useState<Content>(data.profile.experience??empty);
  const models=data.experienceOptions??[],universe=data.configuredUniverses[0]??data.universes[0];
  const scopes=Object.fromEntries(data.configuredUniverses.map(k=>[k,universeLabels[k]]));
  const update=(patch:Partial<Content>)=>set({...content,...patch});
  const photo=(title:string,id:string|null,change:(v:string|null)=>void)=>choices(title,id??"",{"":"Automat",...Object.fromEntries(models.filter(m=>m.photo).map(m=>[m.photo,m.name]))},s=>change(s||null));
  const service=content.ownership,tech=content.technologies;
  const support=(patch:Partial<Service>)=>{if(service)update({ownership:{...service,...patch}})};
  return <>
    {JSON.stringify(content)!==JSON.stringify(data.profile.experience??empty)&&
      <input type="hidden" name="experience" value={JSON.stringify(content)}/>}
    <details className="brand-edit"><summary>Prezentare și imagini</summary>
      <small>Prezentarea se actualizează odată cu fișa producătorului. Imaginile provin din modelele publicate.</small>
      {photo("Imagine principală",content.photo,photo=>update({photo}))}
      <label><input type="checkbox" checked={content.crop} onChange={e=>update({crop:e.target.checked})}/> Detaliu de cadru</label>
      {field("Poveste",content.history,history=>update({history}),"long")}
      {field("Pagina poveștii",content.historyUrl,s=>update({historyUrl:s||null}),"url")}
      {photo("Imagine pentru poveste",content.historyPhoto,historyPhoto=>update({historyPhoto}))}
      {field("Filosofie",content.philosophy,philosophy=>update({philosophy}),"long")}
      {field("Pagina filosofiei",content.philosophyUrl,s=>update({philosophyUrl:s||null}),"url")}
      {field("Articole Adventure Hub · identificatori URL separați prin virgulă",content.articles.join(","),s=>update({articles:s?s.split(",").map(v=>v.trim()):[]}))}
      {[...new Set(models.map(m=>m.universe+"/"+m.discipline).filter(k=>!k.endsWith("/null")))].map(key=>{
        const [u,segment]=key.split("/"),scope=data.universes.find(k=>k===u);
        if(!scope)return null;
        const matches=(c:Content["cards"][number])=>c.universe===scope&&c.segment===segment;
        return <div key={key}>{photo(universeLabels[scope]+" · "+segment,content.cards.find(matches)?.photo??null,photo=>update({
          cards:[...content.cards.filter(c=>!matches(c)),...(photo?[{universe:scope,segment,photo}]:[])]}))}</div>;
      })}
    </details>
    <details className="brand-edit"><summary>Tehnologii și modele ({tech.length})</summary>
      {field("Introducere",content.intro,intro=>update({intro}),"long")}
      {tech.map((t,i)=>{
        const edit=(patch:Partial<Tech>)=>update({technologies:replace(tech,i,{...t,...patch})});
        const options=models.filter(m=>m.universe===t.universe);
        return <details key={t.id}><summary>{t.name||"Tehnologie nouă"} · {states[t.state]} · {t.links.length} asocieri</summary>
          {choices("Stare",t.state,states,state=>edit({state,links:t.links.map(l=>state!=="published"&&l.state==="published"?{...l,state:"verified"}:l)}))}
          {choices("Univers",t.universe,scopes,universe=>edit({universe}))}
          {field("Ordine",String(t.position),s=>edit({position:Number(s)}),"number")}
          {([["name","Denumire"],["category","Categorie"],["summary","Rezumat"],["explanation","Descriere"],["principle","Cum funcționează"],["benefits","Beneficii"],["limitations","Limite"],["edition","Ediția sursei"]] as const).map(([k,label])=>
            <div key={k}>{field(label,t[k],s=>edit({[k]:s}),["name","category","edition"].includes(k)?"text":"long")}</div>)}
          {field("Sursă tehnică",t.source,s=>edit({source:s||null}),"url")}
          {field("Verificat la",t.checked,s=>edit({checked:s||null}),"date")}
          {photo("Imagine",t.photo,photo=>edit({photo}))}
          {field("Text alternativ",t.alt,alt=>edit({alt}))}
          {choices("Încadrare",t.focus,focus,focus=>edit({focus}))}
          {photo("Imagine explicativă",t.diagram,diagram=>edit({diagram}))}
          {field("Legendă",t.caption,caption=>edit({caption}))}
          {t.links.map((l,j)=>{
            const m=options.find(m=>m.id===l.modelId);
            const link=(patch:Partial<typeof l>)=>edit({links:replace(t.links,j,{...l,...patch})});
            const years=[...new Set([...(m?.years??[]),...(m?.variants??[]).map(v=>v.year)].filter(Boolean))];
            return <fieldset key={j}><legend>{m?.name??"Asociere"}</legend>
              {choices("Model",l.modelId,{"":"Alege modelul",...Object.fromEntries(options.map(m=>[m.id,m.name]))},modelId=>link({modelId,year:null,variantId:null,evidence:null,condition:"",state:"draft"}))}
              {choices("An",String(l.year??""),{"":"Toți anii",...Object.fromEntries(years.map(y=>[y,String(y)]))},s=>link({year:Number(s)||null,variantId:null}))}
              {choices("Configurație",l.variantId??"",{"":"Toate",...Object.fromEntries((m?.variants??[]).filter(v=>!l.year||v.year===l.year).map(v=>[v.id,v.label]))},s=>link({variantId:s||null}))}
              {field("Dovadă",l.evidence,s=>link({evidence:s||null}),"url")}
              {field("Condiții de aplicare",l.condition,condition=>link({condition}))}
              {choices("Stare asociere",l.state,states,state=>link({state}))}
              {action("Elimină asocierea",()=>edit({links:t.links.filter((_,k)=>k!==j)}))}
            </fieldset>;
          })}
          {action("Adaugă asociere",()=>edit({links:[...t.links,{modelId:"",year:null,variantId:null,state:"draft",condition:"",evidence:null}]}))}
          {action("Elimină tehnologia",()=>update({technologies:tech.filter(v=>v.id!==t.id)}))}
        </details>;
      })}
      {universe&&action("Adaugă tehnologie",()=>update({technologies:[...tech,{id:crypto.randomUUID(),state:"draft",universe,position:tech.length+1,name:"",category:"",summary:"",explanation:"",principle:"",benefits:"",limitations:"",source:null,edition:"",checked:null,photo:null,focus:"full",alt:"",diagram:null,caption:"",links:[]}]}))}
    </details>
    <details className="brand-edit"><summary>Service și garanție {service&&"· "+states[service.state]}</summary>
      {service?<>
        {choices("Stare",service.state,states,state=>support({state}))}
        {choices("Univers",service.universe,scopes,universe=>support({universe}))}
        {field("Prezentare",service.summary,summary=>support({summary}),"long")}
        {field("Garanție",service.warranty,warranty=>support({warranty}),"long")}
        {field("Piața sursei",service.market,market=>support({market}))}
        {field("Pagina oficială",service.source,s=>support({source:s||null}),"url")}
        {photo("Atelier",service.workshop,workshop=>support({workshop}))}
        {photo("Garanție",service.warrantyPhoto,warrantyPhoto=>support({warrantyPhoto}))}
        {field("Întreținere · o recomandare pe rând",service.maintenance.join("\n"),s=>support({maintenance:s?s.split("\n"):[]}),"long")}
        {service.faq.map((f,i)=><fieldset key={i}>
          {field("Întrebare",f.question,question=>support({faq:replace(service.faq,i,{...f,question})}))}
          {field("Răspuns",f.answer,answer=>support({faq:replace(service.faq,i,{...f,answer})}),"long")}
          {action("Elimină întrebarea",()=>support({faq:service.faq.filter((_,j)=>j!==i)}))}
        </fieldset>)}
        {action("Adaugă întrebare",()=>support({faq:[...service.faq,{question:"",answer:""}]}))}
      </>:universe&&action("Configurează secțiunea",()=>update({ownership:{state:"draft",universe,summary:"",market:"",source:null,warranty:"",workshop:null,warrantyPhoto:null,maintenance:[],faq:[]}}))}
    </details>
  </>;
}
