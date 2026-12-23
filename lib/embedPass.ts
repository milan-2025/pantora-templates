import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { appSecret } from "@/lib/appSecret";

/**
 * Short-lived keys the wedding planner hands to the photo dashboard and the invite editor it shows inside its own
 * pages. A pass works like the couple's private key, but only for a few hours, so taking away someone's access in
 * the planner takes effect soon after. It is 64 hex characters (expiry + signature), so the pages accept it where
 * they accept the private key, and never mistake one for the other (private keys are 32 characters).
 */
export const PASS_HOURS = 6;
const LEN = 64;
const secret = () => `${appSecret()}:planner-pass`;
const sign = (kind: string, slug: string, exp: string) => createHmac("sha256", secret()).update(`${kind}:${slug}:${exp}`).digest("hex").slice(0, LEN - 8);

export type PassKind = "photos" | "invite";

export function makePass(kind: PassKind, slug: string, now = Date.now(), hours = PASS_HOURS) {
  const exp = Math.floor(now / 1000 + hours * 3600).toString(16).padStart(8, "0");
  return exp + sign(kind, slug, exp);
}

export const isPassShape = (given: string) => given.length === LEN && /^[a-f0-9]+$/.test(given);

export function passValid(kind: PassKind, slug: string, given: string, now = Date.now()) {
  if (!slug || !isPassShape(given)) return false;
  const exp = given.slice(0, 8);
  if (parseInt(exp, 16) * 1000 < now) return false;
  const want = Buffer.from(sign(kind, slug, exp));
  const got = Buffer.from(given.slice(8));
  return want.length === got.length && timingSafeEqual(want, got);
}
