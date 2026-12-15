import "server-only";
import { randomBytes } from "node:crypto";
import type { Payload } from "payload";
import { sendWithBrevo } from "@/lib/brevo";
import { makeVapidKeys, sendPush, validSub, type VapidKeys } from "@/lib/workout/push";
import { PlannerError, effectiveStatus, hiddenFor, hiddenParts, normEmail, stripHidden, type Row, type State } from "./core";
import {
  NOTIFY_TYPES, assignItem, dailyItems, isOn, newTaskUpdates, updateItem, updateRecipients, istToday, members, newAssignments, summary, emailsFor,
  dayNum, istMinutes, runsheetSoon, runsheetRef, runsheetItem, morningItem, MORNING_DAYS,
  type InboxItem, type MemberRole, type NotifyPrefs, type PushSub,
} from "./notify";
import { button, emailShell, siteUrl } from "./server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>;
const C = "planner-notify";
const KEEP = 40; // notifications kept per person per planner
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/* ---------- storage ---------- */

/** Phone notification keys for the planner: made once and kept in Planner landing settings. */
export async function plannerVapid(payload: Payload): Promise<VapidKeys> {
  const g = (await payload.findGlobal({ slug: "planner-landing", depth: 0, overrideAccess: true })) as Doc;
  if (g.vapidPublic && g.vapidPrivate) return { publicKey: g.vapidPublic, privateJwk: g.vapidPrivate };
  const k = makeVapidKeys();
  await payload.updateGlobal({ slug: "planner-landing", data: { vapidPublic: k.publicKey, vapidPrivate: k.privateJwk } as never, overrideAccess: true });
  return k;
}

async function rowsOf(payload: Payload, plannerId: string): Promise<Doc[]> {
  const r = await payload.find({ collection: C, where: { planner: { equals: plannerId } }, limit: 200, depth: 0, overrideAccess: true });
  return r.docs as Doc[];
}
async function rowOf(payload: Payload, plannerId: string, email: string): Promise<Doc | null> {
  const r = await payload.find({ collection: C, where: { and: [{ planner: { equals: plannerId } }, { email: { equals: email } }] }, limit: 1, depth: 0, overrideAccess: true });
  return (r.docs[0] as Doc) ?? null;
}
async function saveRow(payload: Payload, plannerId: string, email: string, row: Doc | null, data: Doc) {
  if (row) return payload.update({ collection: C, id: row.id, data: data as never, depth: 0, overrideAccess: true });
  return payload.create({ collection: C, data: { planner: plannerId, email, ...data } as never, depth: 0, overrideAccess: true });
}
const prefsOf = (row: Doc | null): NotifyPrefs & { seen?: string } => (row?.prefs && typeof row.prefs === "object" ? row.prefs : {});
const subsOf = (row: Doc | null): PushSub[] => (Array.isArray(row?.subs) ? row!.subs.filter(validSub) : []);
const inboxOf = (row: Doc | null): InboxItem[] => (Array.isArray(row?.inbox) ? row!.inbox : []);
const unreadOf = (row: Doc | null) => { const seen = prefsOf(row).seen || ""; return inboxOf(row).filter((i) => i.at > seen).length; };

const memberRole = (doc: Doc, email: string): MemberRole | null => members(doc).find((m) => m.email === email)?.role ?? null;

/* ---------- the signed-in person's own settings (the 🔔 window) ---------- */

const calUrl = (token: string) => `${siteUrl()}/api/planner/cal/${token}.ics`;

/** For the calendar feed: the person, planner and choices behind a calendar link, or null. */
export async function calendarFor(payload: Payload, token: string) {
  if (!/^[\w-]{20,40}$/.test(token)) return null;
  const r = await payload.find({ collection: C, where: { calToken: { equals: token } }, limit: 1, depth: 0, overrideAccess: true });
  const row = r.docs[0] as Doc | undefined;
  if (!row) return null;
  const doc = (await payload.findByID({ collection: "planners", id: row.planner, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  if (!doc) return null;
  const role = memberRole(doc, row.email);
  if (!role || effectiveStatus(doc) === "suspended") return null;
  const p = prefsOf(row);
  const hidden = hiddenFor(doc, row.email);
  return { doc: { ...doc, state: stripHidden((doc.state ?? null) as State | null, hiddenParts(hidden)) } as Doc, me: p.me ?? "", payments: isOn(p, role, "payments") && !hidden.includes("payments") };
}

/** Settings, recent notifications and the push key for the signed-in person. */
export async function myNotify(payload: Payload, doc: Doc, subject: string) {
  const email = normEmail(subject), role = memberRole(doc, email);
  if (!role) throw new PlannerError("Notifications are for the people on this planner", 403);
  const row = await rowOf(payload, String(doc.id), email), p = prefsOf(row);
  return {
    email, role,
    prefs: { me: p.me ?? "", on: Object.fromEntries(NOTIFY_TYPES.map((t) => [t, isOn(p, role, t)])) },
    inbox: inboxOf(row), seen: p.seen ?? "", unread: unreadOf(row), push: subsOf(row).length, vapid: (await plannerVapid(payload)).publicKey,
    cal: row?.calToken ? calUrl(row.calToken) : "",
  };
}

/** For the app's regular check (meta): the unread count and the Family & team name this person picked. Never fails the planner load. */
export async function notifyMeta(payload: Payload, plannerId: string, subject: string) {
  const email = normEmail(subject);
  if (!email || email.startsWith("support:") || email.startsWith("admin:")) return { unread: 0, me: "" };
  const row = await rowOf(payload, plannerId, email).catch(() => null);
  return { unread: unreadOf(row), me: prefsOf(row).me ?? "" };
}
/** Unread count alone. */
export async function unreadFor(payload: Payload, plannerId: string, subject: string) {
  return (await notifyMeta(payload, plannerId, subject)).unread;
}

/**
 * POST body: { on: {assign: true, …}, me: "Mama ji" } to change settings; { cal: "on" | "reset" | "off" } for the calendar link; { sub } or { sub: null, endpoint }
 * to turn this phone's notifications on or off; { seen: true } after opening the list.
 */
export async function updateMyNotify(payload: Payload, doc: Doc, subject: string, b: Doc) {
  const email = normEmail(subject), role = memberRole(doc, email);
  if (!role) throw new PlannerError("Notifications are for the people on this planner", 403);
  const id = String(doc.id), row = await rowOf(payload, id, email), p = { ...prefsOf(row) }, data: Doc = {};
  if (b.on && typeof b.on === "object") {
    p.mute = { ...(p.mute ?? {}) };
    for (const t of NOTIFY_TYPES) if (typeof b.on[t] === "boolean") p.mute[t] = !b.on[t];
    data.prefs = p;
  }
  if (typeof b.me === "string") { p.me = b.me.trim().slice(0, 80); data.prefs = p; }
  if (b.cal === "on" || b.cal === "reset") { if (b.cal === "reset" || !row?.calToken) data.calToken = randomBytes(18).toString("base64url"); }
  if (b.cal === "off") data.calToken = "";
  if (b.seen === true) { p.seen = new Date().toISOString(); data.prefs = p; }
  if ("sub" in b) {
    let subs = subsOf(row);
    if (b.sub === null) subs = subs.filter((s) => s.endpoint !== b.endpoint);
    else if (validSub(b.sub)) { if (!subs.some((s) => s.endpoint === b.sub.endpoint)) subs.push({ endpoint: b.sub.endpoint, at: new Date().toISOString() }); }
    else throw new PlannerError("This phone's notification address looks wrong. Please try again.");
    data.subs = subs.slice(-5);
  }
  if (Object.keys(data).length) await saveRow(payload, id, email, row, data);
  return myNotify(payload, doc, subject);
}

/** For the offline worker after a push: the newest notifications for this person across their planners. */
export async function latestForPush(payload: Payload, subject: string) {
  const email = normEmail(subject);
  if (!email || email.startsWith("support:") || email.startsWith("admin:")) return { items: [] };
  const r = await payload.find({ collection: C, where: { email: { equals: email } }, limit: 20, depth: 0, overrideAccess: true, sort: "-updatedAt" });
  const items = (r.docs as Doc[]).flatMap((row) => inboxOf(row).slice(0, 3).map((i) => ({ ...i, planner: row.planner })));
  items.sort((a, b) => (a.at < b.at ? 1 : -1));
  return { items: items.slice(0, 5) };
}

/* ---------- sending ---------- */

/**
 * Adds the notifications to each person's list, then sends a phone push (if they turned it on on a phone).
 * Email goes out only for planners where the admin ticked "Also send notifications by email" (off by default).
 * One push and at most one email per person, however many items.
 */
async function deliver(payload: Payload, doc: Doc, perEmail: Map<string, InboxItem[]>, rows: Doc[], opts: { daily?: string; heading: string }) {
  if (!perEmail.size) return 0;
  const id = String(doc.id), names = String(doc.names || "your wedding");
  let keys: VapidKeys | null = null, sent = 0;
  for (const [email, items] of perEmail) {
    if (!items.length) continue;
    const row = rows.find((r) => r.email === email) ?? null;
    const data: Doc = { inbox: [...items, ...inboxOf(row)].slice(0, KEEP) };
    if (opts.daily) data.lastDaily = opts.daily;
    const subs = subsOf(row);
    if (subs.length) {
      keys = keys ?? (await plannerVapid(payload));
      const alive: PushSub[] = [];
      for (const s of subs) if (await sendPush(keys, s, items.some((i) => i.type === "assign" || i.type === "runsheet") ? "high" : "normal")) alive.push(s);
      if (alive.length !== subs.length) data.subs = alive;
    }
    await saveRow(payload, id, email, row, data).catch((e) => console.error("[planner-notify] save", e));
    if (doc.notifyEmail === true) {
      const list = items.map((i) => `<li style="margin:0 0 10px"><b>${esc(i.title)}</b>${i.body ? `<br><span style="color:#666;font-size:13px">${esc(i.body)}</span>` : ""}</li>`).join("");
      await sendWithBrevo({
        to: [{ email }],
        subject: `${summary(items)} · ${names}`.slice(0, 180),
        html: emailShell(`<h2 style="margin:0 0 8px;color:#3B1F4A">${esc(opts.heading)}</h2><p style="color:#666;margin:0 0 14px">${esc(names)}</p><ul style="padding-left:18px;margin:0 0 18px">${list}</ul>
          <p>${button(`${siteUrl()}/planner#${items[0].route}`, "Open the planner")}</p>
          <p style="font-size:12px;color:#888;margin-top:18px">You get these because you're on this wedding planner. To choose which ones you get, open the planner and tap 🔔 → Settings.</p>`),
        text: `${opts.heading} (${names})\n\n${items.map((i) => "- " + i.title + (i.body ? " (" + i.body + ")" : "")).join("\n")}\n\nOpen the planner: ${siteUrl()}/planner#${items[0].route}\nChoose which notifications you get: planner → 🔔 → Settings.`,
      }).catch((e) => console.error("[planner-notify] email", e));
    }
    sent++;
  }
  return sent;
}

/**
 * After a save: tell people about tasks someone else just assigned to them, and about updates posted on tasks
 * they're assigned or gave out. Restores and imports are left out.
 */
export async function notifyAssigned(payload: Payload, doc: Doc, before: State, after: State, by: string) {
  const tasks = newAssignments(before, after), updates = newTaskUpdates(before, after);
  if (!tasks.length && !updates.length) return 0;
  const rows = await rowsOf(payload, String(doc.id)), prefsBy = Object.fromEntries(rows.map((r) => [r.email, prefsOf(r)]));
  const mem = members(doc), today = istToday(), byEmail = normEmail(by), byName = prefsBy[byEmail]?.me || byEmail.split("@")[0];
  const per = new Map<string, InboxItem[]>();
  for (const t of tasks) {
    for (const email of emailsFor(t.who, after, prefsBy, mem.map((m) => m.email))) {
      if (email === byEmail) continue; // you assigned it yourself
      const role = mem.find((m) => m.email === email)!.role;
      if (!isOn(prefsBy[email], role, "assign")) continue;
      const list = per.get(email) ?? [];
      list.push(assignItem(t as Row, after, byName, today));
      per.set(email, list);
    }
  }
  for (const { task, updates: us } of updates) {
    for (const u of us) {
      for (const email of updateRecipients(task, after, u.byEmail || byEmail, prefsBy, mem.map((m) => m.email))) {
        if (email === byEmail) continue;
        const role = mem.find((m) => m.email === email)!.role;
        if (!isOn(prefsBy[email], role, "updates")) continue;
        per.set(email, [...(per.get(email) ?? []), updateItem(task, u)]);
      }
    }
  }
  return deliver(payload, doc, per, rows, { heading: tasks.length ? "A task was assigned to you" : "An update on a wedding task" });
}

/** Once a day (from the daily cron job): due-soon and overdue tasks and payments, for every active planner. */
export async function runDailyNotifications(payload: Payload, now = new Date()) {
  const today = istToday(now);
  let page = 1, planners = 0, people = 0;
  for (;;) {
    const res = await payload.find({
      collection: "planners", where: { status: { not_equals: "suspended" } }, limit: 100, page, depth: 0, overrideAccess: true,
      select: { names: true, ownerEmail: true, collaborators: true, status: true, expiresAt: true, notifyEmail: true, state: true },
    });
    for (const doc of res.docs as Doc[]) {
      const st = effectiveStatus(doc, now.getTime());
      if (st !== "trial" && st !== "active") continue;
      try {
        const rows = await rowsOf(payload, String(doc.id)), prefsBy = Object.fromEntries(rows.map((r) => [r.email, prefsOf(r)]));
        const mem = members(doc), emails = mem.map((m) => m.email), per = new Map<string, InboxItem[]>();
        for (const m of mem) {
          if (rows.find((r) => r.email === m.email)?.lastDaily === today) continue; // already sent today
          const mine = stripHidden((doc.state ?? {}) as State, hiddenParts(hiddenFor(doc, m.email))) ?? {}; // nothing from pages hidden from them
          const items = dailyItems(mine, today, m.email, m.role, prefsBy[m.email], prefsBy, emails);
          if (items.length) per.set(m.email, items);
        }
        const n = await deliver(payload, doc, per, rows, { daily: today, heading: "Today's wedding reminders" });
        if (n) { planners++; people += n; }
      } catch (e) {
        console.error("[planner-notify] daily", doc.id, e);
      }
    }
    if (!res.hasNextPage) break;
    page++;
  }
  return { planners, people, day: today };
}

/**
 * Every 5 minutes (from the HostBook cron job, /api/hostbook/cron): on wedding days, the person responsible for a run
 * sheet item is told about 15 minutes before; and in the morning (8 am to noon, India time) of the last 30 days, each
 * person gets one summary. Each goes out once: the inbox item's ref marks it as sent.
 */
let soonRun: Promise<{ planners: number; people: number }> | null = null;
export async function runPlannerSoon(payload: Payload, now = new Date()) {
  if (soonRun) return { busy: true };
  soonRun = soonOnce(payload, now);
  try { return await soonRun; } finally { soonRun = null; }
}
async function soonOnce(payload: Payload, now: Date) {
  const today = istToday(now), nowMin = istMinutes(now), tn = dayNum(today)!, morning = nowMin >= 8 * 60 && nowMin < 12 * 60;
  let page = 1, planners = 0, people = 0;
  for (;;) {
    const res = await payload.find({
      collection: "planners", where: { status: { not_equals: "suspended" } }, limit: 100, page, depth: 0, overrideAccess: true,
      select: { names: true, ownerEmail: true, collaborators: true, status: true, expiresAt: true, notifyEmail: true, state: true },
    });
    for (const doc of res.docs as Doc[]) {
      const st = effectiveStatus(doc, now.getTime());
      if (st !== "trial" && st !== "active") continue;
      const state = (doc.state ?? {}) as State, wd = dayNum((state.settings as Doc | undefined)?.date);
      const soon = runsheetSoon(state, today, nowMin), am = morning && wd != null && wd - tn >= 0 && wd - tn <= MORNING_DAYS;
      if (!soon.length && !am) continue; // most planners, most of the time: nothing to read
      try {
        const rows = await rowsOf(payload, String(doc.id)), prefsBy = Object.fromEntries(rows.map((r) => [r.email, prefsOf(r)]));
        const mem = members(doc), emails = mem.map((m) => m.email), per = new Map<string, InboxItem[]>();
        for (const m of mem) {
          const sent = new Set(inboxOf(rows.find((r) => r.email === m.email) ?? null).map((i) => i.ref));
          const hide = hiddenParts(hiddenFor(doc, m.email)), mine = (stripHidden(state, hide) ?? {}) as State;
          const items: InboxItem[] = [];
          if (isOn(prefsBy[m.email], m.role, "runsheet")) {
            for (const x of runsheetSoon(mine, today, nowMin)) {
              if (sent.has(runsheetRef(x.r, today)) || !emailsFor(x.r.who, mine, prefsBy, emails).includes(m.email)) continue;
              items.push(runsheetItem(x, today, nowMin));
            }
          }
          if (am && !sent.has("am:" + today)) { const a = morningItem(mine, today, m.email, m.role, prefsBy[m.email], prefsBy, emails); if (a) items.push(a); }
          if (items.length) per.set(m.email, items);
        }
        const n = await deliver(payload, doc, per, rows, { heading: per.size && [...per.values()].flat().every((i) => i.type === "morning") ? "Your wedding morning summary" : "Starting soon on the run sheet" });
        if (n) { planners++; people += n; }
      } catch (e) {
        console.error("[planner-notify] soon", doc.id, e);
      }
    }
    if (!res.hasNextPage) break;
    page++;
  }
  return { planners, people };
}
