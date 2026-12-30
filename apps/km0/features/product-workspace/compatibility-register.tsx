"use client";

import { useRef } from "react";
import { useOptionCounts } from "../../components/option-counts";
import { standardPageSizes } from "../../lib/pagination";
import { PaginationControls } from "../../components/pagination";
import {
  Ban, CarFront, CircleHelp, Ellipsis, Eye, Search,
} from "lucide-react";
import { DataTable } from "../../components/management";
import type { FitmentPage, FitmentQuery, FitmentRule } from "./compatibility-actions";
import { FitmentStatus, verdicts } from "./compatibility-drawers";

export function FitmentRegister({ data, query, loading, filter, inspect, archivedOnly, verification = false, compact = false }: {
  data: FitmentPage;
  query: FitmentQuery;
  loading: boolean;
  filter: (query: FitmentQuery) => void;
  inspect: (rule: FitmentRule) => void;
  archivedOnly: boolean;
  verification?: boolean;
  compact?: boolean;
}) {
  const filters=useRef<HTMLDivElement>(null);
  useOptionCounts(filters, loading?undefined:data.counts);
  const hasFilters = Boolean(query.q || query.manufacturer || query.year || query.scope || !verification && query.verdict);
  const archive = query.archived === "true";
  const summaries = [
    { icon: CarFront, tone: "positive", value: data.summary.compatible, title: "Modele cu potriviri", detail: "Modele distincte cu reguli pozitive" },
    { icon: CircleHelp, tone: "pending", value: data.summary.unknown, title: "În așteptare de evaluare", detail: "Reguli cu rezultat necunoscut" },
    { icon: Ban, tone: "negative", value: data.summary.incompatible, title: "Incompatibilități", detail: "Reguli de excludere" },
  ];
  return <section className="fitment-register" aria-busy={loading} aria-label="Reguli de compatibilitate">
    {!archivedOnly && !verification && <div className="fitment-kpis" aria-label="Rezumatul regulilor active">
      {summaries.map(({ icon: Icon, tone, value, title, detail }) => <div key={title}>
        <span className="fitment-icon" data-tone={tone}><Icon size={21} aria-hidden="true" /></span>
        <div><b>{value}</b><strong>{title}</strong><small>{detail}</small></div>
      </div>)}
    </div>}

    <div ref={filters} className="fitment-filters">
      <label className="fitment-search"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Caută o regulă"
        value={query.q ?? ""} maxLength={120} placeholder="Caută după model, marcă sau cod…"
        onChange={event => filter({ q: event.target.value })} /></label>
      <select name="manufacturer" aria-label="Marcă vehicul" value={query.manufacturer ?? ""} onChange={event => filter({ manufacturer: event.target.value || undefined })}>
        <option value="">Toate mărcile</option>{data.manufacturers.map(brand => <option value={brand.id} key={brand.id}>{brand.name}</option>)}</select>
      {!verification && <select name="verdict" aria-label="Rezultat" value={query.verdict ?? ""} onChange={event => filter({ verdict: (event.target.value || undefined) as FitmentQuery["verdict"] })}>
        <option value="">Toate rezultatele</option>{Object.entries(verdicts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}
      <select name="year" aria-label="An de fabricație" value={query.year ?? ""} onChange={event => filter({ year: Number(event.target.value) || undefined })}>
        <option value="">Toți anii</option>{data.years.map(year => <option key={year} value={year}>{year}</option>)}</select>
      <select name="scope" aria-label="Aplicabilitate" value={query.scope ?? ""} onChange={event => filter({ scope: (event.target.value || undefined) as FitmentQuery["scope"] })}>
        <option value="">Orice aplicabilitate</option><option value="product">Toate variantele</option><option value="sku">SKU specific</option></select>
      {data.hasArchived && !archivedOnly && !verification && <select name="archived" aria-label="Starea regulii" value={archive ? "true" : "false"}
        onChange={event => filter({ archived: event.target.value === "true" ? "true" : undefined })}>
        <option value="false">Reguli active</option><option value="true">Reguli arhivate</option>
      </select>}
      {hasFilters && <button type="button" className="fitment-clear" onClick={() => filter({
        q: undefined, manufacturer: undefined, year: undefined, scope: undefined, verdict: undefined,
      })}>Resetează filtrele</button>}
    </div>

    <DataTable label="Lista regulilor de compatibilitate"
      columns={[...(compact ? ["Vehicul și variantă"] : ["Cod model", "Marcă", "Model și variantă"]), "An", "Aplicabilitate", "Status", "Potrivire", "Dovadă", "Acțiuni"]}
      rows={data.items.map(rule => ({
        key: rule.id, cells: [...(compact ? [] : [rule.code, rule.manufacturer]),
          <button className="fitment-detail-link" key="model" type="button" onClick={() => inspect(rule)}>
            {compact && rule.manufacturer + " "}{rule.model}<small>{rule.vehicleVariant}{compact && " · " + rule.code}</small></button>,
          rule.year, <span key="scope">{rule.sku ?? "Toate variantele"}
            {rule.exception && !rule.archived && <small className="fitment-scope">Excepție SKU</small>}</span>,
          <span className="fitment-status" key="state" data-tone={rule.archived ? "archived" : rule.verification==="verified" && !rule.demo ? "active" : "unknown"}>
            <span aria-hidden="true">●</span>{rule.archived ? "Arhivată" : rule.verification==="pending" ? "De verificat" : rule.verification==="rejected" ? "Respinsă" : "Verificată"}{rule.demo ? " · Demo" : ""}</span>,
          <div key="verdict"><FitmentStatus rule={rule} />
            {rule.conditions && <small className="fitment-proof fitment-scope fitment-conditions" title={rule.conditions}>{rule.conditions}</small>}
          </div>,
          <span className="fitment-proof" key="source" title={rule.evidence}>{rule.evidence}</span>,
          <button key="actions" type="button" aria-label={`Detalii ${rule.model} ${rule.year} ${rule.sku ?? "toate variantele"}`}
            title="Vezi detaliile regulii" onClick={() => inspect(rule)}>{compact ? <Eye size={16} aria-hidden="true" /> : <Ellipsis size={17} aria-hidden="true" />}</button>],
      }))}
      emptyCell={<div className="fitment-empty" role="status">
        <span className="fitment-icon"><CarFront size={20} aria-hidden="true" /></span>
        <strong>{loading ? "Se caută reguli…" : hasFilters ? "Nicio regulă pentru filtrele alese" :
          verification ? "Nicio regulă care necesită verificare" : (archive || archivedOnly) ? "Nicio regulă arhivată" : "Nicio regulă de compatibilitate înregistrată"}</strong>
        <p>{loading ? "Se actualizează lista." : hasFilters ? "Schimbă căutarea sau resetează filtrele." :
          verification ? "Nu există rezultate necunoscute înregistrate pentru produs." :
          (archive || archivedOnly) ? "Regulile arhivate apar aici după retragere." :
          data.mode === "universal" ? "Excluderile și verificările adăugate vor apărea aici." :
          data.mode === null ? "Alege tipul de compatibilitate înainte de a adăuga potriviri pentru vehicule." :
          "Adaugă o variantă canonică de vehicul împreună cu dovada potrivirii."}</p>
      </div>} />

    {!archive && !verification && data.summary.rules > 0 && <small className="fitment-scope">
      {data.summary.rules} {data.summary.rules === 1 ? "regulă activă" : "reguli active"} în total</small>}
    <PaginationControls label="Paginarea regulilor" sizes={standardPageSizes} busy={loading}
      page={{ offset: data.offset, limit: data.limit, count: data.items.length, total: data.total }}
      onChange={({ offset, limit }) => filter({ offset, limit })} />
  </section>;
}
