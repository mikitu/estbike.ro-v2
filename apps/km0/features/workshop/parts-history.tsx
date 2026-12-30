import { registerCounts } from "../../lib/register-counts";
import { QueueMetrics, WorkQueue } from "../../components/work-queue";
import "./service-register.css";
import "./service-ledger.css";
import Link from "next/link";
import { Archive, CalendarDays, Car, ClipboardList, Eye, History, Package, PackageCheck, PackageOpen, PackageX, Plus, Wrench } from "lucide-react";
import { randomUUID } from "node:crypto";
import type { ReactNode } from "react";
import { ActionLink,IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { RegistryFilterBar } from "../../components/registry-filter-bar";
import { DataTable,PageHeader,Pagination,ValueList } from "../../components/management";
import { Field,SelectField,TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop,Summary } from "../showroom/directory";
import { keys,link } from "../showroom/model";
import { WorkshopPanel,WorkshopTabs } from "./controls";
import { categoryNames,dateKey,serviceName,today,type WorkContext } from "./model";
import { OperationForm } from "./operation-form";
import { areas } from "./operations-model";

const partTabs=[["","Necesar"],["stoc","Disponibilitate"],["rezervari","Rezervări și eliberări"],["consum","Consum și retur"],["aprovizionare","Aprovizionare"]] as const;
const movement=(id:string)=>link("/operatiuni/miscari",{movement:id});
export async function Parts({api,principal,query,id}:WorkContext&{id?:string}) {
  const key=reference(id),write=hasAllPermissions(principal,["workshop.appointments.manage"]),inventory=write&&hasAllPermissions(principal,["inventory.adjust"]);
  if (key) return PartDetail({api,principal,query,id:key,write,inventory});
  const path=areas.parts,tab=partTabs.find(([key])=>key===query.tab)?.[0]??"",
    orderId=reference(query.orderId),workshopId=reference(query.workshopId),q=query.q?.slice(0,120);
  const state={tab,orderId,workshopId,q};
  const [page,options,order,warehouses]=await Promise.all([
    api.get("/v1/staff/workshop/parts",{query:{...pageQuery(query.offset,query.limit),q,orderId,workshopId,shortage:tab==="aprovizionare"?"yes":undefined}}),
    api.get("/v1/staff/workshop/planning/options",{}),
    orderId?api.get("/v1/staff/workshop/jobs/{id}",{params:{id:orderId}}):undefined,
    inventory&&tab==="stoc"&&hasAllPermissions(principal,["locations.read"])?api.get("/v1/staff/locations",{}):undefined,
  ]);
  const s=page.summary;
  return <div className="taxonomy showroom-workspace service-register service-ledger ledger-parts operation-stack">
    <nav className="breadcrumbs"><Link href="/operatiuni">KM0</Link> / Service și workshop / Piese și consumabile</nav>
    <WorkQueue title="Piese și consumabile" description="Gestionează necesarul de piese, rezervările, consumul și aprovizionarea atelierului."
      icon={Package} actions={<div className="showroom-actions">
        {hasAllPermissions(principal,["inventory.read","locations.read"])&&<ActionLink href="/operatiuni/stocuri">Vezi stocurile</ActionLink>}
        {write&&<ActionLink primary href={link(path,{...state,nou:"1"})}><Plus size={17}/> Necesar nou</ActionLink>}
      </div>}>
    {query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}
    <QueueMetrics label="Indicatori · Piese și consumabile" items={[
      { icon:ClipboardList, label:"Poziții deschise", value:s.required, tone:"blue" },
      { icon:PackageCheck, label:"Rezervate", value:s.held, tone:"purple" },
      { icon:PackageOpen, label:"Eliberate la atelier", value:s.issued, tone:"orange" },
      { icon:Wrench, label:"Consumate", value:s.consumed, tone:"green" },
      { icon:PackageX, label:"Poziții peste disponibil", value:s.shortage, tone:"red", href:link(path,{orderId,workshopId,tab:"aprovizionare"}), active:tab==="aprovizionare"&&!q }
    ]}/>
    <p className="taxonomy-soft">Necesarul se numără în poziții. Rezervările, eliberările și consumul arată cantitățile pentru atelierul și ordinul selectate.</p>
    <WorkshopTabs base={path} tabs={partTabs} selected={tab} state={{orderId,workshopId}}/>
    <section className="table-card showroom-table-card">
      <RegistryFilterBar counts={registerCounts(page,"workshopId category locationId")} total={page.total} path={path} label="Filtre piese atelier" resetHref={link(path,{tab,orderId,limit:String(page.limit)})}
        context={<>
        <input type="hidden" name="tab" value={tab}/>{orderId&&<input type="hidden" name="orderId" value={orderId}/>}
        <input type="hidden" name="limit" value={page.limit}/>
        </>}
        search={<SearchInput name="q" label="Caută piesă, SKU, GTIN" defaultValue={q} maxLength={120} placeholder="Caută piesă, cod de bare sau ordin…"/>}>
        <Drop name="workshopId" label="Atelier" title="Toate atelierele" current={workshopId} options={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))}/>
      </RegistryFilterBar>
      <DataTable columns={["Piesă / consumabil","Ordin","Atelier","Depozit","Necesar","Disponibil","Rezervat","Eliberat","Consumat","Neacoperit","Acțiuni"]}
        rows={page.items.map(item=>({key:item.id,cells:[
          <Link key="title" className="showroom-identity-link" href={path+"/"+item.id}>{item.title}{item.sku?" · "+item.sku:""}</Link>,
          item.orderId?<ActionLink key="order" href={areas.jobs+"/"+item.orderId}>{item.orderReference}</ActionLink>:"Consum general",
          item.workshop,item.warehouse??"Neconfigurat",item.quantity,item.available??"Necunoscut",item.held,item.issued,item.consumed,item.shortage,
          <IconAction key="view" href={link(path+"/"+item.id,{tab})} label="Vezi necesarul"><Eye size={16}/></IconAction>,
        ]}))} emptyTitle="Niciun necesar în această selecție"/>
      <Pagination resize base={path} state={state} page={page}/>
    </section>
    </WorkQueue>
    {warehouses&&<OperationForm action="warehouse" tab={tab} title="Configurează depozitul de consum">
      <SelectField name="workshopId" label="Atelier" options={options.locations.map(item=>item.id)}
        labels={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))} value={workshopId}/>
      <SelectField name="warehouseId" label="Depozit" options={warehouses.items.filter(item=>item.capabilities.includes("warehouse")).map(item=>item.id)}
        labels={Object.fromEntries(warehouses.items.map(item=>[item.id,item.name]))}/>
    </OperationForm>}
    {write&&query.nou==="1"&&<TaxonomyDrawer title="Necesar nou" returnTo={link(path,state)} editable>
      <OperationForm action="partCreate" title="Salvează necesarul">
        {order&&<><input type="hidden" name="orderId" value={order.id}/><p>{order.reference} · {order.manufacturer} {order.model}</p></>}
        <SelectField name="workshopId" label="Atelier" options={options.locations.map(item=>item.id)}
          labels={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))} value={order?.locationId??workshopId}/>
        {hasAllPermissions(principal,["products.read"])&&<CataloguePicker kind="sku" name="variantId" label="SKU catalog (opțional)" required={false}/>}
        <Field name="title" label="Denumire necesar" max={120}/><Field name="quantity" label="Cantitate (bucăți)" type="number"/>
        <TextField name="note" label="Motiv / utilizare" max={1000} optional/>
      </OperationForm>
    </TaxonomyDrawer>}
  </div>;
}
async function PartDetail({api,principal,query,id,write,inventory}:WorkContext&{id:string;write:boolean;inventory:boolean}) {
  const item=await api.get("/v1/staff/workshop/parts/{id}",{params:{id}}),path=areas.parts+"/"+id;
  const tab=partTabs.find(([key])=>key===query.tab)?.[0]??"";
  const reservations={held:"Rezervat",released:"Eliberat din rezervare",expired:"Expirat",consumed:"Predat atelierului"};
  const history={consumed:"Consumat",returned:"Retur neutilizat",defective:"Defect consemnat"};
  const selected=item.issues.find(row=>row.id===query.issueId);
  const issueAction=tab==="rezervari",useAction=tab==="consum";
  return <div className="taxonomy showroom-workspace operation-stack">
    <ActionLink href={link(areas.parts,{orderId:item.orderId??undefined})}>Înapoi la necesar</ActionLink>
    <PageHeader title={item.title} description={[item.sku,item.workshop,item.orderReference].filter(Boolean).join(" · ")} icon={<Package size={24}/>}/>
    <WorkshopTabs base={path} tabs={partTabs} selected={tab}/>
    {query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}
    <Summary items={[["Necesar",item.quantity],["Rezervat",item.held],["Eliberat",item.issued],["Consumat",item.consumed],["Neacoperit",item.shortage]]}/>
    {!tab||tab==="stoc"?<WorkshopPanel title="Necesar și stoc">
      <ValueList fields={[["SKU",item.sku],["GTIN",item.gtin],["Depozit configurat",item.warehouse],["Stoc disponibil",item.available],["Observații",item.note]]}/>
      <div className="showroom-actions">{item.orderId&&<ActionLink href={areas.jobs+"/"+item.orderId}>Vezi ordinul</ActionLink>}
        {item.productId&&hasAllPermissions(principal,["products.read"])&&<ActionLink href={"/operatiuni/produse/"+item.productId}>Fișa produsului</ActionLink>}
        {item.productId&&hasAllPermissions(principal,["products.read","compatibility.review"])&&<ActionLink
          href={"/operatiuni/produse/"+item.productId+"?tab=compatibilitate"}>Verifică potrivirea piesei</ActionLink>}
        {item.warehouseId&&<ActionLink href={link("/operatiuni/stocuri",{location:item.warehouseId,variant:item.variantId??undefined})}>Disponibilitate inventar</ActionLink>}
      </div></WorkshopPanel>:null}
    {issueAction&&<>
      <WorkshopPanel title="Rezervări și eliberări"><DataTable columns={["Depozit","Cantitate","Stare","Mișcare","Acțiuni"]}
        rows={item.reservations.map(row=>({key:row.id,cells:[row.warehouse,row.quantity,reservations[row.status as keyof typeof reservations]??"—",
          row.movementId?<ActionLink key="move" href={movement(row.movementId)}>Vezi mișcarea</ActionLink>:"—",
          inventory&&row.status==="held"?<OperationForm key="issue" action="issue" id={id} tab={tab} title="Salvează operațiunea pe rezervare"
            confirmation="Confirmi schimbarea stării rezervării?">
            <input type="hidden" name="reservationId" value={row.id}/>
            <SelectField name="issueAction" label="Acțiune" options={["issue","release"]} labels={{issue:"Predă atelierului",release:"Eliberează rezervarea"}}/>
          </OperationForm>:"—"],
        }))}/></WorkshopPanel>
      {inventory&&item.warehouseId&&item.variantId&&item.shortage>0&&<OperationForm action="hold" id={id} tab={tab} title="Rezervă piesele">
        <input type="hidden" name="opId" value={randomUUID()}/><Field name="quantity" type="number" label="Cantitate" value={String(item.shortage)}/>
        <Field name="duration" type="number" label="Valabilitate (minute)"/><Field name="reference" label="Dovadă / referință" max={120}/>
      </OperationForm>}
    </>}
    {useAction&&<>
      <WorkshopPanel title="Piese eliberate"><DataTable columns={["Depozit","Eliberat","De consemnat","Moment","Acțiuni"]}
        rows={item.issues.map(row=>({key:row.id,cells:[row.warehouse,row.quantity,row.quantity-row.disposed,dateTime(row.issuedAt),
          inventory&&row.quantity>row.disposed?<ActionLink key="use" href={link(path,{tab,issueId:row.id})}>Consemnează utilizarea / returul</ActionLink>:"—"],
        }))}/></WorkshopPanel>
      <WorkshopPanel title="Consumul și retururile"><DataTable columns={["Operațiune","Cantitate","Referință","Operator","Moment","Mișcare"]}
        rows={item.history.map(row=>({key:row.id,cells:[history[row.kind as keyof typeof history]??"—",row.quantity,row.reference,row.actor,dateTime(row.createdAt),
          row.movementId?<ActionLink key="move" href={movement(row.movementId)}>Vezi mișcarea</ActionLink>:"—"]}))}/></WorkshopPanel>
      {inventory&&selected&&<TaxonomyDrawer title="Consum sau retur" returnTo={link(path,{tab})} editable>
        <OperationForm action="disposition" id={id} tab={tab} title="Salvează operațiunea" confirmation="Confirmi cantitatea și operațiunea selectată?">
          <input type="hidden" name="issueId" value={selected.id}/><input type="hidden" name="opId" value={randomUUID()}/>
          <SelectField name="disposition" label="Rezultat" options={["consumed","returned","defective"]} labels={history}/>
          <Field name="quantity" label="Cantitate" type="number" value={String(selected.quantity-selected.disposed)}/>
          <Field name="reference" label="Dovadă / referință" max={120}/>
        </OperationForm>
      </TaxonomyDrawer>}
    </>}
    {tab==="aprovizionare"&&<WorkshopPanel title="Cereri interne de aprovizionare"><DataTable columns={["Referință","Furnizor","Cantitate","Stare","Acțiuni"]}
      rows={item.procurement.map(row=>({key:row.id,cells:[row.reference,row.supplier??"—",row.quantity,
        {requested:"Deschisă",closed:"Închisă",cancelled:"Anulată"}[row.status]??"—",
        write&&row.status==="requested"?<OperationForm key="close" action="procureState" id={id} tab={tab} title="Actualizează cererea">
          <input name="procurementId" type="hidden" value={row.id}/><SelectField name="status" label="Stare" options={["closed","cancelled"]}
          labels={{closed:"Închide",cancelled:"Anulează"}}/></OperationForm>:"—"],
      }))}/>
      {write&&item.shortage>0&&!item.procurement.some(row=>row.status==="requested")&&<OperationForm action="procurement" id={id} tab={tab} title="Înregistrează cererea internă">
        <Field name="quantity" type="number" label="Cantitate" value={String(item.shortage)}/>
        <Field name="reference" label="Referință de aprovizionare" max={120}/>
      </OperationForm>}
      {hasAllPermissions(principal,["suppliers.manage"])&&<ActionLink href="/operatiuni/furnizori">Vezi furnizorii</ActionLink>}
    </WorkshopPanel>}
  </div>;
}
const intervention={...categoryNames,warranty:"Garanție",campaign:"Campanie de service"};
const source={completed_order:"Intervenție predată",legacy_order:"Ordin finalizat anterior",external_record:"Înregistrare externă"} as const;
export async function ServiceHistory({api,principal,query,id}:WorkContext&{id?:string}) {
  const key=reference(id),write=hasAllPermissions(principal,["workshop.appointments.manage"]),
    canManual=write&&hasAllPermissions(principal,["staff.audit.read","customers.read"]);
  if (key) return HistoryDetail({api,principal,query,id:key,write});
  const path=areas.history,locationId=reference(query.locationId),subjectId=reference(query.subjectId),q=query.q?.slice(0,120),
    from=dateKey(query.from),to=dateKey(query.to),category=keys(intervention).find(key=>key===query.category);
  const sort=(["oldest","recent"] as const).find(key=>key===query.sort),state={locationId,subjectId,q,from,to,category,sort};
  const [page,options]=await Promise.all([
    api.get("/v1/staff/workshop/service-history",{query:{...pageQuery(query.offset,query.limit),...state}}),
    api.get("/v1/staff/workshop/planning/options",{}),
  ]);
  const s=page.summary;
  return <div className="taxonomy showroom-workspace service-register service-ledger ledger-history operation-stack">
    <nav className="breadcrumbs"><Link href="/operatiuni">KM0</Link> / Service și workshop / Istoric service</nav>
    <WorkQueue title="Istoric service" description="Consultă istoricul intervențiilor, pieselor utilizate și documentației de service pentru fiecare vehicul."
      icon={Archive} actions={canManual?<ActionLink primary href={link(path,{...state,nou:"1"})}><Plus size={17}/> Înregistrează istoric extern</ActionLink>:undefined}>
    <QueueMetrics label="Indicatori · Istoric service" items={[
      { icon:History, label:"Intervenții în total", value:s.total, tone:"blue" },
      { icon:CalendarDays, label:"În ultimele 12 luni", value:s.lastYear, tone:"orange" },
      { icon:Car, label:"Vehicule cu serie consemnată", value:s.vehicles, tone:"purple" },
      { icon:Package, label:"Piese utilizate", value:s.parts, tone:"green" }
    ]}/>
    <p className="taxonomy-soft">Indicatorii includ toate intervențiile din atelierul și perioada selectate.</p>
    <section className="table-card showroom-table-card">
      <RegistryFilterBar counts={registerCounts(page,"workshopId category locationId")} total={page.total} label="Filtre istoric service" path={path} resetHref={link(path,{subjectId,limit:String(page.limit)})}
        context={<>
        {subjectId&&<input name="subjectId" type="hidden" value={subjectId}/>}
        <input type="hidden" name="limit" value={page.limit}/>
        </>}
        search={<SearchInput label="Caută vehicul în istoric" name="q" maxLength={120} defaultValue={q} placeholder="Caută vehicul, client, serie sau ordin…"/>}>
        <Drop name="category" label="Tip intervenție" title="Toate intervențiile" current={category} options={intervention}/>
        <Drop name="locationId" label="Atelier" title="Toate atelierele" current={locationId} options={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))}/>
        <Field name="from" label="De la" type="date" value={from} optional/><Field name="to" label="Până la" type="date" value={to} optional/>
        <Drop name="sort" label="Sortare" title="Cele mai recente" current={sort} options={{oldest:"Cele mai vechi"}}/>
      </RegistryFilterBar>
      <DataTable columns={["Data intervenției","Ordin","Client","Vehicul","Tip intervenție","Piese","Proveniență","Acțiuni"]}
        rows={page.items.map(item=>({key:item.id,cells:[
          <Link key="event" className="showroom-identity-link" href={path+"/"+item.id}>{dateTime(item.happenedAt)}</Link>,item.reference??"—",item.customer,item.vehicle,intervention[item.category as keyof typeof intervention]??serviceName(item.category),
          item.used??"Necunoscut",source[item.recordType],<IconAction key="view" href={path+"/"+item.id} label="Vezi intervenția"><Eye size={16}/></IconAction>,
        ]}))} emptyTitle="Nu există intervenții în selecție"/>
      <Pagination resize base={path} state={state} page={page}/>
    </section>
    </WorkQueue>
    {canManual&&query.nou==="1"&&<TaxonomyDrawer title="Înregistrare istorică externă" returnTo={link(path,state)} editable>
      <OperationForm action="historyCreate" title="Consemnează intervenția externă" confirmation="Confirmi identitatea și sursa documentată a înregistrării?">
        <CataloguePicker kind="customer" name="customerId" label="Client CRM"/>
        <SelectField name="locationId" label="Atelier" options={options.locations.map(item=>item.id)} labels={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))}/>
        <Field name="day" label="Data intervenției" type="date" value={today()}/>
        <Field name="vehicle" label="Identitatea vehiculului din document" max={250}/>
        <SelectField name="category" label="Tip intervenție" options={keys(intervention)} labels={intervention}/>
        <TextField name="summary" label="Rezumat documentat" max={4000}/>
        <Field name="sourceReference" label="Referință document sursă" max={250}/>
      </OperationForm>
    </TaxonomyDrawer>}
  </div>;
}
function object(value:unknown):Record<string,unknown> {
  return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
}
function text(value:unknown) {return typeof value==="string"||typeof value==="number"?String(value):undefined;}
async function HistoryDetail({api,principal,query,id,write}:WorkContext&{id:string;write:boolean}) {
  const path=areas.history+"/"+id,item=await api.get("/v1/staff/workshop/service-history/{id}",{params:{id}});
  const tabs=[["","Intervenție"],["vehicul","Dosar vehicul"],["servicii","Manoperă și piese"],["note","Corecții și recomandări"]] as const;
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"",reception=object(item.snapshot.reception);
  const array=(value:unknown)=>Array.isArray(value)?value.map(object):[];
  let content:ReactNode;
  if (tab==="note") {
    const page=await api.get("/v1/staff/workshop/service-history/{id}/addenda",{params:{id},query:pageQuery(query.offset,query.limit)});
    const canCorrect=hasAllPermissions(principal,["staff.audit.read"]);
    content=<WorkshopPanel title="Note ulterioare"><DataTable columns={["Tip","Notă","Dovadă","Scadență","Operator","Moment"]} rows={page.items.map(row=>({
      key:row.id,cells:[row.kind==="correction"?"Corecție":"Recomandare",row.note,row.reference,row.dueOn,row.actor,dateTime(row.recordedAt)],
    }))}/><Pagination resize base={path} state={{tab}} page={page}/>
      {write&&<OperationForm action="addendum" id={id} tab={tab} title="Adaugă la istoric">
        <SelectField name="kind" label="Tip notă" options={canCorrect?["recommendation","correction"]:["recommendation"]}
          labels={{recommendation:"Recomandare",correction:"Corecție documentată"}} value="recommendation"/>
        <TextField name="note" label="Notă"/>
        <Field name="reference" label="Dovadă / referință" max={250}/><Field name="dueOn" label="Dată recomandată" type="date" optional/>
      </OperationForm>}
    </WorkshopPanel>;
  } else if (tab==="vehicul") content=<WorkshopPanel title="Istoricul vehiculului">
    <ValueList fields={[["Vehicul",item.vehicle],["Serie consemnată",text(reception.serial)],["Înmatriculare",text(reception.registration)],
      ["Citire la recepție",item.lastReading?item.lastReading+" "+(item.readingUnit??""):null]]}/>
    <DataTable columns={["Moment","Intervenție","Atelier","Citire","Acțiuni"]} rows={item.related.map(row=>({
      key:row.id,cells:[dateTime(row.happenedAt),row.summary,row.location,row.lastReading?row.lastReading+" "+(row.readingUnit??""):"—",
        <ActionLink key="open" href={areas.history+"/"+row.id}>Vezi intervenția</ActionLink>],
    }))} emptyTitle={item.identified?"Nu există alte intervenții pentru această serie":"Identificarea fizică lipsește din evidență"}/>
    {item.identified&&<ActionLink href={link(areas.history,{subjectId:id})}>Întreg istoricul vehiculului</ActionLink>}
  </WorkshopPanel>;
  else if (tab==="servicii") content=<div className="showroom-panels">
    <WorkshopPanel title="Manoperă consemnată"><DataTable columns={["Operațiune","Minute estimate","Minute lucrate"]}
      rows={array(item.snapshot.operations).map((row,index)=>({key:String(index),cells:[text(row.label),text(row.plannedMinutes),text(row.actualMinutes)]}))}/></WorkshopPanel>
    <WorkshopPanel title="Piese consumate"><DataTable columns={["Piesă","Cantitate","Referință"]}
      rows={array(item.snapshot.parts).map((row,index)=>({key:String(index),cells:[text(row.title),text(row.quantity),text(row.reference)]}))}/></WorkshopPanel>
  </div>;
  else content=<><WorkshopPanel title="Raport intervenție"><ValueList fields={[
    ["Client",item.customer],["Vehicul",item.vehicle],["Atelier",item.location],["Lucrări",item.summary],["Sursă",source[item.recordType]],
    ["Referință document",item.sourceReference],["Diagnoză",text(item.snapshot.diagnosis)],["Control calitate",text(item.snapshot.quality)],
    ["Dovadă predare",text(item.snapshot.handover)],
  ]}/><div className="showroom-actions">{item.orderId&&<>
    <ActionLink href={areas.jobs+"/"+item.orderId}>Ordin de lucru</ActionLink><ActionLink href={link(areas.quotations,{orderId:item.orderId})}>Devize asociate</ActionLink>
  </>}</div></WorkshopPanel></>;
  return <div className="taxonomy showroom-workspace operation-stack"><ActionLink href={areas.history}>Înapoi la istoric</ActionLink>
    <PageHeader title={item.reference??item.vehicle} description={item.vehicle+" · "+dateTime(item.happenedAt)} icon={<Archive size={24}/>}/>
    <WorkshopTabs base={path} tabs={tabs} selected={tab}/>{query.salvat==="1"&&<p className="notice" role="status">Nota a fost adăugată.</p>}{content}</div>;
}
