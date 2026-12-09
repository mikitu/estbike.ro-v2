import Link from "next/link";
import { CataloguePicker } from "../components/catalogue-picker";
import { DataTable, Feedback, Pagination } from "../components/management";
import { Action, SelectField, TextField } from "../components/operations";
import { Editor, Register, searchParams, type RegisterQuery } from "../components/register";
import { hasAllPermissions, type Principal } from "../lib/access";
import { grants, verdicts } from "../lib/operations";
import { dateTime, pageQuery, reference } from "../lib/presentation";
import type { Km0Api } from "../lib/staff-api";

const verdictLabels = { compatible: "Compatibil", incompatible: "Incompatibil", unknown: "Necunoscut" };
const changeLabels = { new: "Nou", changed: "Modificat", unchanged: "Identic", missing: "Lipsă", invalid: "Invalid" };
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
    const selected = source ? (await api.get("/v1/staff/supplier-sources", { query: { q: source } })).items[0] : undefined;
    return <Editor back={path}><Action principal={principal} operation="stageImport" title="Analizează catalogul">
      <CataloguePicker kind="source" name="source" label="Furnizor" selected={selected} />
      <label>Fișier CSV<input name="file" type="file" accept=".csv,text/csv" /></label>
      <details><summary>Lipește conținutul CSV manual</summary><TextField name="csv" label="Conținut CSV" max={70000} optional /></details>
      <p>Antetul fișierului este <code>sku,name,currency,amount_minor,supplier_quantity</code>. Un import acceptă între 1 și 500 de rânduri.</p>
    </Action></Editor>;
  }
  const batch = reference(id ?? query.batch);
  if (batch) {
    const [batchPage, page] = await Promise.all([
      api.get("/v1/staff/imports", { query: { q: batch } }),
      api.get("/v1/staff/imports/{id}/rows", { params: { id: batch }, query: pageQuery(query.offset, query.limit) }),
    ]);
    const record = batchPage.items.find(item => item.id === batch);
    if (!record) return <Feedback title="Import indisponibil"><Link href={path}>Înapoi la importuri</Link></Feedback>;
    const supplier = reference(query.returnSupplier);
    return <div className="operation-stack catalogue-register"><div className="product-topline">
      <Link href={path}>Înapoi la importuri</Link>
      {supplier && hasAllPermissions(principal, ["suppliers.manage"]) &&
        <Link href={"/operatiuni/furnizori?supplierId=" + supplier + "&view=catalog"}>Înapoi la fișa furnizorului</Link>}
    </div>
      <div className="product-topline"><h2>{record.supplier}</h2><span>{dateTime(record.stagedAt)} · {record.rowCount} rânduri · {record.status === "reviewed" ? "Revizuit" : "De revizuit"}</span></div>
      <DataTable columns={["Rând", "SKU", "Modificare", "Date furnizor", "Observații"]} rows={page.items.map(item => ({
        key: String(item.rowNumber), cells: [item.rowNumber, item.sku ?? "—", changeLabels[item.changeType], item.source.join(" · ") || "—", item.errorMessage ?? "—"],
      }))} />
      <Pagination resize base={path + "/" + batch} state={{ returnSupplier: supplier }} page={page} />
      {record.status === "staged" && <Action principal={principal} operation="reviewImport" target={batch} title="Marchează ca revizuit" confirmation="Confirmi că ai verificat rândurile acestui import?" />}
    </div>;
  }
  const page = await api.get("/v1/staff/imports", { query: searchParams(query) });
  return <Register path={path} query={query} page={page} hint="Loturile CSV primite de la furnizori și starea verificării lor." search="Caută după furnizor sau cod"
    action={hasAllPermissions(principal, grants.stageImport) ? { href: path + "/nou", label: "Import nou" } : undefined}>
    <DataTable emptyTitle={query.q ? "Niciun rezultat pentru căutare" : "Niciun catalog importat"} emptyHint={query.q ? "Schimbă termenul de căutare sau resetează filtrul." : "Aici apar loturile trimise la analiză și rezultatele revizuirii."}
      columns={["Furnizor", "Data importului", "Rânduri", "Stare", "Acțiuni"]} rows={page.items.map(item => ({
      key: item.id, cells: [item.supplier, dateTime(item.stagedAt), item.rowCount, item.status === "reviewed" ? "Revizuit" : "De revizuit", <Link key="open" href={path + "/" + item.id}>Deschide lotul</Link>],
    }))} />
  </Register>;
}
