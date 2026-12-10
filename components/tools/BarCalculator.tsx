"use client";

import { useMemo, useState } from "react";
import { Choices, Field, Money, ResultActions, ResultBar, Slider, shareOnWhatsApp } from "@/components/tools/ToolUi";
import { DEFAULT_BAR, MIXES, barPlan, drinksPerDrinker, type BarInput } from "@/lib/tools/bar";
import { lakh } from "@/lib/tools/weddingBudget";

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";

/** The calculator on /wedding-bar-calculator. */
export function BarCalculator() {
  const [v, setV] = useState<BarInput>(DEFAULT_BAR);
  const set = <K extends keyof BarInput>(k: K, x: BarInput[K]) => setV((o) => ({ ...o, [k]: x }));
  const setPrice = (k: keyof BarInput["prices"], n: number) => setV((o) => ({ ...o, prices: { ...o.prices, [k]: n } }));
  const r = useMemo(() => barPlan(v), [v]);

  const rows = [
    ...r.spiritBottles.map((s) => ({ key: s.key, label: s.label, n: s.bottles, unit: "bottles (750 ml)" })),
    { key: "beer", label: "Beer", n: r.beer, unit: "bottles (650 ml)" },
    { key: "wine", label: "Wine", n: r.wine, unit: "bottles (750 ml)" },
    { key: "mixers", label: "Soda, cola & juice for mixing", n: r.mixers, unit: "litres" },
    { key: "soft", label: "Soft drinks & mocktails", n: r.soft, unit: "litres" },
    { key: "ice", label: "Ice", n: r.ice, unit: "kg" },
    { key: "water", label: "Drinking water", n: r.water, unit: "litres" },
  ];

  const share = () =>
    shareOnWhatsApp(
      [
        `Bar for ${r.guests} guests, ${r.hours} hours:`,
        ...rows.filter((x) => x.n).map((x) => `• ${x.label}: ${x.n} ${x.unit}`),
        `About ${lakh(r.total)} in all.`,
        "",
        "Plan yours free: https://pandoratemplates.com/wedding-bar-calculator",
      ].join("\n"),
    );

  return (
    <div className="grid gap-6 pb-20 lg:pb-0 lg:grid-cols-[1fr_1.05fr]">
      <ResultBar target="bar-result" label="The bar will cost about" value={lakh(r.total)} href="/planner/signup?utm_source=bar-calculator&utm_content=result-bar" />
      <div className="card grid content-start gap-6 rounded-3xl p-6 md:p-8">
        <Field label="Guests at the party">
          <Slider value={v.guests} onChange={(x) => set("guests", x)} min={20} max={1500} step={10} accent={ACCENT} />
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Guests who drink" hint="Often 30–50% at a family wedding">
            <Slider value={v.drinkers} onChange={(x) => set("drinkers", x)} min={0} max={100} step={5} unit="%" accent={ACCENT} />
          </Field>
          <Field label="Hours the bar is open" hint={`${drinksPerDrinker(v.hours)} drinks each: 2 in the first hour, then 1 an hour`}>
            <Slider value={v.hours} onChange={(x) => set("hours", x)} min={1} max={8} accent={ACCENT} />
          </Field>
        </div>
        <Field label="What does your crowd drink?">
          <Choices options={MIXES} value={v.mix} onChange={(x) => set("mix", x)} accent={ACCENT} tint={TINT} />
          <span className="mt-1 block text-xs text-charcoal/70">{MIXES.find((m) => m.key === v.mix)?.hint}</span>
        </Field>
        <fieldset className="grid gap-4 sm:grid-cols-3">
          <legend className="mb-1.5 text-sm font-semibold text-plum">Prices in your city</legend>
          <Field label="Spirits, 750 ml">
            <Money value={v.prices.spirits} onChange={(n) => setPrice("spirits", n)} step={50} />
          </Field>
          <Field label="Beer, 650 ml">
            <Money value={v.prices.beer} onChange={(n) => setPrice("beer", n)} step={10} />
          </Field>
          <Field label="Wine, 750 ml">
            <Money value={v.prices.wine} onChange={(n) => setPrice("wine", n)} step={50} />
          </Field>
        </fieldset>
      </div>

      <div className="grid content-start gap-6">
        <div id="bar-result" className="scroll-mt-24 rounded-3xl p-6 text-cream md:p-8" style={{ background: "var(--plum)" }} aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">The bar will cost about</p>
          <p className="mt-2 font-display text-5xl leading-tight text-marigold md:text-6xl">{lakh(r.total)}</p>
          <p className="mt-2 text-cream/80">
            {r.drinks.toLocaleString("en-IN")} drinks for {r.drinkers.toLocaleString("en-IN")} guests who drink · {r.guests ? lakh(Math.round(r.total / r.guests)) : "₹0"} per guest
          </p>
          <dl className="mt-6 grid grid-cols-3 gap-3 border-t border-cream/15 pt-5 text-center">
            {[
              { k: "Spirits", n: r.spirits },
              { k: "Beer", n: r.beer },
              { k: "Wine", n: r.wine },
            ].map((x) => (
              <div key={x.k} className="flex flex-col-reverse rounded-2xl bg-cream/10 px-2 py-3">
                <dt className="text-xs text-cream/70">{x.k} bottles</dt>
                <dd className="font-display text-3xl tabular-nums">{x.n}</dd>
              </div>
            ))}
          </dl>
          <ResultActions cta="Add it to the wedding budget in the planner" href="/planner/signup?utm_source=bar-calculator" onShare={share} />
        </div>

        <div className="card rounded-3xl p-6 md:p-8">
          <h2 className="font-display text-2xl">Shopping list</h2>
          <ul className="mt-4 divide-y divide-plum/8">
            {rows.map((x) => (
              <li key={x.key} className="flex items-baseline justify-between gap-4 py-3">
                <span className="font-medium">{x.label}</span>
                <span className="shrink-0 text-right tabular-nums">
                  <strong className="font-semibold text-plum">{x.n.toLocaleString("en-IN")}</strong> <span className="text-xs text-charcoal/70">{x.unit}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-charcoal/70">
            Serving alcohol at a private event usually needs a one-day licence, and some states (like Gujarat and Bihar) are dry. Ask your venue. Please drink responsibly and
            arrange drivers for guests.
          </p>
        </div>
      </div>
    </div>
  );
}
