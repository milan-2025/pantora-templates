import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
import { fakePayload } from "./plannerFakePayload";
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));
import { guardOps, hiddenFor, hiddenParts, hideList, stripHidden, stripOps, type Op, type State } from "@/lib/planner/core";

const ST: State = {
  settings: { bride: "A", groom: "R" },
  totalBudget: 2500000,
  guests: [{ id: "g1", name: "Sharma ji" }],
  payments: [{ id: "p1", payee: "Caterer", amount: 100000 }],
  budgetLines: [{ id: "b1", line: "Venue" }],
  shagun: [{ id: "s1", name: "Mama ji", amount: 11000 }],
};
const P = { ownerEmail: "o@x.in", collaborators: [{ email: "mom@x.in", role: "editor", hide: "budget,payments,nonsense" }, { email: "dad@x.in", role: "viewer" }] };

describe("pages hidden from one person: rules", () => {
  it("reads the stored list and never hides anything from the owner or support", () => {
    expect(hideList("budget, payments,x")).toEqual(["budget", "payments"]);
    expect(hiddenFor(P, "Mom@x.in")).toEqual(["budget", "payments"]);
    expect(hiddenFor(P, "dad@x.in")).toEqual([]);
    expect(hiddenFor(P, "o@x.in")).toEqual([]);
    expect(hiddenFor(P, "support:abc")).toEqual([]);
  });
  it("leaves those pages out of what they load and of others' changes", () => {
    const h = hiddenParts(["budget", "payments"]);
    expect(Object.keys(stripHidden(ST, h)!).sort()).toEqual(["guests", "settings", "shagun"]);
    expect(ST.payments).toHaveLength(1); // the saved planner itself is untouched
    const ops: Op[] = [{ c: "payments", id: "p2", r: { id: "p2" } }, { c: "guests", id: "g2", r: { id: "g2" } }, { k: "totalBudget", v: 1 }, { k: "settings", v: {} }, { replace: ST }];
    const out = stripOps(ops, h);
    expect(out.map((o) => ("c" in o ? o.c : "k" in o ? o.k : "replace"))).toEqual(["guests", "settings", "replace"]);
    expect(Object.keys((out[2] as { replace: State }).replace)).not.toContain("payments");
  });
  it("refuses their changes to a hidden page, and a whole-planner replace keeps the hidden pages as they are", () => {
    const h = hiddenParts(["payments"]);
    expect(() => guardOps([{ c: "payments", id: "p1", r: null }], h, ST)).toThrow(/hidden/);
    expect(guardOps([{ c: "guests", id: "g1", r: null }], h, ST)).toHaveLength(1);
    const [r] = guardOps([{ replace: { guests: [], payments: [] } }], h, ST) as { replace: State }[];
    expect(r.replace).toEqual({ guests: [], payments: ST.payments });
    const [r2] = guardOps([{ replace: { guests: [], payments: [{ id: "x" }] } }], h, { guests: [] }) as { replace: State }[];
    expect(r2.replace).toEqual({ guests: [] }); // nothing saved there before: they can't add any
  });
});

describe("pages hidden from one person: through the server", () => {
  let server: typeof import("@/lib/planner/server");
  const clean = () => { for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k]; };
  beforeEach(async () => {
    clean();
    server = await import("@/lib/planner/server");
  });
  const planner = (id: string) => fakePayload.db.planners.find((d: { id: string }) => d.id === id);

  it("the owner hides pages in Sharing; the server enforces it on load, sync and save", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", ST);
    await server.addCollaborator(fakePayload, planner(p.id), "mom@x.in", "editor");
    const list = await server.setCollaboratorAccess(fakePayload, planner(p.id), "mom@x.in", { hide: ["payments", "shagun", "bogus"] });
    expect(list[0]).toMatchObject({ email: "mom@x.in", hide: ["payments", "shagun"] });
    expect(planner(p.id).collaborators[0].hide).toBe("payments,shagun");
    // Other settings keep the hidden pages
    await server.setCollaboratorAccess(fakePayload, planner(p.id), "mom@x.in", { photos: true });
    expect(planner(p.id).collaborators[0].hide).toBe("payments,shagun");

    const view = server.viewState(planner(p.id), "mom@x.in")!;
    expect(view.payments).toBeUndefined();
    expect(view.shagun).toBeUndefined();
    expect(view.guests).toHaveLength(1);
    expect(server.viewState(planner(p.id), "o@x.in")!.payments).toHaveLength(1);
    const m = await server.meta(fakePayload, planner(p.id), "editor", "mom@x.in");
    expect(m.hidden).toEqual(["payments", "shagun"]);
    expect(m.counts.payments).toBe(0);

    // Their own edits to a hidden page are refused; others go through
    await expect(server.savePlanner(fakePayload, p.id, "mom@x.in", "editor", [{ c: "payments", id: "p1", r: null }])).rejects.toThrow(/hidden/);
    const rev0 = planner(p.id).rev;
    await server.savePlanner(fakePayload, p.id, "mom@x.in", "editor", [{ c: "guests", id: "g2", r: { id: "g2", name: "Verma ji" } }]);
    // An import or restore by them can't wipe the hidden pages
    await server.savePlanner(fakePayload, p.id, "mom@x.in", "editor", [{ replace: { settings: { bride: "A" }, guests: [] } }]);
    expect(planner(p.id).state.payments).toEqual(ST.payments);
    expect(planner(p.id).state.guests).toEqual([]);

    // The owner's payment shows up in the owner's sync, not in theirs
    await server.savePlanner(fakePayload, p.id, "o@x.in", "owner", [{ c: "payments", id: "p9", r: { id: "p9", payee: "DJ", amount: 5000 } }]);
    const theirs = await server.changesSince(fakePayload, planner(p.id), rev0, "mom@x.in");
    const all = (theirs.changes ?? []).flatMap((c) => c.ops);
    expect(all.some((o) => "c" in o && o.c === "payments")).toBe(false);
    expect(all.some((o) => "replace" in o && "payments" in o.replace)).toBe(false);
    const owners = await server.changesSince(fakePayload, planner(p.id), rev0, "o@x.in");
    expect((owners.changes ?? []).flatMap((c) => c.ops).some((o) => "c" in o && o.c === "payments")).toBe(true);
  });
});
