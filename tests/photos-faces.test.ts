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

import { fakePayload } from "./plannerFakePayload";
import {
  FACE_DIM, VEC_CHARS, assignFaces, changeFaceSettings, cleanFaces, decodeVec, dist, encodeVec, faceSettingsOf, matchPeople,
} from "@/lib/photos/faces";
import { mergePlans } from "@/lib/photos/core";

// The shared fake has no pagination: false / page support; the photo code uses both.
const baseFind = fakePayload.find.bind(fakePayload);
fakePayload.find = async (a: any) => {
  const all = await baseFind({ ...a, limit: 1e9 });
  if (a.pagination === false) return { ...all, hasNextPage: false };
  const limit = a.limit ?? 10, page = a.page ?? 1;
  return { docs: all.docs.slice((page - 1) * limit, page * limit), totalDocs: all.totalDocs, hasNextPage: all.docs.length > page * limit };
};

process.env.PAYLOAD_SECRET = "test-secret";
process.env.PHOTOS_LOCAL_DIR = mkdtempSync(path.join(tmpdir(), "photos-faces-"));
process.env.NEXT_PUBLIC_SITE_URL = "http://localhost";

/* A made-up face code: a random direction (people), or a point near one (the same person in another photo). */
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
function unit(v: Float32Array) {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
}
const person = () => unit(Float32Array.from({ length: FACE_DIM }, rnd));
const near = (p: Float32Array, by = 0.12) => {
  const noise = unit(Float32Array.from({ length: FACE_DIM }, rnd));
  return Float32Array.from(p, (x, i) => x + noise[i] * by);
};
const face = (v: Float32Array, b: number[] = [0.1, 0.1, 0.2, 0.2], s = 0.9) => ({ b, v: encodeVec(v), s });

describe("face rules", () => {
  it("face codes go to base64 and back, and bad ones are refused", () => {
    const v = person();
    const s = encodeVec(v);
    expect(s).toHaveLength(VEC_CHARS);
    expect(dist(decodeVec(s)!, v)).toBeLessThan(1e-6);
    expect(decodeVec(s.slice(4))).toBeNull();
    expect(decodeVec(123)).toBeNull();
    expect(decodeVec(encodeVec(Float32Array.from({ length: FACE_DIM }, () => NaN)))).toBeNull();
  });

  it("cleans boxes and drops broken faces", () => {
    const v = encodeVec(person());
    const out = cleanFaces([
      { b: [-0.1, 0.5, 0.3, 0.9], v, s: 0.8 },
      { b: [0.1, 0.1, 0, 0.1], v },
      { b: [0.1, 0.1, 0.1], v },
      { b: [0.1, 0.1, 0.1, 0.1], v: "nope" },
      null,
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].b).toEqual([0, 0.5, 0.3, 0.5]);
    expect(() => cleanFaces("x")).toThrow();
  });

  it("groups faces of the same person, and keeps different people apart", () => {
    const a = person(), b = person();
    const people: any[] = [];
    const r = assignFaces([{ vec: near(a) }, { vec: near(b) }, { vec: near(a) }, { vec: near(a) }], people);
    expect(r.ids).toEqual(["new:0", "new:1", "new:0", "new:0"]);
    expect(people.find((p) => p.id === "new:0").n).toBe(3);
    // A later call joins the people already there.
    const r2 = assignFaces([{ vec: near(b) }], people);
    expect(r2.ids).toEqual(["new:1"]);
    expect([...r2.changed]).toEqual(["new:1"]);
  });

  it("a selfie finds the right person, or no one", () => {
    const a = person(), b = person();
    const people = [{ id: "A", c: a, n: 5 }, { id: "B", c: b, n: 5 }];
    expect(matchPeople(near(a, 0.2), people)).toEqual(["A"]);
    expect(matchPeople(person(), people)).toEqual([]);
  });

  it("face sorting needs the couple's OK the first time it is turned on", () => {
    expect(faceSettingsOf(undefined).on).toBe(false);
    expect(() => changeFaceSettings({}, { on: true })).toThrow(/tick the box/);
    const s = changeFaceSettings({}, { on: true, consent: true, findMe: true, bogus: true });
    expect(s.on && s.findMe && s.scanUploads).toBe(true);
    expect(s.consentAt).toBeTruthy();
    expect(changeFaceSettings(s, { on: false }).consentAt).toBe(s.consentAt);
    expect(changeFaceSettings({ ...s, on: false }, { on: true }).on).toBe(true);
  });

  it("only Premium and Royal include face sorting by default; the admin can change that", () => {
    expect(mergePlans(null).filter((p) => p.faces).map((p) => p.id)).toEqual(["premium", "royal"]);
    expect(mergePlans([{ planId: "basic", faces: true }, { planId: "royal", faces: false }]).filter((p) => p.faces).map((p) => p.id)).toEqual(["basic", "premium"]);
  });
});

/* ---------------- the API ---------------- */

let route: any;
let ip = 0;
async function call(p: string, opts: { method?: string; body?: unknown; token?: string; pass?: string; raw?: ArrayBuffer; url?: string; cookie?: string } = {}) {
  const url = opts.url ?? `http://localhost/api/photos/${p}`;
  const headers: Record<string, string> = { "x-forwarded-for": `10.8.0.${++ip % 250}`, "content-type": "application/json" };
  if (opts.token) headers["x-edit-token"] = opts.token;
  if (opts.pass) headers["x-gallery-pass"] = opts.pass;
  if (opts.cookie) headers.cookie = opts.cookie;
  const method = opts.method ?? (opts.body !== undefined ? "POST" : "GET");
  const req = new NextRequest(url, { method, headers, body: opts.raw ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined) });
  const pathParts = new URL(url).pathname.replace("/api/photos/", "").split("/");
  const res: Response = await route[method](req, { params: Promise.resolve({ path: pathParts }) });
  const text = await res.text();
  let json: any = {};
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text, headers: res.headers };
}

/** Asks for upload links and PUTs the bytes. Returns the start answer (ids, and the ticket for guests). */
async function startAndPut(slug: string, token: string, files: any[], guest?: string) {
  const start = guest
    ? await call(`public/${slug}/upload`, { body: { name: guest, files } })
    : await call(`manage/${slug}/upload`, { body: { files }, token });
  expect(start.status).toBe(200);
  for (const [k, it] of start.json.items.entries()) {
    for (const put of it.puts) await call("", { method: "PUT", url: put.url, raw: new Uint8Array(files[k][put.part]).buffer });
  }
  return start.json as { items: { id: string }[]; ticket?: string };
}

describe("face sorting API", () => {
  let slug = "", token = "", gid = "";
  const A = person(), B = person();
  let photos: string[] = [];

  beforeAll(async () => {
    route = await import("@/app/api/photos/[...path]/route");
    const r = await call("create", { body: { names: "Meera & Arjun", email: "meera@example.com" } });
    ({ slug, token } = r.json);
    gid = fakePayload.db["photo-galleries"].find((d: any) => d.slug === slug).id;
  });

  it("is a Premium/Royal feature", async () => {
    expect((await call(`manage/${slug}/faces`, { token })).status).toBe(402);
    expect((await call(`manage/${slug}/faces/settings`, { body: { on: true, consent: true }, token })).status).toBe(402);
    const m = await call(`manage/${slug}`, { token });
    expect(m.json.faces).toMatchObject({ allowed: false, on: false });
    await call(`manage/${slug}/checkout`, { body: { plan: "premium" }, token });
    expect((await call(`manage/${slug}/verify`, { body: {}, token })).json.ok).toBe(true);
    expect((await call(`manage/${slug}`, { token })).json.faces.allowed).toBe(true);
  });

  it("needs the couple to turn it on, with their OK", async () => {
    const s = await call(`manage/${slug}/faces`, { body: { items: {} }, token });
    expect(s.status).toBe(409);
    expect((await call(`manage/${slug}/faces/settings`, { body: { on: true }, token })).status).toBe(400);
    const ok = await call(`manage/${slug}/faces/settings`, { body: { on: true, consent: true }, token });
    expect(ok.json.settings).toMatchObject({ on: true, scanUploads: true, guestScan: false, findMe: false });
    // Someone without the key can't.
    expect((await call(`manage/${slug}/faces/settings`, { body: { on: false }, token: "0".repeat(32) })).status).toBe(403);
  });

  it("keeps the faces a browser found, groups them into people, and skips photos already scanned", async () => {
    const up = await startAndPut(slug, token, [{ kind: "photo", name: "1.jpg", d: 10, t: 5 }, { kind: "photo", name: "2.jpg", d: 10, t: 5 }, { kind: "photo", name: "3.jpg", d: 10, t: 5 }]);
    photos = up.items.map((x) => x.id);
    expect((await call(`manage/${slug}/done`, { body: { ids: photos }, token })).json.done).toHaveLength(3);
    const items = {
      [photos[0]]: [face(near(A))],
      [photos[1]]: [face(near(A), [0.1, 0.1, 0.1, 0.1]), face(near(B), [0.5, 0.2, 0.3, 0.4])],
      [photos[2]]: [],
      "not-mine": [face(near(A))],
    };
    const r = await call(`manage/${slug}/faces`, { body: { items }, token });
    expect(r.json).toEqual({ saved: 3, faces: 3 });
    expect((await call(`manage/${slug}/faces`, { body: { items }, token })).json).toEqual({ saved: 0, faces: 0 });

    const m = await call(`manage/${slug}`, { token });
    expect(m.json.items.map((it: any) => it.f).sort()).toEqual([0, 1, 2]);

    const p = await call(`manage/${slug}/faces`, { token });
    expect(p.json.people.map((x: any) => x.items.length)).toEqual([2, 1]);
    const [a, b] = p.json.people;
    expect(a.items.sort()).toEqual([photos[0], photos[1]].sort());
    expect(b.items).toEqual([photos[1]]);
    // In photo 2, B's face is bigger: B is its main person.
    expect(p.json.main[photos[1]]).toBe(b.id);
    expect(p.json.main[photos[0]]).toBe(a.id);
    expect(a.cover.i).toBe(photos[0]);
  });

  it("people can be named, hidden, put together and corrected", async () => {
    let p = (await call(`manage/${slug}/faces`, { token })).json.people;
    const [a, b] = p;
    await call(`manage/${slug}/people`, { body: { action: "rename", id: a.id, name: "  Dadi   ji " }, token });
    await call(`manage/${slug}/people`, { body: { action: "hide", ids: [b.id] }, token });
    p = (await call(`manage/${slug}/faces`, { token })).json.people;
    expect(p.find((x: any) => x.id === a.id).name).toBe("Dadi ji");
    expect(p.find((x: any) => x.id === b.id).hidden).toBe(true);

    // Same person after all: B goes into Dadi ji (who has more faces), keeping her name.
    const merged = await call(`manage/${slug}/people`, { body: { action: "merge", ids: [b.id, a.id] }, token });
    expect(merged.json.id).toBe(a.id);
    p = (await call(`manage/${slug}/faces`, { token })).json.people;
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ id: a.id, name: "Dadi ji", hidden: false });
    expect(p[0].items.sort()).toEqual([photos[0], photos[1]].sort());

    // Not her in photo 2: those faces each become someone new.
    const rm = await call(`manage/${slug}/people`, { body: { action: "remove", id: a.id, items: [photos[1]] }, token });
    expect(rm.json.moved).toBe(2);
    p = (await call(`manage/${slug}/faces`, { token })).json.people;
    expect(p.find((x: any) => x.id === a.id).items).toEqual([photos[0]]);
    expect(p).toHaveLength(3);

    // Another gallery's key can't touch these people.
    const other = (await call("create", { body: { names: "X & Y", email: "xy@example.com" } })).json;
    expect((await call(`manage/${other.slug}/people`, { body: { action: "rename", id: a.id, name: "Hacked" }, token: other.token })).status).toBe(402);
    expect((await call(`manage/${slug}/people`, { body: { action: "rename", id: "nope", name: "x" }, token })).status).toBe(400);
  });

  it("guests find their photos with a selfie, only when the couple allows it", async () => {
    expect((await call(`public/${slug}`)).json.faces).toEqual({ scan: false, findMe: false });
    expect((await call(`public/${slug}/findme`, { body: { v: encodeVec(near(A)) } })).status).toBe(403);
    await call(`manage/${slug}/faces/settings`, { body: { findMe: true }, token });
    expect((await call(`public/${slug}`)).json.faces.findMe).toBe(true);

    const r = await call(`public/${slug}/findme`, { body: { v: encodeVec(near(A, 0.2)) } });
    expect(r.status).toBe(200);
    // Photo 2 has A's face too (taken out of "Dadi ji" above, but still A's face code), so it is found as well.
    expect(r.json.items.map((it: any) => it.i).sort()).toEqual([photos[0], photos[1]].sort());
    expect(r.json.items[0].f).toBeUndefined(); // no face data for guests
    expect((await call(`public/${slug}/findme`, { body: { v: encodeVec(person()) } })).json.items).toEqual([]);
    expect((await call(`public/${slug}/findme`, { body: { v: "bad" } })).status).toBe(400);

    // Hidden photos aren't found.
    await call(`manage/${slug}/items`, { body: { action: "hide", ids: [photos[0], photos[1]] }, token });
    expect((await call(`public/${slug}/findme`, { body: { v: encodeVec(near(A)) } })).json.items).toEqual([]);
    await call(`manage/${slug}/items`, { body: { action: "show", ids: [photos[0], photos[1]] }, token });

    // A PIN-protected gallery needs the PIN first.
    await call(`manage/${slug}/settings`, { body: { pin: "4321" }, token });
    expect((await call(`public/${slug}/findme`, { body: { v: encodeVec(near(A)) } })).status).toBe(401);
    const pass = (await call(`public/${slug}/pin`, { body: { pin: "4321" } })).json.pass;
    expect((await call(`public/${slug}/findme`, { body: { v: encodeVec(near(A)) }, pass })).json.items).toHaveLength(2);
    await call(`manage/${slug}/settings`, { body: { pin: "" }, token });
  });

  it("guests' phones send faces only for the photos they just sent, when the couple allows it", async () => {
    await call(`manage/${slug}/settings`, { body: { guestUploads: true }, token });
    const up = await startAndPut(slug, "", [{ kind: "photo", name: "g.jpg", d: 10, t: 5 }], "Riya");
    const ids = up.items.map((x) => x.id);
    expect((await call(`public/${slug}/done`, { body: { ids, ticket: up.ticket } })).json.done).toHaveLength(1);
    const body = { ids, ticket: up.ticket, items: { [ids[0]]: [face(near(A))], [photos[2]]: [face(near(B))] } };
    expect((await call(`public/${slug}/faces`, { body })).status).toBe(403); // guest scanning is off
    await call(`manage/${slug}/faces/settings`, { body: { guestScan: true }, token });
    expect((await call(`public/${slug}`)).json.faces.scan).toBe(true);
    expect((await call(`public/${slug}/faces`, { body: { ...body, ticket: "0".repeat(64) } })).status).toBe(403);
    expect((await call(`public/${slug}/faces`, { body })).json).toEqual({ saved: 1, faces: 1 });
    // The guest's photo joins Dadi ji; photo 3 (not theirs) stays as it was.
    const p = (await call(`manage/${slug}/faces`, { token })).json.people;
    expect(p.find((x: any) => x.name === "Dadi ji").items).toContain(ids[0]);
    expect(fakePayload.db["photo-items"].find((d: any) => d.id === photos[2]).faces).toBe(0);
  });

  it("deleting a photo deletes its faces; 'Delete all face data' and purging clear everything", async () => {
    const before = fakePayload.db["photo-faces"].length;
    const onPhoto0 = fakePayload.db["photo-faces"].filter((f: any) => f.item === photos[0]).length;
    await call(`manage/${slug}/items`, { body: { action: "delete", ids: [photos[0]] }, token });
    expect(fakePayload.db["photo-faces"]).toHaveLength(before - onPhoto0);

    await call(`manage/${slug}/people`, { body: { action: "reset" }, token });
    expect(fakePayload.db["photo-faces"].filter((f: any) => f.gallery === gid)).toHaveLength(0);
    expect(fakePayload.db["photo-people"].filter((f: any) => f.gallery === gid)).toHaveLength(0);
    const m = await call(`manage/${slug}`, { token });
    expect(m.json.items.every((it: any) => it.f === undefined)).toBe(true);
    // Scanning again works after a reset.
    expect((await call(`manage/${slug}/faces`, { body: { items: { [photos[1]]: [face(near(B))] } }, token })).json.saved).toBe(1);

    const { purgeGalleryFiles } = await import("@/lib/photos/server");
    await purgeGalleryFiles(fakePayload, gid);
    expect(fakePayload.db["photo-faces"].filter((f: any) => f.gallery === gid)).toHaveLength(0);
    expect(fakePayload.db["photo-people"].filter((f: any) => f.gallery === gid)).toHaveLength(0);
  });

  it("the admin opens a couple's dashboard from /admin, logged in only", async () => {
    expect((await call(`admin-open/${gid}`)).status).toBe(401);
    const r = await call(`admin-open/${gid}`, { cookie: "admin=1" });
    expect(r.status).toBe(303);
    expect(r.headers.get("location")).toBe(`/p/${slug}/manage#k=${token}`);
    expect((await call(`admin-open/nope`, { cookie: "admin=1" })).status).toBe(404);
  });
});
