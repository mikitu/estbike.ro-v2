import Link from "next/link";
import { hasAllPermissions, type Principal } from "../lib/access";
import { reportPermissions } from "../lib/navigation";
import type { Km0Api } from "../lib/staff-api";
import { DataTable, Feedback } from "../components/management";
import { Field } from "../components/operations";
import { subject, WorkflowStatus } from "./requests";
import { dateTime, reference } from "../lib/presentation";

export async function Dashboard({ api, principal, report, query }: {
  api: Km0Api; principal: Principal; report: boolean; query: Record<string, string | undefined>;
}) {
  if (!hasAllPermissions(principal, reportPermissions)) {
    return <Feedback title="Indicatori indisponibili pentru acest cont">Folosește secțiunile disponibile din meniu.</Feedback>;
  }
  const locationId = report ? reference(query.locationId) : undefined;
  if (report && query.locationId && !locationId) return <Feedback title="Locație invalidă">Folosește UUID-ul unei locații de service.</Feedback>;
  const [summary, sales, service] = await Promise.all([
    api.get("/v1/staff/dashboard", { query: report ? { from: query.from || undefined, until: query.until || undefined, locationId } : {} }),
    report ? null : api.get("/v1/staff/sales/enquiries", { query: { limit: 5 } }),
    report ? null : api.get("/v1/staff/workshop/appointments", { query: { limit: 5 } }),
  ]);
  const activity = [...(sales?.items ?? []), ...(service?.items ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 5);
  const cards = [["Oferte noi", summary.newEnquiries], ["Programări în așteptare", summary.pendingAppointments]] as const;
  return <div className="operation-stack">
    {report && <form className="table-card query-tools">
      <Field name="from" label="De la" type="date" value={query.from} optional />
      <Field name="until" label="Până la (exclusiv)" type="date" value={query.until} optional />
      <Field name="locationId" label="UUID locație service" value={locationId} optional max={36} />
      <button className="action-button">Aplică</button>
    </form>}
    <div className="summary-cards">{cards.map(([title, count]) => <div className="summary-card metric" key={title}>
      <span>{title}</span><strong>{count === undefined ? "—" : count.toLocaleString("ro-RO")}</strong>
      {count === undefined && <small>Indisponibil pentru filtrul curent</small>}
    </div>)}</div>
    {!report && <>
      <h2>Solicitări recente</h2>
      <DataTable columns={["Solicitare", "Data", "Status"]} rows={activity.map((item) => ({
        key: item.id, cells: [<Link key="request" href={`/operatiuni/${item.kind === "appointment" ? "service" : "solicitari"}/${item.id}`}>{subject(item)}</Link>,
          dateTime(item.createdAt), <WorkflowStatus key="status" status={item.status} />],
      }))} />
    </>}
  </div>;
}
