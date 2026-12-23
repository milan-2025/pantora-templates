import { describe, it, expect, vi, beforeAll, beforeEach } from "vitest";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
vi.mock("@/lib/cms/queries", async () => {
  const m = await import("./plannerFakePayload");
  return { getPayloadClient: m.getPayloadClient };
});

import { fakePayload } from "./plannerFakePayload";
import { sendWithBrevo } from "@/lib/brevo";
import { DEFAULT_GRACE, deleteAt, freeClockStarts, graceDays } from "@/lib/photos/core";
import { canEditSection, makeToken, sectionAccess } from "@/lib/planner/core";
import { makePass, passValid } from "@/lib/embedPass";

// The shared fake has no pagination: false / page support; the photo code uses both.
const baseFind = fakePayload.find.bind(fakePayload);
fakePayload.find = async (a: any) => {
  const all = await baseFind({ ...a, limit: 1e9 });
  if (a.pagination === false) return { ...all, hasNextPage: false };
  const limit = a.limit ?? 10, page = a.page ?? 1;
  return { docs: all.docs.slice((page - 1) * limit, page * limit), totalDocs: all.totalDocs, hasNextPage: all.docs.length > page * limit };
};

process.env.PAYLOAD_SECRET = "test-secret";
process.env.PHOTOS_LOCAL_DIR = mkdtempSync(path.join(tmpdir(), "planner-photos-"));
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost";
process.env.CRON_SECRET = "cron";

const DAY = 864e5;

describe("gallery waiting period and free clock", () => {
  it("keeps photos 14 days (free) or 31 days (paid) after going offline, editable in admin", () => {
    expect(DEFAULT_GRACE).toEqual({ free: 14, paid: 31 });
    expect(graceDays("unpaid")).toBe(14);
    expect(graceDays("paid")).toBe(31);
    expect(graceDays("paid", { paidGraceDays: 45, freeGraceDays: 10 })).toBe(45);
    expect(graceDays("unpaid", { paidGraceDays: 45, freeGraceDays: 10 })).toBe(10);
    expect(graceDays("unpaid", { freeGraceDays: 0 })).toBe(14);
    expect(deleteAt({ expiresAt: "2027-01-01T00:00:00.000Z", paymentStatus: "paid" })).toBe("2027-02-01T00:00:00.000Z");
    expect(deleteAt({ expiresAt: "2027-01-01T00:00:00.000Z", paymentStatus: "unpaid" })).toBe("2027-01-15T00:00:00.000Z");
    expect(deleteAt({ expiresAt: null })).toBeNull();
  });

  it("a free gallery's clock starts once, with its first photo", () => {
    expect(freeClockStarts({ plan: "free", paymentStatus: "unpaid" })).toBe(true);
    expect(freeClockStarts({ plan: "free", paymentStatus: "unpaid", freeStartedAt: "2027-01-01" })).toBe(false);
    expect(freeClockStarts({ plan: "free", paymentStatus: "unpaid", expiresAt: "2027-01-01" })).toBe(false); // older galleries
    expect(freeClockStarts({ plan: "premium", paymentStatus: "paid" })).toBe(false);
  });
});

describe("planner passes and who may edit", () => {
  it("a pass opens one gallery or invite for a few hours", () => {
    const now = Date.UTC(2027, 0, 1);
    const p = makePass("photos", "aanya-rohan-1a", now);
    expect(p).toMatch(/^[a-f0-9]{64}$/);
    expect(passValid("photos", "aanya-rohan-1a", p, now + 3600e3)).toBe(true);
    expect(passValid("photos", "other-gallery", p, now)).toBe(false);
    expect(passValid("invite", "aanya-rohan-1a", p, now)).toBe(false);
    expect(passValid("photos", "aanya-rohan-1a", p, now + 7 * 3600e3)).toBe(false);
    expect(passValid("photos", "aanya-rohan-1a", p.slice(0, 63) + (p[63] === "a" ? "b" : "a"), now)).toBe(false);
    expect(passValid("photos", "aanya-rohan-1a", "e".repeat(32), now)).toBe(false);
  });

  it("the couple chooses per person; until they do, 'can edit' people may and 'view only' people may not", () => {
    expect(sectionAccess({ role: "editor" }, "photos")).toBe(true);
    expect(sectionAccess({ role: "viewer" }, "invite")).toBe(false);
    expect(sectionAccess({ role: "editor", photos: "no" }, "photos")).toBe(false);
    expect(sectionAccess({ role: "viewer", invite: "yes" }, "invite")).toBe(true);
    const p = { ownerEmail: "o@x.in", collaborators: [{ email: "e@x.in", role: "editor", photos: "no" }, { email: "v@x.in", role: "viewer", invite: "yes" }] };
    expect(canEditSection(p, "O@x.in", "photos")).toBe(true);
    expect(canEditSection(p, "e@x.in", "photos")).toBe(false);
    expect(canEditSection(p, "e@x.in", "invite")).toBe(true);
    expect(canEditSection(p, "v@x.in", "invite")).toBe(true);
    expect(canEditSection(p, "v@x.in", "photos")).toBe(false);
    expect(canEditSection(p, "stranger@x.in", "photos")).toBe(false);
    expect(canEditSection(p, "support:123", "photos")).toBe(false);
  });
});

/* ---------------- end to end: the planner's Photo Gallery and Wedding Invite pages ---------------- */

const PS = { settings: { bride: "Aanya", groom: "Rohan", date: "2027-02-14", city: "Jaipur" }, functions: [{ id: "f1", name: "Wedding", date: "2027-02-14", time: "20:00", venue: "Palace", active: "Yes" }], guests: [] };
const bearer = (email: string) => "Bearer " + makeToken("test-secret", email, 3600e3);
let n = 0;
const ctx = (params: Record<string, unknown>) => ({ params: Promise.resolve(params) as any });
async function json(res: Response) {
  return { status: res.status, json: (await res.json().catch(() => ({}))) as any };
}
const req = (url: string, o: { method?: string; body?: unknown; auth?: string; token?: string; raw?: ArrayBuffer } = {}) =>
  new NextRequest(url, {
    method: o.method ?? (o.body !== undefined ? "POST" : "GET"),
    headers: { "x-forwarded-for": `10.8.0.${++n % 250}`, "content-type": "application/json", ...(o.auth ? { authorization: o.auth } : {}), ...(o.token ? { "x-edit-token": o.token } : {}) },
    body: o.raw ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined),
  });

describe("planner ↔ photo gallery and invite, through the API", () => {
  let server: typeof import("@/lib/planner/server");
  let photosRoute: any, plannerPhotos: any, plannerInvite: any, collab: any;
  beforeAll(async () => {
    photosRoute = await import("@/app/api/photos/[...path]/route");
    plannerPhotos = await import("@/app/api/planner/planners/[id]/photos/route");
    plannerInvite = await import("@/app/api/planner/planners/[id]/invite/route");
    collab = await import("@/app/api/planner/planners/[id]/collaborators/route");
  });
  beforeEach(async () => {
    for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k];
    vi.mocked(sendWithBrevo).mockClear();
    server = await import("@/lib/planner/server");
  });
  const planner = (id: string) => fakePayload.db.planners.find((d: any) => d.id === id);
  const gallery = (slug: string) => fakePayload.db["photo-galleries"].find((d: any) => d.slug === slug);
  const photos = async (id: string, email: string, body?: unknown) =>
    json(await plannerPhotos[body ? "POST" : "GET"](req(`http://localhost/api/planner/planners/${id}/photos`, { auth: bearer(email), body }), ctx({ id })));
  const inviteApi = async (id: string, email: string, body?: unknown) =>
    json(await plannerInvite[body ? "POST" : "GET"](req(`http://localhost/api/planner/planners/${id}/invite`, { auth: bearer(email), body }), ctx({ id })));
  const photosApi = async (p: string, o: { body?: unknown; token?: string; method?: string; raw?: ArrayBuffer; url?: string } = {}) => {
    const url = o.url ?? `http://localhost/api/photos/${p}`;
    const r = req(url, o);
    return json(await photosRoute[r.method](r, ctx({ path: new URL(url).pathname.replace("/api/photos/", "").split("/") })));
  };
  async function addPhoto(slug: string, token: string) {
    const start = await photosApi(`manage/${slug}/upload`, { body: { files: [{ kind: "photo", name: "a.jpg", album: "wedding", d: 1000, t: 100 }] }, token });
    expect(start.status).toBe(200);
    for (const put of start.json.items[0].puts) {
      const r = await photosApi("", { method: "PUT", url: put.url, raw: new Uint8Array(put.part === "t" ? 100 : 1000).buffer });
      expect(r.status).toBe(200);
    }
    return photosApi(`manage/${slug}/done`, { body: { ids: [start.json.items[0].id] }, token });
  }
  async function family() {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    await fakePayload.update({
      collection: "planners",
      id: p.id,
      data: { names: "Aanya & Rohan", collaborators: [{ email: "e@x.in", role: "editor", photos: "no" }, { email: "v@x.in", role: "viewer", invite: "yes" }] },
    });
    return p;
  }

  it("every planner (even on the free trial) starts a free gallery whose days begin with the first photo", async () => {
    const p = await family();
    expect(planner(p.id).status).toBe("trial");
    let r = await photos(p.id, "o@x.in");
    expect(r.json).toMatchObject({ linked: false, canEdit: true, freeDays: 30, freeMax: 300, grace: { free: 14, paid: 31 } });
    expect((await photos(p.id, "e@x.in", { op: "open" })).status).toBe(403); // the couple said no photos for this person
    r = await photos(p.id, "o@x.in", { op: "open" });
    expect(r.json).toMatchObject({ linked: true, plan: "free", paid: false, freeStarted: false, expiresAt: null, online: true, photos: 0 });
    const slug = r.json.slug;
    expect(planner(p.id).photoGallery).toBe(slug);
    expect(gallery(slug)).toMatchObject({ names: "Aanya & Rohan", contactEmail: "o@x.in", source: "planner", planner: String(p.id) });
    expect(vi.mocked(sendWithBrevo)).not.toHaveBeenCalled(); // no welcome email: the planner shows the dashboard
    const pass = r.json.embed.match(/#k=([a-f0-9]{64})&em=1$/)[1];
    expect(r.json.embed.startsWith(`/p/${slug}/manage#k=`)).toBe(true);

    // The dashboard opens with the pass, and the free days start with the first photo
    expect((await photosApi(`manage/${slug}`, { token: pass })).status).toBe(200);
    expect((await photosApi(`manage/${slug}`, { token: makePass("invite", slug) })).status).toBe(403);
    expect((await addPhoto(slug, pass)).json.done).toHaveLength(1);
    const g = gallery(slug);
    expect(g.freeStartedAt).toBeTruthy();
    expect(Math.round((new Date(g.expiresAt).getTime() - Date.now()) / DAY)).toBe(30);
    const startedAt = g.freeStartedAt;
    await addPhoto(slug, pass);
    expect(gallery(slug).freeStartedAt).toBe(startedAt); // only the first photo starts it
    r = await photos(p.id, "o@x.in");
    expect(r.json).toMatchObject({ freeStarted: true, daysLeft: 30, photos: 2, maxPhotos: 300 });

    // View-only family members see the status but get no dashboard
    r = await photos(p.id, "v@x.in");
    expect(r.json).toMatchObject({ linked: true, canEdit: false, embed: null });
    // Opening again links the same gallery
    expect((await photos(p.id, "o@x.in", { op: "open" })).json.slug).toBe(slug);
  });

  it("links a gallery the couple already made on /photos, and keeps a planner's gallery its own", async () => {
    const made = await photosApi("create", { body: { names: "Aanya & Rohan", email: "o@x.in" } });
    expect(made.status).toBe(200);
    expect(made.json).toEqual({ slug: made.json.slug, token: made.json.token });
    expect(gallery(made.json.slug).expiresAt).toBeUndefined(); // free days not started yet
    const p = await family();
    const r = await photos(p.id, "o@x.in", { op: "open" });
    expect(r.json.slug).toBe(made.json.slug);
    // A second planner on the same email doesn't take it over
    const p2 = (await fakePayload.create({ collection: "planners", data: { ownerEmail: "o@x.in", names: "Second", status: "trial", state: PS } })) as any;
    const r2 = await photos(p2.id, "o@x.in", { op: "open" });
    expect(r2.json.slug).not.toBe(made.json.slug);
  });

  it("an offline gallery shows its deletion date, emails the couple, and is deleted after 14 days (free) or 31 (paid)", async () => {
    const p = await family();
    const slug = (await photos(p.id, "o@x.in", { op: "open" })).json.slug;
    const g = gallery(slug);
    const runCron = async () => json(await photosRoute.GET(new NextRequest("http://localhost/api/photos/cron", { headers: { authorization: "Bearer cron" } }), ctx({ path: ["cron"] })));
    g.freeStartedAt = new Date(Date.now() - 31 * DAY).toISOString();
    g.expiresAt = new Date(Date.now() - DAY).toISOString();
    let c = await runCron();
    expect(c.json).toMatchObject({ expired: 1, warned: 1, purged: 0 });
    const mails = vi.mocked(sendWithBrevo).mock.calls.map((x: any) => x[0].subject);
    expect(mails).toContain("Your wedding photo gallery is offline");
    let r = await photos(p.id, "o@x.in");
    expect(r.json).toMatchObject({ online: false, state: "expired" });
    expect(Math.round((new Date(r.json.deleteAt).getTime() - Date.now()) / DAY)).toBe(13);
    // Three days before: a last warning, once
    g.expiresAt = new Date(Date.now() - 12 * DAY).toISOString();
    c = await runCron();
    expect(c.json.warned).toBe(1);
    expect(vi.mocked(sendWithBrevo).mock.calls.at(-1)![0].subject).toMatch(/^Last reminder: your wedding photos will be deleted on /);
    c = await runCron();
    expect(c.json.warned).toBe(0);
    // Day 15: deleted for good; the planner offers a new gallery
    g.expiresAt = new Date(Date.now() - 15 * DAY).toISOString();
    c = await runCron();
    expect(c.json.purged).toBe(1);
    r = await photos(p.id, "o@x.in");
    expect(r.json).toMatchObject({ linked: false, purged: true });

    // A paid gallery waits 31 days
    const p2 = await server.createPlanner(fakePayload, "paid@x.in", PS);
    const s2 = (await photos(p2.id, "paid@x.in", { op: "open" })).json.slug;
    Object.assign(gallery(s2), { plan: "basic", paymentStatus: "paid", expiresAt: new Date(Date.now() - 20 * DAY).toISOString() });
    c = await runCron();
    expect(c.json.purged).toBe(0);
    expect(Math.round((new Date((await photos(p2.id, "paid@x.in")).json.deleteAt).getTime() - Date.now()) / DAY)).toBe(11);
    gallery(s2).expiresAt = new Date(Date.now() - 32 * DAY).toISOString();
    expect((await runCron()).json.purged).toBe(1);
  });

  it("the invite: editing inside the planner for the people the couple chose, with a short-lived editor link", async () => {
    const p = await family();
    expect((await inviteApi(p.id, "e@x.in", { op: "create" })).status).toBe(200); // editors may, unless the couple says no
    const r = await inviteApi(p.id, "v@x.in");
    expect(r.json).toMatchObject({ linked: true, canEdit: true }); // view-only on the planner, but may edit the invite
    const slug = r.json.slug;
    const pass = r.json.embed.match(/^\/i\/[a-z0-9-]+\/edit#k=([a-f0-9]{64})&em=1$/)[1];
    const { authorize } = await import("@/lib/invites");
    const ok = await authorize(new Request("http://x", { headers: { "x-edit-token": pass } }), fakePayload as never, slug);
    expect(ok?.slug).toBe(slug);
    expect(await authorize(new Request("http://x", { headers: { "x-edit-token": makePass("photos", slug) } }), fakePayload as never, slug)).toBeNull();
    // Publishing still needs the invite's own plan
    expect(r.json.live).toBe(false);
    // Only the owner gets the private (permanent) edit link
    expect((await inviteApi(p.id, "v@x.in", { op: "open" })).json.editUrl).toBeUndefined();
    expect((await inviteApi(p.id, "o@x.in", { op: "open" })).json.editUrl).toMatch(/#k=[a-f0-9]{32}$/);

    // The couple takes invite access away from the editor
    const patch = (email: string, as: string, body: object) =>
      collab.PATCH(req(`http://localhost/api/planner/planners/${p.id}/collaborators`, { method: "PATCH", auth: bearer(as), body: { email, ...body } }), ctx({ id: p.id })).then(json);
    expect((await patch("e@x.in", "e@x.in", { invite: false })).status).toBe(403);
    const out = await patch("e@x.in", "o@x.in", { invite: false, photos: true });
    expect(out.json.collaborators).toEqual([
      // login: whether a password login was made for them from this planner's Sharing page (shown to the couple)
      { email: "e@x.in", role: "editor", photos: true, invite: false, ids: false, login: false, hide: [] },
      { email: "v@x.in", role: "viewer", photos: false, invite: true, ids: false, login: false, hide: [] },
    ]);
    expect((await inviteApi(p.id, "e@x.in", { op: "open" })).status).toBe(403);
    expect((await inviteApi(p.id, "e@x.in")).json).toMatchObject({ canEdit: false, embed: null });
    expect((await photos(p.id, "e@x.in", { op: "open" })).status).toBe(200);
    // The planner tells each person what they may edit
    const m = await server.meta(fakePayload as never, planner(p.id), "editor", "e@x.in");
    expect(m.sections).toEqual({ photos: true, invite: false, ids: false });
  });

  it("Shaadi pack checkout: open to a couple using the free gallery, refused once the pack is bought", async () => {
    const { POST } = await import("@/app/api/planner/planners/[id]/checkout/route");
    const buy = async (id: string) => json(await POST(req(`http://localhost/api/planner/planners/${id}/checkout`, { auth: bearer("o@x.in"), body: { plan: "pack" } }), ctx({ id })));
    const p = await family();
    const slug = (await photos(p.id, "o@x.in", { op: "open" })).json.slug;
    expect(planner(p.id).photoGallery).toBe(slug);
    const order = await buy(p.id);
    expect(order).toMatchObject({ status: 200, json: { orderId: expect.any(String), total: 4499 } });
    expect(planner(p.id)).toMatchObject({ orderId: order.json.orderId, orderPack: true, orderBundle: true, orderPaid: false });
    await server.markPlannerPaid(fakePayload as never, order.json.orderId, "pay_1");
    expect(gallery(slug)).toMatchObject({ plan: "premium", paymentStatus: "paid" });
    const again = await buy(p.id);
    expect(again.status).toBeGreaterThanOrEqual(400);
    expect(again.json.error).toMatch(/already has the Shaadi pack/);
    // Older pack orders have no packAt, only the note on their gallery.
    await fakePayload.update({ collection: "planners", id: p.id, data: { packAt: null } });
    expect((await buy(p.id)).json.error).toMatch(/already has the Shaadi pack/);
  });

  it("Shaadi pack: one payment upgrades the free gallery already in use and makes the invite live", async () => {
    const p = await family();
    const slug = (await photos(p.id, "o@x.in", { op: "open" })).json.slug;
    const ip = await import("@/lib/invitePlanner");
    expect((await ip.inviteSummary(fakePayload as never, planner(p.id))).pack.on).toBe(true); // a free gallery isn't the pack
    const fam = (await server.getPlans(fakePayload as never)).find((x) => x.planId === "family")!;
    await fakePayload.update({ collection: "planners", id: p.id, data: { orderId: "ord_pk", orderPlan: fam.id, orderAmount: 5999, orderBundle: true, orderPack: true } });
    await server.markPlannerPaid(fakePayload as never, "ord_pk", "pay_pk");
    expect(planner(p.id)).toMatchObject({ status: "paid", plan: fam.id, photoGallery: slug });
    expect(planner(p.id).packAt).toBeTruthy();
    expect(gallery(slug)).toMatchObject({ plan: "premium", paymentStatus: "paid", state: "active" });
    expect(fakePayload.db["photo-galleries"]).toHaveLength(1);
    const inv = fakePayload.db.invites.find((d: any) => d.id === planner(p.id).invite);
    expect(inv).toMatchObject({ paymentStatus: "paid", plan: "premium" });
    expect((await ip.inviteSummary(fakePayload as never, planner(p.id))).pack.on).toBe(false);
    expect((await photos(p.id, "o@x.in")).json).toMatchObject({ paid: true, plan: "premium", online: true });
  });
});
