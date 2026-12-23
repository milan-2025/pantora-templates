import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { addWedding, handOver, proCheckout, proVerify, proView, saveBusiness, setDone, setTeam, startStudio, studioFor } from "@/lib/planner/pro";
import { subjectOf } from "@/lib/planner/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/** Planner Pro: a wedding planner's weddings, team, branding and plan. */
async function who(req: Request) {
  const payload = await getPayloadClient();
  const email = await subjectOf(req, payload);
  if (!email || email.startsWith("support:") || email.startsWith("admin:")) throw new PlannerError("Please sign in again", 401);
  return { payload, email };
}

export const GET = route(async (req) => {
  const { payload, email } = await who(req);
  return proView(payload, email);
});

/** { op: start | business | wedding | done | reopen | handover | teamAdd | teamRemove | checkout | verify, … } */
export const POST = route(async (req) => {
  if (!rateLimit(`planner-pro:${clientIp(req)}`, 60, 60_000)) throw new PlannerError("Too many attempts. Please wait a minute.", 429);
  const { payload, email } = await who(req);
  const b = await body(req);
  if (b.op === "start") return startStudio(payload, email, b);
  const mine = await studioFor(payload, email);
  if (!mine) throw new PlannerError("Start your Planner Pro trial first", 403);
  const { studio, role } = mine;
  if (studio.status === "suspended") throw new PlannerError("Your account is paused. Please contact us.", 403);
  switch (b.op) {
    case "business": return saveBusiness(payload, studio, role, b);
    case "wedding": return addWedding(payload, studio, email, b);
    case "done": return setDone(payload, studio, b.id, true);
    case "reopen": return setDone(payload, studio, b.id, false);
    case "handover": return handOver(payload, studio, role, b.id, b.email);
    case "teamAdd": return setTeam(payload, studio, role, b.email, true);
    case "teamRemove": return setTeam(payload, studio, role, b.email, false);
    case "checkout": return proCheckout(payload, studio, role, b.plan);
    case "verify": return proVerify(payload, studio, b);
  }
  throw new PlannerError("Unknown action");
});
