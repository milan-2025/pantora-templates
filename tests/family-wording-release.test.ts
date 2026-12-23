import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => ({}) }));
import type { Payload } from "payload";
import { familyWording, planFamilyWordingRelease } from "../lib/content/familyWordingRelease";
import { DEFAULT_PLANNER_PLANS } from "../lib/planner/server";

type Doc = Record<string, any>;

function site(plans: Doc[]) {
  const writes: Doc[] = [];
  const payload = {
    find: async () => ({ docs: plans }),
    update: async ({ id, data }: Doc) => { writes.push({ id, ...data }); return {}; },
  } as unknown as Payload;
  return { payload, writes };
}

describe("family wording release", () => {
  it("rewords the family line with each plan's own number and leaves the rest alone", async () => {
    const s = site([
      { id: "t", name: "Free trial", features: [{ id: "a", text: "Up to 100 guests" }, { id: "b", text: "Invite 2 family members to plan with you" }] },
      { id: "f", name: "Family", features: [{ id: "c", text: "Invite 3 family members to plan with you" }, { id: "d", text: "Valid for 1 year" }] },
      { id: "g", name: "Grand", features: [{ id: "e", text: "Invite 10 family members or your planner" }] },
    ]);
    const res = await (await planFamilyWordingRelease(s.payload)).apply();
    expect(res.failed).toEqual([]);
    expect(s.writes).toEqual([
      { id: "t", features: [{ id: "a", text: "Up to 100 guests" }, { id: "b", text: "You + 2 family members" }] },
      { id: "f", features: [{ id: "c", text: "You + 3 family members" }, { id: "d", text: "Valid for 1 year" }] },
      { id: "g", features: [{ id: "e", text: "You + 10 family members or your planner" }] },
    ]);
  });

  it("finishes Grand on a site where Family and the trial are already reworded", async () => {
    const s = site([
      { id: "f", name: "Family", features: [{ text: "You + 3 family members" }] },
      { id: "g", name: "Grand", features: [{ text: "Invite 10 family members or your planner" }] },
    ]);
    await (await planFamilyWordingRelease(s.payload)).apply();
    expect(s.writes).toEqual([{ id: "g", features: [{ text: "You + 10 family members or your planner" }] }]);
  });

  it("keeps wording changed in the admin, and plans without features", async () => {
    const s = site([{ id: "f", name: "Family", features: [{ text: "Plan with 3 of your family" }] }, { id: "x", name: "New" }]);
    expect((await planFamilyWordingRelease(s.payload)).changes).toEqual([]);
  });

  it("matches the defaults in code", () => {
    const family = DEFAULT_PLANNER_PLANS.find((p) => p.planId === "family")!;
    expect(family.features.map((f) => f.text)).toContain(`You + ${family.collaborators} family members`);
    for (const p of DEFAULT_PLANNER_PLANS) for (const f of p.features) expect(familyWording(f.text)).toBe(f.text);
  });
});
