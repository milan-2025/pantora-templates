/**
 * Limits set for one customer in /admin, over what their plan gives (wedding planners, their guest app and photo
 * gallery, and Planner Pro businesses). Saved as a number: empty = the plan's own limit, -1 = no limit.
 * No database or server-only imports here.
 */
export const NO_LIMIT = -1;

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** The limit in force: the customer's own if one is set, else the plan's. null = no limit. */
export function limitFor(own: unknown, plan: number | null | undefined): number | null {
  if (!isNum(own)) return plan ?? null;
  return own < 0 ? null : own;
}

/** Is the customer held at (or below) what their plan gives? Then a bigger plan won't add more, only we can. */
export const heldBack = (own: unknown, plan: number | null | undefined) => isNum(own) && own >= 0 && (plan == null || own <= plan);

/**
 * After a customer pays for another plan: an extra we gave them on the old plan that the new plan beats is cleared, so
 * nobody pays for more and gets less. Everything else stays as set. Returns the own limits to clear (as null).
 */
export function outgrown<K extends string>(own: Partial<Record<K, unknown>> | null | undefined, from: Partial<Record<K, number | null>>, to: Partial<Record<K, number | null>>): Partial<Record<K, null>> {
  const out: Partial<Record<K, null>> = {};
  for (const k of Object.keys(own ?? {}) as K[]) {
    const v = own![k], was = from[k], now = to[k];
    if (!isNum(v) || v < 0 || was == null || v <= was) continue;
    if (now == null || now >= v) out[k] = null;
  }
  return out;
}
