/**
 * Wedding planner (/planner): pure logic shared by the API routes and tests.
 * No database or server-only imports here.
 */
import { createHmac, timingSafeEqual } from "crypto";
import { heldBack, limitFor } from "@/lib/ownLimits";

/** Row collections inside a planner's data. Every row has a string `id`. */
export const COLLS = [
  "functions", "guests", "hotels", "vehicles", "roomAlloc", "transAlloc", "budgetCats", "budgetLines",
  "vendors", "payments", "tasks", "rituals", "runsheet", "shagun", "milni", "shopping", "people",
  "tables", "seats", "perfs", "rehears",
] as const;
export type Coll = (typeof COLLS)[number];

/** Single-value settings stored beside the rows. */
export const TOP_KEYS = ["settings", "totalBudget", "cat", "team", "msg", "lists", "cols", "features", "msgs", "sangeet", "guestIds"] as const;
export type TopKey = (typeof TOP_KEYS)[number];

/** Collections a plan can cap, with the label shown to customers and in /admin. */
export const LIMITS = {
  guests: "Guests",
  vendors: "Vendor quotes",
  payments: "Payments",
  tasks: "Tasks",
  functions: "Functions",
  hotels: "Hotel room types",
  vehicles: "Vehicles",
  shopping: "Shopping items",
  shagun: "Shagun entries",
  runsheet: "Run sheet activities",
  rituals: "Ritual items",
  milni: "Milni pairs",
} as const;
export type LimitKey = keyof typeof LIMITS;
export const LIMIT_KEYS = Object.keys(LIMITS) as LimitKey[];

/** null / undefined = unlimited. */
export type Limits = Partial<Record<LimitKey, number | null>>;

/** What a planner may hold: every capped list, and the family members its owner may add. */
export type AllLimits = Limits & { collaborators?: number | null };
export const ALL_LIMIT_KEYS = ["collaborators", ...LIMIT_KEYS] as const;
/** Limits an admin set for this planner alone (Customer planners → Limits for this planner only). */
export type OwnLimits = Partial<Record<(typeof ALL_LIMIT_KEYS)[number], number | null>>;

/**
 * Where a planner keeps each: ownGuests, ownCollaborators… One field each and not a group, because the app's saves
 * leave them out of the write (keepOwnLimits), and a group left out is written back empty.
 */
export const ownField = (k: string) => `own${k[0].toUpperCase()}${k.slice(1)}`;
export const ownLimitsOf = (doc: Record<string, unknown>): OwnLimits => Object.fromEntries(ALL_LIMIT_KEYS.flatMap((k) => (typeof doc[ownField(k)] === "number" ? [[k, doc[ownField(k)] as number]] : [])));

/** The plan's limits with this planner's own ones on top. `held`: the ones a bigger plan wouldn't raise. */
export function planLimits(plan: { limits: Limits; collaborators: number }, own: OwnLimits | null | undefined) {
  const base: AllLimits = { ...plan.limits, collaborators: plan.collaborators };
  const limits: Limits = {};
  for (const k of LIMIT_KEYS) limits[k] = limitFor(own?.[k], base[k]);
  return { limits, collaborators: limitFor(own?.collaborators, plan.collaborators), held: ALL_LIMIT_KEYS.filter((k) => heldBack(own?.[k], base[k])) };
}

export type Row = Record<string, unknown> & { id: string };
export type State = Partial<Record<Coll, Row[]>> & Partial<Record<TopKey, unknown>>;

/** One change sent by the app: upsert/delete a row, set a setting, or replace everything (import / restore). */
export type Op = { c: Coll; id: string; r: Row | null } | { k: TopKey; v: unknown } | { replace: State };

const isColl = (c: unknown): c is Coll => typeof c === "string" && (COLLS as readonly string[]).includes(c);
const isTop = (k: unknown): k is TopKey => typeof k === "string" && (TOP_KEYS as readonly string[]).includes(k);
const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);

export const MAX_STATE_BYTES = 3_000_000; // keeps each save well under the server's request-size limit
const MAX_ROW_BYTES = 12_000;
const MAX_OPS = 5000;

export class PlannerError extends Error {
  constructor(message: string, public status = 400, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

function cleanRow(id: unknown, r: unknown): Row {
  if (typeof id !== "string" || !id || id.length > 40) throw new PlannerError("Invalid row id");
  if (!isObj(r)) throw new PlannerError("Invalid row");
  if (JSON.stringify(r).length > MAX_ROW_BYTES) throw new PlannerError("A row is too large");
  return { ...r, id };
}

/** A whole planner as sent by the app (import / restore / first save): only known keys, valid rows. */
export function cleanState(input: unknown): State {
  if (!isObj(input)) throw new PlannerError("Invalid planner data");
  const out: State = {};
  for (const c of COLLS) {
    const rows = input[c];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) throw new PlannerError(`Invalid ${c}`);
    const seen = new Set<string>();
    out[c] = rows.map((r) => cleanRow((r as Row)?.id, r)).filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true)));
  }
  for (const k of TOP_KEYS) if (input[k] !== undefined) out[k] = input[k];
  if (JSON.stringify(out).length > MAX_STATE_BYTES) throw new PlannerError("The planner is too large to save", 413);
  return out;
}

/** Applies the app's changes on top of the saved planner. Rows merge one by one, so two people editing different rows never overwrite each other. */
export function applyOps(state: State, ops: unknown): State {
  if (!Array.isArray(ops) || ops.length > MAX_OPS) throw new PlannerError("Invalid changes");
  let next: State = { ...state };
  const touched = new Set<Coll>();
  for (const op of ops as Record<string, unknown>[]) {
    if (!isObj(op)) throw new PlannerError("Invalid change");
    if ("replace" in op) {
      next = cleanState(op.replace);
      touched.clear();
      continue;
    }
    if ("k" in op) {
      if (!isTop(op.k)) throw new PlannerError("Unknown setting");
      next[op.k] = op.v;
      continue;
    }
    if (!isColl(op.c)) throw new PlannerError("Unknown list");
    if (!touched.has(op.c)) {
      next[op.c] = [...(next[op.c] ?? [])];
      touched.add(op.c);
    }
    const rows = next[op.c]!;
    const i = rows.findIndex((r) => r.id === op.id);
    if (op.r === null) {
      if (i >= 0) rows.splice(i, 1);
    } else {
      const row = cleanRow(op.id, op.r);
      if (i >= 0) rows[i] = row;
      else rows.push(row);
    }
  }
  if (JSON.stringify(next).length > MAX_STATE_BYTES) throw new PlannerError("The planner is too large to save", 413);
  return next;
}

/** People on one guest row: the guest, and `plus` who come with them without a name (same rule as heads() in planner-app/core.js). */
export const heads = (g: Record<string, unknown>) => 1 + Math.min(49, Math.max(0, Math.floor(parseFloat(String(g.plus ?? "")) || 0)));

/** How much of each capped list the planner has: rows, or people for guests. */
export function counts(state: State | null | undefined): Record<LimitKey, number> {
  const out = {} as Record<LimitKey, number>;
  for (const k of LIMIT_KEYS) {
    const rows = state?.[k as Coll];
    out[k] = Array.isArray(rows) ? (k === "guests" ? rows.filter((g) => g.name || g.group).reduce((t, g) => t + heads(g), 0) : rows.length) : 0;
  }
  return out;
}

/**
 * The first plan limit this change would break, or null. A list that is already over its limit
 * (e.g. after a downgrade) can still be edited and trimmed; it just can't grow.
 */
export function overLimit(before: State, after: State, limits: Limits) {
  const b = counts(before), a = counts(after);
  for (const k of LIMIT_KEYS) {
    const lim = limits[k];
    if (lim == null || lim < 0) continue;
    if (a[k] > lim && a[k] > b[k]) return { key: k, label: LIMITS[k], limit: lim, count: a[k] };
  }
  return null;
}

/* ---------- run sheet shared by link ---------- */

export type SharedContact = { name: string; role: string; phone: string };
export type SharedRunSheet = {
  names: string; date: string; city: string;
  functions: { name: string; date: string; time: string; venue: string; dress: string; items: { time: string; activity: string; who: string; vendor: string; loc: string; done: boolean }[] }[];
  contacts: SharedContact[];
  /** The wedding planner running it (Planner Pro). */
  brand?: { name: string; phone: string; logo: string };
};

const str = (v: unknown, max = 200) => (v == null ? "" : String(v)).slice(0, max);
const rowsOf = (s: State, c: Coll) => (Array.isArray(s[c]) ? (s[c] as Row[]) : []);
const starred = (r: Row) => r.star === "Yes" && str(r.phone).replace(/\D/g, "").length >= 6;

/**
 * What a run sheet link shows: functions, the run sheet and the contacts the couple starred. Nothing else
 * (no guests, money or notes) leaves the planner. Empty when the couple switched the run sheet or the link off.
 */
export function runSheetView(state: State | null | undefined): SharedRunSheet | null {
  const s = (state ?? {}) as State;
  const f = (s.features ?? {}) as Record<string, unknown>;
  if (f.sharelink !== true || f.runsheet === false) return null;
  const set = (s.settings ?? {}) as Record<string, unknown>;
  const names = set.bride || set.groom ? `${str(set.bride) || "Bride"} & ${str(set.groom) || "Groom"}` : "Our wedding";
  const rs = rowsOf(s, "runsheet");
  const functions = rowsOf(s, "functions")
    .filter((x) => x.name && x.active !== "No")
    .map((x) => ({
      name: str(x.name, 80), date: str(x.date, 10), time: str(x.time, 5), venue: str(x.venue), dress: str(x.dress),
      items: rs.filter((r) => r.fn === x.name)
        .map((r) => ({ time: str(r.time, 5), activity: str(r.activity, 300), who: str(r.who, 80), vendor: str(r.vendor, 80), loc: str(r.loc, 120), done: r.status === "Done" }))
        .sort((a, b) => (a.time || "99").localeCompare(b.time || "99")),
    }))
    .filter((x) => x.items.length)
    .sort((a, b) => `${a.date || "9"}${a.time}`.localeCompare(`${b.date || "9"}${b.time}`));
  const contacts: SharedContact[] = [];
  const add = (name: unknown, role: unknown, phone: unknown) => { if (name && !contacts.some((c) => c.name === str(name, 80))) contacts.push({ name: str(name, 80), role: str(role, 80), phone: str(phone, 30) }); };
  rowsOf(s, "people").filter(starred).forEach((r) => add(r.name, r.role, r.phone));
  rowsOf(s, "vendors").filter(starred).forEach((r) => add(r.vendor || r.contact, [r.line, r.vendor && r.contact ? r.contact : ""].filter(Boolean).join(" · "), r.phone));
  rowsOf(s, "hotels").filter(starred).forEach((r) => add(r.hotel, ["Hotel", r.contact].filter(Boolean).join(" · "), r.phone));
  rowsOf(s, "vehicles").filter(starred).forEach((r) => add(r.operator, ["Transport", r.contact].filter(Boolean).join(" · "), r.phone));
  return { names: str(names, 120), date: str(set.date, 10), city: str(set.city, 80), functions, contacts };
}

/* ---------- sign-in ---------- */

export const normEmail = (e: unknown) => String(e ?? "").trim().toLowerCase();

/* ---------- Photos and Invite pages: who may edit ---------- */

/** Planner pages with their own permission: the photo gallery dashboard, the invite editor, and guests' photo IDs. */
export const SECTIONS = ["photos", "invite", "ids"] as const;
export type Section = (typeof SECTIONS)[number];
/** photos / invite: "yes" or "no" once the couple has chosen (stored as text, so an untouched person stays "not chosen"). */
export type Collaborator = { email?: string | null; role?: string | null; photos?: string | boolean | null; invite?: string | boolean | null; ids?: string | boolean | null; hide?: string | null };

/**
 * May this family member edit the photos / the invite? The couple chooses per person in Sharing. Until they do,
 * people who "can edit" the planner may edit both and "view only" people may edit neither.
 */
export function sectionAccess(c: Collaborator | null | undefined, section: Section) {
  if (!c) return false;
  const v = c[section];
  if (v === "yes" || v === true) return true;
  if (v === "no" || v === false) return false;
  // Photo IDs are private: nobody but the couple sees them until the couple says so.
  if (section === "ids") return false;
  return c.role !== "viewer";
}

/** The same, for whoever is signed in: the owner always may, support never edits. */
export function canEditSection(p: { id?: unknown; ownerEmail?: string | null; collaborators?: Collaborator[] | null }, subject: string, section: Section) {
  // An admin's edit pass for this planner (see adminEditToken) may do what the owner may.
  if (p.id !== undefined && p.id !== null && subject === `admin:${String(p.id)}`) return true;
  const email = normEmail(subject);
  if (!email || email.startsWith("support:")) return false;
  if (normEmail(p.ownerEmail) === email) return true;
  return sectionAccess((p.collaborators ?? []).find((c) => normEmail(c.email) === email), section);
}
/* ---------- pages the couple hides from one family member ---------- */

/** Pages that can be hidden from one person, and the saved data behind each. The server leaves that data out for them. */
export const HIDE_PAGES = { budget: ["budgetCats", "budgetLines"], vendors: ["vendors"], payments: ["payments"], shagun: ["shagun"] } as const;
export type HidePage = keyof typeof HIDE_PAGES;
const HIDE_KEYS = Object.keys(HIDE_PAGES) as HidePage[];
/** Stored on the collaborator as text, e.g. "budget,payments". */
export const hideList = (v: unknown): HidePage[] => String(v ?? "").split(",").map((x) => x.trim()).filter((x): x is HidePage => (HIDE_KEYS as string[]).includes(x));
/** The pages hidden from whoever is signed in. Never for the owner or support. */
export function hiddenFor(p: { ownerEmail?: string | null; collaborators?: Collaborator[] | null }, subject: string): HidePage[] {
  const email = normEmail(subject);
  if (!email || email.startsWith("support:") || email.startsWith("admin:") || normEmail(p.ownerEmail) === email) return [];
  return hideList((p.collaborators ?? []).find((c) => normEmail(c.email) === email)?.hide);
}
type Hidden = { colls: Set<string>; keys: Set<string> };
export function hiddenParts(pages: HidePage[]): Hidden {
  const colls = new Set<string>(pages.flatMap((pg) => HIDE_PAGES[pg] as readonly string[]));
  return { colls, keys: new Set(pages.includes("budget") ? ["totalBudget"] : []) };
}
/** The planner as this person may see it. */
export function stripHidden(state: State | null | undefined, h: Hidden): State | null {
  if (!state || (!h.colls.size && !h.keys.size)) return state ?? null;
  const out = { ...state } as Record<string, unknown>;
  for (const k of [...h.colls, ...h.keys]) delete out[k];
  return out as State;
}
/** Their changes as others see them, minus anything on a hidden page. */
export function stripOps(ops: Op[], h: Hidden): Op[] {
  if (!h.colls.size && !h.keys.size) return ops;
  return ops.flatMap((o): Op[] => ("replace" in o ? [{ replace: stripHidden(o.replace, h) as State }] : "c" in o ? (h.colls.has(o.c) ? [] : [o]) : h.keys.has(o.k) ? [] : [o]));
}
/** Refuses changes to a hidden page; a whole-planner replace (import, restore) keeps the hidden pages as they are. */
export function guardOps(ops: Op[], h: Hidden, before: State): Op[] {
  if (!h.colls.size && !h.keys.size) return ops;
  return ops.map((o) => {
    if ("replace" in o) {
      const r = { ...o.replace } as Record<string, unknown>;
      for (const k of [...h.colls, ...h.keys]) { if ((before as Record<string, unknown>)[k] === undefined) delete r[k]; else r[k] = (before as Record<string, unknown>)[k]; }
      return { replace: r as State };
    }
    if (("c" in o && h.colls.has(o.c)) || ("k" in o && h.keys.has(o.k))) throw new PlannerError("That page is hidden for you", 403);
    return o;
  });
}

export const validEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 160;

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();
const sign = (secret: string, data: string) => createHmac("sha256", `planner:${secret}`).update(data).digest("base64url");
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Session token: "<base64 subject>.<expiry>.<signature>". The subject is the customer's email,
 * or "support:<plannerId>" for a read-only support view opened from /admin.
 */
export function makeToken(secret: string, subject: string, ttlMs: number, now = Date.now()) {
  const exp = String(now + ttlMs);
  const head = `${b64(subject)}.${exp}`;
  return `${head}.${sign(secret, head)}`;
}

export function readToken(secret: string, token: string | null | undefined, now = Date.now()): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [s, exp, sig] = parts;
  if (!same(sig, sign(secret, `${s}.${exp}`))) return null;
  if (!(Number(exp) > now)) return null;
  try {
    return unb64(s);
  } catch {
    return null;
  }
}

export const hashCode = (secret: string, email: string, code: string) => sign(secret, `code:${email}:${code}`);
export const codesMatch = (a: string, b: string) => same(a, b);

/* ---------- plans ---------- */

export type PlanStatus = "trial" | "active" | "expired" | "suspended";

export function effectiveStatus(p: { status?: string | null; expiresAt?: string | null }, now = Date.now()): PlanStatus {
  if (p.status === "suspended") return "suspended";
  if (p.expiresAt && new Date(p.expiresAt).getTime() <= now) return "expired";
  return p.status === "paid" ? "active" : "trial";
}

export const daysLeft = (expiresAt?: string | null, now = Date.now()) =>
  expiresAt ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 864e5)) : null;

export const addDays = (from: Date | number, days: number) => new Date(new Date(from).getTime() + days * 864e5);

/** Expiry after paying for `days` more: renewing the same plan early adds to the time left; anything else starts today. */
export function newExpiry(current: { expiresAt?: string | null; status?: string | null; plan?: string | null }, planId: string, days: number, now = Date.now()) {
  const left = current.expiresAt ? new Date(current.expiresAt).getTime() : 0;
  const start = current.status === "paid" && current.plan === planId && left > now ? left : now;
  return addDays(start, days);
}

/** "Added 2 guests · Updated vendor" etc., written by the server when the app sends no summary. */
export function describeOps(ops: Op[]) {
  const n: Record<string, { a: number; u: number; d: number }> = {};
  for (const op of ops) {
    if ("replace" in op) return "Replaced the whole planner";
    const key = "k" in op ? op.k : op.c;
    n[key] ??= { a: 0, u: 0, d: 0 };
    if ("k" in op) n[key].u++;
    else if (op.r === null) n[key].d++;
    else n[key].u++;
  }
  return Object.entries(n)
    .map(([k, v]) => [v.d && `deleted ${v.d} ${k}`, v.u && `updated ${v.u} ${k}`].filter(Boolean).join(", "))
    .join(" · ")
    .replace(/^./, (c) => c.toUpperCase());
}
