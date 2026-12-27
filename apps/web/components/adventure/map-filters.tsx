"use client";

import { useRouter } from "next/navigation";
import { mapKinds, mapUniverses, type MapKind } from "../../lib/adventure-map-types";
import type { UniverseId } from "../../lib/adventure";
import { activities } from "../../lib/kit/config";

const names = Object.entries(mapUniverses);
export function MapFilters({ universe, discipline, kind, electric, inContext }: {
  universe?: UniverseId; discipline?: string; kind?: MapKind; electric?: "true"; inContext: boolean;
}) {
  const router = useRouter();
  const options = universe === "velo" ? ["MTB","Gravel","Road","Touring"] : universe ? activities[universe].map(([,label]) => label) : [];
  const available = [...new Set([...options, ...(discipline ? [discipline] : [])])];
  function navigate(nextUniverse?: string, nextDiscipline?: string, nextKind?: string, nextElectric?: string) {
    const params = new URLSearchParams();
    if (nextUniverse) params.set("univers",nextUniverse);
    if (nextDiscipline) params.set("discipline",nextDiscipline);
    if (nextKind) params.set("tip",nextKind);
    if (nextElectric) params.set("electric",nextElectric);
    router.push("/adventure-map" + (params.size ? "?" + params : ""), {scroll:false});
  }
  return <div className="am-filters" aria-label="Filtre hartă">
    <label><span>Univers</span><select value={universe ?? ""} onChange={event => navigate(event.target.value, undefined, kind)}>
      <option value="">Toate</option>{names.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>
    <label><span>Activitate</span><select value={electric ? "@electric" : discipline ?? ""} onChange={event =>
      event.target.value === "@electric" ? navigate(universe, undefined, "route", "true")
        : navigate(universe, event.target.value, event.target.value ? "route" : kind)}>
      <option value="">Toate</option>{available.map(value => <option key={value} value={value}>{value}</option>)}
      {universe === "velo" && <option value="@electric">Potrivit pentru e-bike</option>}
    </select></label>
    {!inContext && <label><span>Repere</span><select value={kind ?? ""} onChange={event => navigate(universe, discipline, event.target.value, electric)}>
      <option value="">Toate</option>{Object.entries(mapKinds).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
    </select></label>}
  </div>;
}
