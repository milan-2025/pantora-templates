"use client";

import { useEffect } from "react";
import { reloadOnChunkError } from "@/lib/chunkReload";

/**
 * Last-resort error screen for any part of the site (it replaces the whole page, so it carries its own
 * html/body and inline styles). A failed script download reloads the page once by itself.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
    reloadOnChunkError(error);
  }, [error]);

  const button = { display: "inline-block", padding: "12px 24px", borderRadius: 999, fontWeight: 600, fontSize: 16, textDecoration: "none", cursor: "pointer" };
  return (
    <html lang="en-IN">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#FBF5EA", color: "#2A2A2A", fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif", textAlign: "center", padding: 16 }}>
        <title>Pandora Templates</title>
        <main>
          <h1 style={{ color: "#3B1F4A", fontSize: 32, margin: "0 0 12px" }}>This page didn’t open properly</h1>
          <p style={{ maxWidth: 440, margin: "0 auto", fontSize: 17, lineHeight: 1.5 }}>
            Please try again. If it keeps happening, message us and we’ll help straight away.
          </p>
          <div style={{ marginTop: 28, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button type="button" onClick={() => window.location.reload()} style={{ ...button, border: 0, background: "#F2A93B", color: "#3B1F4A" }}>
              Try again
            </button>
            {/* A plain link, not next/link: this screen may be up because the site's own scripts failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ ...button, color: "#3B1F4A", border: "1.5px solid rgba(59,31,74,.25)" }}>
              Go to the homepage
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
