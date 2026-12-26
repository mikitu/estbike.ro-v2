import { AdventureHub } from "../../../../components/editorial";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowRight, CalendarDays, MapPin, Mountain, Users } from "lucide-react";
import type { PublicAdventureRecord } from "../../../../../../packages/api-client/adventure";
import { AdventureEnquiryForm } from "../../../../components/adventure/enquiry";
import { RideShare } from "../../../../components/adventure/ride-controls";
import {
  EventCapacity, EventMeta, EventStatus, eventPhoto, RideCards, RideEmpty, RideHeading,
  RideHero, RideImage, RideUnavailable, fullCalendarHref,
} from "../../../../components/adventure/ride-together";
import { AdventureTrack } from "../../../../components/adventure/track";
import { adventureRead, detailHref, mediaHref, roDate } from "../../../../lib/adventure-hub";
import { editorialHref } from "../../../../lib/editorial/links";
import { kitHref } from "../../../../lib/kit/config";
import { asset, shop } from "../../../../lib/home";
import {
  dateRange, eventHref, localDay, readEvents, ridePath, uniqueEvents, upcomingEvents, type RideEvent, type RideQuery,
} from "../../../../lib/ride-together";
import { availabilityLabels, formatMoney, productHref, type ShopProduct } from "../../../../lib/shop/types";
import { sectionPayload, websitePage } from "../../../../lib/website-api";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<RideQuery> };
const load = cache((slug: string) => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) notFound();
  return adventureRead(client => client.event(slug));
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { data: item } = await load(slug);
  if (!item) return { title: "Ride Together", robots: { index: false, follow: false } };
  const image = item.hero ? mediaHref(item.hero) : undefined;
  return {
    title: item.seoTitle ?? item.title, description: item.seoDescription ?? item.summary,
    alternates: { canonical: ridePath + "/" + encodeURIComponent(item.slug) },
    ...(item.isDemo ? { robots: { index: false, follow: false } } : {}),
    openGraph: { title: item.title, description: item.summary, images: image ? [image] : undefined },
  };
}

export default async function RideEventPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { session: sessionId } = await searchParams;
  const itemResult = await load(slug);
  if (itemResult.missing) notFound();
  const item = itemResult.data;
  if (!item) return <RideUnavailable/>;
  const [result, future] = await Promise.all([
    readEvents({ experienceId: item.id, includeUndated: "true" }),
    readEvents({ from: localDay() }),
  ]);
  if (result.unavailable) return <RideUnavailable/>;
  const sessions = result.data ?? [];
  if (!sessions.length) notFound();
  const event = sessions.find(entry => entry.session?.id === sessionId)
    ?? upcomingEvents(sessions)[0] ?? sessions.at(-1)!;
  const next = uniqueEvents(upcomingEvents(future.data ?? []).filter(row => row.experienceId !== item.id));
  const editorial = new Set(item.related.filter(row => row.kind === "experience").map(row => row.slug));
  const score = (row: RideEvent) => Number(editorial.has(row.slug)) * 8
    + Number(!!event.destination && row.destination?.slug === event.destination.slug) * 4
    + Number(row.universes.some(universe => event.universes.includes(universe))) * 2
    + Number(!!event.eventType && row.eventType === event.eventType);
  const related = next.sort((left, right) => score(right) - score(left)).slice(0, 4);
  const equipment = item.blocks.filter(block => block.type === "equipment");
  const overview = item.blocks.filter(block => !["equipment", "practical", "safety"].includes(block.type));
  const practical = item.blocks.filter(block => block.type === "practical" || block.type === "safety");
  const fields = [
    ["Nivel", item.details.participationLevel],
    ["Durată", typeof item.details.durationMinutes === "number" ? item.details.durationMinutes + " min" : undefined],
    ["Vârstă minimă", item.details.minimumAge], ["Grup", event.session?.capacity ?? item.details.maximumParticipants],
    ["Întâlnire", event.meetingPoint], ["Eligibilitate", item.details.eligibility],
    ["Siguranță", item.details.safety], ["Condiții de anulare", item.details.cancellation],
    ...([["Echipament inclus", item.details.equipmentIncluded], ["Vehicul inclus", item.details.vehicleIncluded],
      ["Ghid inclus", item.details.guideIncluded]] as const).filter(([, value]) => value === true).map(([label]) => [label, "Da"]),
  ].filter(([, value]) => typeof value === "string" || typeof value === "number");
  const schedule = typeof item.details.schedule === "string" ? item.details.schedule : undefined;
  const route = item.related.find(row => row.kind === "route");
  const geometry = route && !item.isDemo ? (await adventureRead(client => client.detail("route", route.slug))).data?.geometry : undefined;
  const captchaKey = process.env.RECAPTCHA_SITE_KEY ?? process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
  const formMode = event.participation === "open" ? "participation" : event.participation === "interest" ? "interest" : undefined;
  return <main className="rt" id="continut">
    <RideHero kind="detail" image={eventPhoto(event)} title={item.title} summary={item.summary}
      eyebrow={<><span>Ride Together{event.eventType && " · " + event.eventType}</span>
        {item.isDemo && <span className="rt-demo">Previzualizare fictivă</span>}</>}/>
    <EventMeta event={event}/>
    <div className="shell rt-content">
      <div className="rt-detail-layout">
        <div className="rt-detail-main">
          <nav className="rt-section-nav" aria-label="Secțiuni eveniment">
            <Link href="#prezentare">Prezentare</Link>
            {schedule && <Link href="#itinerar">Itinerar</Link>}
            {(fields.length > 0 || practical.length > 0) && <Link href="#informatii-practice">Informații practice</Link>}
            <Link href="#echipament">Echipament</Link>
          </nav>
          <div className="rt-editorial-grid">
            <div>
              <section id="prezentare" className="rt-editorial">
                <p>{item.summary}</p>
                {overview.map((block, index) => <div key={index}>{block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p></div>)}
              </section>
              {schedule && <section className="rt-editorial" id="itinerar">
                <RideHeading title={item.isDemo ? "Itinerar demonstrativ" : "Program publicat"}/>
                <ol className="rt-itinerary">{schedule.split("\n").map(line => line.trim()).filter(Boolean).map((line, index) => {
                  const [, time, activity] = /^(\d{1,2}:\d{2})\s*[·–—-]\s*(.*)$/.exec(line) ?? [];
                  return <li key={index}>{time && <strong>{time}</strong>}<span>{activity ?? line}</span></li>;
                })}</ol>
              </section>}
              {sessions.length > 1 && <section className="rt-editorial">
                <RideHeading title="Datele experienței"/>
                <ul className="rt-session-list">{sessions.filter(row => row.session).map(row => <li key={row.id}>
                  <Link href={eventHref(row)} aria-current={row.id === event.id ? "true" : undefined}>
                    <span><CalendarDays aria-hidden="true"/>{dateRange(row.session!)}</span><EventStatus event={row}/>
                  </Link>
                </li>)}</ul>
              </section>}
            </div>
            <div className="rt-detail-context">
              {(event.location || route) && <section>
                <RideHeading title="Traseu & locație"/>
                <div className="site-panel rt-location">
                  {geometry ? <AdventureTrack segments={geometry.coordinates} label={"Geometria traseului " + route?.title} colour="#c21d23"/> :
                    <div className="rt-location-cover"><RideImage src={asset("editorial/adventure-map-preview.webp")} sizes="(max-width: 720px) 90vw, 30vw"/>
                      <MapPin aria-hidden="true"/><span>Imagine ilustrativă</span></div>}
                  <div className="rt-location-links">
                    {event.destination && <Link href={detailHref("destination", event.destination.slug)}><MapPin aria-hidden="true"/>{event.destination.title}<ArrowRight aria-hidden="true"/></Link>}
                    {route && !item.isDemo && <Link href={detailHref("route", route.slug)}><Mountain aria-hidden="true"/>{route.title}<ArrowRight aria-hidden="true"/></Link>}
                    <Link href={editorialHref("/adventure-map", { universe: event.universes[0] })}>Explorează în Adventure Map<ArrowRight aria-hidden="true"/></Link>
                  </div>
                </div>
              </section>}
              {item.organiser && <section className="site-panel rt-sidebar-panel rt-organiser">
                <RideHeading title="Despre organizator"/>
                <div><Users aria-hidden="true"/><div><strong>{item.organiser.name}</strong>{item.isDemo && <span className="rt-demo">Organizator demo</span>}
                  {item.organiser.description && <p>{item.organiser.description}</p>}
                  {item.organiser.contact && <p>{item.organiser.contact}</p>}
                  {item.organiser.website && <a href={item.organiser.website}>Site-ul organizatorului</a>}
                </div></div>
              </section>}
            </div>
          </div>
          <Equipment item={item} blocks={equipment}/>
          {formMode && captchaKey && <AdventureEnquiryForm key={event.id}
            context={{ kind: formMode, contentId: item.id }} sessions={event.session ? [event.session] : []}
            captchaKey={captchaKey} privacyHref={shop + "/politica-de-confidentialitate-gdpr"}/>}
        </div>
        <aside className="rt-sidebar" aria-label="Participare și informații practice">
          <section className="site-panel rt-sidebar-panel rt-participation">
            <div className="rt-participation-heading"><RideHeading title="Starea evenimentului"/><EventStatus event={event}/></div>
            <EventCapacity event={event} meter/>
            {event.participation === "open" && event.session && <p>{event.session.available} locuri disponibile</p>}
            {event.participation === "upcoming" && event.session?.opensAt &&
              <p>Înscrierile se deschid la {roDate(event.session.opensAt)}.</p>}
            {formMode && captchaKey && <Link className="site-action site-action-primary" href="#solicitare"><Users aria-hidden="true"/>
              {formMode === "interest" ? "Exprimă interesul" : "Solicită participarea"}<ArrowRight aria-hidden="true"/></Link>}
            {formMode && !captchaKey && <p>Formularul este temporar indisponibil.</p>}
            <RideShare title={item.title} href={eventHref(event)}/>
          </section>
          {(fields.length > 0 || practical.length > 0) && <section className="site-panel rt-sidebar-panel" id="informatii-practice">
            <RideHeading title="Informații practice"/>
            <dl className="rt-practical">{fields.map(([label, value]) => <div key={String(label)}><dt>{String(label)}</dt><dd>{String(value)}</dd></div>)}</dl>
            {practical.map((block, index) => <div className="rt-practical-note" key={index}>{block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p></div>)}
          </section>}
          <Link href="/adventure-club" className="site-panel rt-club-context"><Users aria-hidden="true"/><div>
            <h2 className="site-section-title">Adventure Club</h2><p>Descoperă comunitatea EST BIKE Adventure.</p>
          </div><ArrowRight aria-hidden="true"/></Link>
        </aside>
      </div>
      <section className="rt-section rt-related">
        <RideHeading title="Alte evenimente Ride Together" href={fullCalendarHref({ universe: event.universes[0] })}/>
        {related.length > 0 ? <RideCards events={related}/> : future.unavailable &&
          <RideEmpty retry>Evenimentele asociate sunt temporar indisponibile.</RideEmpty>}
      </section>
    </div>
    <AdventureHub relatedTo={item.id} title="Articole asociate"/>
  </main>;
}

async function Equipment({ item, blocks }: { item: PublicAdventureRecord; blocks: PublicAdventureRecord["blocks"] }) {
  const products = [...new Map(item.recommendations.filter(row => row.slug && ["product", "variant"].includes(row.target))
    .map(row => [row.slug!, row])).values()].slice(0, 4);
  const vehicles = item.recommendations.filter(row => ["vehicle", "configuration"].includes(row.target) && row.slug && row.manufacturerSlug);
  const cards = await Promise.all(products.map(async row => {
    const href = productHref(row.slug!);
    const remote = await websitePage(href);
    const product = sectionPayload<ShopProduct>(remote, "detail");
    if (remote?.data?.hiddenFromStorefront) return null;
    return <Link className="rt-gear-product site-panel" href={href} key={row.id}>
      {product?.primaryImage && <div className="rt-gear-image"><RideImage src={asset(product.primaryImage)} sizes="(max-width: 660px) 45vw, 14vw"/></div>}
      <div><h3>{product?.name ?? row.title}</h3>
        {product && !product.catalogueOnly && !item.isDemo && <><strong>{formatMoney(product.price)}</strong>
          <small>{availabilityLabels[product.availability]}</small></>}
        <span>Vezi în catalog <ArrowRight aria-hidden="true"/></span>
      </div>
    </Link>;
  }));
  return <section className="rt-section" id="echipament">
    <RideHeading title={cards.some(Boolean) || blocks.length || vehicles.length ? "Echipament recomandat" : "Pregătește-ți echipamentul"}/>
    {blocks.map((block, index) => <div className="rt-editorial" key={index}>{block.heading && <h3>{block.heading}</h3>}<p>{block.text}</p></div>)}
    <div className="rt-equipment">{cards}
      <Link className="site-panel rt-kit" href={kitHref({ univers: item.universes.length === 1 ? item.universes[0] : undefined })}>
        <RideImage src={asset("hero/build-your-kit-hero.webp")}
          sizes={cards.some(Boolean) ? "(max-width: 660px) 45vw, 14vw" : "(max-width: 690px) 92vw, 60vw"}/>
        <div><h3>Build Your Kit</h3><p>Pregătește echipamentul pentru următoarea ieșire.</p><ArrowRight aria-hidden="true"/></div>
      </Link>
    </div>
    {vehicles.length > 0 && <ul className="rt-vehicle-links">{vehicles.map(row => <li key={row.id}>
      <Link className="site-action" href={"/vehicule/" + row.manufacturerSlug + "/" + row.slug}>{row.title}<ArrowRight aria-hidden="true"/></Link>
    </li>)}</ul>}
  </section>;
}
