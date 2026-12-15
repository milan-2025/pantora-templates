import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError } from "@/lib/planner/core";
import { route } from "@/lib/planner/http";
import { listMine, plannerHasPassword, refreshedToken, subjectOf } from "@/lib/planner/server";

/** Who is signed in, and the planners they can open (their own and ones shared with them). */
export const GET = route(async (req) => {
  const payload = await getPayloadClient();
  const subject = await subjectOf(req, payload);
  if (!subject) throw new PlannerError("Please sign in again", 401);
  // An admin's edit pass (from /admin): that one planner, with the owner's rights.
  if (subject.startsWith("admin:")) return { email: null, support: true, planners: [{ id: subject.slice(6), names: "Customer planner", role: "owner" }] };
  if (subject.startsWith("support:")) return { email: null, support: true, planners: [{ id: subject.slice(8), names: "Customer planner", role: "support" }] };
  const [planners, hasPassword] = await Promise.all([listMine(payload, subject), plannerHasPassword(payload, subject)]);
  const token = refreshedToken(req, subject);
  return { email: subject, planners, hasPassword, ...(token ? { token } : {}) };
});
