import { getPayloadClient } from "@/lib/cms/queries";
import { plannerIcs } from "@/lib/planner/calendar";
import type { State } from "@/lib/planner/core";
import { route } from "@/lib/planner/http";
import { istToday } from "@/lib/planner/notify";
import { calendarFor } from "@/lib/planner/notifyServer";
import { siteUrl } from "@/lib/planner/server";

/**
 * GET /api/planner/cal/<token>.ics: one person's private calendar of the wedding (functions, run sheet,
 * task deadlines, payments due), for Google Calendar, iPhone and Outlook to subscribe to. The token is
 * made and reset in the app's 🔔 Settings.
 */
export const GET = route(async (_req, { token }) => {
  const payload = await getPayloadClient();
  const found = await calendarFor(payload, String(token ?? "").replace(/\.ics$/, ""));
  if (!found) return new Response("This calendar link is no longer active. Get a new one in the wedding planner: 🔔 → Settings.", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const { doc, me, payments } = found;
  const ics = plannerIcs((doc.state ?? {}) as State, { name: `${doc.names || "Our"} wedding`, me, payments, today: istToday(), url: `${siteUrl()}/planner` });
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="wedding.ics"', "cache-control": "private, max-age=900" } });
});
