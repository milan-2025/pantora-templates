/**
 * Follow-ups (/admin/follow-ups): the small CRM over every product. Pure rules, no database (see server.ts).
 *
 * Each product keeps trials and payments in its own shape. The functions here turn one record from any of them into
 * an Item with a stage, group the items by person, and decide which tab a person belongs in.
 * (LeadFlow, in lib/crm/, is a product we sell. This is our own list of people to contact.)
 */

export const STAGES = {
  unpaid: "Started buying, not paid",
  trial: "Using it free",
  "trial-ended": "Free time ended, not bought",
  "plan-ended": "Paid plan ended, not renewed",
} as const;
export type OpenStage = keyof typeof STAGES;
/** Most urgent first: decides which of a person's items is shown first and pre-fills the message. */
export const STAGE_ORDER = Object.keys(STAGES) as OpenStage[];

export const APPS = {
  planner: "Wedding planner",
  pro: "Planner Pro",
  invite: "Wedding invite",
  guestapp: "Wedding guest app",
  photos: "Wedding photo gallery",
  workout: "Pandora Workout",
  hostbook: "HostBook",
  leadflow: "LeadFlow CRM",
} as const;
export type AppKey = keyof typeof APPS;

export type Item = {
  /** An app key, or shop:<product id> for spreadsheets and templates. */
  product: string;
  label: string;
  stage: OpenStage | "paid";
  /** When it happened: the checkout, the sign-up, the end of the free time, or the payment. */
  at: string;
  /** False when the record has no exact time for the checkout, so `at` is only its last change. */
  exact: boolean;
  detail?: string;
  endsAt?: string;
  amount?: number;
  /** The record in the admin. */
  admin: string;
  /** Where they carry on. */
  link: string;
  /** A private link to their own draft: only ever put in an email to the address on that draft. */
  emailLink?: string;
};
export type Found = { email?: string | null; phone?: string | null; name?: string | null; item: Item | null };

export type Status = "new" | "contacted" | "interested" | "closed";
export const STATUS_LABELS: Record<Status, string> = { new: "Not contacted", contacted: "Contacted", interested: "Interested", closed: "Not interested" };
export type LogEntry = { at: string; by: string; kind: "whatsapp" | "call" | "email" | "note"; text: string };
export type FollowUp = { status: Status; nextAt?: string | null; firstContactedAt?: string | null; lastContactedAt?: string | null; closedAt?: string | null; log: LogEntry[] };

export type Person = { key: string; email: string; phone: string; name: string; open: Item[]; bought: Item[]; latest: string; followUp: FollowUp };

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const DAY = 864e5;
/** Someone who opened the payment window a moment ago may still be paying. */
export const STILL_PAYING_MS = 30 * 60_000;
/** A contacted person comes back to "To contact" after this many days, unless another date is picked. */
export const FOLLOW_UP_DAYS = 3;

export const normEmail = (e: unknown) => String(e ?? "").trim().toLowerCase();
/** The number as WhatsApp wants it (country code, digits only). 10-digit numbers are Indian. "" when unusable. */
export function waNumber(phone: unknown): string {
  const d = String(phone ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10) return `91${d}`;
  return d.length > 10 && d.length <= 15 ? d : "";
}
const time = (v: unknown) => (v ? new Date(v as string | number).getTime() || 0 : 0);
const iso = (v: unknown) => new Date(time(v)).toISOString();
export const relId = (v: unknown) => String((v && typeof v === "object" ? (v as Doc).id : v) ?? "");

/* ---------- one function per product: record -> item ---------- */

type Checkout = { orderId?: unknown; settled: boolean; startedAt?: unknown; fallbackAt: unknown; paidAt?: unknown; hasPlan: boolean };
/**
 * Whether a payment was started and never finished. Someone who already has a paid plan only counts when we know the
 * checkout came after their last payment: plans switched on by hand (UPI, cash) leave the old online order behind.
 */
function abandoned(c: Checkout): { at: string; exact: boolean } | null {
  if (!c.orderId || c.settled) return null;
  if (c.hasPlan && !(time(c.startedAt) && time(c.startedAt) > time(c.paidAt))) return null;
  return { at: iso(c.startedAt || c.fallbackAt), exact: Boolean(c.startedAt) };
}

/** Shop orders (one row per attempt) -> one item per buyer and product. */
export function shopItems(orders: Doc[], products: Map<string, { name: string; slug: string }>): Found[] {
  const phone10 = (p: unknown) => waNumber(p).slice(-10);
  const owned = new Set<string>();
  for (const o of orders) {
    // Refunded buyers have finished with the product too: don't chase them for it.
    if (o.paymentStatus !== "paid" && o.paymentStatus !== "refunded") continue;
    for (const id of [relId(o.product), ...((o.addOns ?? []) as Doc[]).map((a) => relId(a.product))]) {
      owned.add(`${id}|${normEmail(o.email)}`);
      // Buyers who mistyped their email the first time are recognised by their phone.
      if (phone10(o.phone)) owned.add(`${id}|${phone10(o.phone)}`);
    }
  }
  const seen = new Set<string>();
  const out: Found[] = [];
  for (const o of [...orders].sort((a, b) => time(b.createdAt) - time(a.createdAt))) {
    const id = relId(o.product), who = `${id}|${normEmail(o.email)}`;
    const paid = o.paymentStatus === "paid";
    if (o.paymentStatus === "refunded" || seen.has(who)) continue;
    if (!paid && (owned.has(who) || owned.has(`${id}|${phone10(o.phone)}`))) continue;
    seen.add(who);
    const p = products.get(id);
    out.push({
      email: o.email, phone: o.phone, name: o.customerName,
      item: {
        product: `shop:${id}`, label: p?.name ?? "Product", stage: paid ? "paid" : "unpaid", at: iso(paid ? o.paidAt ?? o.createdAt : o.createdAt), exact: true, amount: o.amount ?? undefined,
        detail: !paid && o.addOns?.length ? `with ${o.addOns.length} add-on${o.addOns.length > 1 ? "s" : ""}` : undefined,
        admin: `/admin/collections/orders/${o.id}`, link: p?.slug ? `/checkout?product=${encodeURIComponent(p.slug)}` : "/",
      },
    });
  }
  return out;
}

export function plannerItem(d: Doc, now = Date.now()): Item | null {
  // A wedding inside Planner Pro is paid for by the business (see proItem), not bought on its own.
  if (d.status === "suspended" || d.studio) return null;
  const base = { product: "planner", label: APPS.planner, admin: `/admin/collections/planners/${d.id}`, link: "/planner" };
  const paid = d.status === "paid";
  const left = abandoned({ orderId: d.orderId, settled: Boolean(d.orderPaid), startedAt: d.checkoutAt, fallbackAt: d.updatedAt, paidAt: d.paidAt, hasPlan: paid });
  if (left) {
    const what = d.orderPack ? "Shaadi pack" : d.orderBundle ? "Planner + Invite bundle" : paid ? "a new plan" : undefined;
    return { ...base, ...left, stage: "unpaid", amount: d.orderAmount ?? undefined, detail: what, endsAt: d.expiresAt ?? undefined };
  }
  if (paid) return { ...base, stage: "paid", at: iso(d.paidAt ?? d.createdAt), exact: true, amount: d.amount ?? undefined };
  const ended = time(d.expiresAt) > 0 && time(d.expiresAt) <= now;
  return { ...base, stage: ended ? "trial-ended" : "trial", at: iso(ended ? d.expiresAt : d.createdAt), exact: true, endsAt: d.expiresAt ?? undefined };
}

/** A wedding planner's business on Planner Pro. */
export function proItem(d: Doc, now = Date.now()): Item | null {
  if (d.status === "suspended") return null;
  const base = { product: "pro", label: APPS.pro, admin: `/admin/collections/planner-studios/${d.id}`, link: "/planner/login" };
  const paid = d.status === "paid", ended = time(d.expiresAt) > 0 && time(d.expiresAt) <= now, endsAt = d.expiresAt ?? undefined;
  const left = abandoned({ orderId: d.orderId, settled: Boolean(d.orderPaid), startedAt: d.checkoutAt, fallbackAt: d.updatedAt, paidAt: d.paidAt, hasPlan: paid });
  if (left) return { ...base, ...left, stage: "unpaid", amount: d.orderAmount ?? undefined, detail: d.orderPlan ? `${d.orderPlan} plan` : undefined, endsAt };
  if (paid) return { ...base, stage: ended ? "plan-ended" : "paid", at: iso(ended ? d.expiresAt : d.paidAt ?? d.createdAt), exact: true, amount: ended ? undefined : d.amount ?? undefined, endsAt };
  return { ...base, stage: ended ? "trial-ended" : "trial", at: iso(ended ? d.expiresAt : d.createdAt), exact: true, endsAt };
}

const INVITE_RANK = ["basic", "premium", "royal"];
export function inviteItem(d: Doc, emailLink?: string): Item | null {
  if (d.paymentStatus === "refunded") return null;
  const paid = d.paymentStatus === "paid";
  const base = { product: "invite", label: APPS.invite, admin: `/admin/collections/invites/${d.id}`, link: "/shaadi", emailLink };
  const settled = paid && INVITE_RANK.indexOf(d.orderPlan) <= INVITE_RANK.indexOf(d.plan);
  const left = abandoned({ orderId: d.orderId, settled, startedAt: d.checkoutAt, fallbackAt: d.updatedAt, paidAt: d.paidAt, hasPlan: paid });
  if (left) return { ...base, ...left, stage: "unpaid", amount: d.amount ?? undefined, detail: [d.orderPlan && `${d.orderPlan} plan`, paid && "upgrade"].filter(Boolean).join(", ") || undefined };
  if (paid) return { ...base, stage: "paid", at: iso(d.paidAt ?? d.createdAt), exact: true, amount: d.amount ?? undefined };
  return { ...base, stage: "trial", at: iso(d.createdAt), exact: true, detail: "made a draft, not bought" };
}

/** Only couples who tried the 48-hour Royal trial or a payment: the free guest app comes with every planner. */
export function guestAppItem(d: Doc, now = Date.now()): Item | null {
  const base = { product: "guestapp", label: APPS.guestapp, admin: `/admin/collections/guest-apps/${d.id}`, link: "/planner" };
  if (d.paymentStatus === "given") return null;
  const paid = d.paymentStatus === "paid";
  const left = abandoned({ orderId: d.orderId, settled: Boolean(d.orderPaid), startedAt: d.checkoutAt, fallbackAt: d.updatedAt, paidAt: d.paidAt, hasPlan: paid });
  if (left) return { ...base, ...left, stage: "unpaid", amount: d.orderAmount ?? undefined, detail: d.orderPlan ? `${d.orderPlan} plan` : undefined };
  if (paid) return { ...base, stage: "paid", at: iso(d.paidAt ?? d.createdAt), exact: true, amount: d.amount ?? undefined };
  if (!d.trialUsed || !d.expiresAt) return null;
  const ended = time(d.expiresAt) <= now;
  return { ...base, stage: ended ? "trial-ended" : "trial", at: iso(ended ? d.expiresAt : time(d.expiresAt) - 2 * DAY), exact: true, endsAt: d.expiresAt };
}

export function photosItem(d: Doc, now = Date.now()): Item | null {
  if (d.state === "purged") return null;
  const base = { product: "photos", label: APPS.photos, admin: `/admin/collections/photo-galleries/${d.id}`, link: "/photos" };
  const paid = d.paymentStatus === "paid";
  const ended = time(d.expiresAt) > 0 && time(d.expiresAt) <= now;
  const left = abandoned({ orderId: d.orderId, settled: d.lastPaidOrder === d.orderId, startedAt: d.checkoutAt, fallbackAt: d.updatedAt, paidAt: d.paidAt, hasPlan: paid });
  if (left) return { ...base, ...left, stage: "unpaid", amount: d.amount ?? undefined, detail: d.orderPlan === "renew" ? "renewal" : d.orderPlan === "book" ? "photo book" : d.orderPlan ? `${d.orderPlan} plan` : undefined, endsAt: d.expiresAt ?? undefined };
  if (paid) return { ...base, stage: ended ? "plan-ended" : "paid", at: iso(ended ? d.expiresAt : d.paidAt ?? d.createdAt), exact: true, amount: ended ? undefined : d.amount ?? undefined, endsAt: d.expiresAt ?? undefined };
  return { ...base, stage: ended ? "trial-ended" : "trial", at: iso(ended ? d.expiresAt : d.createdAt), exact: true, endsAt: d.expiresAt ?? undefined, detail: d.photoCount ? `${d.photoCount} photos` : "no photos added yet" };
}

/** `membership`: the plan this person bought (if any). `onFriendsPlan`: they use the app on someone else's plan. */
export function workoutItem(profile: Doc | null, membership: Doc | null, opts: { freeDays: number; onFriendsPlan: boolean }, now = Date.now()): Item | null {
  const base = { product: "workout", label: APPS.workout, link: "/workout", admin: profile ? `/admin/collections/workout-profiles/${profile.id}` : `/admin/collections/workout-memberships/${membership?.id}` };
  if (membership?.status === "suspended") return null;
  const order = (profile?.order ?? {}) as Doc;
  const left = abandoned({ orderId: profile?.orderId, settled: String(profile?.orderId ?? "").startsWith("done:"), startedAt: order.at, fallbackAt: profile?.updatedAt, paidAt: membership?.paidAt ?? membership?.createdAt, hasPlan: Boolean(membership) });
  if (left) return { ...base, ...left, stage: "unpaid", amount: order.amount ?? undefined };
  if (membership) {
    const ended = time(membership.expiresAt) > 0 && time(membership.expiresAt) <= now;
    return { ...base, stage: ended ? "plan-ended" : "paid", at: iso(ended ? membership.expiresAt : membership.paidAt ?? membership.createdAt), exact: true, amount: ended ? undefined : membership.amount ?? undefined, endsAt: membership.expiresAt ?? undefined };
  }
  if (!profile || opts.onFriendsPlan) return null;
  if (!profile.freeStart) return { ...base, stage: "trial", at: iso(profile.createdAt), exact: true, detail: "signed up, challenge not started" };
  const days = (typeof profile.freeDaysOverride === "number" ? profile.freeDaysOverride : opts.freeDays) + (profile.bonusDays ?? 0);
  const end = time(profile.freeStart) + days * DAY;
  return { ...base, stage: end <= now ? "trial-ended" : "trial", at: iso(end <= now ? end : profile.freeStart), exact: true, endsAt: iso(end) };
}

export function hostbookItem(d: Doc, opts: { freePlans: Set<string>; trialOn: boolean }, now = Date.now()): Item | null {
  const base = { product: "hostbook", label: APPS.hostbook, admin: `/admin/collections/hostbook-accounts/${d.id}`, link: "/hostbook/app#plan" };
  const order = (d.order ?? {}) as Doc;
  const hasPlan = Boolean(relId(d.plan)) && !opts.freePlans.has(relId(d.plan));
  const ended = hasPlan && time(d.expiresAt) <= now;
  // The account has no payment date of its own; the last order's start is close enough when that order was paid.
  const paidAt = d.lastPaidOrder && d.lastPaidOrder === d.orderId ? order.at : undefined;
  const settled = Boolean(d.lastPaidOrder) && d.lastPaidOrder === d.orderId;
  // With a running plan we can't tell a later upgrade from a plan given by hand, so only plans that ended count.
  const left = hasPlan && !ended ? null : abandoned({ orderId: d.orderId, settled, startedAt: order.at, fallbackAt: d.updatedAt, hasPlan: false });
  if (left) return { ...base, ...left, stage: "unpaid", amount: order.amount ?? undefined, endsAt: d.expiresAt ?? d.freeUntil ?? undefined };
  if (ended) return { ...base, stage: "plan-ended", at: iso(d.expiresAt || d.updatedAt), exact: true, endsAt: d.expiresAt ?? undefined };
  if (hasPlan) return { ...base, stage: "paid", at: iso(paidAt ?? d.createdAt), exact: true, endsAt: d.expiresAt ?? undefined };
  if (d.staysHostId) return null; // Pandora Stays hosts get their plan free.
  const until = opts.trialOn ? time(d.freeUntil) : 0;
  const over = until > 0 && until <= now;
  return { ...base, stage: over ? "trial-ended" : "trial", at: iso(over ? until : d.createdAt), exact: true, endsAt: until ? iso(until) : undefined };
}

export function leadflowItem(w: Doc, now = Date.now()): Item | null {
  if (w.plan === "internal" || w.status === "suspended") return null;
  const base = { product: "leadflow", label: APPS.leadflow, admin: "/CRM", link: "/CRM", detail: w.name || undefined };
  const hasPlan = w.plan !== "trial";
  const paidAt = (w.payments ?? []).reduce((m: number, p: Doc) => Math.max(m, Number(p.at) || 0), 0);
  const b = (w.billing ?? {}) as Doc;
  const left = abandoned({ orderId: b.orderId, settled: (w.paidOrders ?? []).includes(b.orderId), startedAt: b.at, fallbackAt: w.createdAt, paidAt, hasPlan });
  const end = time(hasPlan ? w.validUntil : w.trialEnds), ended = end > 0 && end <= now;
  const endsAt = end ? iso(end) : undefined;
  if (left) return { ...base, ...left, stage: "unpaid", amount: b.amount ?? undefined, endsAt };
  if (hasPlan) return { ...base, stage: ended ? "plan-ended" : "paid", at: iso(ended ? end : paidAt || w.createdAt), exact: true, endsAt };
  return { ...base, stage: ended ? "trial-ended" : "trial", at: iso(ended ? end : w.createdAt), exact: true, endsAt };
}

/* ---------- people ---------- */

export const emptyFollowUp = (): FollowUp => ({ status: "new", log: [] });

/** One row per person: by email, or by phone when that is all there is. People we can't reach are left out. */
export function groupPeople(found: Found[], followUps: Map<string, FollowUp>, now = Date.now()): Person[] {
  const people = new Map<string, Person>();
  for (const f of found) {
    const email = normEmail(f.email), phone = waNumber(f.phone);
    if (!f.item || (!email && !phone)) continue;
    const { item } = f;
    if (item.stage === "unpaid" && item.exact && now - time(item.at) < STILL_PAYING_MS) continue;
    const key = email || `tel:${phone}`;
    const p = people.get(key) ?? { key, email, phone: "", name: "", open: [], bought: [], latest: "", followUp: followUps.get(key) ?? emptyFollowUp() };
    if (!p.phone) p.phone = phone;
    if (!p.name) p.name = String(f.name ?? "").trim();
    (item.stage === "paid" ? p.bought : p.open).push(item);
    people.set(key, p);
  }
  for (const p of people.values()) {
    p.open.sort((a, b) => STAGE_ORDER.indexOf(a.stage as OpenStage) - STAGE_ORDER.indexOf(b.stage as OpenStage) || time(b.at) - time(a.at));
    p.bought.sort((a, b) => time(b.at) - time(a.at));
    p.latest = [...p.open, ...p.bought].reduce((m, i) => (i.at > m ? i.at : m), "");
  }
  return [...people.values()].sort((a, b) => (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : 0));
}

export const TABS = { todo: "To contact", waiting: "Waiting", won: "Bought after contact", closed: "Not interested" } as const;
export type Tab = keyof typeof TABS;

/** What they bought after we first contacted them. */
export const wonItems = (p: Person) => (p.followUp.firstContactedAt ? p.bought.filter((i) => time(i.at) > time(p.followUp.firstContactedAt)) : []);

/** The tab a person is in, or null when there is nothing to do (they only bought, without our help). */
export function tabOf(p: Person, now = Date.now()): Tab | null {
  const f = p.followUp;
  if (!p.open.length) return wonItems(p).length ? "won" : null;
  // Not interested last time, but they have opened a payment since: worth another message.
  if (f.status === "closed") return p.open.some((i) => i.stage === "unpaid" && i.exact && time(i.at) > time(f.closedAt)) ? "todo" : "closed";
  if (f.status === "new") return f.nextAt && time(f.nextAt) > now ? "waiting" : "todo";
  return f.nextAt && time(f.nextAt) <= now ? "todo" : "waiting";
}

/* ---------- messages ---------- */

const day = (v: string) => new Date(v).toLocaleDateString("en-IN", { day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

/** The first message for an item. It is only a starting point: the admin edits it before sending. */
export function draftMessage(name: string, item: Item, site: string, channel: "whatsapp" | "email", now = Date.now()) {
  // Couples ("Priya & Rahul") keep both names; everyone else is greeted by first name.
  const who = /[&+]| and /i.test(name) ? name : name.split(/\s+/)[0];
  const hi = who && !who.includes("@") ? `Hi ${who},` : "Hi,";
  const path = channel === "email" && item.emailLink ? item.emailLink : item.link;
  const link = /^https?:/.test(path) ? path : `${site}${path}`;
  const what = item.product.startsWith("shop:") ? item.label : item.label.startsWith("Wedding") ? `our ${item.label.toLowerCase()}` : item.label;
  const soon = item.endsAt && time(item.endsAt) > now ? ` Your free time runs until ${day(item.endsAt)}.` : "";
  const bodies: Record<OpenStage, { subject: string; text: string }> = {
    unpaid: { subject: `Can I help with your ${item.label} order?`, text: `You started buying ${what}, but the payment wasn't completed. Did something go wrong, or do you have a question? Just reply and I'll help.\n\nYou can finish here: ${link}` },
    trial: { subject: `How is ${item.label} going?`, text: `Thank you for trying ${what}. How is it going so far?${soon} If anything is unclear, just reply and I'll help.\n\nOpen it here: ${link}` },
    "trial-ended": { subject: `Your free time on ${item.label} has ended`, text: `Your free time on ${what} has ended. Was it useful? If something was missing or you have a question, just reply and I'll help.\n\nTo keep using it, pick a plan here: ${link}` },
    "plan-ended": { subject: `Your ${item.label} plan has ended`, text: `Your ${item.label} plan has ended. Would you like to keep using it? If you have a question, just reply and I'll help.\n\nYou can renew here: ${link}` },
  };
  const b = bodies[item.stage as OpenStage] ?? bodies.trial;
  return { subject: b.subject, text: `${hi}\n\nThis is Pandora Templates. ${b.text}` };
}
