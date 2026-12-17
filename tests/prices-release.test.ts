import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => ({}) }));
import type { Payload } from "payload";
import { NEW_PRICES, fixTypos, planPricesRelease, trialFeatures } from "../lib/content/pricesRelease";
import { CRM_PRICES } from "../lib/crm/billing";
import { DEFAULT_PLANNER_PLANS } from "../lib/planner/server";

type Doc = Record<string, any>;

function site(over: { plans?: Doc[]; landing?: Doc; stays?: Doc[]; posts?: Doc[] } = {}) {
  const writes: Array<[string, Doc]> = [];
  const stays = over.stays ?? [];
  const docs: Record<string, Doc[]> = {
    "planner-plans": over.plans ?? [
      { id: "t", planId: "trial", isTrial: true, name: "Free trial", durationDays: 14, collaborators: 0, tagline: "Try everything for 14 days", features: [{ text: "All planner screens" }] },
      { id: "f", planId: "family", name: "Family", price: 2999 },
      { id: "g", planId: "grand", name: "Grand", price: 4999 },
    ],
    posts: over.posts ?? [],
  };
  const landing = over.landing ?? { bundlePrice: 2999, packPrice: 5999, testimonials: [{ name: "Rohit ", quote: "made the planning so seamless , must try atleast once. Best planner.highly recommended" }] };
  const payload = {
    db: { connection: { db: { collection: () => ({
      find: () => ({ project: () => ({ toArray: async () => stays.filter((s) => /CHinar/.test(s.title)) }) }),
      updateOne: async (f: Doc, u: Doc) => { writes.push([`stay/${f._id}`, u.$set]); },
    }) } } },
    find: async ({ collection }: { collection: string }) => ({ docs: docs[collection] ?? [] }),
    update: async ({ collection, id, data }: Doc) => { writes.push([`${collection}/${id}`, data]); return {}; },
    findGlobal: async () => landing,
    updateGlobal: async ({ data }: Doc) => { writes.push(["planner-landing", data]); return {}; },
  } as unknown as Payload;
  return { payload, writes };
}

describe("plans and prices release", () => {
  it("gives the trial 31 days and 3 family members, and sets the new Family, bundle and pack prices", async () => {
    const s = site();
    const plan = await planPricesRelease(s.payload);
    await plan.apply();
    const w = Object.fromEntries(s.writes);
    expect(w["planner-plans/t"]).toMatchObject({ durationDays: 31, collaborators: 3, tagline: "Try everything for 31 days" });
    expect(w["planner-plans/t"].features.at(-1).text).toMatch(/3 family members/);
    expect(w["planner-plans/f"]).toEqual({ price: 1999 });
    expect(w["planner-plans/g"]).toBeUndefined();
    expect(w["planner-landing"]).toMatchObject({ bundlePrice: 2499, packPrice: 4499 });
    expect(w["planner-landing"].testimonials[0]).toEqual({ name: "Rohit", quote: "made the planning so seamless, must try at least once. Best planner. Highly recommended" });
  });

  it("keeps prices changed in the admin since", async () => {
    const s = site({ plans: [{ id: "f", planId: "family", name: "Family", price: 2499 }], landing: { bundlePrice: 2799, packPrice: 4999, testimonials: [] } });
    const plan = await planPricesRelease(s.payload);
    expect(plan.changes).toEqual([]);
  });

  it("fixes the Stays listing title and the CRM blog price", async () => {
    const content = { root: { children: [{ text: "from ₹249 a month for the whole company" }] } };
    const s = site({ stays: [{ _id: "p2", title: "3 BHK Cinema Suite in CHinar Homes" }], posts: [{ id: "b", slug: "does-your-business-need-a-crm", content }] });
    await (await planPricesRelease(s.payload)).apply();
    const w = Object.fromEntries(s.writes);
    expect(w["stay/p2"]).toEqual({ title: "3 BHK Cinema Suite in Chinar Homes" });
    expect(JSON.stringify(w["posts/b"].content)).toContain("from ₹499 a month");
  });

  it("matches the defaults in code", () => {
    expect(trialFeatures([{ text: "Invite family" }], 3)).toBeNull();
    expect(fixTypos("ok")).toBe("ok");
    const trial = DEFAULT_PLANNER_PLANS.find((p) => p.isTrial)!;
    // The release set 3 family members; the live admin has since set 2, and the starting plan follows the admin.
    expect([trial.durationDays, trial.collaborators]).toEqual([NEW_PRICES.trialDays, 2]);
    expect(DEFAULT_PLANNER_PLANS.find((p) => p.planId === "family")!.price).toBe(NEW_PRICES.family);
    expect([CRM_PRICES.starter.perMonth, CRM_PRICES.growth.perMonth]).toEqual([499, 999]);
  });
});
