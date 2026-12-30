import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft,ArrowRight,Box,Boxes,ChartNoAxesColumn,Clock3,Coins,FileText,Globe,Handshake,History,ImageIcon,Info,Layers3,List,Network,PanelTop,Search,ShieldCheck,SquarePen,Tags,type LucideIcon } from "lucide-react";
import { EditorCard,EditorTabs } from "../../components/entity-editor";
import { ActionLink } from "../../components/actions";
import { ValueList } from "../../components/management";
import { dateTime } from "../../lib/presentation";
import { ShowroomImage } from "./controls";
import { ConvertDemo } from "./convert-demo";
import { Breadcrumb,Status,ManufacturerRelationship } from "./directory";
import { Form } from "./forms";
import { ManufacturerEditor,StudioWorkspace } from "./manufacturer-fields";
import { ManufacturerLogo } from "./manufacturer-logo";
import { link,routes,universeLabels,type Manufacturer } from "./model";
import "./manufacturer-studio.css";

export function StudioPanel({icon:Icon,title,children}:{icon:LucideIcon;title:string;children:ReactNode}) {
  return <EditorCard title={<><Icon size={18} aria-hidden/>{title}</>}>{children}</EditorCard>;
}

export function StudioMetric({icon:Icon,title,value,action,href}:{icon:LucideIcon;title:string;value?:number;action:string;href?:string}) {
  const inside=<><Icon size={22} aria-hidden/><span>{title}</span><strong>{value??"—"}</strong>
    {href&&<small>{action} <ArrowRight size={14} aria-hidden/></small>}</>;
  return href?<Link className="studio-metric" href={href}>{inside}</Link>:<div className="studio-metric">{inside}</div>;
}

type Props={data:Manufacturer;list:string;tab:string;write:boolean;canAudit:boolean;canReferences:boolean;canOEM:boolean};
export function ManufacturerStudio({data,list,tab,write,canAudit,children}:Props&{children:ReactNode}) {
  const path=routes.manufacturers+"/"+data.id,back=routes.manufacturers+(list?"?"+list:"");
  const tabs={
    general:<><Network/>Prezentare generală</>,relatie:<><Coins/>Date comerciale</>,
    publicare:<><Search/>SEO și publicare</>,documente:<><FileText/>Documente</>,
    ...(canAudit?{audit:<><History/>Istoric și audit</>}:{}),
  };
  return <StudioWorkspace>
    <div className="studio-crumb"><Breadcrumb kind="manufacturers" name={data.name} registryHref={back}/>
      {data.updatedAt&&<span><Clock3 size={15}/>Ultima actualizare · {dateTime(data.updatedAt)}</span>}</div>
    <Link className="studio-back" href={back}><ArrowLeft size={15}/>Înapoi la registru</Link>
    <header className="studio-heading">
      <ShowroomImage key={data.assetId} id={data.assetId} brand/>
      <div className="studio-name"><h1>{data.name}</h1>
        <div className="studio-meta"><span>{[data.slug,...data.universes.map(key=>universeLabels[key])].join(" · ")}</span>
          <Status value={data.status}/><span className={data.isDemo?"studio-demo":"studio-real"}>{data.isDemo?"Date demonstrative":"Date reale"}</span>
          <ManufacturerRelationship value={data.relationshipStatus}/>
        </div>
      </div>
      {write&&data.isDemo&&<ConvertDemo kind="manufacturers" id={data.id} name={data.name} revision={data.revision} list={list}/>}
    </header>
    <EditorTabs tabs={tabs} base={link(path,{list})} active={tab in tabs?tab:"general"}/>
    {data.isDemo&&["relatie","publicare","documente"].includes(tab)&&<div className="studio-note"><Info size={17}/>
      {write?"Transformă fișa în date reale pentru a edita datele comerciale și SEO, a gestiona documentele și a publica producătorul.":
      "Datele comerciale, SEO și documentele acestei fișe sunt disponibile doar pentru consultare."}</div>}
    {children}
  </StudioWorkspace>;
}

export function ManufacturerStatus({data,list,write}:{data:Manufacturer;list:string;write:boolean}) {
  const path=routes.manufacturers+"/"+data.id;
  const reasons:Record<string,string>={demo:"Date demonstrative",identity:"Identitate incompletă",archived:"Fișă arhivată"};
  return <StudioPanel title="Status și validare" icon={ShieldCheck}>
    <dl className="studio-status">
      <div><dt><Handshake/>Relație comercială</dt><dd><Link href={link(path,{tab:"relatie",list})}><ManufacturerRelationship value={data.relationshipStatus}/></Link></dd></div>
      <div><dt><PanelTop/>Publicare</dt><dd><Link href={link(path,{tab:"publicare",list})}><Status value={data.status}/></Link></dd></div>
      <div><dt><ShieldCheck/>Stare validare</dt><dd>{data.readiness.eligible?"Condiții de publicare îndeplinite":data.readiness.blocking.map(key=>reasons[key]??key).join(" · ")}</dd></div>
    </dl>
    {data.isDemo?<div className="studio-note"><Info size={17}/>După conversie poți gestiona relația comercială, SEO și documentele. Producătorul rămâne în ciornă.</div>:
      <><p>Validarea se actualizează automat. Relația comercială se stabilește în Date comerciale.</p>
      <div className="studio-links"><ActionLink href={link(path,{tab:"relatie",list})}>{write?"Editează relația":"Vezi relația"}</ActionLink>
      <ActionLink href={link(path,{tab:"publicare",list})}>SEO și publicare</ActionLink></div></>}
  </StudioPanel>;
}

export function ManufacturerOverview({data,list,write,canReferences,canOEM,tab,logoId,storageConfigured}:Props&{logoId?:string;storageConfigured:boolean}) {
  const id=data.id,path=routes.manufacturers+"/"+id,filter={manufacturerId:id};
  const section=(tab:string)=>link(path,{tab,list});
  return <div className="editor-split studio-split">
    <div className="editor-stack" id="informatii-producator">
      <StudioPanel title="Informații generale" icon={SquarePen}>
        {write?<Form key={id+"-"+data.revision} kind="manufacturers" verb="identity" id={id} tab={tab} revision={data.revision} title="Salvează modificările"
          heading={false} cancelHref={section("general")} className="editor-form studio-form">
          <input type="hidden" name="list" value={list}/><ManufacturerEditor data={data}/>
        </Form>:<ValueList fields={[["Nume producător",data.officialName],["Identificator URL",data.slug],["Țară / regiune",data.country],
          ["Website oficial",data.website],["Universuri asociate",data.universes.map(k=>universeLabels[k]).join(" · ")],["Nume afișat",data.profile.displayName],
          ["Descriere",data.profile.description],["Descriere extinsă",data.profile.extendedDescription]]}/>}
      </StudioPanel>
      <StudioPanel title="Indicatori asociați" icon={ChartNoAxesColumn}>
        <div className="studio-metrics">
          <StudioMetric icon={Box} title="Modele" value={data.models} action="Vezi modelele" href={canReferences?link(routes.models,filter):undefined}/>
          <StudioMetric icon={Layers3} title="Variante" value={data.variants} action="Vezi variantele" href={canReferences?link(routes.configurations,filter):undefined}/>
          <StudioMetric icon={List} title="Listări active" value={data.activeListings} action="Vezi listările" href={canReferences?link(routes.listings,filter):undefined}/>
          <StudioMetric icon={FileText} title="Documente" value={data.documentCount} action="Vezi documentele" href={canReferences?link("/operatiuni/documente",filter):section("documente")}/>
        </div>
      </StudioPanel>
      <StudioPanel title="Asocieri rapide" icon={Boxes}>
        <div className="studio-links">
          {canOEM&&<ActionLink href={link("/operatiuni/oem",filter)}><Tags size={16}/>Accesorii OEM</ActionLink>}
          <ActionLink href={section("identitate")+"#imagini-producator"}><ImageIcon size={16}/>Imagini showroom</ActionLink>
          {data.website&&/^https:\/\//i.test(data.website)&&<a className="km0-action" href={data.website} target="_blank" rel="noreferrer"><Globe size={16}/>Website oficial</a>}
        </div>
      </StudioPanel>
    </div>
    <aside className="editor-stack">
      <ManufacturerLogo key={id} id={id} revision={data.revision} assetId={data.assetId} logoId={logoId}
        editable={write} reason={data.status==="archived"?"Restaurează producătorul pentru a modifica logo-ul.":"Contul tău are acces de citire."}
        storageConfigured={storageConfigured}/>
      <ManufacturerStatus data={data} list={list} write={write}/>
    </aside>
  </div>;
}
