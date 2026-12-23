import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";
import type { Payload } from "payload";
import { sendWithBrevo } from "@/lib/brevo";
import { passValid } from "@/lib/embedPass";
import { quoteWithCode } from "@/lib/pricing";
import type { Invite } from "@/payload-types";

import { cleanEventPdf, cleanPdf, invitedTo } from "@/lib/pdfInvite/design";
import { isOccasion, namesOf } from "@/lib/shaadi/occasions";
import { DEFAULT_PLANS, PLAN_ORDER, type PlanId } from "@/lib/invitePlanDefaults";

export type { PlanId };
export const PLAN_IDS = [...PLAN_ORDER] as [PlanId, ...PlanId[]];
export const planRank = (p?: string | null) => (p ? PLAN_ORDER.indexOf(p as PlanId) : -1);

export type Plan = { id: PlanId; name: string; price: number; tagline: string; badge: string; features: string[] };
export type Reminders = { enabled: boolean; afterHours: number; promoCode: string; message: string };
export type PlanConfig = { plans: Plan[]; banner: string; months: number; reminders: Reminders };

/** Plans and prices: the admin-editable "Invite plans & prices" global, falling back to the built-in defaults. */
export async function getPlanConfig(payload: Payload): Promise<PlanConfig> {
  type Row = { planId?: string | null; name?: string | null; price?: number | null; tagline?: string | null; badge?: string | null; features?: { text?: string | null }[] | null };
  const doc = (await payload.findGlobal({ slug: "invite-plans", depth: 0 }).catch(() => null)) as
    | { banner?: string | null; validityMonths?: number | null; plans?: Row[] | null; reminderEnabled?: boolean | null; reminderAfterHours?: number | null; reminderPromoCode?: string | null; reminderMessage?: string | null }
    | null;
  const plans: Plan[] = DEFAULT_PLANS.map((d) => {
    const row = doc?.plans?.find((r) => r.planId === d.planId);
    const feats = (row?.features ?? []).map((f) => f.text?.trim() ?? "").filter(Boolean);
    return {
      id: d.planId,
      name: row?.name?.trim() || d.name,
      price: row?.price && row.price > 0 ? Math.round(row.price) : d.price,
      tagline: row ? (row.tagline ?? "") : d.tagline,
      badge: row ? (row.badge ?? "") : d.badge,
      features: feats.length ? feats : d.features.map((f) => f.text),
    };
  });
  return {
    plans,
    banner: doc?.banner?.trim() ?? "",
    months: doc?.validityMonths && doc.validityMonths > 0 ? doc.validityMonths : 12,
    reminders: {
      enabled: Boolean(doc?.reminderEnabled),
      afterHours: doc?.reminderAfterHours && doc.reminderAfterHours > 0 ? doc.reminderAfterHours : 24,
      promoCode: doc?.reminderPromoCode?.trim().toUpperCase() ?? "",
      message: doc?.reminderMessage?.trim() ?? "",
    },
  };
}

const RESERVED = new Set(["admin", "api", "demo", "test", "shaadi", "wedding", "studio", "i", "planner", "invite", "invites", "new", "edit"]);
export const isReservedSlug = (s: string) => RESERVED.has(s);
export const slugify = (s: unknown) =>
  String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
export const randomSuffix = () => randomBytes(2).toString("hex");

/** Shape rules for a chosen link (the part after /i/). Returns the cleaned link and, if it can't be used, why. */
export function checkSlugShape(raw: unknown): { slug: string; error?: string } {
  const slug = slugify(raw);
  if (slug.length < 3) return { slug, error: "Use at least 3 letters or numbers." };
  if (isReservedSlug(slug)) return { slug, error: "That link is reserved. Please choose another." };
  return { slug };
}

/** Is this link used by another invite, either now or as one of its old links (which still forward guests)? */
export async function slugTaken(payload: Payload, slug: string, exceptId?: string | number | null) {
  const res = await payload.find({
    collection: "invites",
    where: { or: [{ slug: { equals: slug } }, { previousSlugs: { equals: slug } }] },
    limit: 5,
    depth: 0,
    overrideAccess: true,
  });
  return res.docs.some((d) => String(d.id) !== String(exceptId ?? ""));
}
export const newToken = () => randomBytes(16).toString("hex");

export type InviteState = Record<string, unknown>;

/** k = planner family, e/en = planner function ids/names the family is invited to (set when the invite is linked to a planner). */
export type Guest = { n: string; p: string; g: string; s?: number; r?: number; k?: string; e?: string[]; en?: string[] };
const str = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/** Photos/videos may only be our own Cloudinary uploads (or small legacy inline images). */
function mediaOk(u: unknown) {
  if (typeof u !== "string") return false;
  if (u.startsWith("data:image/")) return true;
  const cloud = process.env.CLOUDINARY_URL?.split("@")[1]?.trim();
  return Boolean(cloud && u.startsWith(`https://res.cloudinary.com/${cloud}/`));
}

/** A Google Maps link the couple pasted for an event (share links and full map URLs only). */
export const mapsOk = (u: unknown): u is string =>
  typeof u === "string" && u.length <= 500 && /^https:\/\/(maps\.app\.goo\.gl\/|goo\.gl\/maps\/|(www\.)?google\.[a-z.]{2,8}\/maps|maps\.google\.[a-z.]{2,8}\/)/i.test(u);

/** An image shipped with an invite theme (public/invite-themes/<theme>/…). */
const themeFileOk = (u: unknown) => typeof u === "string" && /^\/invite-themes\/[a-z]+\/[\w/-]+\.(webp|png|jpg)$/.test(u) && !u.includes("..");

/** The link-preview image: one of our own Cloudinary images. */
const cloudImageOk = (u: unknown): u is string => {
  const cloud = process.env.CLOUDINARY_URL?.split("@")[1]?.trim();
  return typeof u === "string" && u.length <= 600 && Boolean(cloud) && u.startsWith(`https://res.cloudinary.com/${cloud}/image/upload/`);
};

/**
 * Image for link previews (WhatsApp, Facebook…): the couple's chosen image, else their first photo, cropped by
 * Cloudinary to the 1200×630 shape those apps expect. Null means use the site's default.
 */
export function ogImage(st: InviteState): string | null {
  const ph = (Array.isArray(st.ph) ? st.ph : []) as unknown[];
  const pick = [st.og, ...ph].find(cloudImageOk);
  return pick ? pick.replace("/image/upload/", "/image/upload/c_fill,g_auto,w_1200,h_630,q_auto:good,f_jpg/") : null;
}

/**
 * The link-preview line under the couple's names: the date and the main venue, e.g.
 * "Sunday, 21 February 2027 · City Palace, Udaipur · Tap to open your invitation". Pass the guest's own view
 * (publicView) so a personal link names a venue that guest is invited to. Null when there is neither.
 */
export function inviteBlurb(st: InviteState): string | null {
  const ev = ((Array.isArray(st.ev) ? st.ev : []) as { n?: unknown; d?: unknown; v?: unknown }[]).filter((e) => e && typeof e === "object");
  const when = (x: unknown) => { const d = new Date(String(x ?? "")); return isNaN(d.getTime()) ? null : d; };
  const dated = ev.map((e) => when(e.d)).filter((d): d is Date => !!d).sort((a, b) => a.getTime() - b.getTime());
  const date = when(st.date) ?? dated[0] ?? null;
  const main = ev.find((e) => /wedding|shaadi|vivah|phera|lagan|nikah|anand karaj/i.test(String(e.n ?? "")) && String(e.v ?? "").trim()) ?? ev.find((e) => String(e.v ?? "").trim());
  const venue = main ? String(main.v).trim().slice(0, 80) : "";
  const parts = [date ? date.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "", venue].filter(Boolean);
  return parts.length ? `${parts.join(" · ")} · Tap to open your invitation` : null;
}

/** An uploaded song: only our own Cloudinary audio (stored under video/upload). */
function audioOk(u: unknown) {
  if (typeof u !== "string" || u.length > 600) return false;
  const cloud = process.env.CLOUDINARY_URL?.split("@")[1]?.trim();
  return Boolean(cloud && u.startsWith(`https://res.cloudinary.com/${cloud}/video/upload/`));
}

/** The design the editor sends, minus things the browser must not decide (payment state, local-only files). */
export function cleanState(input: unknown): InviteState | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const o = { ...(input as InviteState) };
  for (const k of ["paid", "plan", "fin", "code"]) delete o[k];
  if (!audioOk(o.au)) delete o.au;
  // What the invite is for: none means a wedding (lib/shaadi/occasions.ts).
  if (!isOccasion(o.occ)) delete o.occ;
  if (Array.isArray(o.ph)) o.ph = o.ph.filter(mediaOk).slice(0, 14);
  if (o.og !== undefined && !cloudImageOk(o.og)) delete o.og;
  // Bespoke themes (lib/shaadi/themes): monogram artwork (our upload, or a theme file we ship), helpline
  // contacts ("Name, phone" per line) and the closing line.
  if (o.mono !== undefined && !(mediaOk(o.mono) || themeFileOk(o.mono))) delete o.mono;
  if (o.cx !== undefined) o.cx = String(o.cx ?? "").slice(0, 1200);
  if (o.cl !== undefined) o.cl = str(o.cl, 300);
  // Events: photo must be our own upload, map link must be Google Maps, icon is a short key.
  // evm = the couple set their own event order; otherwise events show by date and time.
  if (o.evm !== true) delete o.evm;
  // The PDF invite's settings (/pdf-invites): kept by the invite editor, which doesn't show them.
  if (o.pdf !== undefined) o.pdf = cleanPdf(o.pdf);
  if (Array.isArray(o.ev)) {
    o.ev = (o.ev as Record<string, unknown>[]).slice(0, 30).map((raw) => {
      const e = { ...raw };
      if (e.im !== undefined && !mediaOk(e.im)) delete e.im;
      if (e.mp !== undefined && !mapsOk(e.mp)) delete e.mp;
      if (e.pdf !== undefined) e.pdf = cleanEventPdf(e.pdf);
      if (e.ic !== undefined && !(typeof e.ic === "string" && /^[a-z]{2,12}$/.test(e.ic))) delete e.ic;
      return e;
    });
  }
  if (Array.isArray(o.gu)) {
    o.gu = (o.gu as Record<string, unknown>[]).slice(0, 600).map((g) => ({
      n: str(g.n, 80),
      p: String(g.p ?? "").replace(/[^\d+]/g, "").slice(0, 16),
      g: str(g.g, 30),
      ...(g.s ? { s: Number(g.s) || 1 } : {}),
      ...(g.r ? { r: Number(g.r) || 1 } : {}),
      ...(g.k ? { k: str(g.k, 80) } : {}),
      ...(Array.isArray(g.e) ? { e: (g.e as unknown[]).map((x) => str(x, 40)).filter(Boolean).slice(0, 40) } : {}),
      ...(Array.isArray(g.en) ? { en: (g.en as unknown[]).map((x) => str(x, 80).toLowerCase()).filter(Boolean).slice(0, 40) } : {}),
    })).filter((g) => g.n);
  }
  if (Array.isArray(o.grp)) o.grp = (o.grp as unknown[]).map((x) => str(x, 30)).filter(Boolean).slice(0, 12);
  // Keep request bodies small (the server and its proxy limit their size).
  if (JSON.stringify(o).length > 3_000_000) return null;
  return o;
}

/** URL-safe guest slugs; duplicate names get -2, -3 … (the editor builds the same ones). */
export function guestSlugs(gu: { n: string }[]) {
  const seen: Record<string, number> = {};
  return gu.map((g) => {
    let base = slugify(g.n) || "guest";
    if (base === "edit") base = "edit-guest"; // /i/<link>/edit is the edit page
    seen[base] = (seen[base] ?? 0) + 1;
    return seen[base] > 1 ? `${base}-${seen[base]}` : base;
  });
}

type StateEvent = Record<string, unknown> & { a?: string[]; pk?: string; n?: string; pdf?: unknown };
/** The family behind a guest link (null for the plain link) and the events it is invited to. */
export function guestEvents(state: InviteState, guestSlug?: string | null) {
  const gu = (Array.isArray(state.gu) ? state.gu : []) as Guest[];
  const idx = guestSlug ? guestSlugs(gu).indexOf(guestSlug) : -1;
  const guest = idx >= 0 ? gu[idx] : null;
  const events = ((Array.isArray(state.ev) ? state.ev : []) as StateEvent[]).filter((e) => invitedTo(e, guest));
  return { guest, events };
}

/**
 * What guests may see: no guest list, no phone numbers, and only the events they are invited to.
 * A guest link shows that guest's events and greets them; the plain link shows events open to everyone.
 */
/** What a guest receives. Uploaded songs are a Premium/Royal feature; Basic invites play the built-in Raga track. */
export function publicView(state: InviteState, guestSlug?: string | null, plan?: string | null) {
  const { guest, events } = guestEvents(state, guestSlug);
  const out: InviteState = { ...state, ev: events.map(({ pdf: _pdf, ...e }) => e) };
  for (const k of ["gu", "gl", "grp", "gst", "dom", "wm", "pdf"]) delete out[k];
  if (plan !== "premium" && plan !== "royal") delete out.au;
  if (out.pk === "custom" && !out.au) out.pk = "raga";
  if (guest) out.gst = guest.n;
  return { state: out, guest: guest ? { n: guest.n, g: guest.g } : null };
}

/**
 * Draft vs live. The editor autosaves to `state` (the draft); guests see `published` (the last time the couple pressed
 * Save). The guest list and groups are working data, not design, so they always come from the draft: personal guest
 * links work as soon as guests are added.
 */
const OPERATIONAL = ["gu", "grp", "gl"];
type Versioned = { state?: unknown; published?: unknown };

/** The version guests see: the last saved design, plus the current guest list. */
export function liveState(invite: Versioned): InviteState {
  const draft = (invite.state ?? {}) as InviteState;
  const out: InviteState = { ...((invite.published ?? invite.state ?? {}) as InviteState) };
  for (const k of OPERATIONAL) {
    if (k in draft) out[k] = draft[k];
    else delete out[k];
  }
  return out;
}

const stable = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable((v as Record<string, unknown>)[k])])) : v;
const designKey = (st: unknown) => {
  const o = { ...((st ?? {}) as InviteState) };
  for (const k of [...OPERATIONAL, "sl"]) delete o[k];
  return JSON.stringify(stable(o));
};
/** True when the draft has design changes that aren't live yet (or nothing was ever saved). */
export const hasUnsavedChanges = (invite: Versioned) => !invite.published || designKey(invite.state) !== designKey(invite.published);

/** One editor per invite: the open editor renews a short lease; it lapses if not renewed. */
export const LOCK_MS = 45_000;
export const editSession = (req: Request) => (req.headers.get("x-edit-session") ?? "").slice(0, 64) || null;
type Lock = { editSid?: string | null; editAt?: string | null };
/** May this editor session write? (No other session holds a fresh lease.) */
export const lockFree = (invite: Lock, sid: string | null, now = Date.now()) =>
  !invite.editSid || invite.editSid === sid || !invite.editAt || now - Date.parse(invite.editAt) > LOCK_MS;
/** Seconds since the other editor was last active. */
export const lockAge = (invite: Lock, now = Date.now()) => (invite.editAt ? Math.max(0, Math.round((now - Date.parse(invite.editAt)) / 1000)) : null);

/** The couple's private edit link. The key sits after "#", so it never reaches servers or logs; the page then hides it. */
export const editLink = (invite: Pick<Invite, "slug" | "editToken">, query = "") =>
  `${siteUrl()}/i/${invite.slug}/edit${query}#k=${invite.editToken}`;

export const coupleNames = (st: InviteState) => namesOf(st).slice(0, 190);

/** The invite at this link. Old links (after a rename) still find it, so shared links and edit links never break. */
export async function findInvite(payload: Payload, slug: string) {
  const res = await payload.find({ collection: "invites", where: { slug: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true });
  if (res.docs[0]) return res.docs[0];
  const old = await payload.find({ collection: "invites", where: { previousSlugs: { equals: slug } }, limit: 1, depth: 0, overrideAccess: true });
  return old.docs[0] ?? null;
}

export const isLive = (i: Pick<Invite, "paymentStatus" | "expiresAt"> | null | undefined) =>
  Boolean(i && i.paymentStatus === "paid" && (!i.expiresAt || new Date(i.expiresAt) > new Date()));

/* ---------- free preview link ---------- */

/**
 * The code in an unpaid invite's preview link (?preview=<code>). Made from the edit token but never reveals it, so the
 * couple can share a preview without sharing the right to edit, and nobody can guess the address of an unpaid invite.
 */
export const previewCode = (i: Pick<Invite, "editToken">) =>
  i.editToken ? createHmac("sha256", i.editToken).update("invite-preview").digest("hex").slice(0, 16) : "";

/** May this link show the watermarked preview? Never for a paid invite: its links show the real one (or have ended). */
export function previewOk(i: Pick<Invite, "paymentStatus" | "editToken"> | null | undefined, code: string | null | undefined) {
  if (!i || !code || i.paymentStatus === "paid") return false;
  const want = Buffer.from(previewCode(i)), got = Buffer.from(code);
  return want.length > 0 && want.length === got.length && timingSafeEqual(want, got);
}

/** What a preview shows: the latest draft, with every event, including those kept for some guests only. */
export function previewState(invite: Versioned): InviteState {
  const st = (invite.state ?? {}) as InviteState;
  return { ...st, ev: ((Array.isArray(st.ev) ? st.ev : []) as StateEvent[]).map(({ a: _a, ...e }) => e) };
}

/**
 * The invite, if the request carries its private edit token, or a short-lived pass from the wedding planner
 * (lib/embedPass), which shows the editor inside its Invite page.
 */
export async function authorize(req: Request, payload: Payload, slug: string) {
  const invite = await findInvite(payload, slug);
  const raw = req.headers.get("x-edit-token") ?? "";
  if (invite && passValid("invite", String(invite.slug), raw)) return invite;
  const given = Buffer.from(raw);
  const real = Buffer.from(invite?.editToken ?? "");
  if (!invite || real.length === 0 || given.length !== real.length || !timingSafeEqual(given, real)) return null;
  return invite;
}

/** Price for a plan after an optional promo/affiliate code. `from` = the plan the couple already paid for (upgrades pay the difference). */
export async function quoteFor(payload: Payload, plan: PlanId, coupon?: string, from?: string | null) {
  const { plans } = await getPlanConfig(payload);
  const target = plans.find((p) => p.id === plan)!;
  let base = target.price;
  if (from) {
    if (planRank(from) >= planRank(plan)) return { total: 0, discount: 0, error: "You already have this plan or a higher one" };
    base = Math.max(1, target.price - (plans.find((p) => p.id === from)?.price ?? 0));
  }
  if (!coupon) return { total: base, discount: 0, name: target.name };
  const q = await quoteWithCode(payload, coupon, { kind: "invite", plan, name: `the ${target.name} plan` }, base, target.price);
  if (q.error) return { total: base, discount: 0, name: target.name, error: q.error };
  return { total: q.total, discount: q.discount, name: target.name, label: q.label };
}

const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Emails the couple their live link and private edit link. Also used from /admin ▸ Invites (manual packages). */
export async function sendInviteLiveEmail(invite: Invite, months: number) {
  if (!invite.contactEmail || !invite.editToken) return;
  const live = `${siteUrl()}/i/${invite.slug}`;
  const edit = editLink(invite);
  await sendWithBrevo({
    to: [{ email: invite.contactEmail }],
    subject: "Your wedding invite is live 💍",
    html: `<!doctype html><html><body style="margin:0;background:#FBF5EA;font-family:Arial,Helvetica,sans-serif;color:#2A2A2A"><div style="max-width:520px;margin:0 auto;padding:32px 20px"><div style="background:#FFFDF8;border:1px solid #EBE2EF;border-radius:24px;padding:28px">
      <h2 style="margin:0 0 8px">Congratulations${invite.names ? ", " + esc(invite.names) : ""}!</h2>
      <p>Your invite is live. Share this link with your guests:</p>
      <p><a href="${live}" style="font-weight:600">${live}</a></p>
      <p>Need to change something? Edit anytime, the link stays the same. Keep this private link safe, anyone with it can edit your invite:</p>
      <p><a href="${edit}" style="display:inline-block;padding:12px 20px;background:#3B1F4A;color:#fff;border-radius:999px;text-decoration:none;font-weight:600">Edit my invite</a></p>
      <p>Your plan also includes <b>PDF invites</b> with buttons for directions, calendar and RSVP: <a href="${siteUrl()}/pdf-invites/edit/${invite.slug}#k=${invite.editToken}">make or send your PDFs</a> (this link is private too).</p>
      <p style="font-size:13px;color:#666">Your plan is valid for ${months} months.</p></div></div></body></html>`,
  });
}

/**
 * Marks an invite paid once its Razorpay order is confirmed, and emails the couple.
 * Also handles upgrades (a paid invite buying a higher plan). Safe to call more than once
 * (the verify route and Razorpay's webhook both call it).
 */
export async function markInvitePaid(payload: Payload, orderId: string, paymentId?: string) {
  const found = await payload.find({ collection: "invites", where: { orderId: { equals: orderId } }, limit: 1, depth: 0, overrideAccess: true });
  const existing = found.docs[0];
  if (!existing) return { found: false as const };

  if (existing.paymentStatus === "paid") {
    const next = existing.orderPlan;
    if (!next || planRank(next) <= planRank(existing.plan)) return { found: true as const, alreadyPaid: true };
    await payload.update({ collection: "invites", id: existing.id, data: { plan: next, ...(paymentId ? { paymentId } : {}) }, depth: 0, overrideAccess: true });
    return { found: true as const, alreadyPaid: false, upgraded: true };
  }

  const { months } = await getPlanConfig(payload);
  const expires = new Date();
  expires.setMonth(expires.getMonth() + months);
  const updated = await payload.update({
    collection: "invites",
    where: { orderId: { equals: orderId }, paymentStatus: { not_equals: "paid" } },
    data: {
      paymentStatus: "paid",
      plan: existing.orderPlan ?? "basic",
      ...(existing.published ? {} : { published: existing.state, publishedAt: new Date().toISOString() }),
      paidAt: new Date().toISOString(),
      expiresAt: expires.toISOString(),
      ...(paymentId ? { paymentId } : {}),
    },
    depth: 0,
    overrideAccess: true,
  });
  const invite = updated.docs[0];
  if (!invite) return { found: true as const, alreadyPaid: true };
  await sendInviteLiveEmail(invite, months).catch((e) => console.error("[invite-email]", e));
  return { found: true as const, alreadyPaid: false };
}
