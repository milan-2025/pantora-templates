import "server-only";
import type { Payload, Where } from "payload";
import { sendWithBrevo } from "@/lib/brevo";
import { getPaymentProvider } from "@/lib/payments";
import { PlannerError, cleanState, normEmail, validEmail, type State } from "./core";
import { istToday } from "./notify";
import { DEFAULT_PRO, PRO_PEOPLE, cleanBusiness, proAccess, proConfig, proRole, readLogo, weddingCard, type ProConfig, type ProRole } from "./proCore";
import { addCollaborator, button, collabKeep, emailShell, getPlans, siteUrl } from "./server";
import { escapeHtml as esc } from "@/lib/escapeHtml";
import { limitFor, outgrown } from "@/lib/ownLimits";

/**
 * Planner Pro on the database. A studio's weddings are ordinary planners owned by the studio's owner, marked with
 * `studio`; they stay open as long as the studio's own plan does, so nothing else in the planner needs to know.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- documents with JSON state, as in ./server
type Doc = Record<string, any>;
const S = "planner-studios" as never;
const P = "planners" as const;
const idOf = (v: unknown) => String(v ?? "");

export const getProConfig = async (payload: Payload): Promise<ProConfig> => proConfig((await payload.findGlobal({ slug: "pro-plans" as never, depth: 0, overrideAccess: true }).catch(() => null)) as never);

/** The studio this email owns or works for. */
export async function studioFor(payload: Payload, email: string): Promise<{ studio: Doc; role: ProRole } | null> {
  if (!validEmail(email)) return null;
  const r = await payload.find({ collection: S, where: { or: [{ ownerEmail: { equals: email } }, { "team.email": { equals: email } }] } as Where, limit: 5, depth: 0, overrideAccess: true });
  const list = (r.docs as Doc[]).map((studio) => ({ studio, role: proRole(studio, email) })).filter((x): x is { studio: Doc; role: ProRole } => Boolean(x.role));
  return list.find((x) => x.role === "owner") ?? list[0] ?? null;
}
const studioById = async (payload: Payload, id: unknown) => (id ? ((await payload.findByID({ collection: S, id: idOf(id), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null) : null);

/** What couples see of the studio on their planner and shared pages. Null when the wedding isn't a studio's. */
export async function brandOf(payload: Payload, planner: Doc) {
  const s = await studioById(payload, planner.studio);
  return s ? { id: idOf(s.id), name: String(s.name ?? ""), phone: String(s.phone ?? ""), website: String(s.website ?? ""), color: String(s.color ?? ""), logo: s.logoAt ? `/api/planner/pro/logo/${s.id}?v=${Date.parse(s.logoAt)}` : "" } : null;
}

/** The plan every Pro wedding is on: no limits, room for the families and the team. Made the first time it is needed; never sold on its own. */
async function weddingPlan(payload: Payload) {
  const have = (await getPlans(payload)).find((p) => p.planId === "pro-wedding");
  if (have) return have.id;
  const made = (await payload.create({
    collection: "planner-plans",
    data: { name: "Planner Pro", planId: "pro-wedding", isTrial: false, active: false, price: 0, durationDays: 365, collaborators: PRO_PEOPLE, sortOrder: 90, tagline: "A wedding run by a wedding planner on Planner Pro", badge: "", features: [], limits: {} } as never,
    overrideAccess: true,
  }).catch(() => null)) as Doc | null;
  return made ? idOf(made.id) : (await getPlans(payload)).find((p) => p.planId === "pro-wedding")!.id;
}

const weddingsWhere = (studio: Doc): Where => ({ studio: { equals: idOf(studio.id) } });
export const openWeddings = async (payload: Payload, studio: Doc) => (await payload.count({ collection: P, where: { and: [weddingsWhere(studio), { studioDone: { not_equals: true } }] }, overrideAccess: true })).totalDocs;
/** Open weddings end when the studio's plan ends. */
async function syncDates(payload: Payload, studio: Doc) {
  const status = studio.status === "suspended" ? "suspended" : "paid";
  const docs = (await payload.find({ collection: P, where: { and: [weddingsWhere(studio), { studioDone: { not_equals: true } }] }, limit: 500, depth: 0, overrideAccess: true, select: { expiresAt: true, status: true } })).docs as Doc[];
  for (const d of docs) if (d.expiresAt !== studio.expiresAt || d.status !== status) await payload.update({ collection: P, id: d.id, data: { expiresAt: studio.expiresAt, status } as never, depth: 0, overrideAccess: true });
}

const mustOwn = (role: ProRole) => { if (role !== "owner") throw new PlannerError("Only the owner of the business can do that", 403); };

/** Everything the Pro home screen shows. */
export async function proView(payload: Payload, email: string) {
  const cfg = await getProConfig(payload);
  const plans = cfg.plans.filter((p) => p.on);
  const mine = await studioFor(payload, email);
  if (!mine) return { studio: null, plans, trialDays: cfg.trialDays, trialWeddings: cfg.trialWeddings };
  const { studio, role } = mine;
  await syncDates(payload, studio);
  const a = proAccess(studio, cfg);
  const today = istToday();
  const docs = (await payload.find({
    collection: P, where: weddingsWhere(studio), limit: 300, depth: 0, overrideAccess: true, sort: "-createdAt",
    select: { names: true, state: true, studioDone: true, collaborators: true, lastActivityAt: true },
  })).docs as Doc[];
  const team = ((studio.team ?? []) as Doc[]).map((t) => normEmail(t.email));
  return {
    plans, trialDays: cfg.trialDays, trialWeddings: cfg.trialWeddings, today,
    studio: {
      ...(await brandOf(payload, { studio: studio.id }))!, role, status: a.status, live: a.live, expiresAt: studio.expiresAt ?? null, daysLeft: a.daysLeft,
      plan: a.plan ? { id: a.plan.id, name: a.plan.name } : null, limits: { weddings: a.weddings, team: a.team },
      owner: studio.ownerEmail, team: role === "owner" ? team : [],
    },
    weddings: docs.map((d) => ({
      id: idOf(d.id), names: d.names || "New wedding", done: Boolean(d.studioDone), lastActivityAt: d.lastActivityAt ?? null,
      // The family's own logins, without the studio's team.
      shared: ((d.collaborators ?? []) as Doc[]).map((c) => normEmail(c.email)).filter((e) => !team.includes(e)),
      ...weddingCard(d.state, today),
    })),
  };
}

/** Starts a studio on the free trial. */
export async function startStudio(payload: Payload, email: string, raw: Record<string, unknown>) {
  if (await studioFor(payload, email)) throw new PlannerError("You already have a Planner Pro account", 409);
  const b = cleanBusiness(raw);
  if (b.name.length < 2) throw new PlannerError("Please type your business name");
  const cfg = await getProConfig(payload);
  await payload.create({ collection: S, data: { ...b, ownerEmail: email, status: "trial", expiresAt: new Date(Date.now() + cfg.trialDays * 864e5).toISOString(), team: [] } as never, overrideAccess: true });
  return { ok: true };
}

export async function saveBusiness(payload: Payload, studio: Doc, role: ProRole, raw: Record<string, unknown>) {
  mustOwn(role);
  const b = cleanBusiness(raw);
  if (b.name.length < 2) throw new PlannerError("Please type your business name");
  const data: Doc = { ...b };
  if (raw.logo === "") { data.logo = null; data.logoAt = null; }
  else if (raw.logo !== undefined) {
    if (!readLogo(raw.logo)) throw new PlannerError("That picture didn't work. Use a PNG or JPG.");
    data.logo = raw.logo; data.logoAt = new Date().toISOString();
  }
  await payload.update({ collection: S, id: studio.id, data: data as never, depth: 0, overrideAccess: true });
  return { ok: true };
}
export async function studioLogo(payload: Payload, id: string) {
  const s = await studioById(payload, /^[a-z0-9]{1,40}$/i.test(id) ? id : "");
  return readLogo(s?.logo);
}

const roomForOne = async (payload: Payload, studio: Doc, cfg: ProConfig) => {
  const a = proAccess(studio, cfg);
  if (!a.live) throw new PlannerError(a.status === "suspended" ? "Your account is paused. Please contact us." : "Your plan has ended. Renew it to open weddings again.", 402, { reason: "ended" });
  if ((await openWeddings(payload, studio)) >= a.weddings) throw new PlannerError(`Your plan has room for ${a.weddings} open wedding${a.weddings === 1 ? "" : "s"}. Mark a finished one as done, or ${a.held.weddings ? "contact us for more room" : "choose a bigger plan"}.`, 402, { reason: "weddings" });
};

/** A new wedding: a full planner for this couple, shared with the team, and with the couple if their email is given. */
export async function addWedding(payload: Payload, studio: Doc, by: string, raw: Record<string, unknown>) {
  await roomForOne(payload, studio, await getProConfig(payload));
  const state = cleanState(raw.state ?? {}) as State, set = (state.settings ?? {}) as Record<string, string>;
  if (!set.bride && !set.groom) throw new PlannerError("Please type the couple's names");
  const couple = normEmail(raw.email);
  if (couple && !validEmail(couple)) throw new PlannerError("That email doesn't look right");
  const team = ((studio.team ?? []) as Doc[]).map((t) => normEmail(t.email));
  if (couple && (couple === studio.ownerEmail || team.includes(couple))) throw new PlannerError("That's your own team's email. Use the couple's.");
  const names = [set.bride, set.groom].filter(Boolean).join(" & ").slice(0, 120);
  const doc = (await payload.create({
    collection: P,
    data: {
      ownerEmail: studio.ownerEmail, studio: idOf(studio.id), plan: await weddingPlan(payload), status: "paid", expiresAt: studio.expiresAt, state, rev: 0, names, source: "planner-pro",
      lastActivityAt: new Date().toISOString(), collaborators: team.map((email) => ({ email, role: "editor", addedAt: new Date().toISOString() })),
    } as never,
    overrideAccess: true,
  })) as Doc;
  let invited = false;
  if (couple) invited = await addCollaborator(payload, doc, couple, "editor", { sender: String(studio.name) }).then(() => true, (e) => { console.error("[pro-invite]", e); return false; });
  return { id: idOf(doc.id), names, by, ...(couple ? { invited } : {}) };
}

async function weddingOf(payload: Payload, studio: Doc, id: unknown) {
  const d = (await payload.findByID({ collection: P, id: idOf(id), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  if (!d || idOf(d.studio) !== idOf(studio.id)) throw new PlannerError("That wedding isn't on your list", 404);
  return d;
}
/** Done: the wedding stays readable and stops counting towards the plan. It can be opened again while there is room. */
export async function setDone(payload: Payload, studio: Doc, id: unknown, done: boolean) {
  const d = await weddingOf(payload, studio, id);
  if (Boolean(d.studioDone) === done) return { ok: true };
  if (!done) await roomForOne(payload, studio, await getProConfig(payload));
  await payload.update({ collection: P, id: d.id, data: { studioDone: done, expiresAt: done ? new Date().toISOString() : studio.expiresAt } as never, depth: 0, overrideAccess: true });
  return { ok: true };
}
/** Hands the planner to the couple for good: they own it from now on, and the studio keeps the access it had as a helper. */
export async function handOver(payload: Payload, studio: Doc, role: ProRole, id: unknown, rawEmail: unknown) {
  mustOwn(role);
  const d = await weddingOf(payload, studio, id), email = normEmail(rawEmail), own = normEmail(studio.ownerEmail);
  if (!validEmail(email)) throw new PlannerError("Please type the couple's email");
  if (email === own) throw new PlannerError("That's your own email. Use the couple's.");
  const rest = ((d.collaborators ?? []) as Doc[]).filter((c) => normEmail(c.email) !== email).map(collabKeep);
  await payload.update({
    collection: P, id: d.id, depth: 0, overrideAccess: true,
    // Guests' photo IDs were sent for the planning team; the couple decides afresh who sees them.
    data: { ownerEmail: email, studio: null, studioDone: false, expiresAt: d.studioDone ? studio.expiresAt : d.expiresAt, collaborators: [...rest.map((c) => ({ ...c, ids: null })), { email: own, role: "editor", addedAt: new Date().toISOString() }] } as never,
  });
  await sendWithBrevo({
    to: [{ email }], subject: `${studio.name} handed your wedding planner to you`,
    html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">It's yours now</h2><p>${esc(String(studio.name))} has made you the owner of the planner for <b>${esc(d.names || "your wedding")}</b>: guests, budget, vendors and everything else in it.</p>
      <p>${button(`${siteUrl()}/planner`, "Open my planner")}</p><p style="font-size:13px;color:#666">Sign in with this email address (${esc(email)}); we'll send you a code. They can still help with it. To change that, open Sharing in the planner.</p>`),
  }).catch((e) => console.error("[pro-handover-email]", e));
  return { ok: true };
}

/** Adds or removes someone on the team, on the studio and on every wedding it has. */
export async function setTeam(payload: Payload, studio: Doc, role: ProRole, rawEmail: unknown, add: boolean) {
  mustOwn(role);
  const email = normEmail(rawEmail), team = ((studio.team ?? []) as Doc[]).map((t) => normEmail(t.email));
  if (!validEmail(email)) throw new PlannerError("Please enter a valid email");
  if (add) {
    if (email === normEmail(studio.ownerEmail)) throw new PlannerError("That's your own email");
    if (team.includes(email)) throw new PlannerError("They're already on your team");
    const a = proAccess(studio, await getProConfig(payload));
    if (team.length >= a.team) throw new PlannerError(`Your plan has room for ${a.team} team member${a.team === 1 ? "" : "s"}. ${a.held.team ? "Contact us" : "Choose a bigger plan"} to add more.`, 402, { reason: "team" });
    if (await studioFor(payload, email)) throw new PlannerError("They already use Planner Pro with another business");
  }
  const next = add ? [...team, email] : team.filter((e) => e !== email);
  await payload.update({ collection: S, id: studio.id, data: { team: next.map((e) => ({ email: e })) } as never, depth: 0, overrideAccess: true });
  const docs = (await payload.find({ collection: P, where: weddingsWhere(studio), limit: 500, depth: 0, overrideAccess: true, select: { collaborators: true } })).docs as Doc[];
  for (const d of docs) {
    const list = ((d.collaborators ?? []) as Doc[]).map(collabKeep), has = list.some((c) => normEmail(c.email) === email);
    if (add === has) continue;
    await payload.update({ collection: P, id: d.id, data: { collaborators: add ? [...list, { email, role: "editor", addedAt: new Date().toISOString() }] : list.filter((c) => normEmail(c.email) !== email) } as never, depth: 0, overrideAccess: true });
  }
  if (add) {
    await sendWithBrevo({
      to: [{ email }], subject: `You're on the ${studio.name} team`,
      html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">Welcome to the team</h2><p><b>${esc(String(studio.name))}</b> added you to Pandora Planner Pro, so you can open and edit all their weddings.</p><p>${button(`${siteUrl()}/planner/login`, "Open the weddings")}</p><p style="font-size:13px;color:#666">Sign in with this email address (${esc(email)}); we'll send you a code.</p>`),
    }).catch((e) => console.error("[pro-team-email]", e));
  }
  return { team: next };
}

/* ---------- paying ---------- */

export async function proCheckout(payload: Payload, studio: Doc, role: ProRole, planId: unknown) {
  mustOwn(role);
  const plan = (await getProConfig(payload)).plans.find((p) => p.id === planId && p.on);
  if (!plan) throw new PlannerError("Please pick a plan");
  const open = await openWeddings(payload, studio);
  const room = limitFor(studio.ownWeddings, plan.weddings);
  if (room != null && open > room) throw new PlannerError(`You have ${open} open weddings and ${plan.name} has room for ${room}. Mark some as done first, or pick a bigger plan.`);
  const order = await getPaymentProvider().createOrder({ amount: plan.price, currency: "INR", customer: { name: studio.name, email: studio.ownerEmail, phone: studio.phone ?? "", city: "" }, description: `Planner Pro – ${plan.name} plan` });
  await payload.update({ collection: S, id: studio.id, data: { orderId: order.orderId, orderPlan: plan.id, orderAmount: plan.price, orderPaid: false, checkoutAt: new Date().toISOString() } as never, depth: 0, overrideAccess: true });
  return { orderId: order.orderId, provider: order.provider, clientData: order.clientData ?? null, total: plan.price };
}
export async function proVerify(payload: Payload, studio: Doc, body: Record<string, unknown>) {
  if (!studio.orderId) throw new PlannerError("No payment to confirm");
  const r = await getPaymentProvider().verify({ orderId: studio.orderId, payload: body });
  if (!r.ok) throw new PlannerError("Payment could not be verified");
  await markProPaid(payload, studio.orderId, r.paymentId);
  return { ok: true };
}
/** Applies a confirmed payment. Renewing the same plan early adds to the time left. Safe to call twice (checkout page + webhook). */
export async function markProPaid(payload: Payload, orderId: string, paymentId?: string) {
  const s = (await payload.find({ collection: S, where: { orderId: { equals: orderId } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as Doc | undefined;
  if (!s) return { found: false as const };
  if (s.orderPaid) return { found: true as const, alreadyPaid: true };
  const cfg = await getProConfig(payload), plan = cfg.plans.find((p) => p.id === s.orderPlan) ?? DEFAULT_PRO.plans[0];
  // An extra we gave on the old plan that the new one beats is cleared, so nobody pays for more and gets less.
  const was = s.status === "paid" ? cfg.plans.find((p) => p.id === s.plan) : null;
  const cleared = was?.id === plan.id ? {} : outgrown({ ownWeddings: s.ownWeddings, ownTeam: s.ownTeam }, { ownWeddings: was?.weddings ?? cfg.trialWeddings, ownTeam: was?.team ?? 1 }, { ownWeddings: plan.weddings, ownTeam: plan.team });
  const now = { ...s, ...cleared } as Doc, maxWeddings = limitFor(now.ownWeddings, plan.weddings), maxTeam = limitFor(now.ownTeam, plan.team);
  const left = s.status === "paid" && s.plan === plan.id && s.expiresAt ? Math.max(0, Date.parse(s.expiresAt) - Date.now()) : 0;
  const expiresAt = new Date(Date.now() + left + plan.days * 864e5).toISOString();
  const done = (await payload.update({
    collection: S, where: { and: [{ orderId: { equals: orderId } }, { orderPaid: { not_equals: true } }] },
    data: { plan: plan.id, status: "paid", expiresAt, paidAt: new Date().toISOString(), amount: s.orderAmount, orderPaid: true, ...(paymentId ? { paymentId } : {}), ...cleared } as never, depth: 0, overrideAccess: true, context: { ownLimits: Object.keys(cleared).length > 0 },
  })) as unknown as { docs: Doc[] };
  if (!done.docs.length) return { found: true as const, alreadyPaid: true };
  await syncDates(payload, done.docs[0]);
  await sendWithBrevo({
    to: [{ email: s.ownerEmail }], subject: `Planner Pro ${plan.name} is active`,
    html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">Thank you!</h2><p><b>${esc(String(s.name))}</b> is on the <b>${esc(plan.name)}</b> plan until <b>${new Date(expiresAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</b>: ${maxWeddings == null ? "any number of" : `up to ${maxWeddings}`} open wedding${maxWeddings === 1 ? "" : "s"} and ${maxTeam ?? "any number of"} team member${maxTeam === 1 ? "" : "s"}.</p><p>${button(`${siteUrl()}/planner/login`, "Open my weddings")}</p>`),
  }).catch((e) => console.error("[pro-paid-email]", e));
  return { found: true as const, alreadyPaid: false };
}
