import Link from "next/link";
import { Database, Eye, ListChecks, Search, Tag } from "lucide-react";
import { DataTable, Pagination } from "../../components/management";
import { searchParams, type RegisterQuery } from "../../components/register";
import { reference } from "../../lib/presentation";
import type { Km0Api } from "../../lib/staff-api";
import { TaxonomyDrawer } from "./drawer";
import { counted } from "./model";
import { ValueTable } from "./observed";

function libraryHref(path: string, state: RegisterQuery) {
  const query = new URLSearchParams({ tab: "biblioteca" });
  for (const [key, value] of Object.entries(state)) if (value) query.set(key, value);
  return path + "?" + query;
}

export async function AttributeLibrary({ api, path, query }: { api: Km0Api; path: string; query: RegisterQuery }) {
  const observed = query.libraryView === "valori";
  const filters = searchParams(query);
  const scopes = ["published", "draft", "demo"] as const;
  const anchors = observed ? [] : await Promise.all(scopes.map(status =>
    api.get("/v1/staff/products", { query: { status, limit: 1 } }).then(page => page.items[0])));
  const operational = anchors[0] ?? anchors[1];
  const demo = anchors[2];
  const scope = demo && (query.catalog === "demo" || !operational) ? "demo" : "operational";
  const anchor = scope === "demo" ? demo : operational;
  const state = { tab: "biblioteca", libraryView: observed ? "valori" : undefined, catalog: observed ? undefined : scope, q: filters.q };
  const definitions = !observed && anchor ? await api.get("/v1/staff/products/{id}/attribute-choices", {
    params: { id: anchor.id }, query: filters,
  }) : undefined;
  const values = observed ? await api.get("/v1/staff/product-attributes", { query: filters }) : undefined;
  const definition = definitions?.items.find(item => item.id === reference(query.definition));
  const current = { ...state, limit: String(filters.limit), offset: filters.offset ? String(filters.offset) : undefined };
  const total = definitions && !filters.q && !definitions.hasMore && !definitions.offset ? definitions.items.length : undefined;
  return <>
    <p className="taxonomy-intro">Consultă definițiile reutilizabile pentru specificații sau valorile folosite în catalog.</p>
    <nav className="taxonomy-subtabs taxonomy-library-tabs" aria-label="Secțiunile bibliotecii">
      <Link href={libraryHref(path, {})} aria-current={!observed ? "page" : undefined}><Tag size={16} aria-hidden="true" />Definiții</Link>
      <Link href={libraryHref(path, { libraryView: "valori" })} aria-current={observed ? "page" : undefined}><ListChecks size={16} aria-hidden="true" />Valori observate</Link>
    </nav>
    {!observed && <div className="taxonomy-library-stats">
      <div className="table-card taxonomy-stat"><span className="taxonomy-icon"><Tag size={21} aria-hidden="true" /></span><div>
        <small>{total !== undefined ? "Definiții reutilizabile în catalog" : "Definiții în pagina curentă"}</small>
        <strong>{definitions ? counted(total ?? definitions.items.length) : "Indisponibil"}</strong></div></div>
      {anchor && <div className="table-card taxonomy-stat"><span className="taxonomy-icon"><Database size={21} aria-hidden="true" /></span><div>
        <small>Catalog</small><strong>{scope === "demo" ? "Demonstrativ" : "Operațional"}</strong>
        {operational && demo && <Link href={libraryHref(path, { ...state, catalog: scope === "demo" ? "operational" : "demo" })}>
          {scope === "demo" ? "Vezi catalogul operațional" : "Vezi catalogul demonstrativ"}</Link>}</div></div>}
    </div>}
    <section className="table-card taxonomy-table-card">
      <header className="taxonomy-section-head"><div><h2>{observed ? "Valori observate în catalog" : "Definiții reutilizabile"}</h2>
        <p>{observed ? "Valori din fișe și variante, cu numărul produselor pentru fiecare valoare." :
          "Registru de consultare. Definițiile noi apar când sunt salvate în specificațiile unui produs."}</p>
      </div></header>
      <form action={path} className="taxonomy-filters">
        <input type="hidden" name="tab" value="biblioteca" />
        <input type="hidden" name="limit" value={filters.limit} />
        {observed ? <input type="hidden" name="libraryView" value="valori" /> : <input type="hidden" name="catalog" value={scope} />}
        <label className="taxonomy-search"><Search size={17} aria-hidden="true" /><input type="search" name="q"
          aria-label={observed ? "Caută atribut sau valoare" : "Caută definiție"}
          placeholder={observed ? "Caută atribut sau valoare…" : "Caută definiție…"} maxLength={120} defaultValue={filters.q} /></label>
        <button className="taxonomy-action" type="submit">Caută</button>
        {filters.q && <Link className="taxonomy-action" href={libraryHref(path, { ...state, q: undefined, limit: String(filters.limit) })}>Resetează</Link>}
      </form>
      {values && <ValueTable items={values.items} />}
      {!observed && definitions && <DataTable label="Biblioteca de atribute" columns={["Atribut", "Tip de date", "Utilizare", "Acțiuni"]}
        emptyCell={<div className="taxonomy-empty">{filters.q ? "Nicio definiție pentru această căutare." : "Catalogul nu are definiții de specificații."}</div>}
        rows={definitions.items.map(item => ({ key: item.id, cells: [
          item.name, "Text", <span className="taxonomy-chip" key="role">Specificații tehnice</span>,
          <Link key="details" className="taxonomy-icon-action" href={libraryHref(path, { ...current, definition: item.id })}
            scroll={false} prefetch={false} title="Vezi definiția" aria-label={`Vezi definiția ${item.name}`}><Eye size={15} aria-hidden="true" /></Link>,
        ] }))} />}
      {!observed && !definitions && <p className="taxonomy-empty">Biblioteca se poate consulta când catalogul are un produs de referință.</p>}
      {(values ?? definitions) && <Pagination resize base={path} state={state} page={(values ?? definitions)!} />}
    </section>
    {definition && <TaxonomyDrawer title={definition.name} returnTo={libraryHref(path, current)}>
      <dl className="value-list taxonomy-definition"><div><dt>Tip de date</dt><dd>Text</dd></div>
        <div><dt>Utilizare</dt><dd>Specificații tehnice</dd></div><div><dt>Catalog</dt><dd>{scope === "demo" ? "Demonstrativ" : "Operațional"}</dd></div></dl>
      <p className="taxonomy-soft">Valorile specificațiilor se salvează pe produs. API-ul nu expune o listă de valori permise pentru această definiție.</p>
    </TaxonomyDrawer>}
  </>;
}
