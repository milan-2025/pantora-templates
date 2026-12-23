import { getPayloadClient } from "@/lib/cms/queries";
import { getPaymentProvider } from "@/lib/payments";
import { PlannerError } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { openPlanner } from "@/lib/planner/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { waOpen } from "@/lib/waAuto/core";
import { markWaPaid, waCancel, waConfig, waInterest, waPage, waReady, waSend } from "@/lib/waAuto/server";

/** The planner's Auto WhatsApp page. While it is "coming soon" this returns only a preview and whether they asked to be told. */
export const GET = route(async (req, { id }) => {
  const payload = await getPayloadClient(), { doc } = await openPlanner(req, payload, id);
  return waPage(payload, doc);
});

/** POST { op }: "interest"; "send" { kind, lang, text, side, guests, known }; "cancel"; "checkout" { pack }, then "verify" { …Razorpay's reply }. */
export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-wa:${clientIp(req)}`, 30, 60_000)) throw new PlannerError("Too many attempts. Please wait a moment.", 429);
  const payload = await getPayloadClient(), { doc, role, subject } = await openPlanner(req, payload, id), b = await body(req);
  if (role !== "owner" && role !== "editor") throw new PlannerError("You can view this planner but not send messages", 403);
  if (b.op === "interest") return waInterest(payload, doc);
  if (b.op === "send") return waSend(payload, doc, subject, role, b);
  if (b.op === "cancel") return waCancel(payload, doc);
  if (b.op === "checkout") {
    if (role !== "owner") throw new PlannerError("Only the planner's owner can buy credits", 403);
    const cfg = await waConfig(payload), pack = cfg.packs.find((p) => p.id === b.pack);
    if (!waOpen(cfg, doc.ownerEmail) || !waReady()) throw new PlannerError("Automatic WhatsApp is coming soon.", 409);
    if (!pack) throw new PlannerError("Pick a pack");
    const order = await getPaymentProvider().createOrder({ amount: pack.price, currency: "INR", customer: { name: doc.names || "Wedding planner", email: doc.ownerEmail, phone: "", city: "" } as never, description: `Wedding planner – ${pack.credits} WhatsApp messages` });
    await payload.update({ collection: "planners", id: doc.id, data: { waOrderId: order.orderId, waOrderCredits: pack.credits, waOrderAmount: pack.price, waOrderPaid: false } as never, depth: 0, overrideAccess: true });
    return { orderId: order.orderId, provider: order.provider, clientData: order.clientData ?? null, total: pack.price };
  }
  if (b.op === "verify") {
    if (!doc.waOrderId) throw new PlannerError("No payment to confirm");
    const r = await getPaymentProvider().verify({ orderId: doc.waOrderId, payload: b });
    if (!r.ok) throw new PlannerError("Payment could not be verified");
    await markWaPaid(payload, doc.waOrderId, r.paymentId);
    return { ok: true };
  }
  throw new PlannerError("Unknown action");
});
