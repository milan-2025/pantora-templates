/**
 * Tiny in-memory rate limiter (per server instance). Good enough to stop casual
 * spam on the contact/checkout endpoints; not a substitute for a WAF.
 */
type Entry = { t: number[]; w: number };
const hits = new Map<string, Entry>();
/** Plenty for normal traffic: a counter is a few numbers, so this is a few MB at most. */
const MAX_KEYS = 50_000;

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key)?.t ?? []).filter((t) => now - t < windowMs);
  // Re-inserting moves the key to the end, so the Map stays ordered from least to most recently used.
  hits.delete(key);
  if (recent.length >= limit) {
    hits.set(key, { t: recent, w: windowMs });
    return false;
  }
  recent.push(now);
  hits.set(key, { t: recent, w: windowMs });
  if (hits.size > MAX_KEYS) prune(now);
  return true;
}

/**
 * Keeps memory bounded without ever clearing everything (which let anyone reset every limit, sign-in codes
 * included, by sending requests under many keys): first drop counters whose window has passed, then, only if
 * that isn't enough, the least recently used ones.
 */
function prune(now: number) {
  for (const [k, e] of hits) if (now - e.t[e.t.length - 1] >= e.w) hits.delete(k);
  let extra = hits.size - Math.floor(MAX_KEYS * 0.9);
  for (const k of hits.keys()) {
    if (extra-- <= 0) break;
    hits.delete(k);
  }
}

/** Test helper: forget every counter. */
export const resetRateLimits = () => hits.clear();

/**
 * How many proxies of our own hosting add themselves to X-Forwarded-For in front of the app (Hostinger's CDN,
 * its web server…). Each one appends the address it received the request from, so the visitor's real address
 * is that many entries from the right; everything left of it was written by the visitor and can be faked.
 * Open /api/admin/ip-check while logged in to the admin to see the chain and the right value.
 * Unset (or 0): the first entry is used, as before, which a visitor can fake.
 */
export const trustedProxyCount = () => {
  const n = Number.parseInt(process.env.TRUSTED_PROXY_COUNT ?? "", 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 10) : 0;
};

export const forwardedChain = (req: Request) =>
  (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export function clientIp(req: Request) {
  const chain = forwardedChain(req);
  const trusted = trustedProxyCount();
  if (trusted && chain.length) return chain[Math.max(0, chain.length - trusted)];
  return chain[0] || req.headers.get("x-real-ip") || "unknown";
}
