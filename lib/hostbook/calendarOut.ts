/**
 * HostBook's own calendar links (iCal export): the dates booked or blocked in HostBook, for Airbnb, Booking.com and other
 * sites to read. Pure helpers, covered by tests/hostbook-calendar.test.ts; the database part is in server.ts.
 *
 * The hard part is that most sites read our link AND we read theirs, so a date can travel in a circle:
 * - Airbnb labels real bookings "Reserved" and everything else "Not available" (dates the host blocked, preparation time,
 *   dates outside the booking window, and dates it imported from us). Only "Reserved" is passed on to other sites.
 * - Booking.com and others label every closed date the same, booked or not. Those are passed on, but never back to the
 *   site they came from (each such calendar gets a link of its own), or a cancelled booking could never open again.
 * - A closed date that a site shows because it read it from us is recognised (we remember what each link last said) and is
 *   not added as a second booking.
 */
import { addDays, isDay, type IcalEvent } from "./core";

export type Run = { start: string; end: string };
/** One link of a listing. `feed` = the calendar it answers ("" = the link for Airbnb and every other site). */
export type OutLink = {
  token: string; feed: string;
  /** When a site last read it, and the dates it was given then. */
  at?: number; runs?: Run[];
  /** Nights an earlier answer had and the last ones didn't → when they were first left out. */
  gone?: Record<string, number>;
};

/** A date a site still shows this long after we stopped sending it is the site's own, not ours coming back. */
export const ECHO_MS = 6 * 3600e3;
/** A link nobody has read for this long can't be what a site is repeating. */
export const UNUSED_MS = 48 * 3600e3;
/** How far ahead dates are sent (Airbnb takes 2 years). */
const MAX_DAYS = 1095;
export const LINK_PATH = "/hostbook/icalendar/";
const UID_HOST = "hostbook.pandoratemplates.com";

export const isAirbnbUrl = (url: unknown) => /^https?:\/\/([\w-]+\.)*airbnb\.[a-z.]+(\/|$)/i.test(String(url ?? ""));
/** One of our own links, pasted where another site's link belongs. */
export const isOutLink = (url: unknown) => String(url ?? "").includes(LINK_PATH);
/** An event a site copied from us as it was, name and all. */
export const isOwnEvent = (e: IcalEvent) => e.uid.toLowerCase().includes(UID_HOST) || /\bhostbook\b/i.test(e.summary);

type Loose = Record<string, unknown>;
/** Synced from a "closed" date rather than a booking the site named as one (records from before this was saved: by status). */
export const isClosedDate = (b: Loose) => Boolean(b.icalUid && b.icalFeed) && (typeof b.icalBlock === "boolean" ? b.icalBlock : b.status === "blocked");

/** Whether a booking or block goes out on a link. */
export function sendable(b: Loose, feed: string): boolean {
  if (b.deleted === true || b.status === "cancelled" || !isDay(b.start) || !isDay(b.end) || b.end <= b.start) return false;
  if (!isClosedDate(b)) return true;
  // "Not available" on Airbnb stays on that Airbnb listing, unless the host turned it into a booking here.
  if (b.status === "blocked" && isAirbnbUrl(b.icalFeed)) return false;
  return !feed || b.icalFeed !== feed;
}

/** The booked nights of a listing as [check-in, check-out) runs, joined up so the link doesn't show how many bookings there are. */
export function busyRuns(bookings: Loose[], feed: string, today: string): Run[] {
  const last = addDays(today, MAX_DAYS);
  const list = bookings.filter((b) => sendable(b, feed) && String(b.end) > today && String(b.start) < last)
    .map((b) => ({ start: String(b.start), end: String(b.end) < last ? String(b.end) : last }))
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  const out: Run[] = [];
  for (const r of list) {
    const p = out[out.length - 1];
    if (p && r.start <= p.end) { if (r.end > p.end) p.end = r.end; } else out.push({ ...r });
  }
  return out;
}

const inRuns = (runs: Run[] | undefined, day: string) => (runs ?? []).some((r) => r.start <= day && day < r.end);

/** The link's memory after a site read it and was given `runs`. */
export function noteRead(link: OutLink, runs: Run[], now: number, today: string): Required<Pick<OutLink, "at" | "runs" | "gone">> {
  const gone: Record<string, number> = {};
  for (const [d, at] of Object.entries(link.gone ?? {})) if (now - at < ECHO_MS && d >= today && !inRuns(runs, d)) gone[d] = at;
  for (const r of link.runs ?? []) for (let d = r.start > today ? r.start : today; d < r.end; d = addDays(d, 1)) if (!inRuns(runs, d)) gone[d] ??= now;
  return { at: now, runs, gone };
}

export const inUse = (link: OutLink | undefined, now: number) => Boolean(link?.at && now - link.at < UNUSED_MS);

/** Whether a site reading this link could be showing `day` as closed only because we said so. */
export function toldSite(link: OutLink | undefined, day: string, now: number): boolean {
  if (!link || !inUse(link, now)) return false;
  return inRuns(link.runs, day) || (link.gone?.[day] !== undefined && now - link.gone[day] < ECHO_MS);
}

/** The nights of a closed event that are the site's own, as runs; [] when all of it is ours coming back. */
export function ownRuns(e: Run, isEcho: (day: string) => boolean): Run[] {
  const out: Run[] = [];
  for (let d = e.start; d < e.end; d = addDays(d, 1)) {
    if (isEcho(d)) continue;
    const p = out[out.length - 1];
    if (p && p.end === d) p.end = addDays(d, 1); else out.push({ start: d, end: addDays(d, 1) });
  }
  return out;
}

/**
 * The links a listing should have: one for Airbnb and every other site, and one for each connected calendar that isn't
 * Airbnb's. Links already given out are kept. When a host replaces a calendar's address, its link moves to the new one.
 */
export function matchLinks(links: OutLink[], feeds: string[], makeToken: () => string): OutLink[] {
  const want = [...new Set(feeds.filter((u) => !isAirbnbUrl(u)))];
  const out = links.map((l) => ({ ...l }));
  if (!out.some((l) => !l.feed)) out.unshift({ token: makeToken(), feed: "" });
  const host = (u: string) => /^https?:\/\/([^/]+)/i.exec(u)?.[1]?.toLowerCase() ?? u;
  for (const feed of want) {
    if (out.some((l) => l.feed === feed)) continue;
    const moved = out.filter((l) => l.feed && !want.includes(l.feed) && host(l.feed) === host(feed));
    if (moved.length === 1) moved[0].feed = feed;
    else out.push({ token: makeToken(), feed });
  }
  return out;
}

const ymd = (day: string) => day.replace(/-/g, "");
/** The .ics file a site reads: dates only. No guest names, phones, prices or listing name, as anyone with the link can open it. */
export function calendarIcs(token: string, runs: Run[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  // Not the whole token, so a site that shows event ids doesn't show the link.
  const id = token.slice(0, 6).replace(/[^a-z0-9]/gi, "x");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pandora Templates//HostBook//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:HostBook"];
  for (const r of runs) {
    // DTEND is the check-out day, which stays free for the next guest. "Reserved" is the word every site blocks on.
    lines.push("BEGIN:VEVENT", `UID:${id}-${ymd(r.start)}-${ymd(r.end)}@${UID_HOST}`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(r.start)}`, `DTEND;VALUE=DATE:${ymd(r.end)}`, "SUMMARY:Reserved (HostBook)", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}
