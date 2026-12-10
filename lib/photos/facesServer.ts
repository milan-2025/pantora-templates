import "server-only";
import { timingSafeEqual } from "crypto";
import type { Payload } from "payload";
import { PhotosError, isOnline } from "@/lib/photos/core";
import {
  MAX_ITEMS_PER_CALL, assignFaces, centroid, changeFaceSettings, cleanFaces, cleanName, decodeVec, encodeVec, faceQuality, faceSettingsOf, matchPeople,
  type Box, type CleanFace, type PersonVec,
} from "@/lib/photos/faces";
import { getPhotoPlans, planOf } from "@/lib/photos/plans";
import { albumsOf, guestFaces, guestTicket, itemOut, passOk, sortItems } from "@/lib/photos/server";

/**
 * Face sorting ("People") for wedding photo galleries. Faces are found in a browser; this file keeps them,
 * groups them into people, and answers guests' "Find my photos". See lib/photos/faces.ts for the rules.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;

const G = "photo-galleries" as const;
const I = "photo-items" as const;
const F = "photo-faces" as const;
const P = "photo-people" as const;

type Cover = { i: string; b: Box; q: number };

async function facesAllowed(payload: Payload, g: Doc) {
  const plan = planOf(await getPhotoPlans(payload), g.plan);
  if (!plan.faces) throw new PhotosError("Face sorting comes with the Premium and Royal plans.", 402);
  return plan;
}

async function facesOn(payload: Payload, g: Doc) {
  const plan = await facesAllowed(payload, g);
  const s = faceSettingsOf(g.faceSettings);
  if (!s.on) throw new PhotosError("Face sorting is switched off for this gallery.", 409);
  return { plan, s };
}

/** The couple (or admin) switches face sorting and its parts on or off. */
export async function saveFaceSettings(payload: Payload, g: Doc, b: Doc) {
  await facesAllowed(payload, g);
  const next = changeFaceSettings(g.faceSettings, b);
  await payload.update({ collection: G, id: g.id, data: { faceSettings: next } as never, overrideAccess: true, depth: 0 });
  g.faceSettings = next;
  return { ok: true, settings: next };
}

async function loadPeople(payload: Payload, galleryId: string): Promise<(PersonVec & { cover: Cover | null })[]> {
  const docs = (await payload.find({ collection: P, where: { gallery: { equals: galleryId } }, pagination: false, depth: 0, overrideAccess: true, select: { c: true, n: true, cover: true } as never })).docs as Doc[];
  return docs.flatMap((d) => {
    const c = decodeVec(d.c);
    return c ? [{ id: String(d.id), c, n: Math.max(1, Number(d.n) || 1), cover: (d.cover as Cover) ?? null }] : [];
  });
}

/**
 * Keeps the faces a browser found: `items` is { itemId: [{ b, v, s }] } for up to 25 photos of this gallery.
 * Photos already scanned are skipped (so a retry or two open tabs do no harm). `only` limits which photos
 * may be sent (a guest may only send faces for the photos they just uploaded).
 */
export async function saveFaces(payload: Payload, g: Doc, raw: unknown, only?: string[]) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new PhotosError("Invalid faces");
  const entries = Object.entries(raw as Record<string, unknown>).slice(0, MAX_ITEMS_PER_CALL);
  const ids = entries.map(([id]) => String(id)).filter((id) => !only || only.includes(id));
  if (!ids.length) return { saved: 0, faces: 0 };
  const docs = (await payload.find({
    collection: I,
    where: { gallery: { equals: g.id }, id: { in: ids }, kind: { equals: "photo" }, status: { not_equals: "pending" }, or: [{ faces: { exists: false } }, { faces: { equals: null } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })).docs as Doc[];
  if (!docs.length) return { saved: 0, faces: 0 };
  const byId = new Map(entries);
  const found: { item: string; f: CleanFace }[] = [];
  const counts = new Map<string, number>();
  for (const d of docs) {
    const list = cleanFaces(byId.get(String(d.id)));
    counts.set(String(d.id), list.length);
    for (const f of list) found.push({ item: String(d.id), f });
  }

  const people = await loadPeople(payload, String(g.id));
  const { ids: who, changed } = assignFaces(found.map((x) => x.f), people);
  // Each person's picture: their clearest face.
  const covers = new Map<string, Cover | null>(people.map((p) => [p.id, p.cover]));
  found.forEach((x, k) => {
    const q = faceQuality(x.f), cur = covers.get(who[k]);
    if (!cur || q > cur.q) {
      covers.set(who[k], { i: x.item, b: x.f.b, q });
      changed.add(who[k]);
    }
  });
  const realId = new Map<string, string>();
  for (const p of people) {
    if (!changed.has(p.id)) continue;
    const data = { c: encodeVec(p.c), n: p.n, cover: covers.get(p.id) ?? null };
    if (p.id.startsWith("new:")) {
      const made = await payload.create({ collection: P, data: { gallery: g.id, ...data } as never, overrideAccess: true, depth: 0 });
      realId.set(p.id, String(made.id));
    } else {
      await payload.update({ collection: P, id: p.id, data: data as never, overrideAccess: true, depth: 0 });
    }
  }
  for (let k = 0; k < found.length; k++) {
    const { item, f } = found[k];
    await payload.create({ collection: F, data: { gallery: g.id, item, person: realId.get(who[k]) ?? who[k], box: f.b, v: f.v, s: f.s } as never, overrideAccess: true, depth: 0 });
  }
  for (const [id, n] of counts) await payload.update({ collection: I, id, data: { faces: n } as never, overrideAccess: true, depth: 0 });
  return { saved: counts.size, faces: found.length };
}

/** The couple scans photos from their dashboard (or the admin does, from theirs). */
export async function scanFromDashboard(payload: Payload, g: Doc, raw: unknown) {
  await facesOn(payload, g);
  return saveFaces(payload, g, raw);
}

/** A guest's phone sends the faces of the photos it just uploaded, with the ticket it got for them. */
export async function scanFromGuest(payload: Payload, g: Doc, b: Doc) {
  const plan = planOf(await getPhotoPlans(payload), g.plan);
  const allowed = guestFaces(g, plan);
  if (!allowed?.scan) throw new PhotosError("Not allowed", 403);
  const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, 50);
  const want = guestTicket(String(g.id), ids), given = String(b.ticket ?? "");
  if (!ids.length || want.length !== given.length || !timingSafeEqual(Buffer.from(want), Buffer.from(given))) throw new PhotosError("Not allowed", 403);
  return saveFaces(payload, g, b.items, ids);
}

/**
 * Everyone found in the gallery, most photos first, with the photos each is in.
 * `main` gives each photo's main person (the biggest face), for "Arrange by person".
 */
export async function peopleView(payload: Payload, g: Doc) {
  await facesAllowed(payload, g);
  const [faces, people] = await Promise.all([
    payload.find({ collection: F, where: { gallery: { equals: g.id } }, pagination: false, depth: 0, overrideAccess: true, select: { item: true, person: true, box: true } as never }),
    payload.find({ collection: P, where: { gallery: { equals: g.id } }, pagination: false, depth: 0, overrideAccess: true, select: { name: true, hidden: true, cover: true } as never }),
  ]);
  const itemsOf = new Map<string, Set<string>>();
  const main: Record<string, string> = {}, mainArea: Record<string, number> = {};
  for (const f of faces.docs as Doc[]) {
    const p = String(f.person ?? ""), it = String(typeof f.item === "object" ? f.item?.id : f.item);
    if (!p) continue;
    if (!itemsOf.has(p)) itemsOf.set(p, new Set());
    itemsOf.get(p)!.add(it);
    const area = Array.isArray(f.box) ? Number(f.box[2]) * Number(f.box[3]) : 0;
    if (!(it in mainArea) || area > mainArea[it]) {
      mainArea[it] = area;
      main[it] = p;
    }
  }
  const out = (people.docs as Doc[])
    .map((p) => {
      const items = [...(itemsOf.get(String(p.id)) ?? [])];
      const cover = p.cover as Cover | null;
      return { id: String(p.id), name: p.name ?? "", hidden: Boolean(p.hidden), items, cover: cover ? { i: cover.i, b: cover.b } : null };
    })
    .filter((p) => p.items.length > 0)
    .sort((a, b) => b.items.length - a.items.length || a.id.localeCompare(b.id));
  return { people: out, main };
}

async function facesOfPeople(payload: Payload, g: Doc, ids: string[]) {
  return (await payload.find({ collection: F, where: { gallery: { equals: g.id }, person: { in: ids } }, pagination: false, depth: 0, overrideAccess: true })).docs as Doc[];
}

/** Recomputes a person's average face, face count and picture from the faces they have now. Deletes them if none are left. */
async function refreshPerson(payload: Payload, g: Doc, id: string) {
  const faces = await facesOfPeople(payload, g, [id]);
  if (!faces.length) {
    await payload.delete({ collection: P, where: { id: { equals: id }, gallery: { equals: g.id } }, overrideAccess: true });
    return;
  }
  const vecs = faces.map((f) => decodeVec(f.v)).filter((v): v is Float32Array => Boolean(v));
  let cover: Cover | null = null;
  for (const f of faces) {
    const q = faceQuality({ b: f.box as Box, s: Number(f.s) || 0.5 });
    if (!cover || q > cover.q) cover = { i: String(typeof f.item === "object" ? f.item?.id : f.item), b: f.box as Box, q };
  }
  await payload.update({ collection: P, id, data: { c: encodeVec(centroid(vecs)), n: vecs.length, cover } as never, overrideAccess: true, depth: 0 });
}

/** Rename, hide/show, merge people, take wrong photos out of a person, or delete all face data. */
export async function peopleAction(payload: Payload, g: Doc, b: Doc) {
  await facesAllowed(payload, g);
  if (b.action === "reset") {
    await payload.delete({ collection: F, where: { gallery: { equals: g.id } }, overrideAccess: true });
    await payload.delete({ collection: P, where: { gallery: { equals: g.id } }, overrideAccess: true });
    await payload.update({ collection: I, where: { gallery: { equals: g.id }, faces: { exists: true } }, data: { faces: null } as never, overrideAccess: true, depth: 0 });
    return { ok: true };
  }
  const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map(String).filter(Boolean).slice(0, 200);
  if (!ids.length) throw new PhotosError("Choose someone first");
  const mine = (await payload.find({ collection: P, where: { gallery: { equals: g.id }, id: { in: ids } }, pagination: false, depth: 0, overrideAccess: true })).docs as Doc[];
  if (mine.length !== ids.length) throw new PhotosError("Some of these people aren't in this gallery any more. Reload the page and try again.");

  if (b.action === "rename") {
    await payload.update({ collection: P, id: ids[0], data: { name: cleanName(b.name) } as never, overrideAccess: true, depth: 0 });
    return { ok: true };
  }
  if (b.action === "hide" || b.action === "show") {
    await payload.update({ collection: P, where: { gallery: { equals: g.id }, id: { in: ids } }, data: { hidden: b.action === "hide" } as never, overrideAccess: true, depth: 0 });
    return { ok: true };
  }
  if (b.action === "merge") {
    if (ids.length < 2) throw new PhotosError("Choose at least two people to put together");
    // Keep the name the couple gave (the first named one), and the person with the most faces.
    const keep = [...mine].sort((x, y) => (Number(y.n) || 0) - (Number(x.n) || 0))[0];
    const name = cleanName(b.name) || mine.map((m) => cleanName(m.name)).find(Boolean) || "";
    const others = ids.filter((id) => id !== String(keep.id));
    await payload.update({ collection: F, where: { gallery: { equals: g.id }, person: { in: others } }, data: { person: String(keep.id) } as never, overrideAccess: true, depth: 0 });
    await payload.delete({ collection: P, where: { gallery: { equals: g.id }, id: { in: others } }, overrideAccess: true });
    await payload.update({ collection: P, id: keep.id, data: { name, hidden: false } as never, overrideAccess: true, depth: 0 });
    await refreshPerson(payload, g, String(keep.id));
    return { ok: true, id: String(keep.id) };
  }
  if (b.action === "remove") {
    // "Not this person": their faces in these photos each become someone new.
    const items = (Array.isArray(b.items) ? b.items : []).map(String).slice(0, 2000);
    if (!items.length) throw new PhotosError("Choose some photos first");
    const faces = (await payload.find({ collection: F, where: { gallery: { equals: g.id }, person: { equals: ids[0] }, item: { in: items } }, pagination: false, depth: 0, overrideAccess: true })).docs as Doc[];
    for (const f of faces) {
      const v = decodeVec(f.v);
      if (!v) continue;
      const made = await payload.create({
        collection: P,
        data: { gallery: g.id, c: f.v, n: 1, cover: { i: String(typeof f.item === "object" ? f.item?.id : f.item), b: f.box, q: faceQuality({ b: f.box as Box, s: Number(f.s) || 0.5 }) } } as never,
        overrideAccess: true,
        depth: 0,
      });
      await payload.update({ collection: F, id: f.id, data: { person: String(made.id) } as never, overrideAccess: true, depth: 0 });
    }
    await refreshPerson(payload, g, ids[0]);
    return { ok: true, moved: faces.length };
  }
  throw new PhotosError("Unknown action");
}

/**
 * A guest's selfie, as a face code made on their phone (the selfie itself never leaves it, and the code isn't kept):
 * the photos of the people it matches that guests can see.
 */
export async function findMe(payload: Payload, g: Doc, pass: string | null, v: unknown) {
  if (!isOnline(g)) throw new PhotosError("This gallery is resting for now.", 410);
  if (!passOk(g, pass)) throw new PhotosError("Type the gallery PIN first", 401);
  const plan = planOf(await getPhotoPlans(payload), g.plan);
  if (!guestFaces(g, plan)?.findMe) throw new PhotosError("Not available in this gallery", 403);
  const selfie = decodeVec(v);
  if (!selfie) throw new PhotosError("We couldn't read your selfie. Please try another one.");
  const people = await loadPeople(payload, String(g.id));
  const match = matchPeople(selfie, people);
  if (!match.length) return { items: [] };
  const faces = await facesOfPeople(payload, g, match);
  const itemIds = [...new Set(faces.map((f) => String(typeof f.item === "object" ? f.item?.id : f.item)))].slice(0, 2000);
  const albums = albumsOf(g).map((a) => a.id);
  const docs = (await payload.find({
    collection: I,
    where: { gallery: { equals: g.id }, id: { in: itemIds }, status: { equals: "ready" }, album: { in: albums } },
    pagination: false,
    sort: sortItems,
    depth: 0,
    overrideAccess: true,
  })).docs as Doc[];
  const download = g.allowDownload !== false;
  return {
    items: docs.map((d) => {
      const o = itemOut(d, { originals: download && plan.originals, full: false });
      if (!download) delete o.o;
      return o;
    }),
  };
}
