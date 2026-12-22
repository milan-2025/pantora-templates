import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { eventKey } from "@/lib/pdfInvite/design";
import { calendarEvent, googleCalendarUrl, icsFor, rsvpUrl, wantsIcs } from "@/lib/pdfInvite/links";
import { disposition, loadGuestPdf } from "@/lib/pdfInvite/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { siteUrl } from "@/lib/structuredData";

/**
 * "Add to calendar" on a PDF invite: ?i=<link>&g=<guest>&e=<event>. Apple devices get a calendar file, others Google
 * Calendar (?to=ics or ?to=google picks one). Reads the current details, so a PDF sent earlier still adds the right time.
 */
export async function GET(req: Request) {
  if (!rateLimit(`invite-cal:${clientIp(req)}`, 120, 60_000)) return new NextResponse("Too many requests. Please try again in a minute.", { status: 429 });
  const q = new URL(req.url).searchParams, slug = q.get("i") ?? "", guest = q.get("g");
  const p = slug ? await loadGuestPdf(await getPayloadClient(), slug, guest, q.get("preview")) : null;
  const page = rsvpUrl(siteUrl(), p ? String(p.invite.slug) : slug || "-", p?.guestSlug, p?.preview);
  // d (the date when the PDF was made) only tells two events with the same name apart.
  const same = p?.events.filter((x) => eventKey(x) === q.get("e")) ?? [], e = same.find((x) => x.d === q.get("d")) ?? same[0];
  const c = p && e ? calendarEvent(e, { couple: p.couple, tz: p.cfg.tz, slug: String(p.invite.slug), url: page }) : null;
  // The event was renamed, dropped, or has no date yet: the RSVP page lists what is on now.
  if (!c) return NextResponse.redirect(page, 302);
  const to = q.get("to");
  if (to === "ics" || (to !== "google" && wantsIcs(req.headers.get("user-agent") ?? ""))) {
    return new NextResponse(icsFor([c]), {
      headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": disposition("inline", `${c.title.replace(/[\\/:*?"<>|]+/g, " ")}.ics`), "Cache-Control": "private, no-cache", "X-Robots-Tag": "noindex" },
    });
  }
  return NextResponse.redirect(googleCalendarUrl(c), 302);
}
