import { ActionLink } from "../components/actions";
import { DataTable, Pagination } from "../components/management";
import { Action, Field, SelectField, TextField } from "../components/operations";
import { hasAllPermissions } from "../lib/access";
import { currencies } from "../lib/operations";
import { pageQuery, reference } from "../lib/presentation";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import type { RegisterProps } from "./supply";

const statuses = { draft:"Ciornă",issued:"Emis",accepted:"Acceptat",withdrawn:"Retras" };
export async function WorkshopEstimates({ api,principal,path,query }:RegisterProps) {
  const orderId=reference(query.orderId);
  const canWrite=hasAllPermissions(principal,["workshop.appointments.manage","locations.all"]);
  const page=await api.get("/v1/staff/workshop/estimates",{ query:{ ...pageQuery(query.offset,query.limit),orderId } });
  const context=orderId?"?orderId="+orderId:"";
  const current=page.items.find(item=>item.id===query.edit);
  const order=orderId&&query.nou==="1"&&canWrite
    ?(await api.get("/v1/staff/workshop/orders",{ query:{ orderId,limit:1 } })).items[0]:undefined;
  return <div className="operation-stack">
    <div className="product-topline"><p>Devize pe ordin, cu bază netă, cotă TVA consemnată și referință de acceptare.</p>
      {canWrite&&<ActionLink href={orderId?path+context+"&nou=1":"/operatiuni/ordine"}>{orderId?"Deviz nou":"Alege ordinul de lucru"}</ActionLink>}</div>
    <DataTable columns={["Ordin","Lucrări","Net","Brut","Stare","Acțiuni"]} rows={page.items.map(item=>({
      key:item.id,cells:[
        <ActionLink key="order" href={"/operatiuni/ordine?orderId="+item.orderId}>Vezi ordinul</ActionLink>,item.scope,
        new Intl.NumberFormat("ro-RO",{ style:"currency",currency:item.currency }).format(Number(item.netMinor)/100),
        new Intl.NumberFormat("ro-RO",{ style:"currency",currency:item.currency }).format(Number(item.grossMinor)/100),
        statuses[item.status],<ActionLink key="edit" href={path+"?"+new URLSearchParams({
          ...(orderId&&{ orderId }),offset:String(page.offset),limit:String(page.limit),edit:item.id,
        })}>Deschide devizul</ActionLink>,
      ],
    }))} /><Pagination resize base={path} state={{ orderId }} page={page} />
    {order&&["open","in_progress"].includes(order.status)&&<TaxonomyDrawer title="Deviz nou" returnTo={path+context} editable>
      <Action principal={principal} operation="estimateCreate" title="Salvează devizul">
        <input type="hidden" name="orderId" value={order.id} /><EstimateFields />
      </Action>
    </TaxonomyDrawer>}
    {current&&<TaxonomyDrawer title="Deviz de service" returnTo={path+context}>
      <p>{current.scope} · {statuses[current.status]}</p><p>{current.taxReference}</p>
      {current.acceptanceReference&&<p>{current.acceptanceReference}</p>}
      {canWrite&&current.status==="draft"&&<Action principal={principal} operation="estimateEdit" target={current.id} title="Salvează devizul">
        <input type="hidden" name="revision" value={current.revision} /><EstimateFields current={current} />
      </Action>}
      {canWrite&&(["draft","issued"].includes(current.status))&&
        (current.status==="draft"?[["issue","Marchează ca emis"],["withdraw","Retrage devizul"]]:[["accept","Înregistrează acceptarea"],["withdraw","Retrage devizul"]])
        .map(([mode,title])=><Action key={mode} principal={principal} operation="estimateState" target={current.id} title={title}
          confirmation="Confirmi actualizarea devizului?">
          <input type="hidden" name="revision" value={current.revision} /><input type="hidden" name="mode" value={mode} />
          {mode==="accept"&&<Field name="reference" label="Referința acceptării" max={120} />}
        </Action>)}
    </TaxonomyDrawer>}
  </div>;
}

function EstimateFields({ current }:{ current?:{ currency:typeof currencies[number];netMinor:string;scope:string;vatBasisPoints:number;taxReference:string } }) {
  return <>
    <TextField name="scope" label="Lucrări incluse" value={current?.scope} />
    <SelectField name="currency" label="Monedă" options={currencies} value={current?.currency??"RON"} />
    <label>Total net<input name="amount" inputMode="decimal" required defaultValue={current?String(Number(current.netMinor)/100):""} /></label>
    <label>Cotă TVA (%)<input name="vat" inputMode="decimal" required defaultValue={current?String(current.vatBasisPoints/100):""} /></label>
    <Field name="taxReference" label="Referința cotei TVA" value={current?.taxReference} max={120} />
  </>;
}

export async function WorkshopConsumables({ api,query,path }:RegisterProps) {
  const orderId = reference(query.orderId);
  const orders = await api.get("/v1/staff/workshop/orders",{ query:{ ...pageQuery(query.offset,query.limit),orderId } });
  const locations = await api.get("/v1/staff/locations",{});
  const warehouses = locations.items.filter(item=>item.capabilities.includes("warehouse"));
  const selected = reference(query.location);
  return <div className="operation-stack">
    <form action={path} className="query-tools table-card">
      {orderId&&<input type="hidden" name="orderId" value={orderId} />}
      <label>Depozit de consum<select name="location" defaultValue={selected??""} required><option value="">Alege depozitul</option>
        {warehouses.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <button className="action-button">Alege depozitul</button>
    </form>
    <DataTable columns={["Vehicul","Atelier","Lucrări","Consumabile"]} rows={orders.items.map(item=>({
      key:item.id,cells:[item.manufacturer+" "+item.model,item.location,item.summary,
        selected?<ActionLink key="stock" href={"/operatiuni/stocuri?view=rezervari&location="+selected+"&workshopOrderId="+item.id}>
          Rezervări și consum</ActionLink>:"Selectează depozitul",
      ],
    }))} /><Pagination resize base={path} state={{ orderId,location:selected }} page={orders} />
  </div>;
}
