import Link from "next/link";
import { Clock3, Gauge, Info, MapPin, Route, Waves } from "lucide-react";
import { routeDetailSlug, type AdventureRoute } from "../lib/adventure-routes";
import { adventureRead, browseHref, detailHref, localAdventurePreview, mediaHref } from "../lib/adventure-hub";
import type { UniverseId } from "../lib/adventure";
import { discover } from "../lib/home";
import type { LandingLink } from "../lib/universe-landing";
import { ArrowLink, Photo } from "./visuals";

function gpxLabel(route: AdventureRoute) {
  if (route.gpx.status === "unavailable") return null;
  if (route.publicationStatus === "published" && route.gpx.status === "published") return "GPX";
  if (route.offRoad?.access === "unverified" || route.winter?.access === "unverified" || route.marine?.access === "unverified") return "GPX nepublicat";
  return "GPX în pregătire";
}

export async function UniverseRoutes({ universe, title, items, browse, note = "Imagini ilustrative" }: {
  universe: UniverseId;
  title: string;
  items: readonly AdventureRoute[];
  browse: LandingLink;
  note?: string;
}) {
  const demo = localAdventurePreview();
  const discovery = universe === "velo" ? await adventureRead(client => client.discovery({ universe, kind: "route", limit: 4 })) : undefined;
  const kind = universe === "marine" ? "destination" : "route";
  const records = demo && !discovery ? await adventureRead(client=>client.browse({kind,universe,limit:4,sort:"featured"})) : undefined;
  return (
    <section className="shell universe-routes" id="trasee" aria-labelledby="universe-routes-title">
      <div className="section-head">
        <h2 className="eyebrow" id="universe-routes-title">{title}</h2>
        <ArrowLink href={demo && !discovery ? browseHref({kind,universe}) : browse.href}>{browse.label}</ArrowLink>
      </div>
      <ul className="universe-route-grid" aria-describedby={discovery ? undefined : "route-note"}>
        {discovery ? discovery.data?.items.map(item => <li key={item.id}>
          <Link className="universe-route-card" href={detailHref("route", item.slug)}>
            {item.hero && <Photo src={mediaHref(item.hero)} alt={item.hero.alt ?? ""} sizes="(max-width: 640px) 45vw, 24vw" />}
            <div className="universe-route-copy">
              <h3><MapPin aria-hidden="true" />{item.title}</h3>
              <ul className="universe-route-facts">
                {item.editorialConcept && <li><Info aria-hidden="true" />Idee de tură</li>}
                {item.region && <li>{item.region}</li>}
              </ul>
            </div>
          </Link>
        </li>) : demo ? records?.data?.items.map(item=><li key={item.id}>
          <Link className="universe-route-card" href={detailHref(item.kind,item.slug)}>
            {item.hero&&<Photo src={mediaHref(item.hero)} alt={item.hero.alt??""} sizes="(max-width: 640px) 45vw, 24vw"/>}
            <div className="universe-route-copy"><h3><MapPin aria-hidden="true"/>{item.title}</h3>
              <ul className="universe-route-facts"><li><Info aria-hidden="true"/>Fișă demonstrativă</li></ul>
            </div>
          </Link>
        </li>) : items.map((route) => {
          const label = gpxLabel(route);
          return (
            <li key={route.slug}>
              <Link className="universe-route-card" href={discover(routeDetailSlug(route.slug))}>
                <Photo file={route.image} alt={route.imageAlt} sizes="(max-width: 640px) 45vw, (max-width: 850px) 47vw, 24vw" />
                <div className="universe-route-copy">
                  <h3><MapPin aria-hidden="true" />{route.title}</h3>
                  <ul className="universe-route-facts">
                    {route.marine ? <>
                      <li><Waves aria-hidden="true" />{route.marine.waterBody}</li>
                      <li><Info aria-hidden="true" />{route.marine.access === "verified" ? "Acces verificat" : "Acces neverificat"}</li>
                    </> : route.publicationStatus === "published" ? <>
                      <li><Clock3 aria-hidden="true" />{route.distanceKm} km</li>
                      <li><Gauge aria-hidden="true" />{route.difficulty}</li>
                    </> : <li><Info aria-hidden="true" />Concept editorial</li>}
                    {label && <li className="route-gpx"><Route aria-hidden="true" />{label}</li>}
                  </ul>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      {!discovery && <p className="route-note" id="route-note">{note}</p>}
    </section>
  );
}
