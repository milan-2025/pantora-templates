import "server-only";
import type { CollectionSlug, Payload } from "payload";
import { sendWithBrevo } from "@/lib/brevo";
import { isOptedOut, optedOut, unsubscribeUrl } from "@/lib/buyerOffers";
import { editLink } from "@/lib/invites";
import { getPlans as hostbookPlans, getSettings as hostbookSettings } from "@/lib/hostbook/server";
import { getPlans as workoutPlans, getSettings as workoutSettings } from "@/lib/workout/server";
import {
  FOLLOW_UP_DAYS, type Found, type FollowUp, type LogEntry, type Person, type Status, groupPeople, guestAppItem, hostbookItem, inviteItem,
  leadflowItem, normEmail, photosItem, plannerItem, proItem, relId, shopItems, workoutItem,
} from "./core";

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const MAX_LOG = 100;

/** Every record of a collection, with only the named fields (planners and invites carry their whole design in `state`). */
async function all(payload: Payload, collection: string, fields: string[]): Promise<Doc[]> {
  const select = Object.fromEntries([...fields, "createdAt", "updatedAt"].map((f) => [f, true]));
  const r = await payload.find({ collection: collection as CollectionSlug, pagination: false, limit: 0, depth: 0, overrideAccess: true, select: select as never });
  return r.docs as Doc[];
}

const loaders: Record<string, (payload: Payload) => Promise<Found[]>> = {
  async Shop(payload) {
    const [orders, products] = await Promise.all([
      all(payload, "orders", ["orderId", "product", "paymentStatus", "paidAt", "customerName", "email", "phone", "amount", "addOns"]),
      all(payload, "products", ["name", "slug"]),
    ]);
    return shopItems(orders, new Map(products.map((p) => [String(p.id), { name: p.name, slug: p.slug }])));
  },
  async "Wedding planner, invites and guest app"(payload) {
    const [planners, invites, guestApps] = await Promise.all([
      all(payload, "planners", ["names", "ownerEmail", "status", "expiresAt", "paidAt", "amount", "orderId", "orderAmount", "orderPaid", "orderBundle", "orderPack", "checkoutAt", "studio"]),
      all(payload, "invites", ["slug", "editToken", "names", "contactEmail", "contactPhone", "planner", "paymentStatus", "plan", "paidAt", "amount", "orderId", "orderPlan", "checkoutAt"]),
      all(payload, "guest-apps", ["planner", "invite", "plan", "paymentStatus", "expiresAt", "trialUsed", "orderId", "orderPlan", "orderAmount", "orderPaid", "paidAt", "amount", "checkoutAt"]),
    ]);
    const plannerById = new Map(planners.map((p) => [String(p.id), p]));
    const inviteById = new Map(invites.map((i) => [String(i.id), i]));
    // An invite or guest app made inside a planner may have no contact of its own: then it's the planner's owner.
    const inviteContact = (i?: Doc) => {
      const p = plannerById.get(relId(i?.planner));
      return { email: i?.contactEmail || p?.ownerEmail, phone: i?.contactPhone, name: i?.names || p?.names };
    };
    return [
      ...planners.map((p) => ({ email: p.ownerEmail, name: p.names, item: plannerItem(p) })),
      ...invites.map((i) => ({ ...inviteContact(i), item: inviteItem(i, i.slug && i.editToken ? editLink(i as never) : undefined) })),
      ...guestApps.map((g) => {
        const p = plannerById.get(relId(g.planner));
        const contact = p ? { email: p.ownerEmail, name: p.names } : inviteContact(inviteById.get(relId(g.invite)));
        return { ...contact, item: guestAppItem(g) };
      }),
    ];
  },
  async "Planner Pro"(payload) {
    const docs = await all(payload, "planner-studios", ["name", "ownerEmail", "phone", "plan", "status", "expiresAt", "paidAt", "amount", "orderId", "orderPlan", "orderAmount", "orderPaid", "checkoutAt"]);
    return docs.map((s) => ({ email: s.ownerEmail, phone: s.phone, name: s.name, item: proItem(s) }));
  },
  async "Photo galleries"(payload) {
    const docs = await all(payload, "photo-galleries", ["names", "contactEmail", "phone", "paymentStatus", "expiresAt", "state", "photoCount", "orderId", "orderPlan", "amount", "lastPaidOrder", "paidAt", "checkoutAt"]);
    return docs.map((g) => ({ email: g.contactEmail, phone: g.phone, name: g.names, item: photosItem(g) }));
  },
  async Workout(payload) {
    const [profiles, memberships, settings, plans] = await Promise.all([
      all(payload, "workout-profiles", ["email", "name", "phone", "freeStart", "freeDaysOverride", "bonusDays", "orderId", "order"]),
      all(payload, "workout-memberships", ["ownerEmail", "status", "expiresAt", "paidAt", "amount", "members"]),
      workoutSettings(payload), workoutPlans(payload),
    ]);
    const freeDays = settings.freeDays || plans.find((p) => p.isFree)?.durationDays || 14;
    // Someone with several memberships is on the one that runs longest.
    const owned = new Map<string, Doc>();
    const members = new Set<string>();
    for (const m of memberships) {
      const email = normEmail(m.ownerEmail), had = owned.get(email);
      if (!had || String(m.expiresAt ?? "") > String(had.expiresAt ?? "")) owned.set(email, m);
      if (m.status !== "suspended" && Date.parse(m.expiresAt) > Date.now()) for (const x of (m.members ?? []) as Doc[]) members.add(normEmail(x.email));
    }
    const known = new Set(profiles.map((p) => normEmail(p.email)));
    return [
      ...profiles.map((p) => {
        const email = normEmail(p.email);
        return { email, phone: p.phone, name: p.name, item: workoutItem(p, owned.get(email) ?? null, { freeDays, onFriendsPlan: members.has(email) }) };
      }),
      ...[...owned].filter(([email]) => !known.has(email)).map(([email, m]) => ({ email, item: workoutItem(null, m, { freeDays, onFriendsPlan: false }) })),
    ];
  },
  async HostBook(payload) {
    const [docs, plans, settings] = await Promise.all([
      all(payload, "hostbook-accounts", ["ownerEmail", "business", "phone", "plan", "expiresAt", "freeUntil", "staysHostId", "orderId", "order", "lastPaidOrder"]),
      hostbookPlans(payload), hostbookSettings(payload),
    ]);
    const opts = { freePlans: new Set(plans.filter((p) => p.isFree).map((p) => p.id)), trialOn: settings.freeTrialDays > 0 };
    return docs.map((a) => ({ email: a.ownerEmail, phone: a.phone, name: a.business, item: hostbookItem(a, opts) }));
  },
  async LeadFlow(payload) {
    // LeadFlow keeps its own collections next to Payload's (see app/api/crm/route.ts).
    const db = (payload.db as unknown as { connection: { db: { collection: (n: string) => Doc } } }).connection.db;
    const [ws, users] = await Promise.all([
      db.collection("crm_workspaces").find({}).toArray() as Promise<Doc[]>,
      db.collection("crm_users").find({ role: "admin" }, { projection: { ws: 1, name: 1, email: 1, phone: 1 } }).toArray() as Promise<Doc[]>,
    ]);
    const adminOf = new Map<string, Doc>();
    for (const u of users) if (!adminOf.has(u.ws)) adminOf.set(u.ws, u);
    return ws.map((w) => {
      const u = adminOf.get(w._id);
      return { email: u?.email, phone: u?.phone, name: u?.name, item: leadflowItem(w) };
    });
  },
};

/** Everyone on a trial, with an unfinished payment or with an ended plan, over all products. One broken product doesn't hide the rest. */
export async function loadPeople(payload: Payload): Promise<{ people: Person[]; optedOut: Set<string>; failed: string[] }> {
  const names = Object.keys(loaders);
  const [results, notes, off] = await Promise.all([
    Promise.allSettled(names.map((n) => loaders[n](payload))),
    all(payload, "follow-ups", ["contact", "status", "nextAt", "firstContactedAt", "lastContactedAt", "closedAt", "log"]),
    optedOut(payload),
  ]);
  const failed: string[] = [];
  const found = results.flatMap((r, i) => {
    if (r.status === "fulfilled") return r.value;
    console.error("[follow-ups]", names[i], r.reason);
    failed.push(names[i]);
    return [];
  });
  return { people: groupPeople(found, new Map(notes.map((n) => [n.contact as string, toFollowUp(n)]))), optedOut: off, failed };
}

const toFollowUp = (n: Doc): FollowUp => ({
  status: (n.status ?? "new") as Status, nextAt: n.nextAt ?? null, firstContactedAt: n.firstContactedAt ?? null, lastContactedAt: n.lastContactedAt ?? null,
  closedAt: n.closedAt ?? null, log: Array.isArray(n.log) ? (n.log as LogEntry[]) : [],
});

export type Change = { status?: Status; nextAt?: string | null; entry?: Omit<LogEntry, "at"> };

/** Saves a status, a next date and/or a line of history. A WhatsApp, call or email also marks the person as contacted. */
export async function saveFollowUp(payload: Payload, contact: string, change: Change, now = new Date()) {
  const found = await payload.find({ collection: "follow-ups", where: { contact: { equals: contact } }, limit: 1, depth: 0, overrideAccess: true });
  const old = found.docs[0] as Doc | undefined;
  const f = old ? toFollowUp(old) : null;
  const at = now.toISOString();
  const data: Doc = {};
  if (change.entry) data.log = [{ at, ...change.entry }, ...(f?.log ?? [])].slice(0, MAX_LOG);
  if (change.entry && change.entry.kind !== "note") {
    data.lastContactedAt = at;
    if (!f?.firstContactedAt) data.firstContactedAt = at;
    if (!f || f.status === "new" || f.status === "closed") data.status = "contacted";
    data.nextAt = new Date(now.getTime() + FOLLOW_UP_DAYS * 864e5).toISOString();
  }
  if (change.status) {
    data.status = change.status;
    data.closedAt = change.status === "closed" ? at : null;
  }
  if (change.nextAt !== undefined) data.nextAt = change.nextAt;
  if (old) await payload.update({ collection: "follow-ups", id: old.id, data: data as never, depth: 0, overrideAccess: true });
  else await payload.create({ collection: "follow-ups", data: { contact, status: "new", ...data } as never, depth: 0, overrideAccess: true });
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** One personal email, as typed. Links become clickable. Refused for people who unsubscribed. */
export async function sendFollowUpEmail(payload: Payload, email: string, subject: string, text: string): Promise<{ sent: boolean; error?: string }> {
  if (await isOptedOut(payload, email)) return { sent: false, error: "They unsubscribed from emails. Try WhatsApp or a call." };
  const off = unsubscribeUrl(email);
  const body = esc(text).replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#3B1F4A">${u}</a>`);
  const html = `<!doctype html><html><body style="margin:0;padding:24px 20px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#2A2A2A"><div style="max-width:560px"><div style="white-space:pre-line">${body}</div><p style="margin-top:32px;font-size:12px;color:#888">Pandora Templates · pandoratemplates.com · <a href="${esc(off)}" style="color:#888">Unsubscribe</a></p></div></body></html>`;
  try {
    const r = await sendWithBrevo({ to: [{ email }], subject, html, text: `${text}\n\nUnsubscribe: ${off}` });
    return r.sent ? { sent: true } : { sent: false, error: "The email wasn't sent. Check the Brevo key (BREVO_API_KEY)." };
  } catch (e) {
    console.error("[follow-ups] email", e);
    return { sent: false, error: "The email couldn't be sent. Please try again." };
  }
}
