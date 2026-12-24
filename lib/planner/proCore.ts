/**
 * Planner Pro: one login for a wedding planner's whole calendar, with their own name and logo on it.
 * Rules with no database, so they are easy to test. The database side is lib/planner/pro.ts.
 */
import { counts, normEmail, validEmail, type State } from "./core";
import { dayNum, taskDeadline } from "./notify";
import { heldBack, limitFor } from "@/lib/ownLimits";

export type ProPlan = { id: string; name: string; price: number; days: number; weddings: number; team: number; tagline: string; badge: string; on: boolean };
export type ProConfig = { trialDays: number; trialWeddings: number; plans: ProPlan[] };

/** Starting plans. Edit them in /admin → Wedding planner → Planner Pro plans. */
export const DEFAULT_PRO: ProConfig = {
  trialDays: 21,
  trialWeddings: 2,
  plans: [
    { id: "solo", name: "Solo", price: 9999, days: 365, weddings: 8, team: 1, tagline: "For planners working on their own", badge: "", on: true },
    { id: "studio", name: "Studio", price: 19999, days: 365, weddings: 25, team: 6, tagline: "For a small team with a full season", badge: "Most chosen", on: true },
    { id: "agency", name: "Agency", price: 39999, days: 365, weddings: 80, team: 20, tagline: "For several teams at once", badge: "", on: true },
  ],
};
/** Family members (and team) each Pro wedding may be shared with. */
export const PRO_PEOPLE = 30;

const num = (v: unknown, fb: number, min: number) => (typeof v === "number" && Number.isFinite(v) && v >= min ? Math.round(v) : fb);

/** The admin's settings over the built-in ones. A plan's code never changes, so a missing row falls back to its default. */
export function proConfig(doc: { trialDays?: unknown; trialWeddings?: unknown; plans?: unknown } | null | undefined): ProConfig {
  const rows = (Array.isArray(doc?.plans) ? doc.plans : []) as Record<string, unknown>[];
  return {
    trialDays: num(doc?.trialDays, DEFAULT_PRO.trialDays, 1),
    trialWeddings: num(doc?.trialWeddings, DEFAULT_PRO.trialWeddings, 1),
    plans: DEFAULT_PRO.plans.map((d) => {
      const r = rows.find((x) => x.planId === d.id) ?? {};
      return {
        id: d.id, name: (typeof r.name === "string" && r.name.trim()) || d.name, price: num(r.price, d.price, 1), days: num(r.days, d.days, 1),
        weddings: num(r.weddings, d.weddings, 1), team: num(r.team, d.team, 0),
        tagline: typeof r.tagline === "string" ? r.tagline : d.tagline, badge: typeof r.badge === "string" ? r.badge : d.badge, on: r.on !== false,
      };
    }),
  };
}

type StudioLike = { plan?: string | null; status?: string | null; expiresAt?: string | null; team?: { email?: string | null }[] | null; ownerEmail?: string | null; ownWeddings?: number | null; ownTeam?: number | null };
/** What a studio may do today: trial or its plan (with any limits an admin set for it alone; Infinity = no limit), until its end date. */
export function proAccess(s: StudioLike, cfg: ProConfig, now = Date.now()) {
  const until = s.expiresAt ? Date.parse(s.expiresAt) : NaN;
  const plan = s.status === "paid" ? cfg.plans.find((p) => p.id === s.plan) ?? cfg.plans[0] : null;
  const live = s.status !== "suspended" && until > now;
  return {
    status: s.status === "suspended" ? ("suspended" as const) : !live ? ("ended" as const) : plan ? ("active" as const) : ("trial" as const),
    live, plan, weddings: limitFor(s.ownWeddings, plan ? plan.weddings : cfg.trialWeddings) ?? Infinity, team: limitFor(s.ownTeam, plan ? plan.team : 1) ?? Infinity,
    /** Set for this business alone, so a bigger plan won't add more: only we can. */
    held: { weddings: heldBack(s.ownWeddings, plan ? plan.weddings : cfg.trialWeddings), team: heldBack(s.ownTeam, plan ? plan.team : 1) },
    daysLeft: Number.isNaN(until) ? 0 : Math.max(0, Math.ceil((until - now) / 864e5)),
  };
}

export type ProRole = "owner" | "team";
export function proRole(s: StudioLike, subject: string): ProRole | null {
  const e = normEmail(subject);
  if (!e || !validEmail(e)) return null;
  if (normEmail(s.ownerEmail) === e) return "owner";
  return (s.team ?? []).some((t) => normEmail(t.email) === e) ? "team" : null;
}

const text = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
/** The business details couples see. Bad values are dropped, not saved. */
export function cleanBusiness(b: Record<string, unknown>) {
  const site = text(b.website, 200);
  return {
    name: text(b.name, 60),
    phone: String(b.phone ?? "").replace(/[^\d+ ]/g, "").trim().slice(0, 20),
    website: /^https?:\/\/[^\s"'<>]+\.[^\s"'<>]+$/i.test(site) ? site : /^[\w-]+(\.[\w-]+)+(\/[^\s"'<>]*)?$/.test(site) ? `https://${site}` : "",
    color: /^#[0-9a-f]{6}$/i.test(String(b.color ?? "")) ? String(b.color).toLowerCase() : "",
  };
}
/** A small logo as the browser sends it: PNG, JPG or WebP, under 80 KB. Null when it isn't one. */
export function readLogo(v: unknown): { type: string; data: Buffer } | null {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(typeof v === "string" && v.length < 120_000 ? v : "");
  if (!m) return null;
  const data = Buffer.from(m[2], "base64");
  const ok = m[1] === "image/png" ? data.subarray(0, 4).toString("hex") === "89504e47" : m[1] === "image/jpeg" ? data.subarray(0, 2).toString("hex") === "ffd8" : data.subarray(0, 4).toString() === "RIFF" && data.subarray(8, 12).toString() === "WEBP";
  return ok && data.length <= 80_000 ? { type: m[1], data } : null;
}

/* ---------- the calendar: how each wedding is going ---------- */

type Row = Record<string, unknown>;
export type ProTodo = { kind: "task" | "pay"; text: string; day: number; left: number; amount?: number };
export type WeddingCard = {
  date: string; city: string; daysTo: number | null; guests: number; yes: number; waiting: number;
  late: number; week: number; dueWeek: number; dueLate: number; todo: ProTodo[]; next: { name: string; left: number } | null;
};
const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/[^0-9.-]/g, "")); return Number.isFinite(x) ? x : 0; };

/** One wedding's card: replies, what is late, and what falls due in the next 7 days. `today` is YYYY-MM-DD in India. */
export function weddingCard(state: State | null | undefined, today: string): WeddingCard {
  const st = (state ?? {}) as Record<string, unknown>, set = (st.settings ?? {}) as Row, tn = dayNum(today)!, wd = dayNum(set.date);
  const rows = (k: string) => (Array.isArray(st[k]) ? (st[k] as Row[]) : []);
  const g = rows("guests").filter((x) => x.name || x.group);
  const heads = (l: Row[]) => counts({ guests: l } as unknown as State).guests;
  const todo: ProTodo[] = [];
  for (const t of rows("tasks")) {
    if (t.status === "Done" || !String(t.task ?? "").trim()) continue;
    const dl = taskDeadline(t as never, set, today);
    if (dl != null && dl - tn <= 7) todo.push({ kind: "task", text: text(t.task, 120), day: dl, left: dl - tn });
  }
  for (const p of rows("payments")) {
    const dl = dayNum(p.due), amount = n(p.amount);
    if (p.status === "Paid" || amount <= 0 || dl == null || dl - tn > 7) continue;
    todo.push({ kind: "pay", text: text(p.payee || p.desc || p.line || "Payment", 120), day: dl, left: dl - tn, amount });
  }
  // After the wedding nobody needs chasing for old to-dos; unpaid bills still count.
  const open = todo.filter((x) => x.kind === "pay" || wd == null || wd >= tn).sort((a, b) => a.day - b.day);
  const fn = rows("functions").filter((f) => f.name && f.active !== "No" && (dayNum(f.date) ?? -1) >= tn).sort((a, b) => dayNum(a.date)! - dayNum(b.date)!)[0];
  const sum = (l: ProTodo[]) => l.reduce((a, x) => a + (x.amount ?? 0), 0);
  return {
    date: wd == null ? "" : String(set.date).slice(0, 10), city: text(set.city, 40), daysTo: wd == null ? null : wd - tn,
    guests: heads(g), yes: heads(g.filter((x) => x.rsvp === "Confirmed")), waiting: heads(g.filter((x) => x.invited !== "No" && x.rsvp !== "Confirmed" && x.rsvp !== "Declined")),
    late: open.filter((x) => x.kind === "task" && x.left < 0).length, week: open.filter((x) => x.kind === "task" && x.left >= 0).length,
    dueWeek: sum(open.filter((x) => x.kind === "pay" && x.left >= 0)), dueLate: sum(open.filter((x) => x.kind === "pay" && x.left < 0)),
    todo: open.slice(0, 12), next: fn ? { name: text(fn.name, 60), left: dayNum(fn.date)! - tn } : null,
  };
}
