import type { Payload } from "payload";

/** How many times one order's download link works (every file and add-on together). DOWNLOAD_LIMIT_PER_ORDER changes it. */
export function downloadLimit() {
  const n = Number(process.env.DOWNLOAD_LIMIT_PER_ORDER);
  return Number.isInteger(n) && n > 0 ? n : 30;
}

type Model = { findOneAndUpdate: (filter: object, update: object, opts: object) => Promise<unknown> };

/**
 * Counts one use of an order's download link and says whether it was still allowed. The links in the delivery email
 * would otherwise work forever for anyone the email is forwarded to. Raised and checked in one database step, so
 * clicks sent all at once can't slip past the limit. The admin resets it on the order (Downloads used → 0).
 */
export async function claimDownload(payload: Payload, order: { id?: unknown; downloadCount?: unknown }) {
  const cap = downloadLimit();
  const model = (payload.db as unknown as { collections?: Record<string, Model> })?.collections?.orders;
  if (model?.findOneAndUpdate) {
    const r = await model.findOneAndUpdate(
      { _id: String(order.id), $or: [{ downloadCount: null }, { downloadCount: { $lt: cap } }] },
      { $inc: { downloadCount: 1 } },
      { new: true },
    );
    return Boolean(r);
  }
  // Without the Mongo adapter (tests): the same rule, not atomic.
  const used = Number(order.downloadCount ?? 0);
  if (used >= cap) return false;
  await payload.update({ collection: "orders", id: String(order.id), data: { downloadCount: used + 1 } as never, overrideAccess: true });
  return true;
}
