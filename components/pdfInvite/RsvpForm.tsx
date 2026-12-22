"use client";

import { useEffect, useState } from "react";
import { PREVIEW_MARK, PREVIEW_NOTE } from "@/lib/previewMark";

export type RsvpEvent = { name: string; when: string; where: string; dir: string; cal: string };
type Props = { slug: string; guest: string | null; family: string; bride: string; groom: string; by: string; events: RsvpEvent[]; /** The invite's ceremony card, shown across the top. */ art: string; preview?: boolean };
type Done = { yes: string[]; count: number };

/** A guest's reply. For a family's own link it lands on their names in the couple's planner. */
export function RsvpForm({ slug, guest, family, bride, groom, by, events, art, preview = false }: Props) {
  const key = `rsvp:${slug}/${guest ?? ""}`;
  const [name, setName] = useState(family), [side, setSide] = useState(""), [no, setNo] = useState<string[]>([]);
  const [count, setCount] = useState(0), [meal, setMeal] = useState(""), [note, setNote] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState<Done | null>(null);
  useEffect(() => {
    // Someone who has replied on this phone sees their answer first, and can change it.
    if (preview) return;
    const t = setTimeout(() => { try { const was = JSON.parse(localStorage.getItem(key) || "null"); if (Array.isArray(was?.yes)) { setDone(was); setCount(was.count || 0); } } catch { /* private mode */ } });
    return () => clearTimeout(t);
  }, [key, preview]);

  const yes = events.filter((e) => !no.includes(e.name)).map((e) => e.name);
  const send = async (going: string[]) => {
    if (!name.trim()) { setError("Please enter your name."); return; }
    // The free preview link: shows what guests will see, and keeps nothing.
    if (preview) { setDone({ yes: going, count }); window.scrollTo({ top: 0 }); return; }
    setBusy(true); setError("");
    try {
      const r = await fetch(`/api/shaadi/rsvp/${encodeURIComponent(slug)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), guests: going.length ? count : 1, events: going.join(", "), meal: going.length ? meal : "", side, message: note, guest: guest ?? "" }),
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error);
      const d = { yes: going, count };
      try { localStorage.setItem(key, JSON.stringify(d)); } catch { /* private mode */ }
      setDone(d); window.scrollTo({ top: 0 });
    } catch (e) { setError((e as Error).message && (e as Error).message !== "not_live" ? (e as Error).message : "Your reply didn’t go through. Please try again."); }
    setBusy(false);
  };

  return (
    <main className="mx-auto min-h-dvh max-w-lg bg-card shadow-[0_0_60px_rgb(59_31_74/0.08)]">
      {preview && (
        <div className="pointer-events-none fixed inset-0 z-50 bg-center" style={{ backgroundImage: PREVIEW_MARK }}>
          <b className="absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-plum px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-white">{PREVIEW_NOTE}</b>
        </div>
      )}
      <div aria-hidden style={{ backgroundImage: `url(/pdf-invites/art/${art}.webp)` }} className="aspect-[432/190] mask-[linear-gradient(#000_72%,transparent)] bg-size-[100%_auto] bg-top bg-no-repeat" />
      <div className="px-5 pb-10 sm:px-9">
        <h1 className="text-center text-maroon">
          <span className="font-['Card_Script'] text-[clamp(2.4rem,11vw,3.4rem)] leading-tight">{bride} <span className="font-['Card_Italic'] text-[0.45em]">and</span> {groom}</span>
        </h1>
        {done ? (
          <section className="mt-6 text-center" role="status">
            <h2 className="font-display text-2xl text-maroon">{done.yes.length ? "Thank you. See you there!" : "Thank you for letting us know"}</h2>
            <p className="mt-2 text-muted">{done.yes.length ? `${family || name || "You"}: ${done.count} ${done.count === 1 ? "person" : "people"} coming to ${done.yes.join(", ")}.` : "You’ll be missed. The couple has your reply."}</p>
            {preview && <p className="mt-2 font-semibold text-maroon">This is a preview, so the reply wasn’t saved.</p>}
            <button type="button" className="btn mt-4" onClick={() => { setNo(events.filter((e) => done.yes.length && !done.yes.includes(e.name)).map((e) => e.name)); setDone(null); }}>Change my reply</button>
          </section>
        ) : (
          <p className="mt-3 text-center text-muted">{family ? `${family}, will you join us?` : "Will you join us?"}{by && ` Kindly reply by ${by}.`}</p>
        )}

        <ul className="mt-6 divide-y divide-gold/25 border-y border-gold/25">
          {events.map((e, i) => {
            const on = done ? done.yes.includes(e.name) : !no.includes(e.name);
            return (
              <li key={i} className="py-4">
                <label className={`flex items-start gap-3 ${done ? "" : "cursor-pointer"}`}>
                  {!done && <input type="checkbox" className="mt-1 size-6 shrink-0 accent-[#98202d]" checked={on} onChange={(x) => setNo(x.target.checked ? no.filter((n) => n !== e.name) : [...no, e.name])} />}
                  <span className="min-w-0"><span className="block font-['Card_Serif'] text-xl text-maroon">{e.name}{done && <span className="ml-2 font-sans text-sm text-muted">{on ? "Coming" : "Not coming"}</span>}</span>
                    {e.when && <span className="block text-sm">{e.when}</span>}{e.where && <span className="block text-sm text-muted">{e.where}</span>}</span>
                </label>
                <div className={`mt-2 flex flex-wrap gap-2 ${done ? "" : "pl-9"}`}>
                  {e.dir && <a className="btn btn-sm" href={e.dir} target="_blank" rel="noreferrer">Directions</a>}
                  {e.cal && <a className="btn btn-sm" href={e.cal}>Add to calendar</a>}
                </div>
              </li>
            );
          })}
          {!events.length && <li className="py-6 text-center text-muted">The couple is still finalising the events. Please check again soon.</li>}
        </ul>

        {!done && events.length > 0 && (
          <form className="mt-6 grid gap-4" onSubmit={(e) => { e.preventDefault(); void send(yes); }}>
            {!family && (
              <>
                <label><span className="lbl">Your name</span><input className="field" autoComplete="name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></label>
                <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="lbl">You’re from</legend>
                  {[["bride", `${bride}’s side`], ["groom", `${groom}’s side`]].map(([v, l]) => <label key={v} className="flex min-h-9 items-center gap-2"><input type="radio" name="side" className="size-5 accent-[#98202d]" checked={side === v} onChange={() => setSide(v)} />{l}</label>)}
                </fieldset>
              </>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label><span className="lbl">How many are coming</span><input className="field" type="number" inputMode="numeric" min={1} max={50} required value={count || ""} onChange={(e) => setCount(Math.min(50, Math.max(0, Math.floor(Number(e.target.value)))))} onBlur={() => setCount((c) => c || 1)} /></label>
              <label><span className="lbl">Food</span><select className="field" value={meal} onChange={(e) => setMeal(e.target.value)}><option value="">No preference</option><option>Vegetarian</option><option>Non-vegetarian</option><option>Jain</option><option>Vegan</option></select></label>
            </div>
            <label><span className="lbl">A message for the couple <span className="font-normal text-muted">(optional)</span></span><textarea className="field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
            {error && <p role="alert" className="text-sm text-maroon">{error}</p>}
            <button type="submit" className="btn min-h-13 border-maroon bg-maroon text-base text-white hover:bg-maroon/90" disabled={busy || !yes.length}>{busy ? "Sending…" : yes.length === events.length ? "Yes, we’re coming" : `Coming to ${yes.length} of ${events.length}`}</button>
            <button type="button" className="btn" disabled={busy} onClick={() => send([])}>Sorry, we can’t make it</button>
          </form>
        )}
        <p className="mt-8 text-center text-sm"><a className="font-semibold text-maroon underline" href={`/pdf/${encodeURIComponent(slug)}${guest ? `/${encodeURIComponent(guest)}` : ""}`}>Open the invitation</a></p>
      </div>
    </main>
  );
}
