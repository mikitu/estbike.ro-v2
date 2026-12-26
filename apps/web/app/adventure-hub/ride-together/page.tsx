import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  CommunityActions, CommunityValues, EcosystemLinks, FeaturedAdventure, landingPhoto,
  RideCards, RideEmpty, RideFilters, RideHeading, RideHero, fullCalendarHref,
} from "../../../components/adventure/ride-together";
import {
  asDay, dayKey, eventOptions, filterEvents, localDay, queryHref, readEvents, ridePath,
  rideState, uniqueEvents, upcomingEvents, type RideQuery,
} from "../../../lib/ride-together";

export const metadata: Metadata = {
  title: "Ride Together | EST BIKE Adventure", description: "Ture, experiențe și întâlniri alături de comunitatea EST BIKE Adventure.",
  alternates: { canonical: ridePath }, openGraph: { images: [landingPhoto] },
};

export default async function RideTogetherPage({ searchParams }: { searchParams: Promise<RideQuery> }) {
  const today = localDay();
  const captchaKey = process.env.RECAPTCHA_SITE_KEY ?? process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY ?? "";
  const raw = await searchParams;
  const { filters } = rideState(raw, today);
  const result = await readEvents({ from: today, includeUndated: "true" });
  const all = result.data ?? [];
  const upcoming = upcomingEvents(all);
  const featured = upcoming.find(event => event.featured) ?? upcoming[0];
  const end = asDay(today);
  end.setUTCDate(end.getUTCDate() + Number(filters.range ?? 0));
  const discoverable = [...upcoming, ...all.filter(event => !event.session && ["interest", "information"].includes(event.participation))];
  const filtered = uniqueEvents(filterEvents(discoverable, filters, filters.range ? dayKey(end) : undefined))
    .filter(event => event.experienceId !== featured?.experienceId || Object.values(filters).some(Boolean));
  const page = Math.max(1, Math.min(Math.ceil(filtered.length / 4) || 1, Number.parseInt(typeof raw.page === "string" ? raw.page : "", 10) || 1));
  const calendarHref = fullCalendarHref({ universe: filters.universe, region: filters.region, type: filters.type });
  return <main className="rt" id="continut">
    <RideHero kind="landing" title={<>Ride<br/> Together</>} eyebrow="Ride Together"
      summary={<><strong>Comunitatea pasionaților de aventură.</strong><p>Ture, experiențe, evenimente și oameni care împărtășesc aceeași pasiune.</p></>}
      image={landingPhoto}><CommunityActions interest={!!captchaKey}/></RideHero>
    <div className="shell rt-content rt-landing-content">
      {result.unavailable ? <RideEmpty retry>Calendarul este temporar indisponibil.</RideEmpty> :
        featured ? <FeaturedAdventure event={featured}/> : <section className="site-panel rt-discovery">
          <RideHeading title="Descoperă următoarea aventură"/>
          <p>Evenimentele viitoare apar pe măsură ce sunt publicate. Între timp, explorează destinațiile și experiențele Adventure Hub.</p>
          <Link className="site-action site-action-primary" href={calendarHref}>Explorează calendarul<ArrowRight aria-hidden="true"/></Link>
        </section>}
      {result.data && <>
        <RideFilters path={ridePath} state={filters} options={eventOptions(discoverable)} landing/>
        <section className="rt-section">
          <RideHeading title="Evenimente & ture în comunitate" href={calendarHref}/>
          {filtered.length ? <RideCards events={filtered.slice((page - 1) * 4, page * 4)}/> :
            <RideEmpty href={Object.values(filters).some(Boolean) ? ridePath : calendarHref}
              label={Object.values(filters).some(Boolean) ? "Resetează filtrele" : "Vezi calendarul"}>Nu sunt alte evenimente pentru această selecție.</RideEmpty>}
          {filtered.length > 4 && <nav className="rt-pages" aria-label="Paginare evenimente">
            {page > 1 && <Link className="site-action" href={queryHref(ridePath, { ...filters, page: String(page - 1) })}>Înapoi</Link>}
            <span>Pagina {page} din {Math.ceil(filtered.length / 4)}</span>
            {page * 4 < filtered.length && <Link className="site-action" href={queryHref(ridePath, { ...filters, page: String(page + 1) })}>Mai multe evenimente<ArrowRight aria-hidden="true"/></Link>}
          </nav>}
        </section>
      </>}
      <EcosystemLinks universe={filters.universe}/>
      <section className="rt-how" aria-label="Cum funcționează Ride Together">
        <CommunityValues/>
        <p>Alege o activitate, citește detaliile și trimite o cerere când înscrierile sunt deschise. Organizatorul confirmă locurile.</p>
      </section>
    </div>
  </main>;
}
