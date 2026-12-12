import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { myNotify, updateMyNotify } from "@/lib/planner/notifyServer";
import { openPlanner } from "@/lib/planner/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/** GET: the signed-in person's notification settings and recent notifications (the 🔔 window). */
export const GET = route(async (req, { id }) => {
  const payload = await getPayloadClient();
  const { doc, subject } = await openPlanner(req, payload, id);
  return myNotify(payload, doc, subject);
});

/** POST { on, email, me } | { sub } | { sub: null, endpoint } | { seen: true }: change your own settings. View-only members may too. */
export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-notify:${clientIp(req)}`, 60, 60_000)) throw new PlannerError("Too many changes. Please wait a moment.", 429);
  const payload = await getPayloadClient();
  const { doc, subject } = await openPlanner(req, payload, id);
  return updateMyNotify(payload, doc, subject, await body(req));
});
