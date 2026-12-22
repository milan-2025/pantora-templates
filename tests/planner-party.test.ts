import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { counts, heads as serverHeads, overLimit } from "@/lib/planner/core";
import { newGuestOps, replyOps } from "@/lib/invitePlannerCore";

// The planner app is plain browser JS: its core file runs on its own here.
type Row = Record<string, unknown>;
const ctx: Record<string, unknown> = { window: {}, document: {}, localStorage: { getItem: () => null, setItem: () => {} }, CLOUD: { on: false } };
vm.createContext(ctx);
vm.runInContext(readFileSync("planner-app/core.js", "utf8") + ";this.api = { heads, partyAnswer, compute: s => { S = s; return compute(); } };", ctx);
const api = ctx.api as { heads: (g: Row) => number; partyAnswer: (g: Row, v: string) => void; compute: (s: Row) => Record<string, never> & Row };

const state = (guests: Row[]): Row => ({
  settings: { date: "2027-02-10", start: "2026-12-01" }, lists: {}, totalBudget: 0,
  cat: { share: 0.7, childPct: 0.5, buffer: 0, perFn: { Wedding: { meal: "Dinner", cost: 100 } } },
  functions: [{ id: "f1", name: "Wedding", active: "Yes", date: "2027-02-10" }, { id: "f2", name: "Sangeet", active: "Yes", date: "2027-02-09" }],
  guests, hotels: [{ id: "h", hotel: "Taj", type: "Double", rooms: 10, pax: 2, rate: 1000 }], vehicles: [], transAlloc: [],
  roomAlloc: [{ id: "a", group: "Rakesh", hotelType: "Taj - Double", rooms: 2, in: "2027-02-09", out: "2027-02-11" }],
  budgetCats: [], budgetLines: [], vendors: [], payments: [], tasks: [], rituals: [], runsheet: [], shagun: [], milni: [], shopping: [], people: [], team: [],
});
const rakesh = (): Row => ({ id: "g1", name: "Rakesh", group: "", age: "Adult", rsvp: "Pending", invited: "Yes", stay: "Yes", transport: "Yes", plus: 4, fn: { Wedding: "Y", Sangeet: "N" } });

describe("a family in one row (head +N)", () => {
  it("counts the head and everyone with them, whatever is typed", () => {
    const cases: [unknown, number][] = [[undefined, 1], ["", 1], [0, 1], [-3, 1], [4, 5], ["+4", 5], ["x", 1], [2.9, 3], [900, 50]];
    for (const [plus, n] of cases) { expect(api.heads({ plus })).toBe(n); expect(serverHeads({ plus })).toBe(n); }
  });
  it("one answer covers every function they are invited to, and nothing else", () => {
    const g = rakesh();
    api.partyAnswer(g, "C");
    expect(g).toMatchObject({ rsvp: "Confirmed", fn: { Wedding: "C", Sangeet: "C" } });
    api.partyAnswer(g, "N");
    expect(g).toMatchObject({ rsvp: "Declined", fn: { Wedding: "N", Sangeet: "N" } });
    const none: Row = { name: "A", fn: {} }; api.partyAnswer(none, "C");
    expect(none).toMatchObject({ rsvp: "Confirmed", fn: {} });
  });
  it("feeds guests, RSVPs, plates, beds and seats; invitations stay one per row", () => {
    const g = rakesh(); api.partyAnswer(g, "C");
    const o = api.compute(state([g, { id: "g2", name: "Priya", rsvp: "Pending", fn: {} }])) as Row;
    expect(o).toMatchObject({ nGuests: 6, conf: 5, await: 1, nInvites: 2, sent: 1, stayNeedN: 5, trNeedN: 5 });
    expect((o.fns as Row[])[0]).toMatchObject({ inv: 5, conf: 5, plates: 5, food: 500 });
    expect((o.roomCalc as Record<string, Row>).a).toMatchObject({ need: 5, cap: 4, status: "Needs more beds" });
  });
  it("counts people towards the plan's guest limit", () => {
    const one = { guests: [{ id: "g1", name: "Rakesh", plus: 2 }] }, two = { guests: [{ id: "g1", name: "Rakesh", plus: 4 }] };
    expect(counts(two as never).guests).toBe(5);
    expect(overLimit(one as never, two as never, { guests: 4 } as never)).toMatchObject({ key: "guests", count: 5 });
    expect(overLimit(two as never, one as never, { guests: 2 } as never)).toBeNull(); // trimming is always allowed
  });
  it("matches invite replies against the party's size", () => {
    const ps = state([rakesh()]);
    expect(replyOps(ps, "Rakesh", { name: "Rakesh", guests: 5, events: "Wedding" })!.check).toBeNull();
    expect(replyOps(ps, "Rakesh", { name: "Rakesh", guests: 3, events: "Wedding" })!.check).toEqual({ said: 3, listed: 5 });
    const added = newGuestOps(ps, { name: "Verma", guests: 4, events: "Wedding" }, "n1").ops[0].r;
    expect(added).toMatchObject({ name: "Verma", plus: 3 }); expect(serverHeads(added)).toBe(4);
    expect(newGuestOps(ps, { name: "Verma", guests: 1, events: "Wedding" }, "n2").ops[0].r.plus).toBeUndefined();
  });
});
