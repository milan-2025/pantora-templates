import { getPayloadClient } from "@/lib/cms/queries";
import { adminEditToken, supportToken } from "@/lib/planner/server";

/**
 * Admin-only, from /admin ▸ Customer planners: opens that planner for 2 hours, read-only (support view), or with
 * ?mode=edit with the owner's rights on that one planner (functions, guests, settings, the wedding invite link),
 * for work the customer asked for. Edits show in the planner's Recent changes as "Pandora admin".
 * The pass travels in the URL fragment, which browsers never send to servers or put in referrers.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: req.headers });
  if (!user) return new Response("Please log in to /admin first.", { status: 401 });
  const doc = await payload.findByID({ collection: "planners" as never, id, depth: 0 }).catch(() => null);
  if (!doc) return new Response("Planner not found", { status: 404 });
  const edit = new URL(req.url).searchParams.get("mode") === "edit";
  if (edit) payload.logger.warn(`Planner ${id}: admin edit pass opened by ${String((user as { email?: string }).email ?? user.id)}`);
  return new Response(null, {
    status: 303,
    headers: { Location: `/planner#support=${edit ? adminEditToken(id) : supportToken(id)}`, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
