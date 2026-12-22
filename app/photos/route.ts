import { getPayloadClient } from "@/lib/cms/queries";
import { getPhotoPlans } from "@/lib/photos/plans";
import { landingHtml } from "@/lib/photos/pages/landing";
import { getReviews } from "@/lib/reviewsServer";
import { packInfo } from "@/lib/invitePlanner";

export const dynamic = "force-dynamic";

/** /photos: wedding photo sharing landing page, sign-up and sign-in. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const payload = await getPayloadClient();
  const [cfg, reviews, pack] = await Promise.all([getPhotoPlans(payload), getReviews(payload, "photos"), packInfo(payload).catch(() => null)]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL || url.origin).replace(/\/$/, "");
  const source = (url.searchParams.get("utm_source") || url.searchParams.get("ref") || "").slice(0, 60);
  const html = landingHtml({ plans: cfg.plans, banner: cfg.banner, renewalPrice: cfg.renewalPrice, bookPrice: cfg.bookPrice, site, source, reviews, v: url.searchParams.get("v"), freeGraceDays: cfg.freeGraceDays, paidGraceDays: cfg.paidGraceDays, pack });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
