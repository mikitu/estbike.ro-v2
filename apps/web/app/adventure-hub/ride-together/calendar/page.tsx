import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, List, MapPin } from "lucide-react";
import {
  calendarPhoto, CommunityValues, EventStatus, eventPhoto, RideCards, RideEmpty, RideFilters, RideHeading,
  RideHero, RideImage, UniverseLabel, fullCalendarHref,
} from "../../../../components/adventure/ride-together";
import {
  calendarPath, dateRange, eventHref, eventOptions, filterEvents, formatDay, formatMonth, localDay, monthDays,
  onDay, readEvents, rideState, sessionDays, shiftMonth, uniqueEvents, upcomingEvents, type RideEvent, type RideQuery, type RideState,
} from "../../../../lib/ride-together";

export const metadata: Metadata = {
  title: "Calendar de evenimente | Ride Together", description: "Explorează calendarul de ture și experiențe Ride Together.",
  alternates: { canonical: calendarPath }, openGraph: { images: [calendarPhoto] },
};
const weekdays = ["Lun", "Mar", "Mie", "Joi", "Vin", "Sâm", "Dum"];
const fullWeekdays = ["Luni", "Marți", "Miercuri", "Joi", "Vineri", "Sâmbătă", "Duminică"];

export default async function RideCalendarPage({ searchParams }: { searchParams: Promise<RideQuery> }) {
  const today = localDay();
  const { filters, month, day, view } = rideState(await searchParams, today);
  const state = { ...filters, range: undefined, month, day, view };
  const [monthResult, futureResult] = await Promise.all([
    readEvents({ from: month + "-01", until: shiftMonth(month, 1) + "-01" }),
    readEvents({ from: today }),
  ]);
  const monthEvents = monthResult.data ?? [];
  const options = eventOptions([...monthEvents, ...(futureResult.data ?? [])]);
  const events = filterEvents(monthEvents, filters);
  const agenda = day ? events.filter(event => onDay(event, day)) : events;
  const grouped = new Map<string, RideEvent[]>();
  if (view === "list" && !day) for (const event of agenda) {
    if (!event.session) continue;
    const key = sessionDays(event.session)[0];
    const date = key < month + "-01" ? month + "-01" : key;
    const group = grouped.get(date) ?? [];
    group.push(event);
    grouped.set(date, group);
  }
  const recommended = uniqueEvents(upcomingEvents(filterEvents(futureResult.data ?? [], filters))).slice(0, 4);
  return <main className="rt" id="continut">
    <RideHero kind="calendar" eyebrow="Ride Together" title="Calendar de evenimente" image={calendarPhoto}
      summary="Ture, experiențe, întâlniri și aventuri alături de comunitate." benefits={<CommunityValues compact/>}/>
    <div className="shell rt-content">
      <RideFilters path={calendarPath} state={state} options={options}>
        <nav className="site-panel rt-view" aria-label="Mod de afișare">
          <Link aria-current={view !== "list" ? "true" : undefined} href={fullCalendarHref({ ...state, view: undefined })}><CalendarDays aria-hidden="true"/>Calendar</Link>
          <Link aria-current={view === "list" ? "true" : undefined} href={fullCalendarHref({ ...state, view: "list" })}><List aria-hidden="true"/>Listă</Link>
        </nav>
      </RideFilters>
      {monthResult.unavailable ? <RideEmpty retry>Nu am putut încărca luna selectată.</RideEmpty> :
        <div className={"rt-calendar-layout" + (view === "list" ? " rt-calendar-list" : "")}>
          <section className="site-panel rt-calendar">
            <MonthNavigation state={state} month={month} today={today}/>
            {view !== "list" && <table className="rt-month" aria-label={"Calendar " + formatMonth(month)}>
              <thead><tr>{weekdays.map((name, index) => <th key={name} scope="col" abbr={fullWeekdays[index]}>{name}</th>)}</tr></thead>
              <tbody>{monthDays(month).filter((_, index) => index % 7 === 0).map((first, row) =>
                <tr key={first}>{monthDays(month).slice(row * 7, row * 7 + 7).map(key => <DayCell
                  key={key} date={key} month={month} today={today} state={state} events={events}/>)}</tr>
              )}</tbody>
            </table>}
          </section>
          <section className="site-panel rt-agenda" aria-labelledby="rt-agenda-title" id="agenda">
            <div className="rt-agenda-heading">
              <h2 id="rt-agenda-title">{day ? formatDay(day) : "Evenimente în " + formatMonth(month)}</h2>
              <span>{agenda.length === 1 ? "1 eveniment" : agenda.length + " evenimente"}</span>
            </div>
            {day && <Link className="rt-month-reset" href={fullCalendarHref({ ...state, day: undefined })}>Vezi toată luna</Link>}
            {grouped.size > 0 ? [...grouped].map(([date, group]) => <section className="rt-agenda-group" key={date}>
              <h3>{formatDay(date)}</h3><ul className="rt-agenda-list">{group.map(event => <AgendaRow key={event.id} event={event}/>)}</ul>
            </section>) : agenda.length ? <ul className="rt-agenda-list">{agenda.map(event => <AgendaRow key={event.id} event={event}/>)}</ul> :
              <RideEmpty href={fullCalendarHref({ month, view, day })} label={filters.universe || filters.region || filters.type ? "Resetează filtrele" : undefined}>
                {day ? "Nu sunt evenimente în această zi." : "Nu sunt evenimente pentru luna și filtrele selectate."}
              </RideEmpty>}
          </section>
        </div>}
      {recommended.length > 0 && <section className="rt-section">
        <RideHeading title="Evenimente recomandate"/>
        <RideCards events={recommended}/>
      </section>}
      {futureResult.unavailable && <RideEmpty retry>Recomandările sunt temporar indisponibile.</RideEmpty>}
    </div>
  </main>;
}

function MonthNavigation({ state, month, today }: { state: RideState; month: string; today: string }) {
  const previous = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  return <nav className="rt-month-nav" aria-label="Navigare lunară">
    {previous >= "2000-01" && <Link href={fullCalendarHref({ ...state, month: previous, day: undefined })} aria-label="Luna anterioară"><ChevronLeft aria-hidden="true"/></Link>}
    <h2>{formatMonth(month)}</h2>
    {next <= "2100-12" && <Link href={fullCalendarHref({ ...state, month: next, day: undefined })} aria-label="Luna următoare"><ChevronRight aria-hidden="true"/></Link>}
    <Link className="site-action rt-today" href={fullCalendarHref({ ...state, month: today.slice(0, 7), day: today })}>Astăzi</Link>
  </nav>;
}

function DayCell({ date, month, today, state, events }: { date: string; month: string; today: string; state: RideState; events: RideEvent[] }) {
  const withinMonth = date.startsWith(month + "-");
  const matches = withinMonth ? events.filter(event => onDay(event, date)) : [];
  const label = formatDay(date) + (matches.length ? ", " + matches.length + (matches.length === 1 ? " eveniment" : " evenimente") : "");
  const href = fullCalendarHref({ ...state, month: date.slice(0, 7), day: date });
  return <td className="rt-day" data-outside={!withinMonth} data-today={today === date} data-selected={state.day === date}>
    {withinMonth ? <Link className="rt-day-select" href={href + "#agenda"} aria-label={label} aria-current={state.day === date ? "true" : today === date ? "date" : undefined}>{Number(date.slice(-2))}</Link> :
      <span className="rt-day-select">{Number(date.slice(-2))}</span>}
    {matches.slice(0, 2).map(event => <Link className="rt-calendar-chip" href={eventHref(event)} key={event.id}
      data-universe={event.universes[0]} data-state={event.participation} title={event.title}>
      <span className="rt-calendar-chip-title">{event.title}{event.participation === "cancelled" && <span className="sr-only"> · Anulat</span>}</span>
    </Link>)}
    {matches.length > 2 && <Link className="rt-overflow" href={href + "#agenda"} aria-label={"Alte " + (matches.length - 2) + " evenimente, " + formatDay(date)}>+{matches.length - 2}</Link>}
  </td>;
}

function AgendaRow({ event }: { event: RideEvent }) {
  return <li><Link className="rt-agenda-row" href={eventHref(event)}>
    <div className="rt-agenda-image"><RideImage src={eventPhoto(event)} sizes="135px"/></div>
    <div className="rt-agenda-copy"><span className="rt-agenda-universe"><UniverseLabel universe={event.universes.length === 1 ? event.universes[0] : undefined}/>
      {event.isDemo && <small>Demo</small>}</span>
      <h3>{event.title}</h3>
      <div className="rt-meta-row">
        {event.session && <span><CalendarDays aria-hidden="true"/>{dateRange(event.session)}</span>}
        {event.location && <span><MapPin aria-hidden="true"/>{event.location}</span>}
      </div>
    </div>
    <div className="rt-agenda-status"><EventStatus event={event}/>
      {event.session && <small>{event.session.confirmed} / {event.session.capacity} locuri</small>}</div>
    <ArrowRight className="rt-agenda-arrow" aria-hidden="true"/>
  </Link></li>;
}
