/**
 * Content release "2026-12-workout-slug" (runs once on the live site, see autoPublish.ts): the Workout Challenge
 * product's admin slug "workout_challange" (typo) becomes "workout_challenge". Its public address stays
 * /workout-challenge-tracker; old checkout links (?product=workout_challange) keep working through
 * PRODUCT_SLUG_ALIASES, and the Meta Pixel keeps the old id (PIXEL_PRODUCT_IDS) so ad conversions don't split.
 *
 * The slug is changed in the stored document and its saved versions directly, so an unpublished draft is never
 * published by this change.
 */
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";

export const WORKOUT_SLUG_RELEASE_ID = "2026-12-workout-slug";
export const OLD_WORKOUT_SLUG = "workout_challange";
export const NEW_WORKOUT_SLUG = "workout_challenge";

type Model = { updateOne: (f: object, u: object) => Promise<unknown>; updateMany: (f: object, u: object) => Promise<unknown> };

export async function planWorkoutSlugRelease(payload: Payload): Promise<ContentPlan> {
  const find = (slug: string) => payload.find({ collection: "products", where: { slug: { equals: slug } }, limit: 1, depth: 0, draft: true, overrideAccess: true });
  const old = (await find(OLD_WORKOUT_SLUG)).docs[0];
  const taken = (await find(NEW_WORKOUT_SLUG)).totalDocs > 0;
  const changes: string[] = [];
  const notes: string[] = [];
  if (old && taken) notes.push(`Both "${OLD_WORKOUT_SLUG}" and "${NEW_WORKOUT_SLUG}" exist: nothing renamed.`);
  const run = old && !taken;
  if (run) changes.push(`Product "${old.name ?? old.id}": slug ${OLD_WORKOUT_SLUG} → ${NEW_WORKOUT_SLUG}`);
  return {
    changes,
    notes,
    apply: async () => {
      const result: ApplyResult = { done: [], failed: [] };
      if (!run) return result;
      try {
        const db = payload.db as unknown as { collections?: Record<string, Model>; versions?: Record<string, Model> };
        const main = db.collections?.products;
        if (main) {
          await main.updateOne({ slug: OLD_WORKOUT_SLUG }, { $set: { slug: NEW_WORKOUT_SLUG } });
          await db.versions?.products?.updateMany({ "version.slug": OLD_WORKOUT_SLUG }, { $set: { "version.slug": NEW_WORKOUT_SLUG } });
        } else {
          await payload.update({ collection: "products", id: old.id, data: { slug: NEW_WORKOUT_SLUG } as never, overrideAccess: true });
        }
        result.done.push("Workout product slug");
      } catch (err) {
        result.failed.push({ step: "Workout product slug", error: err instanceof Error ? err.message : String(err) });
      }
      return result;
    },
  };
}
