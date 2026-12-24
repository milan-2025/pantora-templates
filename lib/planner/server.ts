import "server-only";
import { randomBytes } from "crypto";
import type { Payload, Where } from "payload";
import { sendWithBrevo } from "@/lib/brevo";
import { emailLogin } from "@/lib/auth/emailLogin";
import { PasswordError, checkNewPassword, hasPassword, passwordSetBy, passwordsSetBy, removePassword, setPassword, signOutEverywhere } from "@/lib/auth/passwords";
import { quoteWithCode } from "@/lib/pricing";
import {
  LIMIT_KEYS, PlannerError, applyOps, canEditSection, counts, daysLeft, describeOps, effectiveStatus, guardOps, hiddenFor, hiddenParts, hideList,
  newExpiry, normEmail, overLimit, ownField, ownLimitsOf, planLimits, runSheetView, sectionAccess, stripHidden, stripOps, validEmail,
  type Limits, type Op, type State,
} from "./core";
import { appSecret } from "@/lib/appSecret";
import { escapeHtml as esc } from "@/lib/escapeHtml";
import { outgrown } from "@/lib/ownLimits";

export { PlannerError };

const secret = () => appSecret();
export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const SESSION_DAYS = 60;
const SNAPSHOT_EVERY_MS = 30 * 60_000; // a restore point at most every 30 minutes of editing
const KEEP_SNAPSHOTS = 60;
const MAX_SYNC_OPS_BYTES = 300_000;

/* ---------- plans ---------- */

// Payload documents, read loosely: the planner's JSON state has no fixed TypeScript shape.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;

export type PlanView = {
  id: string; planId: string; name: string; price: number; durationDays: number; collaborators: number;
  isTrial: boolean; active: boolean; tagline: string; badge: string; features: string[]; limits: Limits;
};

/** Starting plans, created the first time the planner is used. Edit them in /admin ▸ Wedding planner ▸ Planner plans. */
export const DEFAULT_PLANNER_PLANS = [
  {
    name: "Free trial", planId: "trial", isTrial: true, active: false, price: 0, durationDays: 31, collaborators: 2, sortOrder: 0,
    tagline: "Try everything for 31 days", badge: "",
    features: [{ text: "All planner screens" }, { text: "Up to 30 guests" }, { text: "You + 3 family members" }, { text: "Saved to the cloud" }],
    limits: { guests: 30, vendors: 25, payments: 25, hotels: 5, vehicles: 5, shopping: 20, shagun: 20, runsheet: 20 },
  },
  {
    name: "Family", planId: "family", isTrial: false, active: true, price: 1999, durationDays: 365, collaborators: 3, sortOrder: 10,
    tagline: "Everything for one wedding", badge: "Most chosen",
    features: [{ text: "Up to 500 guests" }, { text: "Unlimited vendors, payments and tasks" }, { text: "You + 3 family members" }, { text: "Activity log and restore" }, { text: "Valid for 1 year" }],
    limits: { guests: 500 },
  },
  {
    name: "Grand", planId: "grand", isTrial: false, active: true, price: 4999, durationDays: 365, collaborators: 10, sortOrder: 20,
    tagline: "For big families and big weddings", badge: "",
    features: [{ text: "Unlimited guests" }, { text: "You + 10 family members or your planner" }, { text: "Everything in Family" }, { text: "Valid for 1 year" }],
    limits: {},
  },
];

const toView = (d: Doc): PlanView => {
  const limits: Limits = {};
  for (const k of LIMIT_KEYS) {
    const v = d.limits?.[k];
    limits[k] = typeof v === "number" && v >= 0 ? v : null;
  }
  return {
    id: String(d.id), planId: d.planId, name: d.name, price: Math.max(0, Math.round(d.price ?? 0)), durationDays: d.durationDays ?? 365,
    collaborators: d.collaborators ?? 0, isTrial: Boolean(d.isTrial), active: d.active !== false, tagline: d.tagline ?? "", badge: d.badge ?? "",
    features: (d.features ?? []).map((f: Doc) => f.text).filter(Boolean), limits,
  };
};

export async function getPlans(payload: Payload): Promise<PlanView[]> {
  const find = () => payload.find({ collection: "planner-plans", limit: 100, depth: 0, sort: "sortOrder", overrideAccess: true });
  let res = await find();
  if (res.totalDocs === 0) {
    for (const p of DEFAULT_PLANNER_PLANS) {
      await payload.create({ collection: "planner-plans", data: p as never, overrideAccess: true }).catch(() => null); // another request may have created it
    }
    res = await find();
  }
  return res.docs.map((d) => toView(d as Doc));
}

export async function getPlan(payload: Payload, id: unknown): Promise<PlanView | null> {
  const key = id && typeof id === "object" ? (id as Doc).id : id;
  if (!key) return null;
  const d = await payload.findByID({ collection: "planner-plans", id: String(key), depth: 0, overrideAccess: true }).catch(() => null);
  return d ? toView(d as Doc) : null;
}

/** What this planner may hold today: its plan's limits, or its own where an admin set one. */
export async function limitsOf(payload: Payload, doc: Doc) {
  const plan = (await getPlan(payload, doc.plan)) ?? (await trialPlan(payload));
  return { plan, ...planLimits(plan, ownLimitsOf(doc)) };
}
/** Why there is no more room, and what helps: a bigger plan, or us when the limit is this planner's own. */
const noRoom = (plan: PlanView, held: boolean, own: boolean, what: string) =>
  held ? `Your planner is set up for ${what}. Contact us to add more.` : `Your ${own ? "planner" : `${plan.name} plan`} allows ${what}. Upgrade to add more.`;

export async function trialPlan(payload: Payload) {
  const plans = await getPlans(payload);
  return plans.find((p) => p.isTrial) ?? plans[0];
}

/* ---------- sign-in ---------- */

export const emailShell = (body: string) =>
  `<!doctype html><html><body style="margin:0;background:#FBF5EA;font-family:Arial,Helvetica,sans-serif;color:#2A2A2A"><div style="max-width:520px;margin:0 auto;padding:32px 20px"><div style="background:#FFFDF8;border:1px solid #EBE2EF;border-radius:24px;padding:28px">${body}</div><p style="text-align:center;font-size:12px;color:#888">Pandora Templates · Open the box. Everything’s ready.</p></div></body></html>`;
export const button = (href: string, text: string) =>
  `<a href="${href}" style="display:inline-block;padding:12px 22px;background:#3B1F4A;color:#fff;border-radius:999px;text-decoration:none;font-weight:600">${text}</a>`;

const auth = emailLogin({
  app: "planner",
  secret,
  sessionDays: SESSION_DAYS,
  logins: "planner-logins",
  fail: (message, status) => new PlannerError(message, status),
  codeMail: (code, minutes) => ({
    subject: `${code} is your Pandora Wedding Planner code`,
    html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">Your sign-in code</h2><p>Type this code in the planner to sign in:</p>
      <p style="font-size:34px;letter-spacing:8px;font-weight:700;color:#3B1F4A;margin:14px 0">${code}</p>
      <p style="font-size:13px;color:#666">It works for ${minutes} minutes. If you didn't ask for it, you can ignore this email.</p>`),
    text: `Your Pandora Wedding Planner code is ${code}. It works for ${minutes} minutes.`,
  }),
  passwordMail: (email, what) => ({
    subject: `Your wedding planner password was ${what}`,
    html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">Password ${what}</h2><p>The password for your Pandora Wedding Planner account (${esc(email)}) was just ${what}.</p>
      <p>${what === "removed" ? "You can still sign in any time with a code sent to this email." : "You can now sign in with this email and your password, or with a code sent to this email."}</p>
      <p>For your safety, the planner was signed out on your other phones and computers.</p>
      <p style="font-size:13px;color:#666">Wasn't you? Sign in with a code at ${esc(siteUrl())}/planner/login, then set a new password in Account.</p>`),
    text: `The password for your Pandora Wedding Planner account (${email}) was just ${what}, and the planner was signed out on your other devices. Wasn't you? Sign in with a code and set a new password in Account.`,
  }),
});

export const { startLogin, verifyLogin, passwordLogin, setMyPassword, refreshedToken } = auth;
export const plannerHasPassword = auth.hasPassword;
/** The signed-in email (or "support:<plannerId>") from the request's bearer token. */
export const subjectOf = (req: Request, payload: Payload) => auth.subjectOf(req, payload);
export const supportToken = (plannerId: string) => auth.tokenForSubject(`support:${plannerId}`, 2 * 3600_000);
/**
 * An admin's 2-hour edit pass for one customer planner ("admin:<plannerId>"): the owner's rights on that planner
 * only (functions, guests, settings, the invite link), without signing in as the customer. It is never refreshed
 * into a longer login and can't change the customer's own password; changes show as "Pandora admin".
 */
export const adminEditToken = (plannerId: string) => auth.tokenForSubject(`admin:${plannerId}`, 2 * 3600_000);

/* ---------- access ---------- */

export type Role = "owner" | "editor" | "viewer" | "support";

export function roleFor(p: Doc, subject: string): Role | null {
  if (subject === `support:${p.id}`) return "support";
  if (subject === `admin:${p.id}`) return "owner";
  const email = normEmail(subject);
  if (!email || email.startsWith("support:") || email.startsWith("admin:")) return null;
  if (normEmail(p.ownerEmail) === email) return "owner";
  const c = (p.collaborators ?? []).find((x: Doc) => normEmail(x.email) === email);
  return c ? (c.role === "viewer" ? "viewer" : "editor") : null;
}

export async function openPlanner(req: Request, payload: Payload, id: string) {
  const subject = await subjectOf(req, payload);
  if (!subject) throw new PlannerError("Please sign in again", 401);
  const doc = (await payload.findByID({ collection: "planners", id, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  const role = doc ? roleFor(doc, subject) : null;
  if (!doc || !role) throw new PlannerError("You don't have access to this planner", 403);
  return { doc, role, subject };
}

/** The signed-in email for meta(); the owner's when only the role is known. */
const subjectFor = (doc: Doc, role: Role, subject = "") => subject || (role === "owner" ? String(doc.ownerEmail ?? "") : role === "support" ? `support:${doc.id}` : "");

/** How a family member is shown to the owner in Sharing, with what they may edit on the Photos and Invite pages. */
export const collabOut = (c: Doc, madeHere?: Set<string>) => ({
  email: c.email, role: c.role ?? "editor", photos: sectionAccess(c, "photos"), invite: sectionAccess(c, "invite"), ids: sectionAccess(c, "ids"), hide: hideList(c.hide),
  /** Their password was made on this planner (Sharing), so the owner or admin may change it. */
  ...(madeHere ? { login: madeHere.has(normEmail(c.email)) } : {}),
});
/** A planner's family list as the owner or admin sees it, marking whose login was made here. */
async function collabList(payload: Payload, doc: Doc, list: Doc[] = (doc.collaborators ?? []) as Doc[]) {
  const made = await passwordsSetBy(payload, "planner", list.map((c) => normEmail(c.email)), madeBy(doc)).catch(() => new Set<string>());
  return list.map((c) => collabOut(c, made));
}
const madeBy = (doc: Doc) => `planner:${doc.id}`;
/** What a family member keeps when the list is saved again. */
export const collabKeep = (c: Doc) => ({ email: c.email, role: c.role, addedAt: c.addedAt, photos: c.photos ?? null, invite: c.invite ?? null, ids: c.ids ?? null, hide: c.hide ?? null });

export async function meta(payload: Payload, doc: Doc, role: Role, subject = "") {
  const { plan, limits, collaborators, held } = await limitsOf(payload, doc);
  const status = effectiveStatus(doc);
  const canWrite = (role === "owner" || role === "editor") && (status === "trial" || status === "active");
  return {
    id: String(doc.id),
    names: doc.names ?? "",
    owner: doc.ownerEmail,
    role,
    status,
    canWrite,
    expiresAt: doc.expiresAt ?? null,
    daysLeft: daysLeft(doc.expiresAt),
    plan: { id: plan.id, planId: plan.planId, name: plan.name, isTrial: plan.isTrial, price: plan.price, collaborators },
    limits,
    /** Limits of this planner's own that stay the same on any plan, so the app points to us and not to an upgrade. */
    held,
    /** Limits an admin set for this planner alone. */
    own: Object.keys(ownLimitsOf(doc)),
    counts: counts(viewState(doc, subjectFor(doc, role, subject))),
    /** Pages the couple hid from the signed-in person (the server leaves their data out too). */
    hidden: hiddenFor(doc, subjectFor(doc, role, subject)),
    collaborators: role === "owner" || role === "support" ? await collabList(payload, doc) : [],
    /** May the signed-in person edit the photo gallery / the invite (Photos and Invite pages)? */
    sections: { photos: canEditSection(doc, subjectFor(doc, role, subject), "photos"), invite: canEditSection(doc, subjectFor(doc, role, subject), "invite"), ids: !subjectFor(doc, role, subject).startsWith("admin:") && canEditSection(doc, subjectFor(doc, role, subject), "ids") },
    shareToken: role === "owner" || role === "editor" ? doc.shareToken || null : null,
    /** Unread notifications for the signed-in person (the 🔔 badge). */
    ...(role === "support" ? { unread: 0, me: "" } : await import("./notifyServer").then((m) => m.notifyMeta(payload, String(doc.id), subjectFor(doc, role, subject))).catch(() => ({ unread: 0, me: "" }))),
    /** The wedding planner running this wedding (Planner Pro): their name and logo show in the app. */
    ...(doc.studio ? { studio: await studioBrand(payload, doc) } : {}),
    rev: doc.rev ?? 0,
  };
}
const studioBrand = (payload: Payload, doc: Doc) => import("./pro").then((m) => m.brandOf(payload, doc)).catch(() => null);

const myPlannersWhere = (email: string): Where => ({ or: [{ ownerEmail: { equals: email } }, { "collaborators.email": { equals: email } }] });

export async function listMine(payload: Payload, email: string) {
  const res = await payload.find({ collection: "planners", where: myPlannersWhere(email), limit: 300, depth: 0, overrideAccess: true, select: { names: true, ownerEmail: true, collaborators: true, status: true, expiresAt: true, plan: true, studio: true } });
  const plans = new Map((await getPlans(payload)).map((p) => [p.id, p.name]));
  return Promise.all(
    res.docs.map(async (d: Doc) => ({
      id: String(d.id), names: d.names || "Our wedding", role: roleFor(d, email), status: effectiveStatus(d), plan: plans.get(String(typeof d.plan === "object" ? d.plan?.id : d.plan)) ?? "",
      ...(d.studio ? { studio: String(d.studio) } : {}),
    })),
  );
}

/** A new planner on the free trial. One per email: more weddings need a word with us (or the admin). */
export async function createPlanner(payload: Payload, email: string, state: State, source = "") {
  // Weddings run in Planner Pro belong to the business, so they don't use up a wedding planner's own.
  const owned = await payload.count({ collection: "planners", where: { and: [{ ownerEmail: { equals: email } }, { or: [{ studio: { exists: false } }, { studio: { equals: null } }] }] }, overrideAccess: true });
  if (owned.totalDocs > 0) throw new PlannerError("You already have a planner. Open it from the list.", 409);
  // A login someone else made for them (as family on another planner) isn't theirs to keep for their own planner.
  // This session may have come from that password, so it is signed out too: they sign in again with an emailed
  // code (which only the email's real owner gets) and then start the planner.
  if (await dropPasswordMadeByOthers(payload, email)) {
    throw new PlannerError("For your safety, please sign in again with a code sent to your email, then start your planner.", 401);
  }
  const plan = await trialPlan(payload);
  const doc = await payload.create({
    collection: "planners",
    data: {
      ownerEmail: email, plan: plan.id, status: "trial", expiresAt: new Date(Date.now() + plan.durationDays * 864e5).toISOString(),
      state, rev: 0, names: namesOf(state), guestCount: counts(state).guests, lastActivityAt: new Date().toISOString(),
      ...(source ? { source } : {}),
    } as never,
    overrideAccess: true,
  });
  return doc as Doc;
}

const namesOf = (s: State) => {
  const st = (s.settings ?? {}) as Record<string, string>;
  return st.bride || st.groom ? `${st.bride || "Bride"} & ${st.groom || "Groom"}`.slice(0, 120) : "";
};

/* ---------- saving & sync ---------- */

/**
 * Applies a batch of changes. Uses the save number as a lock: if someone else saved in between,
 * re-read and re-apply (rows merge one by one, so nobody's edit is lost).
 */
export async function savePlanner(payload: Payload, id: string, by: string, role: Role, ops: Op[], summary?: string) {
  if (role !== "owner" && role !== "editor") throw new PlannerError("You can view this planner but not change it", 403);
  for (let attempt = 0; attempt < 6; attempt++) {
    const doc = (await payload.findByID({ collection: "planners", id, depth: 0, overrideAccess: true })) as Doc;
    const status = effectiveStatus(doc);
    if (status === "expired" || status === "suspended") {
      throw new PlannerError(status === "expired" ? "Your plan has ended, so the planner is read-only. Upgrade to keep editing." : "This planner is paused. Please contact us.", 402, { reason: status });
    }
    const before = (doc.state ?? {}) as State;
    const okOps = guardOps(ops, hiddenParts(hiddenFor(doc, by)), before);
    const after = applyOps(before, okOps);
    const { plan, limits, held } = await limitsOf(payload, doc);
    const over = overLimit(before, after, limits);
    if (over) {
      const stuck = held.includes(over.key);
      throw new PlannerError(noRoom(plan, stuck, limits[over.key] !== plan.limits[over.key], `${over.limit} ${over.label.toLowerCase()}`), 402, { reason: "limit", limit: over, ...(stuck ? { held: true } : {}) });
    }
    const rev = (doc.rev ?? 0) + 1;
    const now = new Date().toISOString();
    const lock: Where = { and: [{ id: { equals: doc.id } }, doc.rev == null ? { rev: { exists: false } } : { rev: { equals: doc.rev } }] };
    const res = await payload.update({
      collection: "planners", where: lock,
      data: { state: after, rev, names: namesOf(after) || doc.names, guestCount: counts(after).guests, lastActivityAt: now } as never,
      depth: 0, overrideAccess: true,
    });
    if (!res.docs.length) continue; // someone saved first: try again on top of their version

    const replace = okOps.some((o) => "replace" in o);
    let snapshot: State | null = null;
    if (Object.keys(before).length) {
      const last = await payload.find({ collection: "planner-history", where: { planner: { equals: doc.id }, hasSnapshot: { equals: true } }, sort: "-createdAt", limit: 1, depth: 0, overrideAccess: true, select: { createdAt: true } });
      const lastAt = last.docs[0] ? new Date((last.docs[0] as Doc).createdAt).getTime() : 0;
      const bulkDelete = okOps.filter((o) => "c" in o && o.r === null).length >= 5;
      if (replace || bulkDelete || Date.now() - lastAt > SNAPSHOT_EVERY_MS) snapshot = before;
    }
    const opsJson = JSON.stringify(okOps);
    await payload.create({
      collection: "planner-history",
      data: {
        planner: doc.id, rev, by, summary: (summary || describeOps(okOps) || "Changes").slice(0, 300),
        ops: opsJson.length <= MAX_SYNC_OPS_BYTES ? okOps : null, snapshot, hasSnapshot: Boolean(snapshot),
      } as never,
      overrideAccess: true,
    });
    if (rev % 25 === 0) void prune(payload, doc.id, rev).catch((e) => console.error("[planner-prune]", e));
    if (!replace && okOps.some((o) => "c" in o && o.c === "tasks")) {
      // Tell people about tasks someone else just assigned to them (in the background: the save is already done).
      void import("./notifyServer").then((m) => m.notifyAssigned(payload, doc, before, after, by)).catch((e) => console.error("[planner-notify] assign", e));
    }
    if (doc.invite && okOps.some((o) => "replace" in o || ("c" in o && (o.c === "guests" || o.c === "functions")) || ("k" in o && o.k === "settings"))) {
      // Keep the connected wedding invite in step (guest list, functions, names, date). Loaded on demand: it imports this file.
      try {
        const { syncInvite } = await import("@/lib/invitePlanner");
        await syncInvite(payload, { ...doc, state: after, rev });
      } catch (e) {
        console.error("[planner-invite-sync]", e);
      }
    }
    return { rev };
  }
  throw new PlannerError("Lots of changes at once. Please try again.", 409);
}

async function prune(payload: Payload, plannerId: string, rev: number) {
  await payload.delete({ collection: "planner-history", where: { planner: { equals: plannerId }, rev: { less_than: rev - 2000 }, hasSnapshot: { equals: false } }, overrideAccess: true });
  const old = await payload.find({ collection: "planner-history", where: { planner: { equals: plannerId }, hasSnapshot: { equals: true } }, sort: "-createdAt", limit: 500, depth: 0, overrideAccess: true, select: { rev: true } });
  const drop = old.docs.slice(KEEP_SNAPSHOTS).map((d: Doc) => d.id);
  if (drop.length) await payload.update({ collection: "planner-history", where: { id: { in: drop } }, data: { snapshot: null, hasSnapshot: false } as never, overrideAccess: true });
}

/** What another device needs to catch up from save number `since`: the changes, or the whole planner if that's simpler. */
/** The planner as this person may see it: pages the couple hid from them are left out. */
export const viewState = (doc: Doc, subject: string) => stripHidden((doc.state ?? null) as State | null, hiddenParts(hiddenFor(doc, subject)));

export async function changesSince(payload: Payload, doc: Doc, since: number, subject = "") {
  const h = hiddenParts(hiddenFor(doc, subject));
  const rev = doc.rev ?? 0;
  if (since === rev) return { rev, changes: [] as { rev: number; by: string; ops: Op[] }[] };
  if (since >= 0 && since < rev && rev - since <= 200) {
    const res = await payload.find({ collection: "planner-history", where: { planner: { equals: doc.id }, rev: { greater_than: since } }, sort: "rev", limit: 200, depth: 0, overrideAccess: true, select: { rev: true, by: true, ops: true } });
    const rows = res.docs as Doc[];
    if (rows.length === rev - since && rows.every((r) => Array.isArray(r.ops))) return { rev, changes: rows.map((r) => ({ rev: r.rev, by: r.by, ops: stripOps(r.ops, h) })) };
  }
  return { rev, state: viewState(doc, subject) };
}

export async function listHistory(payload: Payload, plannerId: string) {
  const res = await payload.find({ collection: "planner-history", where: { planner: { equals: plannerId } }, sort: "-createdAt", limit: 150, depth: 0, overrideAccess: true, select: { rev: true, by: true, summary: true, hasSnapshot: true, createdAt: true } });
  return res.docs.map((d: Doc) => ({ id: String(d.id), rev: d.rev, by: d.by, summary: d.summary, at: d.createdAt, restorable: Boolean(d.hasSnapshot) }));
}

/** Puts the planner back to how it was just before the chosen save. The restore itself is logged, so it can be undone too. */
export async function restore(payload: Payload, plannerId: string, by: string, role: Role, historyId: string) {
  const h = (await payload.findByID({ collection: "planner-history", id: historyId, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  const hp = h && (typeof h.planner === "object" ? h.planner?.id : h.planner);
  if (!h || String(hp) !== String(plannerId) || !h.hasSnapshot || !h.snapshot) throw new PlannerError("That restore point is no longer available", 404);
  const when = new Date(h.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return savePlanner(payload, plannerId, by, role, [{ replace: h.snapshot }], `Restored to how it was on ${when}`);
}

/* ---------- collaborators ---------- */

/**
 * The owner (or Pandora support, from the admin) adds a family member. With a password, a login is made for
 * them so they can sign in with email + password straight away, which helps elders who don't read email codes.
 * A login is only made for an email that doesn't use the planner yet (no password, no planner of its own, not
 * on another planner): nobody can take over an account someone already uses. Those people are added as usual
 * and sign in with their own password or an emailed code. The password itself is never emailed.
 */
export async function addCollaborator(payload: Payload, doc: Doc, rawEmail: unknown, rawRole: unknown, opts: { password?: unknown; by?: Role; sender?: string } = {}) {
  const email = normEmail(rawEmail);
  const support = opts.by === "support";
  if (!validEmail(email)) throw new PlannerError("Please enter a valid email");
  if (email === normEmail(doc.ownerEmail)) throw new PlannerError("That's the owner's own email");
  const wantsLogin = typeof opts.password === "string" && opts.password !== "";
  if (wantsLogin) { try { checkNewPassword(opts.password); } catch (e) { throw new PlannerError(e instanceof PasswordError ? e.message : "Please choose another password"); } }
  const status = effectiveStatus(doc);
  if (!support && (status === "expired" || status === "suspended")) throw new PlannerError("Renew your plan to invite family members", 402, { reason: status });
  const { plan, collaborators: max, held } = await limitsOf(payload, doc);
  const list = (doc.collaborators ?? []) as Doc[];
  if (list.some((c) => normEmail(c.email) === email)) throw new PlannerError("They already have access");
  // Pandora support may add more people than the plan allows (the admin can too, in the planner's record).
  if (!support && max != null && list.length >= max) {
    const stuck = held.includes("collaborators"), what = `${max} family member${max === 1 ? "" : "s"}`;
    throw new PlannerError(
      stuck ? noRoom(plan, true, true, what) : max === 0 ? `Inviting family members comes with a paid plan. Upgrade to plan together.` : `Your ${max === plan.collaborators ? `${plan.name} plan` : "planner"} allows ${what}. Upgrade to invite more.`,
      402, { reason: "collaborators", limit: max, ...(stuck ? { held: true } : {}) },
    );
  }
  // Joining a second planner: a password the first planner's owner chose for them must not open this one too.
  await dropPasswordMadeByOthers(payload, email, madeBy(doc));
  const loginMade = wantsLogin && !(await usesPlanner(payload, email, doc.id));
  const role = rawRole === "viewer" ? "viewer" : "editor";
  const collaborators = [...list.map(collabKeep), { email, role, addedAt: new Date().toISOString(), photos: null, invite: null, ids: null, hide: null }];
  await payload.update({ collection: "planners", id: doc.id, data: { collaborators } as never, overrideAccess: true });
  if (loginMade) await setPassword(payload, "planner", email, opts.password, madeBy(doc));
  const who = doc.names || "a wedding";
  const brand = doc.studio ? await studioBrand(payload, doc) : null;
  const by = support ? "Pandora Templates" : opts.sender || brand?.name || String(doc.ownerEmail ?? "");
  await sendWithBrevo({
    to: [{ email }],
    subject: `You're invited to plan ${who} 💐`,
    html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">Join the wedding planner</h2>
      <p>${esc(by)} added you to the planner for <b>${esc(who)}</b>, so you can ${role === "viewer" ? "see" : "help with"} guests, budget, vendors and more.</p>
      <p>${button(`${siteUrl()}/planner`, "Open the planner")}</p>
      <p style="font-size:13px;color:#666">${
        loginMade
          ? `A login was made for you: sign in with this email address (${esc(email)}) and the password ${esc(by)} gave you. We never send passwords by email. You can also sign in with a code we email you, and change the password any time in Account.`
          : `Sign in with this email address (${esc(email)}). We'll send you a code, no password needed.`
      }</p>`),
  }).catch((e) => console.error("[planner-invite-email]", e));
  return { collaborators: await collabList(payload, doc, collaborators), login: wantsLogin ? (loginMade ? "made" : "exists") : "none" };
}

/**
 * A planner owner may make a login (email + a password they choose) for a family member. That password is the
 * owner's to know, so it only ever opens planners that owner shares: once the email starts its own planner or is
 * added to another one, the password is removed and every session it opened is signed out. They sign in with an
 * emailed code from then on, or set their own password in Account. Returns true if a password was removed.
 */
export async function dropPasswordMadeByOthers(payload: Payload, email: string, keepFor = "") {
  const by = await passwordSetBy(payload, "planner", email).catch(() => "");
  if (!by.startsWith("planner:") || by === keepFor) return false;
  await removePassword(payload, "planner", email);
  await signOutEverywhere(payload, "planner", email);
  return true;
}

/** Does this email already use the planner: its own password, a planner it owns, or a place on another planner? */
async function usesPlanner(payload: Payload, email: string, exceptId: unknown) {
  if (await hasPassword(payload, "planner", email)) return true;
  const r = await payload.count({ collection: "planners", where: { and: [myPlannersWhere(email), { id: { not_equals: String(exceptId) } }] }, overrideAccess: true });
  return r.totalDocs > 0;
}

/**
 * The owner or support changes the password of a family member whose login was made on this planner (an elder
 * who forgot it). Their other sign-ins end, and they get an email saying so.
 */
export async function resetCollaboratorPassword(payload: Payload, doc: Doc, rawEmail: unknown, raw: unknown) {
  const email = normEmail(rawEmail);
  const list = (doc.collaborators ?? []) as Doc[];
  if (!list.some((c) => normEmail(c.email) === email)) throw new PlannerError("That person isn't on this planner", 404);
  if ((await passwordSetBy(payload, "planner", email)) !== madeBy(doc)) {
    throw new PlannerError("Their login wasn't made here, so only they can change their password (in Account), or sign in with an emailed code.", 403);
  }
  try { await setPassword(payload, "planner", email, raw, madeBy(doc)); } catch (e) { throw new PlannerError(e instanceof PasswordError ? e.message : "Please choose another password"); }
  await signOutEverywhere(payload, "planner", email);
  const who = doc.names || "a wedding";
  await sendWithBrevo({
    to: [{ email }],
    subject: `Your wedding planner password was changed`,
    html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">New planner password</h2>
      <p>The password for your login to the planner for <b>${esc(who)}</b> was changed by the planner's owner. Ask them for the new one, or sign in with a code we email you.</p>
      <p>${button(`${siteUrl()}/planner`, "Open the planner")}</p>`),
  }).catch((e) => console.error("[planner-reset-email]", e));
  return collabList(payload, doc);
}

export async function removeCollaborator(payload: Payload, doc: Doc, rawEmail: unknown) {
  const email = normEmail(rawEmail);
  const collaborators = ((doc.collaborators ?? []) as Doc[]).filter((c) => normEmail(c.email) !== email).map(collabKeep);
  await payload.update({ collection: "planners", id: doc.id, data: { collaborators } as never, overrideAccess: true });
  // A login made here goes with the access: the password stops working and its sign-ins end.
  if ((await passwordSetBy(payload, "planner", email).catch(() => "")) === madeBy(doc)) {
    await removePassword(payload, "planner", email);
    await signOutEverywhere(payload, "planner", email);
  }
  return collabList(payload, doc, collaborators);
}

/** The owner chooses who may edit the photo gallery and the invite (Sharing). Passes already handed out run out within hours. */
export async function setCollaboratorAccess(payload: Payload, doc: Doc, rawEmail: unknown, b: { photos?: unknown; invite?: unknown; ids?: unknown; hide?: unknown }) {
  const email = normEmail(rawEmail);
  const list = (doc.collaborators ?? []) as Doc[];
  if (!list.some((c) => normEmail(c.email) === email)) throw new PlannerError("That person isn't on this planner", 404);
  const yn = (v: unknown, cur: unknown) => (typeof v === "boolean" ? (v ? "yes" : "no") : (cur ?? null));
  const collaborators = list.map((c) => {
    const k = collabKeep(c);
    const hide = Array.isArray(b.hide) ? hideList(b.hide.join(",")).join(",") || null : k.hide;
    return normEmail(c.email) === email ? { ...k, photos: yn(b.photos, k.photos), invite: yn(b.invite, k.invite), ids: yn(b.ids, k.ids), hide } : k;
  });
  await payload.update({ collection: "planners", id: doc.id, data: { collaborators } as never, overrideAccess: true });
  return collabList(payload, doc, collaborators);
}

/* ---------- run sheet link ---------- */

/** Turns the view-only run sheet link on (a new random code if there is none) or off. */
export async function setShareLink(payload: Payload, doc: Doc, role: Role, onOff: boolean) {
  if (role !== "owner" && role !== "editor") throw new PlannerError("Only the owner or an editor can share the run sheet", 403);
  const status = effectiveStatus(doc);
  if (onOff && (status === "expired" || status === "suspended")) throw new PlannerError("Renew your plan to share the run sheet", 402, { reason: status });
  const shareToken = onOff ? doc.shareToken || randomBytes(15).toString("base64url") : null;
  await payload.update({ collection: "planners", id: doc.id, data: { shareToken } as never, depth: 0, overrideAccess: true });
  return { shareToken };
}

/** The run sheet behind a link, or null when the link is off, unknown or the planner is paused. */
export async function sharedRunSheet(payload: Payload, token: string) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return null;
  const res = await payload.find({ collection: "planners", where: { shareToken: { equals: token } }, limit: 1, depth: 0, overrideAccess: true, select: { state: true, status: true, expiresAt: true, studio: true } });
  const doc = res.docs[0] as Doc | undefined;
  if (!doc || effectiveStatus(doc) === "suspended") return null;
  const view = runSheetView(doc.state as State), brand = doc.studio ? await studioBrand(payload, doc) : null;
  return view && brand ? { ...view, brand } : view;
}

/* ---------- payments ---------- */

/** Price for a planner plan (or the Planner + Invite bundle) after an optional code. */
export async function quotePlan(payload: Payload, plan: PlanView, coupon?: string, opts: { bundle?: boolean; pack?: boolean } = {}) {
  if (!coupon) return { total: plan.price, discount: 0 };
  // Planner-only fixed ₹ codes (Admin → Planner landing page & promo codes) come first.
  const g = (await payload.findGlobal({ slug: "planner-landing" as never, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  const own = (g?.promoCodes ?? []).find((c: Doc) => String(c.code ?? "").toUpperCase() === coupon.toUpperCase());
  if (own) {
    if (!own.active || (own.validUntil && new Date(own.validUntil).getTime() < Date.now())) return { total: plan.price, discount: 0, error: "That code has expired" };
    const total = Math.max(1, plan.price - Math.max(0, Math.round(Number(own.amountOff) || 0))); // Razorpay needs at least ₹1
    return { total, discount: plan.price - total };
  }
  // Coupon & affiliate codes (Admin → Shop → Coupon & affiliate codes): %, flat ₹ or a special price, per plan.
  const target = opts.pack
    ? ({ kind: "pack", name: "the Shaadi pack" } as const)
    : opts.bundle
      ? ({ kind: "bundle", name: "the Planner + Invite bundle" } as const)
      : ({ kind: "planner", id: plan.id, name: `the ${plan.name} plan` } as const);
  const q = await quoteWithCode(payload, coupon, target, plan.price);
  return q.error ? { total: plan.price, discount: 0, error: q.error } : { total: q.total, discount: q.discount, label: q.label };
}

/** Both bundles unlock the invite as a website and as PDFs (one record, one plan): the couple may send either. */
const PDF_NOTE = () => `<p>Your <b>PDF wedding invites</b> are included too, with a PDF for every family: <a href="${siteUrl()}/planner#pdfinvite">make or send your PDFs</a>. Use the website, the PDF or both.</p>`;

/** Applies a confirmed Razorpay payment: switches the plan and extends validity. Safe to call twice (checkout page + webhook). */
export async function markPlannerPaid(payload: Payload, orderId: string, paymentId?: string) {
  const found = await payload.find({ collection: "planners", where: { orderId: { equals: orderId } }, limit: 1, depth: 0, overrideAccess: true });
  const doc = found.docs[0] as Doc | undefined;
  if (!doc) return { found: false as const };
  if (doc.orderPaid) return { found: true as const, alreadyPaid: true };
  const plan = await getPlan(payload, doc.orderPlan);
  if (!plan) return { found: true as const, alreadyPaid: false, error: "plan missing" };
  const prevPlan = typeof doc.plan === "object" ? doc.plan?.id : doc.plan;
  // An extra we gave on the old plan that the new plan beats is cleared; every other limit of theirs stays.
  const before = await getPlan(payload, prevPlan);
  const cleared = before && before.id !== plan.id ? outgrown(ownLimitsOf(doc), { ...before.limits, collaborators: before.collaborators }, { ...plan.limits, collaborators: plan.collaborators }) : {};
  const own = { ...ownLimitsOf(doc), ...cleared }, family = planLimits(plan, own).collaborators;
  const expires = newExpiry({ expiresAt: doc.expiresAt, status: doc.status, plan: String(prevPlan) }, plan.id, plan.durationDays);
  const res = await payload.update({
    collection: "planners",
    where: { and: [{ orderId: { equals: orderId } }, { orderPaid: { not_equals: true } }] },
    data: { plan: plan.id, status: "paid", paidAt: new Date().toISOString(), expiresAt: expires.toISOString(), amount: doc.orderAmount, orderPaid: true, ...(paymentId ? { paymentId } : {}), ...Object.fromEntries(Object.keys(cleared).map((k) => [ownField(k), null])) } as never,
    depth: 0, overrideAccess: true, context: { ownLimits: Object.keys(cleared).length > 0 },
  });
  if (!res.docs.length) return { found: true as const, alreadyPaid: true };
  let bundleNote = "";
  if (doc.orderPack) {
    // Shaadi pack: the wedding invite goes live on Premium and the photo gallery is paid for too.
    try {
      const { grantPack, inviteUrl } = await import("@/lib/invitePlanner");
      const { invite, gallery } = await grantPack(payload, doc);
      bundleNote = `<p>Your <b>wedding invite</b> is live on Premium: <a href="${inviteUrl(invite.slug)}">${inviteUrl(invite.slug)}</a>. Open it from the planner's dashboard to finish the design.</p>${PDF_NOTE()}
        <p>Your <b>wedding photo gallery</b> is ready: <a href="${siteUrl()}/p/${gallery.slug}">${siteUrl()}/p/${gallery.slug}</a>. We've emailed you its private dashboard link separately; you can also sign in at <a href="${siteUrl()}/photos">pandoratemplates.com/photos</a> with this email.</p>`;
    } catch (e) {
      console.error("[planner-pack]", e);
    }
  } else if (doc.orderBundle) {
    // Planner + Invite bundle: the wedding invite goes live on Premium too.
    try {
      const { grantBundleInvite, inviteUrl } = await import("@/lib/invitePlanner");
      const inv = await grantBundleInvite(payload, doc);
      bundleNote = `<p>Your <b>wedding invite</b> is live on Premium too: <a href="${inviteUrl(inv.slug)}">${inviteUrl(inv.slug)}</a>. Open it from the planner's dashboard to finish the design.</p>${PDF_NOTE()}`;
    } catch (e) {
      console.error("[planner-bundle-invite]", e);
    }
  }
  await sendWithBrevo({
    to: [{ email: doc.ownerEmail }],
    subject: `Your ${plan.name} plan is active 🎉`,
    html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">Thank you!</h2><p>Your wedding planner is now on the <b>${esc(plan.name)}</b> plan, valid until <b>${expires.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</b>.</p>
      ${family !== 0 ? `<p>You can now invite ${family == null ? "as many family members as you like" : `up to ${family} family member${family === 1 ? "" : "s"}`} from <b>Sharing</b> in the planner.</p>` : ""}${bundleNote}<p>${button(`${siteUrl()}/planner`, "Open my planner")}</p>`),
  }).catch((e) => console.error("[planner-paid-email]", e));
  return { found: true as const, alreadyPaid: false };
}
