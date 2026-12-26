import { AdventureSchedule } from "../../components/adventure/discovery";
import { localAdventurePreview } from "../../lib/adventure-hub";
import { permanentRedirect } from "next/navigation";
import { demoEvents } from "../../lib/editorial/discovery";
import { editorialQuery, type SearchParams } from "../../lib/editorial/query";
import { calendarPath, queryHref, ridePath } from "../../lib/ride-together";
import "../adventure-hub/hub.css";

export const metadata = { robots: { index: false, follow: false } };

export default async function LegacyEventsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const { universe } = editorialQuery(params);
  if (localAdventurePreview()) return <AdventureSchedule universe={universe}/>;
  const legacy = demoEvents.find(event => event.slug === params.previzualizare);
  if (legacy) permanentRedirect(queryHref(calendarPath, { universe, month: legacy.date.slice(0, 7), day: legacy.date }));
  permanentRedirect(queryHref(ridePath, { universe }));
}
