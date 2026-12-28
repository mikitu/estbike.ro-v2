import Link from "next/link";
import { ArrowRight, Bike, Camera, Footprints, MapPin, Mountain, Route, Snowflake, Waves } from "lucide-react";
import type { CSSProperties } from "react";
import type { PublicAdventureCard } from "../../../../packages/api-client/adventure";
import { adventureUniverseNames, detailHref, mediaHref } from "../../lib/adventure-hub";
import { Photo } from "../visuals";
import "./destination-index.css";

export const destinationUniverseIcons = { moto: Bike, velo: Bike, "atv-ssv": Mountain, snow: Snowflake, marine: Waves };

export type DestinationCardItem = Pick<PublicAdventureCard,
  "id" | "slug" | "title" | "summary" | "universes" | "details" | "hero"
> & { routeCount?: number; experienceCount?: number; photoCount?: number };

function amount(value: number, singular: string, plural: string) {
  return `${value.toLocaleString("ro-RO")} ${value === 1 ? singular : value >= 20 ? "de " + plural : plural}`;
}

export function DestinationCard({ item, href = detailHref("destination", item.slug), heading: Heading = "h2" }: {
  item: DestinationCardItem; href?: string; heading?: "h2" | "h3";
}) {
  const details = item.details;
  const region = typeof details.region === "string" ? details.region : undefined;
  const county = typeof details.county === "string" ? details.county : undefined;
  const regionIncludesCounty = county && region?.split(",").some(part =>
    part.trim().localeCompare(county, "ro", { sensitivity:"base" }) === 0,
  );
  const position = [region, regionIncludesCounty ? undefined : county].filter(Boolean);
  const focus = details.heroFocalPoint;
  const focalPoint = focus && typeof focus === "object" && "x" in focus && "y" in focus &&
    typeof focus.x === "number" && typeof focus.y === "number" ? `${focus.x}% ${focus.y}%` : undefined;
  const hiking = Array.isArray(details.activities) && details.activities.some(activity =>
    typeof activity === "string" && /drumeție|hiking/i.test(activity),
  );
  return <article className="adidx-card">
    {item.hero && <div className="adidx-card-media" style={{ "--adidx-focal": focalPoint } as CSSProperties}>
      <Photo src={mediaHref(item.hero)} alt={item.hero.alt ?? ""} sizes="(max-width: 570px) 94vw, (max-width: 900px) 47vw, 32vw"/>
      <span className="adidx-card-classification">Destinație</span>
      <ul className="adidx-card-activities" aria-label="Universuri și activități">
        {item.universes.map(universe => {
          const Icon = destinationUniverseIcons[universe];
          const label = adventureUniverseNames[universe];
          return <li key={universe} title={label}><Icon aria-hidden="true"/><span className="sr-only">{label}</span></li>;
        })}
        {hiking && <li title="Drumeție"><Footprints aria-hidden="true"/><span className="sr-only">Drumeție</span></li>}
      </ul>
    </div>}
    <div className="adidx-card-content">
      <Heading><Link href={href}>{item.title}</Link></Heading>
      {!!position.length && <p className="adidx-card-place"><MapPin aria-hidden="true"/>{position.join(" · ")}</p>}
      <p className="adidx-card-summary">{item.summary}</p>
      <div className="adidx-card-foot">
        {(item.routeCount !== undefined || item.experienceCount !== undefined || item.photoCount !== undefined)
          ? <ul aria-label="Conținut asociat">
          {item.routeCount !== undefined && <li><Route aria-hidden="true"/>{amount(item.routeCount, "traseu", "trasee")}</li>}
          {item.experienceCount !== undefined && <li><Mountain aria-hidden="true"/>{amount(item.experienceCount, "experiență", "experiențe")}</li>}
          {item.photoCount !== undefined && <li><Camera aria-hidden="true"/><span title="Fotografii în galerie">{amount(item.photoCount, "fotografie", "fotografii")}</span></li>}
        </ul> : null}
        <Link className="adidx-card-action" href={href} aria-label={`Explorează ${item.title}`}><ArrowRight aria-hidden="true"/></Link>
      </div>
    </div>
  </article>;
}
