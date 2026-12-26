"use client";

import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition, type CSSProperties } from "react";
import { catalogueHref, type CatalogueQuery, type CatalogueRoute, type ChoiceKey } from "../../lib/shop/catalogue-query";
import { normalizeSearch } from "../../lib/shop/types";

export interface FacetOption {
  value: string;
  name: string;
  count: number;
}

export interface FacetGroup {
  key: ChoiceKey;
  title: string;
  options: FacetOption[];
}

function ChoiceGroup({ group, selected, toggle }: {
  group: FacetGroup;
  selected: string[];
  toggle: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);
  const isBrand = group.key === "brand";
  const showLimit = isBrand ? 6 : group.key === "categorie" ? 8 : 8;
  const matches = group.options.filter(({ name }) => normalizeSearch(name).includes(normalizeSearch(search)));
  const visible = expanded || search ? matches : [
    ...matches.filter(({ value }) => selected.includes(value)),
    ...matches.filter(({ value }) => !selected.includes(value)),
  ].slice(0, showLimit);

  return (
    <fieldset className="catalogue-filter-group">
      <legend>{group.title}</legend>
      {isBrand && <input className="catalogue-filter-search" type="search" aria-label="Caută brand" placeholder="Caută brand…" value={search} onChange={(event) => setSearch(event.target.value)} />}
      {visible.map(({ value, name, count }) => (
        <label className="catalogue-check" key={value}>
          <input type="checkbox" checked={selected.includes(value)} onChange={() => toggle(value)} />
          <span>{name} <small>({count})</small></span>
        </label>
      ))}
      {!visible.length && <p className="catalogue-filter-empty">Niciun brand găsit.</p>}
      {matches.length > showLimit && !search && (
        <button type="button" className="catalogue-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Afișează mai puține" : isBrand ? "Vezi toate brandurile" : "Vezi toate opțiunile"}
        </button>
      )}
    </fieldset>
  );
}

function formatWholeLei(amount: number) {
  return amount.toLocaleString("ro-RO", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " lei";
}

function PriceRange({ query, bounds, apply }: {
  query: CatalogueQuery;
  bounds: readonly [number, number];
  apply: (min: number | null, max: number | null) => void;
}) {
  const [lowerBound, upperBound] = bounds;
  const [minimum, setMinimum] = useState(String(query.min ?? lowerBound));
  const [maximum, setMaximum] = useState(String(query.max ?? upperBound));
  const min = minimum === "" ? lowerBound : Number(minimum);
  const max = maximum === "" ? upperBound : Number(maximum);
  const width = Math.max(1, upperBound - lowerBound);
  const rangePosition = (value: number) => Math.max(0, Math.min(100, 100 * (value - lowerBound) / width)) + "%";
  const priceStyle = { "--range-start": rangePosition(min), "--range-end": rangePosition(max) } as CSSProperties;

  return (
    <fieldset className="catalogue-filter-group">
      <legend>Preț</legend>
      <div className="catalogue-price-sliders" style={priceStyle}>
        <input aria-label="Limita minimă a glisorului de preț" type="range" min={lowerBound} max={upperBound} step="1" value={Math.min(min, max)}
          onChange={(event) => setMinimum(String(Math.min(Number(event.target.value), max)))} />
        <input aria-label="Limita maximă a glisorului de preț" type="range" min={lowerBound} max={upperBound} step="1" value={Math.max(max, min)}
          onChange={(event) => setMaximum(String(Math.max(Number(event.target.value), min)))} />
      </div>
      <div className="catalogue-price-values"><span>{formatWholeLei(min)}</span><span>{formatWholeLei(max)}</span></div>
      <form className="catalogue-price-form" onSubmit={(event) => {
        event.preventDefault();
        apply(minimum === "" || Math.min(min, max) === lowerBound ? null : Math.min(min, max),
          maximum === "" || Math.max(min, max) === upperBound ? null : Math.max(min, max));
      }}>
        <label><span>Min. (lei)</span><input min={0} max={1_000_000} step="0.01" type="number" value={minimum} onChange={(event) => setMinimum(event.target.value)} /></label>
        <label><span>Max. (lei)</span><input min={0} max={1_000_000} step="0.01" type="number" value={maximum} onChange={(event) => setMaximum(event.target.value)} /></label>
        <button type="submit" className="catalogue-small-button">Aplică</button>
      </form>
    </fieldset>
  );
}

function FilterContents({ groups, query, bounds, route, onUpdate }: {
  groups: FacetGroup[];
  query: CatalogueQuery;
  bounds: readonly [number, number] | null;
  route: CatalogueRoute;
  onUpdate: (next: (previous: CatalogueQuery) => CatalogueQuery) => void;
}) {
  const choiceGroup = (group: FacetGroup) => (
    <ChoiceGroup key={group.key} group={group} selected={query.choices[group.key]} toggle={(value) => onUpdate((previous) => {
      const selection = previous.choices[group.key];
      return { ...previous, choices: { ...previous.choices, [group.key]: selection.includes(value) ? selection.filter((item) => item !== value) : [...selection, value] } };
    })} />
  );

  const primary = new Set<ChoiceKey>(["categorie", "univers", "brand", "disponibilitate"]);
  const advanced = groups.filter(({ key }) => !primary.has(key));
  const showAdvanced = query.discounted && route !== "/oferte" || query.rating !== null || advanced.some(({ key }) => query.choices[key].length > 0);
  return <>
    {groups.filter(({ key }) => primary.has(key) && key !== "disponibilitate").map(choiceGroup)}
    {bounds && <PriceRange key={String(query.min) + "-" + query.max} query={query} bounds={bounds} apply={(min, max) => onUpdate((previous) => ({ ...previous, min, max }))} />}
    {groups.filter(({ key }) => key === "disponibilitate").map(choiceGroup)}
    <details className="catalogue-advanced-filters" open={showAdvanced || undefined}>
      <summary>Mai multe filtre <ChevronDown aria-hidden="true" /></summary>
      {advanced.map(choiceGroup)}
      <fieldset className="catalogue-filter-group">
        <legend>Evaluare</legend>
        <label className="catalogue-evaluation"><span className="sr-only">Evaluare minimă</span>
          <select value={query.rating ?? ""} onChange={(event) => onUpdate((previous) => ({ ...previous, rating: Number(event.target.value) || null }))}>
            <option value="">Orice evaluare</option><option value="3">Cel puțin 3 stele</option><option value="4">Cel puțin 4 stele</option><option value="4.5">Cel puțin 4,5 stele</option><option value="5">5 stele</option>
          </select>
        </label>
      </fieldset>
      {route !== "/oferte" && <fieldset className="catalogue-filter-group">
        <legend>Promoții</legend>
        <label className="catalogue-check"><input type="checkbox" checked={query.discounted} onChange={() => onUpdate((previous) => ({ ...previous, discounted: !previous.discounted }))} /><span>Doar produse reduse</span></label>
      </fieldset>}
    </details>
  </>;
}

export function CatalogueFilters({ groups, query, bounds, route }: {
  groups: FacetGroup[];
  query: CatalogueQuery;
  bounds: readonly [number, number] | null;
  route: CatalogueRoute;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const current = useRef(query);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selection, setSelection] = useOptimistic(query, (_, next: CatalogueQuery) => next);
  useEffect(() => { current.current = query; }, [query]);

  function update(patch: (previous: CatalogueQuery) => CatalogueQuery) {
    const next = { ...patch(current.current), page: 1 };
    current.current = next;
    startTransition(() => {
      setSelection(next);
      router.push(catalogueHref(route, next), { scroll: false });
    });
  }

  const filterProps = { groups, query: selection, bounds, route, onUpdate: update };
  return <aside className="catalogue-filters" aria-label="Filtre catalog" aria-busy={pending}>
    <div className="catalogue-desktop-filters"><FilterContents {...filterProps} /></div>
    <button type="button" className="catalogue-filter-toggle catalogue-small-button" onClick={() => dialogRef.current?.showModal()}>
      <SlidersHorizontal aria-hidden="true" /> Filtre <ChevronDown aria-hidden="true" />
    </button>
    <dialog className="catalogue-filter-dialog" ref={dialogRef} aria-label="Filtre catalog">
      <div className="catalogue-filter-dialog-head">
        <strong>Filtre</strong>
        <button type="button" aria-label="Închide filtrele" onClick={() => dialogRef.current?.close()}><X /></button>
      </div>
      <FilterContents {...filterProps} />
      <button type="button" className="catalogue-small-button catalogue-show-results" onClick={() => dialogRef.current?.close()}>Vezi rezultatele</button>
    </dialog>
  </aside>;
}
