import { createHmac, timingSafeEqual } from "crypto";
import { BASE_FEATURES, GUEST_APP_FEATURES, guestAppPlanOf, type GuestAppFeature, type GuestAppPlanConfig } from "@/lib/guestApp/plans";

/*
 * The wedding guest app: pure helpers (no database), shared by the server and the tests.
 * Each family opens /w/<invite link>/<key>. The key is "<guest slug>.<signature>", so a link can't be guessed from a
 * family's name. Visitors the couple let in from the join page get "_<request id>.<signature>".
 */

export type AppSettings = {
  /** The couple switched the app on. */
  on: boolean;
  /** Personal letter; {name} = the family, {couple} = the couple's names. */
  letter: string;
  /** Disposable camera: shots per guest per function. */
  shots: number;
  /** Camera photos wait for the couple's OK before others see them. */
  review: boolean;
  /** Camera works any day (else only around each function's date). */
  camAlways: boolean;
  /** Parts the couple switched off. */
  off: GuestAppFeature[];
  /** Bingo squares (the board takes 9 of them). */
  bingo: string[];
  /** Let people without a link ask to join. */
  joins: boolean;
};

export const DEFAULT_LETTER =
  "Dear {name},\n\nWe can't wait to celebrate with you. This little app has everything you need for the wedding: where to be and when, your stay, and a camera to capture the moments we miss.\n\nWith love,\n{couple}";

export const DEFAULT_BINGO = [
  "Dance with an uncle you just met",
  "Click a selfie with the groom",
  "Click a selfie with the bride",
  "Find someone who travelled the farthest",
  "Spot the shiniest sherwani",
  "Taste every sweet at the counter",
  "Learn a new dance step",
  "Get blessings from the eldest guest",
  "Find a guest with the same name as you",
  "Make the photographer laugh",
  "Spot a matching family outfit",
  "Sing along to an old Bollywood song",
];

export const MAX_SHOTS = 30;

const str = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);

export function cleanSettings(raw: unknown): AppSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const shots = Math.round(Number(r.shots));
  const off = Array.isArray(r.off) ? (r.off.filter((f) => (GUEST_APP_FEATURES as readonly string[]).includes(String(f)) && !BASE_FEATURES.includes(f as GuestAppFeature)) as GuestAppFeature[]) : [];
  const bingo = Array.isArray(r.bingo) ? r.bingo.map((b) => str(b, 70)).filter(Boolean).slice(0, 24) : [];
  return {
    on: r.on === undefined ? true : Boolean(r.on),
    letter: typeof r.letter === "string" ? str(r.letter, 1500) : DEFAULT_LETTER,
    shots: shots >= 1 && shots <= MAX_SHOTS ? shots : 10,
    review: Boolean(r.review),
    camAlways: Boolean(r.camAlways),
    off: [...new Set(off)],
    bingo: bingo.length ? bingo : DEFAULT_BINGO,
    joins: r.joins === undefined ? true : Boolean(r.joins),
  };
}

/** The plan in force: a paid plan past its end date falls back to Free. */
export function effectivePlan(cfg: GuestAppPlanConfig, app: { plan?: string | null; expiresAt?: string | null }, now = Date.now()) {
  const expired = app.expiresAt ? new Date(app.expiresAt).getTime() <= now : false;
  return guestAppPlanOf(cfg, expired ? "free" : app.plan);
}

/** What guests get: the plan's parts, minus what the couple switched off. */
export function featuresOn(cfg: GuestAppPlanConfig, app: { plan?: string | null; expiresAt?: string | null }, settings: AppSettings, now = Date.now()): GuestAppFeature[] {
  const plan = effectivePlan(cfg, app, now);
  const on = GUEST_APP_FEATURES.filter((f) => plan.unlocks.includes(f) && !settings.off.includes(f));
  return on.filter((f) => f !== "gallery" || on.includes("camera"));
}

/* ---------- personal keys ---------- */
const sig = (secret: string, appId: string, who: string) => createHmac("sha256", `${secret}:guest-app`).update(`${appId}:${who}`).digest("base64url").slice(0, 12);

export const makeKey = (secret: string, appId: string, who: string) => `${who}.${sig(secret, appId, who)}`;

/** The family slug (or "_<join id>") a key opens, or null if the key isn't valid for this app. */
export function readKey(secret: string, appId: string, key: unknown): string | null {
  const k = String(key ?? "");
  const dot = k.lastIndexOf(".");
  if (dot < 1 || k.length > 140) return null;
  const who = k.slice(0, dot), given = k.slice(dot + 1);
  if (!/^(_?[a-z0-9-]{1,100})$/.test(who)) return null;
  const want = sig(secret, appId, who);
  return given.length === want.length && timingSafeEqual(Buffer.from(given), Buffer.from(want)) ? who : null;
}

/* ---------- letter ---------- */
export const letterFor = (template: string, name: string, couple: string) =>
  template.replace(/\{name\}/g, name || "family").replace(/\{couple\}/g, couple || "us");

/* ---------- camera ---------- */
/** Function start "YYYY-MM-DDTHH:MM" (India time) as a timestamp, or NaN. */
export function istTime(d: unknown) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(String(d ?? ""));
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0) - 330 * 60_000;
}

/** Is the camera open for this function? From 3 hours before it starts until 6 AM (India) the next day. */
export function cameraOpen(d: unknown, now = Date.now()) {
  const start = istTime(d);
  if (Number.isNaN(start)) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d))!;
  const nextMorning = Date.UTC(+m[1], +m[2] - 1, +m[3] + 1, 6, 0) - 330 * 60_000;
  return now >= start - 3 * 3600_000 && now < nextMorning;
}

/* ---------- bingo ---------- */
function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** A guest's 3×3 board for one function: 9 of the couple's squares, shuffled the same way every time for that guest. */
export function bingoBoard(prompts: string[], seed: string) {
  const list = [...(prompts.length ? prompts : DEFAULT_BINGO)];
  for (const p of DEFAULT_BINGO) if (list.length < 9 && !list.includes(p)) list.push(p);
  const rnd = seeded(seed);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.slice(0, 9);
}

const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const cleanMarks = (raw: unknown) => [...new Set((Array.isArray(raw) ? raw : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 9))].sort();
export const bingoLines = (marks: number[]) => LINES.filter((l) => l.every((i) => marks.includes(i))).length;

/* ---------- stay & travel ---------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- planner rows are read field by field
type Row = Record<string, any>;
const rows = (ps: Row | null | undefined, c: string): Row[] => (Array.isArray(ps?.[c]) ? ps![c] : []);

export type StayOut = { hotel: string; room: string; rooms: number; in: string; out: string; roomNos: string[]; pickup: { vehicle: string; date: string; time: string; from: string } | null; drop: { date: string; time: string; to: string } | null };

/** A family's hotel, rooms, check-in/out and pickup from the wedding planner (null if nothing is planned). */
export function stayOf(ps: Row | null | undefined, family: string): StayOut | null {
  if (!ps || !family) return null;
  const rs = rows(ps, "roomAlloc").filter((a) => String(a.group ?? "") === family).sort((x, y) => String(x.in ?? "").localeCompare(String(y.in ?? "")));
  const ts = rows(ps, "transAlloc").filter((a) => String(a.group ?? "") === family).sort((x, y) => String(x.arrDate || "9").localeCompare(String(y.arrDate || "9")));
  const roomNos = rows(ps, "guests").filter((g) => String(g.group || g.name || "") === family && g.room).map((g) => String(g.room).slice(0, 20));
  if (!rs.length && !ts.length && !roomNos.length) return null;
  const types = rs.map((a) => String(a.hotelType ?? "")).filter(Boolean);
  const hotelNames = [...new Set(types.map((t) => t.split(" - ")[0]))];
  const roomTypes = [...new Set(types.map((t) => t.split(" - ").slice(1).join(" - ")).filter(Boolean))];
  const ins = rs.map((a) => String(a.in ?? "")).filter(Boolean).sort(), outs = rs.map((a) => String(a.out ?? "")).filter(Boolean).sort();
  const t = ts.find((a) => a.arrDate || a.arrTime || a.arrFrom) ?? ts[0];
  const dep = ts.find((a) => a.depDate || a.depTime || a.depTo);
  return {
    hotel: hotelNames.join(" + "),
    room: roomTypes.join(" + "),
    rooms: rs.reduce((n, a) => n + (Number(a.rooms) || 0), 0),
    in: ins[0] ?? "",
    out: outs[outs.length - 1] ?? "",
    roomNos: [...new Set(roomNos)],
    pickup: t ? { vehicle: String(t.vehicle ?? ""), date: String(t.arrDate ?? ""), time: String(t.arrTime ?? ""), from: String(t.arrFrom ?? "") } : null,
    drop: dep ? { date: String(dep.depDate ?? ""), time: String(dep.depTime ?? ""), to: String(dep.depTo ?? "") } : null,
  };
}

/** Which side a planner family is on ("bride" / "groom" / ""), from its guests' Side column. */
export function sideOf(ps: Row | null | undefined, family: string): "bride" | "groom" | "" {
  for (const g of rows(ps, "guests")) {
    if (String(g.group || g.name || "") !== family) continue;
    const s = String(g.side ?? "").toLowerCase();
    if (s.startsWith("bride")) return "bride";
    if (s.startsWith("groom")) return "groom";
  }
  return "";
}
