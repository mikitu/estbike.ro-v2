import Link from "next/link";
import type { ReactNode } from "react";
import {
  CalendarDays,
  CalendarRange,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  List,
  MapPin,
  Users,
  Clock3,
  CalendarOff,
} from "lucide-react";
import type { operations } from "../../../../packages/contracts/api";
import type { requireSession } from "../../lib/session";
import { Pagination } from "../../components/management";
import { statusLabels } from "./config";
import "./experience-calendar.css";

type Sessions = operations["listAdventureSessions"];
type Page = Sessions["responses"][200]["content"]["application/json"];
type Session = Page["items"][number];
type Query = Record<string, string | undefined>;
const zone = "Europe/Bucharest";
const format = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("ro-RO", { ...options, timeZone: zone }).format;
const time = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const month = format({ month: "long", year: "numeric" });
const short = format({ day: "numeric", month: "short" });
const full = format({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const weekdays = ["Lu", "Ma", "Mi", "Jo", "Vi", "Sâ", "Du"];
const keyFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dayKey = (date: Date) => keyFormat.format(date);
const atDay = (day: string) => new Date(day + "T12:00:00Z");
function shift(date: Date, days: number) {
  const copy = new Date(date);
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}
function calendarBoundary(date: Date) {
  const day = date.toISOString().slice(0, 10);
  const sample = new Date(day + "T00:00:00Z");
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Bucharest", hour: "2-digit", hourCycle: "h23" }).format(
      sample,
    ),
  );
  return new Date(sample.valueOf() - hour * 3600000).toISOString();
}

function covers(item: Session, key: string) {
  return dayKey(new Date(item.startsAt)) <= key && dayKey(new Date(Date.parse(item.endsAt) - 1)) >= key;
}
function AgendaRow({ item: s, path }: { item: Session; path: string }) {
  const from = new Date(s.startsAt),
    to = new Date(s.endsAt);
  const place = s.location || s.meetingPoint;
  return (
    <Link className="cal-row" href={path + "/" + s.id} prefetch={false}>
      <time dateTime={s.startsAt}>
        <b>{from.toLocaleString("ro-RO", { day: "2-digit", timeZone: zone })}</b>
        {formatDay(from)}
      </time>
      <div className="cal-info">
        <strong>{s.title}</strong>
        <div className="cal-meta">
          <span>
            <Clock3 />
            {time(from)} – {dayKey(from) !== dayKey(to) && short(to) + " "}
            {time(to)}
          </span>
          {s.organiser && (
            <span>
              <Users />
              {s.organiser}
            </span>
          )}
          {place && (
            <span>
              <MapPin />
              {place}
            </span>
          )}
        </div>
      </div>
      <div className="cal-seats">
        <span>
          <b>{s.confirmed}</b> / {s.capacity} locuri
        </span>
        <progress aria-label="Locuri confirmate" value={s.confirmed} max={s.capacity} />
        {s.pending > 0 && <small>{s.pending} în așteptare</small>}
      </div>
      <span className="cal-state" data-status={s.status}>
        {statusLabels[s.status]}
      </span>
      <ChevronRight className="cal-arrow" size={17} />
    </Link>
  );
}
const formatDay = format({ weekday: "short" });
export async function ExperienceCalendar({
  api,
  path,
  query,
  filters,
  manage,
  paging,
  toolbar,
}: {
  api: Awaited<ReturnType<typeof requireSession>>["api"];
  path: string;
  query: Query;
  manage: boolean;
  filters: NonNullable<Sessions["parameters"]["query"]>;
  paging: { limit: number; offset: number };
  toolbar: (view: string, date: string, page:object) => ReactNode;
}) {
  const view = query.view === "month" ? "month" : query.view === "week" ? "week" : "agenda";
  const today = dayKey(new Date());
  const date = query.date ?? "";
  const selected =
    /^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) && Number.isFinite(+atDay(date)) && dayKey(atDay(date)) === date
      ? date
      : today;
  const focus = atDay(selected),
    first = atDay(selected.slice(0, 7) + "-01");
  const monday = (d: Date) => shift(d, -((d.getUTCDay() + 6) % 7));
  const nextMonth = (delta: number) => new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + delta, 1, 12));
  const start = view === "week" ? monday(focus) : monday(first);
  const length = view === "week" ? 7 : Math.ceil((+nextMonth(1) - +start) / 86400000 / 7) * 7;
  const days = Array.from({ length }, (_, i) => shift(start, i));
  const link = (input: Query) =>
    path +
    "?" +
    new URLSearchParams(
      Object.entries({ ...query, date: selected, ...input, offset: undefined }).filter(
        (pair): pair is [string, string] => !!pair[1],
      ),
    );
  const move = (delta: number) => link({ date: dayKey(view === "week" ? shift(focus, delta * 7) : nextMonth(delta)) });
  const get = (q: NonNullable<Sessions["parameters"]["query"]>) =>
    api.get("/v1/staff/adventure/sessions", { query: { ...filters, ...q } });
  async function period() {
    const range = { from: calendarBoundary(start), until: calendarBoundary(shift(start, length)), limit: 100 };
    let page = await get(range);
    const items = [...page.items];
    while (page.hasMore && page.items.length) {
      page = await get({ ...range, offset: page.offset + page.limit });
      items.push(...page.items);
    }
    return {items,page};
  }
  const [{items:events,page:periodPage}, agenda] = await Promise.all([
    period(),
    view === "agenda" ? get({ ...paging, from: calendarBoundary(focus) }) : undefined,
  ]);
  const heading =
    view === "week" ? short(start) + " – " + short(days[6]) + " " + days[6].getUTCFullYear() : month(focus);
  const nav = (
    <div className="cal-nav">
      <Link href={move(-1)} aria-label={view === "week" ? "Săptămâna anterioară" : "Luna anterioară"}>
        <ChevronLeft />
      </Link>
      <h2>{heading}</h2>
      {agenda && (
        <form className="cal-jump" action={path}>
          {Object.entries(query).map(
            ([key, value]) =>
              value && !["offset", "date"].includes(key) && <input key={key} type="hidden" name={key} value={value} />,
          )}
          <input
            type="date"
            aria-label="Agenda începând cu"
            key={selected}
            name="date"
            defaultValue={selected}
            required
          />
          <button className="km0-action" type="submit">
            Vezi
          </button>
        </form>
      )}
      <Link href={move(1)} aria-label={view === "week" ? "Săptămâna următoare" : "Luna următoare"}>
        <ChevronRight />
      </Link>
    </div>
  );
  const grid = (
    <div className={"cal-grid cal-" + view}>
      {weekdays.map((d) => (
        <strong key={d}>{d}</strong>
      ))}
      {days.map((day) => {
        const key = dayKey(day),
          sessions = events.filter((s) => covers(s, key));
        const label = full(day) + " · " + sessions.length + (sessions.length === 1 ? " sesiune" : " sesiuni");
        return (
          <div
            className="cal-cell"
            key={key}
            data-muted={view !== "week" && key.slice(0, 7) !== selected.slice(0, 7)}
            data-today={key === today}
          >
            <Link
              className="cal-number"
              prefetch={false}
              href={link({ view: "agenda", date: key })}
              aria-label={label}
              title={label}
              aria-current={key === selected ? "date" : undefined}
            >
              <span>{day.getUTCDate()}</span>
              {agenda && sessions.length > 0 && <i />}
              {!agenda && <small>{full(day)}</small>}
            </Link>
            {!agenda &&
              sessions.map((item) => (
                <Link
                  key={item.id}
                  prefetch={false}
                  className="cal-event"
                  href={path + "/" + item.id}
                  data-status={item.status}
                >
                  <b>
                    {dayKey(new Date(item.startsAt)) === key ? time(new Date(item.startsAt)) : "Continuare"} ·{" "}
                    {item.confirmed}/{item.capacity}
                  </b>
                  {item.title}
                  <small>{statusLabels[item.status]}</small>
                </Link>
              ))}
          </div>
        );
      })}
    </div>
  );
  const total = agenda?.total ?? events.length;
  return (
    <div className="experience-calendar">
      <header className="cal-head">
        <span>
          <CalendarDays />
        </span>
        <div>
          <h1>Calendar experiențe</h1>
          <p>Program și înscrieri · Ora României</p>
        </div>
        {manage && (
          <Link
            href={
              path + "/nou" + (filters.experienceId ? "?experienceId=" + encodeURIComponent(filters.experienceId) : "")
            }
          >
            <CalendarPlus size={18} />
            Adaugă sesiune
          </Link>
        )}
      </header>
      {toolbar(view, selected, agenda??periodPage)}
      <div className="cal-switch">
        <nav aria-label="Afișare calendar">
          {(
            [
              ["agenda", "Agendă", List],
              ["week", "Săptămână", CalendarRange],
              ["month", "Lună", CalendarDays],
            ] as const
          ).map(([v, label, Icon]) => (
            <Link key={v} prefetch={false} href={link({ view: v })} aria-current={view === v ? "page" : undefined}>
              <Icon size={16} />
              {label}
            </Link>
          ))}
        </nav>
        <Link className="km0-action" href={link({ date: today })}>
          Astăzi
        </Link>
        <span>
          {total} {total === 1 ? "sesiune" : "sesiuni"}{" "}
          {agenda ? "începând cu " + short(focus) + " " + focus.getUTCFullYear() : "în interval"}
        </span>
      </div>
      {filters.experienceId && (
        <Link className="cal-clear" href={link({ experienceId: undefined })}>
          Elimină filtrul de experiență ×
        </Link>
      )}
      {agenda ? (
        <div className="cal-layout">
          <aside className="cal-box">
            {nav}
            {grid}
            <p>
              <i /> Zile cu sesiuni
            </p>
          </aside>
          <div className="cal-feed">
            {agenda.items.map((item, i) => {
              const name = month(new Date(item.startsAt));
              return (
                <div key={item.id}>
                  {(!i || month(new Date(agenda.items[i - 1].startsAt)) !== name) && <h2>{name}</h2>}
                  <AgendaRow item={item} path={path} />
                </div>
              );
            })}
            {!agenda.items.length && (
              <div className="cal-empty">
                <CalendarOff />
                <h2>Nicio sesiune în această selecție</h2>
                <Link href={path}>Revino la agenda de astăzi</Link>
              </div>
            )}
            {agenda.total > 0 && <Pagination base={path} state={query} page={agenda} resize />}
          </div>
        </div>
      ) : (
        <div className="cal-box">
          {nav}
          {grid}
        </div>
      )}
    </div>
  );
}
