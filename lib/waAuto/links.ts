import "server-only";
import type { Payload } from "payload";
import { guestSlugs, isLive, liveState } from "@/lib/invites";
import { inviteUrl, linkedInvite } from "@/lib/invitePlanner";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- Payload docs are read field by field
type Doc = Record<string, any>;
/** Each family's invite link: their own on Premium and Royal, the general one on Basic. `live` is false until it is published. */
export async function inviteLinks(payload: Payload, planner: Doc): Promise<{ live: boolean; of: (family: string) => string }> {
  const inv = await linkedInvite(payload, planner);
  if (!inv || !isLive(inv as never)) return { live: false, of: () => "" };
  const base = inviteUrl(String(inv.slug)), own = inv.plan === "premium" || inv.plan === "royal", gu = (liveState(inv as never).gu ?? []) as Doc[], slugs = own ? guestSlugs(gu as { n: string }[]) : [];
  const by = new Map<string, string>();
  gu.forEach((g, i) => { if (own) for (const k of [g.k, g.n]) if (k && !by.has(String(k))) by.set(String(k), `${base}/${slugs[i]}`); });
  return { live: true, of: (family) => by.get(family) ?? base };
}
