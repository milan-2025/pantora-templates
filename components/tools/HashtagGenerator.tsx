"use client";

import { useMemo, useState } from "react";
import { Choices, CopyButton, Field, Group, ResultActions, ResultBar, TextBox, shareOnWhatsApp, useSaved } from "@/components/tools/ToolUi";
import { DEFAULT_HASHTAG, HASHTAG_STYLES, makeHashtags, topPicks, type HashtagInput, type HashtagStyle } from "@/lib/tools/hashtags";

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";

/** The generator on /wedding-hashtag-generator. Favourites stay on this device. */
export function HashtagGenerator() {
  const [v, setV] = useState<HashtagInput>(DEFAULT_HASHTAG);
  const [style, setStyle] = useState<HashtagStyle | "all">("all");
  const [saved, setSaved] = useSaved<{ tags: string[] }>("pt-hashtags", { tags: [] });
  const set = (k: keyof HashtagInput) => (x: string) => setV((o) => ({ ...o, [k]: x }));
  const all = useMemo(() => makeHashtags(v), [v]);
  const top = topPicks(all);
  const shown = style === "all" ? all : all.filter((h) => h.style === style);
  const fav = (t: string) => setSaved((o) => ({ tags: o.tags.includes(t) ? o.tags.filter((x) => x !== t) : [...o.tags, t].slice(-30) }));
  const share = () =>
    shareOnWhatsApp(`Which hashtag should we use for the wedding?\n\n${(saved.tags.length ? saved.tags : top.map((h) => h.tag)).map((t, i) => `${i + 1}. ${t}`).join("\n")}\n\nMade with https://pandoratemplates.com/wedding-hashtag-generator`);

  return (
    <div className="grid gap-6 pb-20 lg:grid-cols-[1fr_1.2fr] lg:pb-0">
      <ResultBar target="hashtag-result" label="Our pick" value={top[1]?.tag ?? top[0]?.tag ?? "Type both names"} href="/shaadi?utm_source=hashtag-generator&utm_content=result-bar" cta="Put it on an invite" />
      <div className="card grid content-start gap-5 rounded-3xl p-6 md:p-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Bride's name"><TextBox value={v.a} onChange={set("a")} placeholder="Riya" max={40} /></Field>
          <Field label="Groom's name"><TextBox value={v.b} onChange={set("b")} placeholder="Kabir" max={40} /></Field>
        </div>
        <Field label="Surname (optional)"><TextBox value={v.surname} onChange={set("surname")} placeholder="Malhotra" max={40} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Wedding year (optional)"><TextBox value={v.year} onChange={set("year")} placeholder="2027" max={4} numeric /></Field>
          <Field label="City (optional)"><TextBox value={v.city} onChange={set("city")} placeholder="Udaipur" max={40} /></Field>
        </div>
        <Group label="Style">
          <Choices options={[{ key: "all" as const, label: "All" }, ...HASHTAG_STYLES]} value={style} onChange={setStyle} accent={ACCENT} tint={TINT} />
        </Group>
        {saved.tags.length ? (
          <div>
            <p className="mb-2 text-sm font-semibold text-plum">Your favourites</p>
            <ul className="flex flex-wrap gap-2">
              {saved.tags.map((t) => (
                <li key={t}>
                  <button type="button" onClick={() => fav(t)} className="rounded-full px-3 py-1.5 text-sm font-medium" style={{ background: TINT, color: ACCENT }} aria-label={`Remove ${t} from favourites`}>
                    {t} ×
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <div className="grid content-start gap-6">
        <div id="hashtag-result" className="scroll-mt-24 rounded-3xl p-6 text-cream md:p-8" style={{ background: "var(--plum)" }} aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Try these first</p>
          {top.length ? (
            <ul className="mt-4 grid gap-3">
              {top.map((h) => (
                <li key={h.tag} className="flex items-center justify-between gap-3 border-b border-cream/15 pb-3 last:border-0">
                  <span className="min-w-0 break-words font-display text-2xl leading-tight text-marigold md:text-3xl">{h.tag}</span>
                  <CopyButton text={h.tag} dark />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-cream/85">Type both names to see your hashtags.</p>
          )}
          <ResultActions cta="Put it on your invite" href="/shaadi?utm_source=hashtag-generator" onShare={share} />
        </div>
        {shown.length ? (
          <div className="card rounded-3xl p-6 md:p-8">
            <h2 className="font-display text-2xl">{shown.length} ideas</h2>
            <p className="mt-1 text-sm text-charcoal/70">Tap a heart to keep one. Before you print it, search it on Instagram to check nobody else is using it.</p>
            <ul className="mt-4 grid gap-x-6 sm:grid-cols-2">
              {shown.map((h) => {
                const on = saved.tags.includes(h.tag);
                return (
                  <li key={h.tag} className="flex items-center gap-1 border-b border-plum/8 py-1.5">
                    <span className="min-w-0 flex-1 break-words text-[0.95rem] font-medium text-charcoal">{h.tag}</span>
                    <button type="button" onClick={() => fav(h.tag)} aria-pressed={on} aria-label={`${on ? "Remove" : "Keep"} ${h.tag}`} className="grid size-10 place-items-center text-lg" style={{ color: on ? ACCENT : "rgba(42,42,42,.35)" }}>
                      {on ? "♥" : "♡"}
                    </button>
                    <CopyButton text={h.tag} />
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );
}
