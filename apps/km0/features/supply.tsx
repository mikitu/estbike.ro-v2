import Link from "next/link";
import { TaxonomyDrawer } from "./catalogue-taxonomy/drawer";
import { CataloguePicker } from "../components/catalogue-picker";
import { DataTable, Feedback, Pagination } from "../components/management";
import { Action, Field, SelectField, TextField } from "../components/operations";
import { Editor, Register, searchParams, type RegisterQuery } from "../components/register";
import { hasAllPermissions, type Principal } from "../lib/access";
import { grants, verdicts } from "../lib/operations";
import { dateTime, pageQuery, reference } from "../lib/presentation";
import type { Km0Api } from "../lib/staff-api";

const verdictLabels = { compatible: "Compatibil", incompatible: "Incompatibil", unknown: "Necunoscut" };
const changeLabels = { new: "Nou", changed: "Modificat", unchanged: "Identic", missing: "Lipsă", invalid: "Invalid" };
const importFields = ["SKU furnizor", "Denumire", "Monedă", "Preț în unități minore", "Cantitate furnizor"];
const rowIssues: Record<string, string> = { "Duplicate supplier SKU": "SKU furnizor repetat în lot", "Invalid row fields": "Câmpuri invalide" };
export type RegisterProps = { api: Km0Api; principal: Principal; path: string; id?: string; query: RegisterQuery };

export async function Compatibility({ api, principal, path, id, query }: RegisterProps) {
  if (id === "nou") {
    const variant = reference(query.variant);
    const selected = variant ? (await api.get("/v1/staff/catalogue-options/skus", { query: { q: variant } })).items[0] : undefined;
    return <Editor back={path}><Action principal={principal} operation="compatibility" title="Salvează evaluarea">
      <CataloguePicker kind="sku" name="productVariantId" label="Variantă produs" selected={selected} />
      <CataloguePicker kind="vehicle" name="vehicleVariantId" label="Variantă vehicul" />
      <SelectField name="verdict" label="Verdict" options={verdicts} labels={verdictLabels} />
      <TextField name="evidence" label="Dovadă sau referință tehnică" max={400} />
    </Action></Editor>;
  }
  const page = await api.get("/v1/staff/compatibility", { query: searchParams(query) });
  return <Register path={path} query={query} page={page} hint="Evaluările de compatibilitate dintre variantele de produs și vehicule, în ordinea înregistrării."
    search="Caută produs, SKU sau vehicul" action={{ href: path + "/nou", label: "Evaluare nouă" }}>
    <DataTable emptyTitle={query.q ? "Niciun rezultat pentru căutare" : "Nicio evaluare înregistrată"} emptyHint={query.q ? "Schimbă termenul de căutare sau resetează filtrul." : "Adaugă o evaluare pentru a documenta compatibilitatea unei variante cu un vehicul."}
      columns={["Produs / SKU", "Vehicul", "Verdict", "Dovadă", "Înregistrat"]} rows={page.items.map(item => ({
      key: item.id, cells: [<span key="product">{item.product}<small>{item.sku}</small></span>, item.vehicle, verdictLabels[item.verdict], item.evidence, dateTime(item.reviewedAt)],
    }))} />
  </Register>;
}

export async function Imports({ api, principal, path, id, query }: RegisterProps) {
  if (id === "nou") {
    if (!hasAllPermissions(principal, grants.stageImport)) return <Feedback title="Acces restricționat" />;
    const source = reference(query.source);
    const selected = source ? (await api.get("/v1/staff/supplier-sources", { query: { q: source } })).items.find(item => item.id === source) : undefined;
    return <Editor back={path}><Action principal={principal} operation="stageImport" title="Analizează catalogul">
      <CataloguePicker kind="source" name="source" label="Sursă de catalog" selected={selected} />
      {source && !selected && <p>Referința din link nu mai este disponibilă. Selectează sursa pentru acest lot.</p>}
      <label>Fișier CSV<input name="file" type="file" accept=".csv,text/csv" /></label>
      <details><summary>Lipește conținutul CSV manual</summary><TextField name="csv" label="Conținut CSV" max={70000} optional /></details>
      <p>Antetul fișierului este <code>sku,name,currency,amount_minor,supplier_quantity</code>. Un import acceptă între 1 și 500 de rânduri.</p>
    </Action></Editor>;
  }
  const batch = reference(id ?? query.batch);
  if (batch) {
    const [batchPage, page, plan] = await Promise.all([
      api.get("/v1/staff/imports", { query: { q: batch } }),
      api.get("/v1/staff/imports/{id}/rows", { params: { id: batch }, query: pageQuery(query.offset, query.limit) }),
      api.get("/v1/staff/imports/{id}/application", { params: { id: batch } }).catch(error => {
        if (error instanceof Error && "status" in error && error.status === 404) return null;
        throw error;
      }),
    ]);
    const record = batchPage.items.find(item => item.id === batch);
    if (!record) return <Feedback title="Import indisponibil"><Link href={path}>Înapoi la importuri</Link></Feedback>;
    const supplier = reference(query.returnSupplier);
    const decisions = new Map(plan?.rows.map(row => [row.row,row]));
    const selectedRow = decisions.get(Number(query.rand));
    const canResolve = plan && !plan.appliedAt && hasAllPermissions(principal,grants.resolveImport);
    const conflicts = plan?.rows.filter(row => row.status === "conflict").length;
    const changes = plan?.rows.flatMap(row=>row.comparison?[row.comparison]:[])??[];
    const additions=changes.filter(change=>!change.before).length;
    const modified=changes.filter(({before,after})=>before&&(before.currency!==after.currency||
      before.amountMinor!==after.amountMinor||before.supplierQuantity!==after.supplierQuantity)).length;
    const skipped=plan?.rows.filter(row=>row.status==="skip").length??0;
    const batchPath = path + "/" + batch;
    const detailParams = new URLSearchParams({ limit: String(page.limit), offset: String(page.offset), ...(supplier && { returnSupplier: supplier }) });
    const back = batchPath + "?" + detailParams;
    return <div className="operation-stack catalogue-register"><div className="product-topline">
      <Link href={path}>Înapoi la importuri</Link>
      {supplier && hasAllPermissions(principal, ["suppliers.manage"]) &&
        <Link href={"/operatiuni/furnizori?supplierId=" + supplier + "&view=catalog"}>Înapoi la fișa furnizorului</Link>}
    </div>
      <div className="product-topline"><h2>{record.supplier}</h2><span>{dateTime(record.stagedAt)} · {record.rowCount} rânduri · {plan?.appliedAt ? "Aplicat · " + dateTime(plan.appliedAt) : record.status === "reviewed" ? "Revizuit" : "De revizuit"}</span></div>
      {plan && <p>{changes.length>0&&<>{additions} oferte noi · {modified} modificate · {changes.length-additions-modified} nemodificate · </>}
        {skipped} rânduri omise · {conflicts} conflicte. Aplicarea actualizează ofertele furnizorului pentru variantele canonice asociate.</p>}
      <DataTable columns={["Rând", "SKU furnizor / Produs", "Modificare", "Preț furnizor", "Cantitate furnizor", "Validare", "Date primite", "Aplicare"]}
        rows={page.items.map(item => {
          const raw = item.normalized;
          const value = raw && raw as Record<string, unknown>;
          const name = typeof value?.name === "string" ? value.name : undefined;
          const price = typeof value?.amountMinor === "string" && /^\d{1,15}$/.test(value.amountMinor) &&
            (value.currency === "EUR" || value.currency === "RON")
            ? new Intl.NumberFormat("ro-RO", { style: "currency", currency: value.currency }).format(Number(value.amountMinor) / 100)
            : "—";
          const quantity = typeof value?.supplierQuantity === "number" ? value.supplierQuantity : "—";
          const decision = decisions.get(item.rowNumber);
          const comparison=decision?.comparison;
          const offerLabel=(offer:NonNullable<typeof comparison>["before"])=>offer?
            new Intl.NumberFormat("ro-RO",{style:"currency",currency:offer.currency}).format(Number(offer.amountMinor)/100)+
              " · "+offer.supplierQuantity+" buc.":"Fără ofertă anterioară";
          return { key: String(item.rowNumber), cells: [
            item.rowNumber, <div key="identity">{item.sku ?? "—"}{name && <small>{name}</small>}</div>,
            changeLabels[item.changeType], price, quantity,
            item.errorMessage ? rowIssues[item.errorMessage] ?? item.errorMessage : "—",
            item.source.length > 0 ? <details key="source"><summary>Vezi rândul</summary><dl>
              {item.source.map((value, index) => <div key={index}><dt>{importFields[index] ?? "Coloana " + (index + 1)}</dt><dd>{value || "—"}</dd></div>)}
            </dl></details> : "—",
            <div key="application">{decision?.status === "ready" ? "Pregătit" : decision?.status === "skip" ? "Omis" : decision ? "Conflict" : "—"}
              {comparison&&<details><summary>Compară oferta</summary>
                <dl><div><dt>Înainte</dt><dd>{offerLabel(comparison.before)}</dd></div>
                  <div><dt>După</dt><dd>{offerLabel(comparison.after)}</dd></div></dl>
                {comparison.previousBatchId&&<Link href={path+"/"+comparison.previousBatchId}>Vezi lotul anterior</Link>}
              </details>}
              {decision && canResolve && <div><Link className="km0-action" href={back + "&rand=" + item.rowNumber}>Rezolvă rândul</Link></div>}
            </div>,
          ] };
        })} />
      <Pagination resize base={path + "/" + batch} state={{ returnSupplier: supplier }} page={page} />
      {record.status === "staged" && <Action principal={principal} operation="reviewImport" target={batch} title="Marchează ca revizuit" confirmation="Confirmi că ai verificat rândurile acestui import?">
        {supplier && <input type="hidden" name="returnSupplier" value={supplier} />}
      </Action>}
      {canResolve && plan.reviewed && conflicts === 0 && <Action principal={principal} operation="applyImport" target={batch} title="Aplică lotul"
        confirmation="Confirmi actualizarea ofertelor furnizorului folosind asocierile verificate?">
        {supplier && <input type="hidden" name="returnSupplier" value={supplier} />}<input type="hidden" name="revision" value={plan.revision} />
      </Action>}
      {canResolve && selectedRow && <TaxonomyDrawer title={"Decizie pentru rândul " + selectedRow.row} returnTo={back} editable>
        <p>{selectedRow.sku ?? "SKU necunoscut"}{selectedRow.reason && " · " + (({
          canonical_variant_required: "Selectează varianta canonică", invalid_supplier_row: "Date de furnizor invalide",
          duplicate_supplier_sku: "SKU furnizor duplicat", duplicate_canonical_variant: "Aceeași variantă apare în mai multe rânduri",
          supplier_mapping_conflict: "Conflict cu o asociere existentă", canonical_variant_unavailable: "Variantă indisponibilă",
          missing_from_feed: "Rând absent din lotul primit",
        } as Record<string,string>)[selectedRow.reason] ?? selectedRow.reason)}</p>
        <Action principal={principal} operation="resolveImport" target={batch} title="Asociază varianta">
          {supplier && <input type="hidden" name="returnSupplier" value={supplier} />}<input type="hidden" name="revision" value={plan.revision} /><input type="hidden" name="row" value={selectedRow.row} />
          <CataloguePicker kind="sku" name="variantId" label="Variantă canonică" />
          <Field name="reason" label="Motivul asocierii" max={120} />
        </Action>
        <Action principal={principal} operation="resolveImport" target={batch} title="Omite rândul">
          {supplier && <input type="hidden" name="returnSupplier" value={supplier} />}<input type="hidden" name="revision" value={plan.revision} /><input type="hidden" name="row" value={selectedRow.row} />
          <input type="hidden" name="decision" value="skip" /><Field name="reason" label="Motivul omiterii" max={120} />
        </Action>
      </TaxonomyDrawer>}
    </div>;
  }
  const supplierId = reference(query.supplierId);
  const sourceId = reference(query.sourceId);
  const state = { supplierId, sourceId };
  const page = await api.get("/v1/staff/imports", { query: { ...searchParams(query), ...state } });
  const scoped = Boolean(supplierId || sourceId);
  return <Register path={path} query={query} state={state} page={page}
    hint={scoped ? "Loturile din sursa sau de la furnizorul selectat." : "Loturile primite de la furnizori și starea verificării lor."}
    search="Caută după furnizor, cod sau lot" controls={scoped && <Link className="km0-action" href={path}>Toate importurile</Link>}
    action={hasAllPermissions(principal, grants.stageImport) ? { href: path + "/nou" + (sourceId ? "?source=" + sourceId : ""), label: "Import nou" } : undefined}>
    <DataTable emptyTitle={query.q ? "Niciun rezultat pentru căutare" : "Niciun catalog importat"} emptyHint={query.q ? "Schimbă termenul de căutare sau resetează filtrul." : "Aici apar loturile trimise la analiză și rezultatele revizuirii."}
      columns={["Furnizor", "Data importului", "Rânduri", "Stare", "Acțiuni"]} rows={page.items.map(item => ({
      key: item.id, cells: [item.supplier, dateTime(item.stagedAt), item.rowCount, item.status === "reviewed" ? "Revizuit" : "De revizuit", <Link key="open" href={path + "/" + item.id + (supplierId ? "?returnSupplier=" + supplierId : "")}>Deschide lotul</Link>],
    }))} />
  </Register>;
}
