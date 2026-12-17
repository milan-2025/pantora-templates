import { getPayloadClient } from "@/lib/cms/queries";
import { getPlanConfig } from "@/lib/invites";
import { landingHtml } from "@/lib/shaadi/landing";
import { getReviews } from "@/lib/reviewsServer";
import { packInfo } from "@/lib/invitePlanner";
import { supportWhatsApp } from "@/lib/supportWhatsApp";

export const dynamic = "force-dynamic";

/** Old editor links that carried editor settings in the address (/shaadi?edit=…, ?pv=1) now open the editor. */
const EDITOR_PARAMS = ["edit", "pv", "reel"];

/** The wedding invite maker's landing page. The editor itself is at /shaadi/create. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (EDITOR_PARAMS.some((p) => url.searchParams.has(p))) {
    return Response.redirect(new URL("/shaadi/create" + url.search, url), 307);
  }
  const payload = await getPayloadClient();
  const [cfg, reviews, pack, whatsapp] = await Promise.all([getPlanConfig(payload), getReviews(payload, "invites"), packInfo(payload).catch(() => null), supportWhatsApp(payload, null, "Hi! I have a question about the Pandora wedding invite maker.")]);
  const site = (process.env.NEXT_PUBLIC_SITE_URL || url.origin).replace(/\/+$/, "");
  const html = landingHtml({ plans: cfg.plans, banner: cfg.banner, months: cfg.months, site, qs: url.searchParams.toString(), reviews, v: url.searchParams.get("v"), pack, whatsapp });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
