import { getPayloadClient } from "@/lib/cms/queries";
import { coupleNames, liveState } from "@/lib/invites";
import { GuestAppError, eventsOf, getGuestAppConfig, openApp } from "@/lib/guestApp/server";
import { guestAppHtml, guestAppMessageHtml, htmlResponse } from "@/lib/guestApp/page";

export const dynamic = "force-dynamic";

/** /w/<invite link>: the wedding app's front door. Families open their own link; anyone else can ask to join. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const payload = await getPayloadClient();
  const dev = (await getGuestAppConfig(payload)).devNotice;
  try {
    const { invite, settings } = await openApp(payload, slug);
    const st = liveState(invite);
    const couple = coupleNames(st);
    return htmlResponse(
      guestAppHtml(
        { title: `${couple} · Wedding app`, description: "The wedding app: schedule, stay, camera and more.", devNotice: dev },
        { mode: "join", slug: invite.slug, couple, b: String(st.b ?? ""), g: String(st.g ?? ""), date: String(st.date ?? eventsOf(st)[0]?.d ?? ""), joins: settings.joins },
      ),
    );
  } catch (e) {
    if (e instanceof GuestAppError) return htmlResponse(guestAppMessageHtml("Wedding app", e.message, undefined, dev), e.status);
    console.error("[guestapp-page]", e);
    return htmlResponse(guestAppMessageHtml("Wedding app", "Something went wrong. Please try again.", undefined, dev), 500);
  }
}
