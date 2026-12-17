"use client";

declare global {
  interface Window {
    ptConsent?: { get: () => "yes" | "no" | null; show: () => void };
  }
}

/** Opens the cookie banner from /pt-track.js again, so a visitor can change their answer. */
export function CookieChoices({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.ptConsent?.show()}>
      Cookie choices
    </button>
  );
}
