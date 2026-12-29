/**
 * Invite themes that are whole pages of their own ("bespoke" themes), not a look applied by the invite maker.
 * The couple still makes and edits the invite in the invite maker (/shaadi): names, families, date, functions,
 * RSVP number. Their guests then get this page, filled in with those details.
 *
 * - Guest pages (/i/<link>, /i/<link>/<guest>) render the theme with the invite inline (no extra request).
 * - The editor shows it live in an iframe (/shaadi/theme/<name>), sending the draft by postMessage.
 * - RSVPs post to /api/shaadi/rsvp/<link>, like every other theme, so they reach a connected wedding planner.
 *
 * Kept free of server-only imports so tests can render it.
 */
import { markPreview } from "@/lib/previewMark";
import { THEME_HTML as CHHATRI } from "./chhatriHtml";
import { escapeHtml as esc } from "@/lib/escapeHtml";
import { THEME_HTML as JALRANG } from "./jalrangHtml";
import { THEME_HTML as BARAAT } from "./baraatHtml";
import { THEME_HTML as HAVELI } from "./haveliHtml";
import { THEME_HTML as KHEL } from "./khelHtml";
import { THEME_HTML as ROSHNI } from "./roshniHtml";
import { THEME_HTML as SAFAR } from "./safarHtml";
import { THEME_HTML as UDAAN } from "./udaanHtml";

/** The arcade themes: one page and engine (themes/arcade), a game each. */
export const ARCADE_THEMES = ["khel", "baraat", "udaan", "haveli"] as const;

/**
 * - chhatri: a client's own card design (envelope, Ganesha, pull-down scroll, chhatri with RSVP).
 * - jalrang: watercolour. The guest taps a pencil sketch and it is painted in; painted cards per event.
 * - roshni: an evening invite. Light a diya, lanterns per event, the moon on the wedding night.
 * - safar: a train ticket in the guest's name; a departure board, a station per event, a stamped reply.
 * - khel, baraat, udaan, haveli: the invite as a pixel arcade game. One invite gives three things: the invitation
 *   page, a 9:16 reel that plays itself (and saves as an MP4) and a game that tells each event's details and the date
 *   piece by piece. Links ending in #card, #reel or #play open straight at one of them.
 *   khel walks and jumps to the wedding, baraat drives there, udaan flies a love letter, haveli builds the house.
 * All but Chhatri draw their art in the page (the arcade ones load their lettering from public/invite-themes/arcade).
 */
export const BESPOKE_THEMES = { chhatri: CHHATRI, jalrang: JALRANG, roshni: ROSHNI, safar: SAFAR, khel: KHEL, baraat: BARAAT, udaan: UDAAN, haveli: HAVELI } as const;
export type BespokeTheme = keyof typeof BESPOKE_THEMES;

export const isBespokeTheme = (t: unknown): t is BespokeTheme => typeof t === "string" && Object.hasOwn(BESPOKE_THEMES, t);

/** Where a theme's images live (public/invite-themes/<name>). */
export const themeAssets = (t: BespokeTheme) => `/invite-themes/${t}`;

/** What a guest page receives: the guest view of the invite (lib/invites publicView), never the guest list. */
export type ThemeInvite = {
  state: Record<string, unknown>;
  guest: { n: string; g: string } | null;
  /** The guest link's last part (/i/<link>/<this>), sent back with the RSVP. */
  gs?: string;
  slug: string;
  plan?: string;
  live: boolean;
};

/** JSON that is safe inside <script>: no "</script>", no "<!--", no line separators that break older parsers. */
export const scriptJson = (v: unknown) =>
  JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

export type ThemeHead = { title: string; description: string; image: string; url: string };

/**
 * The theme's page. With `invite`, a guest page (the invite is inlined and the page starts at once);
 * without it, the editor's preview page, which waits for the couple's draft from the invite maker.
 */
export function themeHtml(theme: BespokeTheme, head: ThemeHead, invite?: ThemeInvite | null) {
  const tags =
    `<title>${esc(head.title)}</title><meta name="robots" content="noindex">` +
    `<meta name="description" content="${esc(head.description)}"><meta property="og:type" content="website">` +
    `<meta property="og:title" content="${esc(head.title)}"><meta property="og:description" content="${esc(head.description)}">` +
    `<meta property="og:url" content="${esc(head.url)}"><meta property="og:image" content="${esc(head.image)}">` +
    `<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:site_name" content="Pandora Templates">` +
    `<meta name="twitter:card" content="summary_large_image">` +
    (invite ? `<script>window.__INVITE__=${scriptJson(invite)};</script>` : "");
  return BESPOKE_THEMES[theme].replace("<!--PT:HEAD-->", () => tags).replaceAll("__A__", themeAssets(theme));
}

export function themeResponse(theme: BespokeTheme, head: ThemeHead, invite?: ThemeInvite | null, preview = false) {
  const html = themeHtml(theme, head, invite);
  return new Response(preview ? markPreview(html) : html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
      // The editor shows the preview page in an iframe; nobody else may frame either page.
      "content-security-policy": "frame-ancestors 'self'",
    },
  });
}
