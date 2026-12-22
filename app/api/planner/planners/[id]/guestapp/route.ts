import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError, canEditSection } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { openPlanner } from "@/lib/planner/server";
import { linkedInvite } from "@/lib/invitePlanner";
import { getPaymentProvider } from "@/lib/payments";
import { appOfInvite, getGuestAppConfig, hostAction, hostSummary, markGuestAppPaid } from "@/lib/guestApp/server";
import { guestAppPlanOf } from "@/lib/guestApp/plans";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/**
 * The planner's Guest App page: the wedding app each family opens from WhatsApp (/w/<invite link>/<family key>).
 * GET: plans and prices, the app's plan and settings, family links (for people who may edit the invite), join
 * requests, recent chat and camera photos.
 */
export const GET = route(async (req, { id }) => {
  const payload = await getPayloadClient();
  const { doc, subject } = await openPlanner(req, payload, id);
  const canEdit = canEditSection(doc, subject, "invite");
  return { ...(await hostSummary(payload, await linkedInvite(payload, doc), canEdit)), canEdit, owner: doc.ownerEmail === subject };
});

/**
 * POST { op }: "start", "settings" { settings }, "news" { text }, "hide"/"show" { id }, "approve"/"decline" { id },
 * "photo" { id, status }, games: "poll" { q, type, o }, "pollClose"/"pollOpen" { id }, "pollAnswer" { id, answer },
 * "pin" { id, on }, "winners" (post the leaderboard), "trial" (one free Royal trial), and paying for a plan:
 * "checkout" { plan } then "verify" { …Razorpay's reply }.
 */
export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-guestapp:${clientIp(req)}`, 60, 60_000)) throw new PlannerError("Too many attempts. Please wait a moment.", 429);
  const payload = await getPayloadClient();
  const { doc, role, subject } = await openPlanner(req, payload, id);
  if (!canEditSection(doc, subject, "invite")) throw new PlannerError("The couple hasn't given you access to the wedding invite and guest app", 403);
  const b = await body(req);
  const invite = await linkedInvite(payload, doc);
  if (b.op === "checkout" || b.op === "verify") {
    if (role !== "owner") throw new PlannerError("Only the planner's owner can pay for a plan", 403);
    const app = invite ? await appOfInvite(payload, String(invite.id)) : null;
    if (!app) throw new PlannerError("Switch the guest app on first.", 409);
    if (b.op === "verify") {
      if (!app.orderId) throw new PlannerError("No payment to confirm", 400);
      const result = await getPaymentProvider().verify({ orderId: app.orderId, payload: b });
      if (!result.ok) throw new PlannerError("Payment could not be verified", 400);
      await markGuestAppPaid(payload, app.orderId, result.paymentId);
      return { ok: true };
    }
    const cfg = await getGuestAppConfig(payload);
    if (!cfg.salesOn) throw new PlannerError("Guest app plans aren't on sale online yet. Please message us to get one.", 409);
    const plan = guestAppPlanOf(cfg, String(b.plan ?? ""));
    if (plan.planId !== b.plan || plan.contactOnly || plan.price < 1) throw new PlannerError("Please pick a plan");
    const order = await getPaymentProvider().createOrder({
      amount: plan.price,
      currency: "INR",
      customer: { name: doc.names || "Wedding guest app", email: doc.ownerEmail, phone: "", city: "" } as never,
      description: `Wedding guest app – ${plan.name} plan`,
    });
    await payload.update({ collection: "guest-apps", id: app.id, data: { orderId: order.orderId, orderPlan: plan.planId, orderAmount: plan.price, orderPaid: false, checkoutAt: new Date().toISOString() } as never, overrideAccess: true, depth: 0 });
    return { orderId: order.orderId, provider: order.provider, clientData: order.clientData ?? null, total: plan.price };
  }
  return hostAction(payload, doc, invite, b);
});
