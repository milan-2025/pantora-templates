import "server-only";
import type { Payload } from "payload";
import { z } from "zod";
import { REVIEW_PRODUCTS, type ReviewProduct } from "@/lib/reviews";

const productKeys = REVIEW_PRODUCTS.map((p) => p.key) as [string, ...string[]];

export const reviewSchema = z.object({
  product: z.enum(productKeys),
  rating: z.number().int().min(1).max(5),
  quote: z.string().trim().min(8, "Please write a line or two").max(400),
  name: z.string().trim().min(1, "Please add your name").max(60),
  detail: z.string().trim().max(80).optional().default(""),
  consent: z.boolean().optional().default(false),
  website: z.string().optional(), // honeypot
});
export type ReviewInput = z.infer<typeof reviewSchema>;

const validEmail = (s: unknown): s is string => typeof s === "string" && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);

/**
 * Who sent a review from inside an app: the app's own sign-in, never an email typed into the form. Returns the
 * account's email ("" when the app knows none, e.g. an invite without a contact email), or null if the request
 * doesn't prove it comes from someone using that app. The CRM checks its own cookie in app/api/crm (review action).
 */
export async function reviewerEmail(req: Request, payload: Payload, product: ReviewProduct): Promise<string | null> {
  const slug = req.headers.get("x-review-slug") ?? "";
  switch (product) {
    case "planner": {
      const { subjectOf } = await import("@/lib/planner/server");
      const s = await subjectOf(req, payload).catch(() => null);
      return validEmail(s) ? s : null; // not the support or admin views
    }
    case "workout": {
      const { emailOf } = await import("@/lib/workout/server");
      return (await emailOf(req, payload).catch(() => null)) || null;
    }
    case "hostbook": {
      const { emailOf } = await import("@/lib/hostbook/server");
      return (await emailOf(req, payload).catch(() => null)) || null;
    }
    case "invites": {
      if (!slug) return null;
      const { authorize } = await import("@/lib/invites");
      const invite = await authorize(req, payload, slug).catch(() => null);
      return invite ? String(invite.contactEmail ?? "") : null;
    }
    case "photos": {
      if (!slug) return null;
      const { authorize } = await import("@/lib/photos/server");
      const g = await authorize(req, payload, slug).catch(() => null);
      return g ? String(g.contactEmail ?? "") : null;
    }
    default:
      return null;
  }
}

/** Saves an in-app review, unticked: nothing reaches a page until the owner ticks "Show on the page". */
export async function saveAppReview(payload: Payload, r: Omit<ReviewInput, "website">, email: string) {
  await payload.create({
    collection: "reviews" as never,
    data: { ...r, email: validEmail(email) ? email : undefined, show: false, source: "app", order: 0 } as never,
    overrideAccess: true,
  });
}
