import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import type { State } from "@/lib/planner/core";
import { istMinutes, morningItem, runsheetItem, runsheetSoon, runsheetRef, type NotifyPrefs } from "@/lib/planner/notify";

// Wedding days in the app (planner-app/wedday.js): load its pure helpers into a sandbox.
const src = readFileSync("planner-app/wedday.js", "utf8").split("const coupleNames")[0];
const ctx: Record<string, unknown> = { dlong: (s: string) => "Fri, 12 Dec 2026".replace("12", s.slice(8, 10)) };
vm.createContext(ctx);
vm.runInContext(src + ";this.dayRunsheet=dayRunsheet;this.nowNextOf=nowNextOf;this.vendorSliceText=vendorSliceText;this.inMin=inMin;this.ALL_VENDORS=ALL_VENDORS;", ctx);
type Row = Record<string, unknown>;
const dayRunsheet = ctx.dayRunsheet as (st: unknown, d: string) => { fns: Row[]; rows: Row[] };
const nowNextOf = ctx.nowNextOf as (rows: Row[], m: number) => { now: Row | null; next: Row | null; left: number | null };
const vendorSliceText = ctx.vendorSliceText as (v: string, rows: Row[], fns: Row[], names: string, phone: (n: string) => string) => string;
const inMin = ctx.inMin as (n: number) => string;

const TODAY = "2026-12-12";
const state = {
  settings: { date: "2026-12-14", start: "2026-06-01" },
  functions: [{ name: "Haldi", date: TODAY, time: "10:00", venue: "Lawn" }, { name: "Sangeet", date: TODAY, time: "19:00", venue: "Ballroom" }, { name: "Wedding", date: "2026-12-14", venue: "Palace" }],
  runsheet: [
    { id: "a", fn: "Haldi", time: "10:00", activity: "Haldi ceremony", who: "Mama ji", status: "Done" },
    { id: "b", fn: "Haldi", time: "11:30", activity: "Lunch", who: "Mama ji", vendor: "Caterer", loc: "Garden" },
    { id: "c", fn: "Sangeet", time: "18:30", activity: "Sound check", who: "Riya", vendor: "DJ Max" },
    { id: "d", fn: "Sangeet", time: "", activity: "Dance practice" },
    { id: "e", fn: "Wedding", time: "18:00", activity: "Baraat", who: "Papa", vendor: "DJ Max", loc: "Gate" },
  ],
  people: [{ name: "Mama ji", email: "mama@x.in", phone: "98290 12345" }, { name: "Riya", email: "riya@x.in" }],
  tasks: [
    { id: "t1", task: "Pick up outfits", who: "Riya", due: TODAY },
    { id: "t2", task: "Confirm pandit", who: "Mama ji", due: "2026-12-10" },
    { id: "t3", task: "Done one", who: "Riya", due: TODAY, status: "Done" },
  ],
  payments: [
    { id: "p1", payee: "Caterer", amount: 40000, due: "2026-12-18" },
    { id: "p2", payee: "DJ", amount: 15000, due: "2026-12-18" },
    { id: "p3", payee: "Tent", amount: 5000, due: "2026-12-01" },
    { id: "p4", payee: "Old", amount: 9000, due: "2026-12-13", status: "Paid" },
  ],
} as unknown as State;
const mem = ["owner@x.in", "mama@x.in", "riya@x.in"];
const prefs: Record<string, NotifyPrefs | undefined> = {};

describe("wedding days in the app: Now / Next", () => {
  it("today's run sheet, in time order, items without a time last", () => {
    const d = dayRunsheet(state, TODAY);
    expect(d.fns.map((f) => f.name)).toEqual(["Haldi", "Sangeet"]);
    expect(d.rows.map((r) => r.id)).toEqual(["a", "b", "c", "d"]);
  });
  it("now is the last started item not ticked done; next is the first still to come", () => {
    const rows = dayRunsheet(state, TODAY).rows;
    expect(nowNextOf(rows, 9 * 60)).toMatchObject({ now: null, next: { id: "b" }, left: 150 });
    expect(nowNextOf(rows, 10 * 60 + 30)).toMatchObject({ now: null, next: { id: "b" } }); // the 10:00 item is done
    expect(nowNextOf(rows, 12 * 60)).toMatchObject({ now: { id: "b" }, next: { id: "c" }, left: 390 });
    expect(nowNextOf(rows, 20 * 60)).toMatchObject({ now: { id: "c" }, next: null, left: null });
    expect(inMin(25)).toBe("in 25 min");
    expect(inMin(70)).toBe("in 1 hr 10 min");
  });
});

describe("each vendor's timings on WhatsApp", () => {
  it("only their items, grouped by function in date order, with place and the family's contact", () => {
    const rows = (state.runsheet as Row[]).filter((r) => r.vendor === "DJ Max");
    const t = vendorSliceText("DJ Max", rows, state.functions as Row[], "Asha & Ravi", (n) => (n === "Riya" ? "99999 00000" : ""));
    expect(t).toContain("Namaste DJ Max 🙏\nYour timings for Asha & Ravi:");
    expect(t.indexOf("*Sangeet*")).toBeLessThan(t.indexOf("*Wedding*"));
    expect(t).toContain("*Sangeet* · Fri, 12 Dec 2026 · Ballroom\n• 6:30 pm Sound check\n   Contact: Riya 99999 00000");
    expect(t).toContain("• 6:00 pm Baraat (at Gate)\n   Contact: Papa");
    expect(t).not.toContain("Lunch");
  });
});

describe("items for all vendors", () => {
  it("“All vendors” and the like go to everyone, and aren't a vendor of their own", () => {
    const re = ctx.ALL_VENDORS as RegExp;
    for (const v of ["All vendors", "all", "Everyone", "Sabhi"]) expect(re.test(v)).toBe(true);
    for (const v of ["DJ Max", "All Stars Band", "Caterer"]) expect(re.test(v)).toBe(false);
  });
});

describe("run sheet alerts, 15 minutes before (server)", () => {
  it("items of today's functions starting within 15 minutes, with a person, not done", () => {
    expect(runsheetSoon(state, TODAY, 11 * 60 + 15).map((x) => x.r.id)).toEqual(["b"]);
    expect(runsheetSoon(state, TODAY, 11 * 60 + 10).map((x) => x.r.id)).toEqual([]); // 20 minutes away
    expect(runsheetSoon(state, TODAY, 9 * 60 + 50).map((x) => x.r.id)).toEqual([]); // done already
    expect(runsheetSoon(state, "2026-12-14", 17 * 60 + 50).map((x) => x.r.id)).toEqual(["e"]);
  });
  it("the notification and its once-only key", () => {
    const [x] = runsheetSoon(state, TODAY, 11 * 60 + 18);
    const it = runsheetItem(x, TODAY, 11 * 60 + 18);
    expect(it).toMatchObject({ type: "runsheet", title: "In 12 min: Lunch", body: "11:30 am · Haldi · Garden · with Caterer", route: "runsheet" });
    expect(it.ref).toBe(runsheetRef(x.r, TODAY));
    expect(runsheetItem(x, TODAY, 11 * 60 + 30).title).toBe("Now: Lunch");
  });
  it("India time of day", () => {
    expect(istMinutes(new Date("2026-12-12T03:00:00Z"))).toBe(8 * 60 + 30);
  });
});

describe("morning summary", () => {
  it("owner: every task due today or overdue, the next payment day and what's overdue", () => {
    const a = morningItem(state, TODAY, "owner@x.in", "owner", undefined, prefs, mem)!;
    expect(a.title).toBe("2 days to go: 1 task today, 1 overdue, ₹55,000 due Friday, ₹5,000 overdue");
    expect(a.body).toBe("Today: Haldi at 10 am, Sangeet at 7 pm");
    expect(a.ref).toBe("am:" + TODAY);
  });
  it("family: only their own tasks; payments only if they get payment reminders", () => {
    expect(morningItem(state, TODAY, "riya@x.in", "editor", undefined, prefs, mem)!.title).toBe("2 days to go: 1 task today, ₹55,000 due Friday, ₹5,000 overdue");
    expect(morningItem(state, TODAY, "riya@x.in", "editor", { mute: { payments: true } }, prefs, mem)!.title).toBe("2 days to go: 1 task today");
  });
  it("can be muted, is off for view-only people by default, and only in the last 30 days", () => {
    expect(morningItem(state, TODAY, "riya@x.in", "editor", { mute: { morning: true } }, prefs, mem)).toBeNull();
    expect(morningItem(state, TODAY, "v@x.in", "viewer", undefined, prefs, mem)).toBeNull();
    expect(morningItem(state, "2026-11-01", "owner@x.in", "owner", undefined, prefs, mem)).toBeNull();
    expect(morningItem(state, "2026-12-15", "owner@x.in", "owner", undefined, prefs, mem)).toBeNull();
    expect(morningItem(state, "2026-12-14", "owner@x.in", "owner", undefined, prefs, mem)!.title).toMatch(/^Today is the day! 🎉/);
    expect(morningItem({ ...state, tasks: [], payments: [], functions: [] } as State, "2026-12-13", "owner@x.in", "owner", undefined, prefs, mem)).toMatchObject({ title: "Tomorrow is the day", body: "Nothing due today" });
  });
});
