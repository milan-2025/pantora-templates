/**
 * Content release "2026-12-workout-free-months" (runs once on the live site, see autoPublish.ts). Pandora Workout
 * no longer offers pledges or money back; showing up all year earns free months instead.
 *  1. Running pledges are marked "Won: refund it" with a note, so every pledged rupee is refunded; unpaid ones
 *     are cancelled.
 *  2. Plan lines "Money-back promise" become "Free months for showing up".
 *  3. The settings' terms that promised refunds are replaced (levels keep their days and free months).
 *  4. The blog post that mentioned the money-back promise says free months.
 */
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";
import { FREE_MONTHS_TERMS, PLEDGE_STOPPED_NOTE } from "@/lib/workout/core";

export const WORKOUT_FREE_MONTHS_RELEASE_ID = "2026-12-workout-free-months";
export const HABIT_POST_SLUG = "how-to-build-an-exercise-habit";
export const OLD_POST_LINE = "It also offers a money-back promise for people who log their workouts all year, which is a strong reason not to quit.";
export const NEW_POST_LINE = "Log your workouts all year and it adds free months to your plan, which is a strong reason not to quit.";

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Feature = { id?: string; text?: string | null };

/** A plan's features with the money-back line reworded, or null when there is none. */
export function freeMonthFeatures(features: Feature[] | null | undefined): Feature[] | null {
  const list = features ?? [];
  if (!list.some((f) => /money.?back/i.test(f.text ?? ""))) return null;
  return list.map((f) => (/money.?back/i.test(f.text ?? "") ? { ...f, text: "Free months for showing up" } : f));
}

export async function planWorkoutFreeMonthsRelease(payload: Payload): Promise<ContentPlan> {
  const changes: string[] = [];
  const todo: Array<{ step: string; run: () => Promise<unknown> }> = [];

  // 1. Pledges.
  const pledges = (await payload.find({ collection: "workout-pledges" as never, where: { status: { in: ["active", "pending"] } } as never, limit: 1000, depth: 0, overrideAccess: true })).docs as unknown as Doc[];
  for (const d of pledges) {
    const paid = d.status === "active";
    changes.push(`Pledge ${d.email} ₹${d.amount}: ${paid ? "marked for a refund" : "cancelled (never paid)"}`);
    todo.push({
      step: `Pledge ${d.id}`,
      run: () => payload.update({ collection: "workout-pledges" as never, id: d.id, data: (paid ? { status: "won", adminNote: PLEDGE_STOPPED_NOTE } : { status: "cancelled" }) as never, overrideAccess: true }),
    });
  }

  // 2. Plan lines.
  const plans = (await payload.find({ collection: "workout-plans" as never, limit: 50, depth: 0, overrideAccess: true })).docs as unknown as Doc[];
  for (const p of plans) {
    const features = freeMonthFeatures(p.features);
    if (!features) continue;
    changes.push(`Workout plan "${p.name ?? p.id}": money-back line → free months`);
    todo.push({ step: `Workout plan "${p.name ?? p.id}"`, run: () => payload.update({ collection: "workout-plans" as never, id: p.id, data: { features } as never, overrideAccess: true }) });
  }

  // 3. Settings terms and levels (levels with no free months are dropped: they only paid money back).
  const g = ((await payload.findGlobal({ slug: "workout-settings" as never, depth: 0, overrideAccess: true }).catch(() => null)) ?? {}) as Doc;
  const gData: Doc = {};
  if (/refund/i.test(String(g.moneyBackTerms ?? ""))) gData.moneyBackTerms = FREE_MONTHS_TERMS;
  if (Array.isArray(g.moneyBackTiers) && g.moneyBackTiers.some((t: Doc) => !(Number(t.months) > 0))) {
    gData.moneyBackTiers = g.moneyBackTiers.filter((t: Doc) => Number(t.months) > 0);
  }
  if (Object.keys(gData).length) {
    changes.push(`Workout settings: ${Object.keys(gData).join(", ")}`);
    todo.push({ step: "Workout settings", run: () => payload.updateGlobal({ slug: "workout-settings" as never, data: gData as never, overrideAccess: true }) });
  }

  // 4. Blog post.
  const post = (await payload.find({ collection: "posts", where: { slug: { equals: HABIT_POST_SLUG } }, limit: 1, depth: 0, draft: true, overrideAccess: true })).docs[0] as Doc | undefined;
  const body = post?.content ? JSON.stringify(post.content) : "";
  if (post && body.includes(OLD_POST_LINE)) {
    changes.push(`Blog post "${HABIT_POST_SLUG}": money-back → free months`);
    todo.push({ step: `Blog post ${HABIT_POST_SLUG}`, run: () => payload.update({ collection: "posts", id: post.id, data: { _status: "published", content: JSON.parse(body.replaceAll(OLD_POST_LINE, NEW_POST_LINE)) } as never, overrideAccess: true }) });
  }

  return {
    changes,
    notes: [],
    apply: async () => {
      const result: ApplyResult = { done: [], failed: [] };
      for (const x of todo) {
        try { await x.run(); result.done.push(x.step); }
        catch (err) { result.failed.push({ step: x.step, error: err instanceof Error ? err.message : String(err) }); }
      }
      return result;
    },
  };
}
