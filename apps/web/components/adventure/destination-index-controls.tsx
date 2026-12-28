"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Grid2X2, List, MapPin, Mountain, Search, SlidersHorizontal } from "lucide-react";
import { adventureSeasons, universes } from "../../lib/adventure";
import { mapUniverses } from "../../lib/adventure-map-types";
import {
  destinationIndexHref, destinationIndexPath, destinationMapHref, destinationSorts, destinationState, type DestinationDiscoveryState,
} from "../../lib/destination-discovery";

export type DestinationFacets = { regions: string[]; activities: string[]; seasons: string[] };
const seasonLabels: Readonly<Record<string, string>> = Object.fromEntries(adventureSeasons.map(season => [season.slug, season.title]));

function DestinationSelect({ label, name, placeholder, options, value, labels, Icon }: {
  label: string; name: string; placeholder: string; options: string[]; value?: string; labels?: Readonly<Record<string, string>>; Icon: typeof Search;
}) {
  return <label className="adidx-filter-select">
    <Icon aria-hidden="true"/>
    <span><span className="adidx-filter-label">{label}</span>
      <select name={name} key={value ?? ""} defaultValue={value ?? ""} disabled={!options.length && !value}>
        <option value="">{placeholder}</option>
        {value && !options.includes(value) && <option value={value}>{labels?.[value] ?? value}</option>}
        {options.map(option => <option key={option} value={option}>{labels?.[option] ?? option}</option>)}
      </select>
    </span>
  </label>;
}

export function DestinationIndexFilters({ state, facets }: { state: DestinationDiscoveryState; facets: DestinationFacets }) {
  const router = useRouter();
  const id = useId();
  const [showFilters, setShowFilters] = useState(false);
  const active = Boolean(state.q || state.region || state.activity || state.season);
  return <form className="adidx-filters" action={destinationIndexPath} onSubmit={event => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setShowFilters(false);
    router.push(destinationIndexHref(destinationState(data)), { scroll:false });
  }}>
    <div className="adidx-filter-search-row">
      <label className="adidx-filter-search">
        <Search aria-hidden="true"/>
        <span className="sr-only">Caută o destinație, zonă sau experiență</span>
        <input name="q" type="search" maxLength={120} defaultValue={state.q ?? ""} key={state.q ?? ""}
          placeholder="Caută o destinație, zonă sau experiență…"/>
      </label>
      <button type="button" className="adidx-mobile-filter" aria-controls={id} aria-expanded={showFilters}
        onClick={() => setShowFilters(value => !value)}><SlidersHorizontal aria-hidden="true"/><span className="sr-only">Filtre</span></button>
    </div>
    <div id={id} className="adidx-filter-options" data-open={showFilters || undefined}>
      <DestinationSelect label="Regiune" name="region" placeholder="Toate regiunile" options={facets.regions} value={state.region} Icon={MapPin}/>
      <DestinationSelect label="Activitate" name="activity" placeholder="Oricare" options={facets.activities} value={state.activity} Icon={Mountain}/>
      <DestinationSelect label="Sezon" name="season" placeholder="Oricând" options={facets.seasons} value={state.season} labels={seasonLabels} Icon={CalendarDays}/>
    </div>
    {state.universe && <input type="hidden" name="universe" value={state.universe}/>}
    {state.sort !== "recommended" && <input type="hidden" name="sort" value={state.sort}/>}
    {state.view !== "cards" && <input type="hidden" name="view" value={state.view}/>}
    <button type="submit" className="site-action site-action-primary adidx-apply"><SlidersHorizontal aria-hidden="true"/>Aplică filtre</button>
    {active && <Link className="adidx-reset" href={destinationIndexHref({ universe:state.universe, sort:state.sort, view:state.view })} scroll={false}>
      Resetează filtrele
    </Link>}
  </form>;
}

export function DestinationIndexToolbar({ state }: { state: DestinationDiscoveryState }) {
  const router = useRouter();
  return <div className="adidx-view-controls">
    <label className="adidx-sort"><span>Sortează după:</span>
      <select value={state.sort} onChange={event => {
        const sort = event.target.value as DestinationDiscoveryState["sort"];
        router.push(destinationIndexHref({ ...state, sort, page: 1 }), { scroll:false });
      }}>
        {Object.entries(destinationSorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    <nav className="adidx-view-switch" aria-label="Afișarea destinațiilor">
      <Link className="adidx-view-button" aria-label="Carduri" aria-current={state.view === "cards" ? "page" : undefined}
        href={destinationIndexHref({ ...state, view: "cards" })} scroll={false}><Grid2X2 aria-hidden="true"/></Link>
      <Link className="adidx-view-button" aria-label="Listă" aria-current={state.view === "list" ? "page" : undefined}
        href={destinationIndexHref({ ...state, view: "list" })} scroll={false}><List aria-hidden="true"/></Link>
    </nav>
    <Link className="adidx-view-button adidx-map-view" href={destinationMapHref(state)}><MapPin aria-hidden="true"/>Hartă</Link>
  </div>;
}


export function DestinationMapFilters({ state, facets }: { state: DestinationDiscoveryState; facets: DestinationFacets }) {
  return <form action="/adventure-map" className="am-filters am-destination-filters" aria-label="Filtrele destinațiilor de pe hartă">
    <input type="hidden" name="tip" value="destination"/>
    {state.sort !== "recommended" && <input type="hidden" name="sort" value={state.sort}/>}
    {state.view === "list" && <input type="hidden" name="view" value="list"/>}
    <label><span>Univers</span><select name="univers" defaultValue={state.universe ?? ""}>
      <option value="">Toate</option>{universes.map(({slug}) => <option key={slug} value={slug}>{mapUniverses[slug]}</option>)}
    </select></label>
    <label><span>Caută</span><input name="q" type="search" maxLength={120} defaultValue={state.q ?? ""}/></label>
    <label><span>Regiune</span><select name="region" defaultValue={state.region ?? ""} disabled={!facets.regions.length && !state.region}>
      <option value="">Toate regiunile</option>{state.region && !facets.regions.includes(state.region) && <option>{state.region}</option>}
      {facets.regions.map(region => <option key={region}>{region}</option>)}
    </select></label>
    <label><span>Activitate</span><select name="activity" defaultValue={state.activity ?? ""} disabled={!facets.activities.length && !state.activity}>
      <option value="">Oricare</option>{state.activity && !facets.activities.includes(state.activity) && <option>{state.activity}</option>}
      {facets.activities.map(activity => <option key={activity}>{activity}</option>)}
    </select></label>
    <label><span>Sezon</span><select name="season" defaultValue={state.season ?? ""} disabled={!facets.seasons.length && !state.season}>
      <option value="">Oricând</option>{state.season && !facets.seasons.includes(state.season) && <option value={state.season}>{seasonLabels[state.season] ?? state.season}</option>}
      {facets.seasons.map(season => <option key={season} value={season}>{seasonLabels[season] ?? season}</option>)}
    </select></label>
    <button className="site-action site-action-primary"><SlidersHorizontal aria-hidden="true"/>Aplică filtre</button>
    <Link className="site-action" href={destinationIndexHref({ ...state, page:1 })}>Vezi destinațiile</Link>
    <Link className="site-action" href="/adventure-map">Toate reperele</Link>
  </form>;
}
