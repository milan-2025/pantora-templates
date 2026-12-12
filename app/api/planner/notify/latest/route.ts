import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError } from "@/lib/planner/core";
import { route } from "@/lib/planner/http";
import { latestForPush } from "@/lib/planner/notifyServer";
import { subjectOf } from "@/lib/planner/server";

/** GET: the newest notifications for the signed-in person, for the offline worker to show after a phone push. */
export const GET = route(async (req) => {
  const payload = await getPayloadClient();
  const subject = await subjectOf(req, payload);
  if (!subject) throw new PlannerError("Please sign in again", 401);
  return latestForPush(payload, subject);
});
