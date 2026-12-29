import type { NextRequest } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { calendarFeed } from "@/lib/hostbook/server";
import { rateLimit } from "@/lib/rateLimit";

/**
 * GET /hostbook/icalendar/<token>.ics: the booked and blocked dates of one listing, for Airbnb, Booking.com and other sites.
 * The address is made for them: Airbnb only takes links ending in .ics, Vrbo wants "icalendar" in it, and it isn't under /api,
 * which robots.txt closes. A problem on our side answers with an error, never an empty calendar: that would open booked dates.
 */
export const dynamic = "force-dynamic";

const text = (body: string, status: number) => new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });

export async function GET(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const token = String((await ctx.params).token ?? "").replace(/\.ics$/i, "");
  if (!rateLimit(`hostbook-ical:${token.slice(0, 60)}`, 120, 15 * 60_000)) return text("Too many requests. Please try again in a few minutes.", 429);
  try {
    const ics = await calendarFeed(await getPayloadClient(), token, { agent: req.headers.get("user-agent") ?? "", note: req.headers.get("sec-fetch-dest") !== "document" });
    if (ics === null) return text("This calendar link is no longer active. Get the new one in HostBook: Listings, open the listing, Calendar sync.", 404);
    return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="hostbook.ics"', "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
  } catch (e) {
    console.error("[hostbook-ical]", e);
    return text("The calendar can't be read right now. Please try again in a few minutes.", 503);
  }
}
