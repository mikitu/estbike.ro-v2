import { registerCounts } from "../../lib/register-counts";
import { QueueMetrics, WorkQueue } from "../../components/work-queue";
import "./service-register.css";
import "./service-ledger.css";
import Link from "next/link";
import { CircleCheck, ClipboardList, Clock3, Eye, KeyRound, Pencil, Plus, Wrench } from "lucide-react";
import type { ReactNode } from "react";
import type { components } from "../../../../packages/contracts/api";
import { ActionLink,IconAction } from "../../components/actions";
import { RegistryFilterBar } from "../../components/registry-filter-bar";
import { DataTable,Feedback,PageHeader,Pagination,ValueList } from "../../components/management";
import { Field,SelectField,TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop } from "../showroom/directory";
import { keys,link,universeLabels } from "../showroom/model";
import { Locations,WorkshopPanel,WorkshopStatus,WorkshopTabs } from "./controls";
import { appointments,calendar,intake,type WorkContext } from "./model";
import { OperationForm } from "./operation-form";
import { areas,jobStates,operationStates } from "./operations-model";

type Job=components["schemas"]["WorkshopJob"];
type Operation=components["schemas"]["WorkshopJobOperation"];
type Tab=readonly [string,string];
const tabs=[["","Toate ordinele"],["flux","Flux atelier"],["atentie","Necesită atenție"]] as const;
export async function Jobs({api,principal,query,id}:WorkContext&{id?:string}) {
  const key=reference(id)??reference(query.orderId),write=hasAllPermissions(principal,["workshop.appointments.manage"]);
  if (key) return JobDetail({api,principal,query,id:key,write});
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"",locationId=reference(query.locationId),
    technicianId=reference(query.technicianId),stage=keys(jobStates).find(key=>key===query.stage),
    universe=keys(universeLabels).find(key=>key===query.universe),q=query.q?.slice(0,120);
  const appointmentId=write?reference(query.appointmentId):undefined;
  const p=pageQuery(query.offset,query.limit);
  const [page,options,appointment]=await Promise.all([
    api.get("/v1/staff/workshop/jobs",{query:{...p,limit:tab==="flux"?100:p.limit,locationId,technicianId,stage,universe,q,attention:tab==="atentie"?"yes":undefined}}),
    api.get("/v1/staff/workshop/planning/options",{query:{locationId}}),
    appointmentId?api.get("/v1/staff/workshop/planning/{id}",{params:{id:appointmentId}}):Promise.resolve(undefined),
  ]);
  const path=areas.jobs,state={tab,locationId,technicianId,stage,universe,q},s=page.summary;
  return <div className="taxonomy showroom-workspace service-register service-ledger ledger-jobs operation-stack">
    <nav className="breadcrumbs"><Link href="/operatiuni">KM0</Link> / Service și workshop / Ordine de lucru</nav>
    <WorkQueue title="Ordine de lucru" description="Gestionează intervențiile, manopera, controlul calității și predarea vehiculelor."
      icon={ClipboardList} actions={write?<div className="showroom-actions"><ActionLink href={calendar}>Vezi calendarul</ActionLink>
        <ActionLink primary href={appointments}><Plus size={16}/> Ordin de lucru nou</ActionLink></div>:undefined}>
    <QueueMetrics label="Indicatori · Ordine de lucru" items={[
      { icon:ClipboardList, label:"Deschise", value:s.open, tone:"blue" },
      { icon:Wrench, label:"În lucru", value:s.working, tone:"purple" },
      { icon:Clock3, label:"În așteptare", value:s.waiting, tone:"orange" },
      { icon:KeyRound, label:"Pregătite de predare", value:s.handover, tone:"green", href:link(path,{stage:"handover"}), active:stage==="handover"&&!tab&&!q&&!locationId&&!technicianId&&!universe },
      { icon:CircleCheck, label:"Finalizate și predate", value:s.completed, tone:"green" }
    ]}/>
    <p className="taxonomy-soft">Totaluri pentru toate atelierele. Ordinele deschise includ diagnoza, iar cele în lucru includ controlul calității.</p>
    <WorkshopTabs base={path} tabs={tabs} selected={tab} state={{locationId}}/>
    <section className="table-card showroom-table-card">
      <RegistryFilterBar counts={registerCounts(page,"locationId technicianId stage universe")} total={tab==="flux"?undefined:page.total} path={path} label="Filtre ordine de lucru" resetHref={link(path,{tab,limit:String(page.limit)})}
        context={<>
        <input type="hidden" name="tab" value={tab}/>
        <input type="hidden" name="limit" value={page.limit}/>
        </>}
        search={<SearchInput name="q" label="Caută ordine de lucru" defaultValue={q} maxLength={120} placeholder="Caută ordin, client, vehicul sau serie…"/>}>
        <Drop name="locationId" label="Atelier" title="Toate atelierele" current={locationId} options={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))}/>
        <Drop name="technicianId" label="Tehnician" title="Toți tehnicienii" current={technicianId} options={Object.fromEntries(options.technicians.map(item=>[item.id,item.name]))}/>
        <Drop name="universe" label="Univers" title="Toate universurile" current={universe} options={universeLabels}/>
        <Drop name="stage" label="Stare" title="Toate stările" current={stage} options={jobStates}/>
      </RegistryFilterBar>
      {tab==="flux"?<div className="workshop-kanban">
        {(["open","diagnosis","awaiting_approval","awaiting_parts","in_progress","quality","handover"] as const).map(key=>(
          <section className="table-card" key={key}><h2>{jobStates[key]} <span>{page.items.filter(item=>item.stage===key).length}</span></h2>
            {page.items.filter(item=>item.stage===key).map(item=><Link className="workshop-job-card" href={path+"/"+item.id} key={item.id}>
              <strong>{item.reference} · {item.manufacturer} {item.model}</strong><span>{item.technician??"Nealocat"} · {item.location}</span>
              {item.expectedOn&&<span>Termen {item.expectedOn}</span>}</Link>)}
          </section>))}
        {page.hasMore&&<p>Filtrează registrul sau deschide lista paginată pentru toate ordinele.</p>}
      </div>:<><DataTable columns={["Ordin","Vehicul","Client","Intervenție","Tehnician","Locație","Recepție","Termen","Stare","Acțiuni"]}
        rows={page.items.map(item=>({key:item.id,cells:[
          <Link key="number" className="showroom-identity-link" href={path+"/"+item.id}>{item.reference}</Link>,
          item.manufacturer+" "+item.model,item.client,item.summary,item.technician??"Nealocat",item.location,
          item.arrivedAt?dateTime(item.arrivedAt):"—",item.expectedOn??"—",<WorkshopStatus key="status" state={item.stage} label={jobStates[item.stage]}/>,
          <div key="actions" className="showroom-actions"><IconAction href={path+"/"+item.id} label="Vezi ordinul"><Eye size={16}/></IconAction>
            {write&&<IconAction href={path+"/"+item.id+"?tab=diagnoza"} label="Editează ordinul"><Pencil size={16}/></IconAction>}</div>,
        ]}))} emptyTitle="Niciun ordin de lucru" emptyHint={q||locationId||technicianId||stage||universe||tab?"Schimbă selecția sau resetează filtrele.":"Alege o programare confirmată ca să deschizi un ordin."}/>
        <Pagination resize base={path} state={state} page={page}/></>}
    </section>
    </WorkQueue>
    {appointment&&(appointment.orderId?<TaxonomyDrawer title="Ordin de lucru existent" returnTo={path}>
      <ActionLink href={path+"/"+appointment.orderId}>Deschide ordinul asociat</ActionLink>
    </TaxonomyDrawer>:["confirmed","in_progress"].includes(appointment.status)?<TaxonomyDrawer title="Ordin de lucru nou" returnTo={path} editable>
      <p>{appointment.client} · {appointment.manufacturer} {appointment.model}</p>
      <OperationForm action="jobCreate" title="Creează ordinul" confirmation="Confirmi crearea ordinului pentru această programare?">
        <input name="appointmentId" type="hidden" value={appointment.id}/><Locations options={options.locations} value={appointment.locationId}/>
        <TextField name="summary" label="Lucrări solicitate" value={appointment.description.slice(0,2000)}/>
      </OperationForm>
    </TaxonomyDrawer>:<Feedback title="Programarea trebuie confirmată"/>)}
  </div>;
}
async function JobDetail({api,principal,query,id,write}:WorkContext&{id:string;write:boolean}) {
  const data=await api.get("/v1/staff/workshop/jobs/{id}",{params:{id}}),path=areas.jobs+"/"+id;
  const hasAudit=hasAllPermissions(principal,["staff.audit.read"]),canParts=hasAllPermissions(principal,["inventory.read"]);
  const tabs:Tab[]=[["","Prezentare"],["diagnoza","Recepție și diagnoză"],["manopera","Operațiuni și manoperă"],
    ...(canParts?[["piese","Piese și consumabile"] as const]:[]),["devize","Devize și aprobare"],["calitate","Calitate și predare"],
    ...(hasAudit?[["audit","Istoric și audit"] as const]:[])];
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"",active=!["delivered","completed","cancelled"].includes(data.stage);
  const mayEdit=write&&active,canUpdateWork=mayEdit&&!["handover","quality"].includes(data.stage);
  const options=mayEdit?await api.get("/v1/staff/workshop/planning/options",{query:{locationId:data.locationId}}):undefined;
  const members=options?.technicians??[];
  const targets=Object.fromEntries(members.map(person=>[person.id,person.name]));
  let content:ReactNode;
  if (tab==="diagnoza") content=<><WorkshopPanel title="Recepție și diagnoză">
    <ValueList fields={[["Sosire",data.arrivedAt?dateTime(data.arrivedAt):null],["Client",data.client],["Vehicul",data.manufacturer+" "+data.model],
      ["Lucrări solicitate",data.summary],["Diagnoză",data.diagnosis]]}/>
    <div className="showroom-actions"><ActionLink href={appointments+"/"+data.appointmentId}>Vezi recepția</ActionLink>
      <ActionLink href={intake+"/"+data.appointmentId}>Vezi solicitarea inițială</ActionLink></div>
  </WorkshopPanel>{canUpdateWork&&<OperationForm action="jobEdit" id={id} tab={tab} title="Salvează ordinul" revision={data.revision}>
    <TextField name="summary" label="Descrierea intervenției" value={data.summary}/>
    <TextField name="diagnosis" label="Diagnoză" value={data.diagnosis??undefined} max={4000} optional/>
    <Field name="expectedOn" label="Dată estimată de finalizare" type="date" value={data.expectedOn??undefined} optional/>
    <Drop name="technicianId" label="Tehnician responsabil" title="Nealocat" current={data.technicianId??undefined} options={targets}/>
  </OperationForm>}</>;
  else if (tab==="manopera") {
    const page=await api.get("/v1/staff/workshop/jobs/{id}/operations",{params:{id},query:pageQuery(query.offset,query.limit)}),
      selected=page.items.find(item=>item.id===query.operationId);
    content=<><WorkshopPanel title="Operațiuni">
      <DataTable columns={["Operațiune","Tehnician","Estimate (min)","Lucrate (min)","Stare","Acțiuni"]} rows={page.items.map(item=>({
        key:item.id,cells:[item.label,item.technician??"Nealocat",item.plannedMinutes??"—",item.actualMinutes,
          <WorkshopStatus key="status" state={item.status} label={operationStates[item.status]}/>,
          canUpdateWork?<ActionLink key="edit" href={link(path,{tab,operationId:item.id})}>{item.running?"Cronometru activ":"Gestionează"}</ActionLink>:"—"],
      }))}/><Pagination resize base={path} state={{tab}} page={page}/>
      {canUpdateWork&&<ActionLink primary href={link(path,{tab,nou:"1"})}><Plus size={16}/> Operațiune nouă</ActionLink>}
    </WorkshopPanel>
    {canUpdateWork&&(selected||query.nou==="1")&&<TaxonomyDrawer title={selected?.label??"Operațiune nouă"} returnTo={path+"?tab="+tab} editable>
      <OperationEditor id={id} revision={data.revision} selected={selected} technicians={targets}/>
    </TaxonomyDrawer>}</>;
  } else if (tab==="piese") content=<WorkshopPanel title="Piese și consumabile">
    <ValueList fields={[["Rezervări active",data.reserved]]}/><ActionLink href={link(areas.parts,{orderId:id})}>Necesar, eliberare și consum</ActionLink>
  </WorkshopPanel>;
  else if (tab==="devize") content=<WorkshopPanel title="Devize și aprobare">
    <ValueList fields={[["Devize acceptate",data.accepted]]}/><ActionLink href={link(areas.quotations,{orderId:id})}>Vezi devizele ordinului</ActionLink>
    {mayEdit&&<ActionLink primary href={link(areas.quotations,{orderId:id,nou:"1"})}>Deviz nou</ActionLink>}
  </WorkshopPanel>;
  else if (tab==="calitate") content=<><WorkshopPanel title="Controlul calității și predare"><ValueList fields={[
      ["Rezultat QC",data.qualityPassed===null?null:data.qualityPassed?"Admis":"Respins"],["Notă QC",data.qualityNote],
      ["Predat la",data.deliveredAt?dateTime(data.deliveredAt):null],["Dovadă predare",data.handoverNote],
    ]}/></WorkshopPanel>
    {mayEdit&&data.stage==="quality"&&<OperationForm action="quality" id={id} tab={tab} revision={data.revision} title="Salvează controlul de calitate">
      <SelectField name="passed" label="Rezultat" options={["yes","no"]} labels={{yes:"Admis",no:"Respins"}}/>
      <TextField name="note" label="Rezultat și observații"/>
    </OperationForm>}
    {mayEdit&&<StageForm data={data} tab={tab}/>}
  </>;
  else if (tab==="audit") {
    const page=await api.get("/v1/staff/workshop/jobs/{id}/audit",{params:{id},query:pageQuery(query.offset,query.limit)});
    const actionNames:Record<string,string>={create:"Creare",update:"Editare",operation:"Operațiune",quality_review:"Control calitate",start:"Cronometru pornit",
      stop:"Cronometru oprit",manual:"Manoperă consemnată",...jobStates};
    content=<WorkshopPanel title="Istoric și audit"><DataTable columns={["Eveniment","Operator","Moment"]} rows={page.items.map(item=>({
      key:item.id,cells:[actionNames[item.action.split(".").at(-1)??""]??"Actualizare",item.actor??"—",dateTime(item.recordedAt)],
    }))}/><Pagination resize base={path} state={{tab}} page={page}/></WorkshopPanel>;
  } else content=<>
    <div className="showroom-panels"><WorkshopPanel title="Intervenție">
      <ValueList fields={[["Client",data.client],["Vehicul",data.manufacturer+" "+data.model],["Lucrări",data.summary],["Recepție",data.arrivedAt?dateTime(data.arrivedAt):null],
        ["Tehnician",data.technician??"Nealocat"],["Termen",data.expectedOn]]}/>
    </WorkshopPanel><WorkshopPanel title="Legături operaționale"><div className="showroom-actions">
      <ActionLink href={appointments+"/"+data.appointmentId}>Programare și recepție</ActionLink>
      <ActionLink href={link(areas.quotations,{orderId:id})}>Devize</ActionLink>{canParts&&<ActionLink href={link(areas.parts,{orderId:id})}>Consumabile</ActionLink>}
      {data.deliveredAt&&<ActionLink href={areas.history+"/"+id}>Istoric service</ActionLink>}
    </div></WorkshopPanel></div>
    {mayEdit&&<StageForm data={data} tab={tab}/>}
  </>;
  return <div className="taxonomy showroom-workspace operation-stack"><ActionLink href={areas.jobs}>Înapoi la ordine</ActionLink>
    <PageHeader title={data.reference} description={data.manufacturer+" "+data.model+" · "+data.location} icon={<ClipboardList size={24}/>}
      actions={mayEdit?<ActionLink href={path+"?tab=diagnoza"}>Editează ordinul</ActionLink>:undefined}/>
    <div className="showroom-actions"><WorkshopStatus state={data.stage} label={jobStates[data.stage]}/></div>
    <WorkshopTabs base={path} tabs={tabs} selected={tab}/>{query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}
    {content}
  </div>;
}
function StageForm({data,tab}:{data:Job;tab:string}) {
  type State=Exclude<keyof typeof jobStates,"completed">;
  const stateOptions:Partial<Record<keyof typeof jobStates,readonly State[]>>={
    open:["diagnosis","in_progress","awaiting_approval","awaiting_parts","cancelled"],diagnosis:["in_progress","awaiting_approval","awaiting_parts","cancelled"],
    awaiting_approval:["in_progress","diagnosis","awaiting_parts","cancelled"],awaiting_parts:["in_progress","diagnosis","awaiting_approval","cancelled"],
    in_progress:["quality","awaiting_approval","awaiting_parts","cancelled"],quality:data.qualityPassed?["handover","in_progress"]:["in_progress"],handover:["delivered"],
  };
  const options=stateOptions[data.stage];
  return options&&<OperationForm action="jobStage" id={data.id} tab={tab} revision={data.revision} title="Mută ordinul în etapa următoare"
    confirmation="Confirmi schimbarea etapei ordinului?">
    <SelectField name="stage" label="Etapă" options={options} labels={jobStates}/>
    <TextField name="note" label="Motiv sau dovadă de predare" optional/>
  </OperationForm>;
}
function OperationEditor({id,revision,selected,technicians}:{id:string;revision:number;selected?:Operation;technicians:Record<string,string>}) {
  return <>
    <OperationForm action="operation" id={id} tab="manopera" revision={revision} title="Salvează operațiunea">
      {selected&&<input type="hidden" name="operationId" value={selected.id}/>}
      <Field name="label" label="Operațiune" max={120} value={selected?.label}/>
      <Field name="minutes" label="Minute estimate" type="number" value={selected?.plannedMinutes?.toString()} optional/>
      <Drop name="technicianId" label="Tehnician" title="Nealocat" options={technicians} current={selected?.technicianId??undefined}/>
      <SelectField name="status" label="Stare operațiune" options={keys(operationStates)} labels={operationStates} value={selected?.status??"pending"}/>
      <TextField name="note" label="Note operațiune" value={selected?.notes} optional/>
    </OperationForm>
    {selected&&selected.status!=="cancelled"&&<>
      {selected.status!=="completed"&&<OperationForm action="time" id={id} tab="manopera" title={selected.running?"Oprește cronometrul":"Pornește cronometrul"}>
        <input type="hidden" name="operationId" value={selected.id}/>
        <input type="hidden" name="timeAction" value={selected.running?"stop":"start"}/>
      </OperationForm>}
      <OperationForm action="time" id={id} tab="manopera" title="Consemnează manopera">
        <input type="hidden" name="operationId" value={selected.id}/><input type="hidden" name="timeAction" value="manual"/>
        <Field name="minutes" label="Minute lucrate" type="number"/><Field name="note" label="Dovadă pontaj" max={250}/>
      </OperationForm>
    </>}
  </>;
}
