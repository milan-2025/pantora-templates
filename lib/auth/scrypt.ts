import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

/**
 * Passwords for the CRM's users and the Stays hosts: "scrypt$<salt>$<hash>" (hex; the salt is used as text).
 * One copy, so existing hashes keep working and a fix is made once. (The code-sign-in apps use
 * lib/auth/passwords.ts, which has its own format.)
 */
export const hashScrypt = (pw: string) => {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString("hex")}`;
};

export const scryptMatches = (pw: string, stored: string | null | undefined) => {
  const [kind, salt, want] = String(stored ?? "").split("$");
  if (kind !== "scrypt" || !salt || !want) return false;
  const got = Buffer.from(scryptSync(pw, salt, 64).toString("hex"));
  const exp = Buffer.from(want);
  return got.length === exp.length && timingSafeEqual(got, exp);
};
