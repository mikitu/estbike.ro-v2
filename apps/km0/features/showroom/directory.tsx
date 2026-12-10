import Link from "next/link";
import { Building2,CarFront,CheckCircle2,ClipboardList,Eye,Layers3,ListFilter,Pencil,Plus,Tags } from "lucide-react";
import type { ReactNode } from "react";
import { ActionLink,IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { FilterToolbar } from "../../components/filter-toolbar";
import { DataTable,PageHeader,Pagination,SummaryCard } from "../../components/management";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions,type Principal } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { ShowroomImage } from "./controls";
import { ConfigurationFields,Form,ListingFields,ManufacturerFields,ModelFields } from "./forms";
import { availabilityLabels,commercialLabels,definition,keys,link,money,routes,saleLabels,statusLabels,universeLabels,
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
export function Breadcrumb({kind,name}:{kind:Register;name?:string}) {
  return <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Showroom / {name?
    <><Link href={routes[kind]}>{definition[kind].title}</Link> / {name}</>:definition[kind].title}</nav>;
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
export async function ShowroomDirectory({api,principal,query,kind,model,scope}:{kind:Register;model?:Model;
  scope?:{manufacturerId?:string;variantId?:string}}&Context) {
  const path=routes[kind],embedded=Boolean(model),write=canManage(principal,kind);
  const manufacturerId=scope?.manufacturerId??reference(query.manufacturerId);
  const modelId=model?.id??reference(query.modelId);
  const status=value(query.status,["draft","published","archived"]);
  const search={
    ...pageQuery(query.offset,query.limit),q:query.q?.slice(0,120),universe:value(query.universe,keys(universeLabels)),
    status,listings:value(query.listings,["yes","no"]),
  };
  const modelScope={...search,manufacturerId,discipline:query.discipline?.slice(0,120),generation:query.generation?.slice(0,120),
    year:query.year&&/^(18[89]\d|19\d{2}|20\d{2}|21\d{2}|2200)$/.test(query.year)?query.year:undefined,
    scope:value(query.scope,["all","operational","demo"]),sort:value(query.sort,["name","manufacturer","updated","year"])};
  const relation=value(query.relationship,keys(commercialLabels)),models=value(query.models,["yes","no"]);
  const locationId=reference(query.locationId),variantId=scope?.variantId??reference(query.variantId);
  const mode=value(query.saleMode,keys(saleLabels)),availability=value(query.availability,keys(availabilityLabels));
  const currency=value(query.currency,["EUR","RON"]);
  const state={...Object.fromEntries(Object.entries(kind==="manufacturers"?search:modelScope).filter(([key])=>!["limit","offset"].includes(key))),
    ...(kind==="manufacturers"?{relationship:relation,models}:{}),...((kind==="configurations"||kind==="listings")?{modelId}:{}),
    ...(kind==="listings"?{status:query.status==="suspended"?"suspended":status,locationId,variantId,saleMode:mode,availability,currency}:{}),
  } as Record<string,string|undefined>;
  const tablePath=model?routes.models+"/"+model.id:path;
  if (model) state.tab=kind==="configurations"?"configuratii":"listari";
  const reset=link(tablePath,model?{tab:state.tab}:scope??{});
  const selectedManufacturer=manufacturerId&&!embedded ? await api.get("/v1/staff/showroom-manager/manufacturers/{id}",{params:{id:manufacturerId}})
    .then(({id,name})=>({id,label:name})).catch(()=>undefined) : undefined;
  const selectedModel=modelId&&!embedded && ["configurations","listings"].includes(kind) ?
    await api.get("/v1/staff/showroom-manager/models/{id}",{params:{id:modelId}}).then(({id,name})=>({id,label:name})).catch(()=>undefined) : undefined;
  const openNew=query.nou==="1"&&write;
  const locationOptions=kind==="listings"?await locationsFor(api,principal):[];
  let summary:Parameters<typeof Summary>[0]["items"],columns:string[],rows:Parameters<typeof DataTable>[0]["rows"];
  let page:{limit:number;offset:number;hasMore:boolean;total:number;items:readonly unknown[]};
  if (kind==="manufacturers") {
    const data=await api.get("/v1/staff/showroom-manager/manufacturers",{query:{...search,relationship:relation,models}});
    const s=data.summary;page=data;
    summary=[["Total producători",s.total],["Publicați",s.published],["În ciornă",s.draft],["Relații active",s.active],["Modele de vehicule",s.models]];
    columns=["Producător","Universuri","Modele","Variante","Listări comerciale","Relație comercială","Publicare","Acțiuni"];
    rows=data.items.map(row=>({key:row.id,cells:[
      <Identity key="id" name={row.name} href={path+"/"+row.id} assetId={row.assetId} brand demo={row.isDemo}/>,
      row.universes.map(item=>universeLabels[item]).join(" · ")||"—",row.models,row.variants,row.listings,commercialLabels[row.relationshipStatus],
      <Status key="status" value={row.status}/>,<RowActions key="actions" kind={kind} id={row.id} name={row.name} write={write&&!row.isDemo}/>,
    ]}));
  } else if (kind==="models") {
    const data=await api.get("/v1/staff/showroom-manager/models",{query:modelScope});
    const s=data.summary;page=data;
    summary=[["Total modele",s.total],["Publicate",s.published],["În ciornă",s.draft],["Cu listări active",s.listed],["Variante",s.variants]];
    columns=["Model","Producător","Univers","Disciplină","Generație / ani model","Variante","Listări","Publicare","Ultima modificare","Acțiuni"];
    rows=data.items.map(row=>({key:row.id,cells:[
      <Identity key="id" name={row.name} href={path+"/"+row.id} assetId={row.assetId} demo={row.isDemo}/>,
      hasAllPermissions(principal,["manufacturers.read"])?<Identity key="manufacturer" name={row.manufacturer} href={routes.manufacturers+"/"+row.manufacturerId}
        assetId={row.logoId} brand/>:row.manufacturer,universeLabels[row.universe],row.discipline??"—",
      [row.generations.join(", "),row.years.join(", ")].filter(Boolean).join(" · ")||"—",
      <ActionLink key="variants" href={path+"/"+row.id+"?tab=configuratii"}>{row.variants}</ActionLink>,
      <ActionLink key="listings" href={path+"/"+row.id+"?tab=listari"}>{row.listings}</ActionLink>,
      <Status key="status" value={row.status}/>,row.updatedAt?dateTime(row.updatedAt):"—",
      <RowActions key="actions" kind={kind} id={row.id} name={row.name} write={write&&!row.isDemo}/>,
    ]}));
  } else if (kind==="configurations") {
    const data=await api.get("/v1/staff/showroom-manager/configurations",{query:{...modelScope,modelId}});
    const s=data.summary;page=data;
    summary=[["Total variante",s.total],["Modele reprezentate",s.models],["Publicate în showroom",s.published],["Cu listări active",s.listed],["Fără specificații",s.incomplete]];
    columns=["Vehicul","Configurație","Univers","Generație / an model","Caracteristici","Listare","Publicare","Acțiuni"];
    rows=data.items.map(row=>({key:row.id,cells:[
      <Identity key="id" name={row.model} subtitle={row.manufacturer} href={routes.models+"/"+row.modelId} assetId={row.assetId} demo={row.isDemo}/>,
      <Link key="name" className="showroom-identity-link" href={path+"/"+row.id}>{row.label}</Link>,
      universeLabels[row.universe],[row.generation,row.modelYear].filter(Boolean).join(" · "),
      Object.values(row.specifications).slice(0,3).map(String).join(" · ")||"—",
      row.listingId?<ActionLink key="listing" href={routes.listings+"/"+row.listingId}>Vezi listarea</ActionLink>:"—",
      <Status key="status" value={row.status}/>,<RowActions key="actions" kind={kind} id={row.id} name={row.label} write={write&&!row.isDemo}/>,
    ]}));
  } else {
    const data=await api.get("/v1/staff/showroom-manager/listings",{query:{...modelScope,status:query.status==="suspended"?"suspended":status,
      modelId,variantId,locationId,saleMode:mode,availability,currency}});
    const s=data.summary;page=data;
    summary=[["Total listări",s.total],["Listări active",s.active],["În ciornă",s.draft],["Disponibilitate consemnată",s.confirmed],["Necesită atenție",s.attention]];
    columns=["Vehicul / variantă","Producător","Univers","An model","Preț listare","Disponibilitate","Locație","Mod comercial","Publicare","Acțiuni"];
    rows=data.items.map(row=>({key:row.id,cells:[
      <Identity key="id" name={row.model} subtitle={row.label} href={path+"/"+row.id} assetId={row.assetId} demo={row.isDemo}/>,
      row.manufacturer,universeLabels[row.universe],row.modelYear,
      row.priceVisibility==="on_request"?"La cerere":money(row.amountMinor,row.currency)??"—",availabilityLabels[row.availability??"unknown"],
      row.location??"—",saleLabels[row.saleMode],<Status key="status" value={row.status}/>,
      <RowActions key="actions" kind={kind} id={row.id} name={row.reference??row.label} write={write&&!row.isDemo}/>,
    ]}));
  }
  const create=write?<ActionLink primary href={link(tablePath,{...state,nou:"1"})}><Plus size={17}/>{definition[kind].create}</ActionLink>:undefined;
  const candidate=kind==="listings"&&openNew&&variantId ? await api.get("/v1/staff/showroom-manager/configurations/{id}",{params:{id:variantId}}) : undefined;
  return <div className="taxonomy showroom-workspace operation-stack">
    {!embedded&&<><Breadcrumb kind={kind}/><DirectoryHeading kind={kind} action={create}/><Summary items={summary}/></>}
    {embedded&&<div className="product-topline"><h2>{definition[kind].title}</h2>{create}</div>}
    <section className="table-card showroom-table-card">
      <FilterToolbar path={tablePath} label="Filtre Showroom" resetHref={reset}>
        {state.tab&&<input type="hidden" name="tab" value={state.tab}/>}
        {variantId&&<input type="hidden" name="variantId" value={variantId}/>}
        <input type="hidden" name="limit" value={page.limit}/>
        <SearchInput name="q" label={"Caută "+definition[kind].title.toLocaleLowerCase("ro")} defaultValue={search.q} maxLength={120}
          placeholder={kind==="manufacturers"?"Caută nume sau slug…":"Caută model, producător sau referință…"}/>
        <Drop name="universe" label="Univers" title="Toate universurile" current={state.universe} options={universeLabels}/>
        <Drop name="status" label="Publicare" title="Toate stările" current={state.status}
          options={kind==="listings"?statusLabels:{draft:"Ciornă",published:"Publicat",archived:"Arhivat"}}/>
        {kind==="manufacturers"?<Drop name="relationship" label="Relație comercială" title="Toate relațiile" current={relation} options={commercialLabels}/>:
          !embedded&&hasAllPermissions(principal,["manufacturers.read"])&&<details><summary>Producător{selectedManufacturer?" · "+selectedManufacturer.label:""}</summary>
            <CataloguePicker kind="manufacturer" name="manufacturerId" label="Producător" selected={selectedManufacturer} required={false}/>
          </details>}
        <details><summary>Filtre avansate</summary><div className="showroom-advanced">
          {!embedded&&["configurations","listings"].includes(kind)&&<CataloguePicker kind="vehicleModel" name="modelId" label="Model vehicul" selected={selectedModel} required={false}/>}
          {kind==="manufacturers"?<Drop name="models" label="Modele" title="Cu sau fără modele" current={state.models} options={{yes:"Cu modele",no:"Fără modele"}}/>:<>
            <label>Disciplină<input name="discipline" defaultValue={state.discipline} maxLength={120}/></label>
            <label>Generație<input name="generation" defaultValue={state.generation} maxLength={120}/></label>
            <label>An model<input name="year" type="number" min={1880} max={2200} defaultValue={state.year}/></label>
            <Drop name="scope" label="Tipul datelor" title="Toate înregistrările" current={state.scope} options={{operational:"Operaționale",demo:"Demonstrative"}}/>
            <Drop name="sort" label="Sortare" title="Sortează după nume" current={state.sort} options={{manufacturer:"Producător",updated:"Ultima modificare",year:"An model"}}/>
          </>}
          {kind==="listings"?<>
            <Drop name="saleMode" label="Mod comercial" title="Toate modurile" current={mode} options={saleLabels}/>
            <Drop name="currency" label="Monedă" title="Toate monedele" current={currency} options={{RON:"RON",EUR:"EUR"}}/>
            <Drop name="availability" label="Disponibilitate" title="Orice disponibilitate" current={availability} options={availabilityLabels}/>
            {locationOptions.length>0&&<Drop name="locationId" label="Locație" title="Toate locațiile" current={locationId}
              options={Object.fromEntries(locationOptions.map(item=>[item.id,item.name]))}/>}
          </>:<Drop name="listings" label="Listări" title="Cu sau fără listări" current={state.listings} options={{yes:"Cu listări",no:"Fără listări"}}/>}
        </div></details>
        <button className="km0-action" type="submit">Aplică filtrele</button>
      </FilterToolbar>
      <DataTable columns={columns} rows={rows} emptyTitle="Niciun rezultat" emptyHint="Modifică filtrele sau adaugă o înregistrare nouă." label={definition[kind].title}/>
      <Pagination resize base={tablePath} state={state} page={page}/>
    </section>
    {openNew&&<TaxonomyDrawer title={definition[kind].create} returnTo={link(tablePath,state)} editable>
      <Form kind={kind} verb="create" tab="" title={"Salvează "+definition[kind].singular.toLocaleLowerCase("ro")}>
        {kind==="manufacturers"?<ManufacturerFields/>:kind==="models"?<ModelFields manufacturer={selectedManufacturer}/>:
          kind==="configurations"?<ConfigurationFields model={model}/>:<ListingFields locations={locationOptions}
            variant={candidate?{id:candidate.id,label:[candidate.manufacturer,candidate.model,candidate.label,candidate.code,candidate.modelYear].join(" · ")}:undefined}/>}
      </Form>
    </TaxonomyDrawer>}
  </div>;
}
