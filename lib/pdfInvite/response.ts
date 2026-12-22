import "server-only";
import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { siteUrl } from "@/lib/structuredData";
import { pdfUrl, rsvpUrl } from "./links";
import { disposition, loadGuestPdf, makePdf } from "./server";

/** The PDF a guest opens (?dl=1 downloads it). Made fresh each time, so it always has the latest details. */
export async function pdfResponse(req: Request, slug: string, guest: string | null) {
  if (!rateLimit(`invite-pdf:${clientIp(req)}`, 120, 60_000)) return new NextResponse("Too many requests. Please try again in a minute.", { status: 429 });
  const q = new URL(req.url).searchParams;
  const p = await loadGuestPdf(await getPayloadClient(), slug, guest, q.get("preview"));
  // Not live (yet or any more): the RSVP page says so in plain words.
  if (!p) return NextResponse.redirect(rsvpUrl(siteUrl(), slug), 302);
  if (guest && !p.guest) return NextResponse.redirect(pdfUrl(siteUrl(), String(p.invite.slug), null, p.preview), 302);
  const file = await makePdf(p);
  if (!file) return NextResponse.redirect(rsvpUrl(siteUrl(), String(p.invite.slug), p.guestSlug, p.preview), 302);
  const dl = q.has("dl");
  return new NextResponse(Buffer.from(file.bytes), {
    headers: {
      "Content-Type": "application/pdf", "Content-Length": String(file.bytes.length), "Content-Disposition": disposition(dl ? "attachment" : "inline", file.name),
      "Cache-Control": "private, no-cache", "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
