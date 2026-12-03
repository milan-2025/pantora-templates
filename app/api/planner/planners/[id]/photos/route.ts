import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError, canEditSection } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { openPlanner } from "@/lib/planner/server";
import { ensurePlannerGallery, photosSummary } from "@/lib/plannerPhotos";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/**
 * The planner's Photos page (the wedding photo gallery from /photos).
 * GET: the gallery's plan, photos used, days left or deletion date, and for people who may edit it, the dashboard
 * link (with a pass that runs out in a few hours; GET again for a fresh one).
 * Works whatever the planner's own plan is: the gallery has its own plan and end date.
 */
export const GET = route(async (req, { id }) => {
  const payload = await getPayloadClient();
  const { doc, subject } = await openPlanner(req, payload, id);
  return photosSummary(payload, doc, subject);
});

/** POST { op: "open" }: start the planner's free gallery (or link the one already on the owner's email). */
export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-photos:${clientIp(req)}`, 30, 60_000)) throw new PlannerError("Too many attempts. Please wait a moment.", 429);
  const payload = await getPayloadClient();
  const { doc, subject } = await openPlanner(req, payload, id);
  if (!canEditSection(doc, subject, "photos")) throw new PlannerError("The couple hasn't given you access to the photo gallery", 403);
  const b = await body(req);
  if (String(b.op ?? "open") !== "open") throw new PlannerError("Unknown action");
  const g = await ensurePlannerGallery(payload, doc);
  return photosSummary(payload, { ...doc, photoGallery: g.slug }, subject);
});
