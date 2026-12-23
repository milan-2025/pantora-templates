import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError, normEmail } from "@/lib/planner/core";
import { body, route } from "@/lib/planner/http";
import { addCollaborator, openPlanner, removeCollaborator, resetCollaboratorPassword, setCollaboratorAccess } from "@/lib/planner/server";
import { clientIp, rateLimit } from "@/lib/rateLimit";

// The owner manages the family list; so can Pandora support (an admin who opened the planner from the admin).
const manages = (role: string) => role === "owner" || role === "support";

/**
 * POST { email, role, password? }: the owner (or support) adds a family member. With a password, a login is made
 * for them (see addCollaborator) and the answer's `login` says "made" or "exists" (they already had one).
 */
export const POST = route(async (req, { id }) => {
  if (!rateLimit(`planner-collab:${clientIp(req)}`, 20, 3600_000)) throw new PlannerError("Too many invites. Please try later.", 429);
  const payload = await getPayloadClient();
  const { doc, role } = await openPlanner(req, payload, id);
  if (!manages(role)) throw new PlannerError("Only the planner's owner can invite people", 403);
  const { email, role: r, password } = await body(req);
  return addCollaborator(payload, doc, email, r, { password, by: role });
});

/**
 * PATCH { email, photos?: boolean, invite?: boolean, ids?: boolean, hide?: string[] }: who may edit the photo gallery and the invite,
 * and which pages (budget, vendors, payments, shagun) are hidden from that person.
 * PATCH { email, password }: a new password for a family member whose login was made on this planner.
 */
export const PATCH = route(async (req, { id }) => {
  const payload = await getPayloadClient();
  const { doc, role, subject } = await openPlanner(req, payload, id);
  if (!manages(role)) throw new PlannerError("Only the planner's owner can change this", 403);
  const b = await body(req);
  if (b.password !== undefined) {
    if (!rateLimit(`planner-collab-pw:${clientIp(req)}`, 20, 3600_000)) throw new PlannerError("Too many changes. Please try later.", 429);
    return { collaborators: await resetCollaboratorPassword(payload, doc, b.email, b.password) };
  }
  return { collaborators: await setCollaboratorAccess(payload, doc, b.email, { photos: b.photos, invite: b.invite, 
    // Guests' photo IDs are the couple's call alone: not support's, and not an admin's edit pass.
    ids: role === "owner" && !subject.startsWith("admin:") ? b.ids : undefined,
    hide: b.hide }) };
});

/** DELETE { email }: the owner (or support) removes someone, or a family member leaves. */
export const DELETE = route(async (req, { id }) => {
  const payload = await getPayloadClient();
  const { doc, role, subject } = await openPlanner(req, payload, id);
  const { email } = await body(req);
  if (!manages(role) && normEmail(email) !== normEmail(subject)) throw new PlannerError("Only the planner's owner can remove people", 403);
  return { collaborators: await removeCollaborator(payload, doc, email) };
});
