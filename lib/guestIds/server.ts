import "server-only";
import { randomBytes } from "crypto";
import type { Payload } from "payload";
import sharp from "sharp";
import { StorageNotConfigured, deleteObjects, getObject, putObject } from "@/lib/photos/s3";
import { ID_TYPES, MAX_PER_FAMILY, MAX_UPLOAD, deleteAt, familiesStaying, idSettings, idType, lastDay, seal, unseal } from "./core";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;
const C = "guest-ids" as const;
const secret = () => process.env.PAYLOAD_SECRET || "dev-secret-change-me";
const str = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const idOf = (v: unknown) => String(v && typeof v === "object" ? (v as Doc).id : (v ?? ""));
const keyOf = (planner: string, ref: string) => `i/${planner}/${ref}/f.bin`;

export class GuestIdError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
const storage = async <T>(fn: () => Promise<T>): Promise<T> => {
  try { return await fn(); } catch (e) {
    if (e instanceof StorageNotConfigured) throw new GuestIdError("File storage isn't set up yet. Please try again later.", 503);
    throw e;
  }
};

/** A photo sent as a data link, checked and redrawn as a plain JPEG: this drops the camera's location data and anything that isn't a picture. */
async function picture(raw: unknown): Promise<Buffer> {
  const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(typeof raw === "string" && raw.length < MAX_UPLOAD * 1.4 ? raw : "");
  if (!m) throw new GuestIdError("Please choose a photo of the ID (JPG or PNG, up to 6 MB)");
  const buf = Buffer.from(m[1], "base64");
  if (!buf.length || buf.length > MAX_UPLOAD) throw new GuestIdError("That photo is too big. Please try a smaller one.");
  try {
    return await sharp(buf, { limitInputPixels: 60_000_000 }).rotate().resize(1800, 1800, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 82 }).toBuffer();
  } catch {
    throw new GuestIdError("That photo couldn't be read. Please take it again.");
  }
}

export async function addId(payload: Payload, planner: Doc, b: Doc, who: { by: string; family: string }) {
  const planId = String(planner.id), family = str(who.family, 80), name = str(b.name, 80), type = idType(b.type);
  if (!name) throw new GuestIdError("Whose ID is it? Type their name.");
  if (!type) throw new GuestIdError("Pick which ID it is");
  if (b.consent !== true) throw new GuestIdError("Please tick the box to agree first");
  const have = await payload.count({ collection: C, where: { and: [{ planner: { equals: planId } }, { family: { equals: family } }] }, overrideAccess: true });
  if (have.totalDocs >= MAX_PER_FAMILY) throw new GuestIdError("That's the most IDs one family can send. Remove one first.", 409);
  const jpg = await picture(b.image), ref = randomBytes(12).toString("hex");
  await storage(() => putObject(keyOf(planId, ref), seal(secret(), planId, ref, jpg), "application/octet-stream"));
  try {
    const d = await payload.create({ collection: C, data: { planner: planId, family, name, type, by: who.by.slice(0, 140), consentAt: new Date().toISOString(), ref, size: jpg.length } as never, depth: 0, overrideAccess: true });
    return { ok: true, id: String(d.id) };
  } catch (e) {
    await deleteObjects([keyOf(planId, ref)]).catch(() => {});
    throw e;
  }
}

const out = (d: Doc) => ({ id: String(d.id), family: d.family ?? "", name: d.name ?? "", type: d.type ?? "other", label: ID_TYPES[d.type as keyof typeof ID_TYPES] ?? "Photo ID", at: d.createdAt, byGuest: d.by !== "planner" });
const all = async (payload: Payload, planner: string) => (await payload.find({ collection: C, where: { planner: { equals: planner } }, sort: "createdAt", pagination: false, limit: 5000, depth: 0, overrideAccess: true })).docs as Doc[];

/** The planner's page: who has sent what, who still has to, and when they are deleted. */
export async function idsPage(payload: Payload, planner: Doc) {
  const st = (planner.state ?? {}) as Doc, list = await all(payload, String(planner.id)), last = lastDay(st);
  return { settings: idSettings(st.guestIds), families: familiesStaying(st), ids: list.map(out), types: ID_TYPES, deletesOn: Number.isNaN(last) ? null : new Date(deleteAt(st, Math.min(Date.now(), last))).toISOString() };
}
/** What one family has sent, for their own guest app. */
export async function idsOfFamily(payload: Payload, planner: Doc, who: string) {
  const r = await payload.find({ collection: C, where: { and: [{ planner: { equals: String(planner.id) } }, { by: { equals: who } }] }, sort: "createdAt", limit: 60, depth: 0, overrideAccess: true });
  return (r.docs as Doc[]).map(out).map(({ id, name, label }) => ({ id, name, label }));
}

async function one(payload: Payload, planner: string, id: unknown) {
  const d = /^[\w-]{1,40}$/.test(String(id ?? "")) ? ((await payload.findByID({ collection: C, id: String(id), depth: 0, overrideAccess: true }).catch(() => null)) as Doc | null) : null;
  if (!d || idOf(d.planner) !== planner) throw new GuestIdError("That ID isn't here any more", 404);
  return d;
}
async function remove(payload: Payload, docs: Doc[]) {
  if (!docs.length) return 0;
  // Files first: a file storage wouldn't delete keeps its row, so the daily job tries it again.
  const failed = new Set(await storage(() => deleteObjects(docs.map((d) => keyOf(idOf(d.planner), d.ref)))));
  const gone = docs.filter((d) => !failed.has(keyOf(idOf(d.planner), d.ref)));
  if (gone.length) await payload.delete({ collection: C, where: { id: { in: gone.map((d) => String(d.id)) } }, overrideAccess: true });
  if (failed.size && docs.length === 1) throw new GuestIdError("It couldn't be deleted just now. Please try again.", 502);
  return gone.length;
}
/** `who`: a guest may only remove what their own link sent. */
export async function removeId(payload: Payload, planner: Doc, id: unknown, who?: string) {
  const d = await one(payload, String(planner.id), id);
  if (who !== undefined && d.by !== who) throw new GuestIdError("Only the family that sent it, or the couple, can remove it", 403);
  await remove(payload, [d]);
  return { ok: true };
}
export async function removeAll(payload: Payload, planner: Doc) {
  return { ok: true, removed: await remove(payload, await all(payload, String(planner.id))) };
}

export async function idImage(payload: Payload, planner: Doc, id: unknown): Promise<Buffer> {
  const planId = String(planner.id), d = await one(payload, planId, id);
  const file = await storage(() => getObject(keyOf(planId, d.ref)));
  const jpg = file ? unseal(secret(), planId, d.ref, file) : null;
  if (!jpg) throw new GuestIdError("That picture couldn't be opened", 404);
  return jpg;
}

/** One PDF for a hotel: a list of who is staying, then one ID to a page. `hotel` empty = every family. */
export async function idsPdf(payload: Payload, planner: Doc, hotel: string): Promise<Uint8Array> {
  const planId = String(planner.id), st = (planner.state ?? {}) as Doc;
  const fam = new Map(familiesStaying(st).map((f) => [f.family, f]));
  const docs = (await all(payload, planId)).filter((d) => !hotel || (fam.get(d.family)?.hotel ?? "").split(" + ").includes(hotel)).sort((a, b) => String(a.family).localeCompare(String(b.family)) || String(a.name).localeCompare(String(b.name)));
  if (!docs.length) throw new GuestIdError(hotel ? `No IDs for ${hotel} yet` : "No IDs yet", 404);
  if (docs.length > 400) throw new GuestIdError("That's too many for one file. Pick one hotel at a time.", 413);
  const { PDFDocument, rgb } = await import("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle(hotel ? `Guest IDs for ${hotel}` : "Guest IDs");
  const W = 595.28, H = 841.89, M = 48, mut = "#6b6071", line = rgb(0.86, 0.83, 0.87);
  const label = (d: Doc) => `${d.name} (${out(d).label})`;
  const { writer } = await import("@/lib/pdfInvite/render");
  const pen = await writer(pdf, [hotel, planner.names, ...docs.flatMap((d) => [d.family, d.name])].join(" "));
  let page = pdf.addPage([W, H]), y = H - 72;
  pen.line(page, hotel ? `Guest IDs: ${hotel}` : "Guest IDs", M, y, 22, { max: W - M * 2 });
  pen.line(page, `${planner.names || "Wedding"} · ${docs.length} document${docs.length > 1 ? "s" : ""}`, M, (y -= 22), 11, { color: mut, max: W - M * 2 });
  y -= 34;
  for (const f of [...new Set(docs.map((d) => String(d.family || "Other guests")))]) {
    const mine = docs.filter((d) => String(d.family || "Other guests") === f), need = 24 + mine.length * 15;
    if (y - Math.min(need, 200) < 48) { page = pdf.addPage([W, H]); y = H - 64; }
    pen.line(page, f, M, y, 12.5, { max: W - M * 2 });
    for (const d of mine) {
      y -= 15;
      if (y < 48) { page = pdf.addPage([W, H]); y = H - 64; }
      pen.line(page, label(d), M + 12, y, 10.5, { color: mut, max: W - M * 2 - 12 });
    }
    page.drawLine({ start: { x: M, y: y - 10 }, end: { x: W - M, y: y - 10 }, thickness: 0.6, color: line });
    y -= 30;
  }
  for (const d of docs) {
    const file = await storage(() => getObject(keyOf(planId, d.ref))), jpg = file ? unseal(secret(), planId, d.ref, file) : null;
    if (!jpg) continue;
    const p = pdf.addPage([W, H]), top = H - 100;
    pen.line(p, String(d.name), M, H - 62, 17, { max: W - M * 2 });
    pen.line(p, `${d.family || "Other guests"} · ${out(d).label}`, M, H - 82, 11, { color: mut, max: W - M * 2 });
    const img = await pdf.embedJpg(jpg), k = Math.min((W - M * 2) / img.width, (top - 48) / img.height), w = img.width * k, h = img.height * k;
    p.drawImage(img, { x: (W - w) / 2, y: top - h, width: w, height: h });
    p.drawRectangle({ x: (W - w) / 2, y: top - h, width: w, height: h, borderColor: line, borderWidth: 0.6 });
  }
  return pdf.save();
}

/** Run once a day: deletes IDs whose time is up, and any whose planner is gone. */
export async function idsCron(payload: Payload, now = Date.now()) {
  const res = await payload.find({ collection: C, sort: "createdAt", pagination: false, limit: 20_000, depth: 0, overrideAccess: true });
  const by = new Map<string, Doc[]>();
  for (const d of res.docs as Doc[]) (by.get(idOf(d.planner)) ?? by.set(idOf(d.planner), []).get(idOf(d.planner))!).push(d);
  let removed = 0;
  for (const [planner, docs] of by) {
    try {
      const p = (await payload.find({ collection: "planners", where: { id: { equals: planner } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as Doc | undefined;
      removed += await remove(payload, docs.filter((d) => !p || deleteAt(p.state, new Date(d.createdAt).getTime()) <= now));
    } catch (e) {
      console.error("[guest-ids] cron", planner, e);
    }
  }
  return removed;
}
