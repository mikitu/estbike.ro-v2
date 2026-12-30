import { registerCounts } from "../../lib/register-counts";
import { WorkQueue, QueueMetrics } from "../../components/work-queue";
import { Inbox, ClipboardCheck, Clock3, CalendarPlus, CalendarCheck } from "lucide-react";
import "./service-register.css";
import Link from "next/link";
import { CalendarDays,Eye,MessageSquare,Pencil,Plus } from "lucide-react";
import { ActionLink,IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { RegistryFilterBar } from "../../components/registry-filter-bar";
import { DataTable,Feedback,PageHeader,Pagination,ValueList } from "../../components/management";
import { Field,SelectField,TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop } from "../showroom/directory";
import { keys,link,universeLabels } from "../showroom/model";
import { IntakeFields,WorkshopForm,WorkshopPanel,WorkshopStatus,WorkshopTabs } from "./controls";
import { appointments,calendar,dateKey,intake,intakeStates,priority,serviceName,sources,today,type WorkContext } from "./model";

const serviceDay = new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeZone: "UTC" });
const tabs=[["","Toate solicitările"],["new","Noi"],["assessment","În evaluare"],["waiting_customer","În așteptare client"],["ready","Programabile"],
  ["scheduled","Programate"],["closed","Soluționate"]] as const;
export async function ServiceIntake({api,principal,id,query}:WorkContext&{id?:string}) {
  const key=reference(id),write=hasAllPermissions(principal,["workshop.appointments.manage"]),canCreate=write&&hasAllPermissions(principal,["customers.read"]);
  if (key) return IntakeDetail({api,principal,query,id:key,write});
  if (id&&id!=="nou") return <Feedback title="Solicitarea este indisponibilă"/>;
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"",locationId=reference(query.locationId),technicianId=reference(query.technicianId);
  const state=keys(intakeStates).find(key=>key===query.state)??(tab||undefined);
  const filters={q:query.q?.slice(0,120),locationId,technicianId,state,source:keys(sources).find(key=>key===query.source),
    priority:keys(priority).find(key=>key===query.priority),universe:keys(universeLabels).find(key=>key===query.universe),
    from:dateKey(query.from),to:dateKey(query.to),sort:(["oldest","follow_up"] as const).find(item=>item===query.sort)};
  const [page,options]=await Promise.all([
    api.get("/v1/staff/workshop/intake",{query:{...pageQuery(query.offset,query.limit),...filters}}),
    api.get("/v1/staff/workshop/planning/options",{query:{locationId}}),
  ]);
  const s=page.summary,reset=link(intake,{tab,limit:String(page.limit)});
  return <div className="taxonomy showroom-workspace workshop-workspace service-register operation-stack">
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Service și workshop / Solicitări service</nav>
    <WorkQueue title="Solicitări service" description="Gestionează cererile de intervenție, evaluarea inițială și programarea clienților."
      icon={MessageSquare} actions={canCreate?<ActionLink primary href={link(intake,{...filters,tab,nou:"1"})}><Plus size={17}/> Solicitare nouă</ActionLink>:undefined}>
    <QueueMetrics label="Indicatori service" items={[
      {icon:Inbox,label:"Solicitări noi",value:s.new,tone:"blue",href:link(intake,{locationId,tab:"new"}),active:tab==="new"},
      {icon:ClipboardCheck,label:"În evaluare",value:s.assessment,tone:"purple",href:link(intake,{locationId,tab:"assessment"}),active:tab==="assessment"},
      {icon:Clock3,label:"În așteptare client",value:s.waiting,tone:"orange",href:link(intake,{locationId,tab:"waiting_customer"}),active:tab==="waiting_customer"},
      {icon:CalendarPlus,label:"Pregătite pentru programare",value:s.ready,tone:"red",href:link(intake,{locationId,tab:"ready"}),active:tab==="ready"},
      {icon:CalendarCheck,label:"Programate",value:s.scheduled,tone:"green",href:link(intake,{locationId,tab:"scheduled"}),active:tab==="scheduled"}
    ]}/>
    <WorkshopTabs base={intake} tabs={tabs} selected={tab} state={{locationId}}/>
    <section className="table-card showroom-table-card">
      <RegistryFilterBar counts={registerCounts(page,"locationId technicianId source priority universe state")} path={intake} label="Filtre solicitări service" resetHref={reset}
        context={<>
        <input type="hidden" name="tab" value={tab}/><input type="hidden" name="limit" value={page.limit}/>
        </>}
        search={<SearchInput name="q" label="Caută solicitări" defaultValue={filters.q} placeholder="Caută client, vehicul, descriere…" maxLength={120}/>}
        advanced={<>
          <Drop name="technicianId" label="Responsabil" title="Toți responsabilii din atelier" current={technicianId}
            options={Object.fromEntries(options.technicians.map(item=>[item.id,item.name]))}/>
          <Drop name="source" label="Canal" title="Toate canalele" current={filters.source} options={sources}/>
          <Drop name="priority" label="Prioritate" title="Toate prioritățile" current={filters.priority} options={priority}/>
          <Drop name="sort" label="Sortare" title="Cele mai recente" current={filters.sort} options={{oldest:"Cele mai vechi",follow_up:"Data revenirii"}}/>
          <Field name="from" label="Primite de la" type="date" value={filters.from} optional/>
          <Field name="to" label="Primite până la" type="date" value={filters.to} optional/>
        </>}>
        <Drop name="locationId" label="Locație" title="Toate atelierele" current={locationId}
          options={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))}/>
        <Drop name="universe" label="Univers" title="Toate universurile" current={filters.universe} options={universeLabels}/>
        <Drop name="state" label="Stare" title="Toate stările" current={filters.state} options={intakeStates}/>
      </RegistryFilterBar>
      <DataTable columns={["Solicitare","Data primirii","Client","Vehicul","Serviciu solicitat","Locație","Responsabil","Stare","Acțiuni"]}
        rows={page.items.map(item=>({key:item.id,cells:[
          <Link key="ref" className="showroom-identity-link" href={intake+"/"+item.id}>{item.reference}</Link>,dateTime(item.createdAt),item.client,
          [item.manufacturer,item.model,item.vehicleYear].filter(Boolean).join(" "),serviceName(item.category),item.location??"—",item.assignee??"Nealocat",
          <WorkshopStatus key="status" state={item.state} label={intakeStates[item.state]}/>,
          <div className="showroom-actions" key="actions">
            <IconAction href={intake+"/"+item.id} label="Vezi solicitarea"><Eye size={16}/></IconAction>
            {write&&["new","assessment","waiting_customer","ready"].includes(item.state)&&<>
              <IconAction href={link(calendar,{day:item.scheduledAt??undefined,locationId:item.locationId??undefined,event:item.id,edit:"1"})}
                label="Programează solicitarea"><CalendarDays size={16}/></IconAction>
              <IconAction href={intake+"/"+item.id+"?tab=triaj"} label="Evaluează solicitarea"><Pencil size={16}/></IconAction></>}
          </div>,
        ]}))} emptyTitle="Nicio solicitare" emptyHint="Schimbă filtrele sau înregistrează o solicitare primită în atelier."/>
      <Pagination resize base={intake} page={page} state={{...filters,tab}}/>
    </section>
    </WorkQueue>
    {canCreate&&(query.nou==="1"||id==="nou")&&<TaxonomyDrawer title="Solicitare nouă" returnTo={link(intake,{...filters,tab})} editable>
      <WorkshopForm operation="intake" parent="intake" title="Salvează solicitarea"><IntakeFields options={options} day={today()} location={locationId} manual/></WorkshopForm>
    </TaxonomyDrawer>}
  </div>;
}
async function IntakeDetail({api,principal,query,id,write}:WorkContext&{id:string;write:boolean}) {
  const item=await api.get("/v1/staff/workshop/intake/{id}",{params:{id}}),path=intake+"/"+id;
  const tabs=[["","Prezentare"],["triaj","Evaluare și prioritizare"],["activitate","Comunicare și activitate"]] as const;
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"";
  const active=["new","assessment","waiting_customer","ready"].includes(item.state);
  const state={tab};
  const events=tab==="activitate"?await api.get("/v1/staff/workshop/intake/{id}/activity",{params:{id},query:pageQuery(query.offset,query.limit)}):undefined;
  const labels:Record<string,string>={received:"Solicitare primită",note:"Notă internă",contact:"Contact consemnat",assessment:"Evaluare inițială",
    transition:"Schimbare de stare","workshop.planning.schedule":"Interval alocat","workshop.appointment.confirm":"Programare confirmată",
    "workshop.planning.intake":"Înregistrată de operator","workshop.planning.cancel":"Programare anulată",
    "workshop.planning.arrived":"Sosire consemnată","workshop.planning.no_show":"Neprezentare"};
  const triageTargets=keys(intakeStates).filter((key):key is "assessment"|"waiting_customer"|"ready"|"closed"|"rejected"=>
    key!=="new"&&key!=="scheduled"&&key!=="cancelled"&&key!==item.state);
  return <div className="taxonomy showroom-workspace operation-stack">
    <ActionLink href={intake}>Înapoi la solicitări</ActionLink>
    <PageHeader title={item.reference} description={[item.manufacturer,item.model,item.vehicleYear,serviceName(item.category)].filter(Boolean).join(" · ")}
      icon={<MessageSquare size={24}/>} actions={write&&active?
        <ActionLink primary href={link(calendar,{event:id,edit:"1",locationId:item.locationId??undefined,day:item.scheduledAt??undefined})}>
          <CalendarDays size={16}/> Programează</ActionLink>:item.appointmentReference?<ActionLink href={appointments+"/"+id}>Vezi programarea</ActionLink>:undefined}/>
    <div className="showroom-actions"><WorkshopStatus state={item.state} label={intakeStates[item.state]}/>
      <span>{item.source?sources[item.source]:"Canal necunoscut"}</span></div>
    <WorkshopTabs base={path} tabs={tabs} selected={tab}/>
    {query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}
    {tab==="triaj"?<WorkshopPanel title="Evaluare inițială și responsabil">
      <ValueList fields={[["Evaluare",item.assessment],["Responsabil",item.assignee??"Nealocat"],["Prioritate",item.priority?priority[item.priority]:null],
        ["Durată estimată",item.estimateMinutes==null?null:item.estimateMinutes+" min"],["Dată revenire",item.followUp]]}/>
      {write&&active&&<div className="showroom-panels">
        <WorkshopForm operation="assessment" parent="intake" id={id} state={state} version={item.version} title="Salvează evaluarea">
          {hasAllPermissions(principal,["staff.tasks.assign"])?<CataloguePicker kind="staff" name="assignedTo" label="Responsabil" required={false}
            selected={item.assignedTo&&item.assignee?{id:item.assignedTo,label:item.assignee}:undefined}/>:
            <input type="hidden" name="assignedTo" value={item.assignedTo??""}/>}
          <Drop name="priority" label="Prioritate" title="Nespecificată" current={item.priority??undefined} options={priority}/>
          <TextField name="assessment" label="Evaluare preliminară" max={2000} value={item.assessment??undefined} optional/>
          <Field name="estimateMinutes" label="Durată estimată (minute)" type="number" value={item.estimateMinutes?.toString()} optional/>
          <Field name="followUp" label="Dată revenire" type="date" value={item.followUp??undefined} optional/>
        </WorkshopForm>
        <WorkshopForm operation="intakeState" parent="intake" id={id} state={state} version={item.version} title="Schimbă starea solicitării"
          confirmation="Confirmi schimbarea stării?">
          <SelectField name="intakeState" label="Stare nouă" options={triageTargets} labels={intakeStates}/>
          <TextField name="reason" label="Motivul deciziei" max={1000}/>
        </WorkshopForm>
      </div>}
    </WorkshopPanel>:events?<WorkshopPanel title="Comunicare și activitate">
      <DataTable columns={["Eveniment","Canal","Observație","Operator","Moment"]} rows={events.items.map(item=>({key:item.id,cells:[
        labels[item.kind]??"Eveniment service",item.channel?sources[item.channel as keyof typeof sources]:"—",
        labels[item.note]??item.note,item.actor??"—",dateTime(item.occurredAt),
      ]}))}/><Pagination resize base={path} state={state} page={events}/>
      {write&&<div className="showroom-panels"><WorkshopForm operation="note" id={id} parent="intake" state={state} title="Adaugă notă internă">
        <TextField name="note" label="Notă internă" max={2000}/>
      </WorkshopForm>
      <WorkshopForm operation="contact" id={id} parent="intake" state={state} title="Consemnează contactul">
        <SelectField name="channel" label="Canal" options={["phone","email","in_person","other"]} labels={sources}/>
        <Field name="outcome" label="Rezultatul contactului" max={120} optional/>
        <TextField name="note" label="Observație despre contact" max={2000}/>
      </WorkshopForm></div>}
    </WorkshopPanel>:<div className="showroom-panels">
      <WorkshopPanel title="Client și vehicul"><ValueList fields={[
        ["Client",item.client],["Telefon",item.phone],["Email",item.email],["Tip vehicul",item.vehicleType],
        ["Vehicul",[item.manufacturer,item.model,item.vehicleYear].filter(Boolean).join(" ")],["Configurație",item.configuration],
        ["Locație",item.location],["Data preferată",item.preferredDate && serviceDay.format(new Date(item.preferredDate))],
        ["Data alternativă",item.alternativeDate && serviceDay.format(new Date(item.alternativeDate))],
        ["Dată flexibilă",item.flexibleDate ? "Da" : "Nu"],
      ]}/></WorkshopPanel>
      <WorkshopPanel title="Serviciu solicitat"><ValueList fields={[
        ["Tip intervenție",serviceName(item.category)],["Sesizarea clientului",item.description],["Note inițiale",item.customerNotes],
        ["Responsabil",item.assignee],["Canal",item.source?sources[item.source]:null],["Primită la",dateTime(item.createdAt)],
      ]}/>{(item.attachments?.length ?? 0) > 0 && <div className="showroom-actions" role="group" aria-label="Atașamente">{item.attachments.map(file =>
        <ActionLink key={file.id} href={"/workshop-request-file/" + item.id + "/" + file.id}>{file.filename}</ActionLink>
      )}</div>}</WorkshopPanel>
      {(item.appointmentReference||item.orderId)&&<WorkshopPanel title="Operațiuni asociate">
        {item.appointmentReference&&<ActionLink href={appointments+"/"+id}>Programare {item.appointmentReference}</ActionLink>}
        {item.orderId&&<ActionLink href={link("/operatiuni/ordine",{orderId:item.orderId})}>Ordin de lucru</ActionLink>}
      </WorkshopPanel>}
    </div>}
  </div>;
}
