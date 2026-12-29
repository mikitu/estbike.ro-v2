import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  ArrowRight,
  Bike,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CheckSquare,
  Clock3,
  Compass,
  Info,
  Leaf,
  MapPin,
  Route,
  Tent,
  Users,
} from "lucide-react";
import type { operations } from "../../../../packages/contracts/api";
import type { PublicAdventureRecord as RecordItem } from "../../../../packages/api-client/adventure";
import { adventureRead, adventureUniverseNames, browseHref, detailHref, mediaHref } from "../../lib/adventure-hub";
import { contextualMarkers, mapEntryHref } from "../../lib/adventure-map";
import { findPublishedDailyTips, neaGicaPortrait } from "../../lib/nea-gica";
import { resolveRouteKit } from "../../lib/kit/route-kit";
import { PhotoGallery } from "../editorial/controls";
import { RideShare } from "./ride-controls";
import { RouteBookmark, RouteMapZoom } from "./route-feature-controls";
import { CollectionMap, type MapMarker } from "./collection";
import { experiencePlanning } from "./experience-planning";
import { RouteMapAttribution } from "./route-region-map";
import { minutes, kilometers, routeTypes } from "./route-detail";
import "./experience-feature.css";

type Write = operations["createAdventureRecord"]["requestBody"]["content"]["application/json"];
type Details = Extract<Write, { kind: "experience" }>["details"];
const seasonLabels: Record<string, string> = {
  primavara: "Primăvară", vara: "Vară", toamna: "Toamnă", iarna: "Iarnă",
};
// Relations arrive alphabetically from the public API. Preserve the approved
// three-card selection when another experience adds a reciprocal relation.
const recommendationOrder: Record<string, string[]> = {
  "descopera-mtb-ul-in-bucovina": ["o-zi-de-gravel-in-apuseni", "tura-cu-cortul-retezat", "bikepacking-prin-transilvania"],
  "tura-cu-cortul-retezat": ["bikepacking-prin-transilvania", "descopera-mtb-ul-in-bucovina", "weekend-pe-bicicleta-in-dobrogea"],
  "bikepacking-prin-transilvania": ["tura-cu-cortul-retezat", "o-zi-de-gravel-in-apuseni", "weekend-pe-bicicleta-in-dobrogea"],
  "o-zi-de-gravel-in-apuseni": ["bikepacking-prin-transilvania", "tura-cu-cortul-retezat"],
};
function duration(n?: number) {
  return !n ? undefined : n === 1440 ? "1 zi" : n % 1440 === 0 ? n / 1440 + " zile" : minutes(n);
}
function Photo({ src, alt = "" }: { src: string; alt?: string }) {
  return <Image unoptimized src={src} alt={alt} width={700} height={400} />;
}
export function AdventureExperienceCard({ item }: { item: RecordItem }) {
  const d = item.details as Details;
  return (
    <Link className="xp-card" href={detailHref(item.kind, item.slug)}>
      {item.hero && <Photo src={mediaHref(item.hero)} />}
      <strong>{item.title}</strong>
      <small>
        {item.kind === "destination"
          ? item.summary
          : [duration(d.durationMinutes), item.disciplines?.[0]?.discipline, item.kind === "route" ? routeTypes[d.type ?? ""] : d.type].filter(Boolean).join(" · ")}
        <ArrowRight />
      </small>
    </Link>
  );
}
export async function ExperienceFeature({ item, children }: { item: RecordItem; children: ReactNode }) {
  const d = item.details as Details;
  const u = item.universes[0];
  const discipline = item.disciplines?.find((entry) => entry.universe === u)?.discipline;
  const kit = (u && resolveRouteKit(u, d.activity ?? "")) || (u && resolveRouteKit(u, discipline ?? ""));
  const coverId = item.slug === "descopera-mtb-ul-in-bucovina"
    ? "f6bb13b0-d87a-58dd-876f-01323b5726b2" : "478a8164-c419-574b-855f-95cdf749c693";
  const cover = item.media.find(m => m.id === coverId) ?? item.hero;
  const hero = cover && mediaHref(cover);
  const photos = item.media
    .filter(
      (m, index, all) =>
        m.role === "gallery" &&
        mediaHref(m) !== hero &&
        all.findIndex((other) => mediaHref(other) === mediaHref(m)) === index,
    )
    .map((m) => ({
      id: m.id,
      src: mediaHref(m),
      alt: m.alt ?? item.title,
      caption: [m.caption, m.credit].filter(Boolean).join(" · "),
    }));
  const photo = (id?: string) => photos.find((m) => m.id === id);
  const feature = photo(d.featuredMediaId) ?? photos[0];
  const used = new Set([feature?.id,d.kitMediaId,...(d.itinerary??[]).map(day=>day.mediaId)]);
  const gallery = [...photos.filter(p=>!used.has(p.id)),...photos.filter(p=>used.has(p.id))];
  const equipment = photo(d.kitMediaId) ?? kit?.photo;
  const video = item.media.find((m) => m.role === "video" && m.reference);
  const blocks = (type: string) =>
    item.blocks
      .filter((b) => b.type === type)
      .flatMap((b) => b.text.split("\n"))
      .filter(Boolean);
  const facts = [
    {
      label: "Durată propusă",
      value: [
        d.itinerary?.length === 1 && !d.nights ? "1 zi" : duration(d.durationMinutes),
        d.nights ? (d.nights === 1 ? "(1 noapte)" : "(" + d.nights + " nopți)") : null,
      ]
        .filter(Boolean)
        .join(" "),
      Icon: CalendarDays,
    },
    {
      label: "Nivel",
      value: [d.difficulty, d.technicalDifficulty].filter(Boolean).join(" / ") || d.participationLevel,
      Icon: ChartNoAxesColumnIncreasing,
    },
    {
      label: "Tip activitate",
      value: [...new Set([...(item.disciplines ?? []).map((x) => x.discipline), d.activity].filter(Boolean))].join(
        " / ",
      ),
      Icon: u === "velo" ? Bike : Compass,
    },
    { label: "Tip experiență", value: d.type, Icon: Route },
    { label: "Potrivit pentru", value: d.audience, Icon: Users },
    {
      label: "Perioadă recomandată",
      value: d.seasons?.map((s) => seasonLabels[s] ?? s).join(" – "),
      Icon: Leaf,
    },
  ].filter((x) => x.value);
  const [tips, records] = await Promise.all([
    findPublishedDailyTips(new Set(item.dailyTipIds)),
    Promise.all(
      item.related
        .filter((l) => ["destination", "route", "experience"].includes(l.kind))
        .map((l) => adventureRead((c) => c.detail(l.kind, l.slug))),
    ),
  ]);
  const related = records.flatMap((r) => (r.data && !r.data.isDemo ? [r.data] : []));
  const order = recommendationOrder[item.slug] ?? [];
  const rank = (slug: string) => order.includes(slug) ? order.indexOf(slug) : order.length;
  const similar = related.filter((r) => r.kind === "experience")
    .sort((a, b) => rank(a.slug) - rank(b.slug))
    .slice(0, order.length === 3 ? 3 : undefined);
  const places = related.filter((r) => r.kind !== "experience");
  const tip =
    tips.values().next().value ??
    (process.env.NODE_ENV === "development"
      ? (item as RecordItem & { previewTip?: { content: string } }).previewTip
      : undefined);
  const map = mapEntryHref("experience", item.slug);
  const allMarkers: MapMarker[] = contextualMarkers(item).flatMap(({ id, title, position, pointIndex }, i) =>
    position
      ? [
          {
            id,
            title,
            number: i + 1,
            href: mapEntryHref("experience", item.slug, pointIndex ? String(pointIndex) : id),
            point: [position.longitude, position.latitude],
          },
        ]
      : [],
  );
  for (const r of places)
    if (
      r.kind === "route" &&
      item.linkedRouteIds?.includes(r.id) &&
      r.geometry &&
      !r.editorialConcept &&
      r.geometry.coordinates[0]?.[0]
    )
      allMarkers.push({
        id: r.id,
        title: r.title,
        href: detailHref("route", r.slug),
        number: allMarkers.length + 1,
        point: r.geometry.coordinates[0][0],
        route: { geometry: r.geometry },
      });
  const plan = allMarkers.some(m => m.route) ? undefined : experiencePlanning(item);
  const markers = plan?.pointsOnly ? allMarkers.filter(m => m.id.startsWith(item.id + ":point:")) : allMarkers;
  const days = d.itinerary ?? [];
  const singleDay = days.length === 1 && !d.nights;
  const info = [...blocks("practical"), ...blocks("safety")];
  const intro = [...blocks("introduction"), ...blocks("expectations")];
  const equipmentText = blocks("equipment");
  const overview = u === "velo" ? "/descopera/trasee-velo" : browseHref({ universe: u, kind: "experience" });
  return (
    <main className="xp" id="continut" data-single-day={singleDay || undefined}>
      <div className="xp-hero">
        {hero && (
          <div
            className={cover !== item.hero ? "xp-scene xp-cover-gravel" : item.hero?.illustrative ? "xp-scene xp-illustration" : "xp-scene"}
            style={{ backgroundImage: "url(" + JSON.stringify(hero) + ")",
              backgroundPositionY: item.hero?.id === "b31c7171-3042-5129-8c74-7414564cac59" ? "20%" : undefined }}
          />
        )}
        <div className="xp-wrap">
          <nav aria-label="Navigare">
            <Link href="/adventure-hub">Adventure Hub</Link> › <Link href={browseHref()}>Trasee & experiențe</Link> ›{" "}
            <Link href={overview}>Universul {adventureUniverseNames[u]}</Link> › {item.title}
          </nav>
          <div className="xp-copy">
            <b>
              {item.editorialConcept
                ? "Propunere de experiență"
                : item.organiser
                  ? "Experiență organizată"
                  : "Experiență"}
            </b>
            <h1>{item.title}</h1>
            <p>{item.summary}</p>
          </div>
          <div className="xp-actions">
            {!!markers.length && (
              <Link href={map}>
                <MapPin />
                Vezi pe hartă
              </Link>
            )}
            <RouteBookmark id={item.id} experience />
            <RideShare title={item.title} href={detailHref(item.kind, item.slug)} manualLabel="Link către experiență" />
          </div>
        </div>
      </div>
      <div className="xp-wrap xp-body">
        {!!facts.length && (
          <div className="xp-facts">
            {facts.map(({ label, value, Icon }) => (
              <div key={label}>
                <Icon />
                <div>
                  <strong>{label}</strong>
                  {value}
                </div>
              </div>
            ))}
          </div>
        )}
        {(intro.length > 0 || feature || blocks("highlights").length > 0) && (
          <section className="xp-intro">
            <div>
              <h2>Despre experiență</h2>
              {intro.map((t, i) => (
                <p key={i}>{t}</p>
              ))}
              {blocks("highlights").map((t) => (
                <div className="xp-line" key={t}>
                  <CheckSquare />
                  {t}
                </div>
              ))}
            </div>
            {feature && <PhotoGallery variant="feature" photos={[feature, ...photos.filter((p) => p !== feature)]} />}
          </section>
        )}
        {video?.reference && <a href={video.reference}>{video.caption ?? "Vezi materialul video"} ↗</a>}
        {(days.length > 0 || markers.length > 0 || d.schedule) && (
          <section className="xp-trip">
            {(days.length > 0 || d.schedule) && (
              <div>
                <h2>Itinerar propus</h2>
                {!days.length && <p>{d.schedule}</p>}
                {days.map((day, i) => {
                  const image = photo(day.mediaId);
                  return (
                    <article key={i}>
                      {image && <Photo src={image.src} alt={image.alt} />}
                      <div>
                        <h3>
                          Ziua {i + 1} – {day.title}
                        </h3>
                        <small>
                          <Route />
                          {day.start === day.finish ? day.start : [day.start, day.finish].filter(Boolean).join(" → ")}
                          {day.distanceMeters && " · " + kilometers(day.distanceMeters)}
                          {day.elevationGainMeters != null && " · +" + day.elevationGainMeters + " m"}
                          {day.durationMinutes && " · ≈ " + minutes(day.durationMinutes)}
                        </small>
                        <p>{day.description}</p>
                        {day.stages?.length || day.accommodation || day.preparation ? (
                          <details>
                            <summary>{singleDay ? <>Vezi detaliile traseului <ArrowRight size={16} /></> : "Detalii și opriri"}</summary>
                            {day.evidence && <a href={day.evidence} target="_blank" rel="noopener noreferrer">Sursa măsurătorii ↗</a>}
                            {day.evidence?.startsWith("https://www.openstreetmap.org/") && <a href="https://www.openstreetmap.org/copyright"> © OpenStreetMap contributors · ODbL</a>}
                            {(plan?.circuit || day.stages?.some(
                              (s) => s.routeId && markers.some((m) => m.route && m.id === s.routeId),
                            )) && <Link href={map + "&zi=" + (i + 1)}>Vezi etapa pe hartă ↗</Link>}
                            {day.stages?.map((s, j) => (
                              <p key={j}>
                                {[s.title, s.activity, s.transport, s.description].filter(Boolean).join(" · ")}
                                {[s.routeId, s.destinationId].map((id) => {
                                  const record = places.find((r) => r.id === id);
                                  return (
                                    record && (
                                      <Link key={id} href={detailHref(record.kind, record.slug)}>
                                        {" "}
                                        ↗ {record.title}
                                      </Link>
                                    )
                                  );
                                })}
                              </p>
                            ))}
                            {day.accommodation && <p>{day.accommodation}</p>}
                            {day.preparation && <p>{day.preparation}</p>}
                          </details>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
            {!!markers.length && (
              <div className="rf-map xp-map" data-experience={item.slug} data-circuit={plan?.circuit}>
                <RouteMapZoom>
                  <div className="rf-map-image">
                    <CollectionMap variant="route" rows={markers} tracks planningSegments={plan?.segments} planningRelief={plan?.relief} label={item.title} />
                  </div>
                </RouteMapZoom>
                {plan && <span className="xp-plan" title={plan.note}>Itinerar orientativ</span>}
                <RouteMapAttribution markers={markers} tracks planningSegments={plan?.segments} planningRelief={plan?.relief} />
                <Link href={map}>
                  <MapPin />
                  Deschide în hartă
                </Link>
              </div>
            )}
          </section>
        )}
        <section className="xp-panels">
          {(kit || equipmentText.length > 0) && (
            <div
              className="xp-kit"
              style={
                equipment
                  ? {
                      backgroundImage:
                        "linear-gradient(#060c0f 9%,transparent 45%,#060c0f88),url(" +
                        JSON.stringify(equipment.src) +
                        ")",
                    }
                  : undefined
              }
            >
              <h2>Pregătește echipamentul</h2>
              {!!equipmentText.length && (
                <details open={!equipment}>
                  <summary>Ce iei cu tine</summary>
                  {equipmentText.join(" ")}
                </details>
              )}
              {kit && (
                <Link href={kit.href}>
                  Build Your Kit – {kit.label}
                  <ArrowRight />
                </Link>
              )}
            </div>
          )}
          {tip && (
            <div>
              <h2>Sfaturile lui Nea Gică</h2>
              <div className="xp-tip">
                <Photo src={neaGicaPortrait} alt="Nea Gică" />
                <p>
                  „{tip.content}”<em>Nea Gică</em>
                </p>
              </div>
            </div>
          )}
          {!!info.length && (
            <div>
              <h2>Acces și informații utile</h2>
              {info.map((t, i) => {
                const Icon = [MapPin, Tent, Info, Route][i] ?? Info;
                return (
                  <div key={i} className="xp-line">
                    <Icon />
                    {t}
                  </div>
                );
              })}
            </div>
          )}
        </section>
        {photos.length > 0 && (
          <section className="xp-gallery">
            <h2>Galerie foto</h2>
            <PhotoGallery variant="experience" photos={gallery} />
          </section>
        )}
        {children}
        {!!places.length && (
          <section>
            <h2>Destinații și trasee asociate</h2>
            <div className="xp-cards">
              {places.map((r) => (
                <AdventureExperienceCard item={r} key={r.id} />
              ))}
            </div>
          </section>
        )}
        <div className="xp-bottom">
          {!!similar.length && (
            <section>
              <h2>Experiențe similare</h2>
              <div className="xp-cards">
                {similar.map((r) => (
                  <AdventureExperienceCard key={r.id} item={r} />
                ))}
              </div>
            </section>
          )}
          {!!item.guides?.length && (
            <section>
              <h2>Alte articole relevante</h2>
              <div className="xp-guides">
                {item.guides.map((g) => (
                  <Link key={g.id} href={detailHref("article", g.slug)}>
                    {g.hero && <Photo src={g.hero.href} />}
                    <div>
                      {g.title}
                      <small>
                        <Clock3 />
                        {g.minutes} min citire
                      </small>
                    </div>
                    <ArrowRight />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
        {blocks("faq").map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
    </main>
  );
}
