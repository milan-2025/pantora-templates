import { getPayloadClient } from "@/lib/cms/queries";
import { coupleNames } from "@/lib/invites";
import { GuestAppError, getGuestAppConfig, openAsGuest, openScreen, startView } from "@/lib/guestApp/server";
import { guestAppHtml, guestAppMessageHtml, htmlResponse } from "@/lib/guestApp/page";

export const dynamic = "force-dynamic";

/** /w/<invite link>/<family key>: a family's wedding app (the link the couple sends on WhatsApp). */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string; key: string }> }) {
  const { slug, key } = await params;
  const payload = await getPayloadClient();
  const dev = (await getGuestAppConfig(payload)).devNotice;
  try {
    // The venue screen (projector or TV) has its own link from the planner.
    const scr = await openScreen(payload, slug, decodeURIComponent(key));
    if (scr) {
      const couple = coupleNames(scr.state);
      return htmlResponse(
        guestAppHtml(
          { title: `${couple} · Wedding screen`, description: "Photos, scores and the live poll for the venue screen." },
          { mode: "screen", slug: scr.invite.slug, key: decodeURIComponent(key), couple, b: String(scr.state.b ?? ""), g: String(scr.state.g ?? ""), events: scr.events, features: scr.features },
        ),
      );
    }
    const ctx = await openAsGuest(payload, slug, decodeURIComponent(key));
    const view = await startView(payload, ctx);
    const base = `/w/${encodeURIComponent(ctx.invite.slug)}/${encodeURIComponent(decodeURIComponent(key))}`;
    return htmlResponse(
      guestAppHtml(
        { title: `${view.couple} · Wedding app`, description: `For ${ctx.name}: the schedule, your stay and more.`, manifest: `${base}/manifest`, devNotice: dev },
        { ...view, key: decodeURIComponent(key), mode: "app" },
      ),
    );
  } catch (e) {
    if (e instanceof GuestAppError) {
      if (e.message === "pending") return htmlResponse(guestAppMessageHtml("Almost there", "The couple hasn't let you in yet. Please check again soon.", undefined, dev), 409);
      return htmlResponse(guestAppMessageHtml("Wedding app", e.message, e.status === 403 ? `/w/${encodeURIComponent(slug)}` : undefined, dev), e.status);
    }
    console.error("[guestapp-page]", e);
    return htmlResponse(guestAppMessageHtml("Wedding app", "Something went wrong. Please try again.", undefined, dev), 500);
  }
}
