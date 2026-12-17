"use client";

import Script from "next/script";

type FbqEvent = "ViewContent" | "InitiateCheckout" | "Purchase" | "Lead";

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    /** /pt-track.js reads events pushed here, once it has loaded and the visitor has allowed the Pixel. */
    ptq?: { push: (e: [string, Record<string, unknown>?, string?]) => unknown } | [string, Record<string, unknown>?, string?][];
  }
}

/**
 * Fire a Meta Pixel standard event. It goes through /pt-track.js, which holds it until the visitor allows the
 * Pixel on the cookie banner, and drops it if they don't. No-op when the pixel isn't configured.
 */
export function track(event: FbqEvent, params?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  try {
    (window.ptq = window.ptq || []).push([event, params]);
  } catch {
    /* tracking never breaks a page */
  }
}

/**
 * Meta (Instagram/Facebook) Pixel for the shop's pages. The ID comes from Site settings (or NEXT_PUBLIC_META_PIXEL_ID).
 * It loads /pt-track.js, the same script as the app pages, so the cookie banner and the visitor's choice are shared.
 */
export function Pixel({ id }: { id?: string | null }) {
  const PIXEL_ID = (id || process.env.NEXT_PUBLIC_META_PIXEL_ID || "").replace(/\D/g, "");
  if (!PIXEL_ID) return null;
  return <Script id="meta-pixel" src="/pt-track.js" strategy="afterInteractive" data-pixel={PIXEL_ID} data-view="off" />;
}
