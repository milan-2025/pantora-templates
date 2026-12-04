/** Photo galleries: photo order, album covers, the "new guest photos" email and sample-gallery sign-ups. */
import { describe, it, expect, vi, beforeAll } from "vitest";
import { mkdtempSync } from "fs";
import { tmpdir } from "os";
import path from "path";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/cms/queries", async () => {
  const m = await import("./plannerFakePayload");
  return { getPayloadClient: m.getPayloadClient };
});
const mails: { to: { email: string }[]; subject: string; html?: string }[] = [];
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async (m: any) => { mails.push(m); return { sent: true }; }) }));

import { fakePayload } from "./plannerFakePayload";

const baseFind = fakePayload.find.bind(fakePayload);
fakePayload.find = async (a: any) => {
  const all = await baseFind({ ...a, limit: 1e9 });
  if (a.pagination === false) return { ...all, hasNextPage: false };
  const limit = a.limit ?? 10, page = a.page ?? 1;
  return { docs: all.docs.slice((page - 1) * limit, page * limit), totalDocs: all.totalDocs, hasNextPage: all.docs.length > page * limit };
};

process.env.PAYLOAD_SECRET = "test-secret";
process.env.PHOTOS_LOCAL_DIR = mkdtempSync(path.join(tmpdir(), "photos-x-"));
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost";

let route: any;
let ip = 0;
async function call(p: string, opts: { method?: string; body?: unknown; token?: string; raw?: ArrayBuffer; url?: string } = {}) {
  const url = opts.url ?? `http://localhost/api/photos/${p}`;
  const headers: Record<string, string> = { "x-forwarded-for": `10.8.0.${++ip % 250}`, "content-type": "application/json" };
  if (opts.token) headers["x-edit-token"] = opts.token;
  const method = opts.method ?? (opts.body !== undefined ? "POST" : "GET");
  const req = new NextRequest(url, { method, headers, body: opts.raw ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined) });
  const res: Response = await route[method](req, { params: Promise.resolve({ path: new URL(url).pathname.replace("/api/photos/", "").split("/") }) });
  const text = await res.text();
  let json: any = {};
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json };
}
async function upload(slug: string, token: string, files: any[], guest?: string) {
  const start = guest ? await call(`public/${slug}/upload`, { body: { name: guest, files } }) : await call(`manage/${slug}/upload`, { body: { files }, token });
  if (start.status !== 200) return start;
  for (const [k, it] of start.json.items.entries()) for (const put of it.puts) await call("", { method: "PUT", url: put.url, raw: new Uint8Array(files[k][put.part]).buffer });
  const ids = start.json.items.map((i: any) => i.id);
  return guest ? call(`public/${slug}/done`, { body: { ids, ticket: start.json.ticket } }) : call(`manage/${slug}/done`, { body: { ids }, token });
}
const day = (n: number) => Date.UTC(2026, 0, n);
const names = async (slug: string, album: string) => {
  const pub = await call(`public/${slug}?album=${album}`);
  const m = new Map<string, string>((fakePayload.db["photo-items"] as any[]).map((d) => [String(d.id), d.name]));
  return pub.json.items.map((i: any) => m.get(i.i));
};

describe("photo gallery extras", () => {
  let slug = "", token = "";
  beforeAll(async () => {
    route = await import("@/app/api/photos/[...path]/route");
    const r = await call("create", { body: { names: "Meera & Arjun", email: "meera@example.com", sawDemo: true } });
    ({ slug, token } = r.json);
  });

  it("remembers whether a couple saw the sample gallery before signing up", async () => {
    const other = await call("create", { body: { names: "Sana & Dev", email: "sana@example.com" } });
    const db = fakePayload.db["photo-galleries"] as any[];
    expect(db.find((g) => g.slug === slug).sawDemo).toBe(true);
    expect(db.find((g) => g.slug === other.json.slug).sawDemo).toBe(false);
  });

  it("shows photos in the order taken, lets the couple rearrange them, and can go back to date order", async () => {
    const f = (name: string, d: number) => ({ kind: "photo", name, album: "wedding", d: 100, t: 10, takenAt: day(d) });
    const up = await upload(slug, token, [f("c.jpg", 3), f("a.jpg", 1), f("b.jpg", 2)]);
    expect(up.json.done).toHaveLength(3);
    expect(await names(slug, "wedding")).toEqual(["a.jpg", "b.jpg", "c.jpg"]);

    const byName = (n: string) => String((fakePayload.db["photo-items"] as any[]).find((d) => d.name === n).id);
    const order = ["c.jpg", "a.jpg", "b.jpg"].map(byName);
    expect((await call(`manage/${slug}/items`, { body: { action: "order", ids: order }, token })).status).toBe(200);
    expect(await names(slug, "wedding")).toEqual(["c.jpg", "a.jpg", "b.jpg"]);
    // The dashboard lists them in the same order.
    const m = await call(`manage/${slug}`, { token });
    expect(m.json.items.map((i: any) => i.n)).toEqual(["c.jpg", "a.jpg", "b.jpg"]);

    // A photo added later goes by the time it was taken (after the others here), without undoing the arrangement.
    await upload(slug, token, [f("d.jpg", 4)]);
    expect(await names(slug, "wedding")).toEqual(["c.jpg", "a.jpg", "b.jpg", "d.jpg"]);

    expect((await call(`manage/${slug}/items`, { body: { action: "order", ids: order, reset: true }, token })).status).toBe(200);
    expect(await names(slug, "wedding")).toEqual(["a.jpg", "b.jpg", "c.jpg", "d.jpg"]);

    // Ids from another gallery, or repeated ids, are refused.
    expect((await call(`manage/${slug}/items`, { body: { action: "order", ids: [order[0], "nope"] }, token })).status).toBe(400);
    expect((await call(`manage/${slug}/items`, { body: { action: "order", ids: [order[0], order[0]] }, token })).status).toBe(400);
  });

  it("gives photos from before ordering existed a place by their date", async () => {
    const items = fakePayload.db["photo-items"] as any[];
    const a = items.find((d) => d.name === "a.jpg");
    delete a.position;
    await call(`manage/${slug}`, { token });
    expect(a.position).toBe(day(1));
  });

  it("lets the couple choose each album's cover photo, which guests see on the album tab", async () => {
    const items = fakePayload.db["photo-items"] as any[];
    const b = items.find((d) => d.name === "b.jpg");
    const r = await call(`manage/${slug}/settings`, { body: { albumCover: { album: "wedding", item: String(b.id) } }, token });
    expect(r.status).toBe(200);
    let pub = await call(`public/${slug}?album=wedding`);
    const wedding = () => pub.json.albums.find((x: any) => x.id === "wedding");
    expect(wedding().c).toContain(b.files.t.key);

    // Renaming albums from the album editor (which doesn't send covers) keeps the cover.
    const albums = (await call(`manage/${slug}`, { token })).json.gallery.albums.map((x: any) => ({ id: x.id, name: x.id === "wedding" ? "Pheras" : x.name }));
    expect((await call(`manage/${slug}/settings`, { body: { albums }, token })).status).toBe(200);
    pub = await call(`public/${slug}?album=wedding`);
    expect(wedding().name).toBe("Pheras");
    expect(wedding().c).toContain(b.files.t.key);

    // A photo from another album can't be this album's cover; an empty item goes back to the first photo.
    await upload(slug, token, [{ kind: "photo", name: "h.jpg", album: "haldi", d: 100, t: 10 }]);
    const h = items.find((d) => d.name === "h.jpg");
    expect((await call(`manage/${slug}/settings`, { body: { albumCover: { album: "wedding", item: String(h.id) } }, token })).status).toBe(400);
    await call(`manage/${slug}/settings`, { body: { albumCover: { album: "wedding", item: "" } }, token });
    pub = await call(`public/${slug}?album=wedding`);
    expect(wedding().c).toContain(items.find((d) => d.name === "a.jpg").files.t.key);
  });

  it("emails the couple when guests send photos, at most once every few hours", async () => {
    await call(`manage/${slug}/checkout`, { body: { plan: "premium" }, token });
    await call(`manage/${slug}/verify`, { body: {}, token });
    expect((await call(`manage/${slug}/settings`, { body: { guestUploads: true }, token })).status).toBe(200);
    mails.length = 0;
    const guestMails = () => mails.filter((m) => /guests sent/.test(m.subject));

    expect((await upload(slug, "", [{ kind: "photo", name: "g1.jpg", d: 50, t: 10 }], "Riya")).json.done).toHaveLength(1);
    expect(guestMails()).toHaveLength(1);
    expect(guestMails()[0].subject).toMatch(/1 new photo/);
    expect(guestMails()[0].to[0].email).toBe("meera@example.com");
    expect(guestMails()[0].html).toContain(`/p/${slug}/manage#k=${token}&f=review`);

    await upload(slug, "", [{ kind: "photo", name: "g2.jpg", d: 50, t: 10 }], "Kabir");
    expect(guestMails()).toHaveLength(1); // not again so soon

    const g = (fakePayload.db["photo-galleries"] as any[]).find((x) => x.slug === slug);
    g.guestMailAt = new Date(Date.now() - 7 * 3600e3).toISOString();
    await upload(slug, "", [{ kind: "photo", name: "g3.jpg", d: 50, t: 10 }], "Riya");
    expect(guestMails()).toHaveLength(2);
    expect(guestMails()[1].subject).toMatch(/3 new photos/);

    // The couple's own uploads never send it.
    g.guestMailAt = null;
    await upload(slug, token, [{ kind: "photo", name: "own.jpg", album: "wedding", d: 100, t: 10 }]);
    expect(guestMails()).toHaveLength(2);
  });
});
