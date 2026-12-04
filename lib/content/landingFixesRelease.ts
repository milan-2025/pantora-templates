/**
 * Content release "2026-12-landing-fixes" (runs once on the live site, see autoPublish.ts):
 *  1. gives the Workout Challenge Tracker a card image (homepage and category pages showed an empty tile)
 *     and a share image, from content/product-cards/ (drawn by scripts/make-product-images.mjs).
 *     An image already set in the admin is kept.
 *  2. corrects two workout plan lines: "Any of the 6 challenges" (the app has nine, three of them festival and
 *     wedding specials, and the free challenge can be any of them) and "14 to 100 days" (Navratri is 9 days).
 *     Wording changed in the admin is kept.
 * Images are uploaded to Images & videos once (found again by their alt text, so a retry never uploads twice).
 */
import { existsSync } from "node:fs";
import path from "node:path";
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";
import { WORKOUT_SLUG } from "./workoutProduct";

export const LANDING_FIXES_RELEASE_ID = "2026-12-landing-fixes";
export const PRODUCT_IMAGE_DIR = path.join(process.cwd(), "content/product-cards");

/** Old plan wording → the corrected line. Only lines still reading exactly the old text are changed. */
export const PLAN_REWORDING: Array<[RegExp, string]> = [
  [/^any of the (6|six) challenges\.?$/i, "Any challenge, including festival specials"],
  [/^unlimited challenges, 14 to 100 days\.?$/i, "Unlimited challenges, 9 to 100 days"],
];

type Feature = { id?: string; text?: string | null };

const reword = (text: string) => PLAN_REWORDING.find(([re]) => re.test(text.trim()))?.[1];

/** A plan's features with old lines reworded, or null when there is nothing to change. */
export function rewordPlanFeatures(features: Feature[] | null | undefined): Feature[] | null {
  const list = features ?? [];
  if (!list.some((f) => reword(f.text ?? ""))) return null;
  return list.map((f) => ({ ...f, text: reword(f.text ?? "") ?? f.text }));
}

async function mediaFor(payload: Payload, alt: string, file: string): Promise<string | number> {
  const found = await payload.find({ collection: "media", where: { alt: { equals: alt } }, limit: 1, depth: 0 });
  if (found.docs[0]) return found.docs[0].id;
  const doc = await payload.create({ collection: "media", data: { alt } as never, filePath: file });
  return doc.id;
}

export async function planLandingFixesRelease(payload: Payload): Promise<ContentPlan> {
  const changes: string[] = [];
  const notes: string[] = [];
  const todo: Array<{ step: string; run: () => Promise<unknown> }> = [];

  // 1. Workout Challenge Tracker images.
  const card = path.join(PRODUCT_IMAGE_DIR, `${WORKOUT_SLUG}-card.jpg`);
  const share = path.join(PRODUCT_IMAGE_DIR, `${WORKOUT_SLUG}-share.jpg`);
  const workout = (await payload.find({ collection: "products", where: { slug: { equals: WORKOUT_SLUG } }, limit: 1, depth: 0, draft: true })).docs[0] as
    | { id: string | number; cardImage?: unknown; seo?: { title?: string | null; description?: string | null; image?: unknown } | null }
    | undefined;
  if (!workout) {
    notes.push(`No product with the slug '${WORKOUT_SLUG}'; skipped its images.`);
  } else if (!existsSync(card) || !existsSync(share)) {
    notes.push(`Product images not found in ${PRODUCT_IMAGE_DIR}; the Workout Challenge Tracker keeps its current images.`);
  } else {
    const needCard = !workout.cardImage;
    const needShare = !workout.seo?.image;
    if (needCard) changes.push("Workout Challenge Tracker: card image");
    if (needShare) changes.push("Workout Challenge Tracker: share image");
    if (needCard || needShare) {
      todo.push({
        step: "Workout Challenge Tracker images",
        run: async () => {
          const data: Record<string, unknown> = { _status: "published" };
          if (needCard) data.cardImage = await mediaFor(payload, "Workout Challenge Tracker for Excel and Google Sheets: daily tracker and streak dashboard", card);
          if (needShare) data.seo = { ...(workout.seo ?? {}), image: await mediaFor(payload, "Workout Challenge Tracker share image", share) };
          return payload.update({ collection: "products", id: workout.id, data: data as never });
        },
      });
    }
  }

  // 2. Workout plan wording.
  const plans = (await payload.find({ collection: "workout-plans" as never, limit: 50, depth: 0, overrideAccess: true })).docs as unknown as Array<{ id: string | number; name?: string; features?: Feature[] }>;
  for (const p of plans) {
    const features = rewordPlanFeatures(p.features);
    if (!features) continue;
    changes.push(`Workout plan "${p.name ?? p.id}": corrected challenge wording`);
    todo.push({
      step: `Workout plan "${p.name ?? p.id}" wording`,
      run: () => payload.update({ collection: "workout-plans" as never, id: p.id, data: { features } as never, overrideAccess: true }),
    });
  }

  return {
    changes,
    notes,
    apply: async () => {
      const result: ApplyResult = { done: [], failed: [] };
      for (const t of todo) {
        try { await t.run(); result.done.push(t.step); }
        catch (err) { result.failed.push({ step: t.step, error: err instanceof Error ? err.message : String(err) }); }
      }
      return result;
    },
  };
}
