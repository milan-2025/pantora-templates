import type { Payload } from "payload";
import { getPayloadClient } from "@/lib/cms/queries";
import { PlannerError, counts } from "@/lib/planner/core";
import { route } from "@/lib/planner/http";
import { getProConfig, openWeddings } from "@/lib/planner/pro";
import { getPlans } from "@/lib/planner/server";
import { plannerGallery } from "@/lib/plannerPhotos";
import { appOfInvite, getGuestAppConfig } from "@/lib/guestApp/server";
import { liveState } from "@/lib/invites";
import { getPhotoPlans } from "@/lib/photos/plans";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;
type Limits = Record<string, number | null>;
const COLLECTION = { planner: "planners", guestapp: "guest-apps", gallery: "photo-galleries", studio: "planner-studios" } as const;
const relId = (v: unknown) => String(v && typeof v === "object" ? (v as Doc).id : (v ?? ""));
const byId = <T,>(rows: T[], id: (r: T) => string, name: (r: T) => string, limits: (r: T) => Limits) => Object.fromEntries(rows.map((r) => [id(r), { name: name(r), limits: limits(r) }]));

const getInvite = async (payload: Payload, v: unknown) => (v ? ((await payload.findByID({ collection: "invites", id: relId(v), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null) : null);

/**
 * Admin-only: what the "own limits" boxes in /admin show beside each limit. What every plan gives, and how much this
 * customer uses now. GET ?kind=planner|guestapp|gallery|studio&id=<record>. Reads only; the limits are saved by /admin itself.
 */
export const GET = route(async (req) => {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: req.headers });
  if (!user) throw new PlannerError("Please log in to /admin first.", 401);
  const q = new URL(req.url).searchParams, kind = q.get("kind") as keyof typeof COLLECTION, id = q.get("id") ?? "";
  if (!Object.hasOwn(COLLECTION, kind)) throw new PlannerError("Unknown kind");
  const doc = id ? ((await payload.findByID({ collection: COLLECTION[kind] as never, id, depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null) : null;

  if (kind === "gallery") {
    const { plans } = await getPhotoPlans(payload);
    return {
      plans: byId(plans, (p) => p.id, (p) => p.name, (p) => ({ ownMaxPhotos: p.maxPhotos, ownVideoGb: p.videoGb })),
      used: doc ? { ownMaxPhotos: doc.photoCount ?? 0, ownVideoGb: Math.round((doc.videoMb ?? 0) / 102.4) / 10 } : {},
    };
  }
  if (kind === "guestapp") {
    const { plans } = await getGuestAppConfig(payload), invite = doc ? await getInvite(payload, doc.invite) : null;
    const families = invite ? liveState(invite as never).gu : null;
    return {
      plans: byId(plans, (p) => p.planId, (p) => p.name, (p) => ({ ownFamilies: p.families || null })),
      used: invite ? { ownFamilies: Array.isArray(families) ? families.length : 0 } : {},
    };
  }
  if (kind === "studio") {
    const cfg = await getProConfig(payload);
    return {
      plans: {
        trial: { name: "Free trial", limits: { ownWeddings: cfg.trialWeddings, ownTeam: 1 } },
        ...byId(cfg.plans, (p) => p.id, (p) => p.name, (p) => ({ ownWeddings: p.weddings, ownTeam: p.team })),
      },
      used: doc ? { ownWeddings: await openWeddings(payload, doc), ownTeam: (doc.team ?? []).length } : {},
    };
  }
  const plans = byId(await getPlans(payload), (p) => p.id, (p) => p.name, (p) => ({ ...p.limits, collaborators: p.collaborators }));
  if (!doc) return { plans, used: {} };
  const invite = await getInvite(payload, doc.invite), app = invite ? await appOfInvite(payload, String(invite.id)) : null;
  const gallery = await plannerGallery(payload, doc);
  const links = [
    gallery && { label: "Photo gallery (photos, video)", href: `/admin/collections/photo-galleries/${gallery.id}` },
    app && { label: "Guest app (families)", href: `/admin/collections/guest-apps/${app.id}` },
    doc.studio && { label: "Planner Pro business (weddings, team)", href: `/admin/collections/planner-studios/${doc.studio}` },
  ].filter(Boolean);
  return { plans, used: { ...counts(doc.state), collaborators: (doc.collaborators ?? []).length }, links };
});
