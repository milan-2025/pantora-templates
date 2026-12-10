/**
 * Face sorting for wedding photo galleries: the rules, with no database, so they are easy to test.
 *
 * Faces are found in a browser (the couple's, the admin's, or a guest's phone) with face-api (public/vendor/face-*).
 * The browser sends each face as a box (where it is in the photo) and a "face code": 128 numbers, base64 of a
 * Float32Array. Two codes of the same person are close together (Euclidean distance under about 0.6).
 * The server groups faces into people: a face joins the nearest person if it is close enough, else starts a new one.
 * No photo or selfie is ever sent for this; only these numbers.
 */
import { PhotosError } from "@/lib/photos/core";

export const FACE_DIM = 128;
/** base64 of 128 float32 numbers. */
export const VEC_CHARS = Math.ceil((FACE_DIM * 4) / 3) * 4;
/** A face joins a person when it is this close to their average face. */
export const SAME_PERSON = 0.5;
/** A guest's selfie matches a person when it is this close. Centroids are cleaner than single faces, so a bit looser. */
export const FIND_ME = 0.55;
/** People found together with the best match, if they are almost as close (the same person split in two). */
export const FIND_ME_SPREAD = 0.04;
export const MAX_FACES_PER_PHOTO = 40;
export const MAX_ITEMS_PER_CALL = 25;

export type Box = [number, number, number, number];
export type CleanFace = { b: Box; v: string; s: number; vec: Float32Array };
export type PersonVec = { id: string; c: Float32Array; n: number };

export function decodeVec(s: unknown): Float32Array | null {
  if (typeof s !== "string" || s.length !== VEC_CHARS || !/^[A-Za-z0-9+/]+=*$/.test(s)) return null;
  const buf = Buffer.from(s, "base64");
  if (buf.length !== FACE_DIM * 4) return null;
  const out = new Float32Array(FACE_DIM);
  for (let i = 0; i < FACE_DIM; i++) {
    const x = buf.readFloatLE(i * 4);
    if (!Number.isFinite(x) || Math.abs(x) > 10) return null;
    out[i] = x;
  }
  return out;
}

export function encodeVec(v: Float32Array): string {
  const buf = Buffer.alloc(FACE_DIM * 4);
  for (let i = 0; i < FACE_DIM; i++) buf.writeFloatLE(v[i], i * 4);
  return buf.toString("base64");
}

export function dist(a: Float32Array, b: Float32Array) {
  let s = 0;
  for (let i = 0; i < FACE_DIM; i++) {
    const d = a[i] - b[i];
    s += d * d;
  }
  return Math.sqrt(s);
}

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;

/** The faces a browser sent for one photo, checked. Bad entries are dropped; a photo with no faces is fine. */
export function cleanFaces(raw: unknown): CleanFace[] {
  if (!Array.isArray(raw)) throw new PhotosError("Invalid faces");
  const out: CleanFace[] = [];
  for (const f of raw.slice(0, MAX_FACES_PER_PHOTO)) {
    if (!f || typeof f !== "object") continue;
    const { b, v, s } = f as { b?: unknown; v?: unknown; s?: unknown };
    if (!Array.isArray(b) || b.length !== 4 || !b.every((x) => typeof x === "number" && Number.isFinite(x))) continue;
    const [x, y, w, h] = (b as number[]).map((n) => Math.min(1, Math.max(0, n)));
    if (w <= 0 || h <= 0) continue;
    const vec = decodeVec(v);
    if (!vec) continue;
    out.push({ b: [r4(x), r4(y), r4(Math.min(w, 1 - x)), r4(Math.min(h, 1 - y))], v: v as string, s: typeof s === "number" && s >= 0 && s <= 1 ? r4(s) : 0.5, vec });
  }
  return out;
}

/** How good a face is as a person's picture: big and clearly a face. */
export const faceQuality = (f: { b: Box; s: number }) => f.b[2] * f.b[3] * f.s;

/**
 * Puts each face with the nearest person (moving that person's average a little towards it), or starts a new person.
 * New people get ids "new:0", "new:1"… in the order they were started; the caller creates them.
 * `people` is changed in place, so faces later in the same call can join people started earlier in it.
 */
export function assignFaces(faces: { vec: Float32Array }[], people: PersonVec[], threshold = SAME_PERSON) {
  const changed = new Set<string>();
  let fresh = 0;
  const ids = faces.map((f) => {
    let best: PersonVec | null = null;
    let bestD = Infinity;
    for (const p of people) {
      const d = dist(f.vec, p.c);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < threshold) {
      const n = best.n;
      for (let i = 0; i < FACE_DIM; i++) best.c[i] = (best.c[i] * n + f.vec[i]) / (n + 1);
      best.n = n + 1;
      changed.add(best.id);
      return best.id;
    }
    const p = { id: `new:${fresh++}`, c: Float32Array.from(f.vec), n: 1 };
    people.push(p);
    changed.add(p.id);
    return p.id;
  });
  return { ids, changed };
}

/** The average face of a set of faces (for a person after a merge or after faces were taken away). */
export function centroid(vecs: Float32Array[]): Float32Array {
  const c = new Float32Array(FACE_DIM);
  if (!vecs.length) return c;
  for (const v of vecs) for (let i = 0; i < FACE_DIM; i++) c[i] += v[i];
  for (let i = 0; i < FACE_DIM; i++) c[i] /= vecs.length;
  return c;
}

/** Which people a selfie matches: the closest, plus any almost as close (the same person split in two). */
export function matchPeople(selfie: Float32Array, people: PersonVec[], threshold = FIND_ME) {
  const near = people
    .map((p) => ({ id: p.id, d: dist(selfie, p.c) }))
    .filter((x) => x.d < threshold)
    .sort((a, b) => a.d - b.d);
  if (!near.length) return [];
  return near.filter((x) => x.d <= near[0].d + FIND_ME_SPREAD).slice(0, 3).map((x) => x.id);
}

/** What the couple can switch on and off. Everything except `on` starts the way most couples want it. */
export type FaceSettings = { on: boolean; scanUploads: boolean; guestScan: boolean; findMe: boolean; arrange: boolean; download: boolean; consentAt: string | null };
export const FACE_DEFAULTS: FaceSettings = { on: false, scanUploads: true, guestScan: false, findMe: false, arrange: true, download: true, consentAt: null };
const SWITCHES = ["on", "scanUploads", "guestScan", "findMe", "arrange", "download"] as const;

export function faceSettingsOf(raw: unknown): FaceSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const out: FaceSettings = { ...FACE_DEFAULTS, consentAt: typeof r.consentAt === "string" ? r.consentAt : null };
  for (const k of SWITCHES) if (typeof r[k] === "boolean") out[k] = r[k] as boolean;
  return out;
}

/** Applies the couple's changes. Turning face sorting on the first time needs their OK (`consent: true`). */
export function changeFaceSettings(current: unknown, b: Record<string, unknown>, now = new Date()): FaceSettings {
  const s = faceSettingsOf(current);
  for (const k of SWITCHES) if (typeof b[k] === "boolean") s[k] = b[k] as boolean;
  if (s.on && !s.consentAt) {
    if (b.consent !== true) throw new PhotosError("Please tick the box to confirm everyone in your photos is OK with face sorting.");
    s.consentAt = now.toISOString();
  }
  return s;
}

export const cleanName = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
