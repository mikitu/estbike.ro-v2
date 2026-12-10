import { ActionLink } from "../components/actions";
import { DataTable, Pagination } from "../components/management";
import { Action, Field, TextField } from "../components/operations";
import { dateTime, pageQuery, reference } from "../lib/presentation";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import type { RegisterProps } from "./supply";

const statuses = { match:"Coincide",difference:"Diferență",unmapped:"GTIN fără variantă",no_balance:"Sold local necunoscut" };

export async function Reconciliation({ api,principal,path,query }:RegisterProps) {
  const locations=await api.get("/v1/staff/locations",{});
  const warehouses=locations.items.filter(item=>item.capabilities.includes("warehouse"));
  const warehouse=warehouses.find(item=>item.id===query.location);
  const run=reference(query.run);
  const base=path+"?view=reconciliere"+(warehouse?"&location="+warehouse.id:"");
  const page=warehouse?await api.get("/v1/staff/inventory/{locationId}/reconciliation",{
    params:{ locationId:warehouse.id },query:pageQuery(query.offset,query.limit),
  }):undefined;
  const detail=warehouse&&run?(await api.get("/v1/staff/inventory/{locationId}/reconciliation",{
    params:{ locationId:warehouse.id },query:{ runId:run,limit:1 },
  })).items[0]:undefined;
  return <div className="operation-stack">
    <form className="table-card query-tools" action={path}>
      <input type="hidden" name="view" value="reconciliere" />
      <label>Depozit KM0<select name="location" defaultValue={warehouse?.id??""} required>
        <option value="">Alege un depozit</option>{warehouses.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label><button className="action-button">Vezi comparațiile</button>
    </form>
    {warehouse&&page&&<>
      <div className="product-topline"><p>Compară un extras SmartBill furnizat de operator cu stocul fizic la momentul verificării.</p>
        <ActionLink primary href={base+"&nou=1"}>Compară extrasul</ActionLink></div>
      <DataTable columns={["Gestiune extras","Referință extras","Extras la","Comparat la","Operator","Acțiuni"]} rows={page.items.map(item=>({
        key:item.id,cells:[item.externalWarehouse,item.reference,dateTime(item.capturedAt),dateTime(item.comparedAt),item.operator,
          <ActionLink key="open" href={base+"&run="+item.id}>Deschide comparația</ActionLink>],
      }))} />
      <Pagination resize base={path} state={{ view:"reconciliere",location:warehouse.id }} page={page} />
      {query.nou==="1"&&<TaxonomyDrawer title="Compară extras SmartBill" returnTo={base} editable>
        <Action principal={principal} operation="stockComparison" target={warehouse.id} title="Salvează comparația">
          <Field name="externalWarehouse" label="Gestiunea din extras" max={120} />
          <Field name="reference" label="Referința extrasului" max={120} />
          <Field name="capturedAt" label="Momentul extrasului în UTC (ISO 8601)" max={36} />
          <TextField name="rows" label="GTIN,cantitate (un rând per articol, maximum 200)" max={10000} />
        </Action>
      </TaxonomyDrawer>}
      {detail&&<TaxonomyDrawer title="Rezultatul comparației" returnTo={base}>
        <p>{detail.externalWarehouse} · {detail.reference} · {dateTime(detail.comparedAt)}</p>
        <DataTable columns={["GTIN","SKU KM0","Extras","Fizic KM0","Extras − KM0","Rezultat"]} rows={detail.rows.map(item=>({
          key:item.gtin,cells:[item.gtin,item.sku??"—",item.externalQuantity,item.physical??"—",item.difference??"—",statuses[item.status]],
        }))} />
      </TaxonomyDrawer>}
    </>}
  </div>;
}
