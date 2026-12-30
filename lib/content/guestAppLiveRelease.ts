/**
 * Content release "2026-12-guest-app-live" (runs once on the live site, see autoPublish.ts): the wedding guest app
 * opens for everyone. In /admin → Wedding invites → Guest app plans & prices it unticks the "Under development"
 * notice and ticks "Selling is on". Plan names, prices and everything else there stay as they are.
 */
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";

export const GUEST_APP_LIVE_RELEASE_ID = "2026-12-guest-app-live";

export async function planGuestAppLiveRelease(payload: Payload): Promise<ContentPlan> {
  const g = (await payload.findGlobal({ slug: "guest-app-plans" as never, depth: 0, overrideAccess: true })) as { devOn?: boolean; salesOn?: boolean };
  const changes: string[] = [];
  if (g.devOn !== false) changes.push("Guest app: the “Under development” notice is off");
  if (g.salesOn !== true) changes.push("Guest app: couples can buy a plan online");
  return {
    changes,
    notes: [],
    apply: async () => {
      const result: ApplyResult = { done: [], failed: [] };
      if (!changes.length) return result;
      try {
        await payload.updateGlobal({ slug: "guest-app-plans" as never, data: { devOn: false, salesOn: true } as never, overrideAccess: true });
        result.done.push("Guest app plans & prices");
      } catch (err) {
        result.failed.push({ step: "Guest app plans & prices", error: err instanceof Error ? err.message : String(err) });
      }
      return result;
    },
  };
}
