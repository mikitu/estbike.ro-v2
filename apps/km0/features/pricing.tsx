import Link from "next/link";
import { History, Pencil } from "lucide-react";
import { IconAction } from "../components/actions";
import { ApiFailure, DataTable, Feedback, Pagination, ValueList } from "../components/management";
import { Action, Field, SelectField } from "../components/operations";
import { Editor, Register, searchParams } from "../components/register";
import { hasAllPermissions } from "../lib/access";
import { currencies, grants } from "../lib/operations";
import { date, dateTime, pageQuery, reference } from "../lib/presentation";
import { CommercialExchange } from "./references-config";
import type { RegisterProps } from "./supply";

const ruleLabels = { markup: "Adaos comercial", gross_margin: "Marjă brută" };
const money = (minor: string, currency: string) => new Intl.NumberFormat("ro-RO", { style: "currency", currency }).format(Number(minor) / 100);

export async function ExchangeRates(props: RegisterProps) {
  const { path,query }=props;
  return <div className="operation-stack">
    <nav className="register-tabs" aria-label="Surse curs valutar">
      <Link href={path} aria-current={query.tab!=="comercial"?"page":undefined}>Referință BNR și istoric</Link>
      <Link href={path+"?tab=comercial"} aria-current={query.tab==="comercial"?"page":undefined}>Cotații UniCredit</Link>
    </nav>
    {query.tab==="comercial"?await CommercialExchange(props):await ReferenceRates(props)}
  </div>;
}

async function ReferenceRates({ api, principal, path, id, query }: RegisterProps) {
  if (id === "nou") return <Editor back={path}><Action principal={principal} operation="exchange" title="Salvează cursul valutar">
    <SelectField name="baseCurrency" label="Din moneda" options={currencies} value="EUR" />
    <SelectField name="quoteCurrency" label="În moneda" options={currencies} value="RON" />
    <Field name="rate" label="Curs pentru o unitate" /><Field name="effectiveDate" type="date" label="Valabil de la" />
    <Field name="source" label="Sursa cursului" max={120} />
  </Action></Editor>;
  const [page, referenceRate] = await Promise.all([
    api.get("/v1/staff/pricing/exchange-rates", { query: searchParams(query) }),
    api.get("/v1/staff/pricing/exchange-rates", { query: { source: "BNR · flux XML", limit: 1 } })
      .then(({ items: [rate] }) => rate)
      .catch((error: unknown) => ({ error })),
  ]);
  const rateValue = (rate: string) => {
    const [whole, fraction] = rate.split(".");
    return BigInt(whole).toLocaleString("ro-RO") + (fraction ? "," + fraction : "");
  };
  const reload = new URLSearchParams({ limit: String(page.limit), offset: String(page.offset) });
  if (query.q) reload.set("q", query.q);
  return <div className="operation-stack">
    <section className="table-card message">
      <div className="product-topline"><h2>Ultimul curs oficial EUR/RON din registru</h2><a className="km0-action" href={path + "?" + reload}>Reîncarcă registrul</a></div>
      {!referenceRate ? <Feedback title="Curs oficial indisponibil">Nu există încă o publicație BNR în registru.</Feedback> :
        "error" in referenceRate ? <ApiFailure error={referenceRate.error} retry={path} /> :
          <ValueList fields={[["Pereche valutară", referenceRate.baseCurrency + " → " + referenceRate.quoteCurrency],
            ["Curs pentru o unitate", rateValue(referenceRate.rate)], ["Data de referință", date(referenceRate.effectiveDate)],
            ["Sursă", referenceRate.source]]} />}
    </section>
    <Register path={path} query={query} page={page} hint="Cursul de referință EUR/RON de la BNR și cursurile introduse manual, ordonate după data de referință."
    search="Caută moneda sau sursa" action={{ href: path + "/nou", label: "Curs nou" }}>
    <DataTable emptyTitle={query.q ? "Niciun rezultat pentru căutare" : "Niciun curs înregistrat"} emptyHint={query.q ? "Schimbă termenul de căutare sau resetează filtrul." : "Adaugă perechea valutară, sursa și data primului curs."}
      columns={["Pereche valutară", "Curs pentru o unitate", "Data cursului", "Sursă"]} rows={page.items.map(item => ({
      key: item.id, cells: [item.baseCurrency + " → " + item.quoteCurrency, rateValue(item.rate), date(item.effectiveDate), item.source === "BNR · flux XML" ? <a key="bnr" href="https://curs.bnr.ro/nbrfxrates.xml">BNR · flux XML</a> : item.source],
    }))} />
    </Register>
  </div>;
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
    const history = "/v1/staff/pricing/variants/{id}/history";
    const params = { id: variant };
    const currency = currencies.find(item => item === query.currency);
    const href = (moneyCurrency?: typeof currencies[number], edit = false) =>
      path + (edit ? "/nou" : "") + "?" + new URLSearchParams({ variant, ...(moneyCurrency && { currency: moneyCurrency }) });
    if (id === "nou") {
      const selectedCurrency = currency ?? "RON";
      if (!canManage) return <Editor back={href(selectedCurrency)}><Feedback title="Acces restricționat" /></Editor>;
      const { items: [current] } = await api.get(history, { params, query: { limit: 1, currency: selectedCurrency } });
      return <Editor back={href(selectedCurrency)}>
        <nav aria-label="Moneda prețului nou" className="register-tabs">
          {currencies.map(item => <Link key={item} href={href(item, true)} aria-current={selectedCurrency === item ? "page" : undefined}>{item}</Link>)}
        </nav>
        <Action key={selectedCurrency} principal={principal} operation="price" target={variant} title="Salvează prețul">
          <ValueList fields={[["Variantă", selected.label], ["Monedă", selectedCurrency],
            ["Ultimul preț înregistrat", current ? money(current.amountMinor, current.currency) : "Fără preț înregistrat în această monedă"]]} />
          <input type="hidden" name="currency" value={selectedCurrency} />
          <input type="hidden" name="expectedPriceId" value={current?.id ?? "nou"} />
          <label>Preț de vânzare<input name="amount" inputMode="decimal" required placeholder="129,90" /></label>
          <label>Preț de referință pentru promoție<input name="compareAt" inputMode="decimal" placeholder="Opțional" /></label>
        </Action>
      </Editor>;
    }
    const page = await api.get(history, { params, query: { ...pageQuery(query.offset, query.limit), currency } });
    return <div className="operation-stack"><Link href={path}>Înapoi la prețuri</Link>
      <div className="product-topline"><h2>{selected.label}</h2>{canManage && <Link className="product-add" href={href(currency ?? "RON", true)}>Înregistrează preț</Link>}</div>
      <nav aria-label="Moneda istoricului de preț" className="register-tabs">
        <Link href={href()} aria-current={!currency ? "page" : undefined}>Toate monedele</Link>
        {currencies.map(item => <Link key={item} href={href(item)} aria-current={currency === item ? "page" : undefined}>{item}</Link>)}
      </nav>
      {hasAllPermissions(principal, ["pricing.cost.read"]) && await CommercialBasis({ api,principal,variant,currency: currency ?? "RON" })}
      <DataTable columns={["Data înregistrării", "Preț de vânzare", "Preț de referință", "Operator"]} rows={page.items.map(item => ({
        key: item.id, cells: [dateTime(item.recordedAt), money(item.amountMinor, item.currency), item.compareAtMinor != null ? money(item.compareAtMinor, item.currency) : "—", item.operator],
      }))} /><Pagination resize base={path} state={{ variant, currency }} page={page} />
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
    hint="Ultimul preț înregistrat pentru fiecare variantă de produs. Deschide istoricul variantei pentru cost, baza TVA și marja efectivă." search="Caută produs, variantă sau SKU">
    <DataTable columns={["Produs / variantă", "SKU", "Ultimul preț", "Înregistrat", "Acțiuni"]} rows={page.items.map(item => ({
      key: item.id, cells: [<span key="product">{item.name}<small>{item.label}</small></span>, item.sku, item.amountMinor != null && item.currency ? money(item.amountMinor, item.currency) : "Fără preț",
        item.recordedAt ? dateTime(item.recordedAt) : "—", <span key="actions" className="product-row-actions">
          <IconAction href={path + "?variant=" + item.id} label={`Vezi istoricul de preț pentru ${item.sku}`}><History size={16} aria-hidden="true" /></IconAction>
          {canManage && <IconAction href={path + "/nou?" + new URLSearchParams({
            variant: item.id, currency: currencies.find(currency => currency === item.currency) ?? "RON",
          })} label={`Înregistrează preț pentru ${item.sku}`}><Pencil size={16} aria-hidden="true" /></IconAction>}
        </span>],
    }))} />
  </Register></div>;
}

async function CommercialBasis({ api, principal, variant, currency }: Pick<RegisterProps,"api"|"principal"> & {
  variant: string; currency: typeof currencies[number];
}) {
  const result = await api.get("/v1/staff/pricing/variants/{id}/commercial-basis", { params: { id: variant }, query: { currency } })
    .catch((error: unknown) => ({ error }));
  if ("error" in result) {
    if (result.error instanceof Error && "status" in result.error && result.error.status === 404) return null;
    return <ApiFailure error={result.error} retry={"/operatiuni/preturi?" + new URLSearchParams({ variant,currency })} />;
  }
  const format = (minor: string | null | undefined) => minor == null ? "Necunoscut" : money(minor,currency);
  const percentage = (raw: string | null) => {
    if (raw === null) return "Necunoscută";
    const number = BigInt(raw);
    const positive = number < 0n ? -number : number;
    return (number < 0n ? "−" : "") + (positive / 100n).toLocaleString("ro-RO") + "," + String(positive % 100n).padStart(2,"0") + "%";
  };
  return <section className="table-card message">
    <h2>Cost, TVA și marjă · {currency}</h2>
    <ValueList fields={[
      ["Cost de achiziție net",format(result.cost?.amountMinor)],["Referința costului",result.cost?.reference],
      ["Cotă TVA",result.tax ? percentage(String(result.tax.vatBasisPoints)) : "Neconfigurată"],
      ["Baza prețului",result.tax ? result.tax.priceBasis === "gross" ? "Include TVA" : "Fără TVA" : "Neconfigurată"],
      ["Referința TVA",result.tax?.reference],["Vânzare netă",format(result.netSaleMinor)],["Marjă brută",format(result.marginMinor)],
      ["Marjă procentuală",percentage(result.marginBasisPoints)],
    ]} />
    {hasAllPermissions(principal,grants.cost) && <details><summary>Înregistrează cost sau configurație TVA</summary>
      <Action principal={principal} operation="cost" target={variant} title="Înregistrează costul net">
        <input type="hidden" name="currency" value={currency} /><input type="hidden" name="expectedId" value={result.cost?.id ?? "nou"} />
        <label>Cost net<input name="amount" inputMode="decimal" required /></label>
        <Field name="reference" label="Referință de achiziție" max={120} />
      </Action>
      <Action principal={principal} operation="tax" target={variant} title="Înregistrează configurația TVA">
        <input type="hidden" name="currency" value={currency} /><input type="hidden" name="expectedId" value={result.tax?.id ?? "nou"} />
        <label>Cotă TVA (%)<input name="vat" inputMode="decimal" required /></label>
        <SelectField name="priceBasis" label="Baza prețului înregistrat" options={["gross","net"]} labels={{ gross: "Include TVA",net: "Fără TVA" }} value={result.tax?.priceBasis} />
        <Field name="reference" label="Referință pentru configurația TVA" max={120} />
      </Action>
    </details>}
  </section>;
}
