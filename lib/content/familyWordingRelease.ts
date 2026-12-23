/**
 * Content release "2026-12-family-wording" (runs once on the live site, see autoPublish.ts):
 * the planner plans said "Invite 3 family members to plan with you", which left people unsure whether the
 * 3 included them. It doesn't: the owner is never counted (addCollaborator in lib/planner/server.ts), so
 * the line now reads "You + 3 family members". Grand's "Invite 10 family members or your planner" becomes
 * "You + 10 family members or your planner". Only those exact wordings are changed, and each plan keeps
 * its own number, so anything reworded in the admin is kept.
 */
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";

export const FAMILY_WORDING_RELEASE_ID = "2026-12-family-wording";
/**
 * The same step again for Grand. The first id already ran on the live data (from the pull request's Hostinger
 * preview, which uses the live database) before Grand's line was added here. Safe to repeat.
 */
export const FAMILY_WORDING_GRAND_RELEASE_ID = "2026-12-family-wording-grand";

const OLD_LINE = /^\s*Invite (\d+) family members?( to plan with you| or your planner)\s*$/i;

/** "Invite 3 family members to plan with you" → "You + 3 family members"; any other text is returned as it is. */
export const familyWording = (text: string) =>
  text.replace(OLD_LINE, (_, n: string, end: string) => `You + ${n} family member${Number(n) === 1 ? "" : "s"}${/planner/i.test(end) ? " or your planner" : ""}`);

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function planFamilyWordingRelease(payload: Payload): Promise<ContentPlan> {
  const plans = (await payload.find({ collection: "planner-plans", limit: 100, depth: 0, overrideAccess: true })).docs as Doc[];
  const todo = plans.flatMap((p) => {
    const old = (p.features ?? []) as Doc[];
    const features = old.map((f) => ({ ...f, text: familyWording(String(f.text ?? "")) }));
    return features.some((f, i) => f.text !== String(old[i].text ?? "")) ? [{ id: p.id, step: `Planner plan "${p.name}"`, features }] : [];
  });

  return {
    changes: todo.map((x) => `${x.step}: family line reworded`),
    notes: [],
    apply: async () => {
      const result: ApplyResult = { done: [], failed: [] };
      for (const x of todo) {
        try {
          await payload.update({ collection: "planner-plans", id: x.id, data: { features: x.features } as never, overrideAccess: true });
          result.done.push(x.step);
        } catch (err) {
          result.failed.push({ step: x.step, error: err instanceof Error ? err.message : String(err) });
        }
      }
      return result;
    },
  };
}
