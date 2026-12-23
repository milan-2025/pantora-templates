import "server-only";
import { getPayloadClient } from "@/lib/cms/queries";
import { coupleNames, findInvite, inviteBlurb, isLive, liveState, ogImage, previewOk, previewState, publicView } from "@/lib/invites";
import { inviteTitle } from "@/lib/shaadi/occasions";
import { studioResponse } from "@/lib/shaadi/page";
import { isBespokeTheme, themeResponse } from "@/lib/shaadi/themes";

// NEXT_PUBLIC_SITE_URL may end in "/": without the trim, links read ".com//i/…".
const site = () => (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/+$/, "");

/**
 * A couple's invite page (/i/<link>, /i/<link>/<guest>) or their editor (/i/<link>/edit).
 * The page itself loads the invite and shows "not live yet" if it isn't paid.
 * Before that, the couple's free preview link (?preview=<code>) shows the latest draft under a watermark.
 * Live invites in a bespoke theme (lib/shaadi/themes) get that theme's own page.
 */
export async function inviteResponse(req: Request, slug: string) {
  let title = "Invitation";
  const og: { image?: string | null; description?: string | null } = {};
  let inline: unknown, preview = false;
  const url = new URL(req.url);
  const isEdit = url.pathname.split("/")[3] === "edit";
  try {
    const invite = await findInvite(await getPayloadClient(), slug);
    // Renamed invite: forward the old link (and any /<guest> part) to the new one.
    if (invite && invite.slug !== slug) {
      const rest = url.pathname.split("/").slice(3).join("/");
      const to = `/i/${encodeURIComponent(invite.slug)}${rest ? `/${rest}` : ""}${url.search}`;
      return new Response(null, { status: 308, headers: { Location: to, "Cache-Control": "no-store" } });
    }
    if (isEdit) return studioResponse("Edit your invite · Pandora Templates", url.pathname, false);
    preview = !isLive(invite) && previewOk(invite, url.searchParams.get("preview"));
    if (invite && (preview || isLive(invite))) {
      const st = preview ? previewState(invite) : liveState(invite);
      // A preview plays the couple's own song too, so they can hear it before paying.
      const plan = preview ? "premium" : invite.plan ?? "basic";
      title = preview ? `Preview: ${coupleNames(st)}` : inviteTitle(st);
      og.image = ogImage(st);
      const gs = (() => { try { return decodeURIComponent(url.pathname.split("/")[3] ?? ""); } catch { return ""; } })();
      const view = publicView(st, gs || null, plan);
      og.description = inviteBlurb(view.state);
      if (isBespokeTheme(st.th) && !st.occ) {
        return themeResponse(
          st.th,
          { title, description: og.description || "You are invited. Tap to open your invitation.", image: og.image || `${site()}/shaadi/og.jpg`, url: site() + url.pathname },
          { state: view.state, guest: view.guest, gs: view.guest ? gs : "", slug: invite.slug, plan, live: !preview },
          preview,
        );
      }
      // The page starts with the invite already in it: no fetch, and never a glimpse of the sample couple.
      inline = { state: view.state, guest: view.guest, plan, ...(preview ? { preview: true } : {}) };
    }
  } catch {
    // keep the generic title
  }
  return studioResponse(isEdit ? "Edit your invite · Pandora Templates" : title, url.pathname, !isEdit, og, { inline, preview });
}
