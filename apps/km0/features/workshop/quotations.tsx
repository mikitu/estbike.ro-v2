import { registerCounts } from "../../lib/register-counts";
import { QueueMetrics, WorkQueue } from "../../components/work-queue";
import "./service-register.css";
import "./service-ledger.css";
import Link from "next/link";
import { CircleCheck, ClipboardList, Clock3, Eye, FilePenLine, FileText, FileWarning, Pencil, Plus, Wallet } from "lucide-react";
import type {ReactNode} from "react";
import type {components} from "../../../../packages/contracts/api";
import { ActionLink,IconAction } from "../../components/actions";
import { CataloguePicker } from "../../components/catalogue-picker";
import { RegistryFilterBar } from "../../components/registry-filter-bar";
import { DataTable,PageHeader,Pagination,ValueList } from "../../components/management";
import { Field,SelectField,TextField } from "../../components/operations";
import { SearchInput } from "../../components/search-input";
import { hasAllPermissions } from "../../lib/access";
import { dateTime,pageQuery,reference } from "../../lib/presentation";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { Drop,Summary } from "../showroom/directory";
import { keys,link,money } from "../showroom/model";
import { WorkshopPanel,WorkshopStatus,WorkshopTabs } from "./controls";
import type {WorkContext} from "./model";
import { OperationForm } from "./operation-form";
import { areas,lineTypes,quoteStates } from "./operations-model";

type Quote=components["schemas"]["WorkshopQuotation"];
type Line=components["schemas"]["WorkshopQuotationLine"];
const tabs=[["","Toate devizele"],["draft","În pregătire"],["issued","În așteptare aprobare"],["accepted","Acceptate"],
  ["atentie","Necesită revizuire"],["istoric","Istoric"]] as const;
export async function Quotations({api,principal,query,id}:WorkContext&{id?:string}) {
  const key=reference(id),write=hasAllPermissions(principal,["workshop.appointments.manage"]);
  if (key) return QuoteDetail({api,principal,query,id:key,write});
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"",path=areas.quotations,
    orderId=reference(query.orderId),locationId=reference(query.locationId),q=query.q?.slice(0,120),
    currency=(["RON","EUR"] as const).find(key=>key===query.currency),status=keys(quoteStates).find(key=>key===query.status)??keys(quoteStates).find(key=>key===tab);
  const [page,options,order]=await Promise.all([
    api.get("/v1/staff/workshop/quotations",{query:{...pageQuery(query.offset,query.limit),q,orderId,locationId,currency,status,attention:tab==="atentie"?"yes":undefined}}),
    api.get("/v1/staff/workshop/planning/options",{query:{}}),
    write&&orderId&&query.nou==="1"?api.get("/v1/staff/workshop/jobs/{id}",{params:{id:orderId}}):undefined,
  ]);
  const s=page.summary,state={tab,q,orderId,locationId,currency,status};
  return <div className="taxonomy showroom-workspace service-register service-ledger ledger-quotations operation-stack">
    <nav className="breadcrumbs"><Link href="/operatiuni">KM0</Link> / Service și workshop / Devize</nav>
    <WorkQueue title="Devize" description="Gestionează devizele de service, manopera, piesele, reviziile și aprobările clienților."
      icon={FileText} actions={write?<ActionLink primary href={orderId?link(path,{...state,nou:"1"}):areas.jobs}>
        <Plus size={17}/> Deviz nou</ActionLink>:undefined}>
    <QueueMetrics label="Indicatori · Devize" items={[
      { icon:FilePenLine, label:"În ciornă", value:s.draft, tone:"blue", href:link(path,{orderId,locationId,currency,tab:"draft"}), active:status==="draft"&&!q&&tab!=="atentie" },
      { icon:Clock3, label:"În așteptare aprobare", value:s.pending, tone:"orange" },
      { icon:CircleCheck, label:"Acceptate", value:s.accepted, tone:"green", href:link(path,{orderId,locationId,currency,tab:"accepted"}), active:status==="accepted"&&!q&&tab!=="atentie" },
      { icon:FileWarning, label:"Necesită revizuire", value:s.attention, tone:"red", href:link(path,{orderId,locationId,currency,tab:"atentie"}), active:tab==="atentie"&&!q&&!status },
      { icon:Wallet, label:"Valoare devize acceptate", value:s.acceptedValue.map(item=>money(item.amountMinor,item.currency)).join(" · ")||"—", tone:"purple" }
    ]}/>
    <p className="taxonomy-soft">Totalurile țin cont de atelier, ordin și monedă. Devizele de revizuit pot apărea și în alte categorii.</p>
    <WorkshopTabs base={path} tabs={tabs} selected={tab==="atentie"||tab==="istoric"?tab:status==="draft"||status==="issued"||status==="accepted"?status:""} state={{orderId,locationId,currency}}/>
    <section className="table-card showroom-table-card">
      <RegistryFilterBar counts={registerCounts(page,"locationId currency status")} total={page.total} path={path} label="Filtre devize" resetHref={link(path,{tab,orderId,limit:String(page.limit)})}
        context={<>
        <input type="hidden" name="tab" value={tab==="atentie"||tab==="istoric"?tab:""}/>{orderId&&<input type="hidden" name="orderId" value={orderId}/>}
        <input type="hidden" name="limit" value={page.limit}/>
        </>}
        search={<SearchInput name="q" label="Caută devize" defaultValue={q} maxLength={120} placeholder="Caută deviz, ordin, client sau vehicul…"/>}>
        <Drop name="locationId" label="Atelier" title="Toate atelierele" current={locationId} options={Object.fromEntries(options.locations.map(item=>[item.id,item.name]))}/>
        <Drop name="status" label="Stare" title="Toate stările" current={status} options={quoteStates}/>
        <Drop name="currency" label="Monedă" title="Toate monedele" current={currency} options={{RON:"RON",EUR:"EUR"}}/>
      </RegistryFilterBar>
      <DataTable columns={["Deviz","Ordin de lucru","Client","Vehicul","Versiune","Manoperă net","Piese net","Total cu TVA","Valabilitate","Stare","Acțiuni"]}
        rows={page.items.map(item=>({key:item.id,cells:[
          <Link key="ref" className="showroom-identity-link" href={path+"/"+item.id}>{item.reference}</Link>,
          <Link key="order" className="showroom-identity-link" href={areas.jobs+"/"+item.orderId}>{item.orderReference}</Link>,
          item.client,item.manufacturer+" "+item.model,item.versionNumber,money(item.labourMinor,item.currency)??"—",money(item.partsMinor,item.currency)??"—",
          money(item.grossMinor,item.currency),item.validUntil??"—",<WorkshopStatus key="state" state={item.status} label={quoteStates[item.status]}/>,
          <div key="actions" className="showroom-actions"><IconAction href={path+"/"+item.id} label="Vezi devizul"><Eye size={16}/></IconAction>
            {write&&item.status==="draft"&&<IconAction href={path+"/"+item.id+"?tab=pozitii"} label="Editează devizul"><Pencil size={16}/></IconAction>}</div>,
        ]}))} emptyTitle="Niciun deviz" emptyHint={q||currency||status||locationId||tab?"Schimbă selecția sau resetează filtrele.":"Pornește dintr-un ordin de lucru activ."}/>
      <Pagination resize base={path} state={state} page={page}/>
    </section>
    </WorkQueue>
    {order&&<TaxonomyDrawer title="Deviz nou" returnTo={link(path,state)} editable>
      <p>{order.reference} · {order.client} · {order.manufacturer} {order.model}</p>
      <OperationForm action="quoteCreate" title="Salvează ciorna devizului">
        <input type="hidden" name="orderId" value={order.id}/><QuoteTerms/>
      </OperationForm>
    </TaxonomyDrawer>}
  </div>;
}
function QuoteTerms({item}:{item?:Quote}) {
  return <>
    <TextField name="scope" label="Lucrări incluse" value={item?.scope}/>
    <SelectField name="currency" label="Moneda devizului" options={["RON","EUR"]} value={item?.currency??"RON"}/>
    <Field name="validUntil" label="Valabil până la" type="date" value={item?.validUntil??undefined} optional/>
  </>;
}
async function QuoteDetail({api,principal,query,id,write}:WorkContext&{id:string;write:boolean}) {
  const path=areas.quotations+"/"+id,item=await api.get("/v1/staff/workshop/quotations/{id}",{params:{id}});
  const tabs=[["","Prezentare"],["pozitii","Poziții și calcule"],["aprobare","Aprobare client"],["revizii","Revizii"],["previzualizare","Previzualizare imprimabilă"]] as const;
  const tab=tabs.find(([key])=>key===query.tab)?.[0]??"",draft=write&&item.structured&&item.status==="draft";
  let content:ReactNode;
  if (tab==="pozitii"||tab==="previzualizare") {
    const print=tab==="previzualizare",limit=print?100:pageQuery(query.offset,query.limit).limit;
    const page=await api.get("/v1/staff/workshop/quotations/{id}/lines",{params:{id},query:{...pageQuery(query.offset,query.limit),limit}});
    const selected=page.items.find(row=>row.id===query.lineId);
    content=<><WorkshopPanel title={print?"Deviz · "+item.reference+" · Revizia "+item.versionNumber:"Poziții deviz"}>
      {print&&<ValueList fields={[["Client",item.client],["Vehicul",item.manufacturer+" "+item.model],["Lucrări",item.scope],["Valabilitate",item.validUntil],
        ["Document",item.status==="draft"?"Ciornă":quoteStates[item.status]]]}/>}
      <DataTable columns={["Tip","Poziție","Cantitate","Preț unitar net","Discount","TVA","Total brut","Acțiuni"]} rows={page.items.map(line=>({
        key:line.id,cells:[lineTypes[line.kind],line.description+(line.sku?" · "+line.sku:""),line.quantity/1000,money(line.unitMinor,item.currency),
          line.discount/100+"%",line.vat/100+"%",money(line.grossMinor,item.currency),draft&&!print?
          <ActionLink key="edit" href={link(path,{tab,lineId:line.id})}>Editează</ActionLink>:"—"],
      }))} emptyTitle={item.structured?"Adaugă pozițiile devizului":"Deviz anterior cu total consemnat"}/>
      {!print&&<Pagination resize base={path} state={{tab}} page={page}/>}
      {draft&&!print&&<ActionLink primary href={link(path,{tab,nou:"1"})}><Plus size={17}/> Adaugă poziție</ActionLink>}
      <ValueList fields={[["Net",money(item.netMinor,item.currency)],["TVA",money(item.vatMinor,item.currency)],["Total",money(item.grossMinor,item.currency)]]}/>
    </WorkshopPanel>
    {draft&&!print&&(selected||query.nou==="1")&&<TaxonomyDrawer title={selected?.description??"Poziție nouă"} returnTo={link(path,{tab})} editable>
      <OperationForm action="line" id={id} tab={tab} revision={item.revision} title="Salvează poziția">
        <LineFields line={selected} showSku={hasAllPermissions(principal,["products.read"])}/>
      </OperationForm>
      {selected&&<OperationForm action="lineRemove" id={id} tab={tab} revision={item.revision} title="Elimină poziția"
        confirmation="Confirmi eliminarea poziției din ciornă?"><input type="hidden" name="lineId" value={selected.id}/></OperationForm>}
    </TaxonomyDrawer>}</>;
  } else if (tab==="revizii") {
    const page=await api.get("/v1/staff/workshop/quotations/{id}/history",{params:{id},query:pageQuery(query.offset,query.limit)});
    content=<WorkshopPanel title="Revizii"><DataTable columns={["Versiune","Stare","Net","Total cu TVA","Data","Acțiuni"]} rows={page.items.map(row=>({
      key:row.id,cells:[row.versionNumber,quoteStates[row.status],money(row.netMinor,row.currency),money(row.grossMinor,row.currency),dateTime(row.createdAt),
        <ActionLink key="view" href={areas.quotations+"/"+row.id+"?tab=previzualizare"}>Vezi versiunea</ActionLink>],
    }))}/><Pagination resize base={path} state={{tab}} page={page}/>
      {write&&item.status!=="draft"&&<QuoteAction item={item} tab={tab} mode="revision" label="Creează o revizie"/>}
    </WorkshopPanel>;
  } else if (tab==="aprobare") content=<WorkshopPanel title="Aprobarea clientului">
    <ValueList fields={[["Stare",quoteStates[item.status]],["Referința acceptării",item.acceptanceReference],
      ["Data acceptării",item.acceptedAt?dateTime(item.acceptedAt):null],["Valabil până la",item.validUntil]]}/>
    {write&&<div className="showroom-panels">
      {item.status==="draft"&&<QuoteAction item={item} tab={tab} mode="issue" label="Marchează ca emis"/>}
      {item.status==="issued"&&<>
        <QuoteAction item={item} tab={tab} mode="accept" label="Înregistrează acceptarea">
          <Field name="reference" label="Referința acceptării" max={120}/>
          <SelectField name="method" label="Metodă" options={["in_person","written","phone","other"]}
            labels={{in_person:"În persoană",written:"Aprobare scrisă",phone:"Consemnată telefonic",other:"Altă dovadă"}}/>
        </QuoteAction>
        <QuoteAction item={item} tab={tab} mode="reject" label="Consemnează respingerea"><Field name="reason" label="Motivul respingerii" max={250}/></QuoteAction>
      </>}
      {["draft","issued"].includes(item.status)&&<>
        <QuoteAction item={item} tab={tab} mode={item.onHold?"resume":"hold"} label={item.onHold?"Reia devizul":"Pune în așteptare"}/>
        <QuoteAction item={item} tab={tab} mode="withdraw" label="Retrage devizul"/>
      </>}
    </div>}</WorkshopPanel>;
  else content=<><Summary items={[["Manoperă netă",money(item.labourMinor,item.currency)??"—"],["Piese nete",money(item.partsMinor,item.currency)??"—"],
      ["Bază netă",money(item.netMinor,item.currency)],["TVA",money(item.vatMinor,item.currency)],["Total",money(item.grossMinor,item.currency)]]}/>
    <WorkshopPanel title="Deviz și ordin"><ValueList fields={[["Client",item.client],["Vehicul",item.manufacturer+" "+item.model],["Lucrări incluse",item.scope],
      ["Atelier",item.location],["Valabil până la",item.validUntil]]}/><ActionLink href={areas.jobs+"/"+item.orderId}>Ordin {item.orderReference}</ActionLink></WorkshopPanel>
    {draft&&<OperationForm action="quoteEdit" id={id} revision={item.revision} title="Salvează condițiile devizului"><QuoteTerms item={item}/></OperationForm>}</>;
  return <div className="taxonomy showroom-workspace operation-stack">
    <ActionLink href={areas.quotations}>Înapoi la devize</ActionLink>
    <PageHeader title={item.reference} description={"Revizia "+item.versionNumber+" · "+item.manufacturer+" "+item.model}
      icon={<ClipboardList size={24}/>} actions={<ActionLink href={link(path,{tab:"previzualizare"})}>Previzualizează</ActionLink>}/>
    <div><WorkshopStatus state={item.status} label={quoteStates[item.status]}/></div><WorkshopTabs base={path} tabs={tabs} selected={tab}/>
    {query.salvat==="1"&&<p className="notice" role="status">Modificarea a fost salvată.</p>}{content}
  </div>;
}
function LineFields({line,showSku}:{line?:Line;showSku:boolean}) {
  return <>
    {line&&<input type="hidden" name="lineId" value={line.id}/>}
    <SelectField name="kind" label="Tip poziție" options={keys(lineTypes)} labels={lineTypes} value={line?.kind}/>
    {showSku&&<CataloguePicker kind="sku" name="skuId" label="Variantă de catalog (opțional)" required={false}
      selected={line?.skuId&&line.sku?{id:line.skuId,label:line.sku}:undefined}/>}
    <Field name="description" label="Descriere poziție" max={250} value={line?.description}/>
    <Field name="quantity" label="Cantitate (sau ore)" value={line?String(line.quantity/1000):"1"}/>
    <Field name="amount" label="Preț unitar net" value={line?String(Number(line.unitMinor)/100):undefined}/>
    <Field name="discount" label="Discount (%)" value={line?String(line.discount/100):undefined} optional/>
    <Field name="vat" label="Cotă TVA (%)" value={line?String(line.vat/100):undefined}/>
    <Field name="taxReference" label="Temei TVA" max={120} value={line?.taxReference}/>
    <Field name="priceReference" label="Sursa prețului" max={120} value={line?.priceReference}/>
  </>;
}
function QuoteAction({item,tab,mode,label,children}:{item:Quote;tab:string;mode:string;label:string;children?:ReactNode}) {
  return <OperationForm action="quoteState" id={item.id} tab={tab} revision={item.revision} title={label} confirmation="Confirmi actualizarea devizului?">
    <input type="hidden" name="quoteAction" value={mode}/>{children}
  </OperationForm>;
}
