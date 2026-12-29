"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowDownToLine, ArrowRight, Bike, ChevronDown, Flag, Focus, Layers, MapPin, Maximize2, Minus, Motorbike, Mountain, Plus, Route, SlidersHorizontal, Snowflake, Truck, Waves, X } from "lucide-react";
import type { GeoBounds, MapContext, MapEntry, MapKind } from "../../lib/adventure-map-types";
import { PlanningArrows } from "./planning-arrows";
import { MapAttribution } from "./map-attribution";
import { mapPaths, mapPlaces, nationalOverviewImage, nationalRelief, regionalReliefs, type ReliefRegion } from "./map-geography";
import type { VeloPlanningLine } from "./velo-planning-lines";

type XY = [number, number];
const romania: XY = [25, 45.85];
const carpathianOverview: XY = [25.27, 45.46];
function subscribeFullscreen(update: () => void) {
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
}
const fullscreenSupported = () => document.fullscreenEnabled;
const fullscreenOnServer = () => false;
const radians = Math.PI / 180;
const regionalMaxScale = 26;
const nationalMaxScale = 9;
const iconFor = (entry: MapEntry) => entry.kind === "destination" ? Mountain : entry.kind === "experience" ? Flag
  : entry.kind === "route" ? ({ moto: Motorbike, velo: Bike, "atv-ssv": Truck, snow: Snowflake, marine: Waves }[entry.universe ?? "velo"])
  : MapPin;
const actionFor = (entry: MapEntry) => entry.hrefLabel ?? (entry.kind === "route" ? "Vezi traseul"
  : entry.kind === "destination" ? "Vezi destinația" : "Vezi experiența");
const shareKey = (entry: MapEntry) => entry.slug && `${entry.kind}:${entry.slug}`;
const positionOf = ({position}: MapEntry): XY => [position.longitude, position.latitude];
const clamp = (value: number, low: number, high: number) => low > high ? (low + high) / 2 : Math.max(low, Math.min(value, high));
function scaleDistance(pixelsPerKm: number) {
  const target = 62 / pixelsPerKm;
  const base = 10 ** Math.floor(Math.log10(target));
  const factor = target / base;
  return (factor < 1.3 ? 1 : factor < 3.5 ? 2 : factor < 7.5 ? 5 : 10) * base;
}

export function MapWorkspace({ context, markers, lines, planning, profile, initial, contextual, emptyMessage, bounds, kind, filters, search, suggestions, showcase, showcaseMarker }: {
  context?: MapContext; bounds?: GeoBounds; filters?: ReactNode; search?: ReactNode; suggestions?: ReactNode; showcase?: boolean; showcaseMarker?: string; markers: MapEntry[]; lines: number[][][]; profile?: ReactNode; initial?: string;
  planning?: Pick<VeloPlanningLine, "coordinates" | "segments"> & { relief?: ReliefRegion; pointsOnly?: boolean }; contextual: boolean; emptyMessage: string; kind?: MapKind;
}) {
  const map = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({width: 996, height: 646});
  const [selection, setSelection] = useState(initial ?? showcaseMarker ?? (contextual && !(planning && context?.kind === "experience") ? markers.find(marker => marker.pointIndex)?.id ?? markers[0]?.id : undefined));
  const initialMarker = !contextual ? markers.find(marker => marker.id === initial) : undefined;
  const [zoom, setZoom] = useState(showcase && !initialMarker ? 1.6 : 1);
  const [focus, setFocus] = useState<XY | undefined>(initialMarker ? positionOf(initialMarker) : showcase ? carpathianOverview : undefined);
  const [regionalFocus, setRegionalFocus] = useState(!!initialMarker || Boolean(showcase));
  const [expandedGroup, setExpandedGroup] = useState<MapEntry[]>([]);
  const [pan, setPan] = useState<XY>([0,0]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(!!initialMarker);
  const [baseLayer, setBaseLayer] = useState<"terrain" | "street">("terrain");
  const [showLabels, setShowLabels] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [showTrack, setShowTrack] = useState(true);
  const [fullScreen, setFullScreen] = useState(false);
  const fullscreenEnabled = useSyncExternalStore(subscribeFullscreen, fullscreenSupported, fullscreenOnServer);
  const [fullscreenDenied, setFullscreenDenied] = useState(false);
  const drag = useRef<{x:number; y:number; pan:XY} | null>(null);
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width > 0 && height > 0) setSize({width, height});
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const changed = () => setFullScreen(document.fullscreenElement === map.current);
    document.addEventListener("fullscreenchange",changed);
    return () => document.removeEventListener("fullscreenchange",changed);
  }, []);
  const planningSegments = planning ? planning.segments ?? [planning.coordinates] : [];
  const hasPlanningLine = planningSegments.length > 0;
  // Fit the planned circuit itself, even when the linked town lies outside it.
  const fitMarkers = hasPlanningLine && context?.kind !== "experience" ? markers.filter(marker => marker.pointIndex) : markers;
  const coordinates = [...fitMarkers.map(positionOf), ...lines.flat(), ...planningSegments.flat()];
  const { west, south, east, north } = nationalRelief.bounds;
  const latKm = 111.32;
  const lonKm = latKm * Math.cos((south + north) / 2 * radians);
  const project = ([lon, lat]: number[]): XY => [(lon - west) * lonKm, (north - lat) * latKm];
  const [layerWidth, layerHeight] = project([east, south]);
  const { width, height } = size;
  const nationalOverview = !contextual && !focus && !kind && !markers.every(marker => marker.universe);
  const area = bounds ? [[bounds.west, bounds.south], [bounds.east, bounds.north]]
    : nationalOverview ? [[20.25, 43.55], [30, 48.28]] : [];
  const points = [...coordinates, ...area].map(project);
  const [x0, y0, x1, y1] = points.reduce(([x0, y0, x1, y1], [x, y]) =>
    [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)], [Infinity, Infinity, -Infinity, -Infinity]);
  const minimum = planning?.relief?.minimumSpanKm ?? (hasPlanningLine ? (planning?.relief?.maxScale && context?.kind !== "experience" ? 4 : 10) : contextual ? context?.kind === "destination" ? 34 : 50 : 180);
  // Leave room for the legend, pins and attribution on tall, narrow itineraries.
  const fitHeight = planning?.pointsOnly ? Math.max(1, height - 164) : height * .83;
  const fit = points.length
    ? Math.min(width * .83 / Math.max(minimum, x1 - x0), fitHeight / Math.max(minimum, y1 - y0))
    : Math.min(width / layerWidth, height / layerHeight);
  const target = focus ? project(focus) : points.length ? [(x0 + x1) / 2, (y0 + y1) / 2] : project(romania);
  const regions = planning?.relief
    ? [...regionalReliefs.filter(region => region.image !== planning.relief?.image), planning.relief]
    : regionalReliefs;
  const localRelief = (planning?.relief ? [planning.relief, ...regionalReliefs] : regionalReliefs).find(({ bounds }) => {
    const [x, y] = project([bounds.west, bounds.north]);
    const [right, bottom] = project([bounds.east, bounds.south]);
    return target[0] >= x && target[0] <= right && target[1] >= y && target[1] <= bottom;
  });
  const maxScale = localRelief ? (localRelief.maxScale ?? regionalMaxScale) : nationalMaxScale;
  const baseScale = regionalFocus ? Math.max(fit, Math.min(width, height) / 94) : fit;
  const scale = Math.min(maxScale, Math.min(baseScale, maxScale) * zoom);
  const minZoom = Math.min(1, Math.min(width / layerWidth, height / layerHeight) / baseScale);
  const left = clamp(width / 2 - target[0] * scale + pan[0], Math.min(0, width - layerWidth * scale), Math.max(0, width - layerWidth * scale));
  const top = clamp(height / 2 - target[1] * scale + pan[1], Math.min(0, height - layerHeight * scale), Math.max(0, height - layerHeight * scale));
  const screen = (point: number[]): XY => {
    const [x, y] = project(point);
    return [left + x * scale, top + y * scale];
  };
  const visibleRegions = regions
    .filter(region => {
      const [x, y] = screen([region.bounds.west, region.bounds.north]);
      const [right, bottom] = screen([region.bounds.east, region.bounds.south]);
      return scale >= 3.2 && x < width && right > 0 && y < height && bottom > 0;
    });
  const highDetailFillsViewport = visibleRegions.some(({bounds}) => {
    const [x, y] = screen([bounds.west, bounds.north]);
    const [right, bottom] = screen([bounds.east, bounds.south]);
    return x <= 0 && y <= 0 && right >= width && bottom >= height;
  });
  const selected = markers.find(entry => entry.id === selection);
  const visibleIds = new Set<string>();
  const pinGroups: { x: number; y: number; entries: MapEntry[] }[] = [];
  for (const marker of [selected, ...markers.filter(entry => entry !== selected)]) {
    if (!marker) continue;
    const [x, y] = screen(positionOf(marker));
    if (x < 15 || x > width - 15 || y < 15 || y > height - 15) continue;
    visibleIds.add(marker.id);
    const group = pinGroups.find(pin => Math.hypot(pin.x - x, pin.y - y) < 41);
    if (group) group.entries.push(marker);
    else pinGroups.push({ x, y, entries: [marker] });
  }
  const listedMarkers = contextual ? markers : markers.filter(marker => showMarkers && visibleIds.has(marker.id));
  const localPlaces = visibleRegions.flatMap(region => (region.places ?? []).map(place => ({
    ...place, kind: place.kind ?? (place.terrain ? "mountain" : "city"), minScale: 3, maxScale: undefined, openStreetMap: true,
  })));
  const labels: { title: string; kind: string; x: number; y: number; width: number; openStreetMap?: boolean }[] = [];
  if (showLabels) {
    for (const place of [...localPlaces, ...mapPlaces]) {
      if (scale < place.minScale || (place.maxScale && scale > place.maxScale)
        || labels.some(label => label.title === place.title)) continue;
      const [anchorX, anchorY] = screen(place.point);
      const labelWidth = Math.max(36, place.title.length * (place.kind === "mountain" ? 9 : 7));
      // Area labels can move around their anchor to clear a nearby pin.
      const offsets = place.kind === "country" ? [[0, 0], [0, -29], [36, 12], [-36, 12], [0, 29]] : [[0, 0]];
      const position = offsets.map(([dx, dy]) => [anchorX + dx, anchorY + dy]).find(([x, y]) => {
        if (x - labelWidth / 2 < 10 || x + labelWidth / 2 > width - 10 || y < 22 || y > height - 37) return false;
        if ((x > width - 62 && y < (contextual ? 254 : 302)) || (x < (search ? Math.min(380, width - 118) : 120) && y < 64)) return false;
        if (showMarkers && pinGroups.some(pin => Math.abs(pin.x - x) < labelWidth / 2 + 19 && Math.abs(pin.y - y) < 25)) return false;
        return !labels.some(label => Math.abs(label.x - x) < (label.width + labelWidth) / 2 + 9 && Math.abs(label.y - y) < 20);
      });
      if (position) labels.push({ title: place.title, kind: place.kind, x: position[0], y: position[1], width: labelWidth, openStreetMap: place.openStreetMap });
    }
  }
  function reset() { setZoom(1); setFocus(undefined); setRegionalFocus(false); setPan([0, 0]); setExpandedGroup([]); }
  useEffect(() => {
    if (contextual) return;
    const restore = () => {
      const key = new URL(window.location.href).searchParams.get("selectie");
      const marker = key ? markers.find(entry => shareKey(entry) === key) : undefined;
      reset();
      setSelection(marker?.id);
      if (marker) {
        setFocus(positionOf(marker));
        setRegionalFocus(true);
      }
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [contextual, markers]);
  useEffect(() => {
    if (!selection) return;
    const row = document.getElementById(`am-result-${selection}`);
    const list = row?.parentElement;
    if (!list || !row || !list.clientHeight) return;
    if (row.offsetTop < list.scrollTop || row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop - list.clientHeight / 2 + row.offsetHeight / 2;
    }
  }, [selection, panelOpen]);
  function shareSelection(marker?: MapEntry) {
    if (contextual) return;
    const url = new URL(window.location.href);
    const key = marker && shareKey(marker);
    if (key) url.searchParams.set("selectie", key);
    else url.searchParams.delete("selectie");
    if (url.href !== window.location.href) window.history.pushState(null, "", url);
  }
  function center(marker: MapEntry) {
    setFocus(positionOf(marker));
    setPan([0, 0]);
    if (!contextual) setRegionalFocus(true);
  }
  function select(marker: MapEntry, recenter: boolean) {
    setSelection(marker.id);
    if (!contextual) setPanelOpen(true);
    setExpandedGroup([]);
    shareSelection(marker);
    if (recenter) center(marker);
  }
  function dismiss() {
    setSelection(undefined);
    shareSelection();
    if (!contextual) reset();
  }
  function zoomBy(factor: number) {
    setExpandedGroup([]);
    setZoom(value => Math.max(minZoom, value * factor));
  }
  function expand(entries: MapEntry[]) {
    const first = positionOf(entries[0]);
    if (scale >= maxScale || entries.every(entry => {
      const [lon, lat] = positionOf(entry);
      return Math.abs(lon - first[0]) < .00001 && Math.abs(lat - first[1]) < .00001;
    })) {
      setExpandedGroup(entries);
      return;
    }
    const centerPoint = entries.reduce<XY>(([x, y], entry) => {
      const [lon, lat] = positionOf(entry);
      return [x + lon / entries.length, y + lat / entries.length];
    }, [0, 0]);
    setFocus(centerPoint);
    setPan([0, 0]);
    zoomBy(1.7);
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === map.current) await document.exitFullscreen();
      else await map.current?.requestFullscreen();
    } catch { setFullscreenDenied(true); }
  }
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as Element).closest("button")) return;
    drag.current = {x:event.clientX,y:event.clientY,pan};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    setPan([drag.current.pan[0]+event.clientX-drag.current.x,drag.current.pan[1]+event.clientY-drag.current.y]);
  }
  function panWithKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (event.currentTarget !== event.target) return;
    const shift: Record<string, XY> = { ArrowLeft: [64, 0], ArrowRight: [-64, 0], ArrowUp: [0, 64], ArrowDown: [0, -64] };
    const change = shift[event.key];
    if (!change) return;
    event.preventDefault();
    setPan(current => [current[0] + change[0], current[1] + change[1]]);
  }
  const distance = scaleDistance(scale);
  const sources: ("naturalEarth" | "copernicus" | "copernicus90" | "worldCover" | "openStreetMap")[] = ["naturalEarth"];
  if (baseLayer === "terrain") {
    sources.push("copernicus90");
    if (visibleRegions.length) sources.push("copernicus");
    if (visibleRegions.some(region => !region.demOnly && (regionalReliefs.includes(region) || region.showContext))) sources.push("worldCover");
  }
  if (labels.some(label => label.openStreetMap) || (showMarkers && markers.some(marker => marker.openStreetMap))
    || (showTrack && hasPlanningLine)) sources.push("openStreetMap");
  const headings: Record<MapKind, string> = { destination: "Destinații", route: "Trasee de explorat", experience: "Experiențe", event: "Evenimente" };
  const resultKinds = new Set(markers.map(marker => marker.kind));
  const resultKind = !contextual && (kind ?? (resultKinds.size === 1 ? markers[0]?.kind : undefined));
  const listEmptyMessage = !contextual && markers.length
    ? showMarkers ? "Nu sunt repere în zona vizibilă." : "Activează stratul Repere pentru a vedea lista."
    : emptyMessage;
  const heading = resultKind ? headings[resultKind] : contextual ? "Repere geografice" : "Repere pe hartă";

  return <div className={`am-workspace${contextual ? "" : " am-explorer-workspace"}`}>
    <section className="am-map" id="harta" ref={map} aria-label={context ? "Harta " + context.title : "Hartă de explorare"}>
      <div className="am-viewport" ref={viewport} tabIndex={0} aria-label="Suprafața hărții" onKeyDown={panWithKeyboard} onPointerDown={startDrag} onPointerMove={moveDrag}
        onPointerCancel={() => {drag.current=null;}} onLostPointerCapture={() => {drag.current=null;}} onPointerUp={() => {drag.current=null;}}>
        <svg className="am-terrain" aria-hidden="true" viewBox={`0 0 ${width} ${height}`}>
          {baseLayer === "terrain" && [nationalRelief, ...visibleRegions].map(region => {
            const { west, east, south, north } = region.bounds;
            const [x, y] = screen([west, north]);
            const [right, bottom] = screen([east, south]);
            const image = region === nationalRelief && (scale < 1.65 || highDetailFillsViewport) ? nationalOverviewImage : region.image;
            return <image key={region.image} href={image} x={x} y={y} width={right - x} height={bottom - y} preserveAspectRatio="none"/>;
          })}
          <g transform={`translate(${left - west * lonKm * scale} ${top + north * latKm * scale}) scale(${lonKm * scale} ${latKm * scale})`}>
            {baseLayer === "street" && <><path className="am-base-land" d={mapPaths.land}/><path className="am-base-water" d={mapPaths.lakes}/></>}
            <path className="am-border-lines" d={mapPaths.borders} vectorEffect="non-scaling-stroke"/>
            <path className="am-river-lines" d={baseLayer === "street" && scale >= 2 ? mapPaths.regionalRivers : mapPaths.rivers}
              vectorEffect="non-scaling-stroke"/>
            {(baseLayer === "street" || scale >= 1.35) && <path className="am-road-lines" d={mapPaths.roads}
              data-street={baseLayer === "street"} vectorEffect="non-scaling-stroke"/>}
          </g>
          {showTrack && lines.map((line,index) => <polyline key={index} className="am-track"
            points={line.map(point => screen(point).join(",")).join(" ")}/>)}
          {showTrack && planningSegments.map((segment,index) => <polyline key={index} className="am-planning-track"
            points={segment.map(point => screen(point).join(",")).join(" ")}/>)}
          {showTrack && <PlanningArrows line={planningSegments[0]} indices={planning?.relief?.directionIndices} project={screen}/>}
        </svg>
        {labels.map(({ title, kind, x, y }) =>
          <span key={title} className="am-place" data-kind={kind} style={{ left: x, top: y }}>{title}</span>)}
        {showMarkers && pinGroups.map(({ x, y, entries }) => {
          const marker = entries[0];
          const MarkerIcon = planning?.relief?.directionIndices && marker.pointIndex === 1 ? Flag : iconFor(marker);
          const grouped = entries.length > 1;
          const label = grouped ? `${entries.length} repere${selected?.id === marker.id ? " · " + marker.title : ""}` : marker.title;
          return <button type="button" key={marker.id} className="am-pin" data-cluster={grouped}
            aria-pressed={selected?.id === marker.id} aria-label={label} title={label} style={{ left: x, top: y }}
            onClick={() => grouped ? expand(entries) : select(marker, false)}>
            <span className="am-pin-icon">{grouped ? entries.length : <MarkerIcon aria-hidden="true"/>}</span>
            {selected?.id === marker.id && <span className="am-pin-label" data-side={x > width * .72 ? "left" : "right"} aria-hidden="true">{marker.title}</span>}
          </button>;
        })}

      </div>
      {showTrack && hasPlanningLine && <p className="am-planning-legend"><span aria-hidden="true"/>Traseu orientativ</p>}
      {search}
      <details className="am-layers">
        <summary><Layers aria-hidden="true"/>Straturi</summary>
        <div>
          <label><input type="radio" name="am-basemap" checked={baseLayer === "terrain"} onChange={() => setBaseLayer("terrain")}/>Relief</label>
          <label><input type="radio" name="am-basemap" checked={baseLayer === "street"} onChange={() => setBaseLayer("street")}/>Drumuri principale</label>
          <label><input type="checkbox" checked={showLabels} onChange={event => setShowLabels(event.target.checked)}/>Denumiri geografice</label>
          <label><input type="checkbox" checked={showMarkers} onChange={event => setShowMarkers(event.target.checked)}/>Repere</label>
          {(lines.length > 0 || hasPlanningLine) && <label><input type="checkbox" checked={showTrack}
            onChange={event => setShowTrack(event.target.checked)}/>{hasPlanningLine ? "Traseu orientativ" : "Trasee"}</label>}
        </div>
      </details>
      <div className="am-controls" aria-label="Comenzi hartă">
        <button type="button" aria-label="Mărește harta" title="Mărește harta" disabled={scale >= maxScale} onClick={() => zoomBy(1.5)}><Plus aria-hidden="true"/></button>
        <button type="button" aria-label="Micșorează harta" title="Micșorează harta" disabled={zoom <= minZoom} onClick={() => zoomBy(1 / 1.5)}><Minus aria-hidden="true"/></button>
        <button type="button" aria-label="Centrează reperele" title="Centrează reperele" onClick={reset}><Focus aria-hidden="true"/></button>
        {fullscreenEnabled && !fullscreenDenied && <button type="button" aria-pressed={fullScreen} aria-label={fullScreen ? "Închide ecranul complet" : "Ecran complet"}
          onClick={toggleFullscreen}><Maximize2 aria-hidden="true"/></button>}
      </div>
      <div className="am-north" aria-hidden="true">N<span>▲</span></div>
      <div className="am-scale" aria-hidden="true" style={{width:distance*scale}}>{distance < 1 ? `${Math.round(distance*1000)} m` : `${distance} km`}</div>
      {!markers.length && !lines.length && !hasPlanningLine && !bounds && <p className="am-empty" role="status">{emptyMessage}</p>}
      {showMarkers && expandedGroup.length > 0 && <div className="am-selection am-cluster-results">
        <div><strong>{expandedGroup.length} repere apropiate</strong>
          {expandedGroup.map(entry => <button type="button" key={entry.id} onClick={() => select(entry, false)}>{entry.title}</button>)}
        </div>
        <button type="button" className="am-dismiss" aria-label="Închide grupul" onClick={() => setExpandedGroup([])}><X/></button>
      </div>}
      {showMarkers && contextual && selected && !expandedGroup.length && <div className="am-selection" aria-live="polite">
        {selected.image && <Image src={selected.image} width={128} height={94} alt="" unoptimized/>}
        <div><strong>{selected.title}</strong>{selected.description && <small>{selected.description}</small>}{selected.credit && <small>{selected.creditHref
          ? <a href={selected.creditHref} target="_blank" rel="noopener noreferrer">{selected.credit}</a>
          : selected.credit}{selected.licenseHref && <> · <a href={selected.licenseHref} target="_blank" rel="noopener noreferrer">Licență</a></>}</small>}
          {selected.href && <Link href={selected.href}>{actionFor(selected)}</Link>}
        </div>
        <button type="button" className="am-dismiss" aria-label="Închide reperul" onClick={dismiss}><X/></button>
      </div>}
      {!contextual && showMarkers && selected && !expandedGroup.length && <div className="am-selected-context" aria-live="polite">
            {selected.image && <div className="am-photo"><Image src={selected.image} alt="" fill sizes="140px" loading="eager" unoptimized /></div>}
            <div className="am-context-body">
              <button type="button" className="am-dismiss" aria-label="Închide fișa selectată" onClick={dismiss}><X/></button>
              <h2>{selected.title}</h2>
              {selected.description && <p>{selected.description}</p>}
              {selected.credit && <small className="am-credit">{selected.creditHref
                ? <a href={selected.creditHref}>{selected.credit}</a> : selected.credit}
                {selected.licenseHref && <> · <a href={selected.licenseHref}>Licență</a></>}</small>}
              <div className="am-actions">
                {selected.href && <Link href={selected.href} className="site-action site-action-primary">{actionFor(selected)}<ArrowRight aria-hidden="true"/></Link>}
                <button type="button" className="site-action am-center" aria-label="Centrează pe hartă" title="Centrează pe hartă" onClick={() => center(selected)}><Focus aria-hidden="true"/></button>
              </div>
            </div>
          </div>}
      {!!sources.length && <MapAttribution layers={sources} className="am-attribution"/>}
    </section>
    <aside className="am-sidebar" aria-label={context ? "Fișă și repere" : "Filtre și rezultate"}>
      {filters && <section className="am-explorer-filters" data-open={filtersOpen}>
        <h2>Filtrează harta</h2>
        <button type="button" className="am-filter-toggle" aria-expanded={filtersOpen} aria-controls="am-explorer-filter-panel"
          onClick={() => setFiltersOpen(value => !value)}><SlidersHorizontal aria-hidden="true"/>Filtrează harta<ChevronDown aria-hidden="true"/></button>
        <div id="am-explorer-filter-panel">{filters}</div>
      </section>}
      <section className="am-context" data-open={panelOpen}>
        <button type="button" className="am-toggle" aria-expanded={panelOpen} aria-controls="am-panel" onClick={() => setPanelOpen(value => !value)}>
          <Route aria-hidden="true"/><strong>{context?.title ?? heading}</strong><ChevronDown aria-hidden="true"/>
        </button>
        <div id="am-panel">
          {context && <>
            {context.image && <div className="am-photo"><Image src={context.image.src} alt={context.image.alt} fill sizes="(max-width: 710px) 96vw, 357px" loading="eager" unoptimized /></div>}
            <div className="am-context-body">
              {context.discipline && <span className="am-badge">{context.discipline}</span>}
              <h2>{context.title}</h2><p>{context.summary}</p>
              {!!context.metrics.length && <dl className="am-metrics">{context.metrics.map(({label,value,accent}) =>
                <div key={label}><dt>{label}</dt><dd data-accent={accent}>{value}</dd></div>)}</dl>}
              <div className="am-actions">
                <a className="site-action site-action-primary" href={context.href}>{context.kind === "route" ? "Vezi traseul"
                  : context.kind === "destination" ? "Vezi destinația" : "Vezi experiența"}<ArrowRight aria-hidden="true"/></a>
                {context.gpx && <a className="site-action" href={context.gpx.href}
                  target={context.gpx.external ? "_blank" : undefined} rel={context.gpx.external ? "noopener noreferrer" : undefined}>
                  <ArrowDownToLine aria-hidden="true"/>{context.gpx.external ? "GPX oficial" : "Descarcă GPX"}</a>}
              </div>
            </div>
          </>}
          <div className="am-landmarks">
            <h3>{heading}</h3>
            {!!listedMarkers.length ? <ul>{listedMarkers.map(marker => {
              const MarkerIcon = planning?.relief?.directionIndices && marker.pointIndex === 1 ? Flag : iconFor(marker);
              return <li key={marker.id} id={`am-result-${marker.id}`}>
                <button type="button" aria-pressed={selected?.id === marker.id} onClick={() => select(marker, true)}>
                  <span className="am-row-icon">
                    {!contextual && marker.image && <Image src={marker.image} width={48} height={34} alt="" unoptimized loading="lazy"/>}
                    <MarkerIcon aria-hidden="true"/>
                  </span>
                  <span>{marker.title}</span><ArrowRight aria-hidden="true"/>
                </button>
              </li>;
            })}</ul> : <p>{listEmptyMessage}</p>}

          </div>
          {!!context?.opportunities?.length && <div className="am-landmarks am-opportunities">
            <h3>Trasee și experiențe</h3>
            <ul>{context.opportunities.map(item => <li key={item.href}>
              <Link href={item.href}><Route aria-hidden="true"/><span>{item.title}</span><ArrowRight aria-hidden="true"/></Link>
            </li>)}</ul>
          </div>}
          {profile && <div className="am-profile"><h3>Profil de altitudine</h3>{profile}</div>}
        </div>
      </section>
    </aside>
    {suggestions}
  </div>;
}
