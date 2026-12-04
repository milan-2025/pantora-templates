/**
 * Content release "2026-12-home" (runs once on the live site, see autoPublish.ts):
 *  1. The home hero shows three real app screens (the hero block's "Show app screens") when it has no image.
 *  2. Apps first: the hero's main button "Explore our products" → "Explore our apps", and the menu button
 *     "Shop templates" (/#products) → "Explore apps" (/#explore). Templates keep the hero's second button.
 *  3. The products section no longer repeats the hero ("One place for life's big projects" → "Pick where to start",
 *     and the text no longer ends with that same line).
 * The hero's Numbers stay empty (and hidden) until they are filled in the admin.
 * Only wording still at its old setting is changed.
 */
import type { Payload } from "payload";
import type { ApplyResult, ContentPlan } from "./publish";

export const HOME_RELEASE_ID = "2026-12-home";
export const OLD_HUB_HEADING = "One place for life's big projects";
export const NEW_HUB_HEADING = "Pick where to start";
export const APPS_FIRST_NAV = { label: "Explore apps", url: "/#explore" };

type Block = { blockType: string; [k: string]: unknown };

export function planHomeLayout(layout: Block[] | null | undefined): { layout: Block[]; changes: string[] } {
  const changes: string[] = [];
  const out = (layout ?? []).map((b) => {
    if (b.blockType === "hero") {
      const next = { ...b };
      if (!b.image && !b.showcase) { next.showcase = true; changes.push("home hero: shows three app screens"); }
      if (b.primaryLabel === "Explore our products") { next.primaryLabel = "Explore our apps"; changes.push("home hero: main button → Explore our apps"); }
      return next;
    }
    if (b.blockType === "productHub" && b.heading === OLD_HUB_HEADING) {
      changes.push(`home products section: heading → ${NEW_HUB_HEADING}`);
      const text = typeof b.text === "string" ? b.text.replace(/\s*Pick where to start\.$/, "") : b.text;
      return { ...b, heading: NEW_HUB_HEADING, text };
    }
    return b;
  });
  return { layout: out, changes };
}

export async function planHomeRelease(payload: Payload): Promise<ContentPlan> {
  const changes: string[] = [];
  const notes: string[] = [];
  const todo: Array<{ step: string; run: () => Promise<unknown> }> = [];

  const home = (await payload.find({ collection: "pages", where: { slug: { equals: "home" } }, limit: 1, depth: 0, draft: true })).docs[0] as
    | { id: string; layout?: Block[] }
    | undefined;
  if (!home) notes.push("No page with the slug 'home'; skipped the homepage.");
  else {
    const plan = planHomeLayout(home.layout);
    if (plan.changes.length) {
      changes.push(...plan.changes);
      todo.push({ step: "Homepage", run: () => payload.update({ collection: "pages", id: home.id, data: { layout: plan.layout, _status: "published" } as never }) });
    }
  }

  const settings = (await payload.findGlobal({ slug: "site-settings", depth: 0 })) as { navCta?: { label?: string | null; url?: string | null } | null };
  const cta = settings.navCta ?? {};
  if ((cta.label ?? "Shop templates") === "Shop templates" && (cta.url ?? "/#products") === "/#products") {
    changes.push(`menu button: Shop templates → ${APPS_FIRST_NAV.label}`);
    todo.push({ step: "Site settings", run: () => payload.updateGlobal({ slug: "site-settings", data: { navCta: APPS_FIRST_NAV } as never }) });
  }

  return {
    changes,
    notes,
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
