"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { mapKinds, mapUniverses, type MapKind } from "../../lib/adventure-map-types";
import type { UniverseId } from "../../lib/adventure";
import { activities } from "../../lib/kit/config";

const universes = Object.entries(mapUniverses) as [UniverseId, string][];
const kinds = Object.entries(mapKinds);
type FilterProps = {
  universe?: UniverseId; discipline?: string; kind?: MapKind; electric?: "true"; inContext: boolean; query?: string;
};

function activityOptions(universe?: UniverseId, discipline?: string) {
  const options = universe === "velo" ? ["MTB", "Gravel", "Road", "Touring"]
    : universe ? activities[universe].map(([, label]) => label) : [];
  return Array.from(new Set(discipline && discipline !== "@electric" ? [...options, discipline] : options));
}

function filtersHref(universe?: string, discipline?: string, kind?: string, electric?: string, query?: string) {
  const params = new URLSearchParams();
  if (universe) params.set("univers", universe);
  if (discipline) params.set("discipline", discipline);
  if (kind) params.set("tip", kind);
  if (electric) params.set("electric", electric);
  if (query) params.set("q", query);
  return "/adventure-map" + (params.size ? "?" + params : "");
}

function ExplorerFilters({ universe, discipline, kind, electric, query }: FilterProps) {
  const router = useRouter();
  const [draftUniverse, setUniverse] = useState(universe);
  const [draftDiscipline, setDiscipline] = useState(electric ? "@electric" : discipline ?? "");
  const [draftKind, setKind] = useState(kind ?? "");
  const available = activityOptions(draftUniverse, draftDiscipline);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextKind = draftDiscipline ? draftKind || "route" : draftKind;
    const href = draftDiscipline === "@electric"
      ? filtersHref(draftUniverse, undefined, "route", "true", query)
      : filtersHref(draftUniverse, draftDiscipline, nextKind, undefined, nextKind === "event" ? undefined : query);
    router.push(href, { scroll: false });
  }
  return <form className="am-filters am-explorer-filter-form" aria-label="Filtre hartă" onSubmit={apply}>
    <fieldset>
      <legend>Univers</legend>
      <label><input type="radio" name="univers" value="" checked={!draftUniverse} onChange={() => {
        setUniverse(undefined);
        setDiscipline("");
      }}/>Toate universurile</label>
      {universes.map(([id, label]) => <label key={id}><input type="radio" name="univers" value={id}
        checked={draftUniverse === id} onChange={() => {
          setUniverse(id);
          setDiscipline("");
        }}/>{label}</label>)}
    </fieldset>
    <label><span>Repere</span><select value={draftKind} onChange={event => setKind(event.target.value as MapKind | "")}>
      <option value="">Toate</option>{kinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    {!!draftUniverse && <label><span>Activitate</span><select value={draftDiscipline} onChange={event => setDiscipline(event.target.value)}>
      <option value="">Toate</option>{available.map(value => <option key={value} value={value}>{value}</option>)}
      {draftUniverse === "velo" && <option value="@electric">Potrivit pentru e-bike</option>}
    </select></label>}
    <div className="am-filter-actions">
      <button type="submit" className="site-action site-action-primary"><SlidersHorizontal aria-hidden="true"/>Aplică filtre</button>
      {(universe || kind || discipline || electric || query) && <Link href="/adventure-map" scroll={false}>Resetează</Link>}
    </div>
  </form>;
}

function ContextFilters({ universe, discipline, electric, query }: FilterProps) {
  const router = useRouter();
  const available = activityOptions(universe, discipline);
  return <div className="am-filters" aria-label="Filtre hartă">
    <label><span>Univers</span><select value={universe ?? ""} onChange={event =>
      router.push(filtersHref(event.target.value, undefined, undefined, undefined, query), { scroll: false })}>
      <option value="">Toate</option>{universes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <label><span>Activitate</span><select value={electric ? "@electric" : discipline ?? ""} onChange={event =>
      router.push(event.target.value === "@electric" ? filtersHref(universe, undefined, "route", "true", query)
        : filtersHref(universe, event.target.value, event.target.value ? "route" : undefined, undefined, query), { scroll: false })}>
      <option value="">Toate</option>{available.map(value => <option key={value} value={value}>{value}</option>)}
      {universe === "velo" && <option value="@electric">Potrivit pentru e-bike</option>}
    </select></label>
  </div>;
}

export function MapFilters(props: FilterProps) {
  return props.inContext ? <ContextFilters {...props}/> : <ExplorerFilters {...props}/>;
}
