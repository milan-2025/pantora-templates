/**
 * Content release "2026-12-plans-prices" (runs once on the live site, see autoPublish.ts):
 *  1. Planner free trial: 31 days with 3 family members (it was "just you", while the page says the whole
 *     family plans together).
 *  2. Planner Family plan ₹2,999 → ₹1,999; Planner + Invite bundle ₹2,999 → ₹2,499; Shaadi pack ₹5,999 → ₹4,499.
 *  3. Typos in the planner testimonials ("planner.highly", "atleast", "seamless ,").
 *  4. Pandora Stays: the listing title "CHinar" → "Chinar".
 *  5. LeadFlow CRM now costs ₹499 / ₹999 a month (lib/crm/billing.ts): the blog post that named ₹249 says so.
 * Only values still at their old setting are changed, so anything edited in the admin since is kept.
 */
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";

export const PRICES_RELEASE_ID = "2026-12-plans-prices";

export const CRM_POST_SLUG = "does-your-business-need-a-crm";
export const NEW_PRICES = { family: 1999, bundle: 2499, pack: 4499, trialDays: 31, trialFamily: 3 } as const;
const OLD = { family: 2999, bundle: 2999, pack: 5999 };

/** Testimonial typos → corrected text. */
export const TYPO_FIXES: Array<[RegExp, string]> = [
  [/planner\.\s*highly recommended/g, "planner. Highly recommended"],
  [/\batleast\b/g, "at least"],
  [/seamless\s+,/g, "seamless,"],
];
export const fixTypos = (s: string) => TYPO_FIXES.reduce((t, [re, to]) => t.replace(re, to), s);

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Feature = { id?: string; text?: string | null };

/** The trial's feature list with a family line (added once), or null when it already has one. */
export function trialFeatures(features: Feature[] | null | undefined, family: number): Feature[] | null {
  const list = features ?? [];
  if (list.some((f) => /family/i.test(f.text ?? ""))) return null;
  return [...list, { text: `Invite ${family} family members to plan with you` }];
}

export async function planPricesRelease(payload: Payload): Promise<ContentPlan> {
  const changes: string[] = [];
  const todo: Array<{ step: string; run: () => Promise<unknown> }> = [];

  // 1–2. Planner plans.
  const plans = (await payload.find({ collection: "planner-plans", limit: 100, depth: 0, overrideAccess: true })).docs as Doc[];
  for (const p of plans) {
    const data: Doc = {};
    if (p.isTrial) {
      if (Number(p.durationDays) < NEW_PRICES.trialDays) data.durationDays = NEW_PRICES.trialDays;
      if (Number(p.collaborators ?? 0) < NEW_PRICES.trialFamily) data.collaborators = NEW_PRICES.trialFamily;
      if (/\b14 days\b/.test(p.tagline ?? "")) data.tagline = String(p.tagline).replace(/\b14 days\b/, `${NEW_PRICES.trialDays} days`);
      const f = trialFeatures(p.features, NEW_PRICES.trialFamily);
      if (f) data.features = f;
    } else if (p.planId === "family" && Number(p.price) === OLD.family) {
      data.price = NEW_PRICES.family;
    }
    if (!Object.keys(data).length) continue;
    changes.push(`Planner plan "${p.name}": ${Object.keys(data).join(", ")}`);
    todo.push({ step: `Planner plan "${p.name}"`, run: () => payload.update({ collection: "planner-plans", id: p.id, data: data as never, overrideAccess: true }) });
  }

  // 2–3. Bundle, pack and testimonials (Planner landing page settings).
  const g = ((await payload.findGlobal({ slug: "planner-landing" as never, depth: 0, overrideAccess: true }).catch(() => null)) ?? {}) as Doc;
  const gData: Doc = {};
  if ((Number(g.bundlePrice) || OLD.bundle) === OLD.bundle) gData.bundlePrice = NEW_PRICES.bundle;
  if ((Number(g.packPrice) || OLD.pack) === OLD.pack) gData.packPrice = NEW_PRICES.pack;
  const t = (g.testimonials ?? []) as Doc[];
  if (t.some((x) => fixTypos(String(x.quote ?? "")) !== x.quote || String(x.name ?? "") !== String(x.name ?? "").trim())) {
    gData.testimonials = t.map((x) => ({ ...x, name: String(x.name ?? "").trim(), quote: fixTypos(String(x.quote ?? "")) }));
  }
  if (Object.keys(gData).length) {
    changes.push(`Planner landing settings: ${Object.keys(gData).join(", ")}`);
    todo.push({ step: "Planner landing settings", run: () => payload.updateGlobal({ slug: "planner-landing" as never, data: gData as never, overrideAccess: true }) });
  }

  // 4. Stays listing title.
  const db = (payload.db as unknown as { connection?: { db?: Doc } }).connection?.db;
  const stays = db?.collection("stay_properties");
  let caps: Doc[] = [];
  try {
    caps = stays ? await stays.find({ title: /CHinar/ }).project({ _id: 1, title: 1 }).toArray() : [];
  } catch {
    caps = []; // no Stays data on this site
  }
  for (const s of caps) {
    changes.push(`Stays listing "${s.title}": CHinar → Chinar`);
    todo.push({ step: `Stays listing ${s._id}`, run: () => stays!.updateOne({ _id: s._id }, { $set: { title: String(s.title).replace(/CHinar/g, "Chinar") } }) });
  }

  // 5. The CRM price in the blog post.
  const post = (await payload.find({ collection: "posts", where: { slug: { equals: CRM_POST_SLUG } }, limit: 1, depth: 0, draft: true, overrideAccess: true })).docs[0] as Doc | undefined;
  const body = post?.content ? JSON.stringify(post.content) : "";
  if (post && body.includes("from ₹249 a month")) {
    changes.push(`Blog post "${CRM_POST_SLUG}": CRM price ₹249 → ₹499`);
    todo.push({ step: `Blog post ${CRM_POST_SLUG}`, run: () => payload.update({ collection: "posts", id: post.id, data: { _status: "published", content: JSON.parse(body.replaceAll("from ₹249 a month", "from ₹499 a month")) } as never, overrideAccess: true }) });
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
