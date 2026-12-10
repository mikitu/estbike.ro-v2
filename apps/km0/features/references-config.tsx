import { Reconciliation } from "./reconciliation";
import { ActionLink } from "../components/actions";
import { CataloguePicker } from "../components/catalogue-picker";
import { DataTable, Pagination, ValueList } from "../components/management";
import { Action, Field, SelectField } from "../components/operations";
import { Register, searchParams } from "../components/register";
import { hasAllPermissions } from "../lib/access";
import { date, dateTime, pageQuery } from "../lib/presentation";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import type { RegisterProps } from "./supply";

const kinds = { oem:"Accesoriu OEM",manual:"Manual",certificate:"Certificat",bulletin:"Buletin de service" } as const;
const sides = { buy_eur:"Cumpărare EUR de către bancă",sell_eur:"Vânzare EUR de către bancă" } as const;
export async function ReferencesConfig({ api,principal,path,query,section }:RegisterProps & {
  section:"oem"|"documente"|"configurare"|"integrari";
}) {
  if (section==="configurare") {
    const settings=await api.get("/v1/staff/inventory-settings",{});
    return <div className="operation-stack">
      <Action principal={principal} operation="reservationSettings" title="Salvează durata implicită">
        <input type="hidden" name="revision" value={settings.revision} />
        <Field name="duration" type="number" label="Durata implicită a rezervărilor (minute)" value={String(settings.durationMinutes)} />
      </Action>
    </div>;
  }
  if (section==="integrari") {
    const canCompare=hasAllPermissions(principal,["inventory.read","locations.read"]);
    if (query.view==="reconciliere"&&canCompare) return <div className="operation-stack">
      <ActionLink href={path}>Înapoi la integrări</ActionLink>
      {await Reconciliation({ api,principal,path,query })}
    </div>;
    const data=await api.get("/v1/staff/integrations",{});
    return <div className="operation-stack">
      <section className="table-card message"><h2>Surse de catalog</h2>
        <ValueList fields={[["Surse înregistrate",data.supplierSources],["Loturi aplicate",data.appliedImports]]} />
        {hasAllPermissions(principal,["suppliers.manage"])&&<ActionLink href="/operatiuni/furnizori">Vezi furnizorii</ActionLink>}
      </section>
      <section className="table-card message"><h2>SmartBill</h2>
        <ValueList fields={[["Configurare verificare GTIN",data.smartBillConfigured?"Configurată pe server":"Necesită configurare"],["Verificări păstrate",data.smartBillChecks]]} />
        {hasAllPermissions(principal,["products.read"])&&<ActionLink href="/operatiuni/produse?view=smartbill">Verificări catalog</ActionLink>}
        {canCompare&&<ActionLink href={path+"?view=reconciliere"}>Compară un extras de stoc</ActionLink>}
      </section>
      <section className="table-card message"><h2>Cursuri valutare</h2>
        <ValueList fields={[["Ultima cotație UniCredit consemnată",data.latestUniCreditQuote?date(data.latestUniCreditQuote):"Necunoscută"],
          ["Ultima referință BNR",data.latestBnrReference?date(data.latestBnrReference):"Necunoscută"]]} />
        {hasAllPermissions(principal,["pricing.manage"])&&<ActionLink href="/operatiuni/curs-valutar?tab=comercial">Cotații comerciale</ActionLink>}
      </section>
    </div>;
  }
  const type=section==="oem"?"oem":"documents";
  const page=await api.get("/v1/staff/showroom/references",{ query:{ ...searchParams(query),type } });
  const canWrite=hasAllPermissions(principal,type==="oem"?["vehicles.manage","products.manage"]:["vehicles.manage"]);
  const state=new URLSearchParams({ ...(query.q&&{ q:query.q }),limit:String(page.limit),offset:String(page.offset) });
  const current=page.items.find(item=>item.id===query.edit);
  return <Register path={path} query={query} page={page} search="Caută vehicul sau referință"
    hint={type==="oem"?"Asocieri OEM consemnate cu dovada și varianta canonică.":"Referințe HTTPS înregistrate pentru variantele de vehicul."}
    action={canWrite?{ href:path+"?nou=1",label:type==="oem"?"Asociere OEM nouă":"Document nou" }:undefined}>
    <DataTable columns={["Vehicul / variantă","Tip","Titlu","Referință","Stare","Acțiuni"]} rows={page.items.map(item=>({ key:item.id,cells:[
      <ActionLink key="vehicle" href={"/operatiuni/vehicule/"+item.vehicleId+"#variante"}>{item.vehicle} · {item.variant}</ActionLink>,
      kinds[item.kind],item.url&&item.active?<a key="document" href={item.url} target="_blank" rel="noreferrer">{item.title}</a>:item.title,
      item.sku?item.sku+" · "+item.evidence:item.evidence,item.active?"Activă":"Arhivată",
      canWrite?<ActionLink key="edit" href={path+"?"+state+"&edit="+item.id}>Gestionează</ActionLink>:"—",
    ] }))} />
    {canWrite&&query.nou==="1"&&<TaxonomyDrawer title={type==="oem"?"Asociere OEM nouă":"Document nou"} returnTo={path+"?"+state} editable>
      <Action principal={principal} operation="showroomReferenceCreate" title="Salvează referința">
        <input type="hidden" name="returnRoute" value={section} />
        <CataloguePicker kind="vehicle" name="vehicleVariantId" label="Variantă vehicul" />
        <Field name="title" label="Titlu" max={120} /><Field name="evidence" label="Dovadă sau referință producător" max={120} />
        {type==="oem"?<><input type="hidden" name="kind" value="oem" /><CataloguePicker kind="sku" name="productVariantId" label="Variantă accesoriu" /></>:
          <><SelectField name="kind" label="Tip document" options={["manual","certificate","bulletin"]} labels={kinds} />
            <Field name="url" label="Adresă HTTPS" type="url" max={1500} /></>}
      </Action>
    </TaxonomyDrawer>}
    {canWrite&&current&&<TaxonomyDrawer title={current.title} returnTo={path+"?"+state}>
      <Action principal={principal} operation="showroomReferenceState" target={current.id} title={current.active?"Arhivează referința":"Reactivează referința"}
        confirmation="Confirmi schimbarea stării referinței?">
        <input type="hidden" name="returnRoute" value={section} /><input type="hidden" name="revision" value={current.revision} />
        <input type="hidden" name="active" value={current.active?"0":"1"} />
      </Action>
    </TaxonomyDrawer>}
  </Register>;
}

export async function CommercialExchange({ api,principal,path,query }:RegisterProps) {
  const side=Object.keys(sides).find(key=>key===query.side) as keyof typeof sides|undefined;
  const page=await api.get("/v1/staff/pricing/commercial-exchange",{ query:{ ...pageQuery(query.offset,query.limit),side } });
  const back=path+"?tab=comercial";
  return <div className="operation-stack">
    <div className="product-topline"><p>Cotații UniCredit consemnate cu dovadă de operator. Referința BNR are registru separat.</p>
      <ActionLink primary href={back+"&nou=1"}>Consemnează cotația</ActionLink></div>
    <nav className="register-tabs" aria-label="Sensul cotației">
      <ActionLink href={back}>Toate cotațiile</ActionLink>
      {Object.entries(sides).map(([key,name])=><ActionLink key={key} href={back+"&side="+key}>{name}</ActionLink>)}
    </nav>
    <DataTable columns={["Sens EUR/RON","Cotație","Data","Dovadă","Operator","Consemnată"]} rows={page.items.map(item=>({
      key:item.id,cells:[sides[item.side],item.rate.replace(".",","),date(item.effectiveOn),item.evidence,item.operator,dateTime(item.recordedAt)],
    }))} /><Pagination resize base={path} state={{ tab:"comercial",side }} page={page} />
    {query.nou==="1"&&<TaxonomyDrawer title="Cotație UniCredit" returnTo={back} editable>
      <Action principal={principal} operation="commercialRate" title="Salvează cotația verificată">
        <SelectField name="side" label="Sens" options={["buy_eur","sell_eur"]} labels={sides} />
        <Field name="rate" label="RON pentru 1 EUR" /><Field name="effectiveOn" label="Data cotației" type="date" />
        <Field name="evidence" label="Referință document UniCredit" max={120} />
      </Action>
    </TaxonomyDrawer>}
  </div>;
}
