import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError, type State } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { applyNotifyAction, istToday, type NotifyAct } from "@/lib/planner/notify";
import { openPlanner, savePlanner } from "@/lib/planner/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/**
 * POST { planner, kind: "task" | "payment", ref, act: "done" | "snooze" | "paid" }: the buttons on a phone
 * notification (sent by the offline worker with the saved sign-in). Same rights as editing in the app.
 */
export const POST = route(async (req) => {
  if (!rateLimit(`planner-act:${clientIp(req)}`, 30, 60_000)) throw new PlannerError("Too many changes. Please wait a moment.", 429);
  const b = await body(req);
  const a = { kind: b.kind, ref: b.ref, act: b.act } as NotifyAct;
  if (typeof b.planner !== "string" || typeof a.ref !== "string" || !["task", "payment"].includes(a.kind) || !["done", "snooze", "paid"].includes(a.act)) throw new PlannerError("Invalid action");
  const payload = await getPayloadClient();
  const { doc, role, subject } = await openPlanner(req, payload, b.planner);
  let change;
  try { change = applyNotifyAction((doc.state ?? {}) as State, a, istToday()); } catch (e) { throw new PlannerError((e as Error).message, 404); }
  const res = await savePlanner(payload, b.planner, subject, role, [{ c: change.c, id: change.id, r: change.r }], change.summary);
  return { ok: true, rev: res.rev, due: change.r.due ?? null };
});
