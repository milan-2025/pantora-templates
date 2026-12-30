import { getPayloadClient } from "@/lib/cms/queries";
import { route } from "@/lib/planner/http";
import { getPlans } from "@/lib/planner/server";
import { bundleInfo, packInfo } from "@/lib/invitePlanner";
import { getPhotoPlans, planOf } from "@/lib/photos/plans";
import { getGuestAppConfig } from "@/lib/guestApp/server";
import { guestAppPlanOf } from "@/lib/guestApp/plans";
import { getPlanConfig } from "@/lib/invites";
import { SAMPLE_TESTIMONIALS } from "@/globals/PlannerLanding";
import { getReviews } from "@/lib/reviewsServer";
import { supportWhatsApp } from "@/lib/supportWhatsApp";

type Doc = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Everything the /planner landing page needs: plans, WhatsApp button and the testimonials ticked to show (the Pixel comes from Site settings, via /pt-track.js). */
export const GET = route(async () => {
  const payload = await getPayloadClient();
  let g = ((await payload.findGlobal({ slug: "planner-landing" as never, depth: 0, overrideAccess: true }).catch(() => null)) ?? {}) as Doc;
  if (!g.seededAt) {
    // First visit: put format examples (hidden) into the admin so the owner can see what to fill in.
    const data = { seededAt: new Date().toISOString(), testimonials: g.testimonials?.length ? g.testimonials : SAMPLE_TESTIMONIALS };
    g = ((await payload.updateGlobal({ slug: "planner-landing" as never, data: data as never, overrideAccess: true }).catch(() => null)) ?? { ...g, ...data }) as Doc;
  }
  const plans = (await getPlans(payload)).filter((p) => p.active || p.isTrial);
  const whatsapp = await supportWhatsApp(payload, { number: g.whatsappNumber, message: g.whatsappMessage }, "Hi! I have a question about the Pandora wedding planner.");
  const bundle = await bundleInfo(payload);
  // The invite's own Premium price, so the page can show what the bundle saves.
  const premium = (await getPlanConfig(payload).catch(() => null))?.plans.find((p) => p.id === "premium");
  const pack = await packInfo(payload);
  const photoCfg = await getPhotoPlans(payload);
  const photo = planOf(photoCfg, pack.photoPlan);
  const freePhotos = planOf(photoCfg, "free");
  const guestApp = await getGuestAppConfig(payload);
  // The cheapest plan on sale that has a part of the app, so the page never quotes a price that doesn't include it.
  const cheapest = (part: "chat" | "games") => (guestApp.salesOn ? guestApp.plans.filter((p) => p.price > 0 && !p.contactOnly && p.unlocks.includes(part)).map((p) => p.price).sort((a, b) => a - b)[0] ?? null : null);
  return {
    plans,
    bundle: { on: bundle.on, price: bundle.price, invitePremium: Number(premium?.price) || null },
    pack: { on: pack.on, price: pack.price, photoPlanName: photo.name, photoPrice: photo.price },
    // Every planner includes a free photo gallery (its free days start with the first photo).
    photos: { freeMax: freePhotos.maxPhotos, freeDays: freePhotos.freeDays, freeGraceDays: photoCfg.freeGraceDays, paidGraceDays: photoCfg.paidGraceDays },
    // The wedding guest app: families on its free plan, and what chat and stay details, then games and the camera, start at.
    guestApp: { freeFamilies: guestAppPlanOf(guestApp, "free").families, chatFrom: cheapest("chat"), gamesFrom: cheapest("games") },
    offerText: String(g.offerText ?? "").trim() || null,
    whatsapp,
    // Ticked ones from the landing-page settings, then ticked ones sent from inside the planner (Content → Reviews).
    testimonials: [
      ...(g.testimonials ?? [])
        .filter((t: Doc) => t.show && t.name && t.quote)
        .map((t: Doc) => ({ name: String(t.name), detail: String(t.detail ?? ""), quote: String(t.quote) })),
      ...(await getReviews(payload, "planner")),
    ],
  };
});
