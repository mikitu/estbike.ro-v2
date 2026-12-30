"use client";

import { PaginationControls } from "../../components/pagination";
import { useState } from "react";
import { CalendarDays, FileText, History, Layers3, Search, Settings2, UserRound } from "lucide-react";
import { DataTable } from "../../components/management";
import { normalizeMediaSearch } from "./media-data";
import { AuditEventDetails, auditDate, auditDayLabel, calendarDay, eventPresentation, type AuditEvent } from "./audit-event-details";
import type { Workspace } from "./types";
import "./product-audit.css";

const periods = {
  all: "Toată perioada extrasului", today: "Astăzi", week: "Ultimele 7 zile",
  month: "Ultimele 30 de zile", quarter: "Ultimele 90 de zile", custom: "Perioadă personalizată",
};
type Period = keyof typeof periods;
const initialFilters = { q: "", category: "", actor: "", period: "all" as Period, from: "", to: "" };

export function ProductAudit({ history, productId, canView }: { history: Workspace["history"]; productId: string; canView: boolean }) {
  return <div className="audit-workspace">
    <section className="pim-card audit-intro">
      <div className="audit-heading"><span className="audit-icon"><Layers3 size={26} /></span><div>
        <h2>Istoric și audit</h2>
        <p>Consultă modificările înregistrate pentru produs și variantele sale.</p>
      </div></div>
    </section>
    {canView ? <AuditWorkspace history={history} productId={productId} /> :
      <section className="pim-card audit-empty">
        <h2>Acces restricționat</h2>
        <p>Istoricul produsului este disponibil operatorilor care au permisiunea de administrare a produselor.</p>
      </section>}
  </div>;
}

function AuditWorkspace({ history, productId }: { history: Workspace["history"]; productId: string }) {
  const [filters, setFilters] = useState(initialFilters);
  const [view, setView] = useState<"timeline" | "list">("timeline");
  const [selected, select] = useState<number>();
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(6);
  const events = history.map(eventPresentation);
  const sections = [...new Set(events.map(event => event.section))].sort((a, b) => a.localeCompare(b, "ro"));
  const operators = [...new Set(events.map(event => event.actor))].sort((a, b) => a.localeCompare(b, "ro"));
  const q = normalizeMediaSearch(filters.q);
  const today = new Date();
  function matching({period,category,actor,from,to}:typeof initialFilters) {
    const since=period==="today"?calendarDay(today):period==="week"?calendarDay(today,-6):
      period==="month"?calendarDay(today,-29):period==="quarter"?calendarDay(today,-89):period==="custom"?from:"";
    const through=period==="custom"?to:period==="all"?"":calendarDay(today);
    return events.filter(event=>
      (!since||event.day>=since)&&(!through||event.day<=through)&&
      (!category||event.section===category)&&(!actor||event.actor===actor)&&
      (!q||normalizeMediaSearch([event.title,event.section,event.actor,event.action,auditDate.format(event.date)].join(" ")).includes(q)));
  }
  const matches=matching(filters);
  const invalidDates=filters.period==="custom"&&Boolean(filters.from&&filters.to&&filters.from>filters.to);
  function option(field:"period"|"actor"|"category",value:string,label=value) {
    const count=matching({...filters,[field]:value}).length;
    return <option value={value} key={value} disabled={Boolean(value)&&value!=="custom"&&!count}>{label} ({count})</option>;
  }
  const offset = page * limit;
  const visible = matches.slice(offset, offset + limit);
  const active = visible.find(event => event.position === selected) ?? visible[0];
  const latest = matches[0];
  const hasFilters = Object.keys(initialFilters).some(key => filters[key as keyof typeof filters] !== initialFilters[key as keyof typeof filters]);
  const metrics = [
    { icon: FileText, value: matches.length, title: "Evenimente în extras" },
    { icon: UserRound, value: new Set(matches.map(event => event.actor)).size, title: "Nume de operatori" },
    { icon: Settings2, value: new Set(matches.map(event => event.section)).size, title: "Categorii de modificări" },
    { icon: CalendarDays, value: latest ? auditDate.format(latest.date) : "—", title: "Ultima modificare din selecție" },
  ];
  function filter(change: Partial<typeof filters>) {
    setPage(0);
    setFilters(current => ({ ...current, ...change }));
  }
  return <>
    <div className="audit-summary">
      {metrics.map(({ icon: Icon, value, title }) => <div className="pim-card audit-stat" key={title}>
        <span className="audit-icon"><Icon size={20} /></span><div><strong>{value}</strong><p>{title}</p></div>
      </div>)}
      <div className="pim-card audit-period">
        <label>Perioadă<select value={filters.period} onChange={event => filter({ period: event.target.value as Period })}>
          {Object.entries(periods).map(([key, label]) => option("period",key,label))}
        </select></label>
        {filters.period === "custom" && <div className="audit-date-fields">
          <label>De la<input type="date" value={filters.from} onChange={event => filter({ from: event.target.value })} /></label>
          <label>Până la<input type="date" value={filters.to} onChange={event => filter({ to: event.target.value })} /></label>
        </div>}
      </div>
    </div>
    <p className="audit-scope">Extrasul API conține până la 100 dintre cele mai recente evenimente. Totalurile și filtrele se aplică acestui extras.</p>
    <div className="audit-columns">
      <section className="pim-card audit-browser" aria-label="Evenimente de audit">
        <header className="audit-views" aria-label="Afișarea istoricului">
          <button type="button" aria-pressed={view === "timeline"} onClick={() => setView("timeline")}>Cronologie</button>
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>Listă</button>
        </header>
        <div className="audit-filters">
          <label className="audit-search"><Search size={16} aria-hidden="true" /><input type="search" aria-label="Caută în istoric"
            placeholder="Caută în istoric după acțiune sau operator…" value={filters.q} onChange={event => filter({ q: event.target.value })} /></label>
          <label className="audit-filter-label">Categorie<select value={filters.category} onChange={event => filter({ category: event.target.value })}>
            {option("category","","Toate categoriile")}{sections.map(section=>option("category",section))}</select></label>
          <label className="audit-filter-label">Operator<select value={filters.actor} onChange={event => filter({ actor: event.target.value })}>
            {option("actor","","Toți operatorii")}{operators.map(operator=>option("actor",operator))}</select></label>
          {hasFilters && <button className="audit-reset" type="button" onClick={() => { setPage(0); setFilters(initialFilters); }}>Resetează filtrele</button>}
        </div>
        {invalidDates ? <p className="pim-save-feedback" data-kind="error" role="alert">Data finală trebuie să fie egală cu data de început sau ulterioară.</p> :
          !visible.length ? <p className="audit-empty">{hasFilters ? "Niciun eveniment pentru filtrele alese." : "Nu există evenimente înregistrate pentru produs."}</p> :
            view === "timeline" ? <AuditTimeline events={visible} active={active.position} select={select} /> :
              <DataTable columns={["Eveniment", "Dată și operator"]} rows={visible.map(event => ({
                key: String(event.position),
                cells: [<button key="event" type="button" className="audit-table-entry" aria-pressed={active.position === event.position}
                  onClick={() => select(event.position)}><strong>{event.title}</strong><small>{event.section}</small></button>,
                <span className="audit-table-meta" key="meta"><time dateTime={event.at}>{auditDate.format(event.date)}</time><small>{event.actor}</small></span>],
              }))} />}
        <PaginationControls label="Paginarea istoricului" sizes={[6, 12, 25]}
          page={{ offset, limit, count: visible.length, total: matches.length }}
          onChange={({ pageNumber, limit }) => { setLimit(limit); setPage(pageNumber - 1); }} />
      </section>
      {active ? <AuditEventDetails event={active} productId={productId} /> :
        <section className="pim-card audit-empty"><History size={23} aria-hidden="true" /><h2>Detaliile evenimentului</h2><p>Selectează un eveniment din istoric.</p></section>}
    </div>
  </>;
}

function AuditTimeline({ events, active, select }: { events: AuditEvent[]; active: number; select: (position: number) => void }) {
  const groups = Map.groupBy(events, event => event.day);
  return <div className="audit-timeline">
    {[...groups].map(([day, entries]) => <section key={day}>
      <h3>{auditDayLabel.format(entries[0].date)}</h3>
      <ul>{entries.map(event => {
        const Icon = event.icon;
        return <li key={event.position}>
          <button type="button" className="audit-entry" aria-pressed={active === event.position} onClick={() => select(event.position)}>
            <span className="audit-icon"><Icon size={17} /></span><span>
              <strong>{event.title}</strong>
              <small>{event.actor} · <time dateTime={event.at}>{auditDate.format(event.date)}</time></small>
            </span><span className="audit-category">{event.section}</span>
          </button>
        </li>;
      })}</ul>
    </section>)}
  </div>;
}
