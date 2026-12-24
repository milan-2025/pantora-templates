import "server-only";
import type { Payload } from "payload";
import { makePass } from "@/lib/embedPass";
import { deleteAt, graceDays, isOnline } from "@/lib/photos/core";
import { getPhotoPlans, planFor, planOf, roomOut } from "@/lib/photos/plans";
import { createGallery, findGallery, guestLink } from "@/lib/photos/server";
import { canEditSection, normEmail } from "@/lib/planner/core";

/*
 * Wedding planner ↔ wedding photo gallery (/photos): the planner's Photos page.
 * Every planner (free trial or paid) gets a gallery on the Free plan. Its free days start with the first photo; the
 * couple can upgrade any time. The gallery keeps its own plan and end date, separate from the planner's.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;

const DAY = 864e5;

/** The gallery linked to this planner, if any (a deleted one doesn't count). */
export async function plannerGallery(payload: Payload, planner: Doc) {
  if (!planner.photoGallery) return null;
  return findGallery(payload, String(planner.photoGallery));
}

/**
 * The planner's gallery, linked now if it has none: the newest gallery on the owner's email that no other planner
 * uses (so a couple who started on /photos keeps their photos), else a new Free gallery.
 */
export async function ensurePlannerGallery(payload: Payload, planner: Doc) {
  const have = await plannerGallery(payload, planner);
  if (have && have.state !== "purged") return have;
  const email = normEmail(planner.ownerEmail);
  const mine = (await payload.find({
    collection: "photo-galleries",
    where: { and: [{ contactEmail: { equals: email } }, { state: { not_equals: "purged" } }] },
    sort: "-createdAt",
    limit: 10,
    depth: 0,
    overrideAccess: true,
  })).docs as Doc[];
  let g = mine.find((x) => !x.planner || String(x.planner) === String(planner.id)) ?? null;
  if (!g) {
    const st = (planner.state ?? {}) as Doc;
    const date = String(st.settings?.date ?? "");
    const inviteSlug = await linkedInviteSlug(payload, planner);
    const made = await createGallery(
      payload,
      {
        names: String(planner.names || "").trim().length >= 2 ? planner.names : "Our wedding",
        email,
        weddingDate: /^\d{4}-\d\d-\d\d$/.test(date) ? date : undefined,
        source: "planner",
        inviteSlug,
      },
      { quiet: true },
    );
    g = made.gallery as Doc;
  }
  await payload.update({ collection: "photo-galleries", id: g.id, data: { planner: String(planner.id) } as never, depth: 0, overrideAccess: true });
  if (planner.photoGallery !== g.slug) {
    await payload.update({ collection: "planners", id: planner.id, data: { photoGallery: g.slug } as never, depth: 0, overrideAccess: true });
  }
  return g;
}

async function linkedInviteSlug(payload: Payload, planner: Doc) {
  const id = planner.invite && typeof planner.invite === "object" ? planner.invite.id : planner.invite;
  if (!id) return "";
  const inv = (await payload.findByID({ collection: "invites", id: String(id), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null;
  return inv?.slug ? String(inv.slug) : "";
}

/** What the Photos page shows: plan, photos used, days left, the deletion date of an offline gallery, and (for people who may edit) the dashboard. */
export async function photosSummary(payload: Payload, planner: Doc, subject: string, now = Date.now()) {
  const cfg = await getPhotoPlans(payload);
  const free = planOf(cfg, "free");
  const canEdit = canEditSection(planner, subject, "photos");
  const plans = cfg.plans.map((p) => ({ id: p.id, name: p.name, price: p.price, maxPhotos: p.maxPhotos, videoGb: p.videoGb, months: p.months, freeDays: p.freeDays, guestUploads: p.guestUploads, originals: p.originals, tagline: p.tagline, badge: p.badge }));
  const base = { canEdit, plans, freeDays: free.freeDays, freeMax: free.maxPhotos, grace: { free: graceDays("unpaid", cfg), paid: graceDays("paid", cfg) } };
  const g = await plannerGallery(payload, planner);
  if (!g || g.state === "purged") return { linked: false as const, purged: Boolean(g), ...base };
  const plan = planFor(cfg, g);
  const online = isOnline(g, now);
  const paid = g.paymentStatus === "paid";
  return {
    linked: true as const,
    ...base,
    slug: String(g.slug),
    url: guestLink(g),
    names: g.names ?? "",
    plan: plan.id,
    planName: plan.name,
    paid,
    /** null = no limit */
    maxPhotos: roomOut(plan.maxPhotos),
    videoGb: roomOut(plan.videoGb),
    photos: g.photoCount ?? 0,
    videos: g.videoCount ?? 0,
    online,
    state: g.state ?? "active",
    freeStarted: paid || Boolean(g.freeStartedAt || g.expiresAt),
    expiresAt: g.expiresAt ?? null,
    daysLeft: g.expiresAt && online ? Math.max(0, Math.ceil((new Date(g.expiresAt).getTime() - now) / DAY)) : null,
    deleteAt: online ? null : deleteAt(g, cfg),
    /** The couple's dashboard inside the Photos page, opened with a pass that runs out in a few hours. */
    embed: canEdit ? `/p/${g.slug}/manage#k=${makePass("photos", String(g.slug), now)}&em=1` : null,
  };
}
