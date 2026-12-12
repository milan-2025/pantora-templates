import { randomBytes } from "crypto";
import { PlannerError, effectiveStatus } from "./core";
import { StorageNotConfigured, deleteObjects, readUrl, uploadUrl } from "@/lib/photos/s3";

/**
 * Receipts, bills and contracts attached to payments and vendors. They live in the same bucket as the photo
 * galleries, under r/<planner id>/<random>/f.jpg|pdf. The browser uploads straight to the bucket with a signed link,
 * and reads them through a short-lived signed link handed out only to people with access to the planner.
 */
export const FILE_MAX = 10 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "application/pdf": "pdf" };

export const fileKeyOk = (planner: string, k: unknown): k is string =>
  typeof k === "string" && /^[a-z0-9]{1,40}$/.test(planner) && k.startsWith(`r/${planner}/`) && /^r\/[a-z0-9]{1,40}\/[a-z0-9]{24}\/f\.(jpg|pdf)$/.test(k);

/** Who may add or remove files: the same people who may change the planner, while it's on a trial or a paid plan. */
export function mayWrite(doc: { status?: string | null; expiresAt?: string | null }, role: string) {
  const st = effectiveStatus(doc);
  return (role === "owner" || role === "editor") && (st === "trial" || st === "active");
}

const storage = <T>(fn: () => T): T => {
  try { return fn(); } catch (e) {
    if (e instanceof StorageNotConfigured) throw new PlannerError("File storage isn't set up yet. Please try again later.", 503);
    throw e;
  }
};

export function startFile(planner: string, size: unknown, type: unknown) {
  const ext = EXT[String(type)];
  if (!ext) throw new PlannerError("Only photos and PDF files can be attached");
  const n = Number(size);
  if (!Number.isInteger(n) || n <= 0) throw new PlannerError("Invalid file");
  if (n > FILE_MAX) throw new PlannerError("Files can be up to 10 MB");
  if (!/^[a-z0-9]{1,40}$/.test(planner)) throw new PlannerError("Invalid planner");
  const rand = randomBytes(18).toString("base64").replace(/[^a-z0-9]/gi, "").toLowerCase().padEnd(24, "0").slice(0, 24);
  const key = `r/${planner}/${rand}/f.${ext}`;
  return { key, url: storage(() => uploadUrl(key, n, String(type))), type: String(type) };
}

export function fileLink(planner: string, k: unknown) {
  if (!fileKeyOk(planner, k)) throw new PlannerError("File not found", 404);
  return { url: storage(() => readUrl(k, 900)) };
}

export async function removeFile(planner: string, k: unknown) {
  if (!fileKeyOk(planner, k)) throw new PlannerError("File not found", 404);
  await deleteObjects([k]);
  return { ok: true };
}
