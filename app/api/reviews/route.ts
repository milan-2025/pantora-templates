import { NextResponse } from "next/server";
import { z } from "zod";
import { getPayloadClient } from "@/lib/cms/queries";
import { getReviews } from "@/lib/reviewsServer";
import { isReviewProduct, REVIEW_PRODUCTS } from "@/lib/reviews";
import { clientIp, rateLimit } from "@/lib/rateLimit";

const productKeys = REVIEW_PRODUCTS.map((p) => p.key) as [string, ...string[]];

const reviewSchema = z.object({
  product: z.enum(productKeys),
  rating: z.number().int().min(1).max(5),
  quote: z.string().trim().min(8, "Please write a line or two").max(400),
  name: z.string().trim().min(1, "Please add your name").max(60),
  detail: z.string().trim().max(80).optional().default(""),
  email: z.string().trim().email().max(120).optional().or(z.literal("")),
  consent: z.boolean().optional().default(false),
  website: z.string().optional(), // honeypot
});

/** The reviews ticked "Show on the page" for one app, for pages written as plain HTML (LeadFlow). */
export async function GET(req: Request) {
  const product = new URL(req.url).searchParams.get("product");
  if (!isReviewProduct(product)) return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  const payload = await getPayloadClient();
  const reviews = await getReviews(payload, product);
  return NextResponse.json({ reviews }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
}

/**
 * A review sent from inside an app (public/pt-review.js). It is saved unticked: nothing reaches a page until the
 * owner reads it in Content → Reviews and ticks "Show on the page". Low ratings are kept too, as feedback.
 */
export async function POST(req: Request) {
  if (!rateLimit(`review:${clientIp(req)}`, 4, 60 * 60_000)) {
    return NextResponse.json({ error: "Thanks! We already have your review." }, { status: 429 });
  }
  const parsed = reviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Please check the form" }, { status: 400 });
  const { website, email, ...r } = parsed.data;
  if (website) return NextResponse.json({ ok: true });
  try {
    const payload = await getPayloadClient();
    await payload.create({
      collection: "reviews" as never,
      data: { ...r, email: email || undefined, show: false, source: "app", order: 0 } as never,
      overrideAccess: true,
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[reviews]", e);
    return NextResponse.json({ error: "Couldn't send it just now. Please try again later." }, { status: 500 });
  }
}
