import { AdventureSchedule } from "../../components/adventure/discovery";
import { localAdventurePreview } from "../../lib/adventure-hub";
import { clubHref } from "../../lib/club/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { EventRows, fullEventDate } from "../../components/hub/discovery";
import { ArrowLink } from "../../components/visuals";
import { demoEvents } from "../../lib/editorial/discovery";
import { editorialHref, hubPath } from "../../lib/editorial/links";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { websiteListing } from "../../lib/website-api";
import "../adventure-hub/hub.css";

export const metadata: Metadata = {
  title: "Ride Together — Calendar demonstrativ",
  description: "Previzualizarea evenimentelor Ride Together.",
  robots: { index: false, follow: false },
};

export default async function EventsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { universe } = editorialQuery(params);
  if (localAdventurePreview()) return <AdventureSchedule universe={universe}/>;
  const remote = await websiteListing<{items: typeof demoEvents; selected: (typeof demoEvents)[number] | null}>("/evenimente", params);
  const selected = remote ? remote.selected : demoEvents.find(item => item.slug === params.previzualizare);
  const events = remote?.items ?? demoEvents.filter(item => !universe || item.universes.includes(universe) || item.universes.length === 0);
  return <main className="shell detail hub-page hub-event-page" id="continut">
    <Link className="detail-back" href={editorialHref(hubPath, { universe })}>← Adventure Hub</Link>
    <p className="eyebrow">Ride Together · În pregătire</p>
    <h1>{selected?.title ?? "Calendar de evenimente"}</h1>
    <p>Previzualizare fictivă. Calendarul și înscrierile sunt în pregătire.</p>
    {selected ? <>
      <p><time dateTime={selected.date}>{fullEventDate.format(new Date(selected.date))}</time> · {selected.location} · Dată demonstrativă</p>
      <p>{selected.description}</p>
      <ArrowLink href={editorialHref("/evenimente", { universe })}>Înapoi la calendar</ArrowLink>
    </> : <EventRows events={events} />}
    <ArrowLink href={editorialHref(clubHref(),{universe})}>Fă parte din comunitatea Adventure Club</ArrowLink>
  </main>;
}
