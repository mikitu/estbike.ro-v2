"use client";

import Link from "next/link";
import type { CountLoader } from "../lib/register-counts";
import { SlidersHorizontal, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { FilterToolbar } from "./filter-toolbar";

export type RegistryFilter = { key: string; label: string; href: string; advanced: boolean };

export function RegistryFilterBar({ counts, path, label, resetHref, search, context, children, advanced, active = [], sort, total, clearOnChange, resetFields }: {
  counts?: CountLoader;
  path: string;
  label: string;
  resetHref: string;
  search?: ReactNode;
  context?: ReactNode;
  children: ReactNode;
  advanced?: ReactNode;
  active?: RegistryFilter[];
  sort?: ReactNode;
  total?: number;
  resetFields?: readonly string[];
  clearOnChange?: Readonly<Record<string, readonly string[]>>;
}) {
  const [expanded, setExpanded] = useState<boolean>();
  const id = useId();
  const advancedCount = active.filter(filter => filter.advanced).length;
  const open = expanded ?? advancedCount > 0;
  return <FilterToolbar counts={counts} path={path} label={label} resetHref={resetHref} showReset={false} automatic
    clearOnChange={clearOnChange} resetFields={resetFields} className="registry-filter-bar">
    {context}
    <div className="registry-filter-grid">
      {search && <div className="registry-filter-search">{search}</div>}
      {children}
      <div className="registry-filter-actions">
        {advanced && <button type="button" className="km0-action" aria-expanded={open} aria-controls={id}
          onClick={() => setExpanded(!open)}><SlidersHorizontal size={16} aria-hidden="true"/> Filtre avansate{advancedCount > 0 && <span>{advancedCount}</span>}</button>}
        <button className="km0-action" type="reset">Resetează filtrele</button>
      </div>
    </div>
    {advanced && <div id={id} className="registry-filter-grid registry-filter-advanced" hidden={!open}>{advanced}</div>}
    {active.length > 0 && <ul className="registry-filter-chips" aria-label="Filtre aplicate">{active.map(filter => <li key={filter.key}>
      <Link href={filter.href} aria-label={"Elimină filtrul " + filter.label} onClick={event => {
        const field = event.currentTarget.closest("form")?.elements.namedItem(filter.key);
        if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) field.value = "";
      }}>{filter.label}<X size={14} aria-hidden="true"/></Link>
    </li>)}</ul>}
    {(total !== undefined || sort) && <div className="registry-filter-results">
      {total !== undefined && <span role="status">{total.toLocaleString("ro-RO")} {total === 1 ? "rezultat" : "rezultate"}</span>}
      {sort}
    </div>}
  </FilterToolbar>;
}
