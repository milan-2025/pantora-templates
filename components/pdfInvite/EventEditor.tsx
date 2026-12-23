"use client";

import { CARD_IDS, CARD_NAMES, artOf, cardOf, joinsPrevious, whenOf, type CardId, type EventPdf, type PdfConfig, type PdfEvent } from "@/lib/pdfInvite/design";
import { MAPS } from "@/lib/pdfInvite/links";

type Props = {
  e: PdfEvent; cfg: PdfConfig; prev?: PdfEvent; open: boolean; onToggle: () => void; linked: boolean;
  onChange: (e: PdfEvent) => void; onRemove?: () => void;
};
export const niceWhen = (e: PdfEvent) => { const w = whenOf(e); return w ? [`${w.day} ${w.month}`, w.time].filter(Boolean).join(", ") : "No date yet"; };

/** One event: what it is, and how its card looks. */
export function EventEditor({ e, cfg, prev, open, onToggle, linked, onChange, onRemove }: Props) {
  const p = e.pdf ?? {}, own = linked && Boolean(e.pk), card = cardOf(e), joined = joinsPrevious(e, prev);
  const set = (x: Partial<PdfEvent>) => onChange({ ...e, ...x });
  const art = (c: CardId) => artOf(c, { theme: cfg.theme, dogs: false });
  // In a faith's theme, prayers share the ceremony's card, so it is offered once.
  const cards = CARD_IDS.filter((c, i) => CARD_IDS.findIndex((x) => art(x) === art(c)) === i);
  const setPdf = (x: Partial<EventPdf>) => set({ pdf: { ...p, ...x } });
  const [date, time] = [String(e.d ?? "").slice(0, 10), String(e.d ?? "").slice(11, 16)];
  const when = (d: string, t: string) => set({ d: d ? d + (t ? `T${t}` : "") : "" });
  const badMap = Boolean(e.mp?.trim()) && !MAPS.test(e.mp!.trim());
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-paper">
      <h3>
        <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-plum">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/pdf-invites/thumb/${art(card)}.webp`} alt="" width={36} height={54} className="h-[54px] w-9 rounded border border-line object-cover" />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold text-plum">{e.n || "New event"}</span>
            <span className="block truncate text-sm text-muted">{niceWhen(e)}{p.off ? " · not in the PDF" : joined ? " · shares the card above" : ""}</span>
          </span>
          <span aria-hidden className={`text-muted transition ${open ? "rotate-180" : ""}`}>▾</span>
        </button>
      </h3>
      {open && (
        <div className="grid gap-4 border-t border-line p-4">
          {own && <p className="rounded-xl bg-plum/5 px-3 py-2 text-sm text-plum">The name, date, time and venue come from your wedding planner. Change them on its Functions page.</p>}
          <label><span className="lbl">Event name</span><input className="field" value={e.n ?? ""} maxLength={80} disabled={own} onChange={(x) => set({ n: x.target.value })} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label><span className="lbl">Date</span><input className="field" type="date" value={date} disabled={own} onChange={(x) => when(x.target.value, time)} /></label>
            <label><span className="lbl">Start time</span><input className="field" type="time" value={time} disabled={own || !date} onChange={(x) => when(date, x.target.value)} /></label>
          </div>
          <label>
            <span className="lbl">Venue and address{own ? " on the card" : ""}</span>
            <textarea className="field" rows={3} maxLength={300} value={own ? (p.v ?? e.v ?? "") : (e.v ?? "")} onChange={(x) => (own ? setPdf({ v: x.target.value }) : set({ v: x.target.value }))} />
            <span className="mt-1 block text-xs text-muted">Press Enter to start a new line on the card.</span>
          </label>
          <label>
            <span className="lbl">Google Maps link <span className="font-normal text-muted">(optional)</span></span>
            <input className="field" type="url" inputMode="url" placeholder="https://maps.app.goo.gl/…" value={e.mp ?? ""} aria-invalid={badMap} onChange={(x) => set({ mp: x.target.value.trim() })} />
            <span className={`mt-1 block text-xs ${badMap ? "text-maroon" : "text-muted"}`}>{badMap ? "This isn’t a Google Maps link. In Google Maps, tap Share, then Copy link." : "Without one, Directions searches for the address above."}</span>
          </label>
          <label><span className="lbl">Dress code and notes</span><textarea className="field" rows={3} maxLength={500} value={p.x ?? e.x ?? ""} onChange={(x) => setPdf({ x: x.target.value })} /></label>
          <fieldset>
            <legend className="lbl">Card design</legend>
            <div className="grid grid-cols-4 gap-2">
              {cards.map((id) => (
                <label key={id} className={`cursor-pointer rounded-xl border p-1.5 text-center text-[11px] leading-tight has-focus-visible:outline-2 has-focus-visible:outline-plum ${art(card) === art(id) ? "border-plum bg-white ring-1 ring-plum" : "border-line"}`}>
                  <input type="radio" className="sr-only" name={`card-${e.pk ?? e.n}`} checked={art(card) === art(id)} onChange={() => setPdf({ card: id })} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/pdf-invites/thumb/${art(id)}.webp`} alt="" width={160} height={240} className="mb-1 aspect-2/3 w-full rounded-md object-cover" />
                  {cards.length < CARD_IDS.length && id === "ceremony" ? "Ceremony or prayers" : CARD_NAMES[id]}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-3 sm:grid-cols-2">
            <label><span className="lbl">Title on the card</span><textarea className="field" rows={2} maxLength={120} placeholder={e.n} value={p.t ?? ""} onChange={(x) => setPdf({ t: x.target.value })} /></label>
            <label><span className="lbl">Line under the time</span><textarea className="field" rows={2} maxLength={120} placeholder="e.g. Baarat Entrance" value={p.sub ?? ""} onChange={(x) => setPdf({ sub: x.target.value })} /></label>
          </div>
          {prev && (
            <div className="grid gap-2">
              <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" className="size-5 accent-[#3b1f4a]" checked={joined} onChange={(x) => setPdf({ join: x.target.checked })} />Put it on the same card as {prev.n || "the event before"}</label>
              {joined && <label><span className="lbl">Words between the two</span><input className="field" maxLength={60} placeholder="Followed By" value={p.lab ?? ""} onChange={(x) => setPdf({ lab: x.target.value })} /></label>}
            </div>
          )}
          <label className="flex items-start gap-2.5 text-sm"><input type="checkbox" className="mt-0.5 size-5 accent-[#3b1f4a]" checked={!p.off} onChange={(x) => setPdf({ off: !x.target.checked })} /><span>Show in the PDF<span className="block text-xs text-muted">When off, guests are still asked about it on the RSVP page.</span></span></label>
          {onRemove && <div><button type="button" className="btn btn-sm text-maroon" onClick={onRemove}>Delete event</button></div>}
        </div>
      )}
    </section>
  );
}
