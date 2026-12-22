"use client";

import { useState } from "react";
import type { Cred } from "./api";

/** The free tier: a link to the whole PDF under a large watermark, to try it out or show close family before paying. */
export function PreviewLink({ url, ensure, say }: { url: string; ensure: () => Promise<Cred>; say: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const make = async () => {
    setBusy(true);
    try { await ensure(); } catch (e) { say((e as Error).message); }
    setBusy(false);
  };
  // `ensure` also sends a change that is still waiting. The link itself never changes, so nothing here waits for it:
  // browsers only allow copying and new tabs straight after a tap.
  const fresh = () => { void ensure().catch(() => {}); };
  const copy = () => { fresh(); navigator.clipboard.writeText(url).then(() => say("Preview link copied"), () => window.prompt("Copy this link", url)); };
  const text = `Here is a preview of our wedding invitation. Tell us if anything needs changing before we send the final one: ${url}`;
  return (
    <div className="box">
      <h2 className="font-display text-2xl text-plum">Free preview link</h2>
      <p className="mt-1 mb-4 text-sm text-muted">Try every button on your phone, or send it to close family to check. It has a large Pandora Templates watermark, and replies aren’t saved.</p>
      {url ? (
        <>
          <input className="field" readOnly aria-label="Preview link" value={url} onFocus={(e) => e.target.select()} />
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm btn-pri" onClick={copy}>Copy link</button>
            <a className="btn btn-sm" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener" onClick={fresh}>WhatsApp</a>
            <a className="btn btn-sm" href={url} target="_blank" rel="noopener" onClick={fresh}>Open</a>
          </div>
        </>
      ) : <button type="button" className="btn btn-pri" disabled={busy} onClick={make}>{busy ? "Making your link…" : "Make my free preview link"}</button>}
    </div>
  );
}
