import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Payload } from "payload";
import { PRODUCT_IMAGE_DIR, planLandingFixesRelease, rewordPlanFeatures } from "../lib/content/landingFixesRelease";
import { WORKOUT_SLUG } from "../lib/content/workoutProduct";

describe("2026-12 landing fixes release", () => {
  it("rewords only the old workout plan lines and keeps the rest", () => {
    const out = rewordPlanFeatures([{ id: "a", text: "Any of the 6 challenges" }, { id: "b", text: "Join friends' groups" }, { id: "c", text: "Unlimited challenges, 14 to 100 days" }]);
    expect(out).toEqual([
      { id: "a", text: "Any challenge, including festival specials" },
      { id: "b", text: "Join friends' groups" },
      { id: "c", text: "Unlimited challenges, 9 to 100 days" },
    ]);
    expect(rewordPlanFeatures([{ text: "Any of our 6 favourite challenges" }])).toBeNull(); // changed in the admin: kept
    expect(rewordPlanFeatures(undefined)).toBeNull();
  });

  it("ships the product images it uploads", () => {
    expect(existsSync(path.join(PRODUCT_IMAGE_DIR, `${WORKOUT_SLUG}-card.jpg`))).toBe(true);
    expect(existsSync(path.join(PRODUCT_IMAGE_DIR, `${WORKOUT_SLUG}-share.jpg`))).toBe(true);
  });

  it("keeps images that were already set in the admin", async () => {
    const writes: string[] = [];
    const payload = {
      find: async ({ collection }: { collection: string }) => ({
        docs: collection === "products" ? [{ id: "w", slug: WORKOUT_SLUG, cardImage: "m1", seo: { title: "T", image: "m2" } }] : [],
      }),
      update: async ({ collection, id }: { collection: string; id: string }) => { writes.push(`${collection}/${id}`); return {}; },
      create: async () => { writes.push("media"); return { id: "x" }; },
    } as unknown as Payload;
    const plan = await planLandingFixesRelease(payload);
    expect(plan.changes).toEqual([]);
    await plan.apply();
    expect(writes).toEqual([]);
  });

  it("sets a missing card image without losing the page's SEO title", async () => {
    const updates: Array<Record<string, unknown>> = [];
    const payload = {
      find: async ({ collection }: { collection: string }) => ({
        docs: collection === "products" ? [{ id: "w", slug: WORKOUT_SLUG, seo: { title: "My title" } }] : [],
      }),
      update: async ({ data }: { data: Record<string, unknown> }) => { updates.push(data); return {}; },
      create: async () => ({ id: "new" }),
    } as unknown as Payload;
    const plan = await planLandingFixesRelease(payload);
    expect(plan.changes).toHaveLength(2);
    const res = await plan.apply();
    expect(res.failed).toEqual([]);
    expect(updates[0]).toMatchObject({ cardImage: "new", seo: { title: "My title", image: "new" }, _status: "published" });
  });
});
