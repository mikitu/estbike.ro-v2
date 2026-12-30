import "./showroom.css";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ApiError } from "../../../../packages/api-client";
import { FileText,Handshake,MapPin,Search,ShieldCheck,ArrowLeft,Archive,Building2,CarFront,CheckCircle2,CircleMinus,ExternalLink,Eye,Fuel,Gauge,History,Info,Layers3,MoreHorizontal,Pencil,Plus,Tags,Weight,Zap } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink,IconAction } from "../../components/actions";
import { DataTable,DetailTabs,Feedback,PageHeader,Pagination,ValueList } from "../../components/management";
import { Field,TextField } from "../../components/operations";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { ModelGallery,ShowroomImage,ShowroomUpload } from "./controls";
import { DemoAccessories,DemoEquipment,DemoPresentation,demoImageUrl,demoPublicUrl,specificationText } from "./demonstration";
import { Breadcrumb,canManage,ShowroomDirectory,Status,Summary,type Context } from "./directory";
import { ConfigurationFields,DealerLocationFields,Form,ListingFields,ModelFields,RelationshipFields } from "./forms";
import { ModelFitment } from "./fitment";
import { ConvertDemo } from "./convert-demo";
import { ManufacturerDocuments } from "./library";
import { ManufacturerStudio,ManufacturerOverview,StudioPanel } from "./manufacturer-studio";
import { AdditionalSpecifications,EquipmentFields,VehicleSpecifications } from "./vehicle-fields";
import { availabilityLabels,commercialLabels,configurationListQuery,dealerCapabilities,documentLabels,link,manufacturerListQuery,modelListQuery,money,routes,saleLabels,specificationDisplay,universeLabels,yearRange,
  type Configuration,type Listing,type Manufacturer,type Model,type Owner,type Register } from "./model";

type Tab = readonly [string,string];
const identity=["identitate","Identitate și media"] as const;
const audit=["audit","Istoric și audit"] as const;
const seo=["publicare","SEO și publicare"] as const;
const documents=["documente","Documente"] as const;
const overview=["general","Prezentare generală"] as const;
function Tabs({items,path,tab,context,label="Secțiunile fișei"}:{
  items:readonly Tab[];path:string;tab:string;context?:Record<string,string|undefined>;label?:string;
}) {
  return <DetailTabs className="taxonomy-tabs showroom-tabs" label={label} items={items} selected={tab}
    href={key=>link(path,{...context,tab:key==="general"?undefined:key})}/>;
}
function Panel({title,children}:{title:ReactNode;children:ReactNode}) {
  return <section className="table-card showroom-panel"><h2>{title}</h2>{children}</section>;
}
function Header({kind,id,title,description,assetId,demoImage,status,demo,brand,write,extra,backHref,editHref}:{
  kind:Register;id:string;title:string;description:string;assetId?:string|null;demoImage?:string;status:Parameters<typeof Status>[0]["value"];
  demo:boolean;brand?:boolean;write:boolean;extra?:ReactNode;backHref?:string;editHref?:string;
}) {
  const path=routes[kind]+"/"+id;
  const Icon=kind==="manufacturers"?Building2:kind==="listings"?Tags:CarFront;
  return <>
    <Breadcrumb kind={kind} name={title} registryHref={backHref}/>
    <div className="product-topline"><ActionLink href={backHref??routes[kind]}><ArrowLeft size={16}/> Înapoi la registru</ActionLink></div>
    <div className="showroom-detail-header">
      <ShowroomImage key={assetId??demoImage} id={assetId} src={demoImage&&demoImageUrl(demoImage)} brand={brand}/>
      <PageHeader title={title} description={description} icon={<Icon size={23}/>} actions={write?
        <ActionLink href={editHref??path+"?tab="+(kind==="listings"?"comercial":"identitate")+"&edit=1"}><Pencil size={16}/> Editează</ActionLink>:undefined}/>
    </div>
    <div className="showroom-actions"><Status value={status}/>{demo&&<span className="demo-tag">Date demonstrative</span>}{extra}</div>
    {!write&&<p className="showroom-readonly">{status==="archived"?"Restaurează înregistrarea înainte de a o edita.":
      demo&&kind!=="models"?"Înregistrare demonstrativă, disponibilă pentru consultare.":"Contul tău are acces de citire la această fișă."}</p>}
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
    if (data.id!==id) redirect(link(routes.manufacturers+"/"+data.id,query));
    const manage=canManage(principal,kind);
    const write=manage&&data.status!=="archived";
    const operationalWrite=write&&!data.isDemo;
    const tabs:Tab[]=[overview,["relatie","Date comerciale"],["publicare","SEO și publicare"],documents,...(canAudit?[audit]:[])];
    const legacyTabs=["identitate",...(canReferences?["modele"]:[]),...(canOEM?["oem"]:[])];
    const tab=tabs.some(([key])=>key===query.tab)||legacyTabs.includes(query.tab??"")?query.tab!:"general";
    const register=manufacturerListQuery({},query.list);
    const list=link("",register).slice(1);
    const logos=await api.get("/v1/staff/showroom-manager/manufacturers/{id}/assets",{params:{id},query:{kind:"logo",limit:100}});
    const currentLogo=logos.items.find(asset=>asset.id===data.assetId&&!asset.archivedAt);
    const props={data:{...data,assetId:currentLogo?.id??null},list,tab,write,canAudit,canReferences,canOEM};
    if (tab==="modele") content=await ShowroomDirectory({...context,kind:"models",
      scope:{manufacturerId:id,manufacturerName:data.name,readonly:data.isDemo||data.status==="archived"}});
    else if (tab==="relatie") content=await Relationship({...context,data,tab,write:operationalWrite});
    else if (tab==="publicare") content=await Seo({...context,kind,data,tab,write:manage&&!data.isDemo});
    else if (tab==="audit") content=await Audit({...context,kind,id});
    else if (tab==="documente") content=<>{canReferences&&await ManufacturerDocuments({...context,manufacturerId:id,editable:operationalWrite})}
      {await Assets({...context,kind,id,revision:data.revision,tab,write:operationalWrite,document:true})}</>;
    else if (tab==="oem") content=<Panel title="Accesorii OEM"><ActionLink href={oemHref(kind,id)}>Deschide asocierile producătorului</ActionLink></Panel>;
    else {
      content=<><ManufacturerOverview {...props} logoId={currentLogo?.id} storageConfigured={logos.storageConfigured}/>
        {tab==="identitate"&&<div id="imagini-producator">{await Assets({...context,kind,id,revision:data.revision,tab,write:operationalWrite})}</div>}</>;
    }
    return <ManufacturerStudio {...props}>{saved(query)}{content}</ManufacturerStudio>;
  }
  if (kind==="models") {
    const data=await api.get("/v1/staff/showroom-manager/models/{id}",{params:{id}});
    const demo=data.demonstration;
    const write=canManage(principal,kind)&&data.status!=="archived";
    const specificationRows=Object.entries(data.specifications).map(([name,value])=>data.specificationDefinitions.some(field=>field.key===name)
      ? specificationDisplay(data.specificationDefinitions,name,value) : specificationText(name,value,Boolean(demo)));
    const additionalSpecifications=data.customSpecifications??[];
    const additionalRows=additionalSpecifications.map(({label,value})=>[label,value] as const);
    const allSpecificationRows=[...specificationRows,...additionalRows];
    const list=link("",modelListQuery(query.list)).slice(1);
    const backHref=link(routes.models,modelListQuery(list));
    const modelHref=(tab?:string,edit?:string)=>link(path,{list,tab,edit});
    const coreTabs:Tab[]=[overview,["specificatii","Specificații tehnice"],["configuratii","Configurații ("+data.variants+")"],
      ...(canCompatibility?[["compatibilitate","Compatibilități"] as const]:[]),["documente","Documente ("+data.documentCount+")"],...(canAudit?[audit]:[])];
    const moreTabs:Tab[]=[identity,["echipare","Echipare și tehnologii"],["generatii","Generații și ani model"],
      ["listari","Listări comerciale"],...(canOEM?[["oem","Accesorii OEM"] as const]:[]),["service","Service și garanție"],seo];
    const tab=[...coreTabs,...moreTabs].some(([key])=>key===query.tab)?query.tab!:"general";
    const editing=tab==="general"&&query.edit==="1"&&write;
    const canPublish=hasAllPermissions(principal,["vehicles.publish"])&&!data.isDemo;
    const identityForm="showroom-model-identity";
    if (tab==="configuratii"||tab==="listari") content=await ShowroomDirectory({
      ...context,kind:tab==="configuratii"?"configurations":"listings",model:data,list,
    });
    else if (tab==="identitate"&&query.edit==="1"&&write) redirect(modelHref(undefined,"1"));
    else if (tab==="identitate") content=<><Panel title="Identitatea modelului"><ValueList fields={[
      ["Producător",data.manufacturer],["Identificator URL",data.slug],["Univers",universeLabels[data.universe]],["Disciplină",data.discipline],
      ["Descriere",data.profile.description],["Descriere extinsă",data.profile.extendedDescription],
      ["Video",data.profile.publicVideo?<a href={data.profile.publicVideo} target="_blank" rel="noreferrer">Deschide sursa video</a>:null],
    ]}/></Panel><div id="imagini-model">{await Assets({...context,kind,id,revision:data.revision,tab,write})}</div>
      {write&&<ActionLink href={modelHref(undefined,"1")}>Editează informațiile generale</ActionLink>}
    </>;
    else if (tab==="specificatii") content=<section className="table-card showroom-panel showroom-technical-specs" aria-labelledby="showroom-technical-title">
      <h2 id="showroom-technical-title">Specificații tehnice</h2>
      {data.isDemo&&<p className="notice showroom-technical-notice">
        <Info size={16} aria-hidden="true"/> Specificații demonstrative. Publicarea este indisponibilă pentru acest model.
      </p>}
      {allSpecificationRows.length?<ValueList fields={allSpecificationRows}/>:
        <p className="showroom-readonly">Nu sunt specificații consemnate.</p>}
      {write&&<Form key={data.revision} kind={kind} verb="specs" id={id} tab={tab} revision={data.revision}
        heading="Editează specificațiile" title="Salvează specificațiile" className="showroom-technical-form">
        <input type="hidden" name="list" value={list}/>
        <VehicleSpecifications initial={data.specifications} definitions={data.specificationDefinitions} modelEditor/>
        <AdditionalSpecifications initial={additionalSpecifications}/>
      </Form>}
    </section>;
    else if (tab==="echipare") content=demo?<><DemoPresentation demo={demo} name={data.name}/><DemoEquipment demo={demo}/></>:<Panel title="Echipare și tehnologii">
      <DataTable columns={["Echipare","Descriere","Sursă"]} rows={data.equipment.map((item,index)=>({
        key:String(index),cells:[item.name,item.description,item.source],
      }))} emptyTitle="Nicio echipare consemnată"/>
      {write&&!data.isDemo&&<Form kind={kind} verb="equipment" id={id} tab={tab} revision={data.revision} title="Salvează echiparea">
        <EquipmentFields items={data.equipment}/>
      </Form>}
    </Panel>;
    else if (tab==="generatii") content=<Generations data={data} write={write} query={query}/>;
    else if (tab==="publicare") content=await Seo({...context,kind,data,tab,write:canManage(principal,kind)&&!data.isDemo,
      publish:hasAllPermissions(principal,["vehicles.publish"])});
    else if (tab==="audit") content=await Audit({...context,kind,id});
    else if (tab==="documente") content=<>{demo&&data.documentCount===0&&
      <p className="notice">Documentele aprobate pentru această versiune sunt în pregătire.</p>}
      {await Assets({...context,kind,id,revision:data.revision,tab,write:write&&!data.isDemo,document:true})}
      <ActionLink href={docHref(kind,id)}>Biblioteca de documente</ActionLink></>;
    else if (tab==="oem") content=<>
      {demo?.accessories.length?<DemoAccessories demo={demo}/>:null}
      <Panel title="Accesorii OEM"><ActionLink href={oemHref(kind,id)}>Accesorii asociate modelului</ActionLink></Panel>
    </>;
    else if (tab==="service") content=<Panel title="Service și garanție">
      <ValueList fields={[["Service",data.support?.service],["Garanție",data.support?.warranty],
        ["Sursă",data.support?.source?<a href={data.support.source} target="_blank" rel="noreferrer">Deschide sursa</a>:null]]}/>
      {demo&&<ActionLink href={demoPublicUrl(demo)+"#service"}>Vezi opțiunile demonstrative de service</ActionLink>}
      {write&&!data.isDemo&&<Form kind={kind} verb="support" id={id} tab={tab} revision={data.revision} title="Salvează informațiile de service">
        <TextField name="service" label="Informații service" value={data.support?.service} max={4000} optional/>
        <TextField name="warranty" label="Condiții de garanție" value={data.support?.warranty} max={4000} optional/>
        <Field name="supportSource" label="Sursă (HTTPS)" type="url" value={data.support?.source??undefined} optional/>
      </Form>}
    </Panel>;
    else if (tab==="compatibilitate") content=await ModelFitment({...context,model:data,list});
    else {
      const gallery=await api.get("/v1/staff/showroom-manager/models/{id}/assets",{params:{id},query:{kind:"image",limit:100}});
      const uploads=gallery.items.filter(item=>!item.archivedAt&&!item.supersededAt);
      const photo=(id:string,alt:string)=>({src:"/showroom-media/"+id,alt});
      const demoGallery=demo?.gallery??(!data.assetId&&data.demoImage?[data.demoImage]:[]);
      const photos=[
        ...(data.assetId?[photo(data.assetId,uploads.find(item=>item.id===data.assetId)?.title??data.name)]:[]),
        ...demoGallery.map((src,index)=>({src:demoImageUrl(src),alt:data.name+" · imagine "+(index+1)})),
        ...uploads.filter(item=>item.id!==data.assetId).map(item=>photo(item.id,item.title)),
      ];
      const primarySpecs:Record<string,typeof Gauge>={
        cilindree:Gauge,putere:Zap,cuplu:Gauge,tipMotor:Layers3,transmisie:Layers3,greutate:Weight,rezervor:Fuel,inaltimeSa:Gauge,
      };
      const specs=Object.keys(data.specifications).map((key,index)=>({key,display:specificationRows[index]}));
      const highlights=[...Object.keys(primarySpecs).flatMap(key=>specs.filter(spec=>spec.key===key)),
        ...specs.filter(spec=>!Object.hasOwn(primarySpecs,spec.key)),
        ...additionalRows.map(display=>({key:"additional-"+display[0],display}))].slice(0,8);
      const publicState=data.status==="published";
      const publicationTarget=publicState?"draft":data.readiness.eligible?"published":undefined;
      content=<>
        <div className="showroom-model-overview">
          <ModelGallery key={photos[0]?.src??id} photos={photos}
            mediaHref={write&&gallery.storageConfigured?modelHref("identitate")+"#imagini-model":undefined}/>
          <section className="table-card showroom-panel showroom-model-info">
            <header><h2>Informații generale</h2>{write&&!editing&&
              <IconAction href={modelHref(undefined,"1")+"#informatii-model"} label="Editează informațiile generale"><Pencil size={16}/></IconAction>}</header>
            <div id="informatii-model">
              {editing?<Form kind={kind} verb="identity" id={id} tab="general" revision={data.revision} title="Salvează modificările"
                formId={identityForm} heading={false} cancelHref={modelHref()} className="showroom-model-form">
                <input type="hidden" name="list" value={list}/>
                <ModelFields record={data} compact/>
              </Form>:<ValueList fields={[
                ["Identificator URL",data.slug],["Segment",data.discipline],
                ["Ani model",yearRange(data.years)],["Generații",data.generations.join(", ")||undefined],
                ["Producător",data.manufacturer],["Univers",universeLabels[data.universe]],
              ]}/>}
              {editing&&<div className="showroom-model-years">
                <span>{[yearRange(data.years),data.generations.join(", ")].filter(Boolean).join(" · ")||"Ani model neconsemnați"}</span>
                <ActionLink href={modelHref("generatii")}>Generații și ani model</ActionLink>
              </div>}
            </div>
          </section>
          <section className="table-card showroom-panel showroom-model-publication">
            <header><h2>Publicare</h2><Status value={data.status}/></header>
            <ul>
              <li>{publicState?<CheckCircle2 size={17}/>:<CircleMinus size={17}/>}
                {publicState?"Model publicat în showroom":"Modelul nu este publicat"}</li>
              <li>{data.readiness.eligible?<CheckCircle2 size={17}/>:<CircleMinus size={17}/>}
                {data.readiness.eligible?"Condiții de publicare îndeplinite":data.readiness.blocking.map(reason=>readinessLabels[reason]??reason).join(" · ")||"Publicare indisponibilă"}</li>
              <li>{allSpecificationRows.length?<CheckCircle2 size={17}/>:<CircleMinus size={17}/>}
                {allSpecificationRows.length?"Specificații consemnate":"Specificații necompletate"}</li>
              <li>{data.variants>0?<CheckCircle2 size={17}/>:<CircleMinus size={17}/>}
                {data.variants===1?"O variantă asociată":data.variants+" variante asociate"}</li>
            </ul>
            {canPublish&&write&&publicationTarget&&<Form kind={kind} verb="lifecycle" id={id} tab="general" revision={data.revision}
              heading={false} title={publicState?"Retrage din publicare":"Publică modelul"} confirmation="Confirmi schimbarea stării de publicare?">
              <input type="hidden" name="status" value={publicationTarget}/><input type="hidden" name="list" value={list}/>
            </Form>}
            <ActionLink href={modelHref("publicare")}>SEO și publicare</ActionLink>
          </section>
        </div>
        <section className="table-card showroom-panel showroom-model-specs">
          <header><h2>Specificații principale</h2><ActionLink href={modelHref("specificatii")}>
            {write?<><Pencil size={15}/> Editează</>:"Vezi specificațiile"}</ActionLink></header>
          {highlights.length?<dl>{highlights.map(({key,display:[label,value]})=>{
            const Icon=primarySpecs[key]??Gauge;
            return <div key={key}><Icon size={19} aria-hidden/><dt>{label}</dt><dd>{value}</dd></div>;
          })}</dl>:<p>Nu sunt specificații consemnate.</p>}
        </section>
        <section className="table-card showroom-model-variants" aria-label="Configurații și listări comerciale">
          <header><div className="showroom-actions">
            <ActionLink href={modelHref("configuratii")}>Vezi configurațiile ({data.variants})</ActionLink>
            <ActionLink href={modelHref("listari")}>Listări comerciale ({data.listings})</ActionLink>
          </div>
          {write&&<ActionLink href={link(path,{list,tab:"configuratii",nou:"1"})}><Plus size={16}/> Configurație nouă</ActionLink>}</header>
        </section>
      </>;
    }
    return <div className="taxonomy showroom-workspace showroom-model-detail operation-stack">
      <Breadcrumb kind={kind} name={data.name} registryHref={backHref}/>
      <div className="showroom-model-heading">
        <IconAction href={backHref} label="Înapoi la modele"><ArrowLeft size={19}/></IconAction>
        <div>
          <PageHeader title={data.name} icon={null} description={[data.manufacturer,data.discipline,yearRange(data.years),universeLabels[data.universe]]
            .filter(Boolean).join(" · ")}/>
          <div className="showroom-actions"><Status value={data.status}/>{data.isDemo&&<span className="demo-tag">Date demonstrative</span>}
            <span className="showroom-model-badge">{data.slug}</span></div>
        </div>
        <div className="showroom-actions showroom-model-heading-actions">
          <details className="showroom-row-menu">
            <summary className="km0-action" aria-label="Alte secțiuni" title="Alte secțiuni"><MoreHorizontal size={17}/></summary>
            <div className="table-card">{moreTabs.map(([key,label])=><Link key={key} href={modelHref(key)}
              aria-current={key===tab?"page":undefined}>{label}</Link>)}</div>
          </details>
          {demo&&<a href={demoPublicUrl(demo)} className="km0-action" target="_blank" rel="noreferrer">
            <Eye size={16}/> Previzualizare <ExternalLink size={14}/></a>}
          {write&&data.isDemo&&!editing&&(data.demoParent?
            <ActionLink href={routes.manufacturers+"/"+data.manufacturerId}>Transformă întâi producătorul · {data.manufacturer}</ActionLink>:
            <ConvertDemo kind="models" id={id} name={data.name} revision={data.revision} list={list}/>)}
          {editing?<><ActionLink href={modelHref()}>Anulează</ActionLink>
            <button type="submit" form={identityForm} className="km0-action action-button showroom-model-save">Salvează modificările</button></>:
            write&&<ActionLink primary href={modelHref(undefined,"1")}><Pencil size={16}/> Editează modelul</ActionLink>}
        </div>
      </div>
      <div className="showroom-model-nav">
        <Tabs items={coreTabs} path={path} tab={tab} context={{list}} label="Secțiunile modelului"/>
      </div>
      {saved(query)}{content}</div>;
  }

  const data=kind==="configurations" ? await api.get("/v1/staff/showroom-manager/configurations/{id}",{params:{id}}) :
    await api.get("/v1/staff/showroom-manager/listings/{id}",{params:{id}});
  const fromModel=kind==="configurations"&&query.fromModel?configurationListQuery(query.fromModel):undefined;
  const configurationContext=fromModel?{fromModel:link("",fromModel).slice(1)}:undefined;
  const backToModel=fromModel?link(routes.models+"/"+data.modelId,fromModel):undefined;
  const canEdit=canManage(principal,kind);
  const manage=canEdit&&!data.isDemo;
  const write=canEdit&&(kind==="configurations"||!data.isDemo)&&data.status!=="archived";
  const tabs:Tab[]="listingId" in data?[overview,identity,["listare","Listare comercială"],["documente","Documente"],["publicare","Publicare"],...(canAudit?[audit]:[])]:
    [overview,["comercial","Prețuri și disponibilitate"],...(hasAllPermissions(principal,["sales.enquiries.read"])?[["oferte","Solicitări și oferte"] as const]:[]),
      ["publicare","Publicare"],...(canAudit?[audit]:[])];
  const tab=tabs.some(([key])=>key===query.tab)?query.tab!:"general";
  if (tab==="audit") content=await Audit({...context,kind,id});
  else if (tab==="publicare") content=<Lifecycle kind={kind} data={data} write={manage&&hasAllPermissions(principal,["vehicles.publish"])}
    ready={"ready" in data?data.ready:data.readiness.eligible}/>;
  else if ("listingId" in data&&tab==="documente") content=<>{await Assets({...context,kind:"configurations",id,revision:data.revision,tab,write:write&&!data.isDemo,document:true})}
    <ActionLink href={docHref("configurations",id)}>Biblioteca de documente</ActionLink></>;
  else if ("listingId" in data&&tab==="listare") content=await ConfigurationListing({...context,configuration:data,
    write:write&&!data.isDemo,fromModel:configurationContext?.fromModel});
  else if ("listingId" in data&&tab==="identitate") content=<><Panel title="Caracteristici">
    <ValueList fields={[["Referință configurație",data.code],["An model",data.modelYear],["Generație",data.generation],["Culoare",data.colour],
      ...Object.entries({...data.inheritedSpecifications,...data.specifications}).filter(([key])=>key!=="colour"&&key!=="culoare").map(([key,value])=>{
        const [label,display]=specificationDisplay(data.specificationDefinitions,key,value);
        return [label,display+(Object.hasOwn(data.specifications,key)?" · Configurație":" · Moștenit din model")] as const;
      })]}/>
    {write&&query.edit==="1"&&<TaxonomyDrawer title="Editează configurația" returnTo={link(path,{tab,...configurationContext})} editable stickyActions>
      <Form kind={kind} verb="identity" id={id} tab={tab} revision={data.revision} title="Salvează configurația">
        {configurationContext&&<input name="fromModel" type="hidden" value={configurationContext.fromModel}/>}
        <ConfigurationFields record={data}/>
      </Form></TaxonomyDrawer>}</Panel>{await Assets({...context,kind:"configurations",id,revision:data.revision,tab,write:write&&!data.isDemo})}</>;
  else if ("saleMode" in data&&tab==="comercial") content=<><ListingOverview data={data}/>
    {write&&query.edit==="1"&&<ListingEditor {...context} record={data} returnTo={link(path,{tab})}/>}</>;
  else if ("saleMode" in data&&tab==="oferte") content=await Quotations({...context,id});
  else content=<>
    {"saleMode" in data?<ListingOverview data={data}/>:<Panel title="Configurație"><ValueList fields={[
      ["An model",data.modelYear],["Culoare",data.colour],["Generație",data.generation],["Disciplină",data.discipline],["Referință",data.code],
      ["Listare",data.listingStatus?<Status key="listing" value={data.listingStatus}/>:"Fără listare"],
    ]}/></Panel>}
    <Panel title="Înregistrări asociate"><div className="showroom-actions">
      <ActionLink href={backToModel??routes.models+"/"+data.modelId}>{backToModel?"Înapoi la configurații":"Vezi modelul"}</ActionLink>
      {hasAllPermissions(principal,["manufacturers.read"])&&<ActionLink href={routes.manufacturers+"/"+data.manufacturerId}>Vezi producătorul</ActionLink>}
      {"variantId" in data?<ActionLink href={routes.configurations+"/"+data.variantId}>Vezi configurația</ActionLink>:
        data.listingId?<ActionLink href={link(path,{tab:"listare",...configurationContext})}>Vezi listarea</ActionLink>:
          write&&!data.isDemo&&<ActionLink primary href={link(path,{tab:"listare",edit:"1",...configurationContext})}><Plus size={16}/> Listare nouă</ActionLink>}
      {canCompatibility&&<ActionLink href={link(routes.models+"/"+data.modelId,{
        tab:"compatibilitate",configurationId:"variantId" in data?data.variantId:id,list:fromModel?.list,
      })}>Compatibilitățile configurației</ActionLink>}
      {canOEM&&<ActionLink href={oemHref("configurations","variantId" in data?data.variantId:id)}>Accesorii OEM</ActionLink>}
      <ActionLink href={docHref("configurations","variantId" in data?data.variantId:id)}>Documente</ActionLink>
    </div></Panel>
  </>;
  return <div className="taxonomy showroom-workspace operation-stack"><Header kind={kind} id={id}
    title={"saleMode" in data?data.reference??data.model+" · "+data.label:data.label} assetId={data.assetId}
    description={[data.manufacturer,data.model,String(data.modelYear),universeLabels[data.universe]].join(" · ")}
    status={data.status} demo={data.isDemo} write={write} backHref={backToModel}
    demoImage={"listingId" in data&&data.demoImage?demoImageUrl(data.demoImage):undefined}
    editHref={configurationContext?link(path,{tab:"identitate",edit:"1",...configurationContext}):undefined}
    extra={"saleMode" in data?<span>{saleLabels[data.saleMode]} · {availabilityLabels[data.availability??"unknown"]}</span>:
      write&&data.isDemo&&(data.demoParent==="manufacturers"?
        <ActionLink href={routes.manufacturers+"/"+data.manufacturerId}>Transformă întâi producătorul · {data.manufacturer}</ActionLink>:
        data.demoParent==="models"?<ActionLink href={routes.models+"/"+data.modelId}>Transformă întâi modelul · {data.model}</ActionLink>:
        <ConvertDemo kind="configurations" id={id} revision={data.revision} name={data.model+" · "+data.label} fromModel={configurationContext?.fromModel}/>)}/>
    <Tabs items={tabs} path={path} tab={tab} context={configurationContext}/>{saved(query)}{content}</div>;
}
function saved(query:Context["query"]) {
  if (query.salvat==="real") return <p className="notice" role="status">Fișa a fost transformată în date reale și salvată ca ciornă.</p>;
  return query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>;
}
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
  const list=query.list,base=routes.manufacturers+"/"+data.id;
  const settings={heading:false as const,cancelHref:link(base,{tab,list}),className:"editor-form studio-form"};
  const r=data.relationship,choice=(value?:boolean|null)=>value==null?"—":value?"Da":"Nu";
  return <div key={data.revision} className="editor-split studio-split">
    <StudioPanel title="Relație comercială" icon={Handshake}>
      <p>{data.relationshipStatus==="unknown"?"Neclasificată · Relația comercială nu a fost stabilită. ":""}Prezența în catalog nu confirmă statutul de dealer autorizat.</p>
      {write?<Form {...settings} kind="manufacturers" verb="relationship" id={data.id} tab={tab} revision={data.revision}
        title="Salvează relația comercială"><div className="studio-grid"><input type="hidden" name="list" value={list}/><RelationshipFields record={data}/></div></Form>:
      <ValueList fields={[["Stare",commercialLabels[data.relationshipStatus]],["Dealer autorizat",choice(r?.authorised)],["Vânzări vehicule",choice(r?.vehicles)],
        ["Piese și accesorii OEM",choice(r?.oem)],["Service",choice(r?.service)],["Contact comercial",r?.contact],["Referință",r?.evidence],
        ["Data de început",r?.startsOn],["Data de final",r?.endsOn],["Note interne",r?.notes]]}/>}
    </StudioPanel>
    <StudioPanel title="Locații asociate" icon={MapPin}>
      {data.locations.length?data.locations.map(item=><div className="studio-location" key={item.id}><strong>{item.name}</strong>
        <p>{item.capabilities.map(key=>dealerCapabilities[key]).join(" · ")}</p>
        {write&&locations.length>0&&<ActionLink href={link(base,{tab,list,locationEdit:item.id})}>Editează</ActionLink>}</div>):<p>Nicio locație asociată acestui producător.</p>}
      {write&&locations.length>0&&<Form {...settings} key={selected?.id??"new"} kind="manufacturers" verb="location" id={data.id} tab={tab} revision={data.revision} title="Salvează locația">
        <div className="editor-stack"><input type="hidden" name="list" value={list}/><DealerLocationFields locations={locations} record={selected}/>
        {selected&&<Link href={settings.cancelHref}>Asociază altă locație</Link>}</div>
      </Form>}
    </StudioPanel>
  </div>;
}
async function Seo({api,query,kind,data,write,publish=write,tab}:Context&{kind:"manufacturers"|"models";data:Manufacturer|Model;write:boolean;publish?:boolean;tab:string}) {
  const editable=write&&data.status!=="archived";
  const files=editable?(await api.get(`/v1/staff/showroom-manager/${kind}/{id}/assets` as const,{params:{id:data.id},query:{limit:100}})).items
    .filter(item=>item.kind!=="document"&&!item.archivedAt&&item.visibility==="public"):[];
  const maker=kind==="manufacturers",list=maker?query.list:undefined;
  const fields=<>{(!maker||!editable)&&<ValueList fields={[
      ["Identificator URL",data.slug],["Titlu public",data.profile.publicTitle],["Titlu SEO",data.profile.seoTitle],["Descriere meta",data.profile.metaDescription],
      ["Descriere publică",data.profile.publicDescription],
    ]}/>} {editable&&<Form kind={kind} verb="seo" id={data.id} tab={tab} revision={data.revision} title="Salvează SEO"
      {...(maker?{heading:false as const,className:"editor-form studio-form",cancelHref:link(routes[kind]+"/"+data.id,{tab,list})}:{})}>
      {maker&&<input type="hidden" name="list" value={list}/>}
      <Field name="publicTitle" label="Titlu public" value={data.profile.publicTitle} max={120} optional/>
      <Field name="seoTitle" label="Titlu SEO" value={data.profile.seoTitle} max={120} optional/>
      <TextField name="metaDescription" label="Descriere meta" value={data.profile.metaDescription} max={320} optional/>
      <TextField name="publicDescription" label="Descriere publică" value={data.profile.publicDescription} max={4000} optional/>
      <label>Imagine socială<select name="socialImageId" defaultValue={data.profile.socialImageId??""}>
        <option value="">Nespecificată</option>{files.map(file=><option value={file.id} key={file.id}>{file.title}</option>)}</select></label>
    </Form>}</>;
  const state=<div id="stare-publicare"><Lifecycle kind={kind} list={list} data={data} write={write&&publish} ready={data.readiness.eligible}/></div>;
  if(!maker)return <><Panel title="Conținut public și SEO">{fields}</Panel>{state}</>;
  return <div key={data.revision} className="editor-split studio-split">
    <StudioPanel icon={Search} title="Conținut public și SEO">{fields}</StudioPanel>
    <aside className="editor-stack">{state}
      {data.readiness.blocking.includes("identity")&&<ActionLink href={link(routes[kind]+"/"+data.id,{list})}>Completează identitatea</ActionLink>}
      <StudioPanel icon={Eye} title="Previzualizare SEO">
        <small>Identificator URL · {data.slug}</small><strong>{data.profile.seoTitle||data.profile.publicTitle||data.name}</strong>
        <p>{data.profile.metaDescription||"Descrierea meta lipsește."}</p><small>Pe baza datelor salvate</small>
      </StudioPanel>
    </aside>
  </div>;
}
const readinessLabels:Record<string,string>={
  demo:"Date demonstrative",archived:"Înregistrare arhivată",identity:"Identitate incompletă",manufacturer:"Producător nepublicat",
  model:"Model nepublicat",configuration:"Configurație nepublicată",legacy_sale_mode:"Alege un mod de solicitare pentru a înlocui modul comercial istoric",expired:"Valabilitate expirată",
};
function Lifecycle({kind,data,write,ready,configurationId,fromModel,list}:{list?:string;
  kind:Register;data:Manufacturer|Model|Configuration|Listing;write:boolean;ready:boolean;configurationId?:string;fromModel?:string;
}) {
  const actions=data.status==="archived"?[["draft","Restaurează ca ciornă"]]:
    data.status==="published"?[["draft","Retrage din publicare"],...(kind==="listings"?[["suspended","Suspendă listarea"]]:[]),["archived","Arhivează"]]:
      [...(ready?[["published","Publică"]]:[]),["archived","Arhivează"]];
  return <Panel title={kind==="manufacturers"?<><ShieldCheck size={18}/>Publicare</>:"Publicare"}><ValueList fields={[["Stare",<Status key="state" value={data.status}/>],
    ["Pregătire",ready?"Condiții îndeplinite":("readiness" in data?data.readiness.blocking:data.blocking)
      .map(reason=>readinessLabels[reason]??reason).join(" · ")]]}/>
    {write&&<div className="showroom-panels">{actions.map(([value,label])=><Form key={value} kind={kind} verb="lifecycle"
      id={data.id} tab="publicare" revision={data.revision} title={label} configurationId={configurationId}
      heading={kind==="manufacturers"?false:undefined} confirmation="Confirmi schimbarea stării de publicare?">
      {list&&<input name="list" type="hidden" value={list}/>}
      {fromModel&&<input type="hidden" name="fromModel" value={fromModel}/>}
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
  const list=kind==="manufacturers"?query.list:undefined;
  return <Panel title={<>{kind==="manufacturers"&&<FileText size={18}/>}{document?"Fișiere asociate":"Imagini și logo"}</>}>
    {kind==="manufacturers"&&items.length===0?<p>{document?"Niciun document încărcat direct pe această fișă. Consultă biblioteca pentru asocierile comune.":"Nicio imagine pe această pagină."}</p>:<DataTable columns={["Titlu","Tip","Acces","Încărcat","Acțiuni"]} rows={items.map(item=>({key:item.id,cells:[
      kind==="manufacturers"?<div key="file">{item.title}<br/><small>{item.filename} · {item.mime}</small></div>:item.title,item.documentType?documentLabels[item.documentType]:item.kind==="logo"?"Logo":"Imagine",
      [item.visibility==="public"?"Publicabil":"Intern",item.archivedAt?"Arhivat":item.supersededAt?"Versiune anterioară":""].filter(Boolean).join(" · "),
      dateTime(item.recordedAt),<div className="showroom-actions" key="actions">
        <a className="km0-action" href={"/showroom-media/"+item.id} target="_blank" rel="noreferrer"><ExternalLink size={15}/> Deschide</a>
        <a className="km0-action" href={"/showroom-media/"+item.id+"?download=1"}>Descarcă</a>
        {write&&!item.archivedAt&&(document&&!item.supersededAt?<ActionLink href={link(path,{tab,list,versiune:item.id})}>Versiune nouă</ActionLink>:
          !document?<ActionLink href={link(path,{tab,list,asset:item.id,act:"primary"})}>Imagine principală</ActionLink>:null)}
        {write&&!item.archivedAt&&<ActionLink href={link(path,{tab,list,asset:item.id,act:"archive"})}><Archive size={15}/> Arhivează</ActionLink>}
      </div>,
    ]}))}/>}
    {(kind!=="manufacturers"||page.items.length>0||page.offset>0)&&<Pagination base={path} state={{tab,list}} page={{...page,items}} resize/>}
    {write&&page.storageConfigured&&<ShowroomUpload key={replaces?.id??String(revision)} kind={kind} id={id} revision={revision} document={document} replaces={replaces}/>}
    {write&&!page.storageConfigured&&<p>Stocarea S3 trebuie configurată pentru încărcare.</p>}
    {write&&items.some(item=>item.id===query.asset)&&<TaxonomyDrawer title="Gestionează fișierul" returnTo={link(path,{tab,list})}>
      <Form kind={kind} verb="asset" id={id} tab={tab} revision={revision} title={query.act==="primary"?"Setează imaginea principală":"Arhivează fișierul"}
        confirmation="Confirmi schimbarea asocierii fișierului?">{list&&<input type="hidden" name="list" value={list}/>}<input type="hidden" name="assetId" value={query.asset}/><input type="hidden" name="action" value={query.act}/>
      </Form></TaxonomyDrawer>}
  </Panel>;
}
async function Audit({api,query,kind,id}:Context&{kind:Register;id:string}) {
  const page=await api.get(`/v1/staff/showroom-manager/${kind}/{id}/audit` as const,{params:{id},query:pageQuery(query.offset,query.limit)});
  const labels:Record<string,string>={convert_demo:"Conversie din demo în date reale",create:"Creare",identity:"Identitate",commercial:"Date comerciale",seo:"SEO și publicare",relationship:"Relație comercială",
    location:"Locație",specifications:"Specificații",generation:"Generație",model_year:"An model",published:"Publicare",draft:"Retragere",archived:"Arhivare",
    suspended:"Suspendare",associate:"Fișier asociat",primary:"Imagine principală",archive:"Fișier arhivat",publish:"Publicare"};
  const changeFields:Record<string,string>={amountMinor:"Preț în unități minore",currency:"Monedă",availability:"Disponibilitate",saleMode:"Mod comercial",
    priceVisibility:"Afișare preț",publicTitle:"Titlu public",validUntil:"Valabilitate"};
  const fitmentLabels:Record<string,string>={
    'compatibility.fitment.create':"Compatibilitate adăugată", 'compatibility.fitment.update':"Compatibilitate editată",
    'compatibility.fitment.demo_seed':"Asociere demonstrativă inițializată",
    'compatibility.fitment.demo_verified':"Verificare demonstrativă confirmată",
    'compatibility.fitment.demo_rejected':"Verificare demonstrativă respinsă",
    'compatibility.fitment.verified':"Compatibilitate verificată", 'compatibility.fitment.rejected':"Compatibilitate respinsă",
  };
  return <Panel title={<>{kind==="manufacturers"&&<History size={18}/>}Istoric și audit</>}>{kind==="manufacturers"&&!page.items.length?<p>Nu există evenimente înregistrate pentru această fișă.</p>:<DataTable columns={["Eveniment","Operator","Moment","Modificări"]} rows={page.items.map(item=>({
    key:item.id,cells:[<span key="title"><History size={15}/> {fitmentLabels[item.action]??labels[item.action.split(".").at(-1)??""]??"Actualizare în Showroom"}</span>,item.actor??"—",
      dateTime(item.recordedAt),<div key="details">{Object.entries(item.changes??{}).flatMap(([key,value])=>{
        if (!changeFields[key]||!value||typeof value!=="object"||!("before" in value)||!("after" in value)) return [];
        const local=(part:unknown)=>typeof part==="string"?saleLabels[part as keyof typeof saleLabels]??availabilityLabels[part as keyof typeof availabilityLabels]??part:part==null?"—":String(part);
        return [<div key={key}>{changeFields[key]} · {local(value.before)} → {local(value.after)}</div>];
      })}{kind==="manufacturers"&&<details><summary>Detalii eveniment</summary>{item.action}<br/>{item.id}</details>}</div>],
  }))}/>}
    {(kind!=="manufacturers"||page.items.length>0||page.offset>0)&&<Pagination resize base={routes[kind]+"/"+id} state={{tab:"audit",list:kind==="manufacturers"?query.list:undefined}} page={page}/>}</Panel>;
}
async function ListingEditor({api,principal,record,configuration,fromModel,returnTo}:Context&{
  record?:Listing;configuration?:Configuration;fromModel?:string;returnTo:string;
}) {
  const locations=hasAllPermissions(principal,locationAccess)?(await api.get("/v1/staff/locations",{})).items:[];
  const title=record?"Editează listarea":"Listare nouă";
  return <TaxonomyDrawer title={title} returnTo={returnTo} editable stickyActions>
    <Form kind="listings" verb={record?"identity":"create"} id={record?.id} tab="comercial" revision={record?.revision}
      title="Salvează listarea" configurationId={configuration?.id}>
      {fromModel&&<input type="hidden" name="fromModel" value={fromModel}/>}
      <ListingFields record={record} configuration={configuration} locations={locations}/>
    </Form>
  </TaxonomyDrawer>;
}

async function ConfigurationListing({configuration,write,fromModel,...context}:Context&{
  configuration:Configuration;write:boolean;fromModel?:string;
}) {
  const path=routes.configurations+"/"+configuration.id;
  const state={tab:"listare",fromModel};
  const returnTo=link(path,state);
  const editorHref=link(path,{...state,edit:"1"});
  if (!configuration.listingId) {
    return <Panel title="Listare comercială">
      <p>{configuration.isDemo?"Configurație demonstrativă.":"Nu există o listare pentru această configurație."}</p>
      {write&&<ActionLink primary href={editorHref}><Plus size={16}/> Listare nouă</ActionLink>}
      {write&&context.query.edit==="1"&&<ListingEditor {...context} configuration={configuration} fromModel={fromModel} returnTo={returnTo}/>}
    </Panel>;
  }
  const listing=await context.api.get("/v1/staff/showroom-manager/listings/{id}",{params:{id:configuration.listingId}});
  const editable=write&&!listing.isDemo&&listing.status!=="archived";
  const publish=write&&!listing.isDemo&&hasAllPermissions(context.principal,["vehicles.publish"]);
  return <>
    <div className="showroom-actions">
      {editable&&<ActionLink primary href={editorHref}><Pencil size={15}/> Editează listarea</ActionLink>}
      <ActionLink href={routes.listings+"/"+listing.id}>Deschide în Listări comerciale</ActionLink>
    </div>
    {listing.isDemo&&!configuration.isDemo&&<p className="notice">Listarea asociată este demonstrativă. Conversia configurației păstrează separat datele comerciale.</p>}
    <ListingOverview data={listing}/>
    <Lifecycle kind="listings" data={listing} write={publish} ready={listing.ready} configurationId={configuration.id} fromModel={fromModel}/>
    {editable&&context.query.edit==="1"&&<ListingEditor {...context} record={listing} configuration={configuration}
      fromModel={fromModel} returnTo={returnTo}/>}
  </>;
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
  const view=query.salesView==="oferte"?"oferte":"solicitari";
  const base=routes.listings+"/"+id;
  const state={tab:"oferte",salesView:view};
  const navigation=<nav className="taxonomy-tabs" aria-label="Date comerciale asociate">
    <Link href={link(base,{tab:"oferte",salesView:"solicitari"})} aria-current={view==="solicitari"?"page":undefined}>Solicitări</Link>
    <Link href={link(base,{tab:"oferte",salesView:"oferte"})} aria-current={view==="oferte"?"page":undefined}>Oferte</Link>
  </nav>;
  const pageState={params:{id},query:pageQuery(query.offset,query.limit)};
  if(view==="solicitari") {
    const page=await api.get("/v1/staff/showroom-manager/listings/{id}/enquiries",pageState);
    const labels:Record<string,string>={requested:"Nouă",awaiting_confirmation:"În așteptare",confirmed:"Confirmată",
      in_progress:"În lucru",completed:"Finalizată",cancelled:"Anulată"};
    return <Panel title="Solicitări și oferte">{navigation}<DataTable columns={["Primite la","Stare","Oferte","Acțiuni"]} rows={page.items.map(item=>({
      key:item.id,cells:[dateTime(item.createdAt),labels[item.status]??item.status,item.quotationCount,
        <ActionLink key="open" href={"/operatiuni/solicitari/"+item.id}>Vezi solicitarea</ActionLink>],
    }))} emptyTitle="Nicio solicitare pentru această listare"/><Pagination resize base={base} state={state} page={page}/></Panel>;
  }
  const page=await api.get("/v1/staff/showroom-manager/listings/{id}/quotations",pageState);
  const labels:Record<string,string>={draft:"Ciornă",issued:"Emisă",accepted:"Acceptată",withdrawn:"Retrasă"};
  return <Panel title="Solicitări și oferte">{navigation}
    <DataTable columns={["Solicitare","Ofertă","Valoare","Stare","Comandă"]} rows={page.items.map(item=>({key:item.id,cells:[
      <ActionLink key="enquiry" href={"/operatiuni/solicitari/"+item.enquiryId}>Vezi solicitarea</ActionLink>,
      <ActionLink key="offer" href={link("/operatiuni/oferte",{enquiryId:item.enquiryId,edit:item.id})}>Vezi oferta</ActionLink>,
      money(item.amountMinor,item.currency),labels[item.status]??"—",
      item.orderId?<ActionLink key="order" href={link("/operatiuni/comenzi",{orderId:item.orderId})}>Vezi comanda</ActionLink>:"—",
    ]}))} emptyTitle="Nicio ofertă pentru această listare"/><Pagination resize base={base} state={state} page={page}/></Panel>;
}
export async function Showroom({id,kind,...context}:Context&{id?:string;kind:Register}) {
  const selected=kind==="manufacturers"&&!id?reference(context.query.select):undefined;
  if (selected) {
    const list=link("",manufacturerListQuery(context.query)).slice(1);
    redirect(link(routes.manufacturers+"/"+selected,{tab:context.query.tab,list}));
  }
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
