import { createHash, timingSafeEqual } from "crypto";

/**
 * Does the request carry "Authorization: Bearer <secret>"? Compared in constant time (both sides hashed first, so
 * their lengths match too). An unset secret never matches.
 */
export function bearerMatches(req: Request, secret: string | undefined): boolean {
  if (!secret) return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`));
}
