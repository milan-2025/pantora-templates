/**
 * Wedding planner notifications: the pure rules (no database), shared by the server and tests.
 *
 * Who hears about what:
 *  - assign    "A task is assigned to me": sent as soon as someone else assigns you a task.
 *  - myTasks   "My tasks are due soon or overdue": tasks assigned to you, 7, 3 and 1 days before, on the day, the day after, then weekly.
 *  - allTasks  "Anyone's task is overdue": every overdue task (the day after, then weekly). On for the owner, off for others.
 *  - payments  "Payments due soon or overdue": unpaid payments on the same days as tasks. Off for view-only family members.
 *  - updates   "Updates on tasks": someone posted an update on a task assigned to you, or one you gave out.
 * A person is "you" when the Family & team row with that name has your email, or you picked that name in your settings.
 */
import type { Row, State } from "./core";

export const NOTIFY_TYPES = ["assign", "myTasks", "allTasks", "payments", "updates", "runsheet", "morning"] as const;
export type NotifyType = (typeof NOTIFY_TYPES)[number];
export type MemberRole = "owner" | "editor" | "viewer";

export type PushSub = { endpoint: string; at?: string };
/** What one person chose. Anything left out falls back to the defaults for their role. */
export type NotifyPrefs = { mute?: Partial<Record<NotifyType, boolean>>; me?: string };
export type InboxItem = { id: string; at: string; type: NotifyType; title: string; body: string; route: string; ref?: string };

/** Off unless the person turns it on. */
const DEFAULT_MUTED: Record<MemberRole, Partial<Record<NotifyType, boolean>>> = {
  owner: {},
  editor: { allTasks: true },
  viewer: { allTasks: true, payments: true, morning: true },
};

export const isOn = (prefs: NotifyPrefs | null | undefined, role: MemberRole, type: NotifyType) => {
  const m = prefs?.mute?.[type];
  return !(m ?? DEFAULT_MUTED[role][type] ?? false);
};

/** Minutes since midnight in India. */
export const istMinutes = (now = new Date()) => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return v("hour") * 60 + v("minute");
};
/** "HH:MM" → minutes since midnight, or null. */
export const hmMin = (t: unknown) => { const m = /^(\d{1,2}):(\d\d)/.exec(String(t ?? "")); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const hm12 = (min: number) => { const h = Math.floor(min / 60), m = min % 60; return (h % 12 || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? " am" : " pm"); };

/** Today's date in India ("YYYY-MM-DD"): reminders follow the couple's calendar, not the server's. */
export const istToday = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const dayNum = (iso: unknown) => {
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso ?? ""));
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null;
};
export const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[^\d.-]/g, "")); return Number.isFinite(n) ? n : 0; };

/**
 * A task's deadline (day number), as the app works it out (planner-app/core.js taskDeadline): "days before the wedding",
 * squeezed into a short planning window, never before the planning start.
 */
export function taskDeadline(t: Row, settings: Record<string, unknown>, today: string): number | null {
  const fixed = dayNum(t.due); // a fixed date (or a postponed task) wins over "days before the wedding"
  if (fixed != null) return fixed;
  const wd = dayNum(settings.date);
  if (wd == null) return null;
  const st = dayNum(settings.start) ?? dayNum(today)!;
  const avail = wd - st;
  const db = t.daysBefore === "" || t.daysBefore == null ? 0 : num(t.daysBefore);
  const comp = avail >= 365 ? 1 : Math.max(0, (avail - 14) / (365 - 14));
  const dd = db <= 14 ? db : 14 + (db - 14) * comp;
  const dl = Math.round(wd - dd);
  return dl < st ? st : dl;
}

/** Days on which a reminder goes out: a week, 3 days and a day before, on the day, the day after, then once a week. */
export const reminderDay = (left: number) => left === 7 || left === 3 || left === 1 || left === 0 || (left < 0 && (-left - 1) % 7 === 0);

const shortDate = (n: number) => { const d = new Date(n * 864e5); return d.getUTCDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]; };
export const whenText = (left: number, day: number) =>
  left === 0 ? "due today" : left === 1 ? "due tomorrow" : left > 0 ? `due in ${left} days (${shortDate(day)})` : `overdue by ${-left} day${left === -1 ? "" : "s"} (was due ${shortDate(day)})`;
export const inr = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");

/** Planner members: the owner and every family member with access, with their role. */
export function members(doc: { ownerEmail?: unknown; collaborators?: unknown }): { email: string; role: MemberRole }[] {
  const out: { email: string; role: MemberRole }[] = [];
  const own = String(doc.ownerEmail ?? "").trim().toLowerCase();
  if (own) out.push({ email: own, role: "owner" });
  for (const c of (Array.isArray(doc.collaborators) ? doc.collaborators : []) as Record<string, unknown>[]) {
    const e = String(c.email ?? "").trim().toLowerCase();
    if (e && !out.some((x) => x.email === e)) out.push({ email: e, role: c.role === "viewer" ? "viewer" : "editor" });
  }
  return out;
}

/** The emails of the planner members who are the person called `who` (Family & team email, or "this is me" in settings). */
export function emailsFor(who: unknown, state: State, prefsByEmail: Record<string, NotifyPrefs | undefined>, memberEmails: string[]): string[] {
  const name = String(who ?? "").trim().toLowerCase();
  if (!name) return [];
  const out = new Set<string>();
  for (const p of (state.people ?? []) as Row[]) {
    const e = String(p.email ?? "").trim().toLowerCase();
    if (e && String(p.name ?? "").trim().toLowerCase() === name) out.add(e);
  }
  for (const [e, p] of Object.entries(prefsByEmail)) if (p?.me && p.me.trim().toLowerCase() === name) out.add(e);
  return [...out].filter((e) => memberEmails.includes(e));
}

/** Tasks that someone has just assigned (new task with a person, or a different person than before). */
export function newAssignments(before: State, after: State): Row[] {
  const old = new Map(((before.tasks ?? []) as Row[]).map((t) => [t.id, t]));
  return ((after.tasks ?? []) as Row[]).filter((t) => {
    const who = String(t.who ?? "").trim();
    if (!who || t.status === "Done") return false;
    const b = old.get(t.id);
    return !b || String(b.who ?? "").trim() !== who;
  });
}

let seq = 0;
const itemId = () => Date.now().toString(36) + (++seq).toString(36) + Math.random().toString(36).slice(2, 6);

/** The notification for a task someone else just assigned to you. */
export function assignItem(t: Row, state: State, by: string, today: string): InboxItem {
  const dl = taskDeadline(t, (state.settings ?? {}) as Record<string, unknown>, today), tn = dayNum(today)!;
  const bits = [dl != null ? whenText(dl - tn, dl).replace(/^due/, "Due") : "", t.priority === "High" ? "High priority" : "", by ? "Assigned by " + by : ""].filter(Boolean);
  return { id: itemId(), at: new Date().toISOString(), type: "assign", title: `New task for you: ${String(t.task || "Untitled task")}`, body: bits.join(" · "), route: "tasks", ref: t.id };
}

/** Today's reminders for one member: their tasks, everyone's overdue tasks and payments, on reminder days only. */
export function dailyItems(state: State, today: string, email: string, role: MemberRole, prefs: NotifyPrefs | undefined, prefsByEmail: Record<string, NotifyPrefs | undefined>, memberEmails: string[]): InboxItem[] {
  const set = (state.settings ?? {}) as Record<string, unknown>, tn = dayNum(today)!, out: InboxItem[] = [], at = new Date().toISOString();
  const mine = (t: Row) => emailsFor(t.who, state, prefsByEmail, memberEmails).includes(email);
  for (const t of (state.tasks ?? []) as Row[]) {
    if (t.status === "Done" || !String(t.task ?? "").trim()) continue;
    const dl = taskDeadline(t, set, today);
    if (dl == null) continue;
    const left = dl - tn;
    if (!reminderDay(left)) continue;
    if (mine(t) ? isOn(prefs, role, "myTasks") : left < 0 && isOn(prefs, role, "allTasks")) {
      out.push({ id: itemId(), at, type: mine(t) ? "myTasks" : "allTasks", title: `${String(t.task)}: ${whenText(left, dl)}`, body: [mine(t) ? "Your task" : t.who ? "Assigned to " + t.who : "Not assigned to anyone", t.priority === "High" ? "High priority" : ""].filter(Boolean).join(" · "), route: "tasks", ref: t.id });
    }
  }
  if (isOn(prefs, role, "payments")) {
    for (const p of (state.payments ?? []) as Row[]) {
      if (p.status === "Paid") continue;
      const due = dayNum(p.due);
      if (due == null) continue;
      const left = due - tn;
      if (!reminderDay(left)) continue;
      const who = [p.payee, p.desc].filter(Boolean).join(" · ") || String(p.line ?? "a payment");
      out.push({ id: itemId(), at, type: "payments", title: `Payment ${num(p.amount) ? inr(num(p.amount)) + " " : ""}${whenText(left, due)}`, body: who + (p.by ? " · paid by " + p.by : ""), route: "payments", ref: p.id });
    }
  }
  return out;
}

/** A one-line summary for a phone notification or an email subject. */
export function summary(items: InboxItem[]): string {
  if (items.length === 1) return items[0].title;
  const n = (t: NotifyType[]) => items.filter((i) => t.includes(i.type)).length;
  const a = n(["assign"]), tk = n(["myTasks", "allTasks"]), p = n(["payments"]);
  const u = n(["updates"]), rs = n(["runsheet"]);
  return [rs && `${rs} run sheet item${rs > 1 ? "s" : ""} starting soon`, a && `${a} new task${a > 1 ? "s" : ""} for you`, u && `${u} task update${u > 1 ? "s" : ""}`, tk && `${tk} task${tk > 1 ? "s" : ""} due or overdue`, p && `${p} payment${p > 1 ? "s" : ""} due or overdue`].filter(Boolean).join(", ");
}


/* ---------- updates posted on a task ---------- */

/** One update in a task's thread (task.log). byEmail is the poster's sign-in email when they were signed in. */
export type TaskUpdate = { id: string; at: string; by?: string; byEmail?: string; t: string };
const logOf = (t: Row | undefined) => (Array.isArray(t?.log) ? (t!.log as TaskUpdate[]) : []).filter((u) => u && typeof u.id === "string");

/** Updates added in this save, per task. */
export function newTaskUpdates(before: State, after: State): { task: Row; updates: TaskUpdate[] }[] {
  const old = new Map(((before.tasks ?? []) as Row[]).map((t) => [t.id, new Set(logOf(t).map((u) => u.id))]));
  return ((after.tasks ?? []) as Row[]).map((task) => {
    const seen = old.get(task.id) ?? new Set<string>();
    return { task, updates: logOf(task).filter((u) => !seen.has(u.id) && String(u.t ?? "").trim()) };
  }).filter((x) => x.updates.length);
}

/** Who hears about an update: the people the task is assigned to and whoever gave it out, never the poster. */
export function updateRecipients(task: Row, state: State, poster: string, prefsByEmail: Record<string, NotifyPrefs | undefined>, memberEmails: string[]): string[] {
  const out = new Set(emailsFor(task.who, state, prefsByEmail, memberEmails));
  const giver = String(task.asgBy ?? "").trim().toLowerCase();
  if (giver && memberEmails.includes(giver)) out.add(giver);
  out.delete(poster.trim().toLowerCase());
  return [...out];
}

export function updateItem(task: Row, u: TaskUpdate): InboxItem {
  const text = String(u.t).replace(/\s+/g, " ").trim();
  return {
    id: itemId(), at: new Date().toISOString(), type: "updates", route: "tasks", ref: task.id,
    title: `Update on “${String(task.task ?? "a task").slice(0, 60)}”`,
    body: `${u.by || "Someone"}: ${text.length > 140 ? text.slice(0, 139) + "…" : text}`,
  };
}

/* ---------- acting on a phone notification without opening the app ---------- */

export type NotifyAct = { kind: "task" | "payment"; ref: string; act: "done" | "snooze" | "paid" };
const isoDay = (day: number) => new Date(day * 864e5).toISOString().slice(0, 10);

/**
 * The change a "Mark done", "Snooze 2 days" or "Mark paid" button on a notification makes: the row as it should be
 * saved, and a line for the planner's history. Snoozing fixes the task's date 2 days after its deadline (or after
 * today, when it's already overdue).
 */
export function applyNotifyAction(state: State, a: NotifyAct, today: string): { c: "tasks" | "payments"; id: string; r: Row; summary: string } {
  const c = a.kind === "payment" ? "payments" : "tasks";
  const row = ((state[c] ?? []) as Row[]).find((r) => r.id === a.ref);
  if (!row) throw new Error(a.kind === "payment" ? "That payment is no longer in the planner" : "That task is no longer in the planner");
  if (c === "payments") {
    if (a.act !== "paid") throw new Error("Unknown action");
    return { c, id: row.id, r: { ...row, status: "Paid", paid: row.paid || today }, summary: `Marked paid from a notification: ${row.payee || row.desc || "a payment"}` };
  }
  if (a.act === "done") return { c, id: row.id, r: { ...row, status: "Done" }, summary: `Marked done from a notification: ${row.task || "a task"}` };
  if (a.act === "snooze") {
    const tn = dayNum(today)!, dl = taskDeadline(row, (state.settings ?? {}) as Record<string, unknown>, today) ?? tn;
    const due = isoDay(Math.max(dl, tn) + 2);
    return { c, id: row.id, r: { ...row, due }, summary: `Snoozed from a notification to ${due}: ${row.task || "a task"}` };
  }
  throw new Error("Unknown action");
}


/* ---------- wedding days: run sheet alerts and the morning summary ---------- */

/** How long before a run sheet item its person is told. The job runs every 5 minutes, so it lands 10 to 15 minutes before. */
export const SOON_MIN = 15;

/** Run sheet items of today's functions that start in the next SOON_MIN minutes (not done, with a person and a time). */
export function runsheetSoon(state: State, today: string, nowMin: number): { r: Row; start: number; fn: string }[] {
  const dates = new Map<string, string>();
  for (const f of (state.functions ?? []) as Row[]) if (f.name) dates.set(String(f.name), String(f.date ?? ""));
  const out: { r: Row; start: number; fn: string }[] = [];
  for (const r of (state.runsheet ?? []) as Row[]) {
    if (r.status === "Done" || !String(r.who ?? "").trim() || !String(r.activity ?? "").trim()) continue;
    if ((dates.get(String(r.fn ?? "")) ?? "").slice(0, 10) !== today) continue;
    const start = hmMin(r.time);
    if (start == null) continue;
    const left = start - nowMin;
    if (left >= 0 && left <= SOON_MIN) out.push({ r, start, fn: String(r.fn ?? "") });
  }
  return out;
}
/** The key that marks a run sheet alert as sent (kept on the inbox item), so it goes out once. */
export const runsheetRef = (r: Row, today: string) => `rs:${r.id}:${today}:${r.time}`;
export function runsheetItem(x: { r: Row; start: number; fn: string }, today: string, nowMin: number): InboxItem {
  const left = x.start - nowMin, r = x.r;
  return {
    id: itemId(), at: new Date().toISOString(), type: "runsheet",
    title: `${left <= 1 ? "Now" : "In " + left + " min"}: ${String(r.activity)}`,
    body: [hm12(x.start), x.fn, r.loc, r.vendor ? "with " + r.vendor : ""].filter(Boolean).join(" · "),
    route: "runsheet", ref: runsheetRef(r, today),
  };
}

/** Days before the wedding on which the morning summary goes out (30 down to the day itself). */
export const MORNING_DAYS = 30;
const WEEKDAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/**
 * The morning summary, as the wedding gets close: "12 days to go: 3 tasks today, ₹40,000 due Friday".
 * Tasks are the person's own (everyone's for the owner); payments only for people who get payment reminders.
 */
export function morningItem(state: State, today: string, email: string, role: MemberRole, prefs: NotifyPrefs | undefined, prefsByEmail: Record<string, NotifyPrefs | undefined>, memberEmails: string[]): InboxItem | null {
  if (!isOn(prefs, role, "morning")) return null;
  const set = (state.settings ?? {}) as Record<string, unknown>, wd = dayNum(set.date), tn = dayNum(today)!;
  if (wd == null || wd - tn < 0 || wd - tn > MORNING_DAYS) return null;
  const togo = wd - tn, bits: string[] = [];
  const mine = (t: Row) => emailsFor(t.who, state, prefsByEmail, memberEmails).includes(email);
  let due = 0, late = 0;
  for (const t of (state.tasks ?? []) as Row[]) {
    if (t.status === "Done" || !String(t.task ?? "").trim() || (role !== "owner" && !mine(t))) continue;
    const dl = taskDeadline(t, set, today);
    if (dl == null) continue;
    if (dl === tn) due++; else if (dl < tn) late++;
  }
  if (due) bits.push(`${due} task${due > 1 ? "s" : ""} today`);
  if (late) bits.push(`${late} overdue`);
  if (isOn(prefs, role, "payments")) {
    const open = ((state.payments ?? []) as Row[]).filter((p) => p.status !== "Paid" && num(p.amount) > 0 && dayNum(p.due) != null);
    const over = open.filter((p) => dayNum(p.due)! < tn).reduce((a, p) => a + num(p.amount), 0);
    const next = open.map((p) => dayNum(p.due)!).filter((d) => d >= tn && d - tn <= 7).sort((a, b) => a - b)[0];
    if (next != null) {
      const amt = open.filter((p) => dayNum(p.due) === next).reduce((a, p) => a + num(p.amount), 0);
      bits.push(`${inr(amt)} due ${next === tn ? "today" : next === tn + 1 ? "tomorrow" : WEEKDAY[new Date(next * 864e5).getUTCDay()]}`);
    }
    if (over) bits.push(`${inr(over)} overdue`);
  }
  const fns = ((state.functions ?? []) as Row[]).filter((f) => String(f.date ?? "").slice(0, 10) === today && f.name).map((f) => String(f.name) + (hmMin(f.time) != null ? " at " + hm12(hmMin(f.time)!) : ""));
  const head = togo === 0 ? "Today is the day! 🎉" : togo === 1 ? "Tomorrow is the day" : `${togo} days to go`;
  return {
    id: itemId(), at: new Date().toISOString(), type: "morning",
    title: bits.length ? `${head}: ${bits.join(", ")}` : head,
    body: fns.length ? "Today: " + fns.join(", ") : bits.length ? "Open the planner for the list" : "Nothing due today",
    route: togo <= 1 && fns.length ? "runsheet" : "tasks", ref: "am:" + today,
  };
}
