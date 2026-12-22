import { pdfResponse } from "@/lib/pdfInvite/response";

export const dynamic = "force-dynamic";

/** /pdf/<link>: the invite as a PDF, with the events open to everyone. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  return pdfResponse(req, (await params).slug, null);
}
