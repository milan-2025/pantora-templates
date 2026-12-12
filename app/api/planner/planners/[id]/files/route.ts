import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError } from "@/lib/planner/core";
import { fileLink, mayWrite, removeFile, startFile } from "@/lib/planner/files";
import { body, route } from "@/lib/planner/http";
import { openPlanner } from "@/lib/planner/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/**
 * Receipts and contracts attached to payments and vendors (lib/planner/files.ts).
 * GET ?k=<key>: a 15-minute link to open the file (anyone with access to the planner).
 * POST { op: "start", size, type }: a signed upload link. POST { op: "delete", k }: removes the file for everyone.
 */
export const GET = route(async (req, { id }) => {
  if (!rateLimit(`planner-file-get:${clientIp(req)}`, 120, 60_000)) throw new PlannerError("Too many requests. Please wait a moment.", 429);
  const payload = await getPayloadClient();
  await openPlanner(req, payload, id);
  return fileLink(id, new URL(req.url).searchParams.get("k"));
});

export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-file:${clientIp(req)}`, 40, 60_000)) throw new PlannerError("Too many uploads. Please wait a moment.", 429);
  const payload = await getPayloadClient();
  const { doc, role } = await openPlanner(req, payload, id);
  if (!mayWrite(doc, role)) throw new PlannerError("You can only view this planner", 403);
  const b = await body(req);
  if (b.op === "start") return startFile(id, b.size, b.type);
  if (b.op === "delete") return removeFile(id, b.k);
  throw new PlannerError("Unknown action");
});
