import { ActionLink } from "../components/actions";
import { CataloguePicker } from "../components/catalogue-picker";
import { DataTable, Feedback, Pagination } from "../components/management";
import { Action, Field } from "../components/operations";
import { Register, searchParams } from "../components/register";
import { hasAllPermissions } from "../lib/access";
import { dateTime, pageQuery, reference } from "../lib/presentation";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import type { RegisterProps } from "./supply";

const orders = { recorded:"Înregistrată",fulfilled:"Predată",cancelled:"Anulată" } as const;
const returns = { recorded:"Înregistrat",received:"Recepționat",closed:"Închis",cancelled:"Anulat" } as const;
const money = (minor:string,currency:string) => {
  const amount = BigInt(minor);
  return new Intl.NumberFormat("ro-RO",{ style:"currency",currency }).formatToParts(amount/100n)
    .map(part=>part.type==="fraction"?String(amount%100n).padStart(2,"0"):part.value).join("");
};

function href(path:string, state:Record<string,string|undefined>) {
  const query = new URLSearchParams();
  for (const [key,value] of Object.entries(state)) if (value) query.set(key,value);
  return query.size ? path+"?"+query : path;
}

export async function SalesRegister(props:RegisterProps & { section:"comenzi"|"retururi"|"performanta-vanzari"|"activitate-clienti" }) {
  const { api,principal,path,query,section } = props;
  const canWrite = hasAllPermissions(principal,["sales.enquiries.read","sales.enquiries.update"]);
  const canReadCustomers = hasAllPermissions(principal,["customers.read"]);
  if (section==="performanta-vanzari") {
    const today = new Intl.DateTimeFormat("sv-SE",{ timeZone:"Europe/Bucharest" }).format(new Date());
    const to = query.to ?? today;
    const from = query.from ?? new Date(Date.parse(today)-30*86_400_000).toISOString().slice(0,10);
    const page = await api.get("/v1/staff/sales/performance",{ query:{ ...pageQuery(query.offset,query.limit),from,to } });
    return <div className="operation-stack">
      <form action={path} className="table-card query-tools">
        <Field name="from" label="De la" type="date" value={from} /><Field name="to" label="Până la" type="date" value={to} />
        <button className="action-button">Aplică intervalul</button>
      </form>
      <p>Valori ale comenzilor înregistrate, separate pe monedă și stare.</p>
      <DataTable columns={["Monedă","Stare","Comenzi","Valoare înregistrată"]} rows={page.items.map(item=>({ key:item.currency+item.status,
        cells:[item.currency,orders[item.status],item.count,money(item.amountMinor,item.currency)],
      }))} />
      <Pagination resize base={path} state={{ from,to }} page={page} />
    </div>;
  }
  const orderId = reference(query.orderId);
  if (section==="retururi") {
    const page = await api.get("/v1/staff/sales/returns",{ query:{ ...searchParams(query),orderId } });
    const state = { orderId,q:query.q,limit:String(page.limit),offset:String(page.offset) };
    const current = page.items.find(item=>item.id===query.edit);
    const order = canWrite && orderId && query.nou==="1" ? (await api.get("/v1/staff/sales/orders",{ query:{ orderId,limit:1 } })).items[0] : undefined;
    return <Register path={path} query={query} state={{ orderId }} page={page} hint="Recepția și închiderea retururilor din registrul comercial." search="Caută comandă sau motiv"
      action={canWrite?{ href:orderId?href(path,{ orderId,nou:"1" }):"/operatiuni/comenzi",label:orderId?"Retur nou":"Alege comanda" }:undefined}>
      <DataTable columns={["Comandă","Motiv","Stare","Concluzie","Acțiuni"]} rows={page.items.map(item=>({ key:item.id,cells:[
        <ActionLink key="order" href={href("/operatiuni/comenzi",{ orderId:item.orderId })}>{item.orderReference}</ActionLink>,
        item.reason,returns[item.status],item.resolution??"—",
        canWrite&&["recorded","received"].includes(item.status)?<ActionLink key="manage" href={href(path,{ ...state,edit:item.id })}>Gestionează returul</ActionLink>:"—",
      ] }))} />
      {order && order.status==="fulfilled" && !order.returned && <TaxonomyDrawer title="Retur nou" returnTo={href(path,state)} editable>
        <p>{order.reference}</p>
        <Action principal={principal} operation="recordReturn" title="Înregistrează returul">
          <input type="hidden" name="orderId" value={order.id} /><Field name="reason" label="Motiv" max={120} />
        </Action>
      </TaxonomyDrawer>}
      {canWrite&&current&&["recorded","received"].includes(current.status)&&<TaxonomyDrawer title="Gestionează returul" returnTo={href(path,state)}>
        <Action principal={principal} operation="changeReturn" target={current.id} confirmation="Confirmi schimbarea stării returului?"
          title={current.status==="received"?"Închide returul":"Confirmă recepția"}>
          <input type="hidden" name="revision" value={current.revision} /><input type="hidden" name="status" value={current.status==="received"?"closed":"received"} />
          {current.status==="received"&&<Field name="resolution" label="Concluzie / referință document" max={120} />}
        </Action>
        {current.status==="recorded"&&<Action principal={principal} operation="changeReturn" target={current.id} title="Anulează returul"
          confirmation="Confirmi anularea returului?">
          <input type="hidden" name="revision" value={current.revision} /><input type="hidden" name="status" value="cancelled" />
        </Action>}
      </TaxonomyDrawer>}
    </Register>;
  }
  const customerId = canReadCustomers ? reference(query.customerId) : undefined;
  if (section==="activitate-clienti"&&!customerId) return <div className="operation-stack">
    <form action={path} className="table-card message">
      <CataloguePicker kind="customer" name="customerId" label="Client CRM" />
      <button className="action-button">Vezi comenzile asociate</button>
    </form>
  </div>;
  const page = await api.get("/v1/staff/sales/orders",{ query:{ ...searchParams(query),customerId,orderId } });
  const state = { customerId,orderId,q:query.q,limit:String(page.limit),offset:String(page.offset) };
  const current = page.items.find(item=>item.id===query.edit);
  const offerId = reference(query.offerId);
  const offer = canWrite && offerId && section==="comenzi"
    ? (await api.get("/v1/staff/sales/offers",{ query:{ q:offerId,limit:1 } })).items.find(item=>item.id===offerId) : undefined;
  return <Register path={path} query={query} state={{ customerId,orderId }} page={page}
    hint={section==="activitate-clienti"?"Comenzile legate explicit de clientul din CRM.":"Comenzi interne din oferte acceptate. Datele despre plăți și facturi provin din integrările comerciale."}
    search="Caută referință sau client" action={section==="comenzi"&&canWrite?{ href:"/operatiuni/oferte",label:"Alege oferta acceptată" }:undefined}>
    <DataTable columns={["Referință","Client","Valoare ofertată","Stare","Înregistrată","Acțiuni"]} rows={page.items.map(item=>({ key:item.id,cells:[
      item.reference,item.customer,money(item.amountMinor,item.currency),orders[item.status],dateTime(item.createdAt),
      <div key="actions">
        {item.status==="recorded"&&canWrite&&section==="comenzi"&&<ActionLink href={href(path,{ ...state,edit:item.id })}>Gestionează comanda</ActionLink>}
        {item.status==="fulfilled"&&section==="comenzi"&&<ActionLink href={href("/operatiuni/retururi",{ orderId:item.id,nou:item.returned?undefined:"1" })}>
          {item.returned?"Vezi returul":"Retur nou"}</ActionLink>}
        {section==="activitate-clienti"&&<ActionLink href={href("/operatiuni/comenzi",{ orderId:item.id })}>Vezi comanda</ActionLink>}
      </div>,
    ] }))} />
    {offer?.status==="accepted"&&<TaxonomyDrawer title="Comandă nouă din ofertă" returnTo={href(path,state)} editable>
      <p>{offer.customer} · {offer.listing} · {money(offer.amountMinor,offer.currency)}</p>
      <Action principal={principal} operation="recordOrder" title="Înregistrează comanda">
        <input type="hidden" name="offerId" value={offer.id} />
        <Field name="reference" label="Referință comandă" max={120} />
        {canReadCustomers&&<CataloguePicker kind="customer" name="customerId" label="Client CRM opțional" required={false} />}
      </Action>
    </TaxonomyDrawer>}
    {offerId&&!offer&&<Feedback title="Ofertă indisponibilă" />}
    {canWrite&&current?.status==="recorded"&&<TaxonomyDrawer title={current.reference} returnTo={href(path,state)}>
      {([["fulfilled","Confirmă predarea"],["cancelled","Anulează comanda"]] as const).map(([status,title])=>
        <Action principal={principal} operation="changeOrder" target={current.id} title={title} key={status} confirmation="Confirmi schimbarea stării comenzii?">
          <input type="hidden" name="revision" value={current.revision} /><input type="hidden" name="status" value={status} />
        </Action>)}
    </TaxonomyDrawer>}
  </Register>;
}
