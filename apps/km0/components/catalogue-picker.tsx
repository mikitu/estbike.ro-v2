"use client";

import Link from "next/link";
import { CarFront } from "lucide-react";
import { useEffect, useState } from "react";
import { findOptions, type OptionKind, type ShowroomOptionContext } from "../lib/catalogue-options";
import { CatalogueCombobox,type CatalogueOption } from "./catalogue-combobox";
import { catalogueSearchDelay } from "../lib/pagination";
import { vehiclePresentation } from "../lib/vehicle-label";
import { PaginationControls } from "./pagination";
import { SearchInput } from "./search-input";

const limit = 20;
const searchableKinds = new Set<OptionKind>([
  "fitmentProduct", "fitmentSku", "salesAssignee", "sku", "vehicle", "source", "product", "listing", "staff", "manufacturer", "vehicleModel", "showroomDocument",
]);

type Props = {
  kind: OptionKind; name: string; label: string; selected?: CatalogueOption;
  context?: { termName: string; offsetName: string; term: string; offset: number };
  optionsLink?: { base: string; state: Record<string, string | undefined> };
  required?: boolean;
  labelName?: string;
  scope?:string;
  combobox?:boolean;
  applyOnSelection?:boolean;
  showroom?:ShowroomOptionContext;
  onSelection?:(option:CatalogueOption|undefined)=>void;
};
export function CataloguePicker(props:Props) {
  if ((props.combobox || searchableKinds.has(props.kind)) && !props.optionsLink && !props.context && !props.labelName) {
    return <CatalogueCombobox {...props}/>;
  }
  return <PagedCataloguePicker {...props}/>;
}
function PagedCataloguePicker({ kind, name, label, selected, context, optionsLink, required = true, labelName, scope }:Props) {
  const [term, setTerm] = useState(context?.term ?? "");
  const [offset, setOffset] = useState(context?.offset ?? 0);
  const [value, setValue] = useState(selected?.id ?? "");
  const [result, setResult] = useState<Awaited<ReturnType<typeof findOptions>>>();
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retry, retrySearch] = useState(0);
  const [delay, setDelay] = useState(0);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      findOptions(kind, term.trim(), offset,scope).then(page => {
        if (active) { setResult(page); setStatus("ready"); }
      }).catch(() => { if (active) setStatus("error"); });
    }, delay);
    return () => { active = false; clearTimeout(timer); };
  }, [kind, term, offset, retry, delay,scope]);

  function search(next: string, start: number, debounce = false) {
    setDelay(debounce ? catalogueSearchDelay : 0);
    setTerm(next);
    setOffset(start);
    setValue("");
    setResult(undefined);
    setStatus("loading");
  }

  const items = result?.items ?? [];
  const searchLabel = "Caută " + label.toLocaleLowerCase("ro");
  const searchable = searchableKinds.has(kind);
  return <div className="catalogue-picker" data-list={Boolean(optionsLink) || undefined}>
    {context && !optionsLink && <><input type="hidden" name={context.termName} value={term.trim()} />
      <input type="hidden" name={context.offsetName} value={offset} /></>}
    {searchable && <SearchInput label={searchLabel} placeholder={searchLabel + "…"} value={term} maxLength={120}
      onKeyDown={event => {
        if (event.key !== "Enter") return;
        event.preventDefault();
        setStatus("loading");
        setDelay(0);
        retrySearch(value => value + 1);
      }}
      onChange={event => search(event.target.value, 0, true)} />}
    {optionsLink ? <ul className="km0-selector-results" aria-label={label} aria-busy={status === "loading"}>
      {items.map(item => {
        const info = kind === "vehicle" ? vehiclePresentation(item.label) : { title: item.label };
        const query = new URLSearchParams();
        for (const [key, val] of Object.entries(optionsLink.state)) if (val) query.set(key, val);
        query.set(name, item.id);
        if (context && term.trim()) query.set(context.termName, term.trim());
        if (context && offset) query.set(context.offsetName, String(offset));
        return <li key={item.id}>
          <Link href={optionsLink.base + "?" + query} prefetch={false} scroll={false} aria-current={item.id === selected?.id || undefined}>
            {kind === "vehicle" && <CarFront size={17} aria-hidden="true" />}
            <span><strong>{info.title}</strong>{"subtitle" in info && info.subtitle && <small>{info.subtitle}</small>}</span>
          </Link>
        </li>;
      })}
    </ul> : <label>{label}<select required={required} name={name} value={value} onChange={event => setValue(event.target.value)}>
      <option value="">Alege din rezultate</option>
      {selected && !items.some(item => item.id === selected.id) && <option value={selected.id}>{selected.label}</option>}
      {items.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select></label>}
    {labelName && <input type="hidden" name={labelName} value={(items.find(item => item.id === value) ?? selected)?.label ?? ""} />}
    {status !== "ready" || !items.length ? <div className="picker-pages" role={status === "error" ? "alert" : "status"}>
      {status === "loading" ? "Se încarcă…" : status === "error" ? <>Lista nu a putut fi încărcată.
        <button type="button" className="action-button" onClick={() => { setStatus("loading"); setDelay(0); retrySearch(value => value + 1); }}>Reîncearcă</button></>
        : "Niciun rezultat pentru această căutare."}
    </div> : null}
    <PaginationControls compact hideSingle label={"Paginare " + label.toLocaleLowerCase("ro")} busy={status === "loading"} error={status === "error"}
      page={{ limit, offset, count: result?.items.length, hasMore: result?.hasMore }}
      onChange={page => search(term, page.offset)} />
  </div>;
}
