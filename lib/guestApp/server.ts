import "server-only";
import type { Payload } from "payload";
import { coupleNames, findInvite, guestSlugs, isLive, liveState, publicView, slugify, type InviteState } from "@/lib/invites";
import { PlannerError } from "@/lib/planner/core";
import { ensurePlannerGallery } from "@/lib/plannerPhotos";
import { finishUploads, startUploads } from "@/lib/photos/server";
import { publicUrl } from "@/lib/photos/s3";
import { PhotosError } from "@/lib/photos/core";
import { cleanGuestAppConfig, type GuestAppFeature, type GuestAppPlanConfig } from "@/lib/guestApp/plans";
import {
  type AppSettings, bingoBoard, bingoLines, cameraOpen, cleanMarks, cleanSettings, effectivePlan, featuresOn, letterFor, makeKey, readKey, sideOf, stayOf,
} from "@/lib/guestApp/core";
import { appSecret } from "@/lib/appSecret";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;

const A = "guest-apps" as const;
const P = "guest-app-posts" as const;
const secret = () => appSecret();
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const str = (v: unknown, max: number) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
const idOf = (v: unknown) => String(v && typeof v === "object" ? (v as Doc).id : (v ?? ""));

export class GuestAppError extends Error {
  constructor(message: string, public status = 400) {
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
  if (family && !side) {
    const ps = await plannerState(payload, invite);
    side = sideOf(ps?.state, family);
  }
  return { ...base, who, name, family, side, events: eventsOf(view.state), state: view.state, guestSlug };
}

const rooms = (ctx: Pick<GuestCtx, "side">) => ["all", ...(ctx.side ? [ctx.side] : [])];

/** Everything the app page starts with. */
export async function startView(payload: Payload, ctx: GuestCtx) {
  const on = (f: GuestAppFeature) => ctx.features.includes(f);
  const couple = coupleNames(ctx.state);
  let stay = null;
  if (on("stay") && ctx.family) {
    const ps = await plannerState(payload, ctx.invite);
    stay = stayOf(ps?.state, ctx.family);
  }
  const bingo: Record<string, string[]> = {};
  if (on("games")) for (const e of ctx.events) bingo[e.id] = bingoBoard(ctx.settings.bingo, `${ctx.app.id}:${ctx.who}:${e.id}`);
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
    letter: on("letter") ? letterFor(ctx.settings.letter, ctx.name, couple) : "",
    stay,
    shots: ctx.settings.shots,
    camAlways: ctx.settings.camAlways,
    camOpen: Object.fromEntries(ctx.events.map((e) => [e.id, ctx.settings.camAlways || cameraOpen(e.d)])),
    bingo,
    rooms: on("chat") ? rooms(ctx) : [],
    invite: `${siteUrl()}/i/${encodeURIComponent(ctx.invite.slug)}${ctx.guestSlug ? `/${ctx.guestSlug}` : ""}`,
    guestSlug: ctx.guestSlug ?? "",
  };
}

/* ---------- the feed (polled every few seconds while the app is open) ---------- */
const postOut = (p: Doc) => ({ id: String(p.id), name: str(p.name, 90), text: str(p.text, 600), room: p.room ?? "", at: p.createdAt, mine: false });

export async function feed(payload: Payload, ctx: GuestCtx) {
  const on = (f: GuestAppFeature) => ctx.features.includes(f);
  const appId = String(ctx.app.id);
  const news = (await payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "news" } }, { status: { equals: "shown" } }] }, sort: "-createdAt", limit: 20, depth: 0, overrideAccess: true })).docs as Doc[];
  const out: Doc = { news: news.map(postOut) };
  if (on("chat")) {
    const chat = (await payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "chat" } }, { status: { equals: "shown" } }, { room: { in: rooms(ctx) } }] }, sort: "-createdAt", limit: 120, depth: 0, overrideAccess: true })).docs as Doc[];
    out.chat = chat.reverse().map((p) => ({ ...postOut(p), mine: p.by === ctx.who }));
  }
  if (on("camera")) {
    const mine = (await payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { appBy: { equals: ctx.who } }, { status: { not_equals: "pending" } }] }, pagination: false, depth: 0, overrideAccess: true, select: { appFn: true, status: true } as never })).docs as Doc[];
    const used: Record<string, number> = {};
    for (const m of mine) used[m.appFn] = (used[m.appFn] ?? 0) + 1;
    out.used = used;
    // Photos the couple still has to OK, so a guest knows a shot arrived even though it isn't in the gallery yet.
    out.waiting = mine.filter((m) => m.status === "review").length;
  }
  if (on("gallery")) {
    const pics = (await payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { status: { equals: "ready" } }] }, sort: "-createdAt", limit: 150, depth: 0, overrideAccess: true })).docs as Doc[];
    out.gallery = pics.map((p) => ({ id: String(p.id), t: p.files?.t?.key ? publicUrl(p.files.t.key) : "", d: p.files?.d?.key ? publicUrl(p.files.d.key) : "", by: str(p.guestName, 90), fn: p.appFn ?? "", w: p.width, h: p.height, mine: p.appBy === ctx.who }));
  }
  if (on("games")) {
    const cards = (await payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "bingo" } }] }, pagination: false, depth: 0, overrideAccess: true })).docs as Doc[];
    const board: Record<string, { name: string; lines: number; marks: number; at: number }> = {};
    const myMarks: Record<string, number[]> = {};
    for (const c of cards) {
      const marks = cleanMarks(c.data?.marks);
      if (c.by === ctx.who) myMarks[c.fn] = marks;
      const b = (board[c.by] ??= { name: str(c.name, 90), lines: 0, marks: 0, at: 0 });
      b.lines += bingoLines(marks);
      b.marks += marks.length;
      b.at = Math.max(b.at, Date.parse(c.updatedAt) || 0);
    }
    out.marks = myMarks;
    out.leaders = Object.entries(board)
      .filter(([, b]) => b.marks > 0)
      .sort(([, x], [, y]) => y.lines - x.lines || y.marks - x.marks || x.at - y.at)
      .slice(0, 15)
      .map(([by, b]) => ({ name: b.name, lines: b.lines, marks: b.marks, me: by === ctx.who }));
  }
  return out;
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
  await payload.create({ collection: P, data: { app: ctx.app.id, kind: "chat", room, status: "shown", by: ctx.who, name: shownName(ctx, b.as), text } as never, overrideAccess: true, depth: 0 });
  return { ok: true };
}

export async function saveBingo(payload: Payload, ctx: GuestCtx, b: Doc) {
  need(ctx, "games");
  const fn = String(b.fn ?? "");
  if (!ctx.events.some((e) => e.id === fn)) throw new GuestAppError("Pick one of your functions");
  const marks = cleanMarks(b.marks);
  const have = (await payload.find({ collection: P, where: { and: [{ app: { equals: ctx.app.id } }, { kind: { equals: "bingo" } }, { by: { equals: ctx.who } }, { fn: { equals: fn } }] }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as Doc | undefined;
  const data = { app: ctx.app.id, kind: "bingo", fn, by: ctx.who, name: shownName(ctx, b.as), status: "shown", data: { marks } };
  if (have) await payload.update({ collection: P, id: have.id, data: data as never, overrideAccess: true, depth: 0 });
  else await payload.create({ collection: P, data: data as never, overrideAccess: true, depth: 0 });
  return { ok: true, lines: bingoLines(marks) };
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
  const [joins, posts, photos, counts] = await Promise.all([
    payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "join" } }, { status: { in: ["pending", "approved"] } }] }, sort: "-createdAt", limit: 100, depth: 0, overrideAccess: true }),
    payload.find({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { in: ["chat", "news"] } }] }, sort: "-createdAt", limit: 60, depth: 0, overrideAccess: true }),
    payload.find({ collection: "photo-items", where: { and: [{ guestApp: { equals: appId } }, { status: { not_equals: "pending" } }] }, sort: "-createdAt", limit: 60, depth: 0, overrideAccess: true }),
    payload.count({ collection: P, where: { and: [{ app: { equals: appId } }, { kind: { equals: "chat" } }] }, overrideAccess: true }),
  ]);
  return {
    cfg,
    invite: inv,
    app: {
      plan: plan.planId,
      planName: plan.name,
      paidUntil: app.expiresAt ?? null,
      settings,
      features: featuresOn(cfg, app, settings),
      url: appUrl(String(invite.slug)),
      links: canEdit ? linksFor(app, invite, cfg) : [],
      joins: (joins.docs as Doc[]).map((j) => ({ id: String(j.id), name: str(j.name, 60), note: str(j.text, 200), side: j.data?.side ?? "", phone: canEdit ? str(j.data?.phone, 20) : "", status: j.status, at: j.createdAt, link: j.status === "approved" && canEdit ? `${appUrl(String(invite.slug))}/${makeKey(secret(), appId, `_${j.id}`)}` : "" })),
      posts: (posts.docs as Doc[]).map((p) => ({ ...postOut(p), kind: p.kind, status: p.status })),
      photos: (photos.docs as Doc[]).map((p) => ({ id: String(p.id), t: p.files?.t?.key ? publicUrl(p.files.t.key) : "", by: str(p.guestName, 90), fn: p.appFn ?? "", status: p.status })),
      chats: counts.totalDocs,
    },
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
      return { ok: true };
    }
    case "approve":
    case "decline": {
      const p = await postOf(b.id);
      if (p.kind !== "join") throw new PlannerError("Not found", 404);
      await payload.update({ collection: P, id: p.id, data: { status: op === "approve" ? "approved" : "declined" } as never, overrideAccess: true, depth: 0 });
      return { ok: true };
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

/** Payment for a guest app plan (from the planner): marks the app paid once Razorpay confirms. */
export async function markGuestAppPaid(payload: Payload, orderId: string, paymentId?: string) {
  const found = await payload.find({ collection: A, where: { orderId: { equals: orderId } }, limit: 1, depth: 0, overrideAccess: true });
  const doc = found.docs[0] as Doc | undefined;
  if (!doc) return { found: false as const };
  if (doc.orderPaid) return { found: true as const, alreadyPaid: true };
  const cfg = await getGuestAppConfig(payload);
  const until = new Date();
  until.setMonth(until.getMonth() + cfg.validityMonths);
  const res = await payload.update({
    collection: A,
    where: { and: [{ orderId: { equals: orderId } }, { orderPaid: { not_equals: true } }] },
    data: { plan: doc.orderPlan, paymentStatus: "paid", paidAt: new Date().toISOString(), expiresAt: until.toISOString(), amount: doc.orderAmount, orderPaid: true, ...(paymentId ? { paymentId } : {}) } as never,
    depth: 0,
    overrideAccess: true,
  });
  return { found: true as const, alreadyPaid: !res.docs.length };
}
