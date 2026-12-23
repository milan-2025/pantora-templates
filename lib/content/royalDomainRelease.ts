/**
 * Content release "2026-12-royal-no-domain" (runs once on the live site, see autoPublish.ts):
 * the Royal invite plan no longer includes a domain of the couple's own, so the "Your own .in domain, set up
 * for you" line comes out of Royal's list in /admin → Wedding invites → Invite plans & prices. Only a line that
 * talks about a domain is removed; prices, names and every other line stay as they are.
 *
 * Couples who typed a domain into the old invite editor keep it in their saved invite (nothing is deleted).
 * The release lists those invites in its notes so they can be followed up by hand.
 */
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";

export const ROYAL_DOMAIN_RELEASE_ID = "2026-12-royal-no-domain";

/** True for a plan line about a domain of the couple's own, in any wording. */
export const isDomainLine = (text: string) => /\bdomain\b/i.test(text);

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** The plans with every domain line taken out, or null when no plan has one. */
export function withoutDomainLines(plans: Doc[] | null | undefined): Doc[] | null {
  const list = plans ?? [];
  if (!list.some((p) => (p.features ?? []).some((f: Doc) => isDomainLine(String(f.text ?? ""))))) return null;
  return list.map((p) => ({ ...p, features: (p.features ?? []).filter((f: Doc) => !isDomainLine(String(f.text ?? ""))) }));
}

export async function planRoyalDomainRelease(payload: Payload): Promise<ContentPlan> {
  const changes: string[] = [];
  const notes: string[] = [];
  const g = ((await payload.findGlobal({ slug: "invite-plans" as never, depth: 0, overrideAccess: true }).catch(() => null)) ?? {}) as Doc;
  const plans = withoutDomainLines(g.plans as Doc[] | undefined);
  if (plans) changes.push("Invite plans: removed the .in domain line");

  // Report, never change, invites where a couple typed a domain into the old editor.
  try {
    const db = (payload.db as unknown as { connection?: { db?: Doc } }).connection?.db;
    const rows: Doc[] = (await db?.collection("invites").find({ "state.dom": { $nin: ["", null], $exists: true } }).project({ slug: 1, plan: 1, paymentStatus: 1, "state.dom": 1 }).toArray()) ?? [];
    for (const r of rows) notes.push(`Invite "${r.slug}" (${r.plan || "no plan"}, ${r.paymentStatus || "unpaid"}) has a domain typed in: ${String(r.state?.dom ?? "").slice(0, 80)}`);
  } catch {
    // no invites data here (tests, local development)
  }

  return {
    changes,
    notes,
    apply: async () => {
      const result: ApplyResult = { done: [], failed: [] };
      if (!plans) return result;
      try {
        await payload.updateGlobal({ slug: "invite-plans" as never, data: { plans } as never, overrideAccess: true });
        result.done.push("Invite plans");
      } catch (err) {
        result.failed.push({ step: "Invite plans", error: err instanceof Error ? err.message : String(err) });
      }
      return result;
    },
  };
}
