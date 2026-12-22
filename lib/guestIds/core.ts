/**
 * Guest IDs for hotel check-in: the rules, with no database or storage. Hotels in India must see a photo ID for each
 * guest, so families send a photo of theirs and the couple hands them to the hotel.
 *
 * What we hold is kept to the minimum: a picture and which document it is, never the number typed out. Each picture is
 * encrypted before it is stored (see seal), shown only to the couple and people they allow, and deleted by itself a few
 * days after the wedding.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "crypto";

export const ID_TYPES = { aadhaar: "Aadhaar (masked)", passport: "Passport", dl: "Driving licence", voter: "Voter ID", other: "Other photo ID" } as const;
export type IdType = keyof typeof ID_TYPES;
export const idType = (v: unknown): IdType | null => (typeof v === "string" && Object.prototype.hasOwnProperty.call(ID_TYPES, v) ? (v as IdType) : null);

export const MAX_PER_FAMILY = 24; // front and back for a dozen people
export const MAX_UPLOAD = 6 * 1024 * 1024;
export const DAYS_AFTER = 7;
/** Nothing is kept longer than this, whatever dates are in the planner. */
export const HARD_LIMIT_DAYS = 400;

export type IdSettings = { on: boolean; days: number; note: string };
export function idSettings(raw: unknown): IdSettings {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const d = Math.round(Number(r.days));
  return { on: r.on === true, days: Number.isFinite(d) && d >= 1 && d <= 60 ? d : DAYS_AFTER, note: String(r.note ?? "").replace(/\r/g, "").trim().slice(0, 300) };
}

/* ---------- encryption ---------- */
const keyFor = (secret: string, planner: string) => Buffer.from(hkdfSync("sha256", secret, planner, "pandora guest ids v1", 32));
/** AES-256-GCM with a key of its own per planner. The record id is signed in, so files can't be swapped between records. */
export function seal(secret: string, planner: string, ref: string, plain: Buffer): Buffer {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", keyFor(secret, planner), iv);
  c.setAAD(Buffer.from(ref));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]);
}
/** The picture back, or null if the file was changed or belongs to another planner. */
export function unseal(secret: string, planner: string, ref: string, file: Buffer): Buffer | null {
  if (file.length < 30 || file[0] !== 1) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", keyFor(secret, planner), file.subarray(1, 13));
    d.setAAD(Buffer.from(ref));
    d.setAuthTag(file.subarray(13, 29));
    return Buffer.concat([d.update(file.subarray(29)), d.final()]);
  } catch {
    return null;
  }
}

/* ---------- when they are deleted ---------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- planner rows are read field by field
type Row = Record<string, any>;
const rows = (s: Row | null | undefined, c: string): Row[] => (Array.isArray(s?.[c]) ? s![c] : []);
const dayMs = (v: unknown) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v ?? "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN; };

/** The last day anything happens: a function, the wedding date, or a guest's check-out. NaN with no dates at all. */
export function lastDay(state: Row | null | undefined): number {
  const all = [state?.settings?.date, ...rows(state, "functions").filter((f) => f.active !== "No").map((f) => f.date), ...rows(state, "roomAlloc").map((a) => a.out)].map(dayMs).filter((x) => !Number.isNaN(x));
  return all.length ? Math.max(...all) : NaN;
}
/** When a picture added at `addedAt` is deleted: some days after the wedding, and never later than the hard limit. */
export function deleteAt(state: Row | null | undefined, addedAt: number): number {
  const days = idSettings(state?.guestIds).days, last = lastDay(state), limit = addedAt + HARD_LIMIT_DAYS * 864e5;
  // Added after the wedding, or no dates yet: count from the day it was added.
  const from = Number.isNaN(last) ? addedAt + 60 * 864e5 : Math.max(last + 864e5, addedAt);
  return Math.min(limit, from + days * 864e5);
}

/* ---------- who still has to send theirs ---------- */
const heads = (g: Row) => 1 + Math.min(49, Math.max(0, Math.floor(parseFloat(String(g.plus ?? "")) || 0)));
export type IdFamily = { family: string; people: number; hotel: string; phone: string };
/** Families with a room or marked as needing a stay, how many people each is, and their hotel. */
export function familiesStaying(state: Row | null | undefined): IdFamily[] {
  const m = new Map<string, IdFamily>();
  const hotels = new Map<string, Set<string>>();
  rows(state, "roomAlloc").forEach((a) => { const k = String(a.group ?? ""), h = String(a.hotelType ?? "").split(" - ")[0]; if (k && h) (hotels.get(k) ?? hotels.set(k, new Set()).get(k)!).add(h); });
  for (const g of rows(state, "guests")) {
    const k = String(g.group || g.name || "").trim();
    if (!k || g.rsvp === "Declined" || g.age === "Infant") continue;
    if (g.stay !== "Yes" && !hotels.has(String(g.group || g.name))) continue;
    const f = m.get(k) ?? { family: k, people: 0, hotel: [...(hotels.get(k) ?? [])].join(" + "), phone: "" };
    f.people += heads(g);
    if (!f.phone && g.phone) f.phone = String(g.phone).slice(0, 30);
    m.set(k, f);
  }
  return [...m.values()].sort((a, b) => a.hotel.localeCompare(b.hotel) || a.family.localeCompare(b.family));
}

/** A name for the PDF's file, safe on every phone and computer. */
export const pdfName = (names: string, hotel: string) => `Guest IDs ${[hotel, names].filter(Boolean).join(" ")}`.replace(/&/g, "and").replace(/[^\p{L}\p{M}\p{N} ._-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 90) + ".pdf";
