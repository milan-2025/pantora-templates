import { describe, expect, it } from "vitest";
import { applyNotifyAction, assignItem, dailyItems, emailsFor, newTaskUpdates, updateItem, updateRecipients, isOn, istToday, members, newAssignments, reminderDay, summary, taskDeadline, whenText } from "@/lib/planner/notify";
import type { State } from "@/lib/planner/core";

const settings = { date: "2027-02-20", start: "2026-02-20", bride: "Asha", groom: "Ravi" };
const state = (over: Partial<State> = {}): State => ({
  settings,
  people: [{ id: "p1", name: "Mama ji", email: "Mama@Example.com" }, { id: "p2", name: "Priya" }],
  tasks: [],
  payments: [],
  ...over,
}) as State;
const memberEmails = ["owner@example.com", "mama@example.com", "priya@example.com"];

describe("notification settings", () => {
  it("has sensible defaults per role, and an explicit choice wins", () => {
    expect(isOn(undefined, "owner", "allTasks")).toBe(true);
    expect(isOn(undefined, "editor", "allTasks")).toBe(false);
    expect(isOn(undefined, "editor", "payments")).toBe(true);
    expect(isOn(undefined, "viewer", "payments")).toBe(false);
    expect(isOn(undefined, "viewer", "assign")).toBe(true);
    expect(isOn({ mute: { assign: true } }, "owner", "assign")).toBe(false);
    expect(isOn({ mute: { payments: false } }, "viewer", "payments")).toBe(true);
  });

  it("lists the owner and collaborators once each", () => {
    const m = members({ ownerEmail: "Owner@Example.com", collaborators: [{ email: "mama@example.com", role: "editor" }, { email: "MAMA@example.com" }, { email: "v@example.com", role: "viewer" }] });
    expect(m).toEqual([{ email: "owner@example.com", role: "owner" }, { email: "mama@example.com", role: "editor" }, { email: "v@example.com", role: "viewer" }]);
  });
});

describe("deadlines", () => {
  it("follows the app's formula", () => {
    // a full year of planning: no squeezing, so the deadline is daysBefore before the wedding
    const dl = taskDeadline({ id: "x", daysBefore: 30 }, settings, "2026-06-01")!;
    const wedding = Date.UTC(2027, 1, 20) / 864e5;
    expect(wedding - dl).toBe(30);
    expect(taskDeadline({ id: "x", daysBefore: 30 }, { start: "2026-01-01" }, "2026-06-01")).toBeNull();
    // a short planning window squeezes far-off tasks, never before the start
    const short = { date: "2026-03-01", start: "2026-02-01" };
    const start = Date.UTC(2026, 1, 1) / 864e5;
    expect(taskDeadline({ id: "x", daysBefore: 300 }, short, "2026-02-01")).toBeGreaterThanOrEqual(start);
  });

  it("reminds 7, 3 and 1 day before, on the day, then weekly while overdue", () => {
    const days = Array.from({ length: 40 }, (_, i) => 10 - i).filter(reminderDay);
    expect(days).toEqual([7, 3, 1, 0, -1, -8, -15, -22, -29]);
  });

  it("words the deadline", () => {
    expect(whenText(0, 0)).toBe("due today");
    expect(whenText(1, 0)).toBe("due tomorrow");
    expect(whenText(-2, Date.UTC(2026, 11, 10) / 864e5)).toContain("overdue by 2 days");
  });

  it("gives today's date in India", () => {
    expect(istToday(new Date("2026-12-11T19:00:00Z"))).toBe("2026-12-12");
  });
});

describe("who a task is for", () => {
  it("matches a Family & team email, or the name a member picked, and only members", () => {
    const s = state({ people: [{ id: "p1", name: "Mama ji", email: "Mama@Example.com" }, { id: "p3", name: "Chacha", email: "chacha@example.com" }] });
    expect(emailsFor("mama JI", s, {}, memberEmails)).toEqual(["mama@example.com"]);
    expect(emailsFor("Priya", s, { "priya@example.com": { me: "priya" } }, memberEmails)).toEqual(["priya@example.com"]);
    expect(emailsFor("Chacha", s, {}, memberEmails)).toEqual([]); // not on the planner
    expect(emailsFor("", s, {}, memberEmails)).toEqual([]);
  });

  it("finds new and changed assignments, not done or unassigned tasks", () => {
    const before = state({ tasks: [{ id: "t1", task: "Book DJ", who: "Priya" }, { id: "t2", task: "Cards", who: "" }] });
    const after = state({ tasks: [{ id: "t1", task: "Book DJ", who: "Priya" }, { id: "t2", task: "Cards", who: "Mama ji" }, { id: "t3", task: "Mehendi", who: "Priya" }, { id: "t4", task: "Old", who: "Priya", status: "Done" }, { id: "t5", task: "None" }] });
    expect(newAssignments(before, after).map((t) => t.id)).toEqual(["t2", "t3"]);
  });

  it("writes the assignment notification", () => {
    const i = assignItem({ id: "t1", task: "Book the DJ", priority: "High", daysBefore: 30 }, state(), "Asha", "2026-06-01");
    expect(i).toMatchObject({ type: "assign", route: "tasks", ref: "t1", title: "New task for you: Book the DJ" });
    expect(i.body).toContain("High priority");
    expect(i.body).toContain("Assigned by Asha");
  });
});

describe("daily reminders", () => {
  const wedding = "2027-02-20";
  // with a year of planning, a task with daysBefore N is due N days before the wedding
  const dueIn = (left: number, today: string) => {
    const t = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10)) / 864e5;
    const w = Date.UTC(2027, 1, 20) / 864e5;
    return w - (t + left);
  };
  const today = "2027-01-10";
  const s = state({
    tasks: [
      { id: "a", task: "Mine in 3 days", who: "Mama ji", daysBefore: dueIn(3, today) },
      { id: "b", task: "Mine in 5 days", who: "Mama ji", daysBefore: dueIn(5, today) },
      { id: "c", task: "Priya's, 1 day late", who: "Priya", daysBefore: dueIn(-1, today) },
      { id: "d", task: "Priya's in 7 days", who: "Priya", daysBefore: dueIn(7, today) },
      { id: "e", task: "Mine, done", who: "Mama ji", status: "Done", daysBefore: dueIn(0, today) },
    ],
    payments: [
      { id: "p1", payee: "Caterer", amount: 50000, due: "2027-01-11" },
      { id: "p2", payee: "DJ", amount: 10000, due: "2027-01-11", status: "Paid" },
      { id: "p3", payee: "Tent", amount: 8000, due: "2027-01-02" },
    ],
  });
  expect(wedding).toBe(settings.date);

  it("sends my tasks, others' overdue tasks and close payments to the owner", () => {
    const items = dailyItems(s, today, "mama@example.com", "owner", undefined, {}, memberEmails);
    expect(items.map((i) => i.ref)).toEqual(["a", "c", "p1", "p3"]);
    expect(items.find((i) => i.ref === "a")!.type).toBe("myTasks");
    expect(items.find((i) => i.ref === "c")!.type).toBe("allTasks");
    expect(items.find((i) => i.ref === "p1")!.title).toContain("₹50,000");
    expect(summary(items)).toBe("2 tasks due or overdue, 2 payments due or overdue");
  });

  it("leaves out what an editor or viewer muted or doesn't get by default", () => {
    expect(dailyItems(s, today, "mama@example.com", "editor", undefined, {}, memberEmails).map((i) => i.ref)).toEqual(["a", "p1", "p3"]);
    expect(dailyItems(s, today, "mama@example.com", "viewer", undefined, {}, memberEmails).map((i) => i.ref)).toEqual(["a"]);
    expect(dailyItems(s, today, "mama@example.com", "owner", { mute: { myTasks: true, payments: true } }, {}, memberEmails).map((i) => i.ref)).toEqual(["c"]);
  });

  it("uses the name a member picked for themselves", () => {
    const p = { "priya@example.com": { me: "Priya" } };
    const items = dailyItems(s, today, "priya@example.com", "editor", p["priya@example.com"], p, memberEmails);
    expect(items.filter((i) => i.type === "myTasks").map((i) => i.ref)).toEqual(["c", "d"]);
  });
});

describe("fixed dates, updates and notification buttons", () => {
  const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5;

  it("a fixed date wins over days before the wedding", () => {
    expect(taskDeadline({ id: "t", daysBefore: 30, due: "2026-12-25" }, settings, "2026-12-12")).toBe(day("2026-12-25"));
    expect(taskDeadline({ id: "t", due: "2026-12-25" }, {}, "2026-12-12")).toBe(day("2026-12-25")); // even without a wedding date
  });

  it("finds new updates and who hears about them", () => {
    const before = state({ tasks: [{ id: "t1", task: "DJ", who: "Mama ji", asgBy: "owner@example.com", log: [{ id: "u1", at: "x", t: "old" }] }] });
    const after = state({ tasks: [{ id: "t1", task: "DJ", who: "Mama ji", asgBy: "owner@example.com", log: [{ id: "u1", at: "x", t: "old" }, { id: "u2", at: "y", by: "Mama ji", byEmail: "mama@example.com", t: "Called him" }, { id: "u3", at: "z", t: "  " }] }] });
    const ups = newTaskUpdates(before, after);
    expect(ups).toHaveLength(1);
    expect(ups[0].updates.map((u) => u.id)).toEqual(["u2"]);
    expect(updateRecipients(ups[0].task, after, "mama@example.com", {}, memberEmails)).toEqual(["owner@example.com"]);
    expect(updateRecipients(ups[0].task, after, "owner@example.com", {}, memberEmails)).toEqual(["mama@example.com"]);
    expect(updateItem(ups[0].task, ups[0].updates[0])).toMatchObject({ type: "updates", title: "Update on “DJ”", body: "Mama ji: Called him", ref: "t1" });
  });

  it("marks done, snoozes and marks paid from a notification", () => {
    const s = state({ tasks: [{ id: "t1", task: "DJ", daysBefore: 30 }, { id: "t2", task: "Late", due: "2026-12-01" }], payments: [{ id: "p1", payee: "Caterer", due: "2026-12-10" }] });
    expect(applyNotifyAction(s, { kind: "task", ref: "t1", act: "done" }, "2026-12-12").r.status).toBe("Done");
    expect(applyNotifyAction(s, { kind: "task", ref: "t1", act: "snooze" }, "2026-12-12").r.due).toBe("2027-01-23"); // deadline 21 Jan + 2
    expect(applyNotifyAction(s, { kind: "task", ref: "t2", act: "snooze" }, "2026-12-12").r.due).toBe("2026-12-14"); // overdue: today + 2
    expect(applyNotifyAction(s, { kind: "payment", ref: "p1", act: "paid" }, "2026-12-12").r).toMatchObject({ status: "Paid", paid: "2026-12-12" });
    expect(() => applyNotifyAction(s, { kind: "task", ref: "gone", act: "done" }, "2026-12-12")).toThrow(/no longer/);
    expect(() => applyNotifyAction(s, { kind: "payment", ref: "p1", act: "done" }, "2026-12-12")).toThrow();
  });
});
