import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { applyOps, cleanState } from "@/lib/planner/core";

// The planner app is plain browser JS: load the core, the run sheet helpers and the two pages into a sandbox.
type Row = Record<string, any>;
const src = (f: string) => readFileSync(`planner-app/${f}`, "utf8");
const noop = () => {};
const ctx: Row = {
  window: {}, document: { addEventListener: noop, querySelector: () => null }, localStorage: { getItem: () => null, setItem: noop }, CLOUD: { on: false },
  NAV: [["Guests", []], ["Plan", []]], VIEWS: {}, UI: { f: {}, q: {}, tab: {} }, setInterval: noop,
  hm12: (t: string) => { const [h, m] = t.split(":"); return `${+h % 12 || 12}:${m}${+h < 12 ? " am" : " pm"}`; },
};
vm.createContext(ctx);
vm.runInContext(
  `${src("core.js").replace("/*SEED*/null", () => src("seed.json"))}\n${src("wedday.js")}\n${src("seating.js")}\n${src("sangeet.js")}\n;this.api = { seatPlan, autoSeat, tablesOf, sangeetPlan, sangeetSuggest, perfNames, safeUrl, sangeetText, demoState, freshState, normalize, COLLS };`,
  ctx,
);
const api = ctx.api as Record<string, (...a: any[]) => any> & { COLLS: string[] };

const fn = { id: "f1", name: "Reception" };
const guest = (id: string, group: string, side: string, extra: Row = {}): Row => ({ id, name: id, group, side, rsvp: "Confirmed", fn: { Reception: "Y" }, ...extra });
const state = (guests: Row[], tables: Row[], seats: Row[] = []): Row => ({ guests, tables, seats });
const table = (id: string, seats: number, extra: Row = {}): Row => ({ id, fn: "f1", name: id, seats, ...extra });
/** Seats everyone and returns { table: [guest ids] } plus the plan afterwards. */
const run = (st: Row) => {
  const add = api.autoSeat(api.seatPlan(st, fn, false)) as Row[];
  const after = api.seatPlan({ ...st, seats: [...st.seats, ...add.map((a, i) => ({ id: `n${i}`, ...a }))] }, fn, false);
  return { add, after, at: Object.fromEntries(after.tables.map((t: Row) => [t.t.id, t.who.map((w: Row) => w.p.id)])) as Record<string, string[]> };
};

describe("seating charts", () => {
  it("counts parties, leaves out people who said no or aren't invited, and frees their seats", () => {
    const st = state(
      [guest("a", "A", "Bride Side", { plus: 3 }), guest("b", "B", "Bride Side", { rsvp: "Declined" }), guest("c", "C", "Groom Side", { fn: {} }), guest("d", "D", "", { rsvp: "Pending" })],
      [table("t1", 6)], [{ id: "s1", table: "t1", guest: "a", n: 2 }, { id: "s2", table: "t1", guest: "b", n: 1 }, { id: "s3", table: "gone", guest: "d", n: 1 }],
    );
    const p = api.seatPlan(st, fn, false);
    expect({ total: p.total, seated: p.seated, stale: p.stale.map((s: Row) => s.id) }).toEqual({ total: 5, seated: 2, stale: ["s2"] });
    expect(p.wait.map((w: Row) => [w.id, w.left])).toEqual([["a", 2], ["d", 1]]);
    expect(api.seatPlan(st, fn, true).total).toBe(4); // confirmed only
  });
  it("a party that shrinks never holds more seats than it has people", () => {
    const p = api.seatPlan(state([guest("a", "A", "")], [table("t1", 6), table("t2", 6)], [{ id: "s1", table: "t1", guest: "a", n: 4 }, { id: "s2", table: "t2", guest: "a", n: 2 }]), fn, false);
    expect(p.seated).toBe(1); expect(p.stale).toHaveLength(1);
  });
  it("keeps families together and the two sides at different tables", () => {
    const st = state(
      [guest("a1", "A", "Bride Side"), guest("a2", "A", "Bride Side"), guest("a3", "A", "Bride Side"), guest("b1", "B", "Bride Side"), guest("g1", "G", "Groom Side"), guest("g2", "G", "Groom Side"), guest("h1", "H", "Groom Side")],
      [table("t1", 4), table("t2", 4)],
    );
    const { after, at } = run(st);
    expect(after.wait).toEqual([]);
    const sets = Object.values(at).map((x) => [...x].sort().join());
    expect(sets.sort()).toEqual(["a1,a2,a3,b1", "g1,g2,h1"]);
  });
  it("splits a family too big for any table, never overfills, and doesn't move people already seated", () => {
    const st = state([guest("big", "Big", "", { plus: 13 }), guest("x", "X", "")], [table("t1", 6), table("t2", 6), table("t3", 6)], [{ id: "s", table: "t1", guest: "x", n: 1 }]);
    const { add, after } = run(st);
    expect(after.wait).toEqual([]);
    for (const t of after.tables) expect(t.used).toBeLessThanOrEqual(t.seats);
    expect(add.every((a) => a.guest === "big")).toBe(true);
    expect(add.reduce((n, a) => n + a.n, 0)).toBe(14);
  });
  it("with too few seats, fills what there is and leaves the rest waiting", () => {
    const { after } = run(state([guest("a", "A", "", { plus: 4 }), guest("b", "B", "", { plus: 4 })], [table("t1", 7)]));
    expect(after.seated).toBe(7); expect(after.wait.reduce((n: number, w: Row) => n + w.left, 0)).toBe(3);
  });
  it("tells each guest their table, or tables", () => {
    const st = state([guest("a", "A", "", { plus: 3 })], [table("t1", 2, { name: "Stage" }), table("t2", 4, { name: "Two" })], [{ id: "s1", table: "t1", guest: "a", n: 2 }, { id: "s2", table: "t2", guest: "a", n: 2 }]);
    expect(api.tablesOf(st, fn)).toEqual({ a: "Stage and Two" });
  });
});

const perf = (id: string, who: string, extra: Row = {}): Row => ({ id, title: id, who, mins: 4, ord: +id.slice(1), ...extra });
describe("sangeet manager", () => {
  it("works out times from the order, and warns when someone dances twice in a row", () => {
    const P = api.sangeetPlan({ perfs: [perf("p2", "Tara & Riya", { mins: 5 }), perf("p1", "Riya, Kabir"), perf("p3", "Dev", { mins: "" })], sangeet: { start: "20:30", gap: 1 } });
    expect(P.rows.map((r: Row) => [r.p.id, r.at, r.twice])).toEqual([["p1", 1230, []], ["p2", 1235, ["riya"]], ["p3", 1241, []]]);
    expect(P.total).toBe(4 + 5 + 4 + 2);
    expect(api.sangeetPlan({ perfs: [perf("p1", "A")], sangeet: {} }).rows[0].at).toBeNull();
    expect(api.sangeetPlan({}).total).toBe(0);
  });
  it("runs past midnight without a broken time", () => {
    const st = { perfs: [perf("p1", "A", { mins: 30 }), perf("p2", "B")], sangeet: { start: "23:45", gap: 0 } };
    expect(api.sangeetText(st, "X")).toContain("12:15 am");
  });
  it("suggests an order without quick changes where one exists, keeping the first and last act", () => {
    const list = [perf("p1", "Riya"), perf("p2", "Riya, Tara"), perf("p3", "Tara"), perf("p4", "Dev"), perf("p5", "Karan"), perf("p6", "Zoya")];
    const out = api.sangeetSuggest(list) as Row[];
    expect(out.map((p) => p.id).sort()).toEqual(list.map((p) => p.id));
    expect([out[0].id, out[5].id]).toEqual(["p1", "p6"]);
    for (let i = 1; i < out.length; i++) expect(api.perfNames(out[i]).filter((n: string) => api.perfNames(out[i - 1]).includes(n))).toEqual([]);
  });
  it("only opens web links", () => {
    expect(api.safeUrl("https://x.in/a")).toBe("https://x.in/a");
    expect(api.safeUrl("javascript:alert(1)")).toBe("");
  });
});

describe("saving them", () => {
  it("the server keeps the new lists and timings, and a new planner starts without the samples", () => {
    const demo = JSON.parse(JSON.stringify(api.demoState()));
    const clean = cleanState(demo) as Row;
    for (const k of ["tables", "seats", "perfs", "rehears"]) { expect(api.COLLS).toContain(k); expect(clean[k].length).toBeGreaterThan(0); }
    expect(clean.sangeet).toMatchObject({ start: "20:30" });
    expect(demo.tables[0].fn).toBe(demo.functions.find((f: Row) => f.name === "Reception").id);
    const next = applyOps({}, [{ c: "tables", id: "t", r: { id: "t", seats: 8 } }, { k: "sangeet", v: { gap: 2 } }]) as Row;
    expect(next).toMatchObject({ tables: [{ id: "t", seats: 8 }], sangeet: { gap: 2 } });
    const fresh = api.freshState();
    expect([fresh.tables, fresh.seats, fresh.perfs, fresh.rehears].flat()).toEqual([]);
    expect(api.normalize({}).tables).toEqual([]); // a planner saved before this
  });
});
