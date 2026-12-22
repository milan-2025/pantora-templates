import { getPayloadClient } from "@/lib/cms/queries";
import { GuestIdError, addId, idImage, idsPage, idsPdf, removeAll, removeId } from "@/lib/guestIds/server";
import { pdfName } from "@/lib/guestIds/core";
import { PlannerError, canEditSection } from "@/lib/planner/core";
import { mayWrite } from "@/lib/planner/files";
import { body, route } from "@/lib/planner/http";
import { openPlanner } from "@/lib/planner/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/** Only the couple, and family members they ticked in Sharing. Pandora support never sees IDs. */
async function open(req: Request, id: string) {
  const payload = await getPayloadClient();
  const { doc, role, subject } = await openPlanner(req, payload, id);
  if (subject.startsWith("admin:") || !canEditSection(doc, subject, "ids")) throw new PlannerError("Only the couple, and people they choose in Sharing, can see guest IDs", 403);
  return { payload, doc, role };
}
const guard = async <T>(fn: () => Promise<T>) => {
  try { return await fn(); } catch (e) {
    if (e instanceof GuestIdError) throw new PlannerError(e.message, e.status);
    throw e;
  }
};
const PRIVATE = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };

/** GET: the page's data. ?img=<id>: one picture. ?pdf=1&hotel=<name>: every ID for a hotel in one PDF. */
export const GET = route(async (req, { id }) => {
  if (!rateLimit(`planner-ids-get:${clientIp(req)}`, 240, 60_000)) throw new PlannerError("Too many requests. Please wait a moment.", 429);
  const { payload, doc } = await open(req, id), q = new URL(req.url).searchParams;
  return guard(async () => {
    if (q.get("img")) return new Response(new Uint8Array(await idImage(payload, doc, q.get("img"))), { headers: { ...PRIVATE, "content-type": "image/jpeg" } });
    if (q.get("pdf")) {
      const hotel = String(q.get("hotel") ?? "").slice(0, 120), pdf = await idsPdf(payload, doc, hotel);
      return new Response(pdf as BodyInit, { headers: { ...PRIVATE, "content-type": "application/pdf", "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(pdfName(String(doc.names ?? ""), hotel))}` } });
    }
    return idsPage(payload, doc);
  });
});

/** POST { op: "add", family, name, type, image, consent } | { op: "delete", id } | { op: "deleteAll" }. */
export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-ids:${clientIp(req)}`, 60, 60_000)) throw new PlannerError("Too many uploads. Please wait a moment.", 429);
  const { payload, doc, role } = await open(req, id), b = await body(req);
  return guard(async () => {
    // Deleting stays possible after the plan has ended.
    if (b.op === "delete") return removeId(payload, doc, b.id);
    if (b.op === "deleteAll") return removeAll(payload, doc);
    if (b.op !== "add") throw new PlannerError("Unknown action");
    if (!mayWrite(doc, role)) throw new PlannerError("Your plan has ended, so you can view and delete IDs but not add them", 402);
    return addId(payload, doc, b, { by: "planner", family: String(b.family ?? "") });
  });
});
