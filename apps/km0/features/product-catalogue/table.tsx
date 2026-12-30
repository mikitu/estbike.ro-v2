"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Columns3, ListChecks } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActionLink } from "../../components/actions";
import { DataTable } from "../../components/management";
import { VariantDialog } from "../product-workspace/variant-dialog";
import { catalogueHref, reorderColumns, visibleSelection, type CatalogueView } from "./model";
import { useCataloguePreferences } from "./preferences";
import { CatalogueBulkDialog, CatalogueExport, type BulkOptions } from "./operations";
import type { Filters } from "./contracts";

export type CatalogueColumn = { id: string; label: string; initial?: boolean };
export type CatalogueRow = { id: string; version: number; name: string; href: string; demo?: { category: boolean; brand: boolean }; cells: Record<string, ReactNode> };

export function CatalogueTable({ title, mode, rows, columns, empty, footer, subtitle, bulk, canExport = false, filters }: {
  title: string; mode: Extract<CatalogueView, "produse" | "variante">; rows: CatalogueRow[];
  columns: CatalogueColumn[]; empty: string; footer: ReactNode; subtitle?: string; bulk?: BulkOptions; canExport?: boolean; filters: Filters;
}) {
  const { preferences, write, error } = useCataloguePreferences();
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const defaults = columns.filter(item => item.initial).map(item => item.id);
  const eligible = new Set(columns.map(item => item.id));
  const visible = [...new Set(preferences.columns?.[mode] ?? defaults)].filter(id => eligible.has(id));
  const [selected, select] = useState<string[]>([]);
  const [dialog, show] = useState<"columns" | "selection" | "bulk">();
  const header = useRef<HTMLInputElement>(null);
  const keys = rows.map(item => item.id);
  const scoped = visibleSelection(selected, keys);
  const active = new Set(scoped);
  const selection = rows.filter(item => active.has(item.id));
  const convert = bulk?.manage && selection.length && selection.every(item => item.demo)
    ? { category: selection.some(item => item.demo?.category), brand: selection.some(item => item.demo?.brand) } : undefined;
  const all = keys.length > 0 && keys.length === active.size;
  const partial = active.size > 0 && !all;
  useEffect(() => {
    if (header.current) header.current.indeterminate = partial;
  }, [partial]);

  function changeColumns(ids?: string[]) {
    const next = { ...preferences.columns };
    if (ids) next[mode] = ids;
    else delete next[mode];
    write({ ...preferences, columns: next });
  }

  return <section className="table-card catalogue-section catalogue-table">
    <header className="taxonomy-section-head">
      <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
      <button className="km0-action" type="button" onClick={() => show("columns")}>
        <Columns3 size={16} aria-hidden="true" />Coloane
      </button>
    </header>
    {notice && <p className="notice" role="status">{notice}</p>}
    {scoped.length > 0 && <div className="catalogue-selection" aria-label="Acțiuni pentru selecție">
      <strong aria-live="polite">{scoped.length} selectate pe pagina curentă</strong>
      <button className="km0-action" type="button" onClick={() => show("selection")}><ListChecks size={15} aria-hidden="true" />Verifică selecția</button>
      {bulk && mode === "produse" && <button className="km0-action action-button" type="button" onClick={() => show("bulk")}>{convert ? "Transformă în produse reale" : "Operațiune în masă"}</button>}
      <CatalogueExport compact input={{ view: mode === "produse" ? "products" : "variants", scope: "selection", filters, ids: scoped }} allowed={canExport} />
      <button className="km0-action" type="button" onClick={() => select([])}>Golește selecția</button>
    </div>}
    <DataTable label={mode === "produse" ? "Produse din catalog" : "Variante comerciale"} rowHeaderColumn={1}
      emptyCell={<p className="catalogue-empty">{empty}</p>}
      columns={[
        { key: "select", heading: <input ref={header} type="checkbox" checked={all} disabled={!keys.length}
          aria-label="Selectează toate rândurile acestei pagini" onChange={event => select(event.target.checked ? keys : [])} /> },
        mode === "produse" ? "Produs" : "Produs și variantă", ...visible.map(id => columns.find(item => item.id === id)!.label), "Acțiuni",
      ]}
      rows={rows.map(item => ({
        key: item.id,
        cells: [
          <input key="select" type="checkbox" aria-label={"Selectează " + item.name} checked={active.has(item.id)}
            onChange={event => select(event.target.checked ? [...scoped, item.id] : scoped.filter(id => id !== item.id))} />,
          item.cells.identity, ...visible.map(id => item.cells[id] ?? "—"), item.cells.actions,
        ],
      }))} />
    <footer>{footer}</footer>
    {dialog === "columns" && <VariantDialog title="Coloane" close={() => show(undefined)}>
      <div className="catalogue-dialog">
        {error && <p role="alert">{error}</p>}
        <p className="taxonomy-soft">Identitatea, selecția și acțiunile sunt disponibile în toate configurațiile.</p>
        <ul className="catalogue-column-options">
          {[...visible, ...columns.map(item => item.id).filter(id => !visible.includes(id))].map(id => {
            const column = columns.find(item => item.id === id)!;
            const index = visible.indexOf(id);
            return <li key={id}><label><input type="checkbox" checked={index >= 0}
              onChange={event => changeColumns(event.target.checked ? [...visible, id] : visible.filter(item => item !== id))} />{column.label}</label>
              {index >= 0 && <span>
                <button className="km0-action km0-icon-action" type="button" disabled={index === 0} title="Mută mai sus"
                  aria-label={"Mută mai sus " + column.label} onClick={() => changeColumns(reorderColumns(visible, id, -1))}><ArrowUp size={15} aria-hidden="true" /></button>
                <button className="km0-action km0-icon-action" type="button" disabled={index === visible.length - 1} title="Mută mai jos"
                  aria-label={"Mută mai jos " + column.label} onClick={() => changeColumns(reorderColumns(visible, id, 1))}><ArrowDown size={15} aria-hidden="true" /></button>
              </span>}
            </li>;
          })}
        </ul>
        <button className="km0-action" type="button" onClick={() => changeColumns()}>Revino la coloanele implicite</button>
      </div>
    </VariantDialog>}
    {dialog === "bulk" && bulk && <CatalogueBulkDialog options={bulk} convert={convert} targets={selection.map(({ id, version }) => ({ id, version }))}
      close={() => show(undefined)} completed={count => {
        setNotice(`${count === 1 ? "Un produs actualizat" : count + " produse actualizate"}. Operațiunea a fost înregistrată în istoric.`);
        select([]);
        show(undefined);
        router.refresh();
      }} />}
    {dialog === "selection" && <VariantDialog title="Verifică selecția" close={() => show(undefined)}>
      <div className="catalogue-dialog">
        <p>{scoped.length} {mode === "produse" ? "produse" : "variante"} selectate explicit din pagina curentă.</p>
        <p className="taxonomy-soft">Poți deschide individual înregistrările selectate.</p>
        <ul className="catalogue-selection-list">{rows.filter(item => active.has(item.id)).map(item =>
          <li key={item.id}><Link href={item.href}>{item.name}</Link></li>)}</ul>
        <ActionLink href={catalogueHref({ view: "operatiuni" })}>Vezi starea operațiunilor în masă</ActionLink>
      </div>
    </VariantDialog>}
  </section>;
}
