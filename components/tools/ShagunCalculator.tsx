"use client";

import { useMemo, useState } from "react";
import { Choices, Field, Money, ResultActions, ResultBar, shareOnWhatsApp } from "@/components/tools/ToolUi";
import { DEFAULT_SHAGUN, GRANDEUR, PARTIES, RELATIONS, auspicious, rupees, suggestShagun, type ShagunInput } from "@/lib/tools/shagun";

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";

/** The calculator on /shagun-calculator. */
export function ShagunCalculator() {
  const [v, setV] = useState<ShagunInput>(DEFAULT_SHAGUN);
  const [own, setOwn] = useState(4_000);
  const set = <K extends keyof ShagunInput>(k: K, x: ShagunInput[K]) => setV((o) => ({ ...o, [k]: x }));
  const r = useMemo(() => suggestShagun(v), [v]);

  const share = () =>
    shareOnWhatsApp(
      `Going to a wedding? The shagun calculator says ${rupees(r.suggested)} for a ${r.relation.label.toLowerCase()} (${rupees(r.low)} to ${rupees(r.high)}).\nFind yours: https://pandoratemplates.com/shagun-calculator`,
    );

  return (
    <div className="grid gap-6 pb-20 lg:pb-0 lg:grid-cols-[1fr_1fr]">
      <ResultBar target="shagun-result" label="Suggested shagun" value={rupees(r.suggested)} href="/planner/signup?utm_source=shagun-calculator&utm_content=result-bar" />
      <div className="card grid content-start gap-6 rounded-3xl p-6 md:p-8">
        <Field label="Whose wedding is it?">
          <Choices options={RELATIONS} value={v.relation} onChange={(x) => set("relation", x)} accent={ACCENT} tint={TINT} />
          <span className="mt-1 block text-xs text-charcoal/70">{r.relation.hint}</span>
        </Field>
        <Field label="Who is going?">
          <Choices options={PARTIES} value={v.party} onChange={(x) => set("party", x)} accent={ACCENT} tint={TINT} />
        </Field>
        <Field label="How grand is the wedding?">
          <Choices options={GRANDEUR} value={v.grandeur} onChange={(x) => set("grandeur", x)} accent={ACCENT} tint={TINT} />
          <span className="mt-1 block text-xs text-charcoal/70">{r.grandeur.hint}</span>
        </Field>
        <Field label="Are you going?">
          <Choices
            options={[
              { key: "yes", label: "Yes, we're going" },
              { key: "no", label: "Can't go, sending it" },
            ]}
            value={v.attending}
            onChange={(x) => set("attending", x)}
            accent={ACCENT}
            tint={TINT}
          />
        </Field>
      </div>

      <div className="grid content-start gap-6">
        <div id="shagun-result" className="scroll-mt-24 relative overflow-hidden rounded-3xl p-6 text-cream md:p-8" style={{ background: "var(--plum)" }} aria-live="polite">
          {/* The envelope flap */}
          <svg className="pointer-events-none absolute inset-x-0 top-0 h-16 w-full text-cream/[0.06]" viewBox="0 0 400 64" preserveAspectRatio="none" aria-hidden>
            <path d="M0 0 L200 64 L400 0 Z" fill="currentColor" />
          </svg>
          <p className="relative text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Suggested shagun</p>
          <p className="relative mt-2 font-display text-6xl leading-none text-marigold md:text-7xl">{rupees(r.suggested)}</p>
          <div className="relative mt-6 grid grid-cols-3 gap-2 text-center">
            {[
              { k: "Modest", n: r.low },
              { k: "Suggested", n: r.suggested },
              { k: "Generous", n: r.high },
            ].map((x) => (
              <div key={x.k} className={`rounded-2xl px-2 py-3 ${x.k === "Suggested" ? "bg-cream/15 ring-1 ring-marigold/60" : "bg-cream/5"}`}>
                <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-cream/70">{x.k}</p>
                <p className="mt-1 font-semibold tabular-nums">{rupees(x.n)}</p>
              </div>
            ))}
          </div>
          <ul className="relative mt-6 grid gap-2 text-sm text-cream/85">
            {r.attending ? (
              <li>
                · Your {r.party.people === 1 ? "plate costs" : "plates cost"} the hosts about <strong className="text-cream">{rupees(r.plates)}</strong>. Friends and colleagues usually give at least that.
              </li>
            ) : (
              <li>· Sending it without going? A little less is fine, as nobody is eating. Send it with a warm message.</li>
            )}
            <li>· Every amount ends in 1. The extra rupee is the blessing: it makes the amount a new beginning that can&rsquo;t be divided.</li>
          </ul>
          <ResultActions cta="Track shagun received in the planner" href="/planner/signup?utm_source=shagun-calculator" onShare={share} />
        </div>

        <div className="card rounded-3xl p-6 md:p-8">
          <h2 className="font-display text-2xl">Have an amount in mind?</h2>
          <p className="mt-1 text-sm text-charcoal/70">Make any amount shagun-ready: rounded, with the lucky one rupee on top.</p>
          <div className="mt-4 grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <Money value={own} onChange={setOwn} step={100} />
            <span className="text-center text-charcoal/50" aria-hidden>
              →
            </span>
            <p className="rounded-xl px-4 py-2.5 text-center font-display text-2xl" style={{ background: TINT, color: ACCENT }} aria-live="polite">
              {rupees(auspicious(own))}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
