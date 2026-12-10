"use client";

import { useMemo, useState } from "react";
import { Choices, Field, Money, ResultActions, ResultBar, Slider, shareOnWhatsApp } from "@/components/tools/ToolUi";
import { DEFAULT_CATERING, MEALS, SEASONS, TURNOUT_HINT, cateringPlan, qty, type CateringInput } from "@/lib/tools/catering";
import { lakh } from "@/lib/tools/weddingBudget";

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";

/** The calculator on /wedding-catering-calculator. */
export function CateringCalculator() {
  const [v, setV] = useState<CateringInput>(DEFAULT_CATERING);
  const set = <K extends keyof CateringInput>(k: K, x: CateringInput[K]) => setV((o) => ({ ...o, [k]: x }));
  const r = useMemo(() => cateringPlan(v), [v]);

  const share = () =>
    shareOnWhatsApp(
      [
        `Catering for ${r.invited} invited (${v.meal}): book ${r.plates} plates${r.cost ? `, about ${lakh(r.cost)}` : ""}.`,
        ...r.lines.map((l) => `• ${l.label}: ${qty(l)}`),
        "",
        "Work out yours free: https://pandoratemplates.com/wedding-catering-calculator",
      ].join("\n"),
    );

  return (
    <div className="grid gap-6 pb-20 lg:pb-0 lg:grid-cols-[1fr_1.05fr]">
      <ResultBar target="catering-result" label="Plates to book" value={r.plates.toLocaleString("en-IN")} href="/planner/signup?utm_source=catering-calculator&utm_content=result-bar" />
      <div className="card grid content-start gap-6 rounded-3xl p-6 md:p-8">
        <Field label="Which meal?">
          <Choices options={MEALS} value={v.meal} onChange={(x) => set("meal", x)} accent={ACCENT} tint={TINT} />
          <span className="mt-1 block text-xs text-charcoal/70">{MEALS.find((m) => m.key === v.meal)?.hint}</span>
        </Field>
        <Field label="Guests invited to this function">
          <Slider value={v.invited} onChange={(x) => set("invited", x)} min={20} max={2000} step={10} accent={ACCENT} />
        </Field>
        <Field label="How many will come?" hint={TURNOUT_HINT}>
          <Slider value={v.turnout} onChange={(x) => set("turnout", x)} min={40} max={100} step={5} unit="%" accent={ACCENT} />
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Children under 10" hint="They eat about half">
            <Slider value={v.kids} onChange={(x) => set("kids", x)} min={0} max={40} step={5} unit="%" accent={ACCENT} />
          </Field>
          <Field label="Guests who eat non-veg" hint="0% for an all-veg menu">
            <Slider value={v.nonVeg} onChange={(x) => set("nonVeg", x)} min={0} max={100} step={5} unit="%" accent={ACCENT} />
          </Field>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label={v.meal === "hi-tea" ? "Snacks on the menu" : "Starters on the menu"}>
            <Slider value={v.starters} onChange={(x) => set("starters", x)} min={0} max={12} accent={ACCENT} />
          </Field>
          <Field label="Extra plates" hint="Caterers suggest 5–10% for walk-ins">
            <Slider value={v.buffer} onChange={(x) => set("buffer", x)} min={0} max={20} unit="%" accent={ACCENT} />
          </Field>
        </div>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Season">
            <Choices options={SEASONS} value={v.season} onChange={(x) => set("season", x)} accent={ACCENT} tint={TINT} />
          </Field>
          <Field label="Price per plate" hint="From your caterer's quote">
            <Money value={v.plateRate} onChange={(x) => set("plateRate", x)} step={50} suffix="per plate" />
          </Field>
        </div>
      </div>

      <div className="grid content-start gap-6">
        <div id="catering-result" className="scroll-mt-24 rounded-3xl p-6 text-cream md:p-8" style={{ background: "var(--plum)" }} aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Book this many plates</p>
          <p className="mt-2 font-display text-6xl leading-none text-marigold tabular-nums">{r.plates.toLocaleString("en-IN")}</p>
          <p className="mt-3 text-cream/80">
            {r.expected.toLocaleString("en-IN")} expected of {r.invited.toLocaleString("en-IN")} invited
            {r.plates > r.expected ? ` + ${(r.plates - r.expected).toLocaleString("en-IN")} extra` : ""}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-cream/15 pt-5">
            <div>
              <dt className="text-sm text-cream/70">Catering cost</dt>
              <dd className="mt-1 font-display text-2xl">{lakh(r.cost)}</dd>
            </div>
            <div>
              <dt className="text-sm text-cream/70">Of which extra plates</dt>
              <dd className="mt-1 font-display text-2xl">{lakh(r.bufferCost)}</dd>
            </div>
          </dl>
          <ResultActions cta="Get the real headcount with RSVPs" href="/shaadi?utm_source=catering-calculator" onShare={share} />
        </div>

        <div className="card rounded-3xl p-6 md:p-8">
          <h2 className="font-display text-2xl">Food to order</h2>
          <p className="mt-1 text-sm text-charcoal/70">For about {r.eaters.toLocaleString("en-IN")} adult appetites. Cooked weights; your caterer may plan raw.</p>
          <ul className="mt-5 divide-y divide-plum/8">
            {r.lines.map((l) => (
              <li key={l.key} className="flex items-baseline justify-between gap-4 py-3">
                <span>
                  <span className="font-medium">{l.label}</span>
                  <span className="block text-xs text-charcoal/70">{l.note}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-plum">{qty(l)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
