import Link from "next/link";
import { DataTable, Feedback, Pagination } from "../components/management";
import { Action, Field, SelectField } from "../components/operations";
import { Editor, Register, searchParams } from "../components/register";
import { hasAllPermissions } from "../lib/access";
import { currencies, grants } from "../lib/operations";
import { date, dateTime, pageQuery, reference } from "../lib/presentation";
import type { RegisterProps } from "./supply";

const ruleLabels = { markup: "Adaos comercial", gross_margin: "Marjă brută" };
const money = (minor: string, currency: string) => new Intl.NumberFormat("ro-RO", { style: "currency", currency }).format(Number(minor) / 100);

export async function ExchangeRates({ api, principal, path, id, query }: RegisterProps) {
  if (id === "nou") return <Editor back={path}><Action principal={principal} operation="exchange" title="Salvează cursul valutar">
    <SelectField name="baseCurrency" label="Din moneda" options={currencies} value="EUR" />
    <SelectField name="quoteCurrency" label="În moneda" options={currencies} value="RON" />
    <Field name="rate" label="Curs pentru o unitate" /><Field name="effectiveDate" type="date" label="Valabil de la" />
    <Field name="source" label="Sursa cursului" max={120} />
  </Action></Editor>;
  const page = await api.get("/v1/staff/pricing/exchange-rates", { query: searchParams(query) });
  return <Register path={path} query={query} page={page} hint="Cursul de referință EUR/RON de la BNR și cursurile introduse manual, ordonate după data de referință."
    search="Caută moneda sau sursa" action={{ href: path + "/nou", label: "Curs nou" }}>
    <DataTable emptyTitle={query.q ? "Niciun rezultat pentru căutare" : "Niciun curs înregistrat"} emptyHint={query.q ? "Schimbă termenul de căutare sau resetează filtrul." : "Adaugă perechea valutară, sursa și data primului curs."}
      columns={["Pereche valutară", "Curs pentru o unitate", "Data cursului", "Sursă"]} rows={page.items.map(item => ({
      key: item.id, cells: [item.baseCurrency + " → " + item.quoteCurrency, Number(item.rate).toLocaleString("ro-RO", { maximumFractionDigits: 8 }), date(item.effectiveDate), item.source === "BNR · flux XML" ? <a key="bnr" href="https://curs.bnr.ro/nbrfxrates.xml">BNR · flux XML</a> : item.source],
    }))} />
  </Register>;
}

export async function Prices({ api, principal, path, id, query }: RegisterProps) {
  const canManage = hasAllPermissions(principal, grants.price);
  const variant = reference(query.variant ?? query.varianta);
  const rulesPath = path + "?tab=reguli";
  const tabs = <nav aria-label="Registre de preț" className="register-tabs">
    <Link href={path} aria-current={query.tab !== "reguli" ? "page" : undefined}>Prețuri pe SKU</Link>
    <Link href={rulesPath} aria-current={query.tab === "reguli" ? "page" : undefined}>Reguli de marjă și adaos</Link>
  </nav>;
  if (id === "regula-noua") return <Editor back={rulesPath}>{canManage ? <Action principal={principal} operation="pricingRule" title="Salvează regula">
    <Field name="code" label="Cod regulă" max={100} /><SelectField name="type" label="Tip regulă" options={["markup", "gross_margin"]} labels={ruleLabels} />
    <label>Procent (%)<input name="percent" inputMode="decimal" required placeholder="25,00" /></label>
  </Action> : <Feedback title="Acces restricționat" />}</Editor>;
  if (variant) {
    const selected = (await api.get("/v1/staff/catalogue-options/skus", { query: { q: variant } })).items.find(item => item.id === variant);
    if (!selected) return <Feedback title="Varianta este indisponibilă"><Link href={path}>Înapoi la prețuri</Link></Feedback>;
    const detail = path + "?variant=" + variant;
    if (id === "nou") return <Editor back={detail}>{canManage ? <Action principal={principal} operation="price" target={variant} title="Salvează prețul">
      <p>{selected.label}</p><SelectField name="currency" label="Monedă" options={currencies} value="RON" />
      <label>Preț de vânzare<input name="amount" inputMode="decimal" required placeholder="129,90" /></label>
      <label>Preț de referință pentru promoție<input name="compareAt" inputMode="decimal" placeholder="Opțional" /></label>
    </Action> : <Feedback title="Acces restricționat" />}</Editor>;
    const page = await api.get("/v1/staff/pricing/variants/{id}/history", { params: { id: variant }, query: pageQuery(query.offset, query.limit) });
    return <div className="operation-stack"><Link href={path}>Înapoi la prețuri</Link>
      <div className="product-topline"><h2>{selected.label}</h2>{canManage && <Link className="product-add" href={path + "/nou?variant=" + variant}>Înregistrează preț</Link>}</div>
      <DataTable columns={["Data înregistrării", "Preț de vânzare", "Preț de referință"]} rows={page.items.map(item => ({
        key: item.id, cells: [dateTime(item.recordedAt), money(item.amountMinor, item.currency), item.compareAtMinor ? money(item.compareAtMinor, item.currency) : "—"],
      }))} /><Pagination resize base={path} state={{ variant }} page={page} />
    </div>;
  }
  if (query.tab === "reguli") {
    const page = await api.get("/v1/staff/pricing/rules", { query: searchParams(query) });
    return <div className="operation-stack">{tabs}<Register path={path} query={query} state={{ tab: "reguli" }} page={page}
      hint="Regulile comerciale înregistrate pentru adaos și marjă brută." search="Caută după codul regulii"
      action={canManage ? { href: path + "/regula-noua", label: "Regulă nouă" } : undefined}>
      <DataTable emptyTitle={query.q ? "Niciun rezultat pentru căutare" : "Nicio regulă înregistrată"} emptyHint={query.q ? "Schimbă termenul de căutare sau resetează filtrul." : "Aici apar procentele de adaos și de marjă brută definite de echipă."}
      columns={["Cod regulă", "Tip", "Procent"]} rows={page.items.map(item => ({
        key: item.id, cells: [item.code, ruleLabels[item.type], (item.basisPoints / 100).toLocaleString("ro-RO") + "%"],
      }))} />
    </Register></div>;
  }
  const page = await api.get("/v1/staff/pricing/variants", { query: searchParams(query) });
  return <div className="operation-stack">{tabs}<Register path={path} query={query} page={page}
    hint="Ultimul preț înregistrat pentru fiecare variantă de produs." search="Caută produs, variantă sau SKU">
    <DataTable columns={["Produs / variantă", "SKU", "Ultimul preț", "Înregistrat", "Acțiuni"]} rows={page.items.map(item => ({
      key: item.id, cells: [<span key="product">{item.name}<small>{item.label}</small></span>, item.sku, item.amountMinor && item.currency ? money(item.amountMinor, item.currency) : "Fără preț",
        item.recordedAt ? dateTime(item.recordedAt) : "—", <span key="actions" className="product-row-actions"><Link href={path + "?variant=" + item.id}>Istoric</Link>
          {canManage && <Link href={path + "/nou?variant=" + item.id}>Înregistrează preț</Link>}</span>],
    }))} />
  </Register></div>;
}
