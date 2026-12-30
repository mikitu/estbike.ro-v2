import { registerCounts } from "../lib/register-counts";
import { FilterToolbar } from "../components/filter-toolbar";
import { StatusLinks } from "../components/status-links";
import { ActionLink } from "../components/actions";
import { CataloguePicker } from "../components/catalogue-picker";
import { DataTable, Feedback, Pagination } from "../components/management";
import { Action, Field, SelectField, TextField } from "../components/operations";
import { Register, searchParams } from "../components/register";
import { hasAllPermissions } from "../lib/access";
import { currencies } from "../lib/operations";
import { date, dateTime, pageQuery, reference } from "../lib/presentation";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import type { RegisterProps } from "./supply";

const states = { open:"Deschis",in_progress:"În lucru",completed:"Finalizat",cancelled:"Anulat" } as const;
const offers = { draft:"Ciornă",issued:"Emisă",accepted:"Acceptată",withdrawn:"Retrasă" } as const;
const workshopWrite = ["workshop.appointments.manage","locations.all"];
const saleWrite = ["sales.enquiries.update","sales.enquiries.read"];

function link(path:string,params:Record<string,string|undefined>) {
  const query = new URLSearchParams();
  for (const [key,value] of Object.entries(params)) if(value) query.set(key,value);
  return query.size ? path+"?"+query : path;
}

export async function WorkshopWork({ api,principal,path,query,section }: RegisterProps & { section:"ordine"|"istoric"|"echipa" }) {
  const canWrite = hasAllPermissions(principal,workshopWrite);
  const locationId = reference(query.locationId);
  const directory = canWrite || section==="echipa" ? await api.get("/v1/staff/locations",{}) : undefined;
  const locations = directory?.items.filter(item=>item.capabilities.includes("workshop")) ?? [];
  if (section==="echipa") {
    const page = await api.get("/v1/staff/workshop/team",{ query:{ ...pageQuery(query.offset,query.limit),locationId } });
    const state = { locationId,limit:String(page.limit),offset:String(page.offset) };
    const person = page.items.find(item=>item.staffId===query.staffId && item.locationId===query.workshopId);
    return <div className="operation-stack">
      <FilterToolbar counts={registerCounts(page,"locationId")} automatic path={path} label="Filtre atelier" className="table-card query-tools" resetHref={link(path,{limit:String(page.limit)})}>
        <input type="hidden" name="limit" value={page.limit}/>
        <label>Atelier<select name="locationId" defaultValue={locationId??""}><option value="">Toate atelierele</option>
          {locations.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      </FilterToolbar>
      {canWrite && <div><ActionLink primary href={link(path,{ ...state,nou:"1" })}>Adaugă membru</ActionLink></div>}
      <DataTable emptyTitle="Echipa nu are încă membri în această selecție" columns={["Atelier","Nume","Stare","Acțiuni"]}
        rows={page.items.map(item=>({ key:item.locationId+item.staffId,cells:[item.location,item.name,item.active?"Activ":"Inactiv",
          canWrite ? <ActionLink key="edit" href={link(path,{ ...state,workshopId:item.locationId,staffId:item.staffId })}>Gestionează</ActionLink> : "—",
        ] }))} />
      <Pagination resize base={path} state={{ locationId }} page={page} />
      {canWrite && (query.nou==="1"||person) && <TaxonomyDrawer title={person?"Gestionează membrul":"Adaugă membru"} returnTo={link(path,state)} editable>
        <Action principal={principal} operation="workshopTeam" title="Salvează membrul">
          {person ? <><p>{person.name} · {person.location}</p><input type="hidden" name="staffId" value={person.staffId} />
            <input type="hidden" name="locationId" value={person.locationId} /></> : <>
            <label>Atelier<select name="locationId" defaultValue={locationId??""} required><option value="">Alege un atelier</option>
              {locations.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
            <CataloguePicker kind="staff" name="staffId" label="Membru staff" />
          </>}
          <input type="hidden" name="revision" value={person?.revision??"nou"} />
          <label>Stare<select name="active" defaultValue={person?.active===false?"0":"1"}>
            <option value="1">Activ</option><option value="0">Inactiv</option></select></label>
        </Action>
      </TaxonomyDrawer>}
    </div>;
  }
  const orderId = reference(query.orderId);
  const status = section==="istoric" ? "completed" : Object.keys(states).find(key=>key===query.status) as keyof typeof states|undefined;
  const page = await api.get("/v1/staff/workshop/orders",{ query:{ ...searchParams(query),status,orderId } });
  const state = { status,orderId,q:query.q,limit:String(page.limit),offset:String(page.offset) };
  const back = link(path,state);
  const selected = page.items.find(item=>item.id===query.edit);
  const appointmentId = reference(query.appointmentId);
  const appointmentResult = appointmentId && canWrite && section==="ordine"
    ? await api.get("/v1/staff/workshop/appointments/{id}",{ params:{ id:appointmentId } }) : undefined;
  const appointment = appointmentResult?.kind==="appointment" ? appointmentResult : undefined;
  const eligible = appointment && ["confirmed","in_progress"].includes(appointment.status) && appointment.confirmedDate;
  const assignedLocation = locations.find(item=>item.id===appointment?.workshopLocationId||item.slug===appointment?.workshopLocationId);
  return <Register path={path} query={query} state={{ status,orderId }} page={page}
    hint={section==="istoric"?"Ordinele finalizate, cu programarea și atelierul asociat.":"Ordine de lucru pornite din programări confirmate."}
    search="Caută ordin, vehicul sau atelier"
    controls={section==="ordine" && <><StatusLinks page={page} options={states} link={key=>link(path,{status:key,q:query.q,orderId})}/>{(status||orderId)&&<ActionLink href={path}>Toate ordinele</ActionLink>}</>}
    action={section==="ordine"&&canWrite?{ href:"/operatiuni/calendar",label:"Alege o programare" }:undefined}>
    <DataTable columns={["Vehicul","Atelier","Lucrări","Tehnician","Stare","Finalizat","Acțiuni"]}
      rows={page.items.map(item=>({ key:item.id,cells:[item.manufacturer+" "+item.model,item.location,item.summary,item.technician??"—",
        states[item.status],item.finishedAt?dateTime(item.finishedAt):"—",
        <div key="links"><ActionLink href={"/operatiuni/programari/"+item.appointmentId}>Programare</ActionLink>
          <ActionLink href={"/operatiuni/devize?orderId="+item.id}>Devize</ActionLink>
          {hasAllPermissions(principal,["inventory.read","locations.read"])&&<ActionLink href={"/operatiuni/consumabile?orderId="+item.id}>Consumabile</ActionLink>}
          {section==="ordine"&&canWrite&&["open","in_progress"].includes(item.status)&&
            <ActionLink href={link(path,{ ...state,edit:item.id })}>Gestionează ordinul</ActionLink>}</div>,
      ] }))} />
    {eligible && appointment && <TaxonomyDrawer title="Ordin de lucru nou" returnTo={back} editable>
      <p>{appointment.vehicle.manufacturer} {appointment.vehicle.model} · {date(appointment.confirmedDate)}</p>
      <Action principal={principal} operation="workshopOrderCreate" title="Creează ordinul">
        <input type="hidden" name="appointmentId" value={appointment.id} />
        <label>Atelier<select name="locationId" defaultValue={assignedLocation?.id??""} required><option value="">Alege atelierul</option>
          {locations.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <TextField name="summary" label="Lucrări solicitate" />
      </Action>
    </TaxonomyDrawer>}
    {appointmentId && !eligible && <Feedback title="Programarea trebuie confirmată" />}
    {selected && canWrite && ["open","in_progress"].includes(selected.status) &&
      <TaxonomyDrawer title="Gestionează ordinul de lucru" returnTo={back} editable>
        <Action principal={principal} operation="workshopOrderUpdate" target={selected.id} title="Salvează ordinul">
          <input type="hidden" name="revision" value={selected.revision} />
          <TextField name="summary" label="Lucrări" value={selected.summary} />
          <SelectField name="status" label="Stare" options={selected.status==="open"?["open","in_progress","cancelled"]:["in_progress","completed","cancelled"]}
            labels={states} value={selected.status} />
          <CataloguePicker kind="staff" name="technicianId" label="Tehnician din echipa atelierului" required={false}
            selected={selected.technicianId?{ id:selected.technicianId,label:selected.technician??selected.technicianId }:undefined} />
        </Action>
      </TaxonomyDrawer>}
  </Register>;
}

export async function CommercialOffers({ api,principal,path,query }:RegisterProps) {
  const enquiryId = reference(query.enquiryId);
  const canWrite = hasAllPermissions(principal,saleWrite);
  const canCreate = canWrite && hasAllPermissions(principal,["vehicles.read"]);
  const page = await api.get("/v1/staff/sales/offers",{ query:{ ...searchParams(query),enquiryId } });
  const state = { enquiryId,q:query.q,limit:String(page.limit),offset:String(page.offset) };
  const current = page.items.find(item=>item.id===query.edit);
  const enquiry = query.nou==="1" && enquiryId && canCreate
    ? await api.get("/v1/staff/sales/enquiries/{id}",{ params:{ id:enquiryId } }) : undefined;
  return <Register path={path} query={query} state={{ enquiryId }} page={page}
    hint="Oferte asociate solicitărilor. Acceptarea se consemnează pe baza unei referințe de la client."
    search="Caută după client, vehicul sau referință"
    action={canCreate?{ href:enquiryId?link(path,{ enquiryId,nou:"1" }):"/operatiuni/solicitari",label:enquiryId?"Ofertă nouă":"Alege solicitarea" }:undefined}>
    <DataTable columns={["Solicitare","Listare","Valoare","Valabilă până la","Stare","Acțiuni"]}
      rows={page.items.map(item=>({ key:item.id,cells:[
        <ActionLink key="lead" href={"/operatiuni/solicitari/"+item.enquiryId}>{item.customer}</ActionLink>,item.listing,
        new Intl.NumberFormat("ro-RO",{ style:"currency",currency:item.currency }).format(Number(item.amountMinor)/100),
        date(item.validUntil),item.expired&&item.status==="issued"?"Expirată":offers[item.status],
        canWrite ? <ActionLink key="edit" href={link(path,{ ...state,edit:item.id })}>Deschide oferta</ActionLink> : item.acceptanceReference??"—",
      ] }))} />
    {enquiry && !["cancelled","completed"].includes(enquiry.status) && <TaxonomyDrawer title="Ofertă comercială nouă" returnTo={link(path,state)} editable>
      <p>{enquiry.contact.name}</p>
      <Action principal={principal} operation="offerCreate" title="Salvează oferta">
        <input type="hidden" name="enquiryId" value={enquiry.id} />
        <CataloguePicker kind="listing" name="listingId" label="Listare comercială" />
        <OfferFields />
      </Action>
    </TaxonomyDrawer>}
    {current && <TaxonomyDrawer title="Ofertă comercială" returnTo={link(path,state)}>
      <p>{current.listing} · {offers[current.status]}</p>
      <p>{current.terms}</p>
      {current.acceptanceReference && <p>Referința acceptării · {current.acceptanceReference}</p>}
      {current.status==="accepted"&&canWrite&&<ActionLink href={"/operatiuni/comenzi?offerId="+current.id}>Înregistrează comanda</ActionLink>}
      {current.status==="draft" && canWrite && <Action principal={principal} operation="offerEdit" target={current.id} title="Salvează modificările">
        <input type="hidden" name="revision" value={current.revision} /><OfferFields current={current} />
      </Action>}
      {current.status==="draft" && !current.expired && canWrite && <OfferState principal={principal} offer={current} mode="issue" title="Marchează ca emisă" />}
      {current.status==="issued" && !current.expired && canWrite && <OfferState principal={principal} offer={current} mode="accept" title="Înregistrează acceptarea" />}
      {["draft","issued"].includes(current.status) && canWrite &&
        <OfferState principal={principal} offer={current} mode="withdraw" title="Retrage oferta" />}
    </TaxonomyDrawer>}
  </Register>;
}

function OfferFields({ current }: { current?:{ terms:string;currency:typeof currencies[number];validUntil:string;amountMinor:string } }) {
  return <>
    <TextField name="terms" label="Condiții ofertate" value={current?.terms} />
    <SelectField name="currency" label="Monedă" options={currencies} value={current?.currency??"RON"} />
    <label>Valoare ofertată<input name="amount" inputMode="decimal" required defaultValue={current?String(Number(current.amountMinor)/100):""} /></label>
    <Field name="validUntil" label="Valabilă până la" type="date" value={current?.validUntil} />
  </>;
}

function OfferState({ principal,offer,mode,title }:{ principal:RegisterProps["principal"];offer:{ id:string;revision:number };
  mode:"issue"|"accept"|"withdraw";title:string }) {
  return <Action principal={principal} operation="offerState" target={offer.id} title={title} confirmation="Confirmi actualizarea stării ofertei?">
    <input type="hidden" name="revision" value={offer.revision} /><input type="hidden" name="mode" value={mode} />
    {mode==="accept"&&<Field name="reference" label="Referința acceptării clientului" max={120} />}
  </Action>;
}
