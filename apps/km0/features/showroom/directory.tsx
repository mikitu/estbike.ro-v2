import { registerCounts } from "../../lib/register-counts";
import { dataScopes as scopeLabels } from "../../lib/data-scope";
import Link from "next/link";
import { Building2,CarFront,CheckCircle2,ClipboardList,Eye,Layers3,ListFilter,Pencil,Plus,Tags } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink,IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { DataTable,PageHeader,Pagination,SectionHeader,SummaryCard } from "../../components/management";
import { RegistryFilterBar } from "../../components/registry-filter-bar";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions,type Principal } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { demoImageUrl,specificationText } from "./demonstration";
import { ShowroomImage } from "./controls";
import { ConfigurationFields,Form,ListingFields,ManufacturerFields,ModelFields } from "./forms";
import { Swatch } from "../product-workspace/variant-options";
import { availabilityLabels,commercialLabels,definition,keys,link,money,routes,saleLabels,specificationDisplay,statusLabels,universeLabels,yearRange,
  type Model,type Register } from "./model";

const vehicleTypes={atv:"ATV",ssv:"SSV",utv:"UTV"} as const;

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
  return <label className="km0-field">{label}<select name={name} defaultValue={current??""}>
    <option value="">{title}</option>{Object.entries(options).map(([key,title])=><option key={key} value={key}>{title}</option>)}
  </select></label>;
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
  return <span className="status" title={value==="unknown"?"Relația comercială cu producătorul nu a fost stabilită în KM0.":undefined} data-status={value==="active"?"completed":value==="inactive"?"draft":"requested"}>
    {commercialLabels[value]}</span>;
}
export async function ShowroomDirectory({api,principal,query,kind,model,scope,list}:{kind:Register;model?:Model;list?:string;
  scope?:{manufacturerId?:string;manufacturerName?:string;variantId?:string;readonly?:boolean}}&Context) {
  const path=routes[kind],embedded=Boolean(model||scope?.manufacturerId),write=canManage(principal,kind);
  const manufacturers=kind==="manufacturers";
  const contextualConfiguration=kind==="configurations"&&Boolean(model);
  const manufacturerId=model?undefined:scope?.manufacturerId??reference(query.manufacturerId);
  const modelId=model?.id??reference(query.modelId);
  const status=value(query.status,["draft","published","archived"]);
  const search={
    ...pageQuery(query.offset,query.limit),q:query.q?.trim().slice(0,120)||undefined,universe:model?undefined:value(query.universe,keys(universeLabels)),
    status,listings:value(query.listings,["yes","no"]),scope:value(query.scope,["all","operational","demo"]),
  };
  const vehicleType=kind==="models"&&search.universe==="atv-ssv"?value(query.vehicleType,keys(vehicleTypes)):undefined;
  const modelScope={...search,manufacturerId,discipline:model?undefined:query.discipline?.trim().slice(0,120)||undefined,generation:query.generation?.trim().slice(0,120)||undefined,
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
    ...(vehicleType?{vehicleType}:{}),
    ...(manufacturers?{relationship:relation,country,models,sort:manufacturerSort}:{}),...((kind==="configurations"||kind==="listings")?{modelId}:{}),
    ...(kind==="listings"?{status:query.status==="suspended"?"suspended":status,locationId,variantId,saleMode:mode,availability,currency,attention}:{}),
  } as Record<string,string|undefined>;
  const tablePath=model?routes.models+"/"+model.id:scope?.manufacturerId?routes.manufacturers+"/"+scope.manufacturerId:path;
  if (model) {
    state.tab=kind==="configurations"?"configuratii":"listari";
    state.list=list;
  }
  else if (scope?.manufacturerId) state.tab="modele";
  const reset=link(tablePath,{tab:state.tab,list,variantId:scope?.variantId,limit:search.limit===25?undefined:String(search.limit)});
  const selectedManufacturer=scope?.manufacturerId&&scope.manufacturerName?{id:scope.manufacturerId,label:scope.manufacturerName}:
    manufacturerId&&!embedded&&hasAllPermissions(principal,["manufacturers.read"]) ? (await api.get("/v1/staff/showroom-manager/options/{kind}",{
      params:{kind:"manufacturers"},query:{selectedId:manufacturerId,limit:1},
    })).selected??undefined : undefined;
  const selectedModel=modelId&&!embedded && ["configurations","listings"].includes(kind) ?
    await api.get("/v1/staff/showroom-manager/models/{id}",{params:{id:modelId}}).then(({id,name})=>({id,label:name})).catch(()=>undefined) : undefined;
  const canCreate=write&&!scope?.readonly&&model?.status!=="archived"&&(kind==="configurations"||!model?.isDemo);
  const openNew=query.nou==="1"&&canCreate;
  const locationOptions=kind==="listings"?await locationsFor(api,principal):[];
  let summary:Parameters<typeof Summary>[0]["items"],columns:Parameters<typeof DataTable>[0]["columns"],rows:Parameters<typeof DataTable>[0]["rows"];
  const numeric=(heading:string)=>({key:heading,heading,align:"end" as const});
  let modelDisciplines:readonly string[]=[];
  let modelGenerations:readonly string[]=[];
  let modelItems:import("../../../../packages/contracts/api").components["schemas"]["ShowroomModelRow"][]=[];
  let page:{limit:number;offset:number;hasMore:boolean;total:number;items:readonly unknown[]};
  if (kind==="manufacturers") {
    const data=await api.get("/v1/staff/showroom-manager/manufacturers",{query:{...search,relationship:relation,country,models,sort:manufacturerSort}});
    const s=data.summary;page=data;
    summary=[["Total producători",s.total],["Activi",s.active],["Inactivi",s.inactive??"—"],["Relații neclasificate",s.attention??"—"]];
    const list=link("",{...state,offset:String(page.offset),limit:String(page.limit)}).slice(1);
    columns=["Producător","Identificator URL","Țară","Relație",numeric("Modele"),numeric("Configurații"),numeric("Listări active"),"Ultima actualizare","Acțiuni"];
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
    const motorcycles=!embedded && search.universe==="moto" && modelScope.discipline?.toLowerCase()!=="scuter";
    const universeScope={universe:search.universe,vehicleType,excludeDiscipline:motorcycles?"Scuter":undefined};
    const narrowed=manufacturerId||modelScope.discipline||modelScope.generation||modelScope.year||search.q||status||search.listings||search.scope;
    const [data,available]=await Promise.all([
      api.get("/v1/staff/showroom-manager/models",{query:{...modelScope,...universeScope}}),
      narrowed ? api.get("/v1/staff/showroom-manager/models",{query:{...universeScope,limit:1}}) : undefined,
    ]);
    const s=data.summary;page=data;
    summary=[["Total modele",s.total],["Publicate",s.published],["În ciornă",s.draft],["Cu listări active",s.listed],["Configurații",s.variants]];
    modelItems=data.items;
    modelDisciplines=(available??data).summary.disciplines??[];
    if (state.discipline) {
      const selected=state.discipline.toLocaleLowerCase("ro");
      state.discipline=modelDisciplines.find(item=>item.toLocaleLowerCase("ro")===selected)??state.discipline;
    }
    modelGenerations=data.summary.generations??[];
    columns=[];rows=[];
  } else if (kind==="configurations") {
    const data=await api.get("/v1/staff/showroom-manager/configurations",{query:{...modelScope,modelId}});
    const s=data.summary;page=data;
    summary=[["Total configurații",s.total],["Modele reprezentate",s.models],["Publicate în showroom",s.published],
      ["Cu listări active",s.listed],["Fără specificații",s.incomplete]];
    columns=["Configurație","Referință","Culoare",...(contextualConfiguration?[]:["Univers"]),
      numeric("An model"),"Caracteristici principale","Publicare","Listare comercială","Acțiuni"];
    const fromModel=model?link("",{...state,offset:String(page.offset),limit:String(page.limit)}).slice(1):undefined;
    rows=data.items.map(row=>{
      const detail=path+"/"+row.id;
      const detailHref=link(detail,{fromModel});
      const listingHref=link(detail,{tab:"listare",fromModel});
      const specifications={...row.inheritedSpecifications,...row.specifications};
      const canEdit=write&&model?.status!=="archived"&&row.status!=="archived";
      return {key:row.id,cells:[
        <Identity key="id" name={row.label} subtitle={contextualConfiguration?undefined:row.manufacturer+" · "+row.model} href={detailHref}
          assetId={row.demoImage&&row.assetId===row.modelAssetId?undefined:row.assetId}
          imageSrc={row.demoImage&&demoImageUrl(row.demoImage)} demo={row.isDemo}/>,
        <span key="code" className="showroom-reference">{row.code}</span>,
        row.colour?<span key="colour" className="showroom-colour"><Swatch colours={row.colour.split("/").map(part=>part.trim()).filter(Boolean)}/>{row.colour}</span>:"—",
        ...(contextualConfiguration?[]:[universeLabels[row.universe]]),
        <span key="year" className="showroom-year">{row.modelYear}{row.generation&&<small>{row.generation}</small>}</span>,
        Object.entries(specifications).filter(([key])=>key!=="colour"&&key!=="culoare").slice(0,3)
          .map(([key,value])=>(row.specificationDefinitions.some(field=>field.key===key)
            ?specificationDisplay(row.specificationDefinitions,key,value):specificationText(key,value,row.isDemo)).join(": ")).join(" · ")||"—",
        <Status key="status" value={row.status}/>,
        row.listingId?<ActionLink key="listing" href={listingHref}>Vezi listarea</ActionLink>:
          canEdit&&!row.isDemo?<ActionLink key="create-listing" href={link(detail,{tab:"listare",edit:"1",fromModel})}>Listare nouă</ActionLink>:"—",
        <div className="showroom-actions" key="actions">
          <IconAction href={detailHref} label={["Vezi",row.label,row.colour].filter(Boolean).join(" ")}><Eye size={16}/></IconAction>
          {canEdit&&<IconAction href={link(detail,{tab:"identitate",edit:"1",fromModel})} label={["Editează",row.label,row.colour].filter(Boolean).join(" ")}><Pencil size={16}/></IconAction>}
        </div>,
      ]};
    });
  } else {
    const data=await api.get("/v1/staff/showroom-manager/listings",{query:{...modelScope,status:query.status==="suspended"?"suspended":status,
      modelId,variantId,locationId,saleMode:mode,availability,currency,attention}});
    const s=data.summary;page=data;
    summary=[["Total listări",s.total],["Listări active",s.active],["În ciornă",s.draft],["Disponibilitate consemnată",s.confirmed],
      ["Necesită atenție",<ActionLink key="attention" href={link(tablePath,{...state,attention:attention==="yes"?undefined:"yes"})}>{s.attention}</ActionLink>]];
    columns=["Vehicul / configurație","Producător","Univers",numeric("An model"),numeric("Preț listare"),"Disponibilitate","Locație","Mod comercial","Stare vânzare","Publicare","Acțiuni"];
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
  const sortOptions:Record<string,string>=kind==="manufacturers"?{updated:"Ultima modificare",models:"Număr de modele",listings:"Listări active"}:
    {...(!model?{manufacturer:"Producător"}:{}),updated:"Ultima modificare",year:"An model"};
  const segmentLabel=(name:string)=>name.charAt(0).toLocaleUpperCase("ro")+name.slice(1);
  const activeValues:Record<string,string|undefined>={
    vehicleType:vehicleType&&vehicleTypes[vehicleType],
    q:search.q,universe:state.universe&&universeLabels[state.universe as keyof typeof universeLabels],
    status:state.status&&statusLabels[state.status as keyof typeof statusLabels],scope:state.scope&&state.scope!=="all"?scopeLabels[state.scope as keyof typeof scopeLabels]:undefined,
    relationship:relation&&commercialLabels[relation],country:manufacturers?country:undefined,manufacturerId:scope?.manufacturerId?undefined:selectedManufacturer?.label,
    modelId:model?undefined:selectedModel?.label,discipline:state.discipline&&segmentLabel(state.discipline),generation:state.generation,year:state.year,
    sort:state.sort&&sortOptions[state.sort],models:models&&(models==="yes"?"Cu modele":"Fără modele"),
    listings:state.listings&&(state.listings==="yes"?"Cu listări":"Fără listări"),saleMode:mode&&saleLabels[mode],
    currency,availability:availability&&availabilityLabels[availability],locationId:locationOptions.find(item=>item.id===locationId)?.name,
    attention:attention&&(attention==="yes"?"Necesită atenție":"Fără blocaje"),
  };
  const primaryKeys=new Set(["q","scope","universe","status","manufacturerId","relationship",...(kind==="models"?["discipline","vehicleType"]:[])]);
  const active=Object.entries(activeValues).flatMap(([key,label])=>label?[{
    key,label,href:link(tablePath,{...state,...(key==="universe"?{vehicleType:undefined}:{}),[key]:undefined,limit:String(page.limit)}),
    advanced:key!=="sort"&&!primaryKeys.has(key),
  }]:[]);
  const options=(values:readonly string[],current:string|undefined,format:(name:string)=>string=(name)=>name)=>
    Object.fromEntries([...new Set([...values,...(current?[current]:[])])].sort((a,b)=>a.localeCompare(b,"ro")).map(name=>[name,format(name)]));
  const segmentOptions=options(modelDisciplines,state.discipline,segmentLabel);
  const generations=options(modelGenerations,state.generation);
  if (kind==="models") {
    const list=link("",position).slice(1);
    columns=["Model","Producător","Univers","Segment","Generație","An model",numeric("Configurații"),numeric("Listări"),"Stare","Acțiuni"];
    rows=modelItems.map(row=>{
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
  }

  const label=kind==="configurations"&&model?"Configurații":definition[kind].title;
  const placeholder=manufacturers?"Caută producător sau identificator URL…":kind==="configurations"?
    "Caută configurație, referință sau culoare…":"Caută model, producător sau referință…";
  const modelPicker=!embedded&&(kind==="configurations"||kind==="listings");
  return <div className="taxonomy showroom-workspace operation-stack">
    {!embedded&&<><Breadcrumb kind={kind}/><DirectoryHeading kind={kind} action={create}/>{kind!=="models"&&<Summary items={summary}/>}</>}
    {embedded&&<SectionHeader title={label} actions={create}/>}
    <section className="table-card showroom-table-card">
      <RegistryFilterBar counts={registerCounts(page,"universe vehicleType status scope discipline relationship manufacturerId modelId models listings generation saleMode currency availability attention locationId")} key={kind==="models"?JSON.stringify([state.universe,state.discipline,vehicleType]):kind} path={tablePath} label={"Filtre "+label.toLocaleLowerCase("ro")} resetHref={reset} active={active} total={page.total}
        clearOnChange={kind==="models"?{universe:["vehicleType"]}:undefined}
        search={<SearchInput name="q" label={"Caută "+label.toLocaleLowerCase("ro")} defaultValue={search.q} maxLength={120} placeholder={placeholder}/>}
        sort={<Drop name="sort" label="Sortare" title="Nume (A–Z)" current={state.sort} options={sortOptions}/>}
        context={<>
          {state.tab&&<input type="hidden" name="tab" value={state.tab}/>}
          {list&&<input type="hidden" name="list" value={list}/>}
          {variantId&&<input type="hidden" name="variantId" value={variantId}/>}
          <input type="hidden" name="limit" value={page.limit}/>
        </>}
        advanced={<>
          {modelPicker&&<CataloguePicker key={search.scope+":"+selectedModel?.id} combobox applyOnSelection showroom={{usage:"browse",scope:search.scope}}
            kind="vehicleModel" name="modelId" label="Model vehicul" selected={selectedModel} required={false}/>}
          {manufacturers?<><label>Țară / regiune<input name="country" defaultValue={state.country} maxLength={120}/></label>
            <Drop name="models" label="Modele" title="Cu sau fără modele" current={state.models} options={{yes:"Cu modele",no:"Fără modele"}}/></>:<>
            {!model&&kind!=="models"&&<label>Disciplină<input name="discipline" defaultValue={state.discipline} maxLength={120}/></label>}
            {kind==="models"||model?<Drop name="generation" label="Generație" title="Toate generațiile" current={state.generation}
              options={model?options(model.generationRows.map(row=>row.name),state.generation):generations}/>:
              <label>Generație<input name="generation" defaultValue={state.generation} maxLength={120}/></label>}
            <label>An model<input name="year" type="number" min={1880} max={2200} defaultValue={state.year} placeholder="Toți anii"/></label>
          </>}
          {kind==="listings"?<>
            <Drop name="saleMode" label="Mod comercial" title="Toate modurile" current={mode} options={saleLabels}/>
            <Drop name="currency" label="Monedă" title="Toate monedele" current={currency} options={{RON:"RON",EUR:"EUR"}}/>
            <Drop name="availability" label="Disponibilitate" title="Orice disponibilitate" current={availability} options={availabilityLabels}/>
            <Drop name="attention" label="Atenție" title="Toate listările" current={attention} options={{yes:"Necesită atenție",no:"Fără blocaje"}}/>
            {locationOptions.length>0&&<Drop name="locationId" label="Locație" title="Toate locațiile" current={locationId}
              options={Object.fromEntries(locationOptions.map(item=>[item.id,item.name]))}/>}
          </>:<Drop name="listings" label="Listări comerciale" title="Cu sau fără listări" current={state.listings} options={{yes:"Cu listări",no:"Fără listări"}}/>}
        </>}>
        {!model&&<Drop name="universe" label="Univers" title="Toate universurile" current={state.universe} options={universeLabels}/>}
        {kind==="models"&&search.universe==="atv-ssv"&&<Drop name="vehicleType" label="Tip vehicul" title="Toate tipurile" current={vehicleType} options={vehicleTypes}/>}
        <Drop name="scope" label="Tipul datelor" title={scopeLabels.all} current={state.scope==="all"?undefined:state.scope}
            options={{demo:scopeLabels.demo,operational:scopeLabels.operational}}/>
        <Drop name="status" label="Publicare" title="Toate stările" current={state.status}
          options={kind==="listings"?statusLabels:{draft:"Ciornă",published:"Publicat",archived:"Arhivat"}}/>
        {kind==="models"&&<Drop name="discipline" label="Disciplină" title="Toate disciplinele" current={state.discipline} options={segmentOptions}/>}
        {manufacturers?<Drop name="relationship" label="Relație comercială" title="Toate relațiile" current={relation} options={commercialLabels}/>:
          !embedded&&hasAllPermissions(principal,["manufacturers.read"])&&<CataloguePicker key={search.scope+":"+selectedManufacturer?.id}
            combobox applyOnSelection showroom={{usage:"browse",scope:search.scope}} kind="manufacturer" name="manufacturerId" label="Producător"
            selected={selectedManufacturer&&{...selectedManufacturer,logoSrc:"demoLogo" in selectedManufacturer&&selectedManufacturer.demoLogo?
              demoImageUrl(selectedManufacturer.demoLogo):undefined}} required={false}/>}
      </RegistryFilterBar>
      <DataTable columns={columns} rows={rows} emptyTitle={active.length?"Niciun rezultat":"Nicio înregistrare"}
        emptyHint={active.length?"Modifică sau resetează filtrele.":canCreate?"Adaugă o înregistrare din antet.":undefined}
        label={label}/>
      <Pagination resize base={tablePath} state={state} page={page}/>
    </section>
    {openNew&&<TaxonomyDrawer title={definition[kind].create} returnTo={link(tablePath,position)} editable stickyActions>
      <Form kind={kind} verb="create" tab="" title={{manufacturers:"Salvează producătorul",models:"Salvează modelul",configurations:"Salvează configurația",listings:"Salvează listarea"}[kind]}>
        {kind==="manufacturers"?<ManufacturerFields/> :
          kind==="models"?<ModelFields manufacturer={manufacturerForCreate}/>:
          kind==="configurations"?<>
            {model&&<input type="hidden" name="fromModel" value={link("",position).slice(1)}/>}
            <ConfigurationFields model={model}/>
          </>:<ListingFields locations={locationOptions}
            variant={candidate}/>}
      </Form>
    </TaxonomyDrawer>}
  </div>;
}
