import "server-only";
import { createHash } from "crypto";
import type { Payload } from "payload";
import { brandOf } from "@/lib/planner/pro";
import { coupleNames, findInvite, guestSlugs, isLive, liveState, publicView, slugify, type InviteState } from "@/lib/invites";
import { PlannerError } from "@/lib/planner/core";
import { ensurePlannerGallery } from "@/lib/plannerPhotos";
import { finishUploads, startUploads } from "@/lib/photos/server";
import { publicUrl } from "@/lib/photos/s3";
import { PhotosError } from "@/lib/photos/core";
import { cleanGuestAppConfig, guestAppPlanOf, type GuestAppFeature, type GuestAppPlanConfig } from "@/lib/guestApp/plans";
import { outgrown } from "@/lib/ownLimits";
import {
  type AppSettings, type GuestStats, DEFAULT_LETTER, DEFAULT_LETTER_NO_CAMERA, REACTIONS, SCREEN, TRIAL_HOURS, badgesOf, bingoBoard, bingoLines, bingoPool, cameraOpen, cleanMarks, cleanSettings, effectivePlan, emptyStats,
  featuresOn, freeCell, fullCard, guessValue, guessWinners, letterFor, makeKey, readKey, readStamp, scoreOf, sideOf, stampCode, stayOf, tablesOf, swapCandidates, swapWait, weddingOver,
} from "@/lib/guestApp/core";
import { appSecret } from "@/lib/appSecret";
import { GAME_PACKS } from "@/lib/guestApp/packs";
import { GuestIdError, addId, idsOfFamily, removeId } from "@/lib/guestIds/server";
import { ID_TYPES, idSettings } from "@/lib/guestIds/core";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;

const A = "guest-apps" as const;
const P = "guest-app-posts" as const;
const secret = () => appSecret();
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const str = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
const idOf = (v: unknown) => String(v && typeof v === "object" ? (v as Doc).id : (v ?? ""));

export class GuestAppError extends Error {
  /** extra: more fields for the reply, e.g. how long to wait. */
  constructor(message: string, public status = 400, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export async function getGuestAppConfig(payload: Payload): Promise<GuestAppPlanConfig> {
  const g = await payload.findGlobal({ slug: "guest-app-plans" as never, depth: 0, overrideAccess: true }).catch(() => null);
  return cleanGuestAppConfig(g);
}

export async function appOfInvite(payload: Payload, inviteId: string) {
  const r = await payload.find({ collection: A, where: { invite: { equals: inviteId } }, limit: 1, depth: 0, overrideAccess: true });
  return (r.docs[0] as Doc | undefined) ?? null;
}

export const appUrl = (slug: string) => `${siteUrl()}/w/${encodeURIComponent(slug)}`;
export const familyLink = (app: Doc, slug: string, who: string) => `${appUrl(slug)}/${makeKey(secret(), String(app.id), who)}`;

/** One event as the app shows it. id is stable: the planner's function id, else the name. */
export type AppEvent = { id: string; n: string; d: string; v: string; x: string; mp: string; ic: string };
export function eventsOf(state: InviteState): AppEvent[] {
  const ev = (Array.isArray(state.ev) ? state.ev : []) as Doc[];
  return ev
    .map((e, i) => ({ id: str(e.pk, 60) || slugify(e.n) || `f${i}`, n: str(e.n, 80), d: str(e.d, 20), v: str(e.v, 200), x: str(e.x, 300), mp: /^https:\/\//.test(String(e.mp ?? "")) ? str(e.mp, 500) : "", ic: str(e.ic, 8) }))
    .sort((a, b) => (a.d || "9").localeCompare(b.d || "9"));
}

/* ---------- one write at a time ---------- */
/**
 * Runs writes that belong together one after another. Every game keeps one post per family, found and then saved, so
 * two quick taps (or two phones of one family) at the same moment could otherwise make two posts, or lose one's change.
 */
const TURNS = new Map<string, Promise<unknown>>();
export async function inTurn<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const run = (TURNS.get(key) ?? Promise.resolve()).then(fn, fn);
  const tail = run.catch(() => null);
  TURNS.set(key, tail);
  try {
    return await run;
  } finally {
    if (TURNS.get(key) === tail) TURNS.delete(key);
  }
}

/** A family's side, remembered for a minute: every phone asks for the feed every few seconds. */
const SIDES = new Map<string, { at: number; side: "bride" | "groom" | "" }>();
async function sideOfFamily(payload: Payload, invite: Doc, family: string) {
  const key = `${invite.id}:${family}`, have = SIDES.get(key);
  if (have && Date.now() - have.at < 60_000) return have.side;
  const side = sideOf((await plannerState(payload, invite))?.state, family);
  if (SIDES.size > 5000) SIDES.clear();
  SIDES.set(key, { at: Date.now(), side });
  return side;
}

/* ---------- opening the app as a guest ---------- */
export type GuestCtx = {
  invite: Doc;
  app: Doc;
  settings: AppSettings;
  cfg: GuestAppPlanConfig;
  features: GuestAppFeature[];
  who: string;
  name: string;
  family: string;
  side: "bride" | "groom" | "";
  events: AppEvent[];
  state: InviteState;
  guestSlug: string | null;
};

async function plannerState(payload: Payload, invite: Doc) {
  if (!invite.planner) return null;
  const p = (await payload.findByID({ collection: "planners", id: idOf(invite.planner), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  return p ? { planner: p, state: (p.state ?? {}) as Doc } : null;
}

/** The invite and its guest app, if the app can be opened at all (invite live, app switched on). */
export async function openApp(payload: Payload, slug: string) {
  const invite = (await findInvite(payload, str(slug, 120).toLowerCase())) as Doc | null;
  if (!invite || !isLive(invite as never)) throw new GuestAppError("This wedding app isn't open yet.", 404);
  const app = await appOfInvite(payload, String(invite.id));
  const settings = cleanSettings(app?.settings);
  if (!app || !settings.on) throw new GuestAppError("This wedding app isn't open yet.", 404);
  const cfg = await getGuestAppConfig(payload);
  return { invite, app, settings, cfg, features: featuresOn(cfg, app, settings) };
}

/** A guest's view of the app from their key, or an error if the key doesn't open it. */
export async function openAsGuest(payload: Payload, slug: string, key: unknown): Promise<GuestCtx> {
  const base = await openApp(payload, slug);
  const { invite, app, cfg } = base;
  const who = readKey(secret(), String(app.id), key);
  if (!who) throw new GuestAppError("This link doesn't open the wedding app. Ask the couple for your family's link.", 403);
  const state = liveState(invite);
  const gu = (Array.isArray(state.gu) ? state.gu : []) as Doc[];
  let name = "", family = "", guestSlug: string | null = null, side: GuestCtx["side"] = "";
  if (who.startsWith("_")) {
    const join = (await payload.findByID({ collection: P, id: who.slice(1), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
    if (!join || join.kind !== "join" || idOf(join.app) !== String(app.id)) throw new GuestAppError("This link doesn't open the wedding app.", 403);
    if (join.status === "pending") throw new GuestAppError("pending", 409);
    if (join.status !== "approved") throw new GuestAppError("The couple hasn't let this request in.", 403);
    name = str(join.name, 80);
    side = join.data?.side === "bride" || join.data?.side === "groom" ? join.data.side : "";
  } else {
    const idx = guestSlugs(gu as { n: string }[]).indexOf(who);
    if (idx < 0) throw new GuestAppError("This family is no longer on the guest list. Ask the couple for a new link.", 403);
    const plan = effectivePlan(cfg, app);
    if (plan.families > 0 && idx >= plan.families) throw new GuestAppError("The couple's plan doesn't include this family yet. Please ask them.", 403);
    name = str(gu[idx].n, 80);
    family = str(gu[idx].k, 80);
    guestSlug = who;
  }
  const view = publicView(state, guestSlug, invite.plan);
  if (family && !side) side = await sideOfFamily(payload, invite, family);
  return { ...base, who, name, family, side, events: eventsOf(view.state), state: view.state, guestSlug };
}

const camOpenOf = (ctx: GuestCtx) => Object.fromEntries(ctx.events.map((e) => [e.id, ctx.settings.camAlways || cameraOpen(e.d)]));
/** Changes when the couple changes the names, date, functions or settings, so an app left open can fetch the new ones. */
const revOf = (ctx: GuestCtx) => createHash("sha256").update(JSON.stringify([ctx.state.b, ctx.state.g, ctx.state.date, ctx.events, ctx.settings, ctx.features, ctx.side])).digest("base64url").slice(0, 10);

const rooms = (ctx: Pick<GuestCtx, "side">) => ["all", ...(ctx.side ? [ctx.side] : [])];

/** Everything the app page starts with. */
export async function startView(payload: Payload, ctx: GuestCtx) {
  const on = (f: GuestAppFeature) => ctx.features.includes(f);
  const couple = coupleNames(ctx.state);
  let stay = null, ids = null, table: Record<string, string> = {};
  if (ctx.family) {
    const ps = await plannerState(payload, ctx.invite);
    if (on("stay")) {
      stay = stayOf(ps?.state, ctx.family);
      const set = idSettings(ps?.state?.guestIds);
      if (ps && set.on) ids = { note: set.note, days: set.days, types: ID_TYPES, list: await idsOfFamily(payload, ps.planner, ctx.who), ...(ps.planner.studio ? { by: (await brandOf(payload, ps.planner))?.name ?? "" } : {}) };
    }
    table = tablesOf(ps?.state, ctx.family);
  }
  const s = ctx.settings;
  const bingo: Record<string, string[]> = {};
  if (on("games")) {
    const cards = await myCards(payload, ctx);
    for (const e of ctx.events) bingo[e.id] = boardFor(ctx, e.id, cards[e.id]?.data?.swaps);
  }
  return {
    slug: ctx.invite.slug,
    couple,
    b: str(ctx.state.b, 60),
    g: str(ctx.state.g, 60),
    date: str(ctx.state.date ?? ctx.events[0]?.d, 20),
    name: ctx.name,
    side: ctx.side,
    features: ctx.features,
    events: ctx.events,
    letter: on("letter") ? letterFor(ctx.settings.letter === DEFAULT_LETTER && !on("camera") ? DEFAULT_LETTER_NO_CAMERA : ctx.settings.letter, ctx.name, couple) : "",
    stay,
    ids,
    table,
    shots: ctx.settings.shots,
    camAlways: ctx.settings.camAlways,
    camOpen: camOpenOf(ctx),
    rev: revOf(ctx),
    bingo,
    rooms: on("chat") ? rooms(ctx) : [],
    invite: `${siteUrl()}/i/${encodeURIComponent(ctx.invite.slug)}${ctx.guestSlug ? `/${ctx.guestSlug}` : ""}`,
    guestSlug: ctx.guestSlug ?? "",
    // games
    bingoSize: s.bingoSize,
    freeCell: freeCell(s.bingoSize, s.bingoFree),
    swapMins: s.swapMins,
    prizes: s.prizes,
    quiz: on("games") ? s.quiz.map((q) => ({ q: q.q, o: q.o })) : [],
    hunt: on("games") ? s.hunt : [],
    joota: on("games") && s.joota,
    songs: on("games") && s.songs,
    prompt: on("camera") ? s.prompt : "",
    prompts: on("camera") ? s.prompts : {},
    qotd: on("chat") ? s.qotd : "",
    blessings: s.blessings,
    reactions: REACTIONS,
  };
}

/* ---------- bingo boards ---------- */
const seedOf = (ctx: Pick<GuestCtx, "app" | "who">, fn: string) => `${ctx.app.id}:${ctx.who}:${fn}`;
/** This guest's board for a function, with the squares they swapped. */
const boardFor = (ctx: Pick<GuestCtx, "app" | "who" | "settings">, fn: string, swaps?: unknown) =>
  bingoBoard(bingoPool(ctx.settings, fn), seedOf(ctx, fn), ctx.settings.bingoSize, ctx.settings.bingoFree, swaps && typeof swaps === "object" ? (swaps as Record<string, number>) : {});
async function myCards(payload: Payload, ctx: GuestCtx) {
  const r = await payload.find({ collection: P, where: { and: [{ app: { equals: ctx.app.id } }, { kind: { equals: "bingo" } }, { by: { equals: ctx.who } }] }, pagination: false, depth: 0, overrideAccess: true });
  return Object.fromEntries((r.docs as Doc[]).map((c) => [String(c.fn), c])) as Record<string, Doc>;
}

/* ---------- the feed (polled every few seconds while the app is open) ---------- */
const postOut = (p: Doc) => ({ id: String(p.id), name: str(p.name, 90), text: str(p.text, 600), room: p.room ?? "", at: p.createdAt, mine: false, pin: Boolean(p.data?.pin), re: p.data?.re ? String(p.data.re) : "" });

/* ---------- everything the games add up (shared by every guest's feed for a few seconds) ---------- */
const GAME_KINDS = ["bingo", "vote", "quiz", "stamp", "bless", "song", "bid", "react", "poll"];
type Tally = { at: number; posts: Doc[]; chatBy: string[]; photos: Doc[] };
const TALLY = new Map<string, Tally>();
const bust = (appId: unknown) => TALLY.delete(String(appId));
async function tally(payload: Payload, appId: string): Promise<Tally> {
  const have = TALLY.get(appId);
  if (have && Date.now() - have.at < 4000) return have;
  const [posts, chats, photos] = await Promise.all([
    payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { in: GAME_KINDS } }] }, sort: "createdAt", pagination: false, depth: 0, overrideAccess: true }),
    payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "chat" } }, { status: { equals: "shown" } }] }, pagination: false, depth: 0, overrideAccess: true, select: { by: true } as never }),
    payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { status: { in: ["ready", "review"] } }] }, pagination: false, depth: 0, overrideAccess: true, select: { appBy: true, status: true, guestName: true } as never }),
  ]);
  const t = { at: Date.now(), posts: posts.docs as Doc[], chatBy: (chats.docs as Doc[]).map((c) => String(c.by ?? "")), photos: photos.docs as Doc[] };
  if (TALLY.size > 200) TALLY.clear();
  TALLY.set(appId, t);
  return t;
}

type Family = { by: string; name: string; side: string; stats: GuestStats; pts: number; at: number };
/** Points, badges and sides for every family that has played, from the tally. */
function scores(t: Tally, s: AppSettings) {
  const fam = new Map<string, Family>();
  const of = (by: string, name?: string, side?: string) => {
    let f = fam.get(by);
    if (!f) fam.set(by, (f = { by, name: "", side: "", stats: emptyStats(), pts: 0, at: 0 }));
    if (name) f.name = str(name, 90);
    if (side === "bride" || side === "groom") f.side = side;
    return f;
  };
  const size = s.bingoSize, free = freeCell(size, s.bingoFree);
  const polls = new Map<string, Doc>();
  for (const p of t.posts) if (p.kind === "poll" && p.status !== "hidden") polls.set(String(p.id), p);
  const guesses = new Map<string, { by: string; v: number }[]>();
  for (const p of t.posts) {
    const by = String(p.by ?? "");
    if (!by || by === "host" || p.status === "hidden" || p.kind === "poll" || p.kind === "react") continue;
    const f = of(by, p.name, p.side);
    f.at = Math.max(f.at, Date.parse(p.updatedAt) || 0);
    const st = f.stats;
    if (p.kind === "bingo") {
      const marks = cleanMarks(p.data?.marks, size * size).filter((i) => i !== free);
      st.marks += marks.length;
      st.lines += bingoLines(marks, size, free);
      if (marks.length && fullCard(marks, size, free)) st.full++;
    } else if (p.kind === "quiz") {
      const ans = Array.isArray(p.data?.ans) ? p.data.ans : [];
      st.quiz += s.quiz.filter((q, i) => ans[i] === q.a).length;
    } else if (p.kind === "stamp") {
      if (Number(p.fn) < s.hunt.length) st.stamps++;
    } else if (p.kind === "vote") {
      const poll = polls.get(String(p.fn));
      if (!poll) continue;
      st.votes++;
      if (poll.data?.type === "guess") (guesses.get(String(p.fn)) ?? guesses.set(String(p.fn), []).get(String(p.fn))!).push({ by, v: Number(p.data?.v) });
    } else if (p.kind === "bless") st.blessed++;
    else if (p.kind === "song") st.songs++;
  }
  const winners = new Map<string, string[]>();
  for (const [id, poll] of polls) {
    if (poll.data?.type !== "guess" || poll.data?.answer === undefined || poll.data?.answer === null) continue;
    const w = guessWinners(guesses.get(id) ?? [], Number(poll.data.answer));
    winners.set(id, w);
    for (const by of w) fam.get(by)!.stats.guessWins++;
  }
  for (const by of t.chatBy) if (fam.has(by)) fam.get(by)!.stats.chats++;
  for (const ph of t.photos) if (ph.appBy && fam.has(String(ph.appBy))) fam.get(String(ph.appBy))!.stats.photos++;
  // Photo-only families (they took pictures but haven't played) still score.
  for (const ph of t.photos) if (ph.appBy && !fam.has(String(ph.appBy))) of(String(ph.appBy), ph.guestName).stats.photos++;
  const game = { quiz: s.quiz.length, hunt: s.hunt.length };
  const list = [...fam.values()];
  for (const f of list) f.pts = scoreOf(f.stats);
  list.sort((a, b) => b.pts - a.pts || a.at - b.at);
  const sides = { bride: 0, groom: 0 };
  for (const f of list) if (f.side === "bride" || f.side === "groom") sides[f.side] += f.pts;
  const row = (f: Family, who?: string) => {
    const b = badgesOf(f.stats, game);
    return { name: f.name || "A family", pts: f.pts, side: f.side, title: b[0] ? `${b[0].icon} ${b[0].name}` : "", me: f.by === who };
  };
  return { list, sides, winners, polls, game, row };
}

export async function feed(payload: Payload, ctx: GuestCtx) {
  const on = (f: GuestAppFeature) => ctx.features.includes(f);
  const s = ctx.settings;
  const appId = String(ctx.app.id);
  const [newsDocs, t] = await Promise.all([
    payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "news" } }, { status: { equals: "shown" } }] }, sort: "-createdAt", limit: 20, depth: 0, overrideAccess: true }),
    tally(payload, appId),
  ]);
  const news = newsDocs.docs as Doc[];
  const out: Doc = { news: news.map(postOut), rev: revOf(ctx) };
  // Reactions on announcements and photos: counts for everyone, and this family's own.
  const reacts: Record<string, Record<string, number>> = {}, myReacts: Record<string, string> = {};
  for (const r of t.posts) {
    if (r.kind !== "react" || !REACTIONS.includes(String(r.text))) continue;
    const m = (reacts[String(r.fn)] ??= {});
    m[r.text] = (m[r.text] ?? 0) + 1;
    if (r.by === ctx.who) myReacts[String(r.fn)] = r.text;
  }
  out.reacts = reacts;
  out.myReacts = myReacts;
  if (on("chat")) {
    const chat = (await payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "chat" } }, { status: { equals: "shown" } }, { room: { in: rooms(ctx) } }] }, sort: "-createdAt", limit: 120, depth: 0, overrideAccess: true })).docs as Doc[];
    const byId = new Map(chat.map((p) => [String(p.id), p]));
    out.chat = chat.reverse().map((p) => {
      const o = { ...postOut(p), mine: p.by === ctx.who };
      const re = o.re ? byId.get(o.re) : null;
      return { ...o, re: re ? { name: str(re.name, 60), text: str(re.text, 90) } : null };
    });
    out.pinned = out.chat.filter((m: Doc) => m.pin).slice(-3);
  }
  if (on("camera")) {
    const mine = (await payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { appBy: { equals: ctx.who } }, { status: { not_equals: "pending" } }] }, pagination: false, depth: 0, overrideAccess: true, select: { appFn: true, status: true } as never })).docs as Doc[];
    const used: Record<string, number> = {};
    for (const m of mine) used[m.appFn] = (used[m.appFn] ?? 0) + 1;
    out.used = used;
    out.camOpen = camOpenOf(ctx);
    // Photos the couple still has to OK, so a guest knows a shot arrived even though it isn't in the gallery yet.
    out.waiting = mine.filter((m) => m.status === "review").length;
  }
  if (on("gallery")) {
    const pics = (await payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { status: { equals: "ready" } }] }, sort: "-createdAt", limit: 150, depth: 0, overrideAccess: true })).docs as Doc[];
    out.gallery = pics.map(picOut(ctx.who));
  }
  const sc = scores(t, s);
  const meFam = sc.list.find((f) => f.by === ctx.who);
  out.board = sc.list.slice(0, 15).map((f) => sc.row(f, ctx.who));
  out.me = meFam ? { pts: meFam.pts, rank: sc.list.indexOf(meFam) + 1, of: sc.list.length, badges: badgesOf(meFam.stats, sc.game), stats: meFam.stats } : { pts: 0, rank: 0, of: sc.list.length, badges: [], stats: emptyStats() };
  out.sides = sc.sides.bride || sc.sides.groom ? sc.sides : null;
  if (on("games")) {
    const size = s.bingoSize, free = freeCell(size, s.bingoFree);
    const board: Record<string, { name: string; lines: number; marks: number; at: number }> = {};
    const myMarks: Record<string, number[]> = {}, swapAt: Record<string, number> = {};
    for (const c of t.posts) {
      if (c.kind !== "bingo") continue;
      const marks = cleanMarks(c.data?.marks, size * size).filter((i) => i !== free);
      if (c.by === ctx.who) {
        myMarks[c.fn] = marks;
        if (c.data?.swapAt) swapAt[c.fn] = Number(c.data.swapAt);
      }
      const b = (board[c.by] ??= { name: str(c.name, 90), lines: 0, marks: 0, at: 0 });
      b.lines += bingoLines(marks, size, free);
      b.marks += marks.length;
      b.at = Math.max(b.at, Date.parse(c.updatedAt) || 0);
    }
    out.marks = myMarks;
    out.swapAt = swapAt;
    out.leaders = Object.entries(board)
      .filter(([, b]) => b.marks > 0)
      .sort(([, x], [, y]) => y.lines - x.lines || y.marks - x.marks || x.at - y.at)
      .slice(0, 15)
      .map(([by, b]) => ({ name: b.name, lines: b.lines, marks: b.marks, me: by === ctx.who }));
    out.polls = pollsOut(t, sc, ctx.who);
    const myQuiz = t.posts.find((p) => p.kind === "quiz" && p.by === ctx.who);
    const ans: number[] = s.quiz.map((_, i) => (Array.isArray(myQuiz?.data?.ans) && Number.isInteger(myQuiz.data.ans[i]) ? myQuiz.data.ans[i] : -1));
    out.quiz = { ans, right: s.quiz.map((q, i) => (ans[i] >= 0 ? q.a : -1)) };
    out.quizBoard = sc.list.filter((f) => f.stats.quiz > 0).sort((a, b) => b.stats.quiz - a.stats.quiz || a.at - b.at).slice(0, 5).map((f) => ({ name: f.name || "A family", n: f.stats.quiz, me: f.by === ctx.who }));
    out.stamps = t.posts.filter((p) => p.kind === "stamp" && p.by === ctx.who).map((p) => Number(p.fn)).filter((i) => i < s.hunt.length);
    if (s.songs) out.songs = songsOut(t, ctx.who);
    if (s.joota) out.joota = jootaOut(t, s, ctx.who);
  }
  if (on("chat")) {
    const show = s.blessings === "now" || recapOpen(ctx);
    const bl = t.posts.filter((p) => p.kind === "bless" && p.status === "shown");
    const mine = bl.find((p) => p.by === ctx.who);
    out.blessings = { open: show, n: bl.length, list: show ? bl.slice(-60).reverse().map((p) => ({ id: String(p.id), name: str(p.name, 90), text: str(p.text, 300) })) : [], mine: mine ? str(mine.text, 300) : "" };
  }
  if (recapOpen(ctx)) out.recap = recapOf(t, sc, out.gallery ?? [], reacts);
  return out;
}

const picOut = (who: string) => (p: Doc) => ({ id: String(p.id), t: p.files?.t?.key ? publicUrl(p.files.t.key) : "", d: p.files?.d?.key ? publicUrl(p.files.d.key) : "", by: str(p.guestName, 90), fn: p.appFn ?? "", w: p.width, h: p.height, mine: p.appBy === who });

const recapOpen = (ctx: Pick<GuestCtx, "settings" | "events">) => ctx.settings.recap || weddingOver(ctx.events.map((e) => e.d));

type Scores = ReturnType<typeof scores>;
function pollsOut(t: Tally, sc: Scores, who: string) {
  const votes = t.posts.filter((p) => p.kind === "vote");
  return [...sc.polls.values()]
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
    .slice(0, 10)
    .map((p) => {
      const id = String(p.id), type = p.data?.type === "guess" ? "guess" : "poll";
      const opts: string[] = Array.isArray(p.data?.opts) ? p.data.opts : [];
      const mine = votes.find((v) => v.fn === id && v.by === who);
      const vs = votes.filter((v) => v.fn === id);
      const counts = opts.map((_, i) => vs.filter((v) => v.data?.c === i).length);
      const answered = p.data?.answer !== undefined && p.data?.answer !== null;
      const w = sc.winners.get(id) ?? [];
      return {
        id, q: str(p.text, 200), type, o: opts, closed: Boolean(p.data?.closed) || answered, total: vs.length,
        counts: type === "poll" && (mine || p.data?.closed) ? counts : null,
        mine: mine ? (type === "poll" ? mine.data?.c : str(mine.data?.g, 30)) : null,
        answer: answered ? str(p.data?.answerText ?? p.data?.answer, 30) : null,
        winners: answered ? w.map((by) => sc.list.find((f) => f.by === by)?.name || "A family").slice(0, 5) : [],
        won: answered && w.includes(who),
      };
    });
}

function songsOut(t: Tally, who: string) {
  return t.posts
    .filter((p) => p.kind === "song" && p.status === "shown")
    .map((p) => { const v: string[] = Array.isArray(p.data?.v) ? p.data.v : []; return { id: String(p.id), text: str(p.text, 80), name: str(p.name, 90), votes: v.length, mine: v.includes(who), own: p.by === who }; })
    .sort((a, b) => b.votes - a.votes)
    .slice(0, 30);
}

function jootaOut(t: Tally, s: AppSettings, who: string) {
  const bids = t.posts.filter((p) => p.kind === "bid" && p.status === "shown");
  const top = (side: string) => bids.filter((b) => b.side === side).reduce((m, b) => Math.max(m, Number(b.data?.amt) || 0), 0);
  const mine = bids.find((b) => b.by === who);
  return { bride: top("bride"), groom: top("groom"), n: bids.length, deal: s.jootaDeal, mine: mine ? Number(mine.data?.amt) || 0 : 0 };
}

/** The after-wedding recap: numbers, winners and the most-loved photos. */
function recapOf(t: Tally, sc: Scores, gallery: Doc[], reacts: Record<string, Record<string, number>>) {
  const love = (id: string) => Object.values(reacts[id] ?? {}).reduce((a, b) => a + b, 0);
  return {
    photos: t.photos.length,
    bingos: sc.list.reduce((a, f) => a + f.stats.lines, 0),
    messages: t.chatBy.length,
    blessings: t.posts.filter((p) => p.kind === "bless" && p.status === "shown").length,
    families: sc.list.length,
    votes: t.posts.filter((p) => p.kind === "vote").length,
    top: sc.list.slice(0, 3).map((f) => sc.row(f)),
    sides: sc.sides,
    best: [...gallery].sort((a, b) => love(b.id) - love(a.id)).slice(0, 9),
  };
}

/* ---------- what guests do ---------- */
const need = (ctx: GuestCtx, f: GuestAppFeature) => {
  if (!ctx.features.includes(f)) throw new GuestAppError("The couple hasn't turned this on.", 403);
};
const shownName = (ctx: GuestCtx, as: unknown) => {
  const a = str(as, 40);
  return a && a.toLowerCase() !== ctx.name.toLowerCase() ? `${a} · ${ctx.name}`.slice(0, 90) : ctx.name;
};

export async function postChat(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "chat");
  const text = str(b.text, 500);
  const room = String(b.room ?? "all");
  if (!text) throw new GuestAppError("Type a message first");
  if (!rooms(ctx).includes(room)) throw new GuestAppError("You can't post in that chat");
  const re = /^[\w-]{1,40}$/.test(String(b.re ?? "")) ? String(b.re) : "";
  await payload.create({ collection: P, data: { app: ctx.app.id, kind: "chat", room, status: "shown", by: ctx.who, name: shownName(ctx, b.as), side: ctx.side, text, ...(re ? { data: { re } } : {}) } as never, overrideAccess: true, depth: 0 });
  bust(ctx.app.id);
  return { ok: true };
}

/** One post per family for a kind (and function, poll or photo): find it to update it. */
async function mineOf(payload: Payload, ctx: GuestCtx, kind: string, fn?: string) {
  const where: Doc[] = [{ app: { equals: ctx.app.id } }, { kind: { equals: kind } }, { by: { equals: ctx.who } }];
  if (fn !== undefined) where.push({ fn: { equals: fn } });
  return ((await payload.find({ collection: P, where: { and: where } as never, limit: 1, depth: 0, overrideAccess: true })).docs[0] as Doc | undefined) ?? null;
}
async function upsert(payload: Payload, have: Doc | null, data: Doc) {
  if (have) return (await payload.update({ collection: P, id: have.id, data: data as never, overrideAccess: true, depth: 0 })) as Doc;
  return (await payload.create({ collection: P, data: data as never, overrideAccess: true, depth: 0 })) as Doc;
}
const fnOf = (ctx: GuestCtx, b: Doc) => {
  const fn = String(b.fn ?? "");
  if (!ctx.events.some((e) => e.id === fn)) throw new GuestAppError("Pick one of your functions");
  return fn;
};

export async function saveBingo(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  const fn = fnOf(ctx, b);
  const size = ctx.settings.bingoSize, free = freeCell(size, ctx.settings.bingoFree);
  const have = await mineOf(payload, ctx, "bingo", fn);
  const old = cleanMarks(have?.data?.marks, size * size).filter((i) => i !== free);
  // One square at a time (cell, on), so quick taps and a family's other phones add up. Apps opened before this send the whole card.
  let marks = old;
  if (b.cell !== undefined) {
    const cell = Math.round(Number(b.cell));
    if (!Number.isInteger(cell) || cell < 0 || cell >= size * size || cell === free) throw new GuestAppError("Pick a square on your card");
    marks = cleanMarks(b.on ? [...old, cell] : old.filter((i) => i !== cell), size * size);
  } else marks = cleanMarks(b.marks, size * size).filter((i) => i !== free);
  await upsert(payload, have, { app: ctx.app.id, kind: "bingo", fn, by: ctx.who, name: shownName(ctx, b.as), side: ctx.side, status: "shown", data: { ...(have?.data ?? {}), marks } });
  bust(ctx.app.id);
  const lines = bingoLines(marks, size, free), full = fullCard(marks, size, free);
  return { ok: true, marks, lines, full, newLine: lines > bingoLines(old, size, free), newFull: full && !fullCard(old, size, free) };
}

/**
 * Swap a bingo square the guest can't do for a new one. One swap per `swapMins` minutes per function (the couple
 * sets it; 5 by default). A done (marked) square can't be swapped, and the free square never can.
 */
export async function swapSquare(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  const fn = fnOf(ctx, b);
  const s = ctx.settings;
  if (!s.swapMins) throw new GuestAppError("The couple has turned off swapping squares.", 403);
  const size = s.bingoSize, free = freeCell(size, s.bingoFree), cell = Math.round(Number(b.cell));
  if (!Number.isInteger(cell) || cell < 0 || cell >= size * size || cell === free) throw new GuestAppError("Pick a square to swap");
  const have = await mineOf(payload, ctx, "bingo", fn);
  const marks = cleanMarks(have?.data?.marks, size * size);
  if (marks.includes(cell)) throw new GuestAppError("You've done that one! Swap a square you haven't done yet.");
  const wait = swapWait(have?.data?.swapAt, s.swapMins);
  if (wait > 0) {
    const mins = Math.ceil(wait / 60_000);
    throw new GuestAppError(`You can swap another square in ${mins} min.`, 429, { retryIn: wait });
  }
  const swaps: Record<string, number> = { ...(have?.data?.swaps && typeof have.data.swaps === "object" ? have.data.swaps : {}) };
  const before = boardFor(ctx, fn, swaps);
  if (!swapCandidates(bingoPool(s, fn), before).length) throw new GuestAppError("There are no new squares left to swap in.", 409);
  swaps[cell] = (Number(swaps[cell]) || 0) + 1;
  const board = boardFor(ctx, fn, swaps);
  const swapAt = Date.now();
  await upsert(payload, have, { app: ctx.app.id, kind: "bingo", fn, by: ctx.who, name: have?.name || shownName(ctx, b.as), side: ctx.side, status: "shown", data: { ...(have?.data ?? {}), marks, swaps, swapAt } });
  bust(ctx.app.id);
  return { ok: true, board, swapAt, nextIn: s.swapMins * 60_000, square: board[cell] };
}

/** A vote in a live poll, or a guess in a prediction. One per family; they can change it until the poll closes. */
export async function vote(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  const id = String(b.poll ?? "");
  const poll = (await payload.findByID({ collection: P, id, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  if (!poll || poll.kind !== "poll" || idOf(poll.app) !== String(ctx.app.id) || poll.status === "hidden") throw new GuestAppError("That poll has gone.", 404);
  if (poll.data?.closed || (poll.data?.answer !== undefined && poll.data?.answer !== null)) throw new GuestAppError("This poll has closed.", 409);
  let data: Doc;
  if (poll.data?.type === "guess") {
    const g = str(b.g, 30), v = guessValue(g);
    if (!Number.isFinite(v)) throw new GuestAppError("Type a number, or a time like 7:45 pm");
    data = { g, v };
  } else {
    const c = Math.round(Number(b.c)), n = Array.isArray(poll.data?.opts) ? poll.data.opts.length : 0;
    if (!Number.isInteger(c) || c < 0 || c >= n) throw new GuestAppError("Pick one of the answers");
    data = { c };
  }
  await upsert(payload, await mineOf(payload, ctx, "vote", id), { app: ctx.app.id, kind: "vote", fn: id, by: ctx.who, name: shownName(ctx, b.as), side: ctx.side, status: "shown", data });
  bust(ctx.app.id);
  return { ok: true };
}

/** One quiz answer. Each question can be answered once, and the reply says whether it was right. */
export async function answerQuiz(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  const quiz = ctx.settings.quiz, i = Math.round(Number(b.i)), c = Math.round(Number(b.c));
  if (!quiz[i]) throw new GuestAppError("That question has gone.", 404);
  if (!Number.isInteger(c) || c < 0 || c >= quiz[i].o.length) throw new GuestAppError("Pick an answer");
  const have = await mineOf(payload, ctx, "quiz");
  const ans: number[] = quiz.map((_, k) => (Array.isArray(have?.data?.ans) && Number.isInteger(have.data.ans[k]) ? have.data.ans[k] : -1));
  if (ans[i] >= 0) throw new GuestAppError("You've answered this one.", 409);
  ans[i] = c;
  await upsert(payload, have, { app: ctx.app.id, kind: "quiz", by: ctx.who, name: shownName(ctx, b.as), side: ctx.side, status: "shown", data: { ans } });
  bust(ctx.app.id);
  return { ok: true, right: c === quiz[i].a, a: quiz[i].a, score: quiz.filter((q, k) => ans[k] === q.a).length };
}

/** A reaction on an announcement or a photo (e = "" takes it back). */
export async function react(payload: Payload, ctx: GuestCtx, b: Doc) {
  const id = String(b.id ?? ""), e = String(b.e ?? "");
  if (!/^[\w-]{1,40}$/.test(id)) throw new GuestAppError("Not found", 404);
  if (e && !REACTIONS.includes(e)) throw new GuestAppError("Pick a reaction");
  const have = await mineOf(payload, ctx, "react", id);
  if (!e) { if (have) await payload.delete({ collection: P, id: have.id, overrideAccess: true, depth: 0 }); }
  else await upsert(payload, have, { app: ctx.app.id, kind: "react", fn: id, by: ctx.who, name: ctx.name, side: ctx.side, status: "shown", text: e });
  bust(ctx.app.id);
  return { ok: true };
}

/** A song request for the sangeet (up to 5 per family), or an upvote on one (id). */
export async function song(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  if (!ctx.settings.songs) throw new GuestAppError("The couple hasn't turned on song requests.", 403);
  if (b.id) {
    // Every family's vote is kept on the song itself, so votes for one song take turns.
    return inTurn(`${ctx.app.id}:song:${b.id}`, async () => {
      const p = (await payload.findByID({ collection: P, id: String(b.id), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
      if (!p || p.kind !== "song" || idOf(p.app) !== String(ctx.app.id) || p.status !== "shown") throw new GuestAppError("That song has gone.", 404);
      const v: string[] = Array.isArray(p.data?.v) ? p.data.v : [];
      const next = v.includes(ctx.who) ? v.filter((x) => x !== ctx.who) : [...v, ctx.who];
      await payload.update({ collection: P, id: p.id, data: { data: { ...p.data, v: next } } as never, overrideAccess: true, depth: 0 });
      bust(ctx.app.id);
      return { ok: true, votes: next.length };
    });
  }
  const text = str(b.text, 80);
  if (text.length < 2) throw new GuestAppError("Type a song name");
  const mine = await payload.count({ collection: P, where: { and: [{ app: { equals: ctx.app.id } }, { kind: { equals: "song" } }, { by: { equals: ctx.who } }] }, overrideAccess: true });
  if (mine.totalDocs >= 5) throw new GuestAppError("That's 5 songs from your family. Upvote others' songs!", 429);
  await payload.create({ collection: P, data: { app: ctx.app.id, kind: "song", by: ctx.who, name: shownName(ctx, b.as), side: ctx.side, status: "shown", text, data: { v: [ctx.who] } } as never, overrideAccess: true, depth: 0 });
  bust(ctx.app.id);
  return { ok: true };
}

/** A scavenger hunt stamp from a QR code at the venue. */
export async function collectStamp(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  const hunt = ctx.settings.hunt;
  const i = readStamp(secret(), String(ctx.app.id), b.s, hunt.length);
  if (i < 0) throw new GuestAppError("That code isn't one of this wedding's stamps.", 404);
  const have = await mineOf(payload, ctx, "stamp", String(i));
  if (!have) await payload.create({ collection: P, data: { app: ctx.app.id, kind: "stamp", fn: String(i), by: ctx.who, name: ctx.name, side: ctx.side, status: "shown" } as never, overrideAccess: true, depth: 0 });
  bust(ctx.app.id);
  const n = await payload.count({ collection: P, where: { and: [{ app: { equals: ctx.app.id } }, { kind: { equals: "stamp" } }, { by: { equals: ctx.who } }] }, overrideAccess: true });
  return { ok: true, i, name: hunt[i], already: Boolean(have), have: Math.min(n.totalDocs, hunt.length), total: hunt.length };
}

/** A blessing for the couple's wall: one per family (sending again changes it). */
export async function bless(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "chat");
  const text = str(b.text, 300);
  if (text.length < 2) throw new GuestAppError("Write your blessing first");
  const have = await mineOf(payload, ctx, "bless");
  if (have?.status === "hidden") throw new GuestAppError("The couple has hidden your blessing.", 403);
  await upsert(payload, have, { app: ctx.app.id, kind: "bless", by: ctx.who, name: shownName(ctx, b.as), side: ctx.side, status: "shown", text });
  bust(ctx.app.id);
  return { ok: true };
}

/** Joota chupai: a family's bid for the groom's shoes (the bride's side asks, the groom's side offers). */
export async function bid(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  if (!ctx.settings.joota) throw new GuestAppError("Joota chupai isn't on.", 403);
  if (ctx.settings.jootaDeal) throw new GuestAppError("The deal is done! 🤝", 409);
  const amt = Math.round(Number(b.amt));
  if (!Number.isFinite(amt) || amt < 1 || amt > 10_000_000) throw new GuestAppError("Type an amount in rupees");
  const side = ctx.side || (b.side === "bride" || b.side === "groom" ? b.side : "");
  if (!side) throw new GuestAppError("Pick your side first");
  await upsert(payload, await mineOf(payload, ctx, "bid"), { app: ctx.app.id, kind: "bid", by: ctx.who, name: shownName(ctx, b.as), side, status: "shown", data: { amt } });
  bust(ctx.app.id);
  return { ok: true };
}

/* ---------- photo IDs for the hotel ---------- */
const idsPlanner = async (payload: Payload, ctx: GuestCtx) => {
  need(ctx, "stay");
  const ps = ctx.family ? await plannerState(payload, ctx.invite) : null;
  if (!ps || !idSettings(ps.state.guestIds).on) throw new GuestAppError("The couple isn't collecting IDs here.", 403);
  return ps.planner;
};
const asGuestError = (e: unknown): never => { throw e instanceof GuestIdError ? new GuestAppError(e.message, e.status) : e; };
/** A family sends one photo ID. The reply lists what they have sent (names only: pictures never come back to the guest app). */
export async function sendId(payload: Payload, ctx: GuestCtx, b: Doc) {
  const p = await idsPlanner(payload, ctx);
  await addId(payload, p, b, { by: ctx.who, family: ctx.family }).catch(asGuestError);
  return { ok: true, list: await idsOfFamily(payload, p, ctx.who) };
}
export async function dropId(payload: Payload, ctx: GuestCtx, b: Doc) {
  const p = await idsPlanner(payload, ctx);
  await removeId(payload, p, b.id, ctx.who).catch(asGuestError);
  return { ok: true, list: await idsOfFamily(payload, p, ctx.who) };
}

/* ---------- the venue screen (projector or TV): photos, scores, the live poll and blessings ---------- */
export async function openScreen(payload: Payload, slug: string, key: unknown) {
  if (!String(key ?? "").startsWith(`${SCREEN}.`)) return null;
  const base = await openApp(payload, slug);
  if (readKey(secret(), String(base.app.id), key) !== SCREEN) return null;
  const state = liveState(base.invite);
  return { ...base, state, events: eventsOf(state) };
}
export const screenLink = (app: Doc, slug: string) => `${appUrl(slug)}/${encodeURIComponent(makeKey(secret(), String(app.id), SCREEN))}`;

export async function screenFeed(payload: Payload, scr: NonNullable<Awaited<ReturnType<typeof openScreen>>>) {
  const appId = String(scr.app.id), s = scr.settings, on = (f: GuestAppFeature) => scr.features.includes(f);
  const t = await tally(payload, appId);
  const sc = scores(t, s);
  const out: Doc = { board: sc.list.slice(0, 8).map((f) => sc.row(f)), sides: sc.sides.bride || sc.sides.groom ? sc.sides : null };
  const news = (await payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "news" } }, { status: { equals: "shown" } }] }, sort: "-createdAt", limit: 3, depth: 0, overrideAccess: true })).docs as Doc[];
  out.news = news.map(postOut);
  if (on("gallery")) {
    const pics = (await payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { status: { equals: "ready" } }] }, sort: "-createdAt", limit: 40, depth: 0, overrideAccess: true })).docs as Doc[];
    out.gallery = pics.map(picOut(""));
  }
  if (on("games")) {
    out.polls = pollsOut(t, sc, "").filter((p) => !p.closed || p.answer).slice(0, 1).map((p) => ({ ...p, counts: p.o.map((_, i) => t.posts.filter((v) => v.kind === "vote" && v.fn === p.id && v.data?.c === i).length) }));
    if (s.songs) out.songs = songsOut(t, "").slice(0, 8);
    if (s.joota) out.joota = jootaOut(t, s, "");
  }
  if (on("chat") && (s.blessings === "now" || recapOpen(scr))) out.blessings = t.posts.filter((p) => p.kind === "bless" && p.status === "shown").slice(-20).reverse().map((p) => ({ name: str(p.name, 90), text: str(p.text, 300) }));
  return out;
}

async function galleryFor(payload: Payload, ctx: GuestCtx) {
  const ps = await plannerState(payload, ctx.invite);
  if (!ps) throw new GuestAppError("The camera needs the couple's wedding planner. Please ask them.", 409);
  return ensurePlannerGallery(payload, ps.planner);
}

/** Step 1 of a camera shot: checks shots left, then hands back upload links (the photo goes to the planner's gallery). */
export async function cameraStart(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "camera");
  const fn = String(b.fn ?? "");
  const ev = ctx.events.find((e) => e.id === fn);
  if (!ev) throw new GuestAppError("Pick one of your functions");
  if (!ctx.settings.camAlways && !cameraOpen(ev.d)) throw new GuestAppError(`The camera for ${ev.n} opens on the day.`);
  const files = Array.isArray(b.files) ? b.files.slice(0, 1) : [];
  if (!files.length) throw new GuestAppError("Take a photo first");
  const fresh = new Date(Date.now() - 15 * 60_000).toISOString();
  const used = await payload.count({
    collection: "photo-items",
    where: { and: [{ guestApp: { equals: String(ctx.app.id) } }, { appBy: { equals: ctx.who } }, { appFn: { equals: fn } }, { or: [{ status: { not_equals: "pending" } }, { createdAt: { greater_than: fresh } }] }] },
    overrideAccess: true,
  });
  if (used.totalDocs >= ctx.settings.shots) throw new GuestAppError(`That was your last shot for ${ev.n}.`);
  const g = await galleryFor(payload, ctx);
  try {
    return await startUploads(payload, g, files, { name: ctx.name, app: { id: String(ctx.app.id), by: ctx.who, fn } });
  } catch (e) {
    if (e instanceof PhotosError) throw new GuestAppError(e.message, 409);
    throw e;
  }
}

export async function cameraFinish(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "camera");
  const g = await galleryFor(payload, ctx);
  try {
    return await finishUploads(payload, g, b.ids, String(b.ticket ?? ""), { review: ctx.settings.review });
  } catch (e) {
    if (e instanceof PhotosError) throw new GuestAppError(e.message, e.status === 403 ? 403 : 409);
    throw e;
  }
}

/* ---------- people without a link ---------- */
export async function askToJoin(payload: Payload, slug: string, b: Doc) {
  const { app, settings } = await openApp(payload, slug);
  if (!settings.joins) throw new GuestAppError("Please ask the couple for your family's link.", 403);
  const name = str(b.name, 60);
  if (name.length < 2) throw new GuestAppError("Please enter your name");
  const side = b.side === "bride" || b.side === "groom" ? b.side : "";
  const phone = str(b.phone, 20).replace(/[^\d+ ]/g, "");
  const pending = await payload.count({ collection: P, where: { and: [{ app: { equals: app.id } }, { kind: { equals: "join" } }, { status: { equals: "pending" } }] }, overrideAccess: true });
  if (pending.totalDocs >= 200) throw new GuestAppError("The couple has many requests waiting. Please message them directly.", 429);
  const doc = (await payload.create({ collection: P, data: { app: app.id, kind: "join", status: "pending", by: "", name, text: str(b.note, 200), data: { side, phone } } as never, overrideAccess: true, depth: 0 })) as Doc;
  return { key: makeKey(secret(), String(app.id), `_${doc.id}`) };
}

/* ---------- the couple's side (wedding planner) ---------- */
export function linksFor(app: Doc, invite: Doc, cfg: GuestAppPlanConfig) {
  const st = liveState(invite);
  const gu = (Array.isArray(st.gu) ? st.gu : []) as Doc[];
  const slugs = guestSlugs(gu as { n: string }[]);
  const plan = effectivePlan(cfg, app);
  return gu.map((g, i) => ({ n: str(g.n, 80), k: str(g.k, 80), link: familyLink(app, String(invite.slug), slugs[i]), included: !(plan.families > 0 && i >= plan.families) }));
}

export async function hostSummary(payload: Payload, invite: Doc | null, canEdit: boolean) {
  const cfg = await getGuestAppConfig(payload);
  if (!invite) return { cfg, invite: null, app: null };
  const app = await appOfInvite(payload, String(invite.id));
  const inv = { slug: invite.slug, live: isLive(invite as never), plan: invite.plan ?? "basic" };
  if (!app) return { cfg, invite: inv, app: null };
  const settings = cleanSettings(app.settings);
  const plan = effectivePlan(cfg, app);
  const appId = String(app.id);
  const [joins, posts, photos, counts, t] = await Promise.all([
    payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "join" } }, { status: { in: ["pending", "approved"] } }] }, sort: "-createdAt", limit: 100, depth: 0, overrideAccess: true }),
    payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { in: ["chat", "news"] } }] }, sort: "-createdAt", limit: 60, depth: 0, overrideAccess: true }),
    payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { status: { not_equals: "pending" } }] }, sort: "-createdAt", limit: 60, depth: 0, overrideAccess: true }),
    payload.count({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "chat" } }] }, overrideAccess: true }),
    tally(payload, appId),
  ]);
  const sc = scores(t, settings);
  const votes = t.posts.filter((p) => p.kind === "vote");
  const slug = String(invite.slug);
  return {
    cfg,
    invite: inv,
    app: {
      plan: plan.planId,
      planName: plan.name,
      paidUntil: app.expiresAt ?? null,
      paid: Boolean(paidPlan(cfg, app)),
      settings,
      features: featuresOn(cfg, app, settings),
      url: appUrl(String(invite.slug)),
      links: canEdit ? linksFor(app, invite, cfg) : [],
      joins: (joins.docs as Doc[]).map((j) => ({ id: String(j.id), name: str(j.name, 60), note: str(j.text, 200), side: j.data?.side ?? "", phone: canEdit ? str(j.data?.phone, 20) : "", status: j.status, at: j.createdAt, link: j.status === "approved" && canEdit ? `${appUrl(String(invite.slug))}/${makeKey(secret(), appId, `_${j.id}`)}` : "" })),
      posts: (posts.docs as Doc[]).map((p) => ({ ...postOut(p), kind: p.kind, status: p.status })),
      photos: (photos.docs as Doc[]).map((p) => ({ id: String(p.id), t: p.files?.t?.key ? publicUrl(p.files.t.key) : "", by: str(p.guestName, 90), fn: p.appFn ?? "", status: p.status })),
      chats: counts.totalDocs,
      events: eventsOf(liveState(invite)).map((e) => ({ id: e.id, n: e.n, d: e.d })),
      trialUsed: Boolean(app.trialUsed),
      trialHours: TRIAL_HOURS,
      screen: canEdit ? screenLink(app, slug) : "",
      stamps: canEdit ? settings.hunt.map((name, i) => ({ name, link: `${appUrl(slug)}#s=${stampCode(secret(), appId, i)}` })) : [],
      polls: [...t.posts.filter((p) => p.kind === "poll")]
        .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0))
        .slice(0, 30)
        .map((p) => {
          const id = String(p.id), opts: string[] = Array.isArray(p.data?.opts) ? p.data.opts : [], vs = votes.filter((v) => v.fn === id);
          return {
            id, q: str(p.text, 200), type: p.data?.type === "guess" ? "guess" : "poll", o: opts, status: p.status, closed: Boolean(p.data?.closed), total: vs.length,
            counts: opts.map((_, i) => vs.filter((v) => v.data?.c === i).length), guesses: p.data?.type === "guess" ? vs.slice(-40).map((v) => ({ name: str(v.name, 60), g: str(v.data?.g, 30) })) : [],
            answer: p.data?.answer ?? null, winners: (sc.winners.get(id) ?? []).map((by) => sc.list.find((f) => f.by === by)?.name || "A family"),
          };
        }),
      blessings: t.posts.filter((p) => p.kind === "bless").reverse().slice(0, 100).map((p) => ({ id: String(p.id), name: str(p.name, 90), text: str(p.text, 300), status: p.status, at: p.createdAt })),
      songs: t.posts.filter((p) => p.kind === "song").map((p) => ({ id: String(p.id), text: str(p.text, 80), name: str(p.name, 90), status: p.status, votes: Array.isArray(p.data?.v) ? p.data.v.length : 0 })).sort((a, b) => b.votes - a.votes).slice(0, 60),
      joota: settings.joota ? jootaOut(t, settings, "") : null,
      scores: { board: sc.list.slice(0, 20).map((f) => sc.row(f)), sides: sc.sides, players: sc.list.length },
    },
    packs: GAME_PACKS,
  };
}

/** The couple's changes from the planner's Guest App page. */
export async function hostAction(payload: Payload, planner: Doc, invite: Doc | null, b: Doc) {
  if (!invite) throw new PlannerError("Make the wedding invite first: the guest app opens from it.", 409);
  const op = String(b.op ?? "");
  let app = await appOfInvite(payload, String(invite.id));
  if (op === "start") {
    if (!app) app = (await payload.create({ collection: A, data: { slug: invite.slug, invite: invite.id, planner: planner.id, plan: "free", settings: cleanSettings({}) } as never, overrideAccess: true, depth: 0 })) as Doc;
    return { ok: true };
  }
  if (!app) throw new PlannerError("Switch the guest app on first.", 409);
  const appId = String(app.id);
  const postOf = async (id: unknown) => {
    const p = (await payload.findByID({ collection: P, id: String(id ?? ""), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
    if (!p || idOf(p.app) !== appId) throw new PlannerError("Not found", 404);
    return p;
  };
  switch (op) {
    case "settings": {
      const s = cleanSettings({ ...cleanSettings(app.settings), ...(b.settings && typeof b.settings === "object" ? b.settings : {}) });
      await payload.update({ collection: A, id: appId, data: { settings: s, slug: invite.slug } as never, overrideAccess: true, depth: 0 });
      bust(appId);
      return { ok: true };
    }
    case "news": {
      const text = str(b.text, 600);
      if (!text) throw new PlannerError("Write the announcement first");
      await payload.create({ collection: P, data: { app: appId, kind: "news", status: "shown", by: "host", name: coupleNames(liveState(invite)), text } as never, overrideAccess: true, depth: 0 });
      return { ok: true };
    }
    case "hide":
    case "show": {
      const p = await postOf(b.id);
      await payload.update({ collection: P, id: p.id, data: { status: op === "hide" ? "hidden" : "shown" } as never, overrideAccess: true, depth: 0 });
      bust(appId);
      return { ok: true };
    }
    case "approve":
    case "decline": {
      const p = await postOf(b.id);
      if (p.kind !== "join") throw new PlannerError("Not found", 404);
      await payload.update({ collection: P, id: p.id, data: { status: op === "approve" ? "approved" : "declined" } as never, overrideAccess: true, depth: 0 });
      return { ok: true };
    }
    case "poll": {
      const q = str(b.q, 200), type = b.type === "guess" ? "guess" : "poll";
      const opts = (Array.isArray(b.o) ? b.o : []).map((x: unknown) => str(x, 60)).filter(Boolean).slice(0, 6);
      if (!q) throw new PlannerError("Write the question first");
      if (type === "poll" && opts.length < 2) throw new PlannerError("Give at least two answers");
      await payload.create({ collection: P, data: { app: appId, kind: "poll", status: "shown", by: "host", name: coupleNames(liveState(invite)), text: q, data: { type, opts: type === "poll" ? opts : [], closed: false } } as never, overrideAccess: true, depth: 0 });
      bust(appId);
      return { ok: true };
    }
    case "pollClose":
    case "pollOpen":
    case "pollAnswer": {
      const p = await postOf(b.id);
      if (p.kind !== "poll") throw new PlannerError("Not found", 404);
      const data: Doc = { ...(p.data ?? {}), closed: op !== "pollOpen" };
      if (op === "pollAnswer") {
        const v = guessValue(b.answer);
        if (!Number.isFinite(v)) throw new PlannerError("Type the answer as a number, or a time like 7:45 pm");
        data.answer = v;
        data.answerText = str(b.answer, 30);
      }
      if (op === "pollOpen") { delete data.answer; delete data.answerText; }
      await payload.update({ collection: P, id: p.id, data: { data } as never, overrideAccess: true, depth: 0 });
      bust(appId);
      return { ok: true };
    }
    case "pin": {
      const p = await postOf(b.id);
      if (p.kind !== "chat" && p.kind !== "news") throw new PlannerError("Not found", 404);
      await payload.update({ collection: P, id: p.id, data: { data: { ...(p.data ?? {}), pin: Boolean(b.on) } } as never, overrideAccess: true, depth: 0 });
      return { ok: true };
    }
    case "winners": {
      // Posts the current top families (and the sides' score) as an announcement.
      const s = cleanSettings(app.settings);
      const sc = scores(await tally(payload, appId), s);
      if (!sc.list.length) throw new PlannerError("Nobody has played yet");
      const medal = ["🥇", "🥈", "🥉"];
      const lines = sc.list.slice(0, 3).map((f, i) => `${medal[i]} ${f.name || "A family"}: ${f.pts} points`);
      const sides = sc.sides.bride || sc.sides.groom ? `\n\nBride's side ${sc.sides.bride} · Groom's side ${sc.sides.groom}: ${sc.sides.bride === sc.sides.groom ? "it's a tie!" : `${sc.sides.bride > sc.sides.groom ? "the bride's" : "the groom's"} side leads!`}` : "";
      const prize = s.prizes.overall ? `\n\n🎁 ${s.prizes.overall}` : "";
      await payload.create({ collection: P, data: { app: appId, kind: "news", status: "shown", by: "host", name: coupleNames(liveState(invite)), text: str(`🏆 The leaderboard right now\n${lines.join("\n")}${sides}${prize}`, 600) } as never, overrideAccess: true, depth: 0 });
      return { ok: true };
    }
    case "trial": {
      // A one-time free Royal trial, so a couple can see the games and camera with their guests before paying.
      if (app.trialUsed) throw new PlannerError("You've already used your free trial.", 409);
      const cfg = await getGuestAppConfig(payload);
      if (effectivePlan(cfg, app).planId !== "free") throw new PlannerError("Your plan already has everything in the trial.", 409);
      const until = new Date(Date.now() + TRIAL_HOURS * 3600_000).toISOString();
      await payload.update({ collection: A, id: appId, data: { plan: "royal", expiresAt: until, trialUsed: true, paymentStatus: "unpaid" } as never, overrideAccess: true, depth: 0 });
      return { ok: true, until };
    }
    case "photo": {
      const item = (await payload.findByID({ collection: "photo-items", id: String(b.id ?? ""), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
      if (!item || item.guestApp !== appId || item.status === "pending") throw new PlannerError("Not found", 404);
      const status = b.status === "hidden" ? "hidden" : "ready";
      await payload.update({ collection: "photo-items", id: item.id, data: { status } as never, overrideAccess: true, depth: 0 });
      return { ok: true };
    }
    default:
      throw new PlannerError("Unknown action");
  }
}

/** The plan this wedding has paid for (or was given) and still has; null on Free and on the free trial. */
export function paidPlan(cfg: GuestAppPlanConfig, app: Doc) {
  const plan = effectivePlan(cfg, app);
  return plan.planId !== "free" && (app.paymentStatus === "paid" || app.paymentStatus === "given") ? plan : null;
}

/** What a plan costs this wedding: moving up pays only the difference, and a plan they already have can't be bought again. */
export function guestAppQuote(cfg: GuestAppPlanConfig, app: Doc, planId: string) {
  const plan = guestAppPlanOf(cfg, planId);
  if (plan.planId !== planId || plan.contactOnly || plan.price < 1) throw new PlannerError("Please pick a plan");
  const have = paidPlan(cfg, app);
  if (!have) return { plan, total: plan.price };
  const rank = (id: string) => cfg.plans.findIndex((p) => p.planId === id);
  if (rank(plan.planId) <= rank(have.planId)) throw new PlannerError("You already have this plan or a higher one.", 409);
  return { plan, total: Math.max(1, plan.price - have.price) };
}

/** Payment for a guest app plan (from the planner): marks the app paid once Razorpay confirms. */
export async function markGuestAppPaid(payload: Payload, orderId: string, paymentId?: string) {
  const found = await payload.find({ collection: A, where: { orderId: { equals: orderId } }, limit: 1, depth: 0, overrideAccess: true });
  const doc = found.docs[0] as Doc | undefined;
  if (!doc) return { found: false as const };
  if (doc.orderPaid) return { found: true as const, alreadyPaid: true };
  const cfg = await getGuestAppConfig(payload);
  const until = new Date();
  until.setMonth(until.getMonth() + cfg.validityMonths);
  // Extra families we gave on the old plan are cleared when the new plan has room for more.
  const cap = (p: { families: number }) => ({ ownFamilies: p.families || null }), was = effectivePlan(cfg, { ...doc, ownFamilies: null }), next = guestAppPlanOf(cfg, doc.orderPlan);
  const cleared = was.planId === next.planId ? {} : outgrown({ ownFamilies: doc.ownFamilies }, cap(was), cap(next));
  const res = await payload.update({
    collection: A,
    where: { and: [{ orderId: { equals: orderId } }, { orderPaid: { not_equals: true } }] },
    data: { plan: doc.orderPlan, ...cleared, paymentStatus: "paid", paidAt: new Date().toISOString(), expiresAt: until.toISOString(), amount: doc.orderAmount, orderPaid: true, ...(paymentId ? { paymentId } : {}) } as never,
    depth: 0,
    overrideAccess: true,
    context: { ownLimits: Object.keys(cleared).length > 0 },
  });
  return { found: true as const, alreadyPaid: !res.docs.length };
}
