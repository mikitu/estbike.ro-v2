import { registerCounts } from "../../lib/register-counts";
import Link from "next/link";
import { Download,ExternalLink,Eye,FileText,Pencil,Plus,Tag } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError } from "../../../../packages/api-client";
import type { components } from "../../../../packages/contracts/api";
import { ActionLink,IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import type { CatalogueOption } from "../../components/catalogue-combobox";
import { DataTable,DetailTabs,Feedback,PageHeader,Pagination,ValueList } from "../../components/management";
import { MutationForm } from "../../components/mutation-form";
import { Field,SelectField,TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop,Summary,type Context } from "./directory";
import { FormGroup } from "./forms";
import { RegistryFilterBar } from "../../components/registry-filter-bar";
import { Applicability,DocumentFile,applicabilityLabels } from "./library-controls";
import { libraryCommand } from "./library-actions";
import { documentLabels,keys,link,money,routes,universeLabels } from "./model";

type Doc=components["schemas"]["ShowroomDocument"];
type Oem=components["schemas"]["ShowroomOem"];
type Kind="oem"|"documents";
type Command=Parameters<typeof libraryCommand>[1];
type Tab=readonly [string,string];
const docStates={draft:"Ciornă",review:"În verificare",published:"Publicat",archived:"Arhivat"} as const;
const oemStates={draft:"Ciornă",review:"În verificare",verified:"Verificată",conflict:"Conflict",rejected:"Respinsă",archived:"Arhivată",legacy:"Asociere anterioară"} as const;
const verdicts={compatible:"Compatibil",incompatible:"Incompatibil",unknown:"Necunoscut"} as const;
const sources={catalogue:"Catalog producător",fiche:"Fișă de piese",bulletin:"Buletin tehnic",installation:"Instrucțiuni de montaj",
  distributor:"Distribuitor",inspection:"Inspecție tehnică",other:"Altă sursă"} as const;
const paths={oem:"/operatiuni/oem",documents:"/operatiuni/documente"};
const tabSets:Record<Kind,readonly Tab[]>={
  oem:[["","Asocieri OEM"],["explorer","Explorer vehicule"],["referinte","Referințe OEM"],["verificare","Verificare și conflicte"],["importuri","Importuri OEM"]],
  documents:[["","Bibliotecă documente"],["asocieri","Asocieri vehicule"],["dovezi","Dovezi și referințe"],["versiuni","Versiuni și istoric"],["importuri","Importuri"]],
};
function status(key:string,text:string) {
  return <span className="status" data-status={["published","verified"].includes(key)?"completed":key==="archived"?"cancelled":key==="draft"?"draft":"waiting"}>{text}</span>;
}
function LibraryForm({kind,verb,id,tab="",revision,title,confirmation,children}:{
  kind:Kind;verb:Command;id?:string;tab?:string;revision?:number;title:string;confirmation?:string;children:ReactNode;
}) {
  return <MutationForm title={title} action={libraryCommand.bind(null,kind,verb,id,tab)} confirmation={confirmation}>
    {revision&&<input type="hidden" name="revision" value={revision}/>}
    {children}
  </MutationForm>;
}
function Panel({title,children}:{title:string;children:ReactNode}) {
  return <section className="table-card showroom-panel"><h2>{title}</h2>{children}</section>;
}
function Tabs({path,items,tab,state}:{path:string;items:readonly Tab[];tab:string;state?:Record<string,string|undefined>}) {
  return <DetailTabs className="taxonomy-tabs showroom-tabs" label="Spații Showroom" items={items} selected={tab}
    href={id=>link(path,{...state,tab:id})}/>;
}
function DocumentFields({record,create=false,version=false,allowAccessory=true,initial}:{
  record?:Doc;create?:boolean;version?:boolean;allowAccessory?:boolean;initial?:Parameters<typeof Applicability>[0]["initial"];
}) {
  return <>
    {version&&<input type="hidden" name="supersedesId" value={record?.id}/>}
    {create&&!version&&<FormGroup title="Aplicabilitate"><Applicability optional accessory={allowAccessory} initial={initial}/></FormGroup>}
    <FormGroup title="Identitatea documentului">
    <Field name="title" label="Titlu document" max={120} value={record?.title}/>
    <SelectField name="type" label="Tip document" options={keys(documentLabels)} labels={documentLabels} value={record?.type}/>
    <Field name="reference" label="Referință producător / cod document" max={120} value={record?.reference??undefined} optional/>
    <TextField name="description" label="Descriere" value={record?.description} optional/>
    </FormGroup><FormGroup title="Versiune și proveniență">
    <Field name="language" label="Limba documentului" max={20} value={record?.language} optional/>
    <Field name="originalDate" label="Data originală" type="date" value={record?.originalDate??undefined} optional/>
    <Field name="versionLabel" label="Referință versiune" max={80} value={version?undefined:record?.versionLabel} optional/>
    <Field name="provenance" label="Proveniență" max={400} value={record?.provenance} optional/>
    </FormGroup><FormGroup title="Sursă și acces">
    <SelectField name="visibility" label="Clasificare acces" options={["internal","public"]} labels={{internal:"Intern",public:"Publicabil"}}
      value={record?.visibility??"internal"}/>
    <Field name="rightsReference" label="Dovada dreptului de distribuție" max={250} value={record?.rightsReference} optional/>
    <Field name="url" label="Adresă HTTPS (opțional)" type="url" max={1500} value={version?undefined:record?.externalUrl??undefined} optional/>
    {create&&<p className="taxonomy-soft">Pentru un fișier, lasă adresa goală și încarcă-l după salvarea ciornei.</p>}
    </FormGroup>
  </>;
}
function OemFields({record,variant,version=false}:{record?:Oem;variant?:CatalogueOption;version?:boolean}) {
  return <>
    {(version||record?.supersedesId)&&<input type="hidden" name="supersedesId" value={version?record?.id:record?.supersedesId??""}/>}
    <FormGroup title="Asociere canonică">
    <CataloguePicker combobox showroom={{usage:"associate"}} kind="vehicle" name="variantId" label="Configurație vehicul" selected={record?
      {id:record.variantId,label:[record.manufacturer,record.model,record.variant,String(record.modelYear)].join(" · ")}:variant}/>
    <CataloguePicker combobox kind="sku" name="productVariantId" label="Variantă accesoriu" selected={record?
      {id:record.productVariantId,label:record.product+" · "+record.sku}:undefined}/>
    <Field name="title" label="Denumirea asocierii" max={120} value={record?.title}/>
    <Field name="reference" label="Referință OEM" max={120} value={record?.reference??undefined}/>
    </FormGroup><FormGroup title="Dovadă și condiții">
    <SelectField name="verdict" label="Verdict propus" options={keys(verdicts)} labels={verdicts} value={record?.verdict??"unknown"}/>
    <SelectField name="sourceType" label="Tipul dovezii" options={keys(sources)} labels={sources} value={record?.sourceType??undefined}/>
    <Field name="evidence" label="Sursă / dovadă" max={120} value={record?.evidence}/>
    <Field name="locator" label="Pagină, secțiune sau reper" max={250} value={record?.locator??undefined} optional/>
    <CataloguePicker combobox kind="showroomDocument" name="documentId" label="Versiune document (opțional)" selected={record?.documentId?
      {id:record.documentId,label:"Dovada asociată"}:undefined} required={false}/>
    <TextField name="conditions" label="Condiții sau excluderi documentate" max={1000} value={record?.conditions??undefined} optional/>
    </FormGroup>
  </>;
}
const importHeaders={
  documents:"title,type,reference,url,visibility,provenance,target,target_id",
  oem:"vehicle_variant_id,product_variant_id,title,oem_reference,evidence,source_type,verdict,conditions,evidence_document_id",
};
async function Imports({kind,query,api}:Context&{kind:Kind}) {
  const path=paths[kind],state={tab:"importuri"},page=await api.get("/v1/staff/showroom-imports/{kind}",{params:{kind},query:pageQuery(query.offset,query.limit)});
  const lot=reference(query.lot);
  const current=lot?await api.get("/v1/staff/showroom-imports/{kind}/{id}",{params:{kind,id:lot}})
    .catch(error=>{if(error instanceof ApiError&&error.status===404)return undefined;throw error;}):undefined;
  return <>
    <Panel title="Loturi de import"><p>Importă un CSV de maximum 150 de rânduri. Loturile aplicate creează ciorne.</p>
      <DataTable columns={["Sursă","Creat","Rânduri","Erori","Aplicat","Acțiuni"]} rows={page.items.map(item=>({key:item.id,cells:[
        item.source,dateTime(item.recordedAt),item.items.length,item.items.filter(row=>!row.valid).length,item.appliedAt?dateTime(item.appliedAt):"În revizuire",
        <ActionLink key="open" href={link(path,{...state,lot:item.id,limit:String(page.limit),offset:String(page.offset)})}>Vezi lotul</ActionLink>,
      ]}))}/><Pagination resize base={path} state={state} page={page}/>
    </Panel>
    <LibraryForm kind={kind} verb="import" title="Pregătește importul">
      <a className="km0-action" href={"data:text/csv;charset=utf-8,"+encodeURIComponent(importHeaders[kind]+"\n")}
        download={"showroom-"+kind+".csv"}><Download size={16}/> Descarcă șablonul CSV</a>
      <Field name="source" label="Sursă / proveniență" max={120}/>
      <label>Fișier CSV<input name="csvFile" type="file" accept=".csv,text/csv" required/></label>
      <p>Maximum 150 de rânduri și 80 KB. Folosește identificatori canonici sau referințe unice. Aplicarea creează ciorne.</p>
    </LibraryForm>
    {lot&&!current&&<Feedback title="Lot indisponibil">Deschide un lot din istoricul importurilor.</Feedback>}
    {current&&<TaxonomyDrawer title="Previzualizare lot" returnTo={link(path,{...state,limit:String(page.limit),offset:String(page.offset)})}>
      <ValueList fields={[["Sursă",current.source],["Creat",dateTime(current.recordedAt)],["Ciorne create",current.applied??"În așteptare"]]}/>
      <DataTable columns={["Rând","Titlu","Referință","Stare"]} rows={current.items.map(item=>({key:String(item.line),cells:[
        item.line,typeof item.data.title==="string"?item.data.title:"—",typeof item.data.reference==="string"?item.data.reference:"—",
        item.valid?"Validat":item.message??"Invalid",
      ]}))}/>
      {!current.appliedAt&&current.items.every(row=>row.valid)&&<LibraryForm kind={kind} id={current.id} verb="apply" title="Aplică lotul ca ciorne"
        confirmation="Confirmi aplicarea tranzacțională a lotului?"><span>{current.items.length} înregistrări validate</span></LibraryForm>}
    </TaxonomyDrawer>}
  </>;
}
export async function Library({id,kind,api,principal,query}:Context&{kind:Kind;id?:string}) {
  const path=paths[kind],oem=kind==="oem";
  const write=hasAllPermissions(principal,oem?["vehicles.manage","products.manage"]:["vehicles.manage"]);
  const allowedTabs=tabSets[kind].filter(([key])=>key!=="importuri"||write);
  const tab=allowedTabs.some(([key])=>key===query.tab)?query.tab!:"";
  const key=reference(id);
  if(id&&id!=="nou"){
    try {
      if(key)return await (oem?OemDetail({api,principal,query,id:key,write}):DocumentDetail({api,principal,query,id:key,write}));
    } catch(error) { if(!(error instanceof ApiError)||error.status!==404)throw error; }
    return <Feedback title="Înregistrare indisponibilă"><ActionLink href={path}>Înapoi la registru</ActionLink></Feedback>;
  }
  const manufacturerId=reference(query.manufacturerId),modelId=reference(query.modelId),variantId=reference(query.variantId);
  const universe=keys(universeLabels).find(key=>key===query.universe),search={...pageQuery(query.offset,query.limit),
    q:query.q?.slice(0,120),manufacturerId,modelId,variantId,universe};
  const verdict=keys(verdicts).find(key=>key===query.verdict);
  const year=query.year&&/^\d{4}$/.test(query.year)?query.year:undefined;
  const selectedManufacturer=manufacturerId&&hasAllPermissions(principal,["manufacturers.read"])?(await api.get("/v1/staff/showroom-manager/options/{kind}",{
    params:{kind:"manufacturers"},query:{selectedId:manufacturerId,limit:1},
  })).selected??undefined:undefined;
  const state={tab,q:search.q,manufacturerId,modelId,variantId,universe,status:query.status,type:query.type,visibility:query.visibility,
    verdict,year,productId:reference(query.productId)};
  const icon=oem?<Tag size={24}/>:<FileText size={24}/>;
  const heading=oem?"Accesorii OEM":"Documente",newTitle=oem?"Asociere OEM nouă":"Document nou";
  const newHref=link(path,{...state,nou:"1"});
  const newAction=write&&tab!=="importuri"?<><ActionLink href={link(path,{tab:"importuri"})}><Download size={16}/> Import CSV</ActionLink>
    <ActionLink primary href={newHref}><Plus size={17}/>{newTitle}</ActionLink></>:undefined;
  let content:ReactNode;
  if (tab==="importuri") content=await Imports({kind,api,principal,query});
  else if (oem) {
    const statusFilter=keys(oemStates).find(key=>key===query.status);
    const view=tab==="explorer"?"verified":tab==="verificare"?"review":tab==="referinte"?"references":"registry";
    const page=await api.get("/v1/staff/showroom-oem",{query:{...search,status:view==="verified"?undefined:statusFilter,
      productId:state.productId,year,verdict,view}});
    const s=page.summary;
    const selected=variantId?await api.get("/v1/staff/showroom-manager/configurations/{id}",{params:{id:variantId}}).catch(()=>undefined):undefined;
    content=<>
      <Summary items={[["Accesorii OEM",s.total],["Asocieri verificate",s.verified],["În verificare sau conflict",s.review],["Modele acoperite",s.models],["Compatibilități în motor",s.fitment]]}/>
      {tab==="explorer"&&<Panel title="Alege vehiculul"><form method="get" action={path} className="query-tools">
        <input type="hidden" name="tab" value={tab}/>
        <CataloguePicker combobox showroom={{usage:"browse"}} kind="vehicle" name="variantId" label="Configurație vehicul" selected={selected?{id:selected.id,label:[selected.manufacturer,selected.model,selected.label,selected.modelYear].join(" · ")}:undefined}/>
        <button type="submit" className="action-button">Caută asocieri verificate</button>
      </form></Panel>}
      {!(tab==="explorer"&&!selected)&&<section className="table-card showroom-table-card">
        <LibraryFilters page={page} kind={kind} path={path} state={state} limit={page.limit} total={page.total} selectedManufacturer={selectedManufacturer}
          manufacturers={hasAllPermissions(principal,["manufacturers.read"])}
          options={view==="review"?{review:oemStates.review,conflict:oemStates.conflict}:view==="verified"?{}:oemStates}/>
        <DataTable columns={tab==="referinte"?["Referință OEM","Accesoriu","Producător","Configurație","Dovadă","Stare","Acțiuni"]:
          view==="review"?["Accesoriu OEM","Referință OEM","Configurație","Verdict propus","Motorul de compatibilitate","Stare","Acțiuni"]:
          ["Accesoriu OEM","Referință OEM","Producător","Configurație","Preț","Disponibil","Stare","Acțiuni"]} rows={page.items.map(item=>({
          key:item.id,cells:tab==="referinte"?[item.reference??"—",item.product,item.manufacturer,item.model+" · "+item.modelYear,item.evidence,status(item.status,oemStates[item.status]),oemActions(item,write)]:
            view==="review"?[item.title,item.reference,item.model+" · "+item.variant,item.verdict?verdicts[item.verdict]:"—",
              item.engineVerdict?verdicts[item.engineVerdict as keyof typeof verdicts]??item.engineVerdict:"Fără regulă",
              status(item.status,oemStates[item.status]),oemActions(item,write)]:
            [<Link className="showroom-identity-link" key="name" href={path+"/"+item.id}>{item.title}</Link>,item.reference??"—",item.manufacturer,
              item.model+" · "+item.variant+" · "+item.modelYear,money(item.amountMinor,item.currency)??"—",item.availableQuantity??"Necunoscut",
              status(item.status,oemStates[item.status]),oemActions(item,write)],
        }))} emptyTitle={tab==="explorer"?"Nicio asociere verificată pentru configurație":tab==="verificare"?"Nicio asociere de verificat":
          tab==="referinte"?"Nicio referință OEM":"Nicio asociere OEM"} emptyHint={view==="registry"?"Adaugă o asociere numai dacă ai o referință și o dovadă reale.":undefined}/>
        <Pagination resize base={path} page={page} state={{...state,year:query.year,productId:query.productId}}/>
      </section>}
      {(query.nou==="1"||id==="nou")&&write&&<TaxonomyDrawer title={newTitle} returnTo={link(path,state)} editable stickyActions>
        <LibraryForm kind={kind} verb="create" title="Salvează ciorna OEM"><OemFields variant={selected?{
          id:selected.id,label:selected.model+" · "+selected.label,reason:selected.isDemo?"demo":selected.status==="archived"?"archived":null,
        }:undefined}/></LibraryForm>
      </TaxonomyDrawer>}
    </>;
  } else {
    const docType=keys(documentLabels).find(item=>item===query.type),docStatus=keys(docStates).find(item=>item===query.status);
    const visibility=query.visibility==="public"||query.visibility==="internal"?query.visibility:undefined;
    const view=tab==="asocieri"?"associations":tab==="dovezi"?"evidence":tab==="versiuni"?"versions":"library";
    const page=await api.get("/v1/staff/showroom-documents",{query:{...search,type:docType,status:docStatus,visibility,view,
      sort:query.sort==="type"||query.sort==="updated"?query.sort:undefined}});
    const s=page.summary;
    const sortState={...state,sort:query.sort};
    const rows=page.items;
    let initial:Parameters<typeof Applicability>[0]["initial"];
    if (write&&query.nou==="1") {
      const selectedId=variantId??modelId??(hasAllPermissions(principal,["manufacturers.read"])?manufacturerId:undefined);
      const kind=variantId?"configuration":modelId?"model":"manufacturer";
      if (selectedId) {
        const registers={configuration:"configurations",model:"models",manufacturer:"manufacturers"} as const;
        const {selected}=await api.get("/v1/staff/showroom-manager/options/{kind}",{
          params:{kind:registers[kind]},query:{selectedId,usage:"associate",limit:1},
        });
        if(selected)initial={kind,...selected};
      }
    }
    content=<>
      <Summary items={[["Total documente",s.total],["Publicate",s.published],["În lucru",s.draft],["Folosite ca dovadă",s.evidence],["Ghiduri și manuale",s.manuals]]}/>
      <section className="table-card showroom-table-card">
        <LibraryFilters page={page} kind={kind} path={path} state={sortState} limit={page.limit} total={page.total} options={docStates}
          selectedManufacturer={selectedManufacturer} manufacturers={hasAllPermissions(principal,["manufacturers.read"])}/>
        <DataTable columns={["Document","Aplicabilitate","Tip","Referință",view==="versions"?"Versiune":view==="evidence"?"Asocieri cu dovadă":"Publicare","Actualizat","Acțiuni"]} rows={rows.map(item=>({
          key:item.id,cells:[
            <Link className="showroom-identity-link" key="name" href={path+"/"+item.id}>{item.title}</Link>,
            item.applicabilityLabel||(item.associationCount?item.associationCount+" asocieri":"General"),
            documentLabels[item.type],item.reference??"—",view==="versions"?item.versionLabel||"Fără etichetă":
              view==="evidence"?item.evidenceCount:status(item.status,docStates[item.status]),item.updatedAt?dateTime(item.updatedAt):"—",
            <div className="showroom-actions" key="actions">
              <IconAction label="Vezi documentul" href={path+"/"+item.id+link("",{tab:tab==="dovezi"?"dovezi":tab==="asocieri"?"asocieri":tab==="versiuni"?"versiuni":undefined})}><Eye size={16}/></IconAction>
              {write&&!item.sealed&&!item.supersededAt&&item.status!=="archived"&&<IconAction label="Editează documentul" href={path+"/"+item.id+"?edit=1"}><Pencil size={16}/></IconAction>}
              <FileActions item={item} compact/>
            </div>,
          ],
        }))} emptyTitle={view==="versions"?"Nicio versiune disponibilă":view==="evidence"?"Niciun document folosit ca dovadă":
          view==="associations"?"Nicio aplicabilitate înregistrată":"Niciun document"} emptyHint={view==="library"?"Înregistrează un document sau un link oficial HTTPS.":undefined}/>
        <Pagination resize base={path} page={page} state={sortState}/>
      </section>
      {(query.nou==="1"||id==="nou")&&write&&<TaxonomyDrawer title={newTitle} returnTo={link(path,state)} editable stickyActions>
        <LibraryForm kind={kind} verb="create" title="Salvează documentul"><DocumentFields create initial={initial} allowAccessory={hasAllPermissions(principal,["products.read"])}/></LibraryForm>
      </TaxonomyDrawer>}
    </>;
  }
  return <div className="taxonomy showroom-workspace operation-stack">
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Showroom / {heading}</nav>
    <PageHeader title={heading} description={oem?"Gestionează accesoriile OEM, dovezile și compatibilitatea pe configurații canonice.":
      "Gestionează documentația producătorilor, vehiculelor și accesoriilor OEM."} icon={icon} actions={newAction}/>
    {query.salvat==="1"&&<p role="status" className="notice">Modificarea a fost salvată.</p>}
    <Tabs path={path} items={allowedTabs} tab={tab} state={{manufacturerId,modelId,variantId}}/>{content}
  </div>;
}
function LibraryFilters({page,kind,path,state,limit,total,options,manufacturers,selectedManufacturer}:{
  page:object;kind:Kind;path:string;state:Record<string,string|undefined>;limit:number;total:number;options:Record<string,string>;
  manufacturers:boolean;selectedManufacturer?:CatalogueOption;
}) {
  const values:Record<string,string|undefined>={q:state.q,manufacturerId:selectedManufacturer?.label,
    universe:state.universe&&universeLabels[state.universe as keyof typeof universeLabels],status:state.status&&options[state.status],
    verdict:state.verdict&&verdicts[state.verdict as keyof typeof verdicts],year:state.year,
    type:state.type&&documentLabels[state.type as keyof typeof documentLabels],visibility:state.visibility==="public"?"Publicabil":state.visibility==="internal"?"Intern":undefined};
  const active=Object.entries(values).flatMap(([key,label])=>label?[{
    key,label,href:link(path,{...state,[key]:undefined,limit:String(limit)}),advanced:["verdict","year","type","visibility"].includes(key),
  }]:[]);
  const contextKeys=["tab","modelId","variantId","productId",...(!manufacturers?["manufacturerId"]:[])];
  return <RegistryFilterBar counts={registerCounts(page,"status manufacturerId universe verdict type visibility")} path={path} label="Filtre registru" total={total} active={active}
    resetHref={link(path,{...Object.fromEntries(contextKeys.map(key=>[key,state[key]])),limit:String(limit)})}
    context={<>{contextKeys.map(name=>state[name]&&<input key={name} name={name} type="hidden" value={state[name]}/>)}<input name="limit" type="hidden" value={limit}/></>}
    search={<SearchInput label={kind==="oem"?"Caută accesorii OEM":"Caută documente"} name="q" maxLength={120} defaultValue={state.q} placeholder="Caută titlu, referință sau model…"/>}
    sort={kind==="documents"?<Drop name="sort" label="Sortare" title="După titlu" current={state.sort} options={{updated:"Ultima modificare",type:"Tip document"}}/>:undefined}
    advanced={kind==="oem"?<>
      <Drop name="verdict" label="Verdict propus" title="Toate verdictele" current={state.verdict} options={verdicts}/>
      <label>An model<input name="year" type="number" min={1880} max={2200} defaultValue={state.year} placeholder="Toți anii"/></label>
    </>:<>
      <Drop name="type" label="Tip document" title="Toate tipurile" current={state.type} options={documentLabels}/>
      <Drop name="visibility" label="Acces" title="Orice acces" current={state.visibility} options={{public:"Publicabil",internal:"Intern"}}/>
    </>}>
    <Drop name="universe" label="Univers" title="Toate universurile" current={state.universe} options={universeLabels}/>
    {Object.keys(options).length>0&&<Drop name="status" label="Stare" title="Toate stările" current={state.status} options={options}/>}
    {manufacturers&&<CataloguePicker key={selectedManufacturer?.id} combobox applyOnSelection showroom={{usage:"browse"}} kind="manufacturer"
      name="manufacturerId" label="Producător" selected={selectedManufacturer} required={false}/>}
  </RegistryFilterBar>;
}
function FileActions({item,compact=false}:{item:Doc;compact?:boolean}) {
  if (!item.sourceAvailable) return null;
  const href=item.externalUrl??"/showroom-media/"+item.id;
  return <>
    <a className={compact?"km0-action km0-icon-action":"km0-action"} href={href} aria-label="Deschide sursa"
      title="Deschide sursa" target="_blank" rel="noreferrer"><ExternalLink size={16}/>{!compact&&"Deschide sursa"}</a>
    {item.hasStoredFile&&<a className={compact?"km0-action km0-icon-action":"km0-action"} href={"/showroom-media/"+item.id+"?download=1"} aria-label="Descarcă documentul"
      title="Descarcă documentul"><Download size={16}/>{!compact&&"Descarcă"}</a>}
  </>;
}
function oemActions(item:Oem,write:boolean) {
  return <div className="showroom-actions">
    <IconAction href={paths.oem+"/"+item.id} label="Vezi asocierea"><Eye size={16}/></IconAction>
    {write&&!["verified","archived"].includes(item.status)&&<IconAction href={paths.oem+"/"+item.id+"?edit=1"} label="Editează asocierea"><Pencil size={16}/></IconAction>}
  </div>;
}
async function DocumentDetail({api,query,principal,id,write}:Context&{id:string;write:boolean}) {
  const base=paths.documents+"/"+id,item=await api.get("/v1/staff/showroom-documents/{id}",{params:{id}});
  const audit=hasAllPermissions(principal,["staff.audit.read"]),tabs:Tab[]=[["","Prezentare"],["asocieri","Asocieri vehicule"],["dovezi","Dovezi și referințe"],
    ["versiuni","Versiuni"],...(audit?[["audit","Istoric și audit"] as const]:[])];
  const editable=write&&!item.sealed&&!item.supersededAt&&item.status!=="archived";
  const tab=tabs.some(([key])=>key===query.tab)?query.tab!:"",editing=editable&&query.edit==="1",
    addingVersion=write&&query.version==="1"&&!item.supersededAt;
  const p=pageQuery(query.offset,query.limit);
  let body:ReactNode;
  if (tab==="asocieri") {
    const page=await api.get("/v1/staff/showroom-documents/{id}/associations",{params:{id},query:p});
    body=<Panel title="Aplicabilitate"><DataTable columns={["Tip","Entitate","An model","Notă","Acțiuni"]} rows={page.items.map(row=>({key:row.id,cells:[
      applicabilityLabels[row.target],row.label,row.year??"—",row.note,editable?<LibraryForm key="remove" kind="documents" verb="association" id={id} tab={tab}
        revision={item.revision} title="Retrage asocierea" confirmation="Confirmi retragerea asocierii?">
        <input type="hidden" name="target" value={row.target}/><input type="hidden" name="targetId" value={row.targetId}/><input type="hidden" name="removeId" value={row.id}/>
      </LibraryForm>:"—",
    ]}))}/><Pagination resize base={base} state={{tab}} page={page}/>
    {editable&&<LibraryForm kind="documents" id={id} verb="association" tab={tab} revision={item.revision} title="Adaugă aplicabilitate">
      <Applicability accessory={hasAllPermissions(principal,["products.read"])}/>
    </LibraryForm>}</Panel>;
  } else if (tab==="versiuni") {
    const page=await api.get("/v1/staff/showroom-documents/{id}/versions",{params:{id},query:p});
    body=<Panel title="Istoricul versiunilor"><DataTable columns={["Document","Versiune","Acces","Publicare","Sursă"]} rows={page.items.map(row=>({key:row.id,cells:[
      <ActionLink key="doc" href={paths.documents+"/"+row.id}>{row.title}</ActionLink>,row.versionLabel||"—",
      row.visibility==="internal"?"Intern":"Publicabil",row.supersededAt?"Înlocuită":docStates[row.status],<FileActions key="file" item={row} compact/>,
    ]}))}/><Pagination resize base={base} state={{tab}} page={page}/>
    {write&&!item.supersededAt&&<ActionLink href={link(base,{tab,version:"1"})}>Versiune nouă</ActionLink>}</Panel>;
  } else if (tab==="dovezi") body=<Panel title="Dovezi și proveniență"><ValueList fields={[
    ["Sursă",item.provenance],["Distribuție",item.rightsReference],["Referință",item.reference],["Asocieri OEM ca dovadă",item.evidenceCount],
  ]}/><FileActions item={item}/></Panel>;
  else if (tab==="audit") body=await LibraryAudit({api,query,kind:"documents",id});
  else body=<>
    <Panel title="Informații document"><ValueList fields={[["Tip",documentLabels[item.type]],["Referință",item.reference],["Limba",item.language],
      ["Data originală",item.originalDate],["Versiune",item.versionLabel],["Acces",item.visibility==="internal"?"Intern":"Publicabil"],["Descriere",item.description]]}/>
      <div className="showroom-actions"><FileActions item={item}/></div>
      {item.hasStoredFile&&<iframe className="showroom-document-preview" title={"Previzualizare "+item.title} src={"/showroom-media/"+id}/>}
      {editable&&!item.sourceAvailable&&<DocumentFile id={id} revision={item.revision}/>}
    </Panel>
    {write&&<Panel title="Publicare">
      <ValueList fields={[["Stare",status(item.status,docStates[item.status])],
        ["Pregătire",item.visibility==="public"&&item.rightsReference&&item.sourceAvailable?"Sursă și drepturi consemnate":"Verifică sursa, clasificarea și drepturile de distribuție"]]}/>
      <div className="showroom-panels">
        {item.status!=="published"&&item.status!=="archived"&&item.visibility==="public"&&Boolean(item.rightsReference)&&item.sourceAvailable&&!item.supersededAt&&
          hasAllPermissions(principal,["vehicles.publish"])&&<DocumentTransition item={item} next="published" label="Publică documentul"/>}
        {item.status==="draft"&&<DocumentTransition item={item} next="review" label="Trimite la verificare"/>}
        {item.status!=="draft"&&<DocumentTransition item={item} next="draft" label={item.status==="archived"?"Restaurează ca ciornă":"Revino la ciornă"}/>}
        {item.status!=="archived"&&<DocumentTransition item={item} next="archived" label="Arhivează documentul"/>}
      </div>
    </Panel>}
  </>;
  return <div className="taxonomy showroom-workspace operation-stack">
    <ActionLink href={paths.documents}>Înapoi la documente</ActionLink>
    <PageHeader title={item.title} description={documentLabels[item.type]+" · "+(item.reference??"Referință nespecificată")} icon={<FileText size={23}/>}
      actions={editable?<ActionLink href={link(base,{tab,edit:"1"})}>Editează</ActionLink>:undefined}/>
    {item.sealed&&<p className="showroom-readonly">Versiune publicată. Creează o versiune nouă pentru modificări.</p>}
    <Tabs path={base} items={tabs} tab={tab}/>
    {query.salvat==="1"&&<p role="status" className="notice">Modificarea a fost salvată.</p>}{body}
    {(editing||addingVersion)&&<TaxonomyDrawer title={addingVersion?"Versiune nouă":"Editează documentul"} returnTo={link(base,{tab})} editable stickyActions>
      <LibraryForm kind="documents" verb={addingVersion?"create":"edit"} id={id} revision={item.revision} title="Salvează documentul" tab={tab}>
        <DocumentFields record={item} version={addingVersion}/>
      </LibraryForm>
    </TaxonomyDrawer>}
  </div>;
}
function DocumentTransition({item,next,label}:{item:Doc;next:keyof typeof docStates;label:string}) {
  return <LibraryForm kind="documents" verb="state" id={item.id} revision={item.revision} title={label}
    confirmation="Confirmi schimbarea stării documentului?"><input name="status" type="hidden" value={next}/></LibraryForm>;
}
async function OemDetail({api,principal,query,id,write}:Context&{id:string;write:boolean}) {
  const item=await api.get("/v1/staff/showroom-oem/{id}",{params:{id}}),base=paths.oem+"/"+id;
  const audit=hasAllPermissions(principal,["staff.audit.read"]),review=hasAllPermissions(principal,["compatibility.review"]);
  const showAudit=query.tab==="audit"&&audit,canEdit=write&&!["verified","archived"].includes(item.status);
  const editing=canEdit&&query.edit==="1",version=write&&item.status==="verified"&&query.version==="1";
  const states:Record<string,readonly Tab[]>={legacy:[["archived","Arhivează"]],draft:[["review","Trimite la verificare"],["archived","Arhivează"]],
    review:[...(review?[["verified","Verifică"],["rejected","Respinge"],["conflict","Marchează conflict"]]:[]) as Tab[],["draft","Cere completări"]],
    conflict:[["review","Retrimite la verificare"]],verified:[...(hasAllPermissions(principal,["vehicles.publish"])?[item.publicSince?["withdraw","Retrage din WEB"]:["publish","Publică în WEB"]]:[]) as Tab[],["archived","Arhivează"]],rejected:[["draft","Redeschide"]]};
  return <div className="taxonomy showroom-workspace operation-stack">
    <ActionLink href={paths.oem}>Înapoi la asocieri OEM</ActionLink>
    <PageHeader title={item.title} description={[item.manufacturer,item.model,item.variant,item.modelYear].join(" · ")} icon={<Tag size={23}/>}
      actions={canEdit?<ActionLink href={link(base,{edit:"1"})}>Editează asocierea</ActionLink>:write&&item.status==="verified"?
        <ActionLink href={link(base,{version:"1"})}>Revizie nouă</ActionLink>:undefined}/>
    {audit&&<Tabs path={base} items={[["","Asociere"],["audit","Istoric și audit"]]} tab={showAudit?"audit":""}/>}
    {query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}
    {showAudit?await LibraryAudit({api,query,id,kind:"oem"}):<>
      <div className="showroom-panels"><Panel title="Asociere canonică"><ValueList fields={[
        ["Accesoriu",<ActionLink key="product" href={"/operatiuni/produse/"+item.productId}>{item.product}</ActionLink>],["SKU",item.sku],
        ["Categorie",item.category],["Publicare WEB",item.publicSince?dateTime(item.publicSince):"Nepublicată"],["Referință OEM",item.reference],["Configurație",<ActionLink key="variant" href={routes.configurations+"/"+item.variantId}>{item.variant}</ActionLink>],
        ["Generație / an model",[item.generation,item.modelYear].filter(Boolean).join(" · ")],["Verdict propus",item.verdict?verdicts[item.verdict]:"—"],
        ["Motor de compatibilitate",item.engineVerdict?verdicts[item.engineVerdict as keyof typeof verdicts]:"Fără regulă aplicată"],["Condiții",item.conditions],
        ...(hasAllPermissions(principal,["compatibility.review"])?[["Registru",<ActionLink key="fitment" href={link(routes.models+"/"+item.modelId,{
          tab:"compatibilitate",configurationId:item.variantId,q:item.sku,
        })}>Vezi compatibilitățile configurației</ActionLink>] as const]:[]),
      ]}/></Panel><Panel title="Dovadă și verificare"><ValueList fields={[
        ["Stare",status(item.status,oemStates[item.status])],["Tip sursă",item.sourceType?sources[item.sourceType]:null],
        ["Dovadă",item.evidence],["Reper",item.locator],["Motiv",item.reason],["Operator",item.reviewer],["Verificat",item.reviewedAt?dateTime(item.reviewedAt):null],
        ["Document",item.documentId?<ActionLink key="document" href={paths.documents+"/"+item.documentId}>Deschide versiunea dovezii</ActionLink>:null],
      ]}/></Panel></div>
      {write&&Boolean(states[item.status]?.length)&&<Panel title="Revizuire">
        <div className="showroom-panels">{states[item.status].map(([value,label])=><LibraryForm key={value} kind="oem" verb="state"
          id={id} revision={item.revision} title={label} confirmation="Confirmi schimbarea stării asocierii?">
          <input name="status" type="hidden" value={value}/><Field name="reason" label="Motivul deciziei" max={400}/>
        </LibraryForm>)}</div>
      </Panel>}
    </>}
    {(editing||version)&&<TaxonomyDrawer title={version?"Revizie OEM nouă":"Editează asocierea OEM"} returnTo={base} editable stickyActions>
      <LibraryForm kind="oem" verb={version?"create":"edit"} id={id} revision={item.revision} title="Salvează asocierea"><OemFields record={item} version={version}/></LibraryForm>
    </TaxonomyDrawer>}
  </div>;
}
async function LibraryAudit({api,query,kind,id}:Pick<Context,"api"|"query">&{kind:Kind;id:string}) {
  const route=kind==="oem"?"/v1/staff/showroom-oem/{id}/audit":"/v1/staff/showroom-documents/{id}/audit";
  const page=await api.get(route,{params:{id},query:pageQuery(query.offset,query.limit)});
  const events:Record<string,string>={create:"Creare",update:"Editare",verified:"Verificare",review:"Trimis la verificare",archived:"Arhivare",
    rejected:"Respingere",conflict:"Conflict",published:"Publicare",draft:"Redeschidere",applicability:"Aplicabilitate",metadata:"Metadate",upload:"Încărcare fișier",record:"Import"};
  return <Panel title="Istoric și audit"><DataTable columns={["Eveniment","Operator","Moment"]} rows={page.items.map(row=>({
    key:row.id,cells:[events[row.action.split(".").at(-1)??""]??"Actualizare",row.actor??"—",dateTime(row.recordedAt)],
  }))}/><Pagination resize base={paths[kind]+"/"+id} state={{tab:"audit"}} page={page}/></Panel>;
}

export async function ManufacturerDocuments({api,principal,manufacturerId,editable}:Context&{manufacturerId:string;editable:boolean}) {
  const page=await api.get("/v1/staff/showroom-documents",{query:{manufacturerId,view:"library",offset:0,limit:10}});
  const write=editable&&hasAllPermissions(principal,["vehicles.manage"]);
  return <section className="editor-card">
    <h2><FileText size={18}/>Documente din bibliotecă · {page.total}</h2>
    {page.items.length?<DataTable columns={["Document","Tip","Limbă","Versiune","Publicare","Actualizat","Acțiuni"]}
      rows={page.items.map(item=>{
        const path=paths.documents+"/"+item.id;
        return {key:item.id,cells:[<Link key="name" href={path}>{item.title}</Link>,documentLabels[item.type],item.language||"—",
          item.versionLabel||"—",docStates[item.status],item.updatedAt?dateTime(item.updatedAt):"—",
          <div className="showroom-actions" key="actions">
            <FileActions item={item} compact/>
            {write&&!item.sealed&&!item.supersededAt&&item.status!=="archived"&&<ActionLink href={path+"?edit=1"}>Editează</ActionLink>}
            <ActionLink href={path+"?tab=asocieri"}>Asocieri</ActionLink>
          </div>]};
      })}/>:<p>Niciun document din bibliotecă nu este asociat acestui producător.</p>}
    <div className="studio-links">
      <ActionLink href={link(paths.documents,{manufacturerId})}>{page.total>page.items.length?"Vezi toate documentele":"Biblioteca de documente"}</ActionLink>
      {write&&<ActionLink href={link(paths.documents,{manufacturerId,nou:"1"})}><Plus size={16}/>Document nou</ActionLink>}
    </div>
  </section>;
}
