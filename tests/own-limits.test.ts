import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakePayload } from "./plannerFakePayload";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
let admin: unknown = null;
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => Object.assign(Object.create(fakePayload), { auth: async () => ({ user: admin }) }) }));
import { limitFor, outgrown } from "@/lib/ownLimits";
import { keepOwnLimits, ownLimitField } from "@/lib/cms/ownLimitField";
import { Planners, keepCouplesEdits } from "@/collections/Planners";
import { ALL_LIMIT_KEYS, LIMIT_KEYS, ownLimitsOf, planLimits, type Op } from "@/lib/planner/core";
import * as server from "@/lib/planner/server";
import { DEFAULT_PRO, proAccess } from "@/lib/planner/proCore";
import { effectivePlan } from "@/lib/guestApp/core";
import { DEFAULT_GUEST_APP_CONFIG } from "@/lib/guestApp/plans";
import { checkRoom, cleanUpload } from "@/lib/photos/core";
import { getPhotoPlans, planFor } from "@/lib/photos/plans";
import { markPhotosPaid } from "@/lib/photos/server";
import { GET } from "@/app/api/planner/admin-limits/route";

const P = fakePayload as any;
const guests = (n: number, from = 0): Op[] => Array.from({ length: n }, (_, i) => ({ c: "guests", id: `n${from + i}`, r: { id: `n${from + i}`, name: `Guest ${from + i}` } }));
const doc = (id: string) => P.findByID({ collection: "planners", id });
const set = (id: string, data: object) => P.update({ collection: "planners", id, data });
const plan = async (code: string) => (await server.getPlans(P)).find((p) => p.planId === code)!;
const add = (id: string, ops: Op[]) => server.savePlanner(P, id, "o@x.in", "owner", ops);

beforeEach(() => { for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k]; P.globals = {}; admin = null; });

describe("the rule", () => {
  it("empty = the plan's limit, a number wins either way, -1 = no limit", () => {
    expect(limitFor(null, 500)).toBe(500);
    expect(limitFor(undefined, null)).toBeNull();
    expect(limitFor(800, 500)).toBe(800);
    expect(limitFor(100, 500)).toBe(100);
    expect(limitFor(100, null)).toBe(100);
    expect(limitFor(0, 3)).toBe(0);
    expect(limitFor(-1, 500)).toBeNull();
  });
  it("a planner with none of its own gets exactly its plan's, for every limit", () => {
    const p = { collaborators: 3, limits: { guests: 500, vendors: null } };
    for (const own of [null, undefined, {}, { guests: null, collaborators: null }]) {
      const l = planLimits(p, own);
      expect(l.limits.guests).toBe(500);
      expect(LIMIT_KEYS.filter((k) => l.limits[k] != null)).toEqual(["guests"]);
      expect(l).toMatchObject({ collaborators: 3, held: [] });
    }
  });
  it("every limit can be raised, lowered and lifted", () => {
    const full = { collaborators: 3, limits: Object.fromEntries(LIMIT_KEYS.map((k) => [k, 10])) };
    const all = (v: number) => planLimits(full, Object.fromEntries(ALL_LIMIT_KEYS.map((k) => [k, v])));
    for (const [v, want] of [[50, 50], [1, 1], [-1, null]] as const) {
      const l = all(v);
      expect(LIMIT_KEYS.every((k) => l.limits[k] === want)).toBe(true);
      expect(l.collaborators).toBe(want);
    }
    expect(all(1).held).toHaveLength(ALL_LIMIT_KEYS.length);
    expect(all(50).held).toEqual([]);
  });
  it("only an extra that a new plan beats is cleared on payment", () => {
    const own = { guests: 800, vendors: 5, tasks: -1, hotels: 90, shagun: null };
    expect(outgrown(own, { guests: 500, vendors: 25, tasks: 10, hotels: 5, shagun: 5 }, { guests: null, vendors: null, tasks: null, hotels: 60, shagun: null })).toEqual({ guests: null });
  });
});

describe("in the planner", () => {
  it("guests: raised, lowered under what they have (nothing lost, still editable) and lifted", async () => {
    const { id } = await server.createPlanner(P, "o@x.in", {});
    await expect(add(id, guests(31))).rejects.toMatchObject({ status: 402, message: "Your Free trial plan allows 30 guests. Upgrade to add more." });
    await set(id, { ownGuests: 40 });
    await add(id, guests(40));
    await expect(add(id, guests(1, 40))).rejects.toMatchObject({ status: 402, message: "Your planner allows 40 guests. Upgrade to add more." });

    await set(id, { ownGuests: 10 });
    expect((await doc(id)).state.guests).toHaveLength(40);
    await add(id, [{ c: "guests", id: "n0", r: { id: "n0", name: "Renamed" } }]);
    await add(id, [{ c: "guests", id: "n39", r: null }]);
    await expect(add(id, guests(1, 40))).rejects.toMatchObject({ message: "Your planner is set up for 10 guests. Contact us to add more.", extra: { reason: "limit", held: true } });
    const m = await server.meta(P, await doc(id), "owner", "o@x.in");
    expect(m).toMatchObject({ limits: { guests: 10, vendors: 25 }, held: ["guests"], own: ["guests"], counts: { guests: 39 } });

    await set(id, { ownGuests: -1 });
    await add(id, guests(500, 100));
    expect((await server.meta(P, await doc(id), "owner", "o@x.in")).limits.guests).toBeNull();
    await set(id, { ownGuests: null });
    expect((await server.meta(P, await doc(id), "owner", "o@x.in")).limits.guests).toBe(30);
  });
  it("family members: raised, lowered under those already in, and lifted", async () => {
    const { id } = await server.createPlanner(P, "o@x.in", {});
    const invite = async (e: string) => server.addCollaborator(P, await doc(id), e, "editor");
    await invite("a@x.in"); await invite("b@x.in");
    await expect(invite("c@x.in")).rejects.toMatchObject({ status: 402 });
    await set(id, { ownCollaborators: 3 });
    await invite("c@x.in");
    await set(id, { ownCollaborators: 1 });
    await expect(invite("d@x.in")).rejects.toMatchObject({ message: "Your planner is set up for 1 family member. Contact us to add more.", extra: { held: true } });
    expect((await doc(id)).collaborators).toHaveLength(3);
    expect(server.roleFor(await doc(id), "c@x.in")).toBe("editor");
    await set(id, { ownCollaborators: -1 });
    for (const e of ["d", "e", "f", "g"]) await invite(`${e}@x.in`);
    expect((await server.meta(P, await doc(id), "owner", "o@x.in")).plan.collaborators).toBeNull();
  });
  it("a customer or family member can't set them: not by saving, not as an unknown setting", async () => {
    const { id } = await server.createPlanner(P, "o@x.in", {});
    await expect(add(id, [{ k: "ownLimits", v: { guests: -1 } } as never])).rejects.toMatchObject({ status: 400 });
    await add(id, [{ replace: { guests: [], ownLimits: { guests: -1 } } as never }]);
    const d = await doc(id);
    expect(ownLimitsOf(d)).toEqual({});
    expect(d.state.ownLimits).toBeUndefined();
  });
  it("stay through saves and payments; an extra the new plan beats makes way for it", async () => {
    const { id } = await server.createPlanner(P, "o@x.in", {}), fam = await plan("family"), grand = await plan("grand");
    await set(id, { ownGuests: 60, ownVendors: 5, ownTasks: -1 });
    await add(id, guests(3));
    expect(ownLimitsOf(await doc(id))).toEqual({ guests: 60, vendors: 5, tasks: -1 });
    const pay = async (order: string, to: string) => { await set(id, { orderId: order, orderPlan: to, orderAmount: 1, orderPaid: false }); await server.markPlannerPaid(P, order); return ownLimitsOf(await doc(id)); };
    // Trial gave 30, we gave 60, Family gives 500: they get the 500 they paid for. The rest stays.
    expect(await pay("o1", fam.id)).toEqual({ vendors: 5, tasks: -1 });
    await set(id, { ownGuests: 800 });
    expect(await pay("o2", fam.id)).toEqual({ guests: 800, vendors: 5, tasks: -1 }); // renewing the same plan
    expect(await pay("o3", grand.id)).toEqual({ vendors: 5, tasks: -1 });
    expect((await server.meta(P, await doc(id), "owner", "o@x.in")).limits.guests).toBeNull();
  });
});

describe("in /admin", () => {
  const hook = (h: unknown, a: object) => (h as (a: unknown) => Record<string, unknown>)({ operation: "update", req: {}, context: {}, ...a });
  it("only an admin's save writes them, and an admin's save never writes the couple's own data", () => {
    const keep = keepOwnLimits("ownLimits"), user = { id: "a" };
    expect(hook(keep, { data: { ownLimits: { guests: 1 }, rev: 2 } })).toEqual({ rev: 2 });
    expect(hook(keep, { data: { ownLimits: { guests: 1 } }, context: { ownLimits: true } })).toEqual({ ownLimits: { guests: 1 } });
    expect(hook(keep, { data: { ownLimits: { guests: 1 } }, req: { user } })).toEqual({ ownLimits: { guests: 1 } });
    const form = { state: { guests: [] }, rev: 4, names: "Old", guestCount: 0, lastActivityAt: "x", ownLimits: { guests: 9 }, adminNote: "n" };
    expect(hook(keepCouplesEdits, { data: { ...form }, req: { user } })).toEqual({ ownLimits: { guests: 9 }, adminNote: "n" });
    expect(hook(keepCouplesEdits, { data: { ...form } })).toEqual(form);
    expect(Planners.hooks!.beforeChange).toContain(keepCouplesEdits);
  });
  it("takes whole numbers from 0, or no limit", () => {
    const check = ownLimitField({ name: "x", label: "X", kind: "planner", lower: "" }).validate as unknown as (v: unknown) => unknown;
    for (const ok of [null, undefined, 0, 800, -1]) expect(check(ok)).toBe(true);
    for (const bad of [-2, 1.5]) expect(check(bad)).not.toBe(true);
  });
  it("shows what each plan gives and what is used, to admins only", async () => {
    const { id } = await server.createPlanner(P, "o@x.in", {}), trial = await plan("trial");
    await add(id, guests(4));
    const ask = (q: string) => GET(new Request(`http://x/api/planner/admin-limits?${q}`), { params: Promise.resolve({}) });
    expect((await ask(`kind=planner&id=${id}`)).status).toBe(401);
    admin = { id: "a" };
    const r = await (await ask(`kind=planner&id=${id}`)).json();
    expect(r.plans[trial.id]).toMatchObject({ name: "Free trial", limits: { guests: 30, collaborators: 2, tasks: null } });
    expect(r.used).toMatchObject({ guests: 4, collaborators: 0 });
    for (const k of ["guestapp", "gallery", "studio"]) expect((await ask(`kind=${k}&id=`)).status).toBe(200);
    expect((await ask("kind=constructor&id=1")).status).toBe(400);
  });
});

describe("the planner's other apps", () => {
  it("guest app families", () => {
    const cfg = DEFAULT_GUEST_APP_CONFIG;
    expect(effectivePlan(cfg, { plan: "classic" }).families).toBe(120);
    expect(effectivePlan(cfg, { plan: "classic", ownFamilies: null }).families).toBe(120);
    expect(effectivePlan(cfg, { plan: "classic", ownFamilies: 200 }).families).toBe(200);
    expect(effectivePlan(cfg, { plan: "classic", ownFamilies: -1 }).families).toBe(0); // 0 = no limit there
  });
  it("Planner Pro weddings and team", () => {
    const s = { status: "paid", plan: "solo", expiresAt: new Date(Date.now() + 864e5).toISOString() };
    expect(proAccess(s, DEFAULT_PRO)).toMatchObject({ weddings: 8, team: 1, held: { weddings: false, team: false } });
    expect(proAccess({ ...s, ownWeddings: 3, ownTeam: -1 }, DEFAULT_PRO)).toMatchObject({ weddings: 3, team: Infinity, held: { weddings: true, team: false } });
  });
  it("photo gallery room", async () => {
    const cfg = await getPhotoPlans(P), one = { kind: "photo", t: 1 } as never, video = { kind: "video", t: 1, v: 5, type: "video/mp4" };
    expect(() => checkRoom(planFor(cfg, { plan: "free" }), { photos: 300, videoBytes: 0 }, [one])).toThrow(/Upgrade/);
    expect(() => checkRoom(planFor(cfg, { plan: "free", ownMaxPhotos: 301 }), { photos: 300, videoBytes: 0 }, [one])).not.toThrow();
    expect(() => checkRoom(planFor(cfg, { plan: "free", ownMaxPhotos: -1 }), { photos: 1e6, videoBytes: 0 }, [one])).not.toThrow();
    expect(() => checkRoom(planFor(cfg, { plan: "free", ownMaxPhotos: 50 }), { photos: 60, videoBytes: 0 }, [one])).toThrow(/Contact us/);
    expect(() => cleanUpload(video, planFor(cfg, { plan: "free" }), ["main"])).toThrow(/Premium and Royal/);
    expect(() => cleanUpload(video, planFor(cfg, { plan: "free", ownVideoGb: 1.5 }), ["main"])).not.toThrow();
  });
  it("a gallery's extra makes way for a bigger plan they pay for, and a smaller one stays", async () => {
    const make = (own: object) => P.create({ collection: "photo-galleries", data: { slug: "a-b", names: "A & B", plan: "free", orderId: "g1", orderPlan: "basic", contactEmail: "o@x.in", ...own } });
    const g = await make({ ownMaxPhotos: 500, ownVideoGb: 2 });
    await markPhotosPaid(P, "g1");
    expect(await P.findByID({ collection: "photo-galleries", id: g.id })).toMatchObject({ plan: "basic", ownMaxPhotos: null, ownVideoGb: 2 });
  });
});
