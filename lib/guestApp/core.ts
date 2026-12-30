import { createHmac, timingSafeEqual } from "crypto";
import { BASE_FEATURES, GUEST_APP_FEATURES, guestAppPlanOf, type GuestAppFeature, type GuestAppPlanConfig } from "@/lib/guestApp/plans";
import { PACK_SQUARES } from "@/lib/guestApp/packs";
import { limitFor } from "@/lib/ownLimits";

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
  /** Bingo squares (the board takes 9, 16 or 25 of them). */
  bingo: string[];
  /** Let people without a link ask to join. */
  joins: boolean;
  /** Bingo board: 3 (3×3), 4 (4×4) or 5 (5×5). */
  bingoSize: BoardSize;
  /** A free middle square on 3×3 and 5×5 boards. */
  bingoFree: boolean;
  /** Squares for one function (by function id); functions without their own use `bingo`. */
  bingoFn: Record<string, string[]>;
  /** Minutes a guest waits between swapping bingo squares they can't do (0 = no swapping). */
  swapMins: number;
  /** What the couple promises the winners. Empty = no prize shown. */
  prizes: { bingo: string; quiz: string; overall: string };
  /** "How well do you know the couple?" questions. */
  quiz: QuizQ[];
  /** Photo challenge for any function, and one per function (by id) that wins over it. */
  prompt: string;
  prompts: Record<string, string>;
  /** Scavenger hunt: stamps guests collect by scanning QR codes at the venue. */
  hunt: string[];
  /** Question of the day, pinned at the top of the chat. */
  qotd: string;
  /** Blessings wall: "now" = everyone sees them, "after" = guests see them once the wedding is over. */
  blessings: "now" | "after";
  /** Joota chupai: guests bid for the groom's shoes; jootaDeal is the agreed price (0 = still haggling). */
  joota: boolean;
  jootaDeal: number;
  /** Song requests for the sangeet, with upvotes. */
  songs: boolean;
  /** Show the after-wedding recap now (else it opens by itself after the last function). */
  recap: boolean;
};

export type BoardSize = 3 | 4 | 5;
/** A quiz question: q, the options, and the right option's index. */
export type QuizQ = { q: string; o: string[]; a: number };

/** The starting letter for plans without the camera. */
export const DEFAULT_LETTER_NO_CAMERA =
  "Dear {name},\n\nWe can't wait to celebrate with you. This little app has everything you need for the wedding: where to be, when, and how to get there.\n\nWith love,\n{couple}";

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
/** Default wait between bingo swaps. */
export const SWAP_MINS = 5;
/** Free Royal trial a couple can start once. */
export const TRIAL_HOURS = 48;

const str = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);

const squares = (v: unknown, max = 40) => (Array.isArray(v) ? [...new Set(v.map((b) => str(b, 70)).filter(Boolean))].slice(0, max) : []);
const keyed = <T>(v: unknown, each: (x: unknown) => T | null, max = 40) => {
  const out: Record<string, T> = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  for (const [k, x] of Object.entries(v as Record<string, unknown>).slice(0, max)) {
    const key = str(k, 60), val = each(x);
    if (key && val !== null) out[key] = val;
  }
  return out;
};
const num = (v: unknown, min: number, max: number, def: number) => {
  const n = Math.round(Number(v));
  return v !== undefined && v !== null && v !== "" && Number.isFinite(n) && n >= min && n <= max ? n : def;
};

export function cleanQuiz(raw: unknown): QuizQ[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => {
      const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
      const o = (Array.isArray(r.o) ? r.o : []).map((y) => str(y, 60)).filter(Boolean).slice(0, 4);
      const a = Math.round(Number(r.a));
      return { q: str(r.q, 140), o, a: a >= 0 && a < o.length ? a : 0 };
    })
    .filter((x) => x.q && x.o.length >= 2)
    .slice(0, 15);
}

export function cleanSettings(raw: unknown): AppSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const off = Array.isArray(r.off) ? (r.off.filter((f) => (GUEST_APP_FEATURES as readonly string[]).includes(String(f)) && !BASE_FEATURES.includes(f as GuestAppFeature)) as GuestAppFeature[]) : [];
  const bingo = squares(r.bingo);
  const pz = (r.prizes && typeof r.prizes === "object" ? r.prizes : {}) as Record<string, unknown>;
  return {
    on: r.on === undefined ? true : Boolean(r.on),
    letter: typeof r.letter === "string" ? str(r.letter, 1500) : DEFAULT_LETTER,
    shots: num(r.shots, 1, MAX_SHOTS, 10),
    review: Boolean(r.review),
    camAlways: Boolean(r.camAlways),
    off: [...new Set(off)],
    bingo: bingo.length ? bingo : DEFAULT_BINGO,
    joins: r.joins === undefined ? true : Boolean(r.joins),
    bingoSize: boardSize(r.bingoSize),
    bingoFree: Boolean(r.bingoFree),
    bingoFn: keyed(r.bingoFn, (x) => { const l = squares(x); return l.length ? l : null; }),
    swapMins: num(r.swapMins, 0, 120, SWAP_MINS),
    prizes: { bingo: str(pz.bingo, 120), quiz: str(pz.quiz, 120), overall: str(pz.overall, 120) },
    quiz: cleanQuiz(r.quiz),
    prompt: str(r.prompt, 100),
    prompts: keyed(r.prompts, (x) => str(x, 100) || null),
    hunt: (Array.isArray(r.hunt) ? r.hunt.map((x) => str(x, 40)).filter(Boolean) : []).slice(0, 12),
    qotd: str(r.qotd, 200),
    blessings: r.blessings === "now" ? "now" : "after",
    joota: Boolean(r.joota),
    jootaDeal: num(r.jootaDeal, 0, 10_000_000, 0),
    songs: r.songs === undefined ? true : Boolean(r.songs),
    recap: Boolean(r.recap),
  };
}

/** The plan in force: a paid plan past its end date falls back to Free. */
export function effectivePlan(cfg: GuestAppPlanConfig, app: { plan?: string | null; expiresAt?: string | null; ownFamilies?: number | null }, now = Date.now()) {
  const expired = app.expiresAt ? new Date(app.expiresAt).getTime() <= now : false;
  const plan = guestAppPlanOf(cfg, expired ? "free" : app.plan);
  // Families an admin set for this wedding alone. Plans write "no limit" as 0, and so does this.
  return typeof app.ownFamilies === "number" ? { ...plan, families: limitFor(app.ownFamilies, null) ?? 0 } : plan;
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
  if (!/^(_?[a-z0-9-]{1,100}|@screen)$/.test(who)) return null;
  const want = sig(secret, appId, who);
  return given.length === want.length && timingSafeEqual(Buffer.from(given), Buffer.from(want)) ? who : null;
}

/** The "family" a key names for the venue screen (projector page): it shows the wedding, not one family. */
export const SCREEN = "@screen";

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

export const boardSize = (n: unknown): BoardSize => (Number(n) === 4 ? 4 : Number(n) === 5 ? 5 : 3);
/** The free middle square's index, or -1 (only odd boards have a middle). */
export const freeCell = (size: BoardSize, free: boolean) => (free && size % 2 === 1 ? (size * size - 1) / 2 : -1);
export const FREE_SQUARE = "★ Free";
/** The squares a function's boards are drawn from. */
export const bingoPool = (s: Pick<AppSettings, "bingo" | "bingoFn">, fn: string) => (s.bingoFn[fn]?.length ? s.bingoFn[fn] : s.bingo);

/** Every square a board may use: the couple's, then the defaults and the packs, so even a 5×5 board and swaps fill up. */
function fullPool(prompts: string[], need: number) {
  const list = [...new Set(prompts.length ? prompts : DEFAULT_BINGO)];
  for (const p of DEFAULT_BINGO) if (list.length < need && !list.includes(p)) list.push(p);
  for (const p of PACK_SQUARES) if (list.length < need && !list.includes(p)) list.push(p);
  return list;
}

/**
 * A guest's board for one function: the couple's squares shuffled the same way every time for that guest.
 * size 3 without a free square gives the same board as before sizes existed. `swaps` (cell → how many times the
 * guest swapped it) replaces those cells with squares that aren't on the board yet.
 */
export function bingoBoard(prompts: string[], seed: string, size: BoardSize = 3, free = false, swaps: Record<string, number> = {}) {
  const n = size * size, mid = freeCell(size, free), need = mid >= 0 ? n - 1 : n;
  const list = fullPool(prompts, need);
  const rnd = seeded(seed);
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  const board = list.slice(0, need);
  if (mid >= 0) board.splice(mid, 0, FREE_SQUARE);
  for (const cell of Object.keys(swaps).map(Number).filter((c) => Number.isInteger(c) && c >= 0 && c < n && c !== mid).sort((a, b) => a - b)) {
    const times = Math.min(50, Math.max(0, Math.round(Number(swaps[cell]) || 0)));
    const gone: string[] = [];
    for (let k = 1; k <= times; k++) {
      const next = swapCandidates(prompts, board, gone, need);
      if (!next.length) break;
      gone.push(board[cell]);
      board[cell] = next[Math.floor(seeded(`${seed}:swap:${cell}:${k}`)() * next.length)];
    }
  }
  return board;
}

/** Squares a swap could bring in: not on the board, and not one this cell already had. */
export function swapCandidates(prompts: string[], board: string[], gone: string[] = [], need = board.length) {
  const pool = [...new Set([...fullPool(prompts, need), ...DEFAULT_BINGO, ...PACK_SQUARES])];
  const fresh = pool.filter((p) => !board.includes(p) && !gone.includes(p));
  return fresh.length ? fresh : pool.filter((p) => !board.includes(p));
}

/** How long (ms) a guest still waits before the next swap; 0 = they can swap now. */
export const swapWait = (lastSwapAt: unknown, mins: number, now = Date.now()) => {
  const at = Number(lastSwapAt) || 0;
  return at ? Math.max(0, at + mins * 60_000 - now) : 0;
};

/** Rows, columns and both diagonals of a board. */
export function winLines(size: BoardSize = 3) {
  const out: number[][] = [];
  for (let r = 0; r < size; r++) out.push(Array.from({ length: size }, (_, c) => r * size + c));
  for (let c = 0; c < size; c++) out.push(Array.from({ length: size }, (_, r) => r * size + c));
  out.push(Array.from({ length: size }, (_, i) => i * size + i));
  out.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));
  return out;
}
export const cleanMarks = (raw: unknown, cells = 9) =>
  [...new Set((Array.isArray(raw) ? raw : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < cells))].sort((a, b) => a - b);
export const bingoLines = (marks: number[], size: BoardSize = 3, free = -1) => winLines(size).filter((l) => l.every((i) => i === free || marks.includes(i))).length;
/** Every square on the card marked. */
export const fullCard = (marks: number[], size: BoardSize = 3, free = -1) => {
  for (let i = 0; i < size * size; i++) if (i !== free && !marks.includes(i)) return false;
  return true;
};

/* ---------- points, badges and the two sides ---------- */
export type GuestStats = {
  marks: number; lines: number; full: number; quiz: number; photos: number; stamps: number;
  votes: number; guessWins: number; blessed: number; songs: number; chats: number;
};
export const emptyStats = (): GuestStats => ({ marks: 0, lines: 0, full: 0, quiz: 0, photos: 0, stamps: 0, votes: 0, guessWins: 0, blessed: 0, songs: 0, chats: 0 });
export const POINTS = { mark: 1, line: 5, full: 10, quiz: 3, photo: 1, stamp: 3, vote: 1, guessWin: 10, bless: 2, song: 1 };

/** One family's points across every game. Chat earns no points (it would reward spam); a blessing counts once, songs up to 3. */
export const scoreOf = (s: GuestStats) =>
  s.marks * POINTS.mark + s.lines * POINTS.line + s.full * POINTS.full + s.quiz * POINTS.quiz + s.photos * POINTS.photo + s.stamps * POINTS.stamp +
  s.votes * POINTS.vote + s.guessWins * POINTS.guessWin + Math.min(1, s.blessed) * POINTS.bless + Math.min(3, s.songs) * POINTS.song;

export type Badge = { id: string; icon: string; name: string };
/** Badges a family has earned, most impressive first (the first is their title on the leaderboard). */
export function badgesOf(s: GuestStats, game: { quiz: number; hunt: number }): Badge[] {
  const out: Badge[] = [];
  const add = (ok: boolean, id: string, icon: string, name: string) => { if (ok) out.push({ id, icon, name }); };
  add(s.full > 0, "full", "🃏", "Full house");
  add(game.hunt > 0 && s.stamps >= game.hunt, "explorer", "🗺️", "Explorer");
  add(game.quiz > 0 && s.quiz >= Math.ceil(game.quiz * 0.8), "expert", "🧠", "Couple expert");
  add(s.guessWins > 0, "oracle", "🔮", "Fortune teller");
  add(s.photos >= 5, "paparazzi", "📸", "Paparazzi");
  add(s.lines > 0, "bingo", "🎯", "Bingo!");
  add(s.votes >= 3, "voice", "🗳️", "Voice of the people");
  add(s.songs > 0, "dj", "🎶", "DJ");
  add(s.blessed > 0, "blessing", "💌", "Well-wisher");
  add(s.chats >= 10, "chatty", "💬", "Chatterbox");
  return out;
}

/* ---------- predictions ("what time will the baraat arrive?") ---------- */
/** A guess as a number: "7:45 pm" → minutes after midnight, "120" → 120. NaN if it isn't one. */
export function guessValue(raw: unknown) {
  const s = String(raw ?? "").trim().toLowerCase();
  const t = /^(\d{1,2}):(\d{2})\s*(am|pm)?$/.exec(s) || /^(\d{1,2})\s*(am|pm)$/.exec(s);
  if (t) {
    let h = +t[1];
    const m = t.length === 4 ? +t[2] : 0, ap = t.length === 4 ? t[3] : t[2];
    if (h > 23 || m > 59) return NaN;
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    return h * 60 + m;
  }
  const n = Number(s.replace(/,/g, ""));
  return s && Number.isFinite(n) ? n : NaN;
}
/** Who guessed closest (everyone tied for closest wins). */
export function guessWinners(guesses: { by: string; v: number }[], answer: number) {
  const ok = guesses.filter((g) => Number.isFinite(g.v));
  if (!ok.length || !Number.isFinite(answer)) return [];
  const best = Math.min(...ok.map((g) => Math.abs(g.v - answer)));
  return ok.filter((g) => Math.abs(g.v - answer) === best).map((g) => g.by);
}

/* ---------- scavenger hunt ---------- */
const stampSig = (secret: string, appId: string, i: number) => createHmac("sha256", `${secret}:guest-app-stamp`).update(`${appId}:${i}`).digest("base64url").slice(0, 8);
/** The code printed in stamp i's QR code: "<i>.<signature>". */
export const stampCode = (secret: string, appId: string, i: number) => `${i}.${stampSig(secret, appId, i)}`;
/** Which stamp a scanned code is, or -1. */
export function readStamp(secret: string, appId: string, raw: unknown, count: number) {
  const m = /^(\d{1,2})\.([\w-]{8})$/.exec(String(raw ?? ""));
  if (!m || +m[1] >= count) return -1;
  const want = stampSig(secret, appId, +m[1]);
  return timingSafeEqual(Buffer.from(m[2]), Buffer.from(want)) ? +m[1] : -1;
}

/** The wedding is over 6 hours after the last function starts (the recap opens then). */
export function weddingOver(dates: string[], now = Date.now()) {
  const t = dates.map(istTime).filter((x) => !Number.isNaN(x));
  return t.length > 0 && now > Math.max(...t) + 6 * 3600_000;
}

/* ---------- reactions ---------- */
export const REACTIONS = ["❤️", "😂", "🔥", "🙏", "😍"];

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

/** Where a family sits, by function id: "Table 4", or "Table 4 and Table 5" (from the planner's Seating page). */
export function tablesOf(ps: Row | null | undefined, family: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!ps || !family || ps.features?.seating === false) return out;
  const mine = new Set(rows(ps, "guests").filter((g) => String(g.group || g.name || "") === family && g.rsvp !== "Declined").map((g) => String(g.id)));
  for (const t of rows(ps, "tables")) {
    if (!rows(ps, "seats").some((s) => s.table === t.id && mine.has(String(s.guest)))) continue;
    const fn = String(t.fn ?? ""), name = String(t.name || "Table").slice(0, 40);
    out[fn] = out[fn] ? `${out[fn]} and ${name}` : name;
  }
  return out;
}
