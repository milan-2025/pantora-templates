import "server-only";
import type { Payload } from "payload";
import type { Invite } from "@/payload-types";
import { coupleNames, findInvite, guestEvents, guestSlugs, isLive, liveState, previewOk, previewState, planRank, type Guest, type InviteState } from "@/lib/invites";
import { siteUrl } from "@/lib/structuredData";
import { cleanPdf, familyPages, pagesOf, type PdfConfig, type PdfEvent } from "./design";
import { fileNameFor } from "./edit";
import { linksFor } from "./links";

/** PDFs for each family (their name, only their events) are part of the plans that include personal guest links. */
export const personalOk = (invite: Pick<Invite, "paymentStatus" | "expiresAt" | "plan">) => isLive(invite) && planRank(invite.plan) >= planRank("premium");

export type GuestPdf = {
  invite: Invite; state: InviteState; cfg: PdfConfig; couple: string; names: { b: string; g: string };
  guest: Guest | null; guestSlug: string | null; events: PdfEvent[];
  /** The code of a free preview: watermarked, and replies are not saved. */
  preview?: string;
};

/** What one family's (or the general) PDF shows: always from the version the couple last saved for guests. */
export function guestPdf(invite: Invite, guestSlug?: string | null, preview?: string): GuestPdf {
  const state = preview ? previewState(invite) : liveState(invite);
  const { guest, events } = guestEvents(state, guestSlug && personalOk(invite) ? guestSlug : null);
  return {
    invite, state, cfg: cleanPdf(state.pdf), couple: coupleNames(state), names: { b: String(state.b ?? ""), g: String(state.g ?? "") },
    guest, guestSlug: guest ? guestSlug! : null, events: events as PdfEvent[], preview,
  };
}
/** The same for a visitor: null unless the invite is paid for and running, or this is its free preview link. */
export async function loadGuestPdf(payload: Payload, slug: string, guestSlug?: string | null, preview?: string | null) {
  const invite = await findInvite(payload, slug);
  if (!invite) return null;
  if (isLive(invite)) return guestPdf(invite, guestSlug);
  return previewOk(invite, preview) ? guestPdf(invite, null, preview!) : null;
}

/** null when there is nothing to show, such as a family that isn't invited to any event. */
export async function makePdf(p: GuestPdf) {
  const pages = (p.guest ? familyPages : pagesOf)(p.events, p.cfg, p.state.evm === true);
  if (!pages.length) return null;
  // Loaded only when a PDF is made: the RSVP page and calendar links don't need the drawing code.
  const { renderPdf } = await import("./render");
  const bytes = await renderPdf({
    pages, cfg: p.cfg, names: p.names, guest: p.guest?.n, links: linksFor(siteUrl(), String(p.invite.slug), p.guestSlug, p.preview),
    title: `${p.couple} · ${p.preview ? "Preview" : "Wedding invitation"}`, watermark: Boolean(p.preview),
  });
  return { bytes, name: fileNameFor(p.couple, p.preview ? "Preview" : p.guest?.n) };
}

/** Everyone on the guest list, with the link name their PDF and RSVP page use. */
export function guestsOf(state: InviteState) {
  const gu = (Array.isArray(state.gu) ? state.gu : []) as Guest[], sl = guestSlugs(gu);
  return gu.map((g, i) => ({ guest: g, slug: sl[i] }));
}
/** A Content-Disposition value that keeps names in any script. */
export const disposition = (kind: "inline" | "attachment", name: string) =>
  `${kind}; filename="${name.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "")}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
