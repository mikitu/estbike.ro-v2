import Link from "next/link";
import { ArrowRight, ArrowUp, CalendarDays, ChartNoAxesColumnIncreasing, Clock3, Route } from "lucide-react";
import type { PublicAdventureDiscovery, PublicAdventureDiscoveryItem } from "../../../../packages/api-client/adventure";
import { detailHref, mediaHref } from "../../lib/adventure-hub";
import { Photo } from "../visuals";
import { RouteBookmark } from "./route-feature-controls";

type Discipline = NonNullable<PublicAdventureDiscovery["composition"]>["navigation"][number];
const decimal = new Intl.NumberFormat("ro-RO", { maximumFractionDigits: 1 });
const integer = new Intl.NumberFormat("ro-RO");

export function numeric(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function duration(value: number) {
  const hours = Math.floor(value / 60), minutes = Math.round(value % 60);
  if (hours && minutes) return `${hours} h ${minutes} min`;
  return hours ? `${hours} h` : `${minutes} min`;
}

function timeLabel(value: number) {
  return value === 1440 ? "1 zi" : value > 1440 && value % 1440 === 0 ? `${value / 1440} zile` : duration(value);
}

function routeDimension(actual: unknown, planning: unknown, format: (value: number) => string, concept: boolean) {
  if (concept && planning && typeof planning === "object" && "min" in planning && "max" in planning) {
    const low = numeric(planning.min), high = numeric(planning.max);
    if (low !== undefined && high !== undefined) return `≈ ${low === high ? format(high) : format(low) + " – " + format(high)}`;
  }
  const value = numeric(actual);
  return value === undefined ? undefined : (concept ? "≈ " : "") + format(value);
}

export function DiscoveryMetrics({ item }: { item: RouteCardItem }) {
  const details = item.details;
  const concept = item.editorialConcept;
  const distance = routeDimension(details.distanceMeters, details.planningDistanceMeters, value => decimal.format(value / 1000) + " km", concept);
  const gain = routeDimension(details.elevationGainMeters, null, value => integer.format(value) + " m", concept);
  const time = routeDimension(details.durationMinutes, details.planningDurationMinutes, timeLabel, concept);
  if (!distance && !gain && !time) return null;
  return <ul className="ad-discovery-metrics" aria-label={concept ? "Estimări pentru planificare" : "Date despre tură"}>
    {distance && <li><Route aria-hidden="true" /><span className="sr-only">Distanță </span>{distance}</li>}
    {gain && <li><ArrowUp aria-hidden="true" /><span className="sr-only">Urcare cumulată </span>{gain}</li>}
    {time && <li>{item.kind === "experience" ? <CalendarDays aria-hidden="true" /> : <Clock3 aria-hidden="true" />}<span className="sr-only">Durată </span>{time}</li>}
  </ul>;
}

function difficultyTone(difficulty: string) {
  const code = difficulty.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  if (/greu|dificil|hard|expert/.test(code)) return "hard";
  if (/mediu|moderate|intermediar/.test(code)) return "medium";
  if (/usor|easy/.test(code)) return "easy";
}

function discoveryTag(item: RouteCardItem, navigation: Discipline[]) {
  if (item.kind === "experience") return { title: "Experiență", tone: "purple" };
  const discipline = navigation.find(entry => entry.filter === "discipline"
    && item.disciplines.some(value => value.toLowerCase() === entry.value?.toLowerCase()));
  const electric = item.details.electricSuitability === true && navigation.find(entry => entry.filter === "electric");
  if (discipline) return { title: discipline.title, tone: discipline.icon === "gravel" || discipline.slug === "gravel" ? "blue" : undefined };
  if (electric) return { title: electric.title, tone: "pink" };
  return item.disciplines[0] ? { title: item.disciplines[0] } : undefined;
}

type RouteCardItem = Pick<PublicAdventureDiscoveryItem, "id" | "kind" | "slug" | "title" | "summary" | "details" | "hero" | "isDemo" | "editorialConcept">
  & { disciplines: readonly string[] };

export function AdventureRouteCard({ item, navigation = [], variant, href: directHref, image }: {
  item: RouteCardItem; navigation?: Discipline[]; variant?: "destination"; href?: string; image?: string;
}) {
  const href = directHref ?? detailHref(item.kind, item.slug);
  const tag = discoveryTag(item, navigation);
  const difficulty = typeof item.details.difficulty === "string" ? item.details.difficulty : undefined;
  if (variant === "destination") {
    const details = item.details;
    const distance = routeDimension(details.distanceMeters, details.planningDistanceMeters,
      value => decimal.format(value / 1000) + " km", item.editorialConcept);
    const gain = routeDimension(details.elevationGainMeters, null, value => integer.format(value) + " m", item.editorialConcept);
    return <article className="ad-discovery-card ad-destination-card">
      {image && <div className="ad-discovery-card-media">
        <Photo src={image} alt={item.hero?.alt ?? ""} sizes="(max-width: 570px) 92vw, 32vw"/>
        {tag && <span className="ad-discovery-chip" data-tone={tag.tone}>{tag.title}</span>}
      </div>}
      <div className="ad-discovery-card-body">
        <h3><Link href={href}>{item.title}</Link></h3>
        <div className="ad-discovery-card-foot">
          <ul className="ad-discovery-metrics">
            {!image && tag && <li>{tag.title}</li>}
            {distance && <li><Route aria-hidden="true"/><span className="sr-only">Distanță </span>{distance}</li>}
            {gain && <li><ArrowUp aria-hidden="true"/><span className="sr-only">Urcare cumulată </span>{gain}</li>}
            {difficulty && <li className="ad-discovery-difficulty" data-tone={difficultyTone(difficulty)}>
              <ChartNoAxesColumnIncreasing aria-hidden="true"/><span className="sr-only">Dificultate </span>{difficulty}</li>}
          </ul>
          <Link className="ad-discovery-action ad-discovery-primary ad-discovery-square" href={href} aria-label={`Vezi detaliile pentru ${item.title}`}>
            <ArrowRight aria-hidden="true"/>
          </Link>
        </div>
      </div>
    </article>;
  }
  return <article className="ad-discovery-card">
    <div className="ad-discovery-card-media">
      {item.hero && <Photo src={mediaHref(item.hero)} alt={item.hero.alt ?? ""} sizes="(max-width: 480px) 92vw, (max-width: 695px) 46vw, 32vw" />}
      {tag && <span className="ad-discovery-chip" data-tone={tag.tone}>{tag.title}</span>}
    </div>
    <div className="ad-discovery-card-body">
      <h3><Link href={href}>{item.title}</Link></h3>
      <p className="ad-discovery-card-summary">{item.summary}</p>
      <DiscoveryMetrics item={item} />
      <div className="ad-discovery-card-foot">
        <div className="ad-discovery-card-labels">
          {difficulty && <span className="ad-discovery-difficulty" data-tone={difficultyTone(difficulty)} title="Efort fizic"><ChartNoAxesColumnIncreasing aria-hidden="true" />{difficulty}</span>}
          {item.editorialConcept && <span className="ad-discovery-concept">Idee de tură</span>}
        </div>
        <div className="route-bookmark-actions">
          {item.kind === "route" && !item.isDemo && <RouteBookmark id={item.id} className="ad-discovery-action" title={item.title}/>}
        <Link className="ad-discovery-action ad-discovery-primary ad-discovery-square" href={href} aria-label={`Vezi detaliile pentru ${item.title}`}>
          <ArrowRight aria-hidden="true" />
        </Link>
        </div>
      </div>
    </div>
  </article>;
}
