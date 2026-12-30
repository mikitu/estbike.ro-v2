import { registerCounts } from "../../lib/register-counts";
import { FilterToolbar } from "../../components/filter-toolbar";
import { randomUUID } from "node:crypto";
import { ActionLink } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { DataTable, Pagination } from "../../components/management";
import { Action, Field } from "../../components/operations";
import { dateTime, pageQuery, reference } from "../../lib/presentation";
import type { RegisterProps } from "../supply";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import type { Location } from "./data";
import { inventoryHref, movementPath, stockPath } from "./model";

const labels = { held: "Activă", released: "Eliberată", expired: "Expirată", consumed: "Consumată" } as const;

export async function Reservations({ api, principal, query, warehouse, warehouses, canAdjust }: RegisterProps & {
  warehouse: Location; warehouses: Location[]; canAdjust: boolean;
}) {
  const status = Object.keys(labels).find(key => key === query.status) as keyof typeof labels | undefined;
  const workshopOrderId = reference(query.workshopOrderId);
  const params = { locationId: warehouse.id };
  const page = await api.get("/v1/staff/inventory/{locationId}/reservations", { params,
    query: { ...pageQuery(query.offset,query.limit), status, workshopOrderId } });
  const settings = query.rezervareNoua==="1" && canAdjust ? await api.get("/v1/staff/inventory-settings",{}) : undefined;
  const state = { view: "rezervari", location: warehouse.id, status, workshopOrderId, limit: String(page.limit) };
  const back = inventoryHref(stockPath,state);
  const selected = page.items.find(item => item.id === query.rezervareId);
  return <section className="table-card taxonomy-table-card stock-centre-section">
    <div className="taxonomy-section-head"><div><h2>Rezervări de stoc</h2><p>Rezervările active reduc disponibilul din depozit. Consumul se înregistrează în registrul de mișcări.</p></div>
      {canAdjust && <ActionLink primary href={inventoryHref(stockPath,{ ...state, rezervareNoua: "1" })}>Rezervare nouă</ActionLink>}
    </div>
    <FilterToolbar counts={registerCounts(page,"location status")} automatic path={stockPath} label="Filtre rezervări" className="query-tools"
      resetFields={["status"]} resetHref={inventoryHref(stockPath,{...state,status:undefined})}>
      <input type="hidden" name="view" value="rezervari" />
      {workshopOrderId&&<input type="hidden" name="workshopOrderId" value={workshopOrderId} />}<input type="hidden" name="limit" value={page.limit} />
      <label>Depozit<select name="location" defaultValue={warehouse.id}>
        {warehouses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Stare<select name="status" defaultValue={status ?? ""}>
        <option value="">Toate stările</option>{Object.entries(labels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
    </FilterToolbar>
    {query.rezervare === "salvata" && <p className="notice" role="status">Rezervarea a fost actualizată.</p>}
    <DataTable columns={["Referință","Produs / SKU","Cantitate","Stare","Expiră la","Operator","Acțiuni"]}
      emptyTitle="Nicio rezervare în această selecție"
      rows={page.items.map(item => ({ key: item.id, cells: [
        item.reference,item.product+" · "+item.sku,item.quantity,labels[item.status],dateTime(item.expiresAt),item.createdBy,
        item.movementId ? <ActionLink key="movement" href={inventoryHref(movementPath,{ location: warehouse.id,miscareId: item.movementId })}>Vezi mișcarea</ActionLink> :
          item.status === "held" && canAdjust ? <ActionLink key="settle" href={inventoryHref(stockPath,{
            ...state, offset: page.offset ? String(page.offset) : undefined, rezervareId: item.id,
          })}>Gestionează</ActionLink> : item.settledBy ?? "—",
      ] }))} />
    <Pagination resize base={stockPath} state={state} page={page} />
    {query.rezervareNoua === "1" && canAdjust && <TaxonomyDrawer title="Rezervare nouă" returnTo={back} editable>
      <Action principal={principal} operation="reserveStock" target={warehouse.id} title="Rezervă stocul">
        <input type="hidden" name="requestId" value={randomUUID()} />
        {workshopOrderId&&<input type="hidden" name="workshopOrderId" value={workshopOrderId} />}
        <CataloguePicker kind="sku" name="variantId" label="Variantă produs" />
        <Field name="quantity" type="number" label="Cantitate" />
        <Field name="duration" type="number" label="Durată în minute" value={settings?String(settings.durationMinutes):undefined} />
        <Field name="reference" label="Referință operațională" max={120} />
      </Action>
    </TaxonomyDrawer>}
    {canAdjust && selected?.status === "held" && <TaxonomyDrawer title="Gestionează rezervarea" returnTo={back}>
      {workshopOrderId&&<ActionLink href={"/operatiuni/ordine?orderId="+workshopOrderId}>Vezi ordinul</ActionLink>}
      <p>{selected.reference} · {selected.sku} · {selected.quantity} buc.</p>
      <Action principal={principal} operation="settleStock" target={warehouse.id} title="Eliberează cantitatea" confirmation="Confirmi eliberarea cantității rezervate?">
        {workshopOrderId&&<input type="hidden" name="workshopOrderId" value={workshopOrderId} />}
        <input type="hidden" name="reservationId" value={selected.id} /><input type="hidden" name="settlement" value="release" />
      </Action>
      <Action principal={principal} operation="settleStock" target={warehouse.id} title="Înregistrează consumul" confirmation="Confirmi ieșirea fizică din depozit?">
        {workshopOrderId&&<input type="hidden" name="workshopOrderId" value={workshopOrderId} />}
        <input type="hidden" name="reservationId" value={selected.id} /><input type="hidden" name="settlement" value="consume" />
      </Action>
    </TaxonomyDrawer>}
  </section>;
}
