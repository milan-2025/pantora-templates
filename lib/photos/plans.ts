import type { Payload } from "payload";
import { DEFAULT_GRACE, mergePlans, type PhotoPlan } from "@/lib/photos/core";
import { DEFAULT_BOOK_PRICE } from "@/lib/photos/book";
import { DEFAULT_RENEWAL_PRICE } from "@/lib/photos/planDefaults";
import { heldBack, limitFor } from "@/lib/ownLimits";

export type PhotoPlanConfig = {
  plans: PhotoPlan[];
  banner: string;
  renewalPrice: number;
  /** One-time price of the photo book on plans that don't include it. */
  bookPrice: number;
  reminderDays: number;
  /** Days photos are kept after a free / paid gallery goes offline, before they are deleted for good. */
  freeGraceDays: number;
  paidGraceDays: number;
};

/** Plans and prices: the admin-editable "Photo gallery plans & prices" global over the built-in defaults. */
export async function getPhotoPlans(payload: Payload): Promise<PhotoPlanConfig> {
  const doc = (await payload.findGlobal({ slug: "photo-plans", depth: 0 }).catch(() => null)) as
    | {
        banner?: string | null;
        renewalPrice?: number | null;
        bookPrice?: number | null;
        reminderDays?: number | null;
        freeGraceDays?: number | null;
        paidGraceDays?: number | null;
        plans?: Record<string, unknown>[] | null;
      }
    | null;
  return {
    plans: mergePlans(doc?.plans),
    banner: doc?.banner?.trim() ?? "",
    renewalPrice: doc?.renewalPrice && doc.renewalPrice > 0 ? Math.round(doc.renewalPrice) : DEFAULT_RENEWAL_PRICE,
    bookPrice: doc?.bookPrice && doc.bookPrice > 0 ? Math.round(doc.bookPrice) : DEFAULT_BOOK_PRICE,
    reminderDays: doc?.reminderDays && doc.reminderDays > 0 ? doc.reminderDays : 14,
    freeGraceDays: doc?.freeGraceDays && doc.freeGraceDays > 0 ? Math.round(doc.freeGraceDays) : DEFAULT_GRACE.free,
    paidGraceDays: doc?.paidGraceDays && doc.paidGraceDays > 0 ? Math.round(doc.paidGraceDays) : DEFAULT_GRACE.paid,
  };
}

export const planOf = (cfg: PhotoPlanConfig, id?: string | null) => cfg.plans.find((p) => p.id === id) ?? cfg.plans[0];

type OwnRoom = { plan?: string | null; ownMaxPhotos?: number | null; ownVideoGb?: number | null };
/** This gallery's plan, with the room an admin set for it alone (Infinity = no limit). `held`: a bigger plan won't add more. */
export function planFor(cfg: PhotoPlanConfig, g: OwnRoom): PhotoPlan & { held: { photos: boolean; video: boolean } } {
  const p = planOf(cfg, g.plan);
  return {
    ...p, maxPhotos: limitFor(g.ownMaxPhotos, p.maxPhotos) ?? Infinity, videoGb: limitFor(g.ownVideoGb, p.videoGb) ?? Infinity,
    held: { photos: heldBack(g.ownMaxPhotos, p.maxPhotos), video: heldBack(g.ownVideoGb, p.videoGb) },
  };
}
/** Infinity can't travel as JSON: browsers get null for "no limit". */
export const roomOut = (n: number) => (Number.isFinite(n) ? n : null);
