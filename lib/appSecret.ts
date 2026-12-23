/** Only for local development and tests: anyone can read it here, so nothing signed with it is safe. */
const DEV_SECRET = "dev-secret-change-me";

/**
 * The site's signing secret (PAYLOAD_SECRET): admin logins, app sessions, download links and every other signed
 * token use it, each with its own suffix. On the live site a missing value stops the server with a clear error
 * instead of quietly signing with the public development value, which would let anyone forge those tokens.
 * `next build` may run without it (nothing is signed while building).
 */
export function appSecret(): string {
  const s = process.env.PAYLOAD_SECRET;
  if (s) return s;
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
    throw new Error("PAYLOAD_SECRET is not set. Add it to the site's environment variables (a long random value) and restart.");
  }
  return DEV_SECRET;
}
