import type { RideTogetherEvent, RideTogetherQuery } from "../../../packages/api-client/adventure";
import { adventureRead } from "./adventure-hub";
import { universes, type UniverseId } from "./adventure";

export const ridePath = "/adventure-hub/ride-together";
export const calendarPath = ridePath + "/calendar";
export const eventHref = (event: RideTogetherEvent) =>
  ridePath + "/" + encodeURIComponent(event.slug) + (event.session ? "?session=" + event.session.id : "");
export const rideTimezone = "Europe/Bucharest";
export const rideUniverses = { moto: "Moto", velo: "Biciclete", "atv-ssv": "ATV & SSV", snow: "Snow", marine: "Water & Marine" } as const;

export type RideQuery = Record<string, string | string[] | undefined>;
export type RideFilters = { universe?: UniverseId; region?: string; type?: string; range?: string };
export type RideState = RideFilters & { month?: string; day?: string; view?: string; page?: string };
export type RideEvent = RideTogetherEvent;

const civil = new Intl.DateTimeFormat("en-CA", { timeZone: rideTimezone, year: "numeric", month: "2-digit", day: "2-digit" });
const monthLabel = new Intl.DateTimeFormat("ro-RO", { timeZone: "UTC", month: "long", year: "numeric" });
const dayLabel = new Intl.DateTimeFormat("ro-RO", { timeZone: "UTC", dateStyle: "full" });
const eventDate = new Intl.DateTimeFormat("ro-RO", { timeZone: rideTimezone, dateStyle: "medium" });
const clock = new Intl.DateTimeFormat("ro-RO", { timeZone: rideTimezone, timeStyle: "short" });
const monthShort = new Intl.DateTimeFormat("ro-RO", { timeZone: "UTC", month: "short" });

export const localDay = (instant: Date | number = new Date()) => civil.format(instant);
export const asDay = (key: string) => new Date(key + "T00:00:00Z");
export const dayKey = (date: Date) => date.toISOString().slice(0, 10);
export const formatMonth = (key: string) => monthLabel.format(asDay(key + "-01"));
export const formatDay = (key: string) => dayLabel.format(asDay(key));
export const badgeMonth = (key: string) => monthShort.format(asDay(key)).replace(/\.$/, "");
export const eventTime = (session: NonNullable<RideEvent["session"]>) =>
  clock.format(new Date(session.startsAt)) + " – " + clock.format(new Date(session.endsAt));
export const sessionDays = (session: NonNullable<RideEvent["session"]>) =>
  [localDay(new Date(session.startsAt)), localDay(Date.parse(session.endsAt) - 1)] as const;
export function dateRange(session: NonNullable<RideEvent["session"]>) {
  const [first, last] = sessionDays(session);
  return first === last ? eventDate.format(new Date(session.startsAt)) :
    eventDate.formatRange(new Date(session.startsAt), new Date(Date.parse(session.endsAt) - 1));
}
export function shiftMonth(month: string, offset: number) {
  const date = asDay(month + "-01");
  date.setUTCMonth(date.getUTCMonth() + offset);
  return dayKey(date).slice(0, 7);
}
export function monthDays(month: string) {
  const first = asDay(month + "-01");
  const next = asDay(shiftMonth(month, 1) + "-01");
  const lead = (first.getUTCDay() + 6) % 7;
  const count = Math.round((+next - +first) / 86400000);
  return Array.from({ length: Math.ceil((lead + count) / 7) * 7 }, (_, index) => {
    const date = new Date(first);
    date.setUTCDate(index - lead + 1);
    return dayKey(date);
  });
}
export function onDay(event: RideEvent, key: string) {
  if (!event.session) return false;
  const [start, end] = sessionDays(event.session);
  return start <= key && end >= key;
}
export function queryHref(path: string, values: RideState = {}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
  return path + (query.size ? "?" + query : "");
}

export function rideState(raw: RideQuery, today: string) {
  const one = (key: string) => typeof raw[key] === "string" ? raw[key].trim().slice(0, 200) || undefined : undefined;
  const universe = universes.find(item => item.slug === one("universe"))?.slug;
  const range = ["30", "90", "180"].find(value => value === one("range"));
  const month = /^(20[0-9]{2}|2100)-(0[1-9]|1[0-2])$/.test(one("month") ?? "") ? one("month")! : today.slice(0, 7);
  const candidate = one("day");
  const day = candidate && monthDays(month).includes(candidate) && candidate.startsWith(month + "-") ? candidate : undefined;
  return { filters: { universe, region: one("region"), type: one("type"), range }, month, day, view: one("view") === "list" ? "list" : undefined };
}

export function filterEvents(events: RideEvent[], filters: RideFilters, until?: string) {
  return events.filter(event => (!filters.universe || event.universes.includes(filters.universe))
    && (!filters.region || event.destination?.region === filters.region)
    && (!filters.type || event.eventType === filters.type)
    && (!until || !!event.session && sessionDays(event.session)[0] < until));
}

export function eventOptions(events: RideEvent[]) {
  const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((value): value is string => !!value))]
    .sort((left, right) => left.localeCompare(right, "ro"));
  return { regions: unique(events.map(event => event.destination?.region)), types: unique(events.map(event => event.eventType)) };
}

export function uniqueEvents(events: RideEvent[]) {
  const seen = new Set<string>();
  return events.filter(event => {
    if (seen.has(event.experienceId)) return false;
    seen.add(event.experienceId);
    return true;
  });
}

export function upcomingEvents(events: RideEvent[]) {
  const now = Date.now();
  return events.filter(event => event.session && Date.parse(event.session.startsAt) > now
    && !["cancelled", "completed", "postponed"].includes(event.participation));
}

export function readEvents(query: RideTogetherQuery) {
  return adventureRead(async client => {
    const first = await client.events({ ...query, limit: 100, offset: 0 });
    const pages = await Promise.all(Array.from({ length: Math.ceil(first.total / first.limit) - 1 }, (_, index) =>
      client.events({ ...query, limit: first.limit, offset: (index + 1) * first.limit })));
    return first.items.concat(pages.flatMap(page => page.items));
  });
}
