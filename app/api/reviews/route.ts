import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { getReviews } from "@/lib/reviewsServer";
import { isReviewProduct } from "@/lib/reviews";
import { reviewerEmail, reviewSchema, saveAppReview } from "@/lib/reviewSubmit";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/** The reviews ticked "Show on the page" for one app, for pages written as plain HTML (LeadFlow). */
export async function GET(req: Request) {
  const product = new URL(req.url).searchParams.get("product");
  if (!isReviewProduct(product)) return NextResponse.json({ error: "Unknown product" }, { status: 400 });
  const payload = await getPayloadClient();
  const reviews = await getReviews(payload, product);
  return NextResponse.json({ reviews }, { headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } });
}

/**
 * A review sent from inside an app (public/pt-review.js). Only someone signed in to that app can send one: the
 * widget sends the app's own proof (its sign-in token, or the invite / gallery private key), and the review is
 * saved with that account's email. It is saved unticked: nothing reaches a page until the owner reads it in
 * Content → Reviews and ticks "Show on the page". Low ratings are kept too, as feedback. (The CRM's widget posts
 * to the CRM's own API instead, which knows its signed-in user.)
 */
export async function POST(req: Request) {
  if (!rateLimit(`review:${clientIp(req)}`, 4, 60 * 60_000)) {
    return NextResponse.json({ error: "Thanks! We already have your review." }, { status: 429 });
  }
  const parsed = reviewSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Please check the form" }, { status: 400 });
  const { website, ...r } = parsed.data;
  if (website) return NextResponse.json({ ok: true });
  try {
    const payload = await getPayloadClient();
    const email = isReviewProduct(r.product) ? await reviewerEmail(req, payload, r.product) : null;
    if (email === null) return NextResponse.json({ error: "Please sign in to the app to send a review." }, { status: 401 });
    if (!rateLimit(`review-by:${r.product}:${email || req.headers.get("x-review-slug")}`, 3, 24 * 3600_000)) {
      return NextResponse.json({ error: "Thanks! We already have your review." }, { status: 429 });
    }
    await saveAppReview(payload, r, email);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[reviews]", e);
    return NextResponse.json({ error: "Couldn't send it just now. Please try again later." }, { status: 500 });
  }
}
