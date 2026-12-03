import { getPayloadClient } from "@/lib/cms/queries";
import { makePass } from "@/lib/embedPass";
import { PlannerError, canEditSection } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { openPlanner } from "@/lib/planner/server";
import {
  connectInvite, createInviteFor, editUrlOf, inviteSummary, linkedInvite, parseEditLink, reviewReply, syncInvite,
} from "@/lib/invitePlanner";
import { clientIp, rateLimit } from "@/lib/rateLimit";

type Doc = Record<string, unknown>;

/**
 * Who may edit the invite (the owner, and the family members the couple chose in Sharing), and for them the
 * editor link shown inside the planner's Invite page: a pass that runs out in a few hours (GET again for a new one).
 */
function access(summary: Doc, doc: Doc, subject: string) {
  const canEdit = canEditSection(doc, subject, "invite");
  const slug = summary.linked ? String(summary.slug) : "";
  return { canEdit, embed: canEdit && slug ? `/i/${slug}/edit#k=${makePass("invite", slug)}&em=1` : null };
}

/**
 * The planner's wedding invite (from the invite maker at /shaadi).
 * GET: whether one is connected, its link, personal links per family, replies waiting for review, and the editor
 * (for people who may edit it). Editing is free; publishing it needs the invite's own plan.
 */
export const GET = route(async (req, { id }) => {
  const payload = await getPayloadClient();
  const { doc, subject } = await openPlanner(req, payload, id);
  const s = await inviteSummary(payload, doc);
  return { ...s, ...access(s, doc, subject) };
});

/**
 * POST { op }:
 * - "create": make the invite from the planner (names, date, functions, families), or open the existing one.
 * - "open": the editor link (owner and the family members the couple lets edit the invite).
 * - "connect" { link }: connect an invite made on its own, proven with its private edit link.
 * - "review" { rsvp, action: "match" | "add" | "ignore", family }: an RSVP nobody could match.
 * - "sync": push the planner's guests and functions to the invite now.
 */
export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-invite:${clientIp(req)}`, 60, 60_000)) throw new PlannerError("Too many attempts. Please wait a moment.", 429);
  const payload = await getPayloadClient();
  const { doc, role, subject } = await openPlanner(req, payload, id);
  const b = await body(req);
  const op = String(b.op ?? "");
  const invite_ = op === "create" || op === "open" || op === "connect";
  if (invite_ ? !canEditSection(doc, subject, "invite") : role !== "owner" && role !== "editor") {
    throw new PlannerError(invite_ ? "The couple hasn't given you access to edit the invite" : "Only the owner or family members who can edit can do this", 403);
  }

  if (op === "create" || op === "open") {
    let invite = await linkedInvite(payload, doc);
    if (!invite) {
      if (op === "open") throw new PlannerError("There's no invite yet", 404);
      // Every planner may make its invite, whatever the planner's own plan: editing is free, publishing is paid.
      invite = await createInviteFor(payload, doc);
      const fresh = await payload.findByID({ collection: "planners", id, depth: 0, overrideAccess: true });
      invite = (await syncInvite(payload, fresh as never)) ?? invite;
    }
    const s = await inviteSummary(payload, { ...doc, invite: invite.id });
    // The private edit link (kept forever) only for the owner; family members get the short-lived editor link.
    return { ...(role === "owner" ? { editUrl: editUrlOf(invite) } : {}), ...s, ...access(s, doc, subject) };
  }

  if (op === "connect") {
    const parts = parseEditLink(b.link, b.slug, b.token);
    if (!parts) throw new PlannerError("Paste the private edit link of your invite (it ends with #k=…)");
    const invite = await connectInvite(payload, doc, subject, role, parts.slug, parts.token);
    const fresh = await payload.findByID({ collection: "planners", id, depth: 0, overrideAccess: true });
    const s = await inviteSummary(payload, fresh as never);
    return { imported: (invite as { imported?: number }).imported ?? 0, ...s, ...access(s, fresh as unknown as Doc, subject) };
  }

  if (op === "review") {
    if (typeof b.rsvp !== "string") throw new PlannerError("Invalid reply");
    await reviewReply(payload, doc, subject, role, b.rsvp, String(b.action ?? ""), typeof b.family === "string" ? b.family : undefined);
    const fresh = await payload.findByID({ collection: "planners", id, depth: 0, overrideAccess: true });
    return inviteSummary(payload, fresh as never);
  }

  if (op === "sync") {
    await syncInvite(payload, doc);
    return inviteSummary(payload, doc);
  }

  throw new PlannerError("Unknown action");
});
