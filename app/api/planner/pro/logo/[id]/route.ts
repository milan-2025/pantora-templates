import { getPayloadClient } from "@/lib/cms/queries";
import { studioLogo } from "@/lib/planner/pro";

export const dynamic = "force-dynamic";

/** A studio's logo, shown to its couples. The address changes when the logo does, so it can be kept for long. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const logo = await getPayloadClient().then(async (p) => studioLogo(p, (await params).id)).catch(() => null);
  if (!logo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(logo.data), { headers: { "content-type": logo.type, "cache-control": "public, max-age=2592000, immutable", "x-content-type-options": "nosniff" } });
}
