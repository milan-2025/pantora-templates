/** Where the buttons on a PDF invite go: the guest's RSVP page, Google Maps and the calendar. Pure. */
import { eventKey, whenOf, type LinkFor, type PdfEvent } from "./design";

const enc = encodeURIComponent;
export const MAPS = /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(www\.)?google\.[a-z.]{2,8}\/maps|maps\.google\.[a-z.]{2,8}\/)/i;

/** The couple's own Google Maps link, else directions to the venue as written. */
export function directionsUrl(e: PdfEvent): string {
  if (typeof e.mp === "string" && MAPS.test(e.mp)) return e.mp;
  const v = (e.pdf?.v?.trim() || String(e.v ?? "")).replace(/\s*:\s*\n/g, ", ").replace(/\s*\n\s*/g, ", ").replace(/,\s*,/g, ",").trim();
  return v ? `https://www.google.com/maps/dir/?api=1&destination=${enc(v)}` : "";
}
const who = (slug: string, guest?: string | null) => `${enc(slug)}${guest ? `/${enc(guest)}` : ""}`;
/** `pv` is the code of a free preview (lib/invites previewCode), carried from the PDF to its RSVP page and calendar. */
const q = (pv?: string | null) => (pv ? `?preview=${enc(pv)}` : "");
export const pdfUrl = (site: string, slug: string, guest?: string | null, pv?: string | null) => `${site}/pdf/${who(slug, guest)}${q(pv)}`;
export const rsvpUrl = (site: string, slug: string, guest?: string | null, pv?: string | null) => `${site}/rsvp/${who(slug, guest)}${q(pv)}`;
export const calendarUrl = (site: string, slug: string, guest: string | null | undefined, e: PdfEvent, to = "", pv?: string | null) =>
  `${site}/api/pdf-invites/calendar?i=${enc(slug)}${guest ? `&g=${enc(guest)}` : ""}&e=${enc(eventKey(e))}${e.d ? `&d=${enc(String(e.d))}` : ""}${to ? `&to=${to}` : ""}${pv ? `&preview=${enc(pv)}` : ""}`;
export const linksFor = (site: string, slug: string, guest?: string | null, pv?: string | null): LinkFor => ({
  rsvp: rsvpUrl(site, slug, guest, pv), dir: directionsUrl, cal: (e) => calendarUrl(site, slug, guest, e, "", pv),
});

/* ---------- calendar ---------- */

/** "2026-09-21T09:30" on the wedding's clocks → the moment it is, whatever the guest's time zone. */
export function zonedTime(local: string, tz: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
  if (!m) return null;
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  const f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
  const seen = (t: number) => {
    const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  };
  let t = want;
  for (let i = 0; i < 3; i++) t += want - seen(t); // settles in two steps, also around clock changes
  return new Date(t);
}
const HOURS = 3;
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const nextDay = (ymd: string) => new Date(Date.parse(`${ymd}T00:00:00Z`) + 864e5).toISOString().slice(0, 10).replace(/-/g, "");

export type CalEvent = { uid: string; title: string; where: string; details: string; start: string; end: string; allDay: boolean };
export function calendarEvent(e: PdfEvent, o: { couple: string; tz: string; slug: string; url: string }): CalEvent | null {
  if (!whenOf(e)) return null;
  const at = zonedTime(String(e.d), o.tz), ymd = String(e.d).slice(0, 10);
  const venue = (e.pdf?.v?.trim() || String(e.v ?? "")).replace(/\s*:\s*\n/g, ", ").replace(/\s*\n\s*/g, ", ").trim();
  const dress = String(e.pdf?.x ?? e.x ?? "").trim(), map = directionsUrl(e);
  return {
    uid: `${o.slug}-${eventKey(e)}@invite`, title: `${String(e.n).trim()} · ${o.couple}`, where: venue,
    details: [dress, map ? `Directions: ${map}` : "", `RSVP: ${o.url}`].filter(Boolean).join("\n"),
    allDay: !at, start: at ? stamp(at) : ymd.replace(/-/g, ""), end: at ? stamp(new Date(at.getTime() + HOURS * 3600_000)) : nextDay(ymd),
  };
}
export const googleCalendarUrl = (c: CalEvent) =>
  `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${enc(c.title)}&dates=${c.start}/${c.end}&location=${enc(c.where)}&details=${enc(c.details)}`;

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function fold(line: string): string {
  const out: string[] = [], enc8 = new TextEncoder();
  let cur = "", n = 0;
  for (const ch of line) {
    const b = enc8.encode(ch).length;
    if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ""; n = 0; }
    cur += ch; n += b;
  }
  return [...out, cur].join("\r\n ");
}
export function icsFor(events: CalEvent[], now = new Date()): string {
  const L = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wedding invite//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const c of events) {
    const d = c.allDay ? ";VALUE=DATE" : "";
    L.push("BEGIN:VEVENT", `UID:${esc(c.uid)}`, `DTSTAMP:${stamp(now)}`, `DTSTART${d}:${c.start}`, `DTEND${d}:${c.end}`, `SUMMARY:${esc(c.title)}`,
      ...(c.where ? [`LOCATION:${esc(c.where)}`] : []), `DESCRIPTION:${esc(c.details)}`, "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${esc(c.title)}`, "END:VALARM", "END:VEVENT");
  }
  return [...L, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}
/** iPhones, iPads and Macs open a calendar file straight in Calendar; everyone else gets Google Calendar. */
export const wantsIcs = (ua: string) => /iPhone|iPad|iPod|Macintosh/i.test(ua) && !/Android/i.test(ua);

/** Families per zip file: about 40 MB, which phones and small servers manage. */
export const ZIP_BATCH = 20;
