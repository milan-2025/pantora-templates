import type { Row, State } from "./core";
import { dayNum, inr, num, taskDeadline } from "./notify";

/**
 * The planner as a calendar (.ics) that Google Calendar, iPhone and Outlook subscribe to: functions,
 * run sheet items, task deadlines and payment due dates. Times in the planner are India time.
 * Pure, so it can be tested; served by app/api/planner/cal/[token].
 */
export type CalOpts = {
  /** Calendar name, e.g. "Asha & Ravi wedding". */
  name: string;
  /** The Family & team name of the person subscribing: then only their tasks are listed. */
  me?: string;
  /** Payment due dates (left out for people who muted payments, or view-only members by default). */
  payments: boolean;
  /** Today in India, YYYY-MM-DD (task deadlines depend on it). */
  today: string;
  /** Link back to the planner, added to each event. */
  url: string;
  /** For DTSTAMP; defaults to now. */
  now?: Date;
};

const esc = (s: unknown) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (day: number) => { const d = new Date(day * 864e5); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`; };
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
/** "HH:MM" (also "7:30 pm") on a day, India time → minutes since the epoch, or null. */
export function istMinutes(day: number, time: unknown): number | null {
  const m = /^\s*(\d{1,2})[:.](\d{2})\s*([ap]\.?m\.?)?\s*$/i.exec(String(time ?? ""));
  if (!m) return null;
  let h = +m[1];
  const mi = +m[2], ap = (m[3] || "").toLowerCase();
  if (ap.startsWith("p") && h < 12) h += 12;
  if (ap.startsWith("a") && h === 12) h = 0;
  if (h > 23 || mi > 59) return null;
  return day * 1440 + h * 60 + mi - 330; // India is UTC+5:30
}
const utc = (min: number) => stamp(new Date(min * 60000));

/** Folds a content line at 75 bytes, as the calendar format asks. */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "", bytes = 0;
  for (const ch of line) {
    const b = Buffer.byteLength(ch);
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ""; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}

type Ev = { uid: string; summary: string; day?: number; start?: number; end?: number; location?: string; desc?: string };

export function plannerIcs(state: State, o: CalOpts): string {
  const settings = (state.settings ?? {}) as Record<string, unknown>;
  const rows = (k: string) => ((state as Record<string, unknown>)[k] ?? []) as Row[];
  const evs: Ev[] = [];
  const fnDay = new Map<string, number>();

  for (const f of rows("functions")) {
    const day = dayNum(f.date);
    if (!f.name || f.active === "No" || day == null) continue;
    fnDay.set(String(f.name), day);
    const start = istMinutes(day, f.time);
    evs.push({
      uid: "fn-" + f.id, summary: "🎊 " + String(f.name), location: String(f.venue ?? ""),
      desc: [f.dress ? "Dress code: " + f.dress : "", f.notes ?? ""].filter(Boolean).join("\n"),
      ...(start == null ? { day } : { start, end: start + 180 }),
    });
  }

  // Run sheet: each item runs until the next one of the same function, or 30 minutes.
  const rs = rows("runsheet").map((r) => ({ r, day: fnDay.get(String(r.fn ?? "")) })).filter((x) => x.day != null && x.r.activity)
    .map((x) => ({ ...x, start: istMinutes(x.day!, x.r.time) })).filter((x) => x.start != null)
    .sort((a, b) => a.start! - b.start!);
  rs.forEach((x, i) => {
    const next = rs.slice(i + 1).find((y) => y.r.fn === x.r.fn && y.start! > x.start!);
    const end = next ? Math.min(next.start!, x.start! + 240) : x.start! + 30;
    evs.push({
      uid: "rs-" + x.r.id, summary: `${x.r.fn}: ${x.r.activity}`, start: x.start!, end, location: String(x.r.loc ?? ""),
      desc: [x.r.who ? "Responsible: " + x.r.who : "", x.r.vendor ? "Vendor: " + x.r.vendor : "", x.r.notes ?? ""].filter(Boolean).join("\n"),
    });
  });

  const me = (o.me ?? "").trim().toLowerCase();
  for (const t of rows("tasks")) {
    if (t.status === "Done" || !String(t.task ?? "").trim()) continue;
    if (me && String(t.who ?? "").trim().toLowerCase() !== me) continue;
    const day = taskDeadline(t, settings, o.today);
    if (day == null) continue;
    evs.push({ uid: "task-" + t.id, summary: "✅ " + String(t.task) + (!me && t.who ? " · " + t.who : ""), day, desc: [t.priority === "High" ? "High priority" : "", t.notes ?? ""].filter(Boolean).join("\n") });
  }

  if (o.payments) {
    for (const p of rows("payments")) {
      const day = dayNum(p.due);
      if (p.status === "Paid" || day == null) continue;
      const who = [p.payee, p.desc].filter(Boolean).join(" · ") || String(p.line ?? "Payment");
      evs.push({ uid: "pay-" + p.id, summary: "💳 Pay " + (num(p.amount) ? inr(num(p.amount)) + " " : "") + who, day, desc: p.by ? "Paid by " + p.by : "" });
    }
  }

  const now = stamp(o.now ?? new Date());
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pandora Templates//Wedding Planner//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:" + esc(o.name), "X-WR-TIMEZONE:Asia/Kolkata", "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H",
  ];
  for (const e of evs) {
    lines.push("BEGIN:VEVENT", "UID:" + esc(e.uid) + "@pandoratemplates.com", "DTSTAMP:" + now);
    if (e.start != null) lines.push("DTSTART:" + utc(e.start), "DTEND:" + utc(e.end ?? e.start + 30));
    else lines.push("DTSTART;VALUE=DATE:" + ymd(e.day!), "DTEND;VALUE=DATE:" + ymd(e.day! + 1));
    lines.push("SUMMARY:" + esc(e.summary));
    if (e.location) lines.push("LOCATION:" + esc(e.location));
    lines.push("DESCRIPTION:" + esc([e.desc, "Open the planner: " + o.url].filter(Boolean).join("\n\n")), "URL:" + o.url, "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
