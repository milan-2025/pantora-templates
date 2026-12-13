import { beforeEach, describe, expect, it, vi } from "vitest";

const mail = vi.hoisted(() => ({ sent: [] as { to: { email: string }[]; subject: string; html: string }[] }));
const pushes = vi.hoisted(() => ({ sent: [] as { endpoint: string; urgency: string }[], dead: new Set<string>() }));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: async (m: never) => { mail.sent.push(m); return true; } }));
vi.mock("@/lib/workout/push", () => ({
  makeVapidKeys: async () => ({ publicKey: "pub", privateJwk: "priv" }),
  sendPush: async (_k: unknown, s: { endpoint: string }, urgency: string) => { pushes.sent.push({ endpoint: s.endpoint, urgency }); return !pushes.dead.has(s.endpoint); },
  validSub: (s: { endpoint?: string }) => !!s?.endpoint?.startsWith("https://"),
}));

import { myNotify, notifyAssigned, runDailyNotifications, unreadFor, updateMyNotify } from "@/lib/planner/notifyServer";
import type { State } from "@/lib/planner/core";

/** Just enough of Payload for the notification code: the planner-notify rows, planners and one global. */
function fakePayload(planners: Record<string, unknown>[] = []) {
  const rows: Record<string, unknown>[] = [];
  let g: Record<string, unknown> = {}, n = 0;
  const match = (d: Record<string, unknown>, w: Record<string, unknown>): boolean => {
    if (Array.isArray(w.and)) return w.and.every((x) => match(d, x as never));
    return Object.entries(w).every(([k, c]) => { const v = d[k], cond = c as { equals?: unknown; not_equals?: unknown }; return "equals" in cond ? v === cond.equals : v !== cond.not_equals; });
  };
  return {
    rows,
    payload: {
      find: async ({ collection, where }: { collection: string; where: Record<string, unknown> }) => {
        const src = collection === "planners" ? planners : rows;
        return { docs: src.filter((d) => match(d, where)).map((d) => structuredClone(d)), hasNextPage: false };
      },
      create: async ({ data }: { data: Record<string, unknown> }) => { const d = { id: "r" + ++n, ...data }; rows.push(d); return d; },
      update: async ({ id, data }: { id: string; data: Record<string, unknown> }) => { const d = rows.find((r) => r.id === id)!; Object.assign(d, structuredClone(data)); return d; },
      findGlobal: async () => g,
      updateGlobal: async ({ data }: { data: Record<string, unknown> }) => { g = { ...g, ...data }; return g; },
    } as never,
  };
}

const plan = (state: Partial<State> = {}) => ({
  id: "pl1", names: "Asha & Ravi", ownerEmail: "owner@example.com", status: "paid",
  collaborators: [{ email: "mama@example.com", role: "editor" }, { email: "view@example.com", role: "viewer" }],
  state: { settings: { date: "2027-02-20", start: "2026-02-20" }, people: [{ id: "p1", name: "Mama ji", email: "mama@example.com" }, { id: "p2", name: "Owner" }], tasks: [], payments: [], ...state },
});

beforeEach(() => { mail.sent = []; pushes.sent = []; pushes.dead.clear(); });

describe("settings for the 🔔 window", () => {
  it("only for people on the planner, with defaults by role", async () => {
    const { payload } = fakePayload();
    const mine = await myNotify(payload, plan(), "view@example.com");
    expect(mine.prefs.on).toEqual({ assign: true, myTasks: true, allTasks: false, payments: false, updates: true, runsheet: true, morning: false });
    expect(mine.vapid).toBe("pub");
    await expect(myNotify(payload, plan(), "stranger@example.com")).rejects.toThrow(/people on this planner/);
  });

  it("saves each person's own choices, and phones", async () => {
    const { payload, rows } = fakePayload();
    let r = await updateMyNotify(payload, plan(), "mama@example.com", { on: { payments: false }, me: " Mama ji " });
    expect(r.prefs).toEqual({ me: "Mama ji", on: { payments: false, assign: true, myTasks: true, allTasks: false, updates: true, runsheet: true, morning: true } });
    r = await updateMyNotify(payload, plan(), "mama@example.com", { sub: { endpoint: "https://push.example/1", keys: {} } });
    expect(r.push).toBe(1);
    r = await updateMyNotify(payload, plan(), "mama@example.com", { sub: null, endpoint: "https://push.example/1" });
    expect(r.push).toBe(0);
    await expect(updateMyNotify(payload, plan(), "mama@example.com", { sub: { endpoint: "nope" } })).rejects.toThrow();
    expect(rows).toHaveLength(1);
    // the owner's settings are separate
    expect((await myNotify(payload, plan(), "owner@example.com")).prefs.on.payments).toBe(true);
  });
});

describe("when a task is assigned", () => {
  it("notifies the person on the planner on their phone, with no email unless the admin turned it on", async () => {
    const { payload } = fakePayload();
    await updateMyNotify(payload, plan(), "mama@example.com", { sub: { endpoint: "https://push.example/m", keys: {} } });
    const before = plan().state as State, after = plan({ tasks: [{ id: "t1", task: "Book the DJ", who: "Mama ji", daysBefore: 30, priority: "High" }] }).state as State;
    expect(await notifyAssigned(payload, plan(), before, after, "owner@example.com")).toBe(1);
    expect(pushes.sent).toEqual([{ endpoint: "https://push.example/m", urgency: "high" }]);
    expect(mail.sent).toHaveLength(0);
    expect(await notifyAssigned(payload, { ...plan(), notifyEmail: true }, before, after, "owner@example.com")).toBe(1);
    expect(mail.sent[0].to).toEqual([{ email: "mama@example.com" }]);
    expect(mail.sent[0].subject).toContain("New task for you: Book the DJ");
    expect(await unreadFor(payload, "pl1", "mama@example.com")).toBe(2);
    await updateMyNotify(payload, plan(), "mama@example.com", { seen: true });
    expect(await unreadFor(payload, "pl1", "mama@example.com")).toBe(0);
  });

  it("skips your own tasks, muted people and people not on the planner", async () => {
    const { payload } = fakePayload();
    const after = (who: string) => plan({ tasks: [{ id: "t1", task: "Cards", who }], people: [{ id: "p1", name: "Mama ji", email: "mama@example.com" }, { id: "p3", name: "Chacha", email: "chacha@example.com" }] }).state as State;
    const before = plan().state as State;
    expect(await notifyAssigned(payload, plan(), before, after("Mama ji"), "mama@example.com")).toBe(0);
    expect(await notifyAssigned(payload, plan(), before, after("Chacha"), "owner@example.com")).toBe(0);
    await updateMyNotify(payload, plan(), "mama@example.com", { on: { assign: false } });
    expect(await notifyAssigned(payload, plan(), before, after("Mama ji"), "owner@example.com")).toBe(0);
    await updateMyNotify(payload, plan(), "mama@example.com", { on: { assign: true } });
    expect(await notifyAssigned(payload, plan(), before, after("Mama ji"), "owner@example.com")).toBe(1);
  });

  it("drops a phone that no longer takes notifications", async () => {
    const { payload, rows } = fakePayload();
    await updateMyNotify(payload, plan(), "mama@example.com", { sub: { endpoint: "https://push.example/old", keys: {} } });
    pushes.dead.add("https://push.example/old");
    await notifyAssigned(payload, plan(), plan().state as State, plan({ tasks: [{ id: "t1", task: "X", who: "Mama ji" }] }).state as State, "owner@example.com");
    expect(rows[0].subs).toEqual([]);
  });
});

describe("daily reminders", () => {
  it("sends once a day, to active planners only", async () => {
    const tasks = [{ id: "t1", task: "Overdue one", who: "Mama ji", daysBefore: 40 }];
    const active = { ...plan({ tasks }), notifyEmail: true }, ended = { ...plan({ tasks }), id: "pl2", status: "trial", expiresAt: "2027-01-05T00:00:00Z" };
    const { payload } = fakePayload([active, ended]);
    // wedding 20 Feb 2027, daysBefore 40 → due 11 Jan 2027; on 12 Jan it is 1 day overdue
    const now = new Date("2027-01-12T03:00:00Z");
    const r = await runDailyNotifications(payload, now);
    expect(r).toMatchObject({ planners: 1, day: "2027-01-12" });
    expect(mail.sent.map((m) => m.to[0].email).sort()).toEqual(["mama@example.com", "owner@example.com"]);
    mail.sent = [];
    await runDailyNotifications(payload, now);
    expect(mail.sent).toHaveLength(0);
  });
});

describe("calendar link", () => {
  it("is made, found, reset and turned off by its owner", async () => {
    const { payload } = fakePayload([plan()]);
    (payload as unknown as { findByID: unknown }).findByID = async ({ id }: { id: string }) => (id === "pl1" ? plan() : null);
    const { calendarFor } = await import("@/lib/planner/notifyServer");
    let r = await updateMyNotify(payload, plan(), "view@example.com", { cal: "on", me: "Priya" });
    const token = r.cal.split("/cal/")[1].replace(".ics", "");
    expect(r.cal).toMatch(/\/api\/planner\/cal\/[\w-]{24}\.ics$/);
    expect(await calendarFor(payload, token)).toMatchObject({ me: "Priya", payments: false });
    r = await updateMyNotify(payload, plan(), "view@example.com", { cal: "on" });
    expect(r.cal).toContain(token); // asking again keeps the same link
    r = await updateMyNotify(payload, plan(), "view@example.com", { cal: "reset" });
    expect(r.cal).not.toContain(token);
    expect(await calendarFor(payload, token)).toBeNull();
    await updateMyNotify(payload, plan(), "view@example.com", { cal: "off" });
    expect((await myNotify(payload, plan(), "view@example.com")).cal).toBe("");
    expect(await calendarFor(payload, "short")).toBeNull();
  });
});

describe("updates on tasks", () => {
  it("tells the assignee and whoever gave out the task, not the poster", async () => {
    const { payload } = fakePayload();
    const t = { id: "t1", task: "Book DJ", who: "Mama ji", asgBy: "owner@example.com" };
    const before = plan({ tasks: [t] }).state as State;
    const after = plan({ tasks: [{ ...t, log: [{ id: "u1", at: "2026-12-12T10:00:00Z", by: "Mama ji", byEmail: "mama@example.com", t: "Called him" }] }] }).state as State;
    expect(await notifyAssigned(payload, plan(), before, after, "mama@example.com")).toBe(1);
    const owner = await myNotify(payload, plan(), "owner@example.com");
    expect(owner.inbox[0]).toMatchObject({ type: "updates", body: "Mama ji: Called him" });
    await updateMyNotify(payload, plan(), "owner@example.com", { on: { updates: false } });
    const after2 = plan({ tasks: [{ ...t, log: [...(after.tasks![0].log as never[]), { id: "u2", at: "x", by: "Mama ji", t: "Booked" }] }] }).state as State;
    expect(await notifyAssigned(payload, plan(), after, after2, "mama@example.com")).toBe(0);
  });
});
