import Link from "next/link";
import { ArrowUpRight, Building2, Cable, ClipboardList, FileText, FileUp, Tag } from "lucide-react";
import { ApiFailure, DataTable, ValueList } from "../../components/management";
import { Action, TextField } from "../../components/operations";
import type { RegisterQuery } from "../../components/register";
import { hasAllPermissions, type Principal } from "../../lib/access";
import { importStatus } from "../../lib/import-status";
import { dateTime, reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { TaxonomyDrawer } from "../catalogue-taxonomy/drawer";
import { httpsLink, preferredIntegration, supplierUrl, type Supplier } from "./model";

type Panel = { item: Supplier; principal: Principal; state: RegisterQuery; canStage: boolean; canReadImports: boolean };
const csvHeader = "sku,name,currency,amount_minor,supplier_quantity";
const changes = { new: "Nou", changed: "Modificat", unchanged: "Identic", missing: "Lipsă", invalid: "Invalid" };

export function SupplierOverview({ item, canStage, canReadImports, state }: Panel) {
  return <>
    <div className="supplier-kpis">
      <div className="table-card taxonomy-stat"><span className="taxonomy-icon"><Cable size={18} aria-hidden="true" /></span><div>
        <small>Sursă de catalog</small><strong>{item.sourceId ? "Înregistrată" : "Indisponibilă"}</strong></div></div>
      <div className="table-card taxonomy-stat"><span className="taxonomy-icon"><FileUp size={18} aria-hidden="true" /></span><div>
        <small>Metodă preferată</small><strong>{preferredIntegration(item.profile.integration)}</strong></div></div>
    </div>
    <section className="table-card taxonomy-table-card"><header className="taxonomy-section-head"><h2>Informații furnizor</h2></header>
      <ValueList fields={[["Denumire", item.name], ["Cod furnizor", item.code], ["Cod fiscal / TVA", item.profile.taxId ?? "Nespecificat"],
        ["Website", <External key="site" value={item.profile.website} title="Deschide website-ul" />]]} />
    </section>
    <section className="table-card taxonomy-table-card"><header className="taxonomy-section-head"><h2>Contact</h2></header>
      <ValueList fields={[["Persoană de contact", item.profile.contactName ?? "Nespecificată"], ["E-mail", item.profile.email ?? "Nespecificat"],
        ["Telefon", item.profile.phone ?? "Nespecificat"]]} />
    </section>
    <section className="table-card taxonomy-table-card">
      <header className="taxonomy-section-head"><div><h2>Operațiuni de catalog</h2>
        <p>Consultă sursa și loturile, sau trimite un fișier pentru analiză.</p></div>
        <div className="taxonomy-tools">
          <Link className="taxonomy-action" href={supplierUrl({ ...state, view: "surse" })}>Vezi sursa <ArrowUpRight size={15} aria-hidden="true" /></Link>
          {canReadImports && <Link className="taxonomy-action" href={supplierUrl({ ...state, view: "catalog" })}>Vezi catalogul <ArrowUpRight size={15} aria-hidden="true" /></Link>}
          {canStage && <Link className="taxonomy-action" scroll={false} href={supplierUrl({ ...state, import: "1" })}>Importă CSV</Link>}
        </div>
      </header>
    </section>
  </>;
}

export function SupplierSources({ item, state, canStage, panel }: Panel & { panel?: string }) {
  return <section className="table-card taxonomy-table-card">
    <header className="taxonomy-section-head"><div><h2>Conexiuni și surse</h2>
      <p>Sursa disponibilă primește loturi pentru analiză în EST BIKE.</p></div></header>
    <DataTable label="Sursele furnizorului" columns={["Sursă", "Rol", "Transmitere", "Acțiuni"]}
      emptyCell={<div className="taxonomy-empty">API-ul nu a întors o sursă.</div>}
      rows={item.sourceId ? [{ key: item.sourceId, cells: ["Catalog furnizor", "Analiză lot",
        "Fișier CSV sau trimitere prin API", <div key="actions" className="taxonomy-tools">
          {canStage && <Link className="taxonomy-icon-action" title="Importă CSV" aria-label="Importă fișier CSV" scroll={false}
            href={supplierUrl({ ...state, import: "1" })}><FileUp size={16} aria-hidden="true" /></Link>}
          <Link className="taxonomy-icon-action" title="Detalii sursă" aria-label="Vezi detaliile sursei" scroll={false}
            href={supplierUrl({ ...state, sursa: "1" })}><ClipboardList size={16} aria-hidden="true" /></Link>
        </div>],
      }] : []} />
    <p className="taxonomy-soft">Conexiunile externe, înlocuirea secretelor, testarea și configurarea surselor multiple nu sunt disponibile prin API.</p>
    {panel === "1" && item.sourceId && <TaxonomyDrawer title="Detaliile sursei de catalog" returnTo={supplierUrl(state)}>
      <ValueList fields={[["Metodă preferată", preferredIntegration(item.profile.integration)],
        ["Destinația loturilor", "Analiză în Importuri cataloage"], ["Format fișier", "CSV UTF-8"]]} />
      <p>Antet CSV <code>{csvHeader}</code></p>
      {canStage && <>
        <h3>Transmitere prin API</h3>
        <p>Clientul autorizat trimite un lot la endpointul EST BIKE al sursei. Răspunsul confirmă înregistrarea pentru analiză.</p>
        <code className="supplier-endpoint">POST /v1/staff/supplier-sources/{item.sourceId}/imports</code>
        <p>Corpul acceptă text CSV în câmpul <code>csv</code> sau o listă <code>rows</code> cu câmpurile <code>sku</code>, <code>name</code>, <code>currency</code>, <code>amountMinor</code> și <code>supplierQuantity</code>.</p>
      </>}
    </TaxonomyDrawer>}
  </section>;
}

export function SupplierImportDrawer({ item, principal, returnTo }: { item: Supplier; principal: Principal; returnTo: string }) {
  return <TaxonomyDrawer title="Importă catalog CSV" returnTo={returnTo} editable>
    <Action principal={principal} operation="stageImport" target={item.sourceId} title="Analizează catalogul">
      <input type="hidden" name="returnSupplier" value={item.id} />
      <p>Furnizor <strong>{item.name}</strong></p>
      <label>Fișier CSV<input name="file" type="file" accept=".csv,text/csv" /></label>
      <details className="supplier-profile-fields"><summary>Lipește conținutul CSV manual</summary>
        <div><TextField name="csv" label="Conținut CSV" max={70000} optional /></div>
      </details>
      <p className="taxonomy-soft">Antet <code>{csvHeader}</code></p>
      <p className="taxonomy-soft">Între 1 și 500 de rânduri. Lotul intră la analiză și rămâne disponibil pentru revizuire.</p>
    </Action>
  </TaxonomyDrawer>;
}

export async function SupplierCatalogue({ api, item, canReadImports, canStage, state, chosen, history = false }: Panel & {
  api: Km0Api; chosen?: string; history?: boolean;
}) {
  const title = history ? "Sincronizări" : "Catalog furnizor";
  const register = "/operatiuni/importuri?" + new URLSearchParams({ supplierId: item.id }).toString();
  const [result, offers] = await Promise.all([
    canReadImports ? api.get("/v1/staff/imports", { query: { supplierId: item.id, limit: 8 } })
      .then(page => ({ page }), (error: unknown) => ({ error })) : undefined,
    !history && canReadImports ? api.get("/v1/staff/suppliers/{id}/offers", {
      params: { id: item.id }, query: { limit: 8 },
    }).then(page => ({ page }), (error: unknown) => ({ error })) : undefined,
  ]);
  const page = result && "page" in result ? result.page : undefined;
  const batch = page?.items.find(item => item.id === reference(chosen));
  const preview = !history && batch ? await api.get("/v1/staff/imports/{id}/rows", {
    params: { id: batch.id }, query: { limit: 8 },
  }).then(page => ({ page }), (error: unknown) => ({ error })) : undefined;
  return <section className="table-card taxonomy-table-card">
    <header className="taxonomy-section-head"><div><h2>{title}</h2>
      <p>{history ? "Sincronizările automate, programarea și diagnosticele nu sunt furnizate de API. Loturile de mai jos reprezintă importuri înregistrate." :
        "Consultă loturile acestui furnizor. Asocierile cu variantele din catalog sunt disponibile în secțiunea Mapări."}</p></div>
      <div className="taxonomy-tools">{canReadImports && <Link className="taxonomy-action" href={register}>Caută în importuri <ArrowUpRight size={15} aria-hidden="true" /></Link>}
        {!history && canStage && <Link className="taxonomy-action action-button" scroll={false} href={supplierUrl({ ...state, import: "1" })}>Importă catalog</Link>}</div>
    </header>
    {!canReadImports && <p className="taxonomy-soft">Consultarea loturilor și a prețurilor de achiziție necesită permisiunile pentru importuri și costuri.</p>}
    {result && "error" in result && <ApiFailure error={result.error} retry={supplierUrl(state)} />}
    {page && <>
      <p className="taxonomy-soft">Loturi înregistrate pentru <strong>{item.name}</strong>.</p>
      <DataTable label="Loturi de import găsite" columns={["Furnizor în lot", "Înregistrat", "Rânduri", "Stare", "Acțiuni"]}
        emptyCell={<div className="taxonomy-empty">Nu sunt loturi pentru acest furnizor.</div>}
        rows={page.items.map(batch => ({ key: batch.id, cells: [
          batch.supplier, dateTime(batch.stagedAt), batch.rowCount,
          <span key="state" className="taxonomy-chip" data-positive={batch.status === "reviewed" || undefined}>
            {importStatus(batch)}</span>,
          history ? <Link key="open" className="taxonomy-icon-action" href={"/operatiuni/importuri/" + batch.id + "?returnSupplier=" + item.id}
            title="Deschide lotul" aria-label={`Deschide lotul din ${dateTime(batch.stagedAt)}`}><ArrowUpRight size={15} aria-hidden="true" /></Link>
            : <Link key="open" className="taxonomy-icon-action" href={supplierUrl({ ...state, lot: batch.id })} scroll={false}
              title="Previzualizează rândurile" aria-label={`Vezi rândurile lotului din ${dateTime(batch.stagedAt)}`}><ClipboardList size={15} aria-hidden="true" /></Link>,
        ] }))} />
      {page.hasMore && <p className="taxonomy-soft">Deschide registrul de importuri pentru restul loturilor.</p>}
    </>}
    {offers && <><h3>Oferte aplicate recent</h3>
      {"error" in offers ? <ApiFailure error={offers.error} retry={supplierUrl(state)} />
      : <DataTable emptyTitle="Nicio ofertă aplicată" columns={["Produs / SKU","SKU furnizor","Preț furnizor","Cantitate furnizor","Lot"]}
        rows={offers.page.items.map(offer=>({ key:offer.variantId+offer.batchId,cells:[
          offer.name+" · "+offer.sku,offer.supplierSku,
          new Intl.NumberFormat("ro-RO",{ style:"currency",currency:offer.currency }).format(Number(offer.amountMinor)/100),
          offer.quantity,<Link key="batch" href={"/operatiuni/importuri/"+offer.batchId+"?returnSupplier="+item.id}>Vezi lotul</Link>,
        ] }))} />}</>}
    {preview && batch && <TaxonomyDrawer title="Rânduri din lotul de import" returnTo={supplierUrl(state)}>
      <p className="taxonomy-soft">{batch.supplier} · {dateTime(batch.stagedAt)} · primele 8 rânduri din lot</p>
      {"error" in preview ? <ApiFailure error={preview.error} retry={supplierUrl({ ...state, lot: batch.id })} />
        : <DataTable label="Rândurile lotului de import" columns={["SKU furnizor", "Denumire", "Stoc furnizor", "Rezultat"]}
          rows={preview.page.items.map(row => ({
            key: String(row.rowNumber), cells: [row.sku ?? "—", stringValue(row.normalized, "name") ?? row.source[1] ?? "—",
              numberValue(row.normalized, "supplierQuantity") ?? "—", changes[row.changeType]],
          }))} />}
      <Link href={"/operatiuni/importuri/" + batch.id + "?returnSupplier=" + item.id} className="taxonomy-action">Deschide lotul complet <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </TaxonomyDrawer>}
  </section>;
}

function stringValue(value: unknown, key: string) {
  if (typeof value !== "object" || !value) return undefined;
  const field: unknown = Object.getOwnPropertyDescriptor(value, key)?.value;
  return typeof field === "string" ? field : undefined;
}

function numberValue(value: unknown, key: string) {
  if (typeof value !== "object" || !value) return undefined;
  const field: unknown = Object.getOwnPropertyDescriptor(value, key)?.value;
  return typeof field === "number" ? field : undefined;
}

const mapping = [
  { key: "produse", label: "Produse și identificatori", link: "/operatiuni/produse", action: "Vezi catalogul de produse", permission: "products.read" },
  { key: "categorii", label: "Categorii", link: "/operatiuni/categorii", action: "Vezi categoriile", permission: "products.read" },
  { key: "marci", label: "Mărci", link: "/operatiuni/marci-produse", action: "Vezi mărcile de produse", permission: "products.read" },
  { key: "atribute", label: "Atribute și valori", link: "/operatiuni/categorii?tab=biblioteca", action: "Vezi biblioteca de atribute", permission: "products.read" },
] as const;

export function SupplierMappings({ item, principal, state, canReadImports, selected }: Panel & { selected?: string }) {
  const active = mapping.find(item => item.key === selected) ?? mapping[0];
  return <section className="table-card taxonomy-table-card">
    <header className="taxonomy-section-head"><div><h2>Mapări</h2><p>Legăturile dintre datele primite și catalogul canonic necesită validare în API.</p></div></header>
    <nav className="taxonomy-subtabs" aria-label="Tipuri de mapări">
      {mapping.map(item => <Link key={item.key} href={supplierUrl({ ...state, tip: item.key })} scroll={false}
        aria-current={item.key === active.key ? "page" : undefined}>{item.label}</Link>)}
    </nav>
    <div className="supplier-note">
      <Tag size={18} aria-hidden="true" /><div><h3>{active.label}</h3>
        <p>{active.key === "produse" ? "Vezi variantele deja asociate acestui furnizor. Pentru asocieri noi sau conflicte, deschide lotul în Importuri cataloage și rezolvă rândurile înainte de aplicare." :
          "API-ul nu expune asocieri configurabile pentru această mapare."}</p>
        {hasAllPermissions(principal, [active.permission]) && <Link href={active.link} className="taxonomy-action">
          {active.action} <ArrowUpRight size={15} aria-hidden="true" /></Link>}
        {active.key === "produse" && canReadImports && <Link
          href={"/operatiuni/importuri?" + new URLSearchParams({ supplierId: item.id })}
          className="taxonomy-action">Vezi loturile furnizorului <ArrowUpRight size={15} aria-hidden="true" /></Link>}
        {active.key === "produse" && hasAllPermissions(principal, ["products.read", "suppliers.manage"]) &&
          <Link href={"/operatiuni/produse?" + new URLSearchParams({ view: "variante", supplierId: item.id })}
            className="taxonomy-action">Vezi variantele asociate <ArrowUpRight size={15} aria-hidden="true" /></Link>}
      </div>
    </div>
  </section>;
}

export function SupplierCommercial({ item }: Panel) {
  return <section className="table-card taxonomy-table-card">
    <header className="taxonomy-section-head"><div><h2>Condiții comerciale</h2>
      <p>Contractul actual permite păstrarea observațiilor din profilul furnizorului.</p></div></header>
    <ValueList fields={[["Observații comerciale sau tehnice", item.profile.notes ?? "Nicio observație înregistrată"]]} />
    <p className="taxonomy-soft">Termenele, discounturile și costurile efective necesită configurare în API. Moneda din loturi rămâne cea transmisă de furnizor.</p>
  </section>;
}

export function SupplierDocuments({ item }: Panel) {
  const documentation = httpsLink(item.profile.documentationUrl);
  return <section className="table-card taxonomy-table-card">
    <header className="taxonomy-section-head"><div><h2>Documente</h2>
      <p>Adresă de documentație salvată în profilul furnizorului.</p></div></header>
    {documentation ? <div className="supplier-note"><FileText size={18} aria-hidden="true" />
      <External value={documentation} title="Deschide documentația furnizorului" /></div>
      : <div className="supplier-note"><Building2 size={18} aria-hidden="true" /><p>Nicio adresă de documentație înregistrată.</p></div>}
    <p className="taxonomy-soft">Încărcarea documentelor private și istoricul versiunilor nu sunt disponibile prin API.</p>
  </section>;
}

function External({ value, title }: { value?: string; title: string }) {
  const url = httpsLink(value);
  return url ? <a className="taxonomy-action" href={url} target="_blank" rel="noopener noreferrer">{title}
    <ArrowUpRight size={14} aria-hidden="true" /></a> : "Nespecificat";
}
