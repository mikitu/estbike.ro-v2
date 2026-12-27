import Link from "next/link";
import { ArrowDownToLine, ArrowRight, Bike, Clock3, Map, MapPin, Mountain, Route, TrendingUp } from "lucide-react";
import type { PublicAdventureRecord } from "../../../../packages/api-client/adventure";
import { detailHref } from "../../lib/adventure-hub";
import { kitHref } from "../../lib/kit/config";
import { findPublishedDailyTips, neaGicaArchive } from "../../lib/nea-gica";
import { CollectionMap } from "./collection";
import { AdventureTrack } from "./track";

const number = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1 });
export const kilometers = (value: number) => number.format(value / 1000) + " km";
export const minutes = (value: number) => value < 60 ? value + " min" : Math.floor(value / 60) + " h" + (value % 60 ? " " + value % 60 + " min" : "");
const routeTypes: Record<string, string> = { loop: "Circuit", point_to_point: "Punct la punct", out_and_back: "Dus–întors" };
const disciplines: Record<string, string> = { mtb: "MTB", road: "Road", gravel: "Gravel", touring: "Touring" };
const levels: Record<string, string> = {
  easy: "Ușoară", moderate: "Medie", intermediate: "Medie", medium: "Medie", difficult: "Dificilă", hard: "Dificilă", expert: "Expert",
};
const surfaces: Record<string, string> = {
  asphalt: "Asfalt", gravel: "Pietriș", dirt: "Pământ", singletrack: "Potecă îngustă", rock: "Stâncă", mixed: "Mixtă",
};

export function list(value: unknown) {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
}

export function estimate(value: unknown, format: (value: number) => string) {
  if (!value || typeof value !== "object" || !("min" in value) || !("max" in value)) return;
  if (typeof value.min !== "number" || typeof value.max !== "number") return;
  return value.min === value.max ? "≈ " + format(value.min) : format(value.min) + " – " + format(value.max);
}

export function ElevationProfile({ lines }: { lines: [number, number][][] }) {
  const distance = lines.at(-1)?.at(-1)?.[0];
  if (!distance) return;
  let low = Infinity;
  let high = -Infinity;
  for (const line of lines) for (const [, elevation] of line) {
    low = Math.min(low, elevation);
    high = Math.max(high, elevation);
  }
  const range = Math.max(high - low, 1);
  return <figure className="ah-elevation">
    <figcaption>Profil de altitudine · {number.format(low)}–{number.format(high)} m</figcaption>
    <svg viewBox="0 0 480 100" role="img" aria-label={"Altitudine în funcție de distanță, " + kilometers(distance)}>
      <path d="M8 12V85H472" fill="none" stroke="#748087"/>
      {lines.map((line, index) => <polyline key={index} fill="none" stroke="#ec2733" strokeWidth="2"
        points={line.map(([km, altitude]) => (8 + 464 * km / distance) + "," + (80 - 66 * (altitude - low) / range)).join(" ")}/>)}
    </svg>
  </figure>;
}

export function RouteOverview({ item }: { item: PublicAdventureRecord }) {
  const d = item.details;
  const planned = item.editorialConcept;
  const value = (field: string) => typeof d[field] === "string" ? d[field] as string : "";
  const length = typeof d.distanceMeters === "number" ? kilometers(d.distanceMeters) : estimate(d.planningDistanceMeters, kilometers);
  const duration = typeof d.durationMinutes === "number" ? minutes(d.durationMinutes) : estimate(d.planningDurationMinutes, minutes);
  const discipline = (item.disciplines ?? []).map(entry => disciplines[entry.discipline.toLowerCase()] ?? entry.discipline).join(", ") || value("activity");
  const facts = [
    { label: "Distanță", value: length, Icon: Route },
    { label: "Urcare cumulată", value: typeof d.elevationGainMeters === "number" ? number.format(d.elevationGainMeters) + " m" : undefined, Icon: TrendingUp },
    { label: "Durată", value: duration, Icon: Clock3 },
    { label: "Altitudine maximă", value: typeof d.maximumElevationMeters === "number" ? number.format(d.maximumElevationMeters) + " m" : undefined, Icon: Mountain },
    { label: "Disciplină", value: discipline, Icon: Bike },
    { label: "Tip de traseu", value: routeTypes[value("type")], Icon: Map },
  ].filter(fact => fact.value);

  const terrain = list(d.surfaces).map(surface => surfaces[surface] ?? surface).join(", ");
  const physical = levels[value("difficulty")] ?? value("difficulty");
  const technical = levels[value("technicalDifficulty")] ?? value("technicalDifficulty");
  const seasons = list(d.seasons).join(", ");
  const linked = item.linkedDestinations ?? [];
  const position = item.position ?? linked.find(destination => destination.position)?.position;
  const mapHref = "/adventure-map?traseu=" + encodeURIComponent(item.slug);
  const mapMarkers = linked.flatMap((destination, index) => destination.position ? [{
    id: destination.id, title: destination.title, number: index + 1, href: detailHref("destination", destination.slug),
    point: [destination.position.longitude, destination.position.latitude],
  }] : []);
  if (!mapMarkers.length && position) mapMarkers.push({
    id: item.id, title: item.title, number: 1, href: mapHref, point: [position.longitude, position.latitude],
  });
  const stages = Array.isArray(d.stages) ? d.stages.filter((stage): stage is { title: string; description: string } =>
    !!stage && typeof stage === "object" && typeof stage.title === "string" && typeof stage.description === "string") : [];

  return <>
    <section className="ah-panel ah-route-overview">
      <h2>{planned ? "Ideea de tură" : "Traseul pe scurt"}</h2>
      {planned && <p>Propunere de itinerariu pentru planificare. Alege punctul de plecare și verifică accesul înainte de tură.</p>}
      {facts.length > 0 && <dl className="ah-facts">{facts.map(({ label, value, Icon }) => <div key={label}>
        <dt><Icon aria-hidden="true"/> {label}</dt><dd>{value}</dd>
      </div>)}</dl>}
      {planned && (d.planningDistanceMeters != null || d.planningDurationMinutes != null) &&
        <p className="ah-route-caption">Distanțele și duratele marcate sunt intervale orientative pentru planificare.</p>}
    </section>
    {(item.geometry || mapMarkers.length > 0 || terrain || physical || technical || seasons) && <div className="ah-feature ah-route-feature">
      {(item.geometry || mapMarkers.length > 0) && <section className="ah-panel ah-map" id="harta-traseului">
        <h2>{item.geometry ? "Harta traseului" : "Unde are loc tura"}</h2>
        {item.geometry ? <>
          <AdventureTrack segments={item.geometry.coordinates} label={"Geometria traseului " + item.title} colour="#ec2733"/>
          {item.elevationProfile && <ElevationProfile lines={item.elevationProfile}/>}
        </> : <>
          <CollectionMap rows={mapMarkers} relief="/assets/editorial/relief-ro.webp" details variant="adventure" label="Destinațiile propunerii de tură"/>
          <p className="ah-route-caption">Marcajele arată destinațiile asociate propunerii.</p>
        </>}
        <div className="ah-actions">
          <Link className="ah-button" href={mapHref}><MapPin aria-hidden="true"/> Adventure Map</Link>
          {item.geometry && item.gpxMediaId && !planned && <a className="ah-button ah-primary" href={"/adventure-media/" + item.gpxMediaId}>
            <ArrowDownToLine aria-hidden="true"/> Descarcă traseul GPX
          </a>}
        </div>
      </section>}
      {(terrain || physical || technical || seasons) && <section className="ah-panel ah-route-terrain">
        <h2>Teren și dificultate</h2>
        <dl className="ah-facts">
          {terrain && <div><dt>Suprafață</dt><dd>{terrain}</dd></div>}
          {physical && <div><dt>Efort fizic</dt><dd>{physical}</dd></div>}
          {technical && <div><dt>Dificultate tehnică</dt><dd>{technical}</dd></div>}
          {seasons && <div><dt>Perioadă sugerată</dt><dd>{seasons}</dd></div>}
        </dl>
        {value("assessmentSource") && <p className="ah-route-caption">{value("assessmentSource")}</p>}
      </section>}
    </div>}
    {stages.length > 0 && <section className="ah-section">
      <div className="ah-heading"><h2>{planned ? "Etape propuse" : "Etapele traseului"}</h2></div>
      <ol className="ah-route-stages">{stages.map((stage, index) => <li className="ah-panel" key={index}>
        <h3>{stage.title}</h3><p>{stage.description}</p>
      </li>)}</ol>
    </section>}
    {!planned && item.geometry && <section className="ah-panel">
      <h2>Acces și restricții</h2>
      <p>Verificarea se aplică versiunii publicate a traseului. Verifică vremea și restricțiile locale înainte de plecare.</p>
    </section>}
  </>;
}

export async function AdventurePreparation({ item }: { item: PublicAdventureRecord }) {
  const tips = await findPublishedDailyTips(new Set(item.dailyTipIds ?? []));
  const universe = item.universes[0];
  return <section className="ah-section">
    <div className="ah-heading"><h2>Pregătește echipamentul</h2></div>
    <div className="ah-grid ah-grid-two">
      <div className="ah-panel ah-promo ah-route-kit" data-universe={universe}>
        <h3>Build Your Kit</h3>
        <Link className="ah-button ah-primary" href={kitHref({ univers: universe, sursa: "adventure_hub" })}>
          Configurează echipamentul <ArrowRight aria-hidden="true"/>
        </Link>
      </div>
      {[...tips.values()].map(tip => <article key={tip.id} className="ah-panel">
        <h3>{tip.headline}</h3><p>{tip.content}</p><Link className="ah-button" href={neaGicaArchive}>Sfaturi de la Nea Gică <ArrowRight aria-hidden="true"/></Link>
      </article>)}
    </div>
  </section>;
}

export function AdventureGuides({ item }: { item: PublicAdventureRecord }) {
  if (!item.guides?.length) return null;
  return <section className="ah-section">
    <div className="ah-heading"><h2>Ghiduri pentru tură</h2></div>
    <div className="ah-grid ah-grid-three">
      {item.guides.map(guide => <Link className="ah-card" key={guide.id} href={detailHref("article", guide.slug)}>
        {guide.hero && <div className="ah-cover" style={{backgroundImage: `url(${JSON.stringify(guide.hero.href)})`}}/>}
        <div className="ah-card-body"><h3>{guide.title}</h3><p>{guide.summary}</p>
          <span className="ah-card-link"><Clock3 aria-hidden="true"/> {guide.minutes} min citire <ArrowRight aria-hidden="true"/></span>
        </div>
      </Link>)}
    </div>
  </section>;
}
