/**
 * Pandora HostBook: pure helpers (no database), shared by the server and the app, and covered by tests/hostbook.test.ts.
 */
import { FIELD_FEATURES, KINDS, type FeatureKey, type FieldType, type Kind } from "./features";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- records are loose JSON
export type Rec = Record<string, any> & { id: string; kind: Kind };

export class HostBookError extends Error {
  constructor(message: string, public status = 400, public extra: Record<string, unknown> = {}) { super(message); }
}

/* ---------- dates (YYYY-MM-DD, India time) ---------- */

export const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
export const istDay = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const t = (day: string) => Date.parse(day + "T00:00:00Z");
export const dayDiff = (a: string, b: string) => Math.round((t(b) - t(a)) / 864e5);
export const addDays = (day: string, n: number) => new Date(t(day) + n * 864e5).toISOString().slice(0, 10);
export function addMonths(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}
export const monthOf = (day: string) => day.slice(0, 7);
export const nights = (b: { start?: string; end?: string; [k: string]: unknown }) => (isDay(b.start) && isDay(b.end) ? Math.max(0, dayDiff(b.start, b.end)) : 0);
/** Nights of [start, end) that fall inside [from, to] (both inclusive days). */
export function nightsIn(b: { start?: string; end?: string; [k: string]: unknown }, from: string, to: string) {
  if (!isDay(b.start) || !isDay(b.end)) return 0;
  const s = b.start > from ? b.start : from;
  const lastNight = addDays(b.end, -1);
  const e = lastNight < to ? lastNight : to;
  return e < s ? 0 : dayDiff(s, e) + 1;
}
export const overlaps = (a: { start: string; end: string }, b: { start: string; end: string }) => a.start < b.end && b.start < a.end;

/* ---------- cleaning input ---------- */

const MAX_TEXT = 300, MAX_LONG = 5000;
function clean(type: FieldType, v: unknown): unknown {
  switch (type) {
    case "text": return String(v ?? "").trim().slice(0, MAX_TEXT);
    case "long": return String(v ?? "").slice(0, MAX_LONG);
    case "phone": return String(v ?? "").replace(/[^\d+ ]/g, "").trim().slice(0, 20);
    case "num": { const n = Number(v); return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0; }
    case "bool": return v === true || v === "true";
    case "date": return isDay(v) ? v : "";
    case "ref": return /^[\w-]{1,40}$/.test(String(v ?? "")) ? String(v) : "";
    case "list": return Array.isArray(v) ? v.slice(0, 100).map((x) => String(x ?? "").slice(0, MAX_TEXT)).filter(Boolean) : [];
    case "json": {
      try {
        const s = JSON.stringify(v ?? null);
        return s.length <= 20_000 ? JSON.parse(s) : null;
      } catch { return null; }
    }
  }
}

/**
 * Keeps only the known fields of a kind, each cleaned to its type. Fields that need a feature the plan lacks are left out,
 * so a locked feature can't be written through the API.
 */
export function cleanRecord(kind: Kind, data: Record<string, unknown>, has: (f: FeatureKey) => boolean) {
  const fields = KINDS[kind].fields as Record<string, FieldType>;
  const gated = FIELD_FEATURES[kind] ?? {};
  const out: Record<string, unknown> = {};
  for (const [k, type] of Object.entries(fields)) {
    if (!(k in data)) continue;
    const need = (gated as Record<string, FeatureKey>)[k];
    if (need && !has(need)) continue;
    out[k] = clean(type, data[k]);
  }
  return out;
}

export const maskId = (n: unknown) => {
  const s = String(n ?? "").replace(/\s/g, "");
  return s.length <= 4 ? s : "•••• " + s.slice(-4);
};

/* ---------- repeating tasks ---------- */

export type Unit = "day" | "week" | "month" | "year" | "once";
export function nextDue(due: string, every: number, unit: string): string | null {
  const n = Math.max(1, Math.round(every || 1));
  if (unit === "once") return null;
  if (unit === "day") return addDays(due, n);
  if (unit === "week") return addDays(due, 7 * n);
  if (unit === "year") return addMonths(due, 12 * n);
  return addMonths(due, n);
}
export function repeatLabel(every: number, unit: string) {
  if (unit === "once") return "One time";
  const n = Math.max(1, Math.round(every || 1));
  const u = { day: "day", week: "week", month: "month", year: "year" }[unit] ?? "month";
  return n === 1 ? `Every ${u}` : `Every ${n} ${u}s`;
}

/* ---------- iCal (Airbnb / Booking.com export links) ---------- */

/** How many calendars HostBook reads per listing. The same flat can be on several sites, with more than one Airbnb listing. */
export const MAX_CALENDARS = 10;
export type IcalEvent = { uid: string; start: string; end: string; summary: string; description: string };
const icalDay = (v: string) => {
  const m = /(\d{4})(\d{2})(\d{2})/.exec(v);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
};
export function parseIcal(text: string): IcalEvent[] {
  const lines = String(text).replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
  const out: IcalEvent[] = [];
  let cur: Partial<IcalEvent> | null = null;
  for (const line of lines) {
    if (line.startsWith("BEGIN:VEVENT")) cur = {};
    else if (line.startsWith("END:VEVENT")) {
      if (cur && cur.start && cur.end && cur.end > cur.start) out.push({ uid: cur.uid || `${cur.start}-${cur.end}`, start: cur.start, end: cur.end, summary: cur.summary ?? "", description: cur.description ?? "" });
      cur = null;
    } else if (cur) {
      const i = line.indexOf(":");
      if (i < 0) continue;
      const key = line.slice(0, i).split(";")[0].toUpperCase();
      const val = line.slice(i + 1);
      if (key === "UID") cur.uid = val.trim().slice(0, 200);
      else if (key === "DTSTART") cur.start = icalDay(val);
      else if (key === "DTEND") cur.end = icalDay(val);
      else if (key === "SUMMARY") cur.summary = val.replace(/\\,/g, ",").trim().slice(0, 200);
      else if (key === "DESCRIPTION") cur.description = val.replace(/\\n/g, "\n").replace(/\\,/g, ",").slice(0, 1000);
    }
  }
  return out;
}
/** Airbnb sends "Reserved" for bookings and "Airbnb (Not available)" for dates the host blocked. */
export const icalIsBlock = (e: IcalEvent) => /not available|blocked|closed/i.test(e.summary);
/** Airbnb's description has "Phone Number (Last 4 Digits): 1234". */
export const icalPhoneLast4 = (e: IcalEvent) => /Last 4 Digits\)?:\s*(\d{4})/i.exec(e.description)?.[1] ?? "";

/* ---------- plans & checkout ---------- */

export type PlanLite = { id: string; planId: string; name: string; price: number; isFree: boolean; listings: number; staff: number; idDays: number; hostChoosesIdDays: boolean; features: FeatureKey[]; active: boolean; sortOrder: number };

/**
 * What a host pays for a plan for a year:
 * - same plan, still running → renewal: full price + extra listings, one more year on top;
 * - a dearer plan while a paid one is running → only the difference (plus newly added extra listings), same end date;
 * - otherwise → full price + extra listings, a year from today.
 */
export function planQuote(opts: { current: PlanLite | null; expiresAt: string | null; extraNow: number; target: PlanLite; extra: number; extraPrice: number; now?: number }) {
  const now = opts.now ?? Date.now();
  const running = Boolean(opts.current && !opts.current.isFree && opts.expiresAt && Date.parse(opts.expiresAt) > now);
  const extra = Math.max(0, Math.min(200, Math.round(opts.extra || 0)));
  const yearMs = 365 * 864e5;
  if (running && opts.current!.id === opts.target.id) {
    return { kind: "renew" as const, amount: opts.target.price + extra * opts.extraPrice, expiresAt: new Date(Date.parse(opts.expiresAt!) + yearMs).toISOString(), extra };
  }
  if (running && opts.target.price > opts.current!.price) {
    const added = Math.max(0, extra - opts.extraNow);
    return { kind: "upgrade" as const, amount: opts.target.price - opts.current!.price + added * opts.extraPrice, expiresAt: opts.expiresAt!, extra };
  }
  return { kind: "new" as const, amount: opts.target.price + extra * opts.extraPrice, expiresAt: new Date(now + yearMs).toISOString(), extra };
}

/* ---------- WhatsApp ---------- */

export const fillTemplate = (body: string, vars: Record<string, string | number | undefined>) =>
  String(body).replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined || vars[k] === "" ? m : String(vars[k])));
export const waLink = (phone: string, text: string) => {
  let p = String(phone || "").replace(/\D/g, "");
  if (p.length === 10) p = "91" + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
};

/* ---------- what only Airbnb's own booking page shows ---------- */

/** The host's page for this stay on Airbnb, where the guest's full phone number is; "" when it isn't an Airbnb booking with a code. */
export const airbnbStayUrl = (b: Record<string, unknown>) => {
  const code = String(b.ref ?? "").trim().toUpperCase();
  return b.source === "Airbnb" && /^HM[A-Z0-9]{6,12}$/.test(code) ? `https://www.airbnb.com/hosting/stay/${code}` : "";
};
/** The last 4 digits calendar sync wrote in the notes ("Phone ends 4417 (from Airbnb)"). */
export const syncedLast4 = (notes: unknown) => /Phone ends (\d{4}) \(from /.exec(String(notes ?? ""))?.[1] ?? "";
/** Whether to offer adding the number from Airbnb: no number yet, and the stay isn't long over (Airbnb hides it soon after checkout). */
export const wantsAirbnbPhone = (b: Record<string, unknown>, phone: unknown, today: string) =>
  Boolean(airbnbStayUrl(b)) && b.status !== "blocked" && b.status !== "cancelled" && !String(phone ?? "").trim() && String(b.end ?? "") >= addDays(today, -2);

/* ---------- money & reports ---------- */

/** What the host keeps from a booking (the platform payout). Falls back to gross − platform fee. */
export const bookingIncome = (b: Rec) => (Number(b.payout) || Math.max(0, (Number(b.gross) || 0) - (Number(b.platformFee) || 0)));
/** What reaches the bank: the payout less income tax the platform held back. Reports keep using `bookingIncome`, as that tax is still the host's income. */
export const bankPayout = (b: Rec) => Math.max(0, bookingIncome(b) - (Number(b.taxHeld) || 0));
const live = (b: Rec) => b.kind === "booking" && b.status !== "cancelled" && b.status !== "blocked";

export type Report = {
  from: string; to: string; income: number; bookingIncome: number; otherIncome: number; expenses: number; profit: number;
  nights: number; available: number; occupancy: number; adr: number; revpar: number; bookings: number;
  byCategory: { name: string; amount: number }[]; bySource: { name: string; amount: number; count: number }[];
  byMonth: { month: string; income: number; expenses: number; profit: number }[];
  /** Listings in use, plus archived ones that had money in or out in this period. */
  byListing: { id: string; name: string; archived: boolean; income: number; expenses: number; profit: number; nights: number; occupancy: number }[];
  /** Money that belongs to no listing above (other income saved for "All", deleted listings), so the rows add up to the total. */
  unlinked: { income: number; expenses: number };
  gst: number; platformFees: number;
};

/** How much of a shared expense (no listing) counts here: all of it for the account, an even share for a listing in use, none for an archived one. */
function sharedPart(items: Rec[], listingId: string) {
  if (!listingId) return 1;
  const listings = items.filter((x) => x.kind === "listing");
  return listings.find((l) => l.id === listingId)?.archived ? 0 : 1 / Math.max(1, listings.filter((l) => !l.archived).length);
}

/**
 * Income, expenses and occupancy for a date range. A booking's payout is spread over its nights, so a stay across two
 * months counts in both. Expenses with no listing count for "all listings" (and are split evenly in the per-listing view).
 */
export function buildReport(items: Rec[], from: string, to: string, listingId = ""): Report {
  const listings = items.filter((x) => x.kind === "listing" && (!x.archived || x.id === listingId) && (!listingId || x.id === listingId));
  const days = dayDiff(from, to) + 1;
  const months = new Map<string, { income: number; expenses: number }>();
  for (let d = from.slice(0, 7) + "-01"; d <= to; d = addMonths(d, 1)) months.set(monthOf(d), { income: 0, expenses: 0 });
  const m = (day: string) => months.get(monthOf(day));
  const per = new Map(items.filter((x) => x.kind === "listing" && (!listingId || x.id === listingId)).map((l) => [l.id, { id: l.id, name: String(l.name || "Listing"), archived: !!l.archived, income: 0, expenses: 0, nights: 0 }]));
  const none = { income: 0, expenses: 0, nights: 0 };
  const rowOf = (id: string) => per.get(id) ?? none;
  const inUse = [...per.values()].filter((p) => !p.archived);
  const part1 = sharedPart(items, listingId);
  const cat = new Map<string, number>(), src = new Map<string, { amount: number; count: number }>();
  let bIncome = 0, oIncome = 0, exp = 0, n = 0, count = 0, gst = 0, fees = 0;

  for (const b of items) {
    if (!live(b) || (listingId && b.listingId !== listingId)) continue;
    const total = nights(b), inside = nightsIn(b, from, to);
    if (!total || !inside) continue;
    const share = inside / total, money = bookingIncome(b) * share;
    bIncome += money; n += inside; gst += (Number(b.taxes) || 0) * share; fees += (Number(b.platformFee) || 0) * share;
    if (b.start >= from && b.start <= to) count++;
    const s = src.get(b.source || "Other") ?? { amount: 0, count: 0 };
    s.amount += money; s.count += b.start >= from && b.start <= to ? 1 : 0; src.set(b.source || "Other", s);
    const p = rowOf(b.listingId); p.income += money; p.nights += inside;
    // Spread over the months the nights fall in.
    for (let d = b.start > from ? b.start : from; d < b.end && d <= to; d = addDays(d, 1)) { const mm = m(d); if (mm) mm.income += bookingIncome(b) / total; }
  }
  for (const x of items) {
    if (!isDay(x.date) || x.date < from || x.date > to) continue;
    if (listingId && x.listingId !== listingId && !((x.kind === "expense" || x.kind === "maint") && !x.listingId)) continue;
    const amt = Number(x.amount ?? x.cost) || 0;
    if (x.kind === "income") { oIncome += amt; const mm = m(x.date); if (mm) mm.income += amt; rowOf(x.listingId).income += amt; }
    // Expenses and repairs with no listing are shared: in a single-listing report, its even share counts.
    if (x.kind === "expense" || (x.kind === "maint" && amt && x.status !== "planned")) {
      const shared = !x.listingId;
      const part = shared ? amt * part1 : amt;
      exp += part; cat.set(x.kind === "maint" ? "Maintenance & repairs" : x.category || "Other", (cat.get(x.kind === "maint" ? "Maintenance & repairs" : x.category || "Other") ?? 0) + part);
      const mm = m(x.date); if (mm) mm.expenses += part;
      if (shared && inUse.length) for (const p of inUse) p.expenses += part / inUse.length;
      else rowOf(x.listingId).expenses += part;
    }
  }
  const avail = days * Math.max(1, listings.length);
  const r2 = (v: number) => Math.round(v);
  return {
    from, to, income: r2(bIncome + oIncome), bookingIncome: r2(bIncome), otherIncome: r2(oIncome), expenses: r2(exp), profit: r2(bIncome + oIncome - exp),
    nights: n, available: avail, occupancy: listings.length ? Math.round((n / avail) * 1000) / 10 : 0, adr: n ? r2(bIncome / n) : 0, revpar: r2(bIncome / avail), bookings: count,
    byCategory: [...cat].map(([name, amount]) => ({ name, amount: r2(amount) })).sort((a, b) => b.amount - a.amount),
    bySource: [...src].map(([name, v]) => ({ name, amount: r2(v.amount), count: v.count })).sort((a, b) => b.amount - a.amount),
    byMonth: [...months].map(([month, v]) => ({ month, income: r2(v.income), expenses: r2(v.expenses), profit: r2(v.income - v.expenses) })),
    byListing: [...per.values()].filter((p) => !p.archived || p.income || p.expenses || p.nights).map((p) => ({ ...p, income: r2(p.income), expenses: r2(p.expenses), profit: r2(p.income - p.expenses), occupancy: Math.round((p.nights / days) * 1000) / 10 })),
    unlinked: { income: r2(none.income), expenses: r2(none.expenses) },
    gst: r2(gst), platformFees: r2(fees),
  };
}

export type ReportEntry = { id: string; kind: "booking" | "income" | "expense" | "maint"; date: string; listingId: string; category: string; note: string; nights: number; amount: number; full: number; shared: boolean };

/**
 * The bookings, other income, expenses and repairs behind buildReport's totals, newest first. `amount` is what counts in
 * the report (money out is negative): the nights inside the dates, or one listing's share of a shared expense. `full` is the whole amount.
 */
export function reportEntries(items: Rec[], from: string, to: string, listingId = ""): ReportEntry[] {
  const out: ReportEntry[] = [], part = sharedPart(items, listingId);
  for (const x of items) {
    const base = { id: x.id, listingId: x.listingId || "", nights: 0, shared: false };
    if (live(x)) {
      const inside = nightsIn(x, from, to);
      if (!inside || (listingId && x.listingId !== listingId)) continue;
      const full = bookingIncome(x);
      out.push({ ...base, kind: "booking", date: x.start, category: x.source || "Other", note: x.guestName || "", nights: inside, amount: (full * inside) / nights(x), full });
    } else if (x.kind === "income" || x.kind === "expense" || x.kind === "maint") {
      if (!isDay(x.date) || x.date < from || x.date > to || (x.kind === "maint" && x.status === "planned")) continue;
      const shared = x.kind !== "income" && !x.listingId;
      if (listingId && x.listingId !== listingId && !shared) continue;
      const full = Number(x.amount ?? x.cost) || 0, amount = shared ? full * part : full;
      if (!amount) continue;
      if (x.kind === "income") out.push({ ...base, kind: "income", date: x.date, category: x.source || "Other income", note: x.note || "", amount, full });
      else out.push({ ...base, kind: x.kind, date: x.date, category: x.kind === "maint" ? "Maintenance & repairs" : x.category || "Other", note: (x.kind === "maint" ? [x.title, x.note] : [x.vendor, x.note]).filter(Boolean).join(" · "), amount: -amount, full, shared });
    }
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

/** Owner statement for one listing and month: what the manager earned and what the owner is owed. */
export function ownerStatement(items: Rec[], listingId: string, month: string, commissionPct: number) {
  const from = month + "-01", to = addDays(addMonths(from, 1), -1);
  const r = buildReport(items, from, to, listingId);
  const ownExpenses = items.filter((x) => x.kind === "expense" && x.listingId === listingId && isDay(x.date) && x.date >= from && x.date <= to);
  const expenses = ownExpenses.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const commission = Math.round((r.income * Math.max(0, Math.min(100, commissionPct || 0))) / 100);
  const bookings = items.filter((b) => live(b) && b.listingId === listingId && nightsIn(b, from, to) > 0).sort((a, b) => a.start.localeCompare(b.start));
  return { from, to, income: r.income, nights: r.nights, commission, expenses: Math.round(expenses), due: Math.round(r.income - commission - expenses), bookings, expenseRows: ownExpenses };
}

/* ---------- CSV ---------- */

export function toCsv(rows: (string | number | null | undefined)[][]) {
  return rows.map((r) => r.map((c) => {
    const s = String(c ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\r\n");
}

export const inr = (n: number) => { const v = Math.round(Number(n) || 0); return (v < 0 ? "−₹" : "₹") + Math.abs(v).toLocaleString("en-IN"); };

/* ---------- ID, phone and email checks (check-in form and guest editor) ---------- */

// Verhoeff check digit: the last digit of every Aadhaar number is one, so a single wrong digit is caught.
const VD = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const VP = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
export function verhoeffOk(num: string) {
  let c = 0;
  const d = num.split("").reverse().map(Number);
  for (let i = 0; i < d.length; i++) c = VD[c][VP[i % 8][d[i]]];
  return c === 0;
}

/** Rules for each ID type. `example` is shown as the placeholder. */
export const ID_RULES: Record<string, { example: string; hint: string }> = {
  Aadhaar: { example: "1234 5678 9012", hint: "12 digits" },
  Passport: { example: "A1234567", hint: "Indian: 1 letter + 7 digits" },
  "Driving licence": { example: "PB65 20110012345", hint: "State code + numbers, e.g. PB65 20110012345" },
  "Voter ID": { example: "ABC1234567", hint: "3 letters + 7 digits" },
  PAN: { example: "ABCDE1234F", hint: "5 letters, 4 digits, 1 letter" },
  Other: { example: "", hint: "" },
};

/**
 * Checks and tidies an ID number for its type. Returns the cleaned value (Aadhaar spaced in groups of four, others in
 * capitals without spaces) or an error to show next to the field. Empty is allowed here; "required" is checked separately.
 */
export function checkId(type: string, raw: unknown, opts: { indian?: boolean } = {}): { value: string; error?: string } {
  const s = String(raw ?? "").trim();
  if (!s) return { value: "" };
  const compact = s.replace(/[\s-]/g, "").toUpperCase();
  switch (type) {
    case "Aadhaar": {
      if (!/^\d+$/.test(compact)) return { value: s, error: "Aadhaar has only digits" };
      if (compact.length !== 12) return { value: s, error: `Aadhaar has 12 digits (this has ${compact.length})` };
      if (/^[01]/.test(compact) || !verhoeffOk(compact)) return { value: s, error: "This isn't a valid Aadhaar number. Please check the digits" };
      return { value: compact.replace(/(\d{4})(?=\d)/g, "$1 ") };
    }
    case "PAN":
      return /^[A-Z]{5}\d{4}[A-Z]$/.test(compact) ? { value: compact } : { value: s, error: "PAN looks like ABCDE1234F (5 letters, 4 digits, 1 letter)" };
    case "Voter ID":
      return /^[A-Z]{3}\d{7}$/.test(compact) ? { value: compact } : { value: s, error: "Voter ID (EPIC) looks like ABC1234567 (3 letters, 7 digits)" };
    case "Driving licence":
      return /^[A-Z]{2}\d{2}[A-Z0-9]{9,14}$/.test(compact) ? { value: compact } : { value: s, error: "Driving licence starts with the state code and 2 digits, e.g. PB65 20110012345" };
    case "Passport":
      if (opts.indian !== false) return /^[A-Z]\d{7}$/.test(compact) ? { value: compact } : { value: s, error: "Indian passport numbers are 1 letter + 7 digits, e.g. A1234567" };
      return /^[A-Z0-9]{6,9}$/.test(compact) ? { value: compact } : { value: s, error: "Passport number should be 6–9 letters or digits" };
    default:
      return /^[A-Z0-9/]{4,20}$/.test(compact) ? { value: compact } : { value: s, error: "ID number should be 4–20 letters or digits" };
  }
}

/** Indian mobile (10 digits starting 6–9, optional +91/0) or an international number with +country code. */
export function checkPhone(raw: unknown): { value: string; error?: string } {
  const s = String(raw ?? "").trim();
  if (!s) return { value: "" };
  const plus = s.startsWith("+");
  const d = s.replace(/\D/g, "");
  if (!plus || d.startsWith("91")) {
    const local = d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 11 && d.startsWith("0") ? d.slice(1) : d;
    if (local.length === 10 && /^[6-9]/.test(local)) return { value: `${local.slice(0, 5)} ${local.slice(5)}` };
    if (!plus) return { value: s, error: "Enter a 10-digit mobile number (or add + and the country code)" };
  }
  return d.length >= 8 && d.length <= 15 ? { value: `+${d}` } : { value: s, error: "Phone number looks too short or too long" };
}

export function checkEmail(raw: unknown): { value: string; error?: string } {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return { value: "" };
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) ? { value: s } : { value: s, error: "This email doesn't look right" };
}

export const isIndian = (nationality: unknown) => !String(nationality ?? "").trim() || /^(india|indian|in|bharat|bhartiya)$/i.test(String(nationality).trim());

/** Check-in fields whose format is checked while the guest types. */
export const TYPED_CHECKS = ["idNumber", "passport", "phone", "email"] as const;
export type TypedCheck = (typeof TYPED_CHECKS)[number];

/**
 * The same format check `checkGuest` runs on send, for one field while the guest types it. `ok` = filled in and looks
 * right; `error` = what to show next to the field. An empty field gets neither: whether it's needed is checked on send.
 */
export function checkTyped(k: TypedCheck, g: Record<string, unknown>): { ok: boolean; error?: string } {
  const raw = g[k];
  if (!String(raw ?? "").trim()) return { ok: false };
  const indian = isIndian(g.nationality);
  const r =
    k === "idNumber" ? checkId(String(g.idType || "Other"), raw, { indian })
    : k === "passport" ? checkId("Passport", raw, { indian })
    : k === "phone" ? checkPhone(raw)
    : checkEmail(raw);
  return r.error ? { ok: false, error: r.error } : { ok: true };
}

/** Fields a host can make required on the check-in form. Name is always required. */
export const CHECKIN_FIELDS = [
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "address", label: "Home address" },
  { key: "city", label: "City" },
  { key: "nationality", label: "Nationality" },
  { key: "gender", label: "Gender" },
  { key: "age", label: "Age" },
  { key: "id", label: "ID type & number" },
  { key: "idFront", label: "ID photo (front)" },
  { key: "idBack", label: "ID photo (back)" },
] as const;
export type CheckinField = (typeof CHECKIN_FIELDS)[number]["key"];
export const DEFAULT_REQUIRED: CheckinField[] = ["phone", "id", "idFront"];
export const CHECKIN_FIELD_KEYS = CHECKIN_FIELDS.map((f) => f.key) as CheckinField[];
/** The ID fields. How many guests must give them is set separately (`checkinIdGuests`). */
export const ID_FIELDS: CheckinField[] = ["id", "idFront", "idBack"];
/** Most guests a host can ask IDs from by number; above this it's "all guests". */
export const MAX_ID_GUESTS = 10;
/** `idGuests` 0 = every guest must give an ID; otherwise only the first N (main guest first), the rest are optional. */
export const idNeeded = (index: number, idGuests: number) => !(idGuests > 0) || index < idGuests;
export const cleanIdGuests = (n: unknown) => { const v = Math.round(Number(n)); return Number.isFinite(v) && v > 0 ? Math.min(MAX_ID_GUESTS, v) : 0; };
/** A booking's own choice (set on the booking screen) wins; blank = the account's default from Settings. */
export const bookingIdGuests = (booking: unknown, account: unknown) => (String(booking ?? "").trim() === "" ? cleanIdGuests(account) : cleanIdGuests(booking));
/** Choices for "Guest IDs needed": value is the number as text, "0" = all guests. */
export const ID_GUEST_OPTIONS = [
  { value: "0", label: "All guests" },
  { value: "1", label: "Main guest only" },
  ...Array.from({ length: MAX_ID_GUESTS - 1 }, (_, n) => ({ value: String(n + 2), label: `First ${n + 2} guests` })),
];
export const idGuestsLabel = (n: number) => ID_GUEST_OPTIONS.find((o) => o.value === String(cleanIdGuests(n)))?.label ?? "All guests";

/**
 * ID sides a guest has covered. A PDF or Word file under "front" usually holds the whole ID, so it counts for the back too;
 * so does a photo ticked "front and back in one image" (`both`).
 */
export function idSides(photos: { side: string; format?: string; both?: boolean }[]): string[] {
  const sides = photos.map((p) => p.side);
  if (photos.some((p) => p.side === "front" && (p.both || (p.format && p.format !== "jpg")))) sides.push("back");
  return [...new Set(sides)];
}

/**
 * Checks one guest on the check-in form. `main` = the first guest; `all` = rules apply to every guest (otherwise only
 * the main guest gets the required checks; formats are always checked). `idRequired`, when given, decides the ID
 * fields on their own (see `idNeeded`). Returns field → error.
 */
export function checkGuest(g: Record<string, unknown>, opts: { required: CheckinField[]; all: boolean; main: boolean; idRequired?: boolean; photos?: string[]; hadPhotos?: string[]; hadId?: boolean }) {
  const err: Record<string, string> = {};
  const others = opts.main || opts.all;
  const ids = opts.idRequired ?? others;
  const req = new Set(opts.required.filter((k) => (ID_FIELDS.includes(k) ? ids : others)));
  if (!String(g.name ?? "").trim()) err.name = "Name is needed";
  const phone = checkPhone(g.phone); if (phone.error) err.phone = phone.error;
  const email = checkEmail(g.email); if (email.error) err.email = email.error;
  const indian = isIndian(g.nationality);
  const id = checkId(String(g.idType || "Other"), g.idNumber, { indian }); if (id.error) err.idNumber = id.error;
  if (g.passport) { const p = checkId("Passport", g.passport, { indian }); if (p.error) err.passport = p.error; }
  // Phone is only ever required for the main guest (children and partners often have none).
  if (req.has("phone") && opts.main && !String(g.phone ?? "").trim()) err.phone = "Phone is needed";
  for (const k of ["email", "address", "city", "nationality", "gender"] as const) if (req.has(k) && !String(g[k] ?? "").trim()) err[k] = "Needed";
  if (req.has("age") && !(Number(g.age) > 0)) err.age = "Needed";
  if (req.has("id") && !opts.hadId && (!g.idType || !String(g.idNumber ?? "").trim())) err.idNumber = "ID number is needed";
  const have = new Set([...(opts.photos ?? []), ...(opts.hadPhotos ?? [])]);
  if (req.has("idFront") && !have.has("front")) err.idFront = "Photo of the ID (front) is needed";
  if (req.has("idBack") && !have.has("back")) err.idBack = "Photo of the ID (back) is needed";
  return err;
}

/* ---------- account statement (every rupee in and out, like a bank statement) ---------- */

export type StatementRow = {
  id: string; date: string; kind: "booking" | "income" | "expense" | "maint"; title: string; sub: string; listingId: string;
  moneyIn: number; moneyOut: number; balance: number;
};

/**
 * All money in (booking payouts on the check-in date, other income) and out (expenses, paid repairs) between two dates,
 * oldest first, with a running balance that starts from everything before `from`. With a listing, only that listing's
 * rows (shared expenses with no listing are left out).
 */
export function buildStatement(items: Rec[], from: string, to: string, opts: { listingId?: string; names?: (id: string) => string } = {}) {
  const name = opts.names ?? (() => "");
  const lines: Omit<StatementRow, "balance">[] = [];
  for (const x of items) {
    if (opts.listingId && x.listingId !== opts.listingId) continue;
    if (x.kind === "booking" && x.status !== "cancelled" && x.status !== "blocked" && isDay(x.start)) {
      const amt = bookingIncome(x);
      if (!amt) continue;
      const fee = Number(x.platformFee) || 0;
      lines.push({ id: x.id, date: x.start, kind: "booking", title: `Booking: ${x.guestName || "Guest"}`, sub: [x.source, `${nights(x)} night${nights(x) === 1 ? "" : "s"}`, fee ? `fee ${inr(fee)}` : ""].filter(Boolean).join(" · "), listingId: x.listingId ?? "", moneyIn: amt, moneyOut: 0 });
    } else if (x.kind === "income" && isDay(x.date) && Number(x.amount)) {
      lines.push({ id: x.id, date: x.date, kind: "income", title: x.source || "Other income", sub: x.note ?? "", listingId: x.listingId ?? "", moneyIn: Number(x.amount), moneyOut: 0 });
    } else if (x.kind === "expense" && isDay(x.date) && Number(x.amount)) {
      lines.push({ id: x.id, date: x.date, kind: "expense", title: x.category || "Expense", sub: [x.vendor, x.method, x.note].filter(Boolean).join(" · "), listingId: x.listingId ?? "", moneyIn: 0, moneyOut: Number(x.amount) });
    } else if (x.kind === "maint" && isDay(x.date) && Number(x.cost) && x.status !== "planned") {
      lines.push({ id: x.id, date: x.date, kind: "maint", title: `Repair: ${x.title || "Maintenance"}`, sub: x.vendor ?? "", listingId: x.listingId ?? "", moneyIn: 0, moneyOut: Number(x.cost) });
    }
  }
  // Same day: money in before money out, then by creation order, so the balance reads naturally.
  lines.sort((a, b) => a.date.localeCompare(b.date) || (b.moneyIn ? 1 : 0) - (a.moneyIn ? 1 : 0));
  const r2 = (v: number) => Math.round(v * 100) / 100;
  let balance = 0;
  const rows: StatementRow[] = [];
  for (const l of lines) {
    balance = r2(balance + l.moneyIn - l.moneyOut);
    if (l.date < from) continue;
    if (l.date > to) break;
    rows.push({ ...l, sub: l.sub || (l.listingId ? name(l.listingId) : ""), balance });
  }
  const opening = r2(lines.filter((l) => l.date < from).reduce((s, l) => s + l.moneyIn - l.moneyOut, 0));
  const moneyIn = r2(rows.reduce((s, r) => s + r.moneyIn, 0)), moneyOut = r2(rows.reduce((s, r) => s + r.moneyOut, 0));
  return { from, to, opening, moneyIn, moneyOut, closing: r2(opening + moneyIn - moneyOut), rows };
}
