import { describe, expect, it, vi } from "vitest";
import { planWorkoutSlugRelease } from "@/lib/content/workoutSlugRelease";

const site = (slugs: string[]) => {
  const products = slugs.map((slug, i) => ({ id: `p${i}`, slug, name: "Workout Challenge Tracker" }));
  const updateOne = vi.fn(async (f: { slug: string }, u: { $set: { slug: string } }) => { const p = products.find((x) => x.slug === f.slug); if (p) p.slug = u.$set.slug; });
  const updateMany = vi.fn(async () => ({}));
  const payload = {
    find: async ({ where }: { where: { slug: { equals: string } } }) => { const docs = products.filter((p) => p.slug === where.slug.equals); return { docs, totalDocs: docs.length }; },
    db: { collections: { products: { updateOne, updateMany } }, versions: { products: { updateOne, updateMany } } },
  };
  return { products, payload: payload as never, updateOne, updateMany };
};

describe("workout slug release", () => {
  it("renames the typo in the stored product and its versions, without publishing drafts", async () => {
    const s = site(["workout_challange", "wedding_planner_sheet"]);
    const plan = await planWorkoutSlugRelease(s.payload);
    expect(plan.changes).toHaveLength(1);
    expect(await plan.apply()).toEqual({ done: ["Workout product slug"], failed: [] });
    expect(s.products.map((p) => p.slug)).toEqual(["workout_challenge", "wedding_planner_sheet"]);
    expect(s.updateMany).toHaveBeenCalledWith({ "version.slug": "workout_challange" }, { $set: { "version.slug": "workout_challenge" } });
  });
  it("does nothing when already renamed, or when both spellings exist", async () => {
    expect((await planWorkoutSlugRelease(site(["workout_challenge"]).payload)).changes).toEqual([]);
    const both = await planWorkoutSlugRelease(site(["workout_challange", "workout_challenge"]).payload);
    expect(both.changes).toEqual([]);
    expect(both.notes[0]).toMatch(/nothing renamed/);
  });
});
