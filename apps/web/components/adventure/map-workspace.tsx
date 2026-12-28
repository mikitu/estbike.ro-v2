"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent, type ReactNode } from "react";
import { ArrowDownToLine, ArrowRight, ChevronDown, Focus, Layers, MapPin, Maximize2, Minus, Plus, Route } from "lucide-react";
import type { GeoBounds, MapContext, MapEntry } from "../../lib/adventure-map-types";
import { MapAttribution, type MapSource } from "./map-attribution";
import { nationalRelief, reliefForPoints, type ReliefRegion } from "./map-geography";
import type { VeloPlanningLine } from "./velo-planning-lines";

type XY = [number, number];
const romania: XY = [25, 45.85];
function subscribeFullscreen(update: () => void) {
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
}
const fullscreenSupported = () => document.fullscreenEnabled;
const fullscreenOnServer = () => false;
const juxtaposition = Math.PI / 180;
const clamp = (value: number, low: number, high: number) => low > high ? (low + high) / 2 : Math.max(low, Math.min(value, high));
function scaleDistance(pixelsPerKm: number) {
  const target = 62 / pixelsPerKm;
  const base = 10 ** Math.floor(Math.log10(target));
  const factor = target / base;
  return (factor < 1.3 ? 1 : factor < 3.5 ? 2 : factor < 7.5 ? 5 : 10) * base;
}

export function MapWorkspace({ context, markers, lines, planning, profile, initial, contextual, emptyMessage, bounds }: {
  context?: MapContext; bounds?: GeoBounds; markers: MapEntry[]; lines: number[][][]; profile?: ReactNode; initial?: string;
  planning?: Pick<VeloPlanningLine, "coordinates" | "segments"> & { relief?: ReliefRegion }; contextual: boolean; emptyMessage: string;
}) {
  const map = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({width: 996, height: 646});
  const [selection, setSelection] = useState(initial ?? (contextual ? markers.find(marker => marker.pointIndex)?.id ?? markers[0]?.id : undefined));
  const [zoom, setZoom] = useState(1);
  const [focus, setFocus] = useState<XY | undefined>();
  const [pan, setPan] = useState<XY>([0,0]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [showRelief, setShowRelief] = useState(true);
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
    const observer = new ResizeObserver(([entry]) => setSize({width:entry.contentRect.width, height:entry.contentRect.height}));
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
  const coordinates = [...markers.map(({position}) => [position.longitude,position.latitude]), ...lines.flat(), ...(planning?.coordinates ?? [])];
  const local = contextual ? reliefForPoints(coordinates, planning?.relief) : undefined;
  const layer = local ?? nationalRelief;
  const { west, south, east, north } = layer.bounds;
  const latKm = 111.32;
  const lonKm = latKm * Math.cos((south + north) / 2 * juxtaposition);
  const project = ([lon,lat]:number[]):XY => [(lon-west)*lonKm,(north-lat)*latKm];
  const [layerWidth, layerHeight] = project([east,south]);
  const {width, height} = size;
  const area = bounds ? [
    [clamp(bounds.west, west, east), clamp(bounds.south, south, north)],
    [clamp(bounds.east, west, east), clamp(bounds.north, south, north)],
  ] : [];
  const points = [...coordinates, ...area].map(project);
  const extents = points.reduce(([x0,y0,x1,y1],[x,y]) => [Math.min(x0,x),Math.min(y0,y),Math.max(x1,x),Math.max(y1,y)],
    [Infinity,Infinity,-Infinity,-Infinity]);
  const [x0,y0,x1,y1] = extents;
  const hasPoints = points.length > 0;
  const minimum = local ? 10 : contextual ? 15 : 140;
  const scaleFit = hasPoints ? Math.min(width * .78 / Math.max(minimum,x1-x0), height * .78 / Math.max(minimum,y1-y0)) : 0;
  const coverage = Math.max(width/layerWidth, height/layerHeight);
  const scale = (contextual && local ? Math.min(coverage,scaleFit) : hasPoints ? Math.max(scaleFit,Math.min(width/layerWidth,height/layerHeight)) : coverage) * zoom;
  const fitted: XY = hasPoints ? [(x0+x1)/2,(y0+y1)/2] : project(romania);
  let target = focus ? project(focus) : fitted;
  if (!focus && local && !bounds && !lines.length && !hasPlanningLine && hasPoints) {
    target = width >= 710
      ? [(fitted[0]+layerWidth/2)/2, clamp(layerHeight*.48, y1-height*.43/scale, y0+height*.43/scale)]
      : [fitted[0], fitted[1] + height * .055 / scale];
  }
  const left = clamp(width/2 - target[0]*scale + pan[0], Math.min(0,width-layerWidth*scale), Math.max(0,width-layerWidth*scale));
  const top = clamp(height/2 - target[1]*scale + pan[1], Math.min(0,height-layerHeight*scale), Math.max(0,height-layerHeight*scale));
  const screen = (point: number[]): XY => {
    const [x,y] = project(point);
    return [left+x*scale,top+y*scale];
  };
  const selected = markers.find(entry => entry.id === selection);
  const pinGroups: { x:number; y:number; entries:MapEntry[] }[] = [];
  for (const marker of markers) {
    const [x,y] = screen([marker.position.longitude,marker.position.latitude]);
    if (x < 0 || x > width || y < 0 || y > height) continue;
    const group = !contextual && pinGroups.find(pin => Math.hypot(pin.x-x,pin.y-y) < 46);
    if (group) group.entries.push(marker);
    else pinGroups.push({x,y,entries:[marker]});
  }
  function select(marker: MapEntry, center: boolean) {
    setSelection(marker.id);
    if (center) {
      setFocus([marker.position.longitude,marker.position.latitude]);
      setPan([0,0]);
      setZoom(value => Math.max(1.25,value));
    }
  }
  function reset() { setZoom(1); setFocus(undefined); setPan([0,0]); }
  function zoomBy(amount:number) { setZoom(value => clamp(value+amount,1,4)); }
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
  const distance = scaleDistance(scale);
  const sources: MapSource[] = [];
  if (showRelief) sources.push(local ? "copernicus" : "naturalEarth");
  if ((local && (showLabels || showMarkers)) || (showMarkers && markers.some(marker => marker.openStreetMap))
    || (showTrack && hasPlanningLine)) sources.push("openStreetMap");
  if (showRelief && local?.worldCover) sources.push("worldCover");

  return <div className="am-workspace">
    <section className="am-map" id="harta" ref={map} aria-label={context ? "Harta " + context.title : "Hartă de explorare"}>
      <div className="am-viewport" ref={viewport} onPointerDown={startDrag} onPointerMove={moveDrag}
        onLostPointerCapture={() => {drag.current=null;}} onPointerUp={() => {drag.current=null;}}>
        <svg className="am-terrain" aria-hidden="true" viewBox={`0 0 ${width} ${height}`}>
          {showRelief && <image href={layer.image} x={left} y={top} width={layerWidth*scale} height={layerHeight*scale} preserveAspectRatio="none"/>}
          {showTrack && lines.map((line,index) => <polyline key={index} className="am-track"
            points={line.map(point => screen(point).join(",")).join(" ")}/>)}
          {showTrack && planningSegments.map((segment,index) => <polyline key={index} className="am-planning-track"
            points={segment.map(point => screen(point).join(",")).join(" ")}/>)}
        </svg>
        {showLabels && layer.places.filter(place => !markers.some(marker => marker.title === place.title)).map(place => {
          const [x,y] = screen(place.point);
          return <span key={place.title} className="am-place" data-terrain={place.terrain} style={{left:x,top:y}}>{place.title}</span>;
        })}
        {showMarkers && pinGroups.map(({x,y,entries}) => {
          const marker = entries.find(entry => entry.id === selected?.id) ?? entries[0];
          const grouped = entries.length > 1;
          const label = grouped ? `${marker.title} · ${entries.length} repere` : marker.title;
          return <button type="button" key={entries[0].id} className="am-pin" aria-pressed={selected?.id === marker.id}
            aria-label={label} title={label} style={{left:x,top:y}} onClick={() => select(marker,grouped)}>
            <span className="am-pin-icon">{grouped ? entries.length : <MapPin aria-hidden="true"/>}</span>
            {(contextual || selected?.id === marker.id) && <span className="am-pin-label" aria-hidden="true">{marker.title}</span>}
          </button>;
        })}
      </div>
      {showTrack && hasPlanningLine && <p className="am-planning-legend"><span aria-hidden="true"/>Traseu orientativ</p>}
      <details className="am-layers">
        <summary><Layers aria-hidden="true"/>Straturi</summary>
        <div>
          <label><input type="checkbox" checked={showRelief} onChange={event => setShowRelief(event.target.checked)}/>Relief</label>
          {!!layer.places.length && <label><input type="checkbox" checked={showLabels} onChange={event => setShowLabels(event.target.checked)}/>Denumiri geografice</label>}
          <label><input type="checkbox" checked={showMarkers} onChange={event => setShowMarkers(event.target.checked)}/>Repere</label>
          {(lines.length > 0 || hasPlanningLine) && <label><input type="checkbox" checked={showTrack}
            onChange={event => setShowTrack(event.target.checked)}/>{hasPlanningLine ? "Traseu orientativ" : "Trasee"}</label>}
        </div>
      </details>
      <div className="am-controls" aria-label="Comenzi hartă">
        <button type="button" aria-label="Mărește harta" title="Mărește harta" disabled={zoom>=4} onClick={() => zoomBy(.25)}><Plus aria-hidden="true"/></button>
        <button type="button" aria-label="Micșorează harta" title="Micșorează harta" disabled={zoom<=1} onClick={() => zoomBy(-.25)}><Minus aria-hidden="true"/></button>
        <button type="button" aria-label="Centrează reperele" title="Centrează reperele" onClick={reset}><Focus aria-hidden="true"/></button>
        {fullscreenEnabled && !fullscreenDenied && <button type="button" aria-pressed={fullScreen} aria-label={fullScreen ? "Închide ecranul complet" : "Ecran complet"}
          onClick={toggleFullscreen}><Maximize2 aria-hidden="true"/></button>}
      </div>
      <div className="am-north" aria-hidden="true">N<span>▲</span></div>
      <div className="am-scale" aria-hidden="true" style={{width:distance*scale}}>{distance < 1 ? `${Math.round(distance*1000)} m` : `${distance} km`}</div>
      {!markers.length && !lines.length && !hasPlanningLine && !bounds && <p className="am-empty" role="status">{emptyMessage}</p>}
      {showMarkers && selected && <div className="am-selection" aria-live="polite">
        {selected.image && <Image src={selected.image} width={128} height={94} alt="" unoptimized/>}
        <div><strong>{selected.title}</strong>{selected.description && <small>{selected.description}</small>}{selected.credit && <small>{selected.creditHref
          ? <a href={selected.creditHref} target="_blank" rel="noopener noreferrer">{selected.credit}</a>
          : selected.credit}{selected.licenseHref && <> · <a href={selected.licenseHref} target="_blank" rel="noopener noreferrer">Licență</a></>}</small>}
          {selected.href && <Link href={selected.href}>{selected.hrefLabel ?? (contextual
            ? selected.kind === "destination" ? "Vezi destinația" : selected.kind === "route" ? "Vezi traseul" : "Vezi experiența"
            : "Deschide pe hartă")}</Link>}
        </div>
      </div>}
      {!!sources.length && <MapAttribution layers={sources} className="am-attribution"/>}
    </section>
    <aside className="am-sidebar" aria-label={context ? "Fișă și repere" : "Rezultatele hărții"}>
      <section className="am-context" data-open={panelOpen}>
        <button type="button" className="am-toggle" aria-expanded={panelOpen} aria-controls="am-panel" onClick={() => setPanelOpen(value => !value)}>
          <Route aria-hidden="true"/><strong>{context?.title ?? "Repere geografice"}</strong><ChevronDown aria-hidden="true"/>
        </button>
        <div id="am-panel">
          {context && <>
            {context.image && <div className="am-photo"><Image src={context.image.src} alt={context.image.alt} fill sizes="(max-width: 710px) 96vw, 357px" unoptimized /></div>}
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
            <h3>Repere geografice</h3>
            {!!markers.length ? <ul>{markers.map(marker => <li key={marker.id}>
              <button type="button" aria-pressed={selected?.id === marker.id} onClick={() => select(marker,true)}>
                <MapPin aria-hidden="true"/><span>{marker.title}</span><ArrowRight aria-hidden="true"/>
              </button>
            </li>)}</ul> : <p>{emptyMessage}</p>}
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
  </div>;
}
