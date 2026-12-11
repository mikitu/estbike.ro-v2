import Link from "next/link";
import { Building2,CarFront,CheckCircle2,ClipboardList,Eye,Layers3,ListFilter,Pencil,Plus,Tags } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink,IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { DataTable,PageHeader,Pagination,SummaryCard } from "../../components/management";
import { FilterToolbar } from "../../components/filter-toolbar";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions,type Principal } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { demoImageUrl } from "./demonstration";
import { ShowroomImage } from "./controls";
import { ConfigurationFields,Form,ListingFields,ManufacturerFields,ModelFields } from "./forms";
import { RegistryFilters } from "./registry-filters";
import { availabilityLabels,commercialLabels,definition,keys,link,money,routes,saleLabels,specificationDisplay,statusLabels,universeLabels,yearRange,
  type Model,type Register } from "./model";

export type Query=Record<string,string|undefined>;
export type Context={api:Km0Api;principal:Principal;query:Query};
export function canManage(principal:Principal,kind:Register) {
  return hasAllPermissions(principal,[kind==="manufacturers"?"manufacturers.manage":"vehicles.manage"]);
}
export function Status({value}:{value:keyof typeof statusLabels}) {
  return <span className="status" data-status={value==="published"?"completed":value==="archived"?"cancelled":value==="suspended"?"waiting":"draft"}>
    {statusLabels[value]}</span>;
}
export function Breadcrumb({kind,name,registryHref=routes[kind]}:{kind:Register;name?:string;registryHref?:string}) {
  return <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Showroom / {name?
    <><Link href={registryHref}>{definition[kind].title}</Link> / {name}</>:definition[kind].title}</nav>;
}
const icons={manufacturers:Building2,models:CarFront,configurations:Layers3,listings:Tags};
export function DirectoryHeading({kind,action}:{kind:Register;action?:ReactNode}) {
  const Icon=icons[kind];
  return <PageHeader title={definition[kind].title} description={definition[kind].description} icon={<Icon size={23}/>} actions={action}/>;
}
function value<T extends string>(input:string|undefined,options:readonly T[]) {
  return options.find(item=>item===input);
}
export function Drop({name,label,title,current,options}:{name:string;label:string;title:string;current?:string;options:Record<string,string>}) {
  return <select name={name} aria-label={label} defaultValue={current??""}>
    <option value="">{title}</option>{Object.entries(options).map(([key,title])=><option key={key} value={key}>{title}</option>)}
  </select>;
}
export function Summary({items}:{items:readonly (readonly [string,ReactNode])[]}) {
  return <div className="showroom-summary">{items.map(([label,total],i)=>{
    const Icon=[Layers3,CheckCircle2,ClipboardList,Tags,CarFront][i]??ListFilter;
    return <SummaryCard key={label} label={label} value={total} icon={<Icon size={21}/>}/>;
  })}</div>;
}
function RowActions({kind,id,name,write}:{kind:Register;id:string;name:string;write:boolean}) {
  const base=routes[kind]+"/"+id;
  return <div className="showroom-actions">
    <IconAction href={base} label={"Vezi "+name}><Eye size={16}/></IconAction>
    {write&&<IconAction href={base+"?tab="+(kind==="listings"?"comercial":"identitate")+"&edit=1"} label={"Editează "+name}><Pencil size={16}/></IconAction>}
  </div>;
}
export function Identity({name,subtitle,href,assetId,imageSrc,brand=false,demo=false}:{
  name:string;subtitle?:string;href:string;assetId?:string|null;imageSrc?:string;brand?:boolean;demo?:boolean;
}) {
  return <div className="showroom-identity"><ShowroomImage key={assetId??imageSrc} id={assetId} src={imageSrc} brand={brand}/><div>
    <Link className="showroom-identity-link" href={href}>{name}</Link>{subtitle&&<small>{subtitle}</small>}
    {demo&&<span className="demo-tag">Demonstrativ</span>}
  </div></div>;
}
async function locationsFor(api:Km0Api,principal:Principal) {
  return hasAllPermissions(principal,["locations.read"])?(await api.get("/v1/staff/locations",{})).items:[];
}
export function ManufacturerRelationship({value}:{value:keyof typeof commercialLabels}) {
  return <span className="status" data-status={value==="active"?"completed":value==="inactive"?"draft":"requested"}>
    {commercialLabels[value]}</span>;
}
export async function ShowroomDirectory({api,principal,query,kind,model,scope,list}:{kind:Register;model?:Model;list?:string;
  scope?:{manufacturerId?:string;manufacturerName?:string;variantId?:string;readonly?:boolean}}&Context) {
  const path=routes[kind],embedded=Boolean(model||scope?.manufacturerId),write=canManage(principal,kind);
  const manufacturers=kind==="manufacturers";
  const manufacturerId=scope?.manufacturerId??reference(query.manufacturerId);
  const modelId=model?.id??reference(query.modelId);
  const status=value(query.status,["draft","published","archived"]);
  const search={
    ...pageQuery(query.offset,query.limit),q:query.q?.slice(0,120),universe:value(query.universe,keys(universeLabels)),
    status,listings:value(query.listings,["yes","no"]),scope:value(query.scope,["all","operational","demo"]),
  };
  const modelScope={...search,manufacturerId,discipline:query.discipline?.slice(0,120),generation:query.generation?.slice(0,120),
    year:query.year&&/^(18[89]\d|19\d{2}|20\d{2}|21\d{2}|2200)$/.test(query.year)?query.year:undefined,
    sort:value(query.sort,["name","manufacturer","updated","year"])};
  const relation=value(query.relationship,keys(commercialLabels)),models=value(query.models,["yes","no"]);
  const country=query.country?.trim().slice(0,120)||undefined;
  const manufacturerSort=value(query.sort,["name","updated","models","listings"]);
  const locationId=reference(query.locationId),variantId=scope?.variantId??reference(query.variantId);
  const mode=value(query.saleMode,keys(saleLabels)),availability=value(query.availability,keys(availabilityLabels));
  const currency=value(query.currency,["EUR","RON"]);
  const attention=value(query.attention,["yes","no"]);
  const state={...Object.fromEntries(Object.entries(kind==="manufacturers"?search:modelScope).filter(([key])=>!["limit","offset"].includes(key))),
    ...(manufacturers?{relationship:relation,country,models,sort:manufacturerSort}:{}),...((kind==="configurations"||kind==="listings")?{modelId}:{}),
    ...(kind==="listings"?{status:query.status==="suspended"?"suspended":status,locationId,variantId,saleMode:mode,availability,currency,attention}:{}),
  } as Record<string,string|undefined>;
  const tablePath=model?routes.models+"/"+model.id:scope?.manufacturerId?routes.manufacturers+"/"+scope.manufacturerId:path;
  if (model) {
    state.tab=kind==="configurations"?"configuratii":"listari";
    state.list=list;
  }
  else if (scope?.manufacturerId) state.tab="modele";
  const reset=link(tablePath,{tab:state.tab,list,variantId:scope?.variantId});
  const selectedManufacturer=scope?.manufacturerId&&scope.manufacturerName?{id:scope.manufacturerId,label:scope.manufacturerName}:
    manufacturerId&&!embedded&&hasAllPermissions(principal,["manufacturers.read"]) ? (await api.get("/v1/staff/showroom-manager/options/{kind}",{
      params:{kind:"manufacturers"},query:{selectedId:manufacturerId,limit:1},
    })).selected??undefined : undefined;
  const selectedModel=modelId&&!embedded && ["configurations","listings"].includes(kind) ?
    await api.get("/v1/staff/showroom-manager/models/{id}",{params:{id:modelId}}).then(({id,name})=>({id,label:name})).catch(()=>undefined) : undefined;
  const canCreate=write&&!scope?.readonly&&model?.status!=="archived"&&(kind==="configurations"||!model?.isDemo);
  const openNew=query.nou==="1"&&canCreate;
  const locationOptions=kind==="listings"?await locationsFor(api,principal):[];
  let summary:Parameters<typeof Summary>[0]["items"],columns:string[],rows:Parameters<typeof DataTable>[0]["rows"];
  let modelDisciplines:readonly string[]=[];
  let modelGenerations:readonly string[]=[];
  let modelItems:import("../../../../packages/contracts/api").components["schemas"]["ShowroomModelRow"][]=[];
  let page:{limit:number;offset:number;hasMore:boolean;total:number;items:readonly unknown[]};
  if (kind==="manufacturers") {
    const data=await api.get("/v1/staff/showroom-manager/manufacturers",{query:{...search,relationship:relation,country,models,sort:manufacturerSort}});
    const s=data.summary;page=data;
    summary=[["Total producători",s.total],["Activi",s.active],["Inactivi",s.inactive??"—"],["Relații neclasificate",s.attention??"—"]];
    const list=link("",{...state,offset:String(page.offset),limit:String(page.limit)}).slice(1);
    columns=["Producător","Identificator URL","Țară","Relație","Modele","Configurații","Listări active","Ultima actualizare","Acțiuni"];
    rows=data.items.map(row=>{
      const href=link(path+"/"+row.id,{list});
      return {key:row.id,cells:[
        <Identity key="id" name={row.name} href={href} assetId={row.assetId} brand demo={row.isDemo}
          subtitle={[statusLabels[row.status],...row.universes.map(item=>universeLabels[item])].join(" · ")}/>,
        row.slug,row.country??"—",<ManufacturerRelationship key="status" value={row.relationshipStatus}/>,
        row.models,row.variants,row.activeListings,row.updatedAt?dateTime(row.updatedAt):"—",
        <div className="showroom-actions" key="actions">
          {write&&row.status!=="archived"&&<IconAction href={href+"#informatii-producator"} label={"Editează "+row.name}><Pencil size={16}/></IconAction>}
          <IconAction href={href} label={"Vezi "+row.name}><Eye size={16}/></IconAction>
        </div>,
      ]};
    });
  } else if (kind==="models") {
    const data=await api.get("/v1/staff/showroom-manager/models",{query:modelScope});
    const s=data.summary;page=data;
    summary=[["Total modele",s.total],["Publicate",s.published],["În ciornă",s.draft],["Cu listări active",s.listed],["Configurații",s.variants]];
    modelItems=data.items;
    modelDisciplines=data.summary.disciplines??[];
    modelGenerations=data.summary.generations??[];
    columns=[];rows=[];
  } else if (kind==="configurations") {
    const data=await api.get("/v1/staff/showroom-manager/configurations",{query:{...modelScope,modelId}});
    const s=data.summary;page=data;
    summary=[["Total configurații",s.total],["Modele reprezentate",s.models],["Publicate în showroom",s.published],
      ["Cu listări active",s.listed],["Fără specificații",s.incomplete]];
    columns=["Configurație","Referință","Culoare","Univers","Generație / an model","Caracteristici","Publicare","Listare comercială","Acțiuni"];
    const fromModel=model?link("",{...state,offset:String(page.offset),limit:String(page.limit)}).slice(1):undefined;
    rows=data.items.map(row=>{
      const detail=path+"/"+row.id;
      const detailHref=link(detail,{fromModel});
      const listingHref=link(detail,{tab:"listare",fromModel});
      const specifications={...row.inheritedSpecifications,...row.specifications};
      const canEdit=write&&model?.status!=="archived"&&row.status!=="archived";
      return {key:row.id,cells:[
        <Identity key="id" name={row.label} subtitle={row.manufacturer+" · "+row.model} href={detailHref}
          assetId={row.demoImage&&row.assetId===row.modelAssetId?undefined:row.assetId}
          imageSrc={row.demoImage&&demoImageUrl(row.demoImage)} demo={row.isDemo}/>,
        row.code,row.colour??"—",universeLabels[row.universe],[row.generation,row.modelYear].filter(Boolean).join(" · "),
        Object.entries(specifications).filter(([key])=>key!=="colour"&&key!=="culoare").slice(0,3)
          .map(([key,value])=>specificationDisplay(row.specificationDefinitions,key,value).join(": ")).join(" · ")||"—",
        <Status key="status" value={row.status}/>,
        row.listingId?<ActionLink key="listing" href={listingHref}>Vezi listarea</ActionLink>:
          canEdit&&!row.isDemo?<ActionLink key="create-listing" href={link(detail,{tab:"listare",edit:"1",fromModel})}>Listare nouă</ActionLink>:"—",
        <div className="showroom-actions" key="actions">
          <IconAction href={detailHref} label={"Vezi "+row.label}><Eye size={16}/></IconAction>
          {canEdit&&<IconAction href={link(detail,{tab:"identitate",edit:"1",fromModel})} label={"Editează "+row.label}><Pencil size={16}/></IconAction>}
        </div>,
      ]};
    });
  } else {
    const data=await api.get("/v1/staff/showroom-manager/listings",{query:{...modelScope,status:query.status==="suspended"?"suspended":status,
      modelId,variantId,locationId,saleMode:mode,availability,currency,attention}});
    const s=data.summary;page=data;
    summary=[["Total listări",s.total],["Listări active",s.active],["În ciornă",s.draft],["Disponibilitate consemnată",s.confirmed],
      ["Necesită atenție",<ActionLink key="attention" href={link(tablePath,{...state,attention:attention==="yes"?undefined:"yes"})}>{s.attention}</ActionLink>]];
    columns=["Vehicul / variantă","Producător","Univers","An model","Preț listare","Disponibilitate","Locație","Mod comercial","Stare vânzare","Publicare","Acțiuni"];
    rows=data.items.map(row=>({key:row.id,cells:[
      <Identity key="id" name={row.model} subtitle={row.label} href={path+"/"+row.id} assetId={row.assetId} demo={row.isDemo}/>,
      row.manufacturer,universeLabels[row.universe],row.modelYear,
      row.priceVisibility==="on_request"?"La cerere":money(row.amountMinor,row.currency)??"—",availabilityLabels[row.availability??"unknown"],
      row.location??"—",saleLabels[row.saleMode],row.active?"Activă":row.attention?"Necesită atenție":"Inactivă",<Status key="status" value={row.status}/>,
      <RowActions key="actions" kind={kind} id={row.id} name={row.reference??row.label} write={write&&!row.isDemo}/>,
    ]}));
  }
  const position={...state,offset:String(page.offset),limit:String(page.limit)};
  const create=canCreate?<ActionLink primary href={link(tablePath,{...position,nou:"1"})}><Plus size={17}/>{definition[kind].create}</ActionLink>:undefined;
  const manufacturerForCreate=kind==="models"&&openNew&&selectedManufacturer?
    (await api.get("/v1/staff/showroom-manager/options/{kind}",{
      params:{kind:"manufacturers"},query:{selectedId:selectedManufacturer.id,usage:"associate",limit:1},
    })).selected??undefined:undefined;
  const candidate=kind==="listings"&&openNew&&variantId ? (await api.get("/v1/staff/showroom-manager/options/{kind}",{
    params:{kind:"configurations"},query:{selectedId:variantId,usage:"listing",limit:1},
  })).selected??undefined : undefined;
  const scopeLabels={all:"Toate înregistrările",operational:"Operaționale",demo:"Demonstrative"};
  const sortOptions:Record<string,string>=kind==="manufacturers"?{updated:"Ultima modificare",models:"Număr de modele",listings:"Listări active"}:
    {manufacturer:"Producător",updated:"Ultima modificare",year:"An model"};
  const activeValues:Record<string,string|undefined>={
    q:search.q,universe:state.universe&&universeLabels[state.universe as keyof typeof universeLabels],
    status:state.status&&statusLabels[state.status as keyof typeof statusLabels],scope:state.scope&&scopeLabels[state.scope as keyof typeof scopeLabels],
    relationship:relation&&commercialLabels[relation],country:manufacturers?country:undefined,manufacturerId:scope?.manufacturerId?undefined:selectedManufacturer?.label,
    modelId:model?undefined:selectedModel?.label,discipline:state.discipline,generation:state.generation,year:state.year,
    sort:state.sort&&sortOptions[state.sort],models:models&&(models==="yes"?"Cu modele":"Fără modele"),
    listings:state.listings&&(state.listings==="yes"?"Cu listări":"Fără listări"),saleMode:mode&&saleLabels[mode],
    currency,availability:availability&&availabilityLabels[availability],locationId:locationOptions.find(item=>item.id===locationId)?.name,
    attention:attention&&(attention==="yes"?"Necesită atenție":"Fără blocaje"),
  };
  const active=Object.entries(activeValues).flatMap(([key,label])=>label?[{
    key,label,href:link(tablePath,{...state,[key]:undefined,limit:String(page.limit)}),
    advanced:!["q","universe","status","scope","manufacturerId","relationship"].includes(key),
  }]:[]);
  if(kind==="models") {
    const list=link("",position).slice(1);
    const options=(values:readonly string[],current:string|undefined,format:(name:string)=>string=(name)=>name)=>
      Object.fromEntries([...new Set([...values,...(current?[current]:[])])].sort((a,b)=>a.localeCompare(b,"ro")).map(name=>[name,format(name)]));
    const segmentLabel=(name:string)=>name.charAt(0).toLocaleUpperCase("ro")+name.slice(1);
    const segmentOptions=options(modelDisciplines,state.discipline,segmentLabel);
    const generations=options(modelGenerations,state.generation);
    const advancedApplied=Boolean(search.scope&&search.scope!=="all"||state.generation||state.year||state.listings);
    const modelRows=modelItems.map(row=>{
      const href=link(path+"/"+row.id,{list});
      return {key:row.id,cells:[
        <Identity key="model" name={row.name} subtitle={row.slug} href={href} assetId={row.assetId}
          imageSrc={row.demoImage&&demoImageUrl(row.demoImage)} demo={row.isDemo}/>,
        row.manufacturer,universeLabels[row.universe],row.discipline?segmentLabel(row.discipline):"—",
        row.generations.length?row.generations.join(", "):"—",
        row.years.length?<span key="year" className="showroom-model-badge" title={row.years.join(", ")}>{yearRange(row.years)}</span>:"—",
        <Link key="configurations" className="showroom-model-count" href={link(path+"/"+row.id,{list,tab:"configuratii"})}
          aria-label={row.variants+" configurații pentru "+row.name}>{row.variants}</Link>,
        <Link key="listings" className="showroom-model-count" href={link(path+"/"+row.id,{list,tab:"listari"})}
          aria-label={row.listings+" listări pentru "+row.name}>{row.listings}</Link>,
        <Status key="publication" value={row.status}/>,
        <div key="actions" className="showroom-actions">
          <IconAction href={href} label={"Vezi "+row.name}><Eye size={16}/></IconAction>
          {write&&row.status!=="archived"&&<IconAction href={link(path+"/"+row.id,{list,edit:"1"})} label={"Editează "+row.name}>
            <Pencil size={16}/>
          </IconAction>}
        </div>,
      ]};
    });
    return <div className="taxonomy showroom-workspace showroom-model-registry operation-stack" data-standalone={!embedded||undefined}>
      {embedded?<div className="product-topline"><h2>{definition.models.title}</h2>{create}</div>:
        <><Breadcrumb kind={kind}/><DirectoryHeading kind={kind} action={create}/></>}
      <FilterToolbar path={tablePath} label="Filtre modele de vehicule" automatic resetHref={reset} showReset={false}
        className="showroom-model-filters" resetFields={["q","universe","discipline","status","scope","generation","year","listings","sort"]}
        clearOnChange={embedded?undefined:{scope:["manufacturerId"]}}>
        {state.tab&&<input type="hidden" name="tab" value={state.tab}/>}
        <input type="hidden" name="limit" value={page.limit}/>
        <section className="table-card showroom-model-filter-card" aria-label="Filtre și căutare">
          <header><h2><ListFilter size={19}/> Filtre și căutare</h2><button className="km0-action" type="reset">Resetează filtrele</button></header>
          <SearchInput name="q" label="Caută model" placeholder="Caută model, producător sau identificator URL…" defaultValue={search.q} maxLength={120}/>
          <div className="showroom-model-filter-grid">
            {scope?.manufacturerId?<label>Producător<span className="showroom-model-fixed-manufacturer">{scope.manufacturerName}</span></label>:
              hasAllPermissions(principal,["manufacturers.read"])&&<CataloguePicker key={search.scope??"all"} combobox
                applyOnSelection showroom={{usage:"browse",scope:search.scope}}
                kind="manufacturer" name="manufacturerId" label="Producător"
                selected={selectedManufacturer&&{...selectedManufacturer,logoSrc:"demoLogo" in selectedManufacturer&&selectedManufacturer.demoLogo?
                  demoImageUrl(selectedManufacturer.demoLogo):undefined}} required={false}/>}
            <label>Univers<Drop name="universe" label="Univers" title="Toate universurile" current={state.universe} options={universeLabels}/></label>
            <label>Segment<Drop name="discipline" label="Segment" title="Toate segmentele" current={state.discipline} options={segmentOptions}/></label>
            <label>Stare<Drop name="status" label="Stare de publicare" title="Toate stările" current={state.status}
              options={{draft:"Ciornă",published:"Publicat",archived:"Arhivat"}}/></label>
          </div>
          <details className="showroom-model-advanced" open={advancedApplied||undefined}>
            <summary>Filtre avansate</summary>
            <div className="showroom-model-filter-grid">
              <label>Înregistrări<Drop name="scope" label="Tipul datelor" title={scopeLabels.all} current={state.scope==="all"?undefined:state.scope}
                options={{operational:scopeLabels.operational,demo:scopeLabels.demo}}/></label>
              <label>Generație<Drop name="generation" label="Generație" title="Toate generațiile" current={state.generation} options={generations}/></label>
              <label>An model<input name="year" type="number" min={1880} max={2200} placeholder="Toți anii" defaultValue={state.year}/></label>
              <label>Listări comerciale<Drop name="listings" label="Listări comerciale" title="Cu sau fără listări" current={state.listings}
                options={{yes:"Cu listări",no:"Fără listări"}}/></label>
            </div>
          </details>
        </section>
        <div className="table-card showroom-model-results">
          <span aria-live="polite">{page.total.toLocaleString("ro-RO")} {page.total===1?"rezultat":"rezultate"}</span>
          <label>Sortează după <Drop name="sort" label="Sortare" title="Nume (A–Z)" current={state.sort} options={sortOptions}/></label>
        </div>
      </FilterToolbar>
      <section className="table-card showroom-model-table">
        <DataTable label="Modele de vehicule" rowHeaderColumn={0} columns={["Model","Producător","Univers","Segment","Generație","An model",
          "Configurații","Listări","Stare","Acțiuni"]} rows={modelRows} emptyTitle={active.length?"Niciun rezultat":"Niciun model"}
          emptyHint={active.length?"Modifică sau resetează filtrele.":undefined}/>
        <Pagination resize base={tablePath} state={state} page={page}/>
      </section>
      {openNew&&<TaxonomyDrawer title={definition.models.create} returnTo={link(tablePath,position)} editable stickyActions>
        <Form kind="models" verb="create" tab="" title="Salvează modelul"><ModelFields manufacturer={manufacturerForCreate}/></Form>
      </TaxonomyDrawer>}
    </div>;
  }
  return <div className="taxonomy showroom-workspace operation-stack" data-manufacturers={manufacturers||undefined}>
    {!embedded&&<><Breadcrumb kind={kind}/><DirectoryHeading kind={kind} action={create}/><Summary items={summary}/></>}
    {embedded&&<div className="product-topline"><h2>{kind==="configurations"?"Configurații":definition[kind].title}</h2>{create}</div>}
    <section className="table-card showroom-table-card">
      <RegistryFilters key={link(tablePath,state)} path={tablePath} label="Filtre Showroom" resetHref={reset} active={active}
        advanced={<>
          {!embedded&&["configurations","listings"].includes(kind)&&<CataloguePicker combobox showroom={{usage:"browse",scope:search.scope}}
            kind="vehicleModel" name="modelId" label="Model vehicul" selected={selectedModel} required={false}/>}
          {manufacturers?<><label>Țară / regiune<input name="country" defaultValue={state.country} maxLength={120}/></label>
            <Drop name="models" label="Modele" title="Cu sau fără modele" current={state.models} options={{yes:"Cu modele",no:"Fără modele"}}/></>:<>
            <label>Disciplină<input name="discipline" defaultValue={state.discipline} maxLength={120}/></label>
            <label>Generație<input name="generation" defaultValue={state.generation} maxLength={120}/></label>
            <label>An model<input name="year" type="number" min={1880} max={2200} defaultValue={state.year}/></label>
          </>}
          <Drop name="sort" label="Sortare" title="Sortează după nume" current={state.sort} options={sortOptions}/>
          {kind==="listings"?<>
            <Drop name="saleMode" label="Mod comercial" title="Toate modurile" current={mode} options={saleLabels}/>
            <Drop name="currency" label="Monedă" title="Toate monedele" current={currency} options={{RON:"RON",EUR:"EUR"}}/>
            <Drop name="availability" label="Disponibilitate" title="Orice disponibilitate" current={availability} options={availabilityLabels}/>
            <Drop name="attention" label="Atenție" title="Toate listările" current={attention} options={{yes:"Necesită atenție",no:"Fără blocaje"}}/>
            {locationOptions.length>0&&<Drop name="locationId" label="Locație" title="Toate locațiile" current={locationId}
              options={Object.fromEntries(locationOptions.map(item=>[item.id,item.name]))}/>}
          </>:<Drop name="listings" label="Listări" title="Cu sau fără listări" current={state.listings} options={{yes:"Cu listări",no:"Fără listări"}}/>}
        </>}>
        {state.tab&&<input type="hidden" name="tab" value={state.tab}/>}
        {list&&<input type="hidden" name="list" value={list}/>}
        {variantId&&<input type="hidden" name="variantId" value={variantId}/>}
        <input type="hidden" name="limit" value={page.limit}/>
        <SearchInput name="q" label={"Caută "+definition[kind].title.toLocaleLowerCase("ro")} defaultValue={search.q} maxLength={120}
          placeholder={kind==="manufacturers"?"Caută nume sau slug…":"Caută model, producător sau referință…"}/>
        <Drop name="universe" label="Univers" title="Toate universurile" current={state.universe} options={universeLabels}/>
        <Drop name="status" label="Publicare" title="Toate stările" current={state.status}
          options={kind==="listings"?statusLabels:{draft:"Ciornă",published:"Publicat",archived:"Arhivat"}}/>
        <Drop name="scope" label="Tipul datelor" title={scopeLabels.all} current={state.scope==="all"?undefined:state.scope}
          options={{operational:scopeLabels.operational,demo:scopeLabels.demo}}/>
        {kind==="manufacturers"?<Drop name="relationship" label="Relație comercială" title="Toate relațiile" current={relation} options={commercialLabels}/>:
          !embedded&&hasAllPermissions(principal,["manufacturers.read"])&&<CataloguePicker combobox showroom={{usage:"browse",scope:search.scope}}
            kind="manufacturer" name="manufacturerId" label="Producător" selected={selectedManufacturer} required={false}/>}
      </RegistryFilters>
      <DataTable columns={columns} rows={rows} emptyTitle={active.length?"Niciun rezultat":"Nicio înregistrare"}
        emptyHint={active.length?"Modifică sau resetează filtrele.":canCreate?"Adaugă o înregistrare din antet.":undefined}
        label={definition[kind].title}/>
      <Pagination resize base={tablePath} state={state} page={page}/>
    </section>
    {openNew&&<TaxonomyDrawer title={definition[kind].create} returnTo={link(tablePath,position)} editable stickyActions>
      <Form kind={kind} verb="create" tab="" title={"Salvează "+definition[kind].singular.toLocaleLowerCase("ro")}>
        {kind==="manufacturers"?<ManufacturerFields/> :
          kind==="configurations"?<>
            {model&&<input type="hidden" name="fromModel" value={link("",position).slice(1)}/>}
            <ConfigurationFields model={model}/>
          </>:<ListingFields locations={locationOptions}
            variant={candidate}/>}
      </Form>
    </TaxonomyDrawer>}
  </div>;
}
