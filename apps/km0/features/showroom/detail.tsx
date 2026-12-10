import "./showroom.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import { ArrowLeft,Archive,Building2,CarFront,ExternalLink,FileText,History,Pencil,Plus,Tags } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink } from "../../components/actions";
import { DataTable,Feedback,PageHeader,Pagination,ValueList } from "../../components/management";
import { Field,TextField } from "../../components/operations";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { ShowroomImage,ShowroomUpload,SpecificationFields } from "./controls";
import { DemoAccessories,DemoConfigurations,DemoEquipment,DemoOverview,demoImageUrl,demoPublicUrl,specificationText } from "./demonstration";
import { Breadcrumb,canManage,ShowroomDirectory,Identity,Status,Summary,type Context } from "./directory";
import { ConfigurationFields,DealerLocationFields,Form,ListingFields,ManufacturerFields,ModelFields,RelationshipFields } from "./forms";
import { availabilityLabels,commercialLabels,dealerCapabilities,documentLabels,link,money,routes,saleLabels,universeLabels,
  type Configuration,type Listing,type Manufacturer,type Model,type Owner,type Register } from "./model";

type Tab = readonly [string,string];
const identity=["identitate","Identitate și media"] as const;
const audit=["audit","Istoric și audit"] as const;
const seo=["publicare","SEO și publicare"] as const;
const documents=["documente","Documente"] as const;
const overview=["general","Prezentare generală"] as const;
function Tabs({items,path,tab,label="Secțiunile fișei"}:{items:readonly Tab[];path:string;tab:string;label?:string}) {
  return <nav className="taxonomy-tabs showroom-tabs" aria-label={label}>{items.map(([key,title])=>
    <Link key={key} aria-current={key===tab?"page":undefined} href={link(path,{tab:key==="general"?undefined:key})}>{title}</Link>
  )}</nav>;
}
function Panel({title,children}:{title:string;children:ReactNode}) {
  return <section className="table-card showroom-panel"><h2>{title}</h2>{children}</section>;
}
function Header({kind,id,title,description,assetId,demoImage,status,demo,brand,write,extra}:{
  kind:Register;id:string;title:string;description:string;assetId?:string|null;demoImage?:string;status:Parameters<typeof Status>[0]["value"];
  demo:boolean;brand?:boolean;write:boolean;extra?:ReactNode;
}) {
  const path=routes[kind]+"/"+id;
  const Icon=kind==="manufacturers"?Building2:kind==="listings"?Tags:CarFront;
  return <>
    <Breadcrumb kind={kind} name={title}/>
    <div className="product-topline"><ActionLink href={routes[kind]}><ArrowLeft size={16}/> Înapoi la registru</ActionLink></div>
    <div className="showroom-detail-header">
      <ShowroomImage key={assetId??demoImage} id={assetId} src={demoImage&&demoImageUrl(demoImage)} brand={brand}/>
      <PageHeader title={title} description={description} icon={<Icon size={23}/>} actions={write?
        <ActionLink href={path+"?tab="+(kind==="listings"?"comercial":"identitate")+"&edit=1"}><Pencil size={16}/> Editează</ActionLink>:undefined}/>
    </div>
    <div className="showroom-actions"><Status value={status}/>{demo&&<span className="demo-tag">Date demonstrative</span>}{extra}</div>
  </>;
}
const locationAccess=["locations.read"];
const docHref=(kind:Owner,id:string)=>link("/operatiuni/documente",{
  ...(kind==="manufacturers"?{manufacturerId:id}:kind==="models"?{modelId:id}:{variantId:id}),
});
const oemHref=(kind:Owner,id:string)=>link("/operatiuni/oem",{
  ...(kind==="manufacturers"?{manufacturerId:id}:kind==="models"?{modelId:id}:{variantId:id}),
});
export async function ShowroomDetail({kind,id,api,principal,query}:Context&{kind:Register;id:string}) {
  const context={api,principal,query},path=routes[kind]+"/"+id;
  const canAudit=hasAllPermissions(principal,["staff.audit.read"]);
  const canReferences=hasAllPermissions(principal,["vehicles.read"]);
  const canOEM=canReferences&&hasAllPermissions(principal,["products.read"]);
  const canCompatibility=canOEM&&hasAllPermissions(principal,["compatibility.review"]);
  let content:ReactNode;
  if (kind==="manufacturers") {
    const data=await api.get("/v1/staff/showroom-manager/manufacturers/{id}",{params:{id}});
    const write=canManage(principal,kind)&&!data.isDemo;
    const tabs:Tab[]=[overview,identity,...(canReferences?[["modele","Modele de vehicule"] as const]:[]),["relatie","Relație comercială"],
      ...(canOEM?[["oem","Accesorii OEM"] as const]:[]),documents,seo,...(canAudit?[audit]:[])];
    const tab=tabs.some(([key])=>key===query.tab)?query.tab!:"general";
    if (tab==="modele") content=await ShowroomDirectory({...context,kind:"models",scope:{manufacturerId:id}});
    else if (tab==="identitate") content=<><Panel title="Identitatea producătorului">
      <ValueList fields={[["Denumire oficială",data.officialName],["Identificator URL",data.slug],["Website oficial",data.website],
        ["Țara de origine",data.profile.country],["Descriere",data.profile.description],["Descriere extinsă",data.profile.extendedDescription]]}/>
    </Panel>{await Assets({...context,kind,id,revision:data.revision,tab,write})}
      {query.edit==="1"&&write&&<TaxonomyDrawer title="Editează producătorul" returnTo={link(path,{tab})} editable>
        <Form kind={kind} verb="identity" id={id} tab={tab} revision={data.revision} title="Salvează producătorul"><ManufacturerFields record={data}/></Form>
      </TaxonomyDrawer>}
    </>;
    else if (tab==="relatie") content=await Relationship({...context,data,tab,write});
    else if (tab==="publicare") content=await Seo({...context,kind,data,tab,write});
    else if (tab==="audit") content=await Audit({...context,kind,id});
    else if (tab==="documente") content=<>{await Assets({...context,kind,id,revision:data.revision,tab,write,document:true})}
      <ActionLink href={docHref(kind,id)}>Biblioteca de documente</ActionLink></>;
    else if (tab==="oem") content=<Panel title="Accesorii OEM"><ActionLink href={oemHref(kind,id)}>Deschide asocierile producătorului</ActionLink></Panel>;
    else content=<><Summary items={[["Modele",data.models],["Variante",data.variants],["Listări active",data.activeListings],["Documente",data.documentCount]]}/>
      <div className="showroom-panels"><Panel title="Identitate">
        <ValueList fields={[["Denumire oficială",data.officialName],["Identificator URL",data.slug],["Website",data.website],["Ultima modificare",data.updatedAt?dateTime(data.updatedAt):undefined]]}/>
      </Panel><Panel title="Relație și publicare"><ValueList fields={[
        ["Relație comercială",commercialLabels[data.relationshipStatus]],["Locații asociate",data.locations.length],
        ["Vizibilitate",<Status key="publication" value={data.status}/>],["Publicat la",data.publishedAt?dateTime(data.publishedAt):null],
      ]}/></Panel></div>
      <Panel title="Acțiuni rapide"><div className="showroom-actions">
        {canReferences&&<><ActionLink href={link(routes.models,{manufacturerId:id})}>Vezi modelele</ActionLink>
          <ActionLink href={link(routes.listings,{manufacturerId:id})}>Vezi listările</ActionLink></>}
        <ActionLink href={docHref(kind,id)}><FileText size={16}/> Documente</ActionLink>
      </div></Panel>
    </>;
    return <div className="taxonomy showroom-workspace operation-stack"><Header kind={kind} id={id} title={data.name} brand
      description={data.universes.map(value=>universeLabels[value]).join(" · ")||"Universuri nespecificate"}
      status={data.status} demo={data.isDemo} assetId={data.assetId} write={write}
      extra={<span className="taxonomy-soft">Relație comercială · {commercialLabels[data.relationshipStatus]}</span>}/>
      <Tabs items={tabs} path={path} tab={tab}/>{saved(query)}{content}</div>;
  }
  if (kind==="models") {
    const data=await api.get("/v1/staff/showroom-manager/models/{id}",{params:{id}});
    const demo=data.demonstration;
    const write=canManage(principal,kind)&&!data.isDemo;
    const groups:readonly { key:string; label:string; items:Tab[] }[]=[
      {key:"general",label:"Prezentare generală",items:[overview]},
      {key:"identitate",label:"Informații vehicul",items:[identity,["specificatii","Specificații tehnice"],
        ...(demo?.features.length?[["echipare","Echipare și tehnologii"] as const]:[]),["generatii","Generații și ani model"]]},
      {key:"configuratii",label:"Comercial",items:[["configuratii","Variante și configurații"],["listari","Listări comerciale"]]},
      {key:canOEM?"oem":"documente",label:"Accesorii și documentație",items:[...(canOEM?[["oem","Accesorii OEM"] as const]:[]),
        ...(canCompatibility?[["compatibilitate","Compatibilitate"] as const]:[]),documents,
        ...(demo?[["service","Service și garanție"] as const]:[])]},
      {key:"publicare",label:"Publicare și audit",items:[seo,...(canAudit?[audit]:[])]},
    ];
    const group=groups.find(entry=>entry.items.some(([key])=>key===query.tab))??groups[0],tab=query.tab&&group.items.some(([key])=>key===query.tab)?query.tab:"general";
    if (tab==="configuratii"||tab==="listari") content=demo?.variants.length?<DemoConfigurations demo={demo} listings={tab==="listari"}/>:
      await ShowroomDirectory({...context,kind:tab==="configuratii"?"configurations":"listings",model:data});
    else if (tab==="identitate") content=<><Panel title="Identitatea modelului"><ValueList fields={[
      ["Producător",data.manufacturer],["Identificator URL",data.slug],["Univers",universeLabels[data.universe]],["Disciplină",data.discipline],
      ["Descriere",data.profile.description],["Descriere extinsă",data.profile.extendedDescription],
      ["Video",data.profile.publicVideo?<a href={data.profile.publicVideo} target="_blank" rel="noreferrer">Deschide sursa video</a>:null],
    ]}/></Panel>{await Assets({...context,kind,id,revision:data.revision,tab,write})}
      {query.edit==="1"&&write&&<TaxonomyDrawer title="Editează modelul" returnTo={link(path,{tab})} editable>
        <Form kind={kind} verb="identity" id={id} tab={tab} revision={data.revision} title="Salvează modelul"><ModelFields record={data}/></Form>
      </TaxonomyDrawer>}
    </>;
    else if (tab==="specificatii") content=<Panel title="Specificații tehnice">
      <ValueList fields={Object.entries(data.specifications).map(([name,value])=>specificationText(name,value,Boolean(demo)))}/>
      {write&&<Form kind={kind} verb="specs" id={id} tab={tab} revision={data.revision} title="Salvează specificațiile">
        <SpecificationFields initial={data.specifications} hints={specHints[data.universe]}/>
      </Form>}
    </Panel>;
    else if (tab==="echipare"&&demo) content=<DemoEquipment demo={demo}/>;
    else if (tab==="generatii") content=<Generations data={data} write={write} query={query}/>;
    else if (tab==="publicare") content=await Seo({...context,kind,data,tab,write:write&&hasAllPermissions(principal,["vehicles.publish"])});
    else if (tab==="audit") content=await Audit({...context,kind,id});
    else if (tab==="documente") content=<>{demo&&data.documentCount===0&&
      <p className="notice">Documentele aprobate pentru această versiune sunt în pregătire.</p>}
      {await Assets({...context,kind,id,revision:data.revision,tab,write,document:true})}
      <ActionLink href={docHref(kind,id)}>Biblioteca de documente</ActionLink></>;
    else if (tab==="oem") content=<>
      {demo?.accessories.length?<DemoAccessories demo={demo}/>:null}
      <Panel title="Accesorii OEM"><ActionLink href={oemHref(kind,id)}>Accesorii asociate modelului</ActionLink></Panel>
    </>;
    else if (tab==="service"&&demo) content=<Panel title="Service și garanție">
      <p>Operațiunile disponibile și condițiile de garanție se confirmă pentru model, an și versiune.</p>
      <div><ActionLink href={demoPublicUrl(demo)+"#service"}>Vezi opțiunile de service pe website</ActionLink></div>
    </Panel>;
    else if (tab==="compatibilitate") content=await Compatibility({...context,id});
    else content=<>{demo&&<DemoOverview demo={demo} name={data.name}/>}
      <Summary items={[["Generații",data.generationRows.length],["Ani model",data.yearRows.length],["Variante",data.variants],
      ["Listări active",data.activeListings],["Documente",data.documentCount]]}/>
      <div className="showroom-panels"><Panel title="Identitate"><ValueList fields={[
        ["Producător",data.manufacturer],["Univers",universeLabels[data.universe]],["Disciplină",data.discipline],["Identificator URL",data.slug],
        ["Ani model",data.years.join(", ")||undefined],["Ultima modificare",data.updatedAt?dateTime(data.updatedAt):null],
      ]}/></Panel><Panel title="Publicare"><ValueList fields={[
        ["Stare",<Status key="publication" value={data.status}/>],["Pregătire",data.readiness.eligible?"Poate fi publicat":"Necesită verificare"],
        ["Listări comerciale",data.listings],["Listări active",data.activeListings],
      ]}/></Panel></div>
      <Panel title="Acces rapid"><div id="variante" className="showroom-actions">
        <ActionLink href={path+"?tab=configuratii"}>Variante și configurații</ActionLink><ActionLink href={path+"?tab=listari"}>Listări comerciale</ActionLink>
        {canOEM&&<ActionLink href={oemHref(kind,id)}>Accesorii OEM</ActionLink>}
      </div></Panel></>;
    return <div className="taxonomy showroom-workspace operation-stack"><Header kind={kind} id={id} title={data.name}
      description={[data.manufacturer,universeLabels[data.universe],data.discipline].filter(Boolean).join(" · ")} status={data.status}
      demo={data.isDemo} assetId={data.assetId} demoImage={demo?.gallery[0]} write={write} extra={hasAllPermissions(principal,["manufacturers.read"])?
        <Identity name={data.manufacturer} href={routes.manufacturers+"/"+data.manufacturerId} assetId={data.logoId}
          imageSrc={demo?.brandLogo&&demoImageUrl(demo.brandLogo)} brand/>:undefined}/>
      <nav className="taxonomy-tabs showroom-tabs showroom-groups" aria-label="Grupuri ale fișei">{groups.map(entry=>
        <Link key={entry.key} href={link(path,{tab:entry.key==="general"?undefined:entry.key})}
          aria-current={entry===group?"page":undefined}>{entry.label}</Link>)}</nav>
      {group.items.length>1&&<Tabs items={group.items} path={path} tab={tab}/>}
      {saved(query)}{content}</div>;
  }

  const data=kind==="configurations" ? await api.get("/v1/staff/showroom-manager/configurations/{id}",{params:{id}}) :
    await api.get("/v1/staff/showroom-manager/listings/{id}",{params:{id}});
  const write=canManage(principal,kind)&&!data.isDemo;
  const tabs:Tab[]="listingId" in data?[overview,identity,["documente","Documente"],["publicare","Publicare"],...(canAudit?[audit]:[])]:
    [overview,["comercial","Prețuri și disponibilitate"],...(hasAllPermissions(principal,["sales.enquiries.read"])?[["oferte","Solicitări și oferte"] as const]:[]),
      ["publicare","Publicare"],...(canAudit?[audit]:[])];
  const tab=tabs.some(([key])=>key===query.tab)?query.tab!:"general";
  if (tab==="audit") content=await Audit({...context,kind,id});
  else if (tab==="publicare") content=<Lifecycle kind={kind} data={data} write={write&&hasAllPermissions(principal,["vehicles.publish"])}
    ready={"ready" in data?data.ready:data.parentPublished}/>;
  else if ("listingId" in data&&tab==="documente") content=<>{await Assets({...context,kind:"configurations",id,revision:data.revision,tab,write,document:true})}
    <ActionLink href={docHref("configurations",id)}>Biblioteca de documente</ActionLink></>;
  else if ("listingId" in data&&tab==="identitate") content=<><Panel title="Caracteristici">
    <ValueList fields={[["Referință configurație",data.code],["An model",data.modelYear],["Generație",data.generation],
      ...Object.entries(data.specifications).map(([key,value])=>[key,String(value)] as const)]}/>
    {write&&<Form kind={kind} verb="identity" id={id} tab={tab} revision={data.revision} title="Salvează configurația">
      <ConfigurationFields record={data}/>
    </Form>}</Panel>{await Assets({...context,kind:"configurations",id,revision:data.revision,tab,write})}</>;
  else if ("saleMode" in data&&tab==="comercial") {
    const locations=hasAllPermissions(principal,locationAccess)?(await api.get("/v1/staff/locations",{})).items:[];
    content=<><ListingOverview data={data}/>
      {write&&<Form kind={kind} verb="identity" id={id} tab={tab} revision={data.revision} title="Salvează listarea">
        <ListingFields record={data} locations={locations}/>
      </Form>}</>;
  } else if ("saleMode" in data&&tab==="oferte") content=await Quotations({...context,id});
  else content=<>
    {"saleMode" in data?<ListingOverview data={data}/>:<Panel title="Configurație"><ValueList fields={[
      ["An model",data.modelYear],["Generație",data.generation],["Disciplină",data.discipline],["Referință",data.code],
      ["Listare",data.listingStatus?<Status key="listing" value={data.listingStatus}/>:"Fără listare"],
    ]}/></Panel>}
    <Panel title="Înregistrări asociate"><div className="showroom-actions">
      <ActionLink href={routes.models+"/"+data.modelId}>Vezi modelul</ActionLink>
      {hasAllPermissions(principal,["manufacturers.read"])&&<ActionLink href={routes.manufacturers+"/"+data.manufacturerId}>Vezi producătorul</ActionLink>}
      {"variantId" in data?<ActionLink href={routes.configurations+"/"+data.variantId}>Vezi configurația</ActionLink>:
        data.listingId?<ActionLink href={routes.listings+"/"+data.listingId}>Vezi listarea</ActionLink>:
          write&&<ActionLink primary href={link(routes.listings,{variantId:id,nou:"1"})}><Plus size={16}/> Listare nouă</ActionLink>}
      {canOEM&&<ActionLink href={oemHref("configurations","variantId" in data?data.variantId:id)}>Accesorii OEM</ActionLink>}
      <ActionLink href={docHref("configurations","variantId" in data?data.variantId:id)}>Documente</ActionLink>
    </div></Panel>
  </>;
  return <div className="taxonomy showroom-workspace operation-stack"><Header kind={kind} id={id}
    title={"saleMode" in data?data.reference??data.model+" · "+data.label:data.label} assetId={data.assetId}
    description={[data.manufacturer,data.model,String(data.modelYear),universeLabels[data.universe]].join(" · ")}
    status={data.status} demo={data.isDemo} write={write} extra={"saleMode" in data?<span>{saleLabels[data.saleMode]} · {availabilityLabels[data.availability??"unknown"]}</span>:undefined}/>
    <Tabs items={tabs} path={path} tab={tab}/>{saved(query)}{content}</div>;
}
function saved(query:Context["query"]) {
  return query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>;
}
const specHints={moto:["cilindree","putere","transmisie"],velo:["cadru","roți","frâne"],"atv-ssv":["tracțiune","sarcină utilă","transmisie"],
  snow:["lungime șenilă","suspensie"],marine:["lungime","propulsie","capacitate"]};
function Generations({data,write,query}:{data:Model;write:boolean;query:Context["query"]}) {
  const tab="generatii",path=routes.models+"/"+data.id;
  const current=data.generationRows.find(row=>row.id===query.editGeneration);
  return <>
    <Panel title="Generații"><DataTable columns={["Generație","Început producție","Sfârșit producție","Acțiuni"]} rows={data.generationRows.map(row=>({
      key:row.id,cells:[row.name,row.productionStart??"—",row.productionEnd??"—",write?<ActionLink key="edit"
        href={link(path,{tab,editGeneration:row.id})}>Editează generația</ActionLink>:"—"],
    }))}/></Panel>
    <Panel title="Ani model"><DataTable columns={["An model","Generație","Sursă"]} rows={data.yearRows.map(row=>({
      key:String(row.year),cells:[row.year,data.generationRows.find(item=>item.id===row.generationId)?.name??"—",row.inferred?"Din configurația existentă":"Registru ani model"],
    }))}/></Panel>
    {write&&<div className="showroom-panels"><Form kind="models" verb="generation" id={data.id} revision={data.revision} tab={tab}
      title={current?"Salvează generația":"Adaugă generație"}>
      {current&&<input name="generationId" type="hidden" value={current.id}/>}
      <Field name="generation" label="Denumire generație" value={current?.name} max={120}/>
      <Field name="productionStart" label="Primul an de producție" type="number" value={current?.productionStart?.toString()} optional/>
      <Field name="productionEnd" label="Ultimul an de producție" type="number" value={current?.productionEnd?.toString()} optional/>
    </Form><Form kind="models" verb="year" id={data.id} revision={data.revision} tab={tab} title="Salvează anul model">
      <Field name="modelYear" label="An model" type="number"/><label>Generație<select name="generationId">
        <option value="">Nespecificată</option>{data.generationRows.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
    </Form></div>}
  </>;
}
async function Relationship({api,principal,data,write,tab,query}:Context&{data:Manufacturer;write:boolean;tab:string}) {
  const locations=hasAllPermissions(principal,locationAccess)?(await api.get("/v1/staff/locations",{})).items:[];
  const selected=data.locations.find(item=>item.id===query.locationEdit);
  return <>
    <Panel title="Relația comercială"><ValueList fields={[
      ["Stare",commercialLabels[data.relationshipStatus]],["Referință",data.relationship?.evidence],
      ["Contact comercial",data.relationship?.contact],["Note interne",data.relationship?.notes],
    ]}/>{write&&<Form kind="manufacturers" verb="relationship" id={data.id} tab={tab} revision={data.revision}
      title="Salvează relația comercială"><RelationshipFields record={data}/></Form>}</Panel>
    <Panel title="Locații asociate"><DataTable columns={["Locație","Capabilități","Acțiuni"]} rows={data.locations.map(item=>({
      key:item.id,cells:[item.name,item.capabilities.map(key=>dealerCapabilities[key]).join(" · "),write&&locations.length?
        <ActionLink key="edit" href={link(routes.manufacturers+"/"+data.id,{tab,locationEdit:item.id})}>Editează</ActionLink>:"—"],
    }))}/>{write&&locations.length>0&&<Form kind="manufacturers" verb="location" id={data.id} tab={tab} revision={data.revision} title="Salvează locația">
      <DealerLocationFields locations={locations} record={selected}/>
    </Form>}</Panel>
  </>;
}
async function Seo({api,kind,data,write,tab}:Context&{kind:"manufacturers"|"models";data:Manufacturer|Model;write:boolean;tab:string}) {
  const files=write?(await api.get(`/v1/staff/showroom-manager/${kind}/{id}/assets` as const,{params:{id:data.id},query:{limit:100}})).items
    .filter(item=>item.kind!=="document"&&!item.archivedAt&&item.visibility==="public"):[];
  return <>
    <Panel title="Conținut public și SEO"><ValueList fields={[
      ["Identificator URL",data.slug],["Titlu public",data.profile.publicTitle],["Titlu SEO",data.profile.seoTitle],["Descriere meta",data.profile.metaDescription],
    ]}/>{write&&<Form kind={kind} verb="seo" id={data.id} tab={tab} revision={data.revision} title="Salvează SEO">
      <Field name="publicTitle" label="Titlu public" value={data.profile.publicTitle} max={120} optional/>
      <Field name="seoTitle" label="Titlu SEO" value={data.profile.seoTitle} max={120} optional/>
      <TextField name="metaDescription" label="Descriere meta" value={data.profile.metaDescription} max={320} optional/>
      <TextField name="publicDescription" label="Descriere publică" value={data.profile.publicDescription} max={4000} optional/>
      <label>Imagine socială<select name="socialImageId" defaultValue={data.profile.socialImageId??""}>
        <option value="">Nespecificată</option>{files.map(file=><option value={file.id} key={file.id}>{file.title}</option>)}</select></label>
    </Form>}</Panel>
    <Lifecycle kind={kind} data={data} write={write} ready={data.readiness.eligible}/>
  </>;
}
function Lifecycle({kind,data,write,ready}:{kind:Register;data:Manufacturer|Model|Configuration|Listing;write:boolean;ready:boolean}) {
  const actions=data.status==="archived"?[["draft","Restaurează ca ciornă"]]:
    data.status==="published"?[["draft","Retrage din publicare"],...(kind==="listings"?[["suspended","Suspendă listarea"]]:[]),["archived","Arhivează"]]:
      [...(ready?[["published","Publică"]]:[]),["archived","Arhivează"]];
  return <Panel title="Publicare"><ValueList fields={[["Stare",<Status key="state" value={data.status}/>],
    ["Pregătire",ready?"Condiții îndeplinite":"Verifică starea înregistrării, a elementelor asociate și condițiile comerciale"]]}/>
    {write&&<div className="showroom-panels">{actions.map(([value,label])=><Form key={value} kind={kind} verb="lifecycle"
      id={data.id} tab="publicare" revision={data.revision} title={label} confirmation="Confirmi schimbarea stării de publicare?">
      <input name="status" type="hidden" value={value}/>
    </Form>)}</div>}
  </Panel>;
}
async function Assets({api,query,kind,id,revision,tab,write,document=false}:Context&{
  kind:Owner;id:string;revision:number;tab:string;write:boolean;document?:boolean;
}) {
  const path=routes[kind]+"/"+id, page=await api.get(`/v1/staff/showroom-manager/${kind}/{id}/assets` as const,{
    params:{id},query:{...pageQuery(query.offset,query.limit),kind:document?"document":undefined},
  });
  const items=document?page.items:page.items.filter(item=>item.kind!=="document");
  const replaces=items.find(item=>item.id===query.versiune&&!item.archivedAt&&!item.supersededAt);
  return <Panel title={document?"Fișiere asociate":"Imagini și logo"}>
    <DataTable columns={["Titlu","Tip","Acces","Încărcat","Acțiuni"]} rows={items.map(item=>({key:item.id,cells:[
      item.title,item.documentType?documentLabels[item.documentType]:item.kind==="logo"?"Logo":"Imagine",
      [item.visibility==="public"?"Publicabil":"Intern",item.archivedAt?"Arhivat":item.supersededAt?"Versiune anterioară":""].filter(Boolean).join(" · "),
      dateTime(item.recordedAt),<div className="showroom-actions" key="actions">
        <a className="km0-action" href={"/showroom-media/"+item.id} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Deschide</a>
        <a className="km0-action" href={"/showroom-media/"+item.id+"?download=1"}>Descarcă</a>
        {write&&!item.archivedAt&&(document&&!item.supersededAt?<ActionLink href={link(path,{tab,versiune:item.id})}>Versiune nouă</ActionLink>:
          !document?<ActionLink href={link(path,{tab,asset:item.id,act:"primary"})}>Imagine principală</ActionLink>:null)}
        {write&&!item.archivedAt&&<ActionLink href={link(path,{tab,asset:item.id,act:"archive"})}><Archive size={15}/> Arhivează</ActionLink>}
      </div>,
    ]}))}/>
    <Pagination base={path} state={{tab}} page={{...page,items}} resize/>
    {write&&page.storageConfigured&&<ShowroomUpload key={replaces?.id??String(revision)} kind={kind} id={id} revision={revision} document={document} replaces={replaces}/>}
    {write&&!page.storageConfigured&&<p>Stocarea S3 trebuie configurată pentru încărcare.</p>}
    {write&&items.some(item=>item.id===query.asset)&&<TaxonomyDrawer title="Gestionează fișierul" returnTo={link(path,{tab})}>
      <Form kind={kind} verb="asset" id={id} tab={tab} revision={revision} title={query.act==="primary"?"Setează imaginea principală":"Arhivează fișierul"}
        confirmation="Confirmi schimbarea asocierii fișierului?"><input type="hidden" name="assetId" value={query.asset}/><input type="hidden" name="action" value={query.act}/>
      </Form></TaxonomyDrawer>}
  </Panel>;
}
async function Audit({api,query,kind,id}:Context&{kind:Register;id:string}) {
  const page=await api.get(`/v1/staff/showroom-manager/${kind}/{id}/audit` as const,{params:{id},query:pageQuery(query.offset,query.limit)});
  const labels:Record<string,string>={create:"Creare",identity:"Identitate",commercial:"Date comerciale",seo:"SEO și publicare",relationship:"Relație comercială",
    location:"Locație",specifications:"Specificații",generation:"Generație",model_year:"An model",published:"Publicare",draft:"Retragere",archived:"Arhivare",
    suspended:"Suspendare",associate:"Fișier asociat",primary:"Imagine principală",archive:"Fișier arhivat",publish:"Publicare"};
  const changeFields:Record<string,string>={amountMinor:"Preț în unități minore",currency:"Monedă",availability:"Disponibilitate",saleMode:"Mod comercial",
    priceVisibility:"Afișare preț",publicTitle:"Titlu public",validUntil:"Valabilitate"};
  return <Panel title="Istoric și audit"><DataTable columns={["Eveniment","Operator","Moment","Modificări"]} rows={page.items.map(item=>({
    key:item.id,cells:[<span key="title"><History size={15}/> {labels[item.action.split(".").at(-1)??""]??"Actualizare în Showroom"}</span>,item.actor??"—",
      dateTime(item.recordedAt),Object.entries(item.changes??{}).flatMap(([key,value])=>{
        if (!changeFields[key]||!value||typeof value!=="object"||!("before" in value)||!("after" in value)) return [];
        const local=(part:unknown)=>typeof part==="string"?saleLabels[part as keyof typeof saleLabels]??availabilityLabels[part as keyof typeof availabilityLabels]??part:part==null?"—":String(part);
        return [<div key={key}>{changeFields[key]} · {local(value.before)} → {local(value.after)}</div>];
      })],
  }))}/><Pagination resize base={routes[kind]+"/"+id} state={{tab:"audit"}} page={page}/></Panel>;
}
async function Compatibility({api,query,id}:Context&{id:string}) {
  const page=await api.get("/v1/staff/showroom-manager/models/{id}/compatibility",{params:{id},query:pageQuery(query.offset,query.limit)});
  const labels:Record<string,string>={compatible:"Compatibil",incompatible:"Incompatibil",unknown:"Necunoscut",conditional:"Condiționat"};
  return <Panel title="Reguli de compatibilitate"><DataTable columns={["Configurație","Produs","SKU","Verdict","Dovadă","Verificat la"]} rows={page.items.map(item=>({
    key:item.id,cells:[item.variant,<ActionLink key="product" href={"/operatiuni/produse/"+item.productId+"?tab=compatibilitate"}>{item.product}</ActionLink>,
      item.sku||"—",labels[item.verdict]??"În evaluare",item.evidence,dateTime(item.reviewedAt)],
  }))}/><Pagination resize base={routes.models+"/"+id} state={{tab:"compatibilitate"}} page={page}/></Panel>;
}
function ListingOverview({data}:{data:Listing}) {
  return <><Summary items={[["Preț",data.priceVisibility==="on_request"?"La cerere":money(data.amountMinor,data.currency)??"Necunoscut"],
    ["Disponibilitate",availabilityLabels[data.availability??"unknown"]],["Locație",data.location??"Neasociată"],["Oferte active",data.activeQuotationCount]]}/>
    <Panel title="Informații comerciale"><ValueList fields={[
      ["Mod comercial",saleLabels[data.saleMode]],["Referință",data.reference],["Ultima confirmare",data.availabilityAt?dateTime(data.availabilityAt):null],
      ["Dovadă disponibilitate",data.availabilityEvidence],["Valabilă până la",data.validUntil],["Condiții",data.conditions],
    ]}/></Panel></>;
}
async function Quotations({api,query,id}:Context&{id:string}) {
  const page=await api.get("/v1/staff/showroom-manager/listings/{id}/quotations",{params:{id},query:pageQuery(query.offset,query.limit)});
  const labels:Record<string,string>={draft:"Ciornă",issued:"Emisă",accepted:"Acceptată",withdrawn:"Retrasă"};
  return <Panel title="Solicitări și oferte"><div className="showroom-actions"><ActionLink href="/operatiuni/solicitari">Deschide solicitările</ActionLink></div>
    <DataTable columns={["Solicitare","Ofertă","Valoare","Stare","Comandă"]} rows={page.items.map(item=>({key:item.id,cells:[
      <ActionLink key="enquiry" href={"/operatiuni/solicitari/"+item.enquiryId}>Vezi solicitarea</ActionLink>,
      <ActionLink key="offer" href={link("/operatiuni/oferte",{enquiryId:item.enquiryId,edit:item.id})}>Vezi oferta</ActionLink>,
      money(item.amountMinor,item.currency),labels[item.status]??"—",
      item.orderId?<ActionLink key="order" href={link("/operatiuni/comenzi",{orderId:item.orderId})}>Vezi comanda</ActionLink>:"—",
    ]}))}/><Pagination resize base={routes.listings+"/"+id} state={{tab:"oferte"}} page={page}/></Panel>;
}
export async function Showroom({id,kind,...context}:Context&{id?:string;kind:Register}) {
  if (!id) return ShowroomDirectory({...context,kind});
  if (id==="nou") return ShowroomDirectory({...context,kind,query:{...context.query,nou:"1"}});
  const key=reference(id);
  if (!key) return <Feedback title="Înregistrare indisponibilă"/>;
  try {
    return await ShowroomDetail({...context,kind,id:key});
  } catch(error) {
    if (kind!=="configurations"||!(error instanceof ApiError)||error.status!==404) throw error;
    await context.api.get("/v1/staff/showroom-manager/models/{id}",{params:{id:key}});
    redirect(link(routes.models+"/"+key,{tab:"configuratii"}));
  }
}
