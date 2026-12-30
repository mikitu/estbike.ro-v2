import { registerCounts } from "../../lib/register-counts";
import { WorkQueue, QueueMetrics } from "../../components/work-queue";
import { CalendarCheck, Clock3, UserRoundMinus, ListChecks } from "lucide-react";
import "./service-register.css";
import Link from "next/link";
import { CalendarDays,ChevronLeft,ChevronRight,Eye,Pencil,Plus } from "lucide-react";
import type { CSSProperties } from "react";
import { ActionLink,IconAction } from "../../components/actions";
import { FilterToolbar } from "../../components/filter-toolbar";
import { DataTable,Feedback,Pagination,ValueList } from "../../components/management";
import { Field,SelectField,TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop } from "../showroom/directory";
import { keys,link,universeLabels } from "../showroom/model";
import { IntakeFields,Locations,OptionalPeople,TimeFields,WorkshopForm,WorkshopPanel,WorkshopStatus,WorkshopTabs } from "./controls";
import { appointmentStates,appointments,calendar,calendarRange,categoryNames,dateKey,hour,intake,monthMove,move,resourceTypes,
  serviceName,shortDay,today,weekDay,weekStart,type Appointment,type Options,type PlanningRow,type WorkContext } from "./model";
import "./workshop.css";

const scheduleTabs=[["","Calendar"],["agenda","Agendă"],["capacitate","Capacitate"]] as const;
const appointmentTabs=[["","Toate programările"],["azi","Astăzi"],["saptamana","Săptămâna curentă"],
  ["desfasurare","În desfășurare"],["nealocate","Nealocate"]] as const;
const tableColumns=["Programare","Data și ora","Client","Vehicul","Serviciu","Locație","Tehnician","Stare","Acțiuni"];

export async function WorkshopPlanning({api,principal,query,id,variant}:{id?:string;variant:"calendar"|"appointments"}&WorkContext) {
  const now=today(),day=dateKey(query.day)??now,path=variant==="calendar"?calendar:appointments;
  const views=["zi","saptamana","luna"] as const,view=views.find(item=>item===query.view)??"saptamana";
  const tabs=variant==="calendar"?scheduleTabs:appointmentTabs,tab=tabs.some(([key])=>key===query.tab)?query.tab!:"";
  const edit=query.edit==="1",locationId=reference(query.locationId),newDay=dateKey(query.newDay)??day;
  const permitted=hasAllPermissions(principal,["workshop.appointments.manage","locations.all"]);
  const canCreate=permitted&&hasAllPermissions(principal,["customers.read"]);
  const selectedId=reference(id)??reference(query.event);
  const [options,item]=await Promise.all([
    api.get("/v1/staff/workshop/planning/options",{query:{locationId}}),
    selectedId?api.get("/v1/staff/workshop/planning/{id}",{params:{id:selectedId}}):Promise.resolve(undefined),
  ]);
  const eventOptions=item?.locationId&&item.locationId!==locationId?
    await api.get("/v1/staff/workshop/planning/options",{query:{locationId:item.locationId}}):options;
  const dateBasis=calendarRange(day,view);
  const from=variant==="calendar"?dateBasis.from:tab==="azi"?now:tab==="saptamana"?weekStart(now):dateKey(query.from)??move(now,-7);
  const to=variant==="calendar"?dateBasis.to:tab==="azi"?now:tab==="saptamana"?move(weekStart(now),6):dateKey(query.to)??move(now,23);
  const invalidRange=to<from||Date.parse(to)-Date.parse(from)>=42*86400000;
  const q=query.q?.slice(0,120),technicianId=reference(query.technicianId),resourceId=reference(query.resourceId);
  const universe=keys(universeLabels).find(key=>key===query.universe),category=keys(categoryNames).find(key=>key===query.category);
  const status=tab==="desfasurare"?"in_progress":keys(appointmentStates).find(key=>key===query.status);
  const sort=query.sort==="desc"?"desc":"asc";
  const state={tab,view:variant==="calendar"?view:undefined,day,from:variant==="appointments"?from:undefined,to:variant==="appointments"?to:undefined,
    locationId,q,technicianId,resourceId,universe,category,status,sort:variant==="appointments"?sort:undefined};
  const stateUrl=(extra:Record<string,string|undefined>)=>link(path,{...state,...extra});
  const visual=variant==="calendar"&&!tab;
  const page=tab==="capacitate"||invalidRange?undefined:await api.get("/v1/staff/workshop/planning",{query:{
    ...pageQuery(query.offset,query.limit),limit:visual?100:pageQuery(query.offset,query.limit).limit,from,to,
    locationId,technicianId,resourceId,category,status,q,universe,sort,
    only:variant==="appointments"?(tab==="nealocate"?"unassigned":"appointments"):undefined,
  }});
  const capacity=tab==="capacitate"&&locationId?await api.get("/v1/staff/workshop/planning/capacity",{query:{locationId,day}}):undefined;
  const mainTitle=variant==="calendar"?"Calendar service":"Programări";
  const mainDescription=variant==="calendar"?"Planifică programările, disponibilitatea echipei tehnice și capacitatea atelierului.":
    "Gestionează programările, confirmările, recepția vehiculelor și alocarea resurselor.";
  const drawerReturn=variant==="appointments"&&item?path:stateUrl({});
  return <div className="taxonomy showroom-workspace workshop-workspace service-register operation-stack">
    <nav className="breadcrumbs" aria-label="Fir de navigare"><Link href="/operatiuni">KM0</Link> / Service și workshop / {mainTitle}</nav>
    <WorkQueue title={mainTitle} description={mainDescription} icon={CalendarDays} actions={<div className="showroom-actions">
      <ActionLink href={variant==="calendar"?intake:calendar}><CalendarDays size={16}/>{variant==="calendar"?"Vezi solicitările":"Vezi calendarul"}</ActionLink>
      {canCreate&&<ActionLink primary href={stateUrl({nou:"1"})}><Plus size={18}/>{variant==="calendar"?"Programare service":"Programare nouă"}</ActionLink>}
    </div>}>
    {query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}
    {page&&<><QueueMetrics label="Indicatori service" items={[
      {icon:CalendarDays,label:"Astăzi",value:page.summary.today,tone:"blue",href:link(appointments,{from,to,locationId,tab:"azi"}),active:tab==="azi"},
      {icon:CalendarCheck,label:"Confirmate în interval",value:page.summary.confirmed,tone:"green",href:link(appointments,{from,to,locationId,status:"confirmed"}),active:status==="confirmed"},
      {icon:Clock3,label:"În așteptare",value:page.summary.pending,tone:"orange",href:link(appointments,{from,to,locationId,status:"awaiting_confirmation"}),active:status==="awaiting_confirmation"},
      {icon:UserRoundMinus,label:"Nealocate",value:page.summary.unassigned,tone:"red",href:link(appointments,{from,to,locationId,tab:"nealocate"}),active:tab==="nealocate"},
      {icon:ListChecks,label:"Total în interval",value:page.summary.total,tone:"purple",href:link(appointments,{from,to,locationId,}),active:false}
    ]}/>
      <p className="taxonomy-soft">Perioada afișată · {shortDay.format(new Date(from))} – {shortDay.format(new Date(to))} · Ora României</p></>}
    <div className="workshop-navigation">
      <WorkshopTabs base={path} tabs={tabs} selected={tab} state={{locationId,day,view:variant==="calendar"?view:undefined}}/>
      {variant==="calendar"&&<nav aria-label="Perioada calendarului" className="showroom-actions">
        <IconAction label="Perioada anterioară" href={stateUrl({day:view==="luna"?monthMove(day,-1):move(day,-dateBasis.step)})}><ChevronLeft size={17}/></IconAction>
        <ActionLink href={stateUrl({day:now})}>Astăzi</ActionLink>
        <IconAction label="Perioada următoare" href={stateUrl({day:view==="luna"?monthMove(day,1):move(day,dateBasis.step)})}><ChevronRight size={17}/></IconAction>
        {!tab&&views.map(key=><Link key={key} className="km0-action" aria-current={key===view?"page":undefined} href={stateUrl({view:key})}>
          {{zi:"Zi",saptamana:"Săptămână",luna:"Lună"}[key]}</Link>)}
      </nav>}
    </div>
    <section className="table-card showroom-table-card">
      <FilterToolbar counts={registerCounts(page,"locationId technicianId resourceId category universe status")} automatic path={path} label="Filtre programări" resetHref={stateUrl({q:undefined,technicianId:undefined,resourceId:undefined,
        universe:undefined,category:undefined,status:undefined,locationId:undefined,offset:undefined})}
        resetFields={["q","technicianId","resourceId","universe","category","status","locationId"]}>
        <input type="hidden" name="tab" value={tab}/>
        <input type="hidden" name="limit" value={page?.limit ?? 25}/><input type="hidden" name="view" value={view}/>
        {variant==="calendar"?<label>Dată<input name="day" type="date" defaultValue={day}/></label>:
          !["azi","saptamana"].includes(tab)&&<><label>De la<input name="from" type="date" defaultValue={from}/></label>
            <label>Până la<input name="to" type="date" defaultValue={to}/></label></>}
        <Drop name="locationId" label="Locație" title="Toate atelierele" current={locationId}
          options={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))}/>
        {tab!=="capacitate"&&<>
          <SearchInput label="Caută programări" name="q" maxLength={120} defaultValue={q} placeholder="Caută client, vehicul, serviciu…"/>
          <Drop name="technicianId" label="Tehnician" title="Toți tehnicienii" current={technicianId}
            options={Object.fromEntries(options.technicians.map(item=>[item.id,item.name]))}/>
          <Drop name="resourceId" label="Resursă" title="Toate resursele" current={resourceId}
            options={Object.fromEntries(options.resources.map(item=>[item.id,item.name]))}/>
          <Drop name="category" label="Serviciu" title="Toate serviciile" current={category} options={categoryNames}/>
          <Drop name="universe" label="Univers" title="Toate universurile" current={universe} options={universeLabels}/>
          <Drop name="status" label="Stare" title="Toate stările" current={status} options={appointmentStates}/>
          {variant==="appointments"&&<Drop name="sort" label="Sortare" title="Cronologică" current={sort} options={{desc:"Cele mai recente"}}/>}
        </>}
      </FilterToolbar>
      {invalidRange&&<Feedback title="Interval invalid">Alege cel mult 42 de zile, în ordine cronologică.</Feedback>}
      {tab==="capacitate"&&(capacity&&locationId?<Capacity data={capacity} options={options} day={day} locationId={locationId} write={permitted}/>:
        <Feedback title="Alege atelierul">Selectează locația ca să vezi orarele, blocajele și încărcarea.</Feedback>)}
      {page&&(visual?<VisualCalendar rows={page.items} from={from} to={to} day={day} month={view==="luna"} href={stateUrl} write={canCreate}/>:
        <><DataTable columns={tableColumns} rows={page.items.map(row=>({key:row.id,cells:[
          <Link key="appointment" className="showroom-identity-link" href={variant==="appointments"?path+"/"+row.id:stateUrl({event:row.id})}>{row.reference??"Solicitare"}</Link>,
          formatted(row),row.client,[row.manufacturer,row.model,row.vehicleYear].filter(Boolean).join(" "),serviceName(row.category),
          row.location??"—",row.technician??"Nealocat",<WorkshopStatus key="status" state={row.status} label={appointmentStates[row.status]}/>,
          <div className="showroom-actions" key="actions">
            <IconAction href={variant==="appointments"?path+"/"+row.id:stateUrl({event:row.id})} label="Vezi programarea"><Eye size={16}/></IconAction>
            {permitted&&<IconAction href={stateUrl({event:row.id,edit:"1"})} label="Alocă intervalul"><Pencil size={16}/></IconAction>}
          </div>,
        ]}))} emptyTitle="Nicio programare în interval" emptyHint="Schimbă data sau filtrele ca să vezi alte programări."/>
        <Pagination resize base={path} page={page} state={state}/>
        </>)}
      {visual&&page?.hasMore&&<p className="notice">Calendarul afișează primele 100 de programări. <Link href={stateUrl({tab:"agenda"})}>Deschide agenda paginată</Link>.</p>}
    </section>
    </WorkQueue>
    {query.nou==="1"&&canCreate&&<TaxonomyDrawer title="Programare service" returnTo={stateUrl({})} editable>
      <WorkshopForm operation="create" parent={variant} state={state} title="Înregistrează solicitarea">
        <IntakeFields options={options} day={newDay} location={locationId}/>
        <p className="taxonomy-soft">După salvare poți aloca intervalul și confirma programarea.</p>
      </WorkshopForm>
    </TaxonomyDrawer>}
    {item&&<TaxonomyDrawer title={item.reference??"Programare service"} returnTo={drawerReturn} editable={edit&&permitted}>
      <AppointmentDetail item={item} write={permitted} edit={edit} options={eventOptions} parent={variant} state={state}/>
    </TaxonomyDrawer>}
  </div>;
}
function formatted(row:PlanningRow) {
  return shortDay.format(new Date(row.day))+(row.begin==null?" · Fără oră":" · "+hour(row.begin)+"–"+hour(row.end));
}
function VisualCalendar({rows,from,to,day,month,href,write}:{rows:PlanningRow[];from:string;to:string;day:string;month:boolean;
  href:(state:Record<string,string|undefined>)=>string;write:boolean;}) {
  const days=Array.from({length:(Date.parse(to)-Date.parse(from))/86400000+1},(_,index)=>move(from,index));
  const actual=rows.filter(row=>row.begin!==null&&row.end!==null);
  const start=actual.length?Math.floor(Math.min(...actual.map(row=>row.begin!))/60)*60:0;
  const finish=actual.length?Math.ceil(Math.max(...actual.map(row=>row.end!))/60)*60:0;
  const ticks=Array.from({length:(finish-start)/60+1},(_,index)=>start+index*60);
  const style={"--workshop-days":days.length>7?7:days.length,"--workshop-hours":Math.max(2,ticks.length-1)} as CSSProperties;
  return <>
    <div className="workshop-calendar-scroll" aria-label="Calendar programări" role="region" tabIndex={0}>
      <div className="workshop-grid" style={style} data-month={month||undefined} data-timed={Boolean(actual.length&&!month)||undefined}>
        {!month&&actual.length>0&&<div className="workshop-ticks"><span>Ora</span>{ticks.map(tick=><span key={tick}>{hour(tick)}</span>)}</div>}
        {days.map(date=>{
          const dayRows=rows.filter(row=>row.day===date),timed=dayRows.filter(row=>row.begin!==null&&row.end!==null);
          const groups=lanes(timed);
          return <section key={date} className="workshop-day" aria-label={weekDay.format(new Date(date))} data-today={date===today()||undefined}
            data-selected={date===day||undefined} data-outside={month&&date.slice(0,7)!==day.slice(0,7)||undefined}>
            <div className="workshop-day-head"><strong>{weekDay.format(new Date(date))}</strong>
              {write&&<IconAction label={"Solicitare nouă, "+weekDay.format(new Date(date))} href={href({nou:"1",newDay:date})}><Plus size={15}/></IconAction>}
            </div>
            {month?<div className="workshop-untimed">{dayRows.slice(0,4).map(row=><Event key={row.id} row={row} href={href({event:row.id})}/>)}
              {dayRows.length>4&&<ActionLink href={href({day:date,view:"zi"})}>Toate · {dayRows.length}</ActionLink>}</div>:
              <>{actual.length>0&&<div className="workshop-timed">
                {ticks.slice(1).map((tick,index)=><div key={tick} className="workshop-gridline" style={{top:(index+1)*44}} aria-hidden/>)}
                {groups.map(({row,lane,width})=><Event key={row.id} row={row} href={href({event:row.id})} style={{
                  top:(row.begin!-start)/(finish-start)*100+"%",minHeight:Math.max(30,(row.end!-row.begin!)*44/60),
                  insetInlineStart:lane/width*100+"%",width:100/width+"%",
                }}/>)}
              </div>}
              <div className="workshop-untimed">{dayRows.filter(row=>row.begin===null).map(row=><Event key={row.id} row={row} href={href({event:row.id})}/>)}</div></>}
          </section>;
        })}
      </div>
    </div>
    {!rows.length&&<Feedback title="Calendar liber în intervalul ales">Selectează altă perioadă sau înregistrează o solicitare.</Feedback>}
  </>;
}
function lanes(rows:PlanningRow[]) {
  const times:number[]=[],assigned=rows.slice().sort((a,b)=>a.begin!-b.begin!).map(row=>{
    let lane=times.findIndex(end=>end<=row.begin!);
    if (lane<0) lane=times.length;
    times[lane]=row.end!;
    return {row,lane};
  });
  return assigned.map(item=>({...item,width:Math.max(1,times.length)}));
}
function Event({row,href,style}:{row:PlanningRow;href:string;style?:CSSProperties}) {
  return <Link className="workshop-event" href={href} style={style} data-state={row.status}>
    <small>{hour(row.begin)??"Oră nealocată"} · {appointmentStates[row.status]}</small>
    <strong>{row.manufacturer} {row.model}</strong><small>{serviceName(row.category)}</small>
  </Link>;
}
export function AppointmentDetail({item,write,edit,options,parent,state}:{item:Appointment;write:boolean;edit:boolean;options:Options;
  parent:"calendar"|"appointments";state:Record<string,string|undefined>}) {
  const canSchedule=write&&["requested","awaiting_confirmation","confirmed"].includes(item.status);
  const here=parent==="appointments"?appointments+"/"+item.id:link(calendar,{...state,event:item.id});
  const editHref=here+(here.includes("?")?"&":"?")+"edit=1";
  return <>
    <div className="showroom-actions"><WorkshopStatus state={item.status} label={appointmentStates[item.status]}/>
      {item.reception&&<WorkshopStatus state={item.reception.outcome} label={item.reception.outcome==="arrived"?"Sosire înregistrată":"Neprezentare"}/>}
    </div>
    <WorkshopPanel title="Client și vehicul"><ValueList fields={[
      ["Client",item.client],["Telefon",item.phone],["Email",item.email],["Vehicul",[item.manufacturer,item.model,item.vehicleVersion,item.vehicleYear].filter(Boolean).join(" · ")],
      ["Serviciu",serviceName(item.category)],["Descriere",item.description],
    ]}/></WorkshopPanel>
    <WorkshopPanel title="Programare și resurse"><ValueList fields={[
      ["Data și ora",formatted(item)],["Atelier",item.location],["Tehnician",item.technician??"Nealocat"],["Resursă",item.resource??"Nealocată"],
      ["Note",item.note],["Sosire efectivă",item.reception?.arrivedAt?dateTime(item.reception.arrivedAt):null],
      ["Recepționat de",item.reception?.actor],["Kilometraj / ore",item.reception?.mileage?item.reception.mileage+" "+item.reception.readingUnit:null],
      ["Înmatriculare",item.reception?.registration],["Serie vehicul",item.reception?.serial],["Stare la recepție",item.reception?.condition],
    ]}/></WorkshopPanel>
    <div className="showroom-actions">
      <ActionLink href={intake+"/"+item.id}>Vezi solicitarea</ActionLink>
      {canSchedule&&!edit&&<ActionLink href={editHref}>Alocă / reprogramează</ActionLink>}
      {item.orderId?<><ActionLink href={link("/operatiuni/ordine",{orderId:item.orderId})}>Ordin de lucru</ActionLink>
        <ActionLink href={link("/operatiuni/devize",{orderId:item.orderId})}>Devize</ActionLink>
        <ActionLink href={link("/operatiuni/consumabile",{orderId:item.orderId})}>Consumabile</ActionLink></>:
        write&&["confirmed","in_progress"].includes(item.status)&&<ActionLink href={link("/operatiuni/ordine",{appointmentId:item.id})}>Creează ordin de lucru</ActionLink>}
    </div>
    {canSchedule&&edit&&<WorkshopForm operation="slot" id={item.id} parent={parent} state={state} version={item.version} title="Salvează intervalul">
      <Locations options={options.locations} value={item.locationId??state.locationId}/>
      <Field name="day" label="Data programării" type="date" value={item.day}/>
      <TimeFields begin={hour(item.begin)} end={hour(item.end)}/>
      <OptionalPeople options={options} technician={item.technicianId} resource={item.resourceId}/>
      <label><input type="checkbox" name="confirm" defaultChecked={item.status==="confirmed"}/> Confirmă programarea</label>
      <TextField name="note" label="Notă programare" max={1000} value={item.note??undefined} optional/>
    </WorkshopForm>}
    {canSchedule&&<WorkshopForm operation="cancel" id={item.id} parent={parent} state={state} version={item.version} title="Anulează programarea"
      confirmation="Confirmi anularea și eliberarea intervalului?"><Field name="reason" label="Motiv anulare" max={1000}/></WorkshopForm>}
    {write&&item.status==="confirmed"&&!item.reception&&<>
      <WorkshopForm operation="arrived" id={item.id} parent={parent} state={state} version={item.version} title="Înregistrează sosirea">
        <Field name="mileage" label="Citire odometru / contor" optional/>
        <Drop name="readingUnit" label="Unitate contor" title="Nespecificată" options={{km:"km",h:"ore"}}/>
        <Field name="registration" label="Număr înmatriculare" max={40} optional/>
        <Field name="serial" label="VIN / număr serie" max={120} optional/>
        <TextField name="issue" label="Sesizare client la sosire" max={1000} optional/>
        <TextField name="condition" label="Stare observată la recepție" max={1000} optional/>
      </WorkshopForm>
      {item.begin!==null&&<WorkshopForm operation="no_show" id={item.id} parent={parent} state={state} version={item.version}
        title="Înregistrează neprezentarea" confirmation="Confirmi că vehiculul nu a fost recepționat?">
        <Field name="reason" label="Motiv / observație" max={1000}/>
      </WorkshopForm>}
    </>}
  </>;
}
function Capacity({data,options,day,locationId,write}:{
  data:import("../../../../packages/contracts/api").components["schemas"]["WorkshopPlanningCapacity"];
  options:Options;day:string;locationId:string;write:boolean;
}) {
  const state={tab:"capacitate",day,locationId},weekday=String(new Date(day).getUTCDay()||7);
  const labels={location:"Atelier",technician:"Tehnician",resource:"Resursă"};
  return <div className="showroom-panel">
    <h2>Capacitate pentru {shortDay.format(new Date(day))}</h2><p>{data.unassigned} programări nealocate.</p>
    <DataTable columns={["Resursă","Tip","Program","Minute disponibile","Minute alocate","Blocaje"]} rows={data.rows.map(item=>({
      key:item.target+item.id,cells:[item.name,labels[item.target],item.open==null?"Necunoscut":hour(item.open)+"–"+hour(item.close),
        item.available??"Necunoscută",item.allocated,<div key="blocks">{item.blocks.map(block=><div key={block.id}>{hour(block.begin)}–{hour(block.end)} · {block.reason}
          {write&&<WorkshopForm operation="unblock" id={block.id} parent="calendar" state={state}
            title="Eliberează intervalul" confirmation="Confirmi eliberarea intervalului?"/>}</div>)}</div>],
    }))}/>
    {write&&<div className="showroom-panels">
      <WorkshopForm operation="hours" parent="calendar" state={state} title="Configurează programul">
        <input type="hidden" name="locationId" value={locationId}/><input type="hidden" name="weekday" value={weekday}/>
        <p className="taxonomy-soft">Pentru programul atelierului, lasă tehnicianul și resursa nealocate. Programul se aplică acestei zile a săptămânii.</p>
        <OptionalPeople options={options}/><TimeFields/>
      </WorkshopForm>
      <WorkshopForm operation="resource" parent="calendar" state={state} title="Salvează resursa">
        <input type="hidden" name="locationId" value={locationId}/>
        <Drop name="resourceId" label="Resursă existentă" title="Resursă nouă" options={Object.fromEntries(options.resources.map(item=>[item.id,item.name]))}/>
        <Field name="name" label="Denumire resursă" max={120}/>
        <SelectField name="resourceType" label="Tip resursă" options={keys(resourceTypes)} labels={resourceTypes}/>
        <SelectField name="active" label="Stare resursă" options={["true","false"]} labels={{true:"Activă",false:"Inactivă"}} value="true"/>
      </WorkshopForm>
      <WorkshopForm operation="block" parent="calendar" state={state} title="Blochează intervalul">
        <input type="hidden" name="locationId" value={locationId}/><input type="hidden" name="day" value={day}/>
        <OptionalPeople options={options}/><TimeFields/><Field name="reason" label="Motiv / absență" max={250}/>
      </WorkshopForm>
    </div>}
  </div>;
}
