import type { Payload } from "payload";
import { rateLimit } from "@/lib/rateLimit";

/** Wrong (or right) guesses allowed on one emailed 6-digit code. */
export const MAX_CODE_TRIES = 5;
/** Guesses allowed per sign-in name in an hour, across new codes too. */
const CHECKS_PER_HOUR = 15;

type Model = { findOneAndUpdate: (filter: object, update: object, opts: object) => Promise<unknown> };

/**
 * Uses up one try on a pending code before it is compared, and says whether one was left.
 *
 * The count is raised and checked in one database step (`$inc` only while under the limit), so guesses sent all
 * at once can't all read "0 tries so far" before any of them is counted, which turned 5 tries into hundreds.
 * A per-name hourly limit on top caps guesses across freshly requested codes.
 */
export async function claimCodeTry(payload: Payload, collection: string, row: { id: string | number; attempts?: number }, who: string) {
  if (!rateLimit(`code-check:${collection}:${who}`, CHECKS_PER_HOUR, 3600_000)) return false;
  const model = (payload.db as unknown as { collections?: Record<string, Model> })?.collections?.[collection];
  if (model?.findOneAndUpdate) {
    const r = await model.findOneAndUpdate({ _id: row.id, attempts: { $lt: MAX_CODE_TRIES } }, { $inc: { attempts: 1 } }, { new: true });
    return Boolean(r);
  }
  // Without the Mongo adapter (tests): the same rule, not atomic.
  if ((row.attempts ?? 0) >= MAX_CODE_TRIES) return false;
  await payload.update({ collection: collection as never, id: row.id, data: { attempts: (row.attempts ?? 0) + 1 } as never, overrideAccess: true });
  return true;
}
