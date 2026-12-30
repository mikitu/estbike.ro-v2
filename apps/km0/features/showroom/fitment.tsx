import { registerCounts } from "../../lib/register-counts";
import { demoChoices, demoValue } from "../../lib/data-scope";
import Link from "next/link";
import { CircleHelp, Eye, Layers, Package, Pencil, Plus, ShieldCheck } from "lucide-react";
import type { operations } from "../../../../packages/contracts/api";
import { ActionLink, IconAction } from "../../components/actions";
import { ApiFailure, DataTable, DetailTabs, Feedback, Pagination, SectionHeader, SummaryCard, ValueList } from "../../components/management";
import { MutationForm } from "../../components/mutation-form";
import { Field } from "../../components/operations";
import { RegistryFilterBar } from "../../components/registry-filter-bar";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime, pageQuery, reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop, type Context } from "./directory";
import { FitmentFields, FitmentIdentity, type FitmentRecord } from "./fitment-fields";
import { fitmentOrigins, fitmentSources, fitmentStates, fitmentVerdicts, scopes } from "./fitment-labels";
import { saveFitment } from "./fitment-actions";
import { link, routes, type Model } from "./model";

type Filters = NonNullable<operations["vehicleFitment"]["parameters"]["query"]>;
const views = {oem:"OEM",aftermarket:"Aftermarket",consumable:"Consumabile",review:"De verificat"} as const;
const option = <T extends string>(options:Record<T,string>, value?:string) => Object.keys(options).find(key=>key===value) as T|undefined;

function Label({value,tone}:{value:string;tone?:string}) {
  return <span className="status" data-status={tone}>{value}</span>;
}

function Applicability({row}:{row:FitmentRecord}) {
  const years=[...new Set(row.configurations.map(item=>item.year))].sort((a,b)=>a-b);
  return <>{scopes[row.applicability]}<small className="vehicle-fitment-meta">
    {years.join(", ")} · {row.configurations.length} {row.configurations.length===1?"configurație":"configurații"}
  </small></>;
}

function Statuses({row}:{row:FitmentRecord}) {
  return <div className="vehicle-fitment-status">
    <Label value={fitmentVerdicts[row.verdict]} tone={row.verdict==="compatible"?"completed":row.verdict==="incompatible"?"cancelled":row.verdict==="conditional"?"requested":undefined}/>
    <small>{fitmentStates[row.verification]}{row.demo&&row.verification!=="pending"?" · simulare":""}</small>
    {row.conflictEvidence&&row.verification==="pending"&&<small>Dovezi contradictorii</small>}
  </div>;
}

export async function ModelFitment({api,principal,query,model,list}:{model:Model;list:string}&Context) {
  const id=model.id,path=routes.models+"/"+id;
  const state={list,tab:"compatibilitate"};
  const base=link(path,state);
  const filters:Filters={
    ...pageQuery(query.offset,query.limit),demo:demoValue(query.demo),q:query.q?.trim().slice(0,120)||undefined,
    configurationId:reference(query.configurationId),categoryId:reference(query.categoryId),
    view:option(views,query.view),verdict:option(fitmentVerdicts,query.verdict),verification:option(fitmentStates,query.verification),
  };
  const retained={...state,demo:filters.demo,q:filters.q,configurationId:filters.configurationId,categoryId:filters.categoryId,view:filters.view,
    verdict:filters.verdict,verification:filters.verification,limit:String(filters.limit),offset:filters.offset?String(filters.offset):undefined};
  const back=link(path,retained);
  const mode=query.fitment==="new"?"new":query.fitment==="edit"?"edit":"view";
  const selected=reference(query.association);
  const write=hasAllPermissions(principal,["vehicles.manage","compatibility.review"])&&model.status!=="archived";
  const data=await Promise.all([
    api.get("/v1/staff/showroom-manager/models/{id}/fitment",{params:{id},query:filters}),
    selected?api.get("/v1/staff/showroom-manager/models/{id}/fitment/{association}",{params:{id,association:selected}}):undefined,
  ]).then(value=>({ok:true as const,value}),error=>({ok:false as const,error}));
  if (!data.ok) return <ApiFailure error={data.error} retry={base}/>;
  const [page,row]=data.value;
  const site=process.env.ESTBIKE_SITE_BASE_URL??"http://127.0.0.1:3002";
  const summary=page.summary;
  const action=(association:string, fitment?:string)=>link(path,{...retained,association,fitment});
  const quickTabs=[
    ["","Toate produsele ("+summary.total+")"],
    ...Object.entries(views).map(([key,label])=>[key,label+" ("+summary[key as keyof typeof views]+")"] as const),
  ] as const;
  const cards=[
    ["Produse asociate",summary.products,Layers],[model.isDemo?"OEM demonstrative":"OEM confirmate",summary.oem,ShieldCheck],
    ["Aftermarket",summary.aftermarket,Package],["Necesită verificare",summary.review,CircleHelp],
  ] as const;
  return <div className="operation-stack">
    <SectionHeader title="Compatibilități"
      description={"Gestionează aplicabilitatea și dovezile pentru accesoriile, piesele și consumabilele modelului "+model.manufacturer+" "+model.name+"."}
      actions={write&&page.configurations.length>0?<ActionLink primary scroll={false} href={link(path,{...retained,fitment:"new"})}><Plus size={16}/> Adaugă compatibilitate</ActionLink>:undefined}/>
    <div className="showroom-summary vehicle-fitment-summary">{cards.map(([label,value,Icon])=><SummaryCard key={label} label={label} value={value} icon={<Icon size={20}/>}/>)}</div>
    <DetailTabs label="Tipuri și verificare" items={quickTabs} selected={filters.view??""}
      href={view=>link(path,{...retained,view,offset:undefined})}/>
    {query.fitmentSaved==="1"&&<p role="status" className="notice">Asocierea a fost actualizată.</p>}
    {page.configurations.length===0&&<Feedback title="Adaugă întâi o configurație">Aplicabilitatea se stabilește pe configurațiile existente ale modelului.</Feedback>}
    <section className="table-card showroom-table-card" aria-label="Registru compatibilități">
      <RegistryFilterBar counts={registerCounts(page,"configurationId categoryId verdict verification demo")} path={path} label="Filtre compatibilități" resetHref={link(path,{...state,limit:retained.limit})} total={page.total}
        context={<><input type="hidden" name="tab" value={state.tab}/><input type="hidden" name="list" value={list}/>
          <input type="hidden" name="limit" value={page.limit}/><input type="hidden" name="view" value={filters.view??""}/></>}
        search={<SearchInput name="q" label="Caută produse compatibile" placeholder="Caută produs, SKU, EAN sau referință OEM…" defaultValue={filters.q} maxLength={120}/>}
        advanced={<Drop name="verification" label="Verificare" title="Toate stările de verificare" current={filters.verification} options={fitmentStates}/>}>
        <Drop name="demo" label="Tipul datelor" title="Toate" current={filters.demo} options={demoChoices}/>
        <Drop name="configurationId" label="Configurație" title="Toate" current={filters.configurationId}
          options={Object.fromEntries(page.configurations.map(config=>[config.id,config.name+" · "+config.year]))}/>
        <Drop name="categoryId" label="Categorie" title="Toate" current={filters.categoryId}
          options={Object.fromEntries(page.categories.map(category=>[category.id,category.name]))}/>
        <Drop name="verdict" label="Verdict" title="Toate verdictele" current={filters.verdict} options={fitmentVerdicts}/>
      </RegistryFilterBar>
      <DataTable label="Produse asociate modelului" columns={["Produs","Origine","Categorie","Aplicabilitate","Stare","Sursă","Acțiuni"]}
        emptyTitle={page.summary.total?"Nicio asociere pentru filtrele selectate":"Nicio compatibilitate înregistrată"}
        emptyHint={page.summary.total?"Schimbă sau resetează filtrele.":"Asociază un produs din catalog și consemnează dovada disponibilă."}
        rows={page.items.map(item=>({key:item.id,cells:[
          <Link className="showroom-identity-link" key="product" href={action(item.id)} scroll={false}><FitmentIdentity item={item} site={site}/></Link>,
          <Label key="origin" value={fitmentOrigins[item.origin]}/>,item.category,<Applicability key="scope" row={item}/>,<Statuses key="status" row={item}/>,
          <div key="evidence">{fitmentSources[item.evidenceType]}<small className="vehicle-fitment-meta">{item.oemReference??item.evidence}</small></div>,
          <div className="showroom-actions" key="actions">
            <IconAction href={action(item.id)} label={"Vezi compatibilitatea · "+item.product}><Eye size={16}/></IconAction>
            {write&&<IconAction href={action(item.id,"edit")} label={"Editează compatibilitatea · "+item.product}><Pencil size={16}/></IconAction>}
          </div>,
        ]}))}/>
      <Pagination resize base={path} state={retained} page={page}/>
    </section>
    {write&&(mode==="new"&&page.configurations.length>0||mode==="edit"&&row)&&<TaxonomyDrawer
      title={row?"Editează compatibilitate":"Adaugă compatibilitate"} returnTo={back} editable stickyActions>
      <MutationForm title="Salvează" heading={false} className="vehicle-fitment-form"
        action={saveFitment.bind(null,id,back,row?{id:row.id,revision:row.revision}:null,false)}>
        <FitmentFields modelId={id} configurations={page.configurations} row={row} site={site}/>
      </MutationForm>
    </TaxonomyDrawer>}
    {row&&!(mode==="edit"&&write)&&<TaxonomyDrawer title="Detalii compatibilitate" returnTo={back}>
      <div className="showroom-panel">
        <FitmentIdentity item={row} site={site} metadata/>
        <Statuses row={row}/>
        <ValueList fields={[
          ["Origine",fitmentOrigins[row.origin]],["Aplicabilitate",<Applicability key="scope" row={row}/>],
          ["Configurații acoperite",row.configurations.map(config=>config.name+" · "+config.year).join(", ")],
          ["Sursă",fitmentSources[row.evidenceType]],["Dovadă",row.evidence],["Dovadă contradictorie",row.conflictEvidence],
          ["Versiune document",row.documentId?<Link key="proof" href={"/operatiuni/documente/"+row.documentId}>{row.documentTitle}</Link>:null],
          ["Pagina",row.documentPage],["Referință OEM",row.oemReference],["Montaj",row.conditions],["Excluderi",row.exclusions],
          ["Componente necesare",row.requiredComponents.map(item=>item.label).join(", ")||null],
          ["Note interne",row.notes],["Ultima înregistrare",row.reviewer?row.reviewer+" · "+(row.reviewedAt?dateTime(row.reviewedAt):"—"):null],
          ["Rezultatul verificării",row.reviewReason],
        ]}/>
        <div className="showroom-actions">
          <ActionLink href={"/operatiuni/produse/"+row.productId+"?tab=compatibilitate"}>Deschide fișa produsului</ActionLink>
          {write&&<ActionLink href={action(row.id,"edit")}>Editează</ActionLink>}
        </div>
        {write&&row.verification==="pending"&&(!row.demo||row.demoReview)&&<MutationForm title={row.demo?"Simulează verificarea":"Înregistrează verificarea"}
          action={saveFitment.bind(null,id,back,{id:row.id,revision:row.revision},true)}>
          <label>Rezultat<select name="review" defaultValue="" required><option value="" disabled>Alege rezultatul</option>
            <option value="verified">{row.demo?"Confirmă în simulare":"Confirmă dovada"}</option><option value="rejected">{row.demo?"Respinge în simulare":"Respinge dovada"}</option></select></label>
          <Field name="reason" label="Motivul verificării" max={400}/>
        </MutationForm>}
      </div>
    </TaxonomyDrawer>}
  </div>;

}
