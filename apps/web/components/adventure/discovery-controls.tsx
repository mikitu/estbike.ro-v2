"use client";

import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Clock3, MapPin, Mountain, Route, Search, SlidersHorizontal } from "lucide-react";
import type { UniverseId } from "../../lib/adventure";
import { discoveryHref, discoverySorts, discoveryState, type DiscoveryState } from "./discovery-query";

type Facets = {
  disciplines: string[];
  regions: string[];
  difficulties: string[];
  technicalDifficulties: string[];
  surfaces: string[];
  distance: { min: number; max: number } | null;
  duration: { min: number; max: number } | null;
  electric: boolean;
  kinds: ("route" | "experience")[];
};

type ToolbarProps = {
  universe: UniverseId;
  state: DiscoveryState;
};

const kindLabels = { route: "Trasee", experience: "Experiențe" };

function FilterGroup({ title, icon, active, children }: { title: string; icon: ReactNode; active?: boolean; children: ReactNode }) {
  const group = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function close(event: PointerEvent) {
      if (event.target instanceof Element && group.current?.open && !group.current.contains(event.target) && !event.target.closest(".select-search")) {
        group.current.open = false;
      }
    }
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  return <details className="ad-discovery-filter-group" ref={group} onKeyDown={event => {
    if (event.key === "Escape" && group.current?.open) {
      event.stopPropagation();
      group.current.open = false;
      group.current.querySelector("summary")?.focus();
    }
  }}>
    <summary className="ad-discovery-control" data-active={active || undefined}>
      {icon}<span>{title}</span><ChevronDown className="ad-discovery-chevron" aria-hidden="true" />
    </summary>
    <div className="ad-discovery-filter-options">{children}</div>
  </details>;
}

function Options({ title, name, options, value, labels }: {
  title: string; name: keyof DiscoveryState; options: string[]; value?: string; labels?: Record<string, string>;
}) {
  if (!options.length) return null;
  return <label>{title}
    <select name={name} defaultValue={value ?? ""}>
      <option value="">Oricare</option>
      {value && !options.includes(value) && <option value={value}>{labels?.[value] ?? value}</option>}
      {options.map(item => <option key={item} value={item}>{labels?.[item] ?? item}</option>)}
    </select>
  </label>;
}

function Range({ min, max, minName, maxName, low, high, unit, step }: {
  min: number; max: number; minName: keyof DiscoveryState; maxName: keyof DiscoveryState;
  low?: string; high?: string; unit: string; step: number;
}) {
  return <div className="ad-discovery-range">
    <label>De la ({unit})<input name={minName} type="number" min="0" step={step} placeholder={String(min)} defaultValue={low} /></label>
    <label>Până la ({unit})<input name={maxName} type="number" min="0" step={step} placeholder={String(max)} defaultValue={high} /></label>
  </div>;
}

export function DiscoveryFilters({ universe, state, facets }: ToolbarProps & { facets: Facets }) {
  const router = useRouter();
  const displayedFields: Partial<Record<keyof DiscoveryState, boolean>> = {
    q: true,
    pagina: true,
    kind: facets.kinds.length > 1,
    discipline: Boolean(facets.disciplines.length),
    region: Boolean(facets.regions.length),
    difficulty: Boolean(facets.difficulties.length),
    technicalDifficulty: Boolean(facets.technicalDifficulties.length),
    surface: Boolean(facets.surfaces.length),
    electric: facets.electric,
    minKm: Boolean(facets.distance), maxKm: Boolean(facets.distance),
    minDuration: Boolean(facets.duration), maxDuration: Boolean(facets.duration),
  };
  return <div className="ad-discovery-toolbar">
    <form className="ad-discovery-shell ad-discovery-filters" action={discoveryHref(universe)} onSubmit={event => {
      event.preventDefault();
      const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
      for (const group of event.currentTarget.querySelectorAll("details")) group.open = false;
      router.push(discoveryHref(universe, discoveryState(fields).state), { scroll: false });
    }}>
      <label className="ad-discovery-search ad-discovery-control">
        <Search aria-hidden="true" />
        <span className="sr-only">Caută trasee, zone sau experiențe</span>
        <input name="q" type="search" maxLength={120} defaultValue={state.q} placeholder="Caută trasee, zone sau experiențe…" />
      </label>
      {facets.regions.length > 0 && <label className="ad-discovery-select ad-discovery-zone" data-active={Boolean(state.region) || undefined}>
        <MapPin aria-hidden="true" /><span className="sr-only">Zona</span>
        <select className="ad-discovery-control" name="region" defaultValue={state.region ?? ""}>
          <option value="">Zona</option>
          {state.region && !facets.regions.includes(state.region) && <option value={state.region}>{state.region}</option>}
          {facets.regions.map(region => <option key={region} value={region}>{region}</option>)}
        </select>
      </label>}
      {(facets.difficulties.length > 0 || facets.technicalDifficulties.length > 0) && <FilterGroup title="Nivel" icon={<SlidersHorizontal aria-hidden="true" />}
        active={Boolean(state.difficulty || state.technicalDifficulty)}>
        <Options title="Efort fizic" name="difficulty" options={facets.difficulties} value={state.difficulty} />
        <Options title="Dificultate tehnică" name="technicalDifficulty" options={facets.technicalDifficulties} value={state.technicalDifficulty} />
      </FilterGroup>}
      {(facets.kinds.length > 1 || facets.disciplines.length > 0 || facets.surfaces.length > 0 || facets.electric) && <FilterGroup title="Tip traseu" icon={<Route aria-hidden="true" />}
        active={Boolean(state.kind || state.discipline || state.surface || state.electric)}>
        {facets.kinds.length > 1 && <Options title="Tip de conținut" name="kind" options={facets.kinds} labels={kindLabels} value={state.kind} />}
        <Options title="Disciplină" name="discipline" options={facets.disciplines} value={state.discipline} />
        <Options title="Suprafață" name="surface" options={facets.surfaces} value={state.surface} />
        {facets.electric && <label className="ad-discovery-electric"><input type="checkbox" name="electric" value="true" defaultChecked={state.electric === "true"} />Potrivit pentru e-bike</label>}
      </FilterGroup>}
      {facets.distance && <FilterGroup title="Lungime" icon={<Mountain aria-hidden="true" />} active={Boolean(state.minKm || state.maxKm)}>
        <Range min={facets.distance.min / 1000} max={facets.distance.max / 1000} minName="minKm" maxName="maxKm" low={state.minKm} high={state.maxKm} unit="km" step={0.001} />
      </FilterGroup>}
      {facets.duration && <FilterGroup title="Durată" icon={<Clock3 aria-hidden="true" />} active={Boolean(state.minDuration || state.maxDuration)}>
        <Range min={facets.duration.min} max={facets.duration.max} minName="minDuration" maxName="maxDuration" low={state.minDuration} high={state.maxDuration} unit="min" step={1} />
      </FilterGroup>}
      {Object.entries(state).filter(([key, value]) => value && !displayedFields[key as keyof DiscoveryState])
        .map(([key, value]) => <input key={key} name={key} type="hidden" value={value} />)}
      <button className="ad-discovery-action ad-discovery-primary" type="submit">Caută trasee <ArrowRight aria-hidden="true" /></button>
    </form>
  </div>;
}

export function DiscoverySort({ universe, state, facets }: ToolbarProps & { facets: Facets }) {
  const router = useRouter();
  const available = {
    recommended: true, recent: true, distance: Boolean(facets.distance),
    difficulty: Boolean(facets.difficulties.length || facets.technicalDifficulties.length), duration: Boolean(facets.duration),
  };
  return <label className="ad-discovery-sort">Sortează după
    <select className="ad-discovery-control" value={state.sort ?? "recommended"} onChange={event => {
      const { state: next } = discoveryState({ ...state, sort: event.currentTarget.value, pagina: undefined });
      router.push(discoveryHref(universe, next), { scroll: false });
    }}>
      {Object.entries(discoverySorts).map(([value, label]) => (available[value as keyof typeof available] || state.sort === value)
        ? <option key={value} value={value}>{label}</option> : null)}
    </select>
  </label>;
}

export function DiscoveryReset({ universe }: { universe: UniverseId }) {
  return <Link className="ad-discovery-action" href={discoveryHref(universe)} scroll={false}>Resetează filtrele</Link>;
}
