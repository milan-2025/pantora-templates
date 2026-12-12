import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Runs the planner's offline worker against a fake browser and sends it pushes. */
function worker(items: unknown[], token = "tok") {
  const on: Record<string, (e: unknown) => void> = {};
  const store = new Map<string, string>(token ? [["/__pp_token", token]] : []);
  const shown: { title: string; opts: { body?: string; data?: { route?: string }; tag?: string } }[] = [];
  const calls: { url: string; auth?: string; body?: string }[] = [];
  const self = {
    addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; },
    registration: { showNotification: async (title: string, opts: never) => { shown.push({ title, opts }); } },
    location: { origin: "https://example.com" },
    clients: { claim: () => null },
    skipWaiting: () => null,
  };
  const caches = { open: async () => ({ match: async (k: string) => (store.has(k) ? new Response(store.get(k)) : undefined), put: async (k: string, r: Response) => { store.set(k, await r.text()); } }) };
  const fetch = async (url: string, o: { headers?: Record<string, string>; body?: string }) => { calls.push({ url, auth: o?.headers?.authorization, body: o?.body }); return new Response(JSON.stringify({ items })); };
  new Function("self", "caches", "fetch", readFileSync("public/planner-sw.js", "utf8"))(self, caches, fetch);
  const push = async () => { let p: Promise<unknown> = Promise.resolve(); on.push({ waitUntil: (x: Promise<unknown>) => { p = x; } }); await p; };
  return { push, shown, calls, on };
}
const item = (id: string, at: string, title: string, route = "tasks") => ({ id, at, type: "assign", title, body: "Due in 3 days", route });

describe("phone notifications in the offline worker", () => {
  it("shows the new notification, signed in with the saved sign-in", async () => {
    const w = worker([item("a", "2026-12-12T10:00:00Z", "New task for you: Book the DJ")]);
    await w.push();
    expect(w.calls).toEqual([{ url: "/api/planner/notify/latest", auth: "Bearer tok" }]);
    expect(w.shown).toHaveLength(1);
    expect(w.shown[0].title).toBe("New task for you: Book the DJ");
    expect(w.shown[0].opts.data?.route).toBe("tasks");
  });

  it("sums up several at once and doesn't show the same one twice", async () => {
    const w = worker([item("b", "2026-12-12T10:05:00Z", "Payment due tomorrow", "payments"), item("a", "2026-12-12T10:00:00Z", "Task overdue")]);
    await w.push();
    expect(w.shown[0].title).toBe("2 new notifications");
    expect(w.shown[0].opts.body).toContain("• Payment due tomorrow");
    expect(w.shown[0].opts.data?.route).toBe("#notifications");
    await w.push();
    expect(w.shown[1].title).toBe("Wedding planner");
  });

  it("still shows something when signed out", async () => {
    const w = worker([], "");
    await w.push();
    expect(w.calls).toHaveLength(0);
    expect(w.shown[0].title).toBe("Wedding planner");
  });
});

describe("buttons on phone notifications", () => {
  it("offers Mark done and Snooze on a task, and Mark paid on a payment", async () => {
    const w = worker([{ ...item("a", "2026-12-12T10:00:00Z", "Book DJ: due today"), type: "myTasks", ref: "t1", planner: "pl1" }]);
    await w.push();
    expect((w.shown[0].opts as { actions?: { action: string }[] }).actions!.map((a) => a.action)).toEqual(["done", "snooze"]);
    const p = worker([{ ...item("b", "2026-12-12T10:00:00Z", "Payment due"), type: "payments", ref: "p1", planner: "pl1" }]);
    await p.push();
    expect((p.shown[0].opts as { actions?: { action: string }[] }).actions!.map((a) => a.action)).toEqual(["paid"]);
  });

  it("a tap on Mark done asks the server, then confirms on the phone", async () => {
    const w = worker([]);
    let p: Promise<unknown> = Promise.resolve();
    w.on.notificationclick({ action: "done", notification: { close: () => null, data: { planner: "pl1", ref: "t1", kind: "task", title: "Book DJ" } }, waitUntil: (x: Promise<unknown>) => { p = x; } });
    await p;
    expect(w.calls[0]).toMatchObject({ url: "/api/planner/notify/act", auth: "Bearer tok" });
    expect(JSON.parse(w.calls[0].body!)).toEqual({ planner: "pl1", kind: "task", ref: "t1", act: "done" });
    expect(w.shown[0].title).toBe("✔ Marked done");
  });
});
