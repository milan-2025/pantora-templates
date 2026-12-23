import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { makeZip } from "@/lib/hostbook/zip";
import { authorize, isLive, liveState } from "@/lib/invites";
import { ZIP_BATCH } from "@/lib/pdfInvite/links";
import { disposition, guestPdf, guestsOf, makePdf, personalOk } from "@/lib/pdfInvite/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const maxDuration = 60;

/** Every family's PDF in one download, a batch at a time (?part=0, 1, …). Needs the private edit token. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!rateLimit(`invite-zip:${clientIp(req)}`, 40, 600_000)) return NextResponse.json({ error: "Please wait a few minutes and try again" }, { status: 429 });
  const invite = await authorize(req, await getPayloadClient(), (await params).slug);
  if (!invite) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (!isLive(invite) || !personalOk(invite)) return NextResponse.json({ error: "Personal PDFs need the Premium plan" }, { status: 402 });
  const part = Math.max(0, Math.min(100, Number(new URL(req.url).searchParams.get("part")) || 0));
  const files: { name: string; data: Uint8Array }[] = [];
  for (const { slug } of guestsOf(liveState(invite)).slice(part * ZIP_BATCH, (part + 1) * ZIP_BATCH)) {
    const f = await makePdf(guestPdf(invite, slug));
    if (f) files.push({ name: f.name, data: f.bytes });
  }
  if (!files.length) return NextResponse.json({ error: "No families here" }, { status: 404 });
  return new NextResponse(Buffer.from(makeZip(files)), {
    headers: { "Content-Type": "application/zip", "Content-Disposition": disposition("attachment", `PDF invites ${part + 1}.zip`), "Cache-Control": "private, no-store" },
  });
}
