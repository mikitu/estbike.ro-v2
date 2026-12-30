import { registerCounts } from "../lib/register-counts";
import { CataloguePicker } from "../components/catalogue-picker";
import { ActionLink } from "../components/actions";
import Link from "next/link";
import { FilterToolbar } from "../components/filter-toolbar";
import type { Principal } from "../lib/access";
import { DataTable, Feedback, Pagination, ValueList } from "../components/management";
import { Action, Field } from "../components/operations";
import { date, dateTime, pageQuery, reference, requestStatus, requestStatuses } from "../lib/presentation";
import type { Km0Api } from "../lib/staff-api";
import type { components } from "../../../packages/contracts/api";

type Request = components["schemas"]["Request"];
type RequestDetail = components["schemas"]["RequestDetail"];
const categories: Record<string, string> = {
  intretinere: "Întreținere", frane: "Frâne", suspensie: "Suspensie",
  diagnoza: "Diagnoză", upgrade: "Upgrade", sezonier: "Sezonier", alta: "Altele",
};

export function subject(item: Request) {
  if (item.kind === "appointment") return [item.vehicle.manufacturer, item.vehicle.model].filter(Boolean).join(" ");
  return [item.context.manufacturer, item.context.model].filter(Boolean).join(" ") || "Cerere de ofertă";
}

export function WorkflowStatus({ status }: { status: Request["status"] }) {
  return <span className="status" data-status={status}>{requestStatuses[status]}</span>;
}

function Detail({ item }: { item: RequestDetail }) {
  return <><section className="table-card message">
    <h2>{subject(item)}</h2>
    <ValueList fields={[
      ["Referință", <code key="id">{item.id}</code>], ["Status", <WorkflowStatus key="status" status={item.status} />],
      ["Client", item.contact.name], ["E-mail", item.contact.email], ["Telefon", item.contact.phone],
      ["Creată", dateTime(item.createdAt)], ["Actualizată", dateTime(item.updatedAt)], ["Versiune", item.version],
      ...(item.kind === "appointment" ? [
        ["Categorie", categories[item.categoryId]], ["Descriere", item.description], ["Notițe", item.notes],
        ["Data preferată", date(item.preferredDate)], ["Data confirmată", date(item.confirmedDate)], ["Locație solicitată", item.workshopLocationId],
      ] as const : [["Mesaj", item.message]] as const),
    ]} />
    {item.kind === "vehicle-enquiry" && Object.keys(item.context).length > 0 && <>
      <h3>Contextul cererii</h3><ValueList fields={Object.entries(item.context)} />
    </>}
  </section>
  <section className="table-card message"><h2>Istoricul statusului</h2>
    <ol className="timeline">{item.history.map((event, index) => <li key={index}>
      <time dateTime={event.changedAt}>{dateTime(event.changedAt)}</time>{" · "}<strong>{requestStatuses[event.toStatus]}</strong>
      {event.changedBy && <><br /><code>{event.changedBy}</code></>}
      {event.note && <p>{event.note}</p>}
    </li>)}</ol>
  </section></>;
}

export async function Requests({ api, principal, id, path, query, sales, confirmed }: {
  api: Km0Api; principal: Principal; id?: string; path: string; query: Record<string, string | undefined>; sales: boolean; confirmed: boolean;
}) {
  if (id) {
    const recordId = reference(id);
    if (!recordId) return <Feedback title="Referință invalidă">Verifică identificatorul solicitării.</Feedback>;
    if (sales) {
      const item = await api.get("/v1/staff/sales/enquiries/{id}", { params: { id: recordId } });
      return <div className="operation-stack"><Link href={path}>Înapoi la listă</Link><Detail item={item} />
        <div><ActionLink href={"/operatiuni/oferte?enquiryId="+item.id}>Oferte asociate</ActionLink></div>
        <section className="table-card message"><h2>Alocare</h2>
          <ValueList fields={[["Operator curent", item.assignedToName ?? "Nealocată"]]} />
          {item.assignments.length > 0 && <ol className="timeline">{item.assignments.map((event) =>
            <li key={event.version}>{dateTime(event.changedAt)} · {event.staffName}</li>)}</ol>}
        </section>
        <Action operation="assign" principal={principal} target={item.id} title="Alocă solicitarea">
          <input type="hidden" name="version" value={item.version} /><CataloguePicker kind="salesAssignee" name="staffId" label="Operator eligibil" scope={item.id} />
        </Action>
      </div>;
    }
    const item = await api.get("/v1/staff/workshop/appointments/{id}", { params: { id: recordId } });
    return <div className="operation-stack"><Link href={path}>Înapoi la listă</Link><Detail item={item} />
      {item.confirmedDate && ["confirmed","in_progress"].includes(item.status) && principal.permissions.includes("workshop.appointments.manage") &&
        <div><ActionLink href={"/operatiuni/ordine?appointmentId="+item.id}>Creează ordin de lucru</ActionLink></div>}
      {["awaiting_confirmation", "confirmed", "requested"].includes(item.status) &&
        <Action operation="confirm" principal={principal} target={item.id} title="Confirmă programarea">
          <input type="hidden" name="version" value={item.version} />
          <Field type="date" name="confirmedDate" label="Data confirmată" value={item.confirmedDate} />
          <Field name="note" label="Notă" optional max={500} />
        </Action>}
    </div>;
  }

  const status = confirmed ? "confirmed" : requestStatus(query.status);
  const filters = { ...pageQuery(query.offset, query.limit), status };
  const assignedTo=sales?reference(query.assignedTo):undefined;
  const page = sales ? await api.get("/v1/staff/sales/enquiries", { query: {...filters,assignedTo} })
    : await api.get("/v1/staff/workshop/appointments", { query: filters });
  return <div className="operation-stack">
    {!confirmed && <FilterToolbar counts={registerCounts(page,"status assignedTo")} automatic path={path} className="table-card query-tools" label="Filtre solicitări"
      resetHref={status || assignedTo ? path + "?limit=" + page.limit : undefined}>
      <input type="hidden" name="limit" value={page.limit} />
      <label>Stare<select name="status" defaultValue={status ?? ""}>
        <option value="">Toate stările</option>
        {Object.entries(requestStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      {sales&&<CataloguePicker key={assignedTo??"all"} combobox applyOnSelection kind="salesAssignee" name="assignedTo" label="Responsabil" required={false}
        selected={assignedTo?{id:assignedTo,label:"Responsabil selectat"}:undefined}/>}
    </FilterToolbar>}
    <DataTable columns={["Solicitare", "Client", "Creată", "Status"]} rows={page.items.map((item) => ({
      key: item.id, cells: [<Link key="title" href={path + "/" + item.id}>{subject(item)}</Link>, item.contact.name,
        dateTime(item.createdAt), <WorkflowStatus key="status" status={item.status} />],
    }))} />
    <Pagination resize base={path} state={{ status: confirmed ? undefined : status,assignedTo }} page={page} />
  </div>;
}
