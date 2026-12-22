import { pdfResponse } from "@/lib/pdfInvite/response";

export const dynamic = "force-dynamic";

/** /pdf/<link>/<guest>: that family's own PDF, with only the events they are invited to. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; guest: string }> }) {
  const { slug, guest } = await params;
  return pdfResponse(req, slug, guest);
}
