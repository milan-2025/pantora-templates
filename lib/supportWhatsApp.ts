import type { Payload } from "payload";

export type SupportWhatsApp = { number: string; message: string };

const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");

/**
 * The WhatsApp number an app's landing page shows for questions: the app's own number from its settings,
 * else the shop's (Site settings → WhatsApp number), so every page has the same way to ask. Null when neither is set.
 */
export async function supportWhatsApp(payload: Payload, own: { number?: unknown; message?: unknown } | null, defaultMessage: string): Promise<SupportWhatsApp | null> {
  const ownNumber = digits(own?.number);
  if (ownNumber) return { number: ownNumber, message: String(own?.message ?? "").trim() || defaultMessage };
  const site = (await Promise.resolve()
    .then(() => payload.findGlobal({ slug: "site-settings", depth: 0 }))
    .catch(() => null)) as { whatsappNumber?: unknown } | null;
  const number = digits(site?.whatsappNumber);
  return number ? { number, message: defaultMessage } : null;
}

export const whatsappHref = (w: SupportWhatsApp): string => `https://wa.me/${w.number}${w.message ? `?text=${encodeURIComponent(w.message)}` : ""}`;
