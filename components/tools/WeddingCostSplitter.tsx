"use client";

import { useMemo } from "react";
import { Plus, RotateCcw, Trash2 } from "lucide-react";
import { Choices, Field, Money, NumberBox, ResultActions, ResultBar, Segmented, Slider, shareOnWhatsApp, useSaved } from "@/components/tools/ToolUi";
import { lakh } from "@/lib/tools/weddingBudget";
import { DEFAULT_SPLIT, SPLIT_RULES, lineId, splitCosts, type PaidBy, type Payer, type Side, type SplitInput, type SplitLine } from "@/lib/tools/weddingSplit";

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";
const A_COLOR = "#E0675A"; // the first side, in coral
const B_COLOR = "#F2A93B"; // the other side, in marigold

/** The calculator on /wedding-cost-splitter. Kept on this device, so the list is there when the families meet again. */
export function WeddingCostSplitter() {
  const [v, setV] = useSaved<SplitInput>("pt-tool-split-v1", DEFAULT_SPLIT);
  const r = useMemo(() => splitCosts(v), [v]);
  const name = (s: Side) => v.names[s].trim() || (s === "a" ? "Side 1" : "Side 2");
  const set = <K extends keyof SplitInput>(k: K, x: SplitInput[K]) => setV((o) => ({ ...o, [k]: x }));
  const setLine = (id: string, patch: Partial<SplitLine>) => setV((o) => ({ ...o, lines: o.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }));
  const removeLine = (id: string) => setV((o) => ({ ...o, lines: o.lines.filter((l) => l.id !== id) }));
  const addLine = () => setV((o) => ({ ...o, lines: [...o.lines, { id: lineId(), label: "", amount: 0, payer: "shared", paidBy: "none" }] }));
  const pctA = Math.round(r.ratioA * 100);

  const payerOptions: { key: Payer; label: string }[] = [
    { key: "a", label: short(name("a")) },
    { key: "shared", label: "Shared" },
    { key: "b", label: short(name("b")) },
  ];
  const paidOptions: { key: PaidBy; label: string }[] = [
    { key: "none", label: "Not yet" },
    { key: "a", label: short(name("a")) },
    { key: "b", label: short(name("b")) },
  ];

  const share = () => {
    const lines = [
      `Wedding costs: ${lakh(r.total)} in all.`,
      `${name("a")}: ${lakh(r.owes.a)} · ${name("b")}: ${lakh(r.owes.b)}`,
      r.settle ? `To be even so far, ${name(r.settle.from)} sends ${name(r.settle.to)} ${lakh(r.settle.amount)}.` : "Paid so far: we're even.",
      r.unpaid ? `Still to pay vendors: ${lakh(r.unpaid)}.` : "",
      "",
      "Split yours free: https://pandoratemplates.com/wedding-cost-splitter",
    ];
    shareOnWhatsApp(lines.filter((l, i) => l || i === 4).join("\n"));
  };

  return (
    <div className="grid gap-6 pb-20 lg:pb-0 lg:grid-cols-[1.25fr_1fr]">
      <ResultBar target="split-result" label="Wedding costs" value={lakh(r.total)} href="/planner/signup?utm_source=cost-splitter&utm_content=result-bar" />
      <div className="grid content-start gap-6">
        <section className="card grid gap-6 rounded-3xl p-6 md:p-8" aria-label="The two sides">
          <div className="grid gap-4 sm:grid-cols-2">
            {(["a", "b"] as const).map((s) => (
              <Field key={s} label={s === "a" ? "First side" : "Second side"}>
                <span className="flex items-center gap-2 rounded-xl border border-plum/15 bg-paper px-3 focus-within:border-plum/50">
                  <span className="size-3 shrink-0 rounded-full" style={{ background: s === "a" ? A_COLOR : B_COLOR }} aria-hidden />
                  <input
                    value={v.names[s]}
                    maxLength={30}
                    onChange={(e) => set("names", { ...v.names, [s]: e.target.value })}
                    className="w-full bg-transparent py-2.5 outline-none"
                    placeholder={s === "a" ? "Bride's family" : "Groom's family"}
                  />
                </span>
              </Field>
            ))}
          </div>
          <Field label="How should shared costs be split?">
            <Choices options={SPLIT_RULES} value={v.rule} onChange={(x) => set("rule", x)} accent={ACCENT} tint={TINT} />
            <span className="mt-1 block text-xs text-charcoal/70">{SPLIT_RULES.find((x) => x.key === v.rule)?.hint}</span>
          </Field>
          {v.rule === "guests" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {(["a", "b"] as const).map((s) => (
                <Field key={s} label={`Guests from ${name(s)}`}>
                  <NumberBox value={v.guests[s]} onChange={(n) => set("guests", { ...v.guests, [s]: n })} max={5000} suffix="guests" />
                </Field>
              ))}
            </div>
          ) : null}
          {v.rule === "custom" ? (
            <Field label={`${name("a")}'s share`} hint={`${name("a")} ${pctA} : ${100 - pctA} ${name("b")}`}>
              <Slider value={v.customA} onChange={(n) => set("customA", n)} min={0} max={100} step={5} unit="%" accent={ACCENT} />
            </Field>
          ) : null}
        </section>

        <section className="card rounded-3xl p-6 md:p-8" aria-labelledby="split-costs">
          <div className="mb-5 flex items-baseline justify-between gap-3">
            <h2 id="split-costs" className="font-display text-2xl">
              The costs
            </h2>
            <button type="button" onClick={() => setV(DEFAULT_SPLIT)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal/70 hover:text-plum">
              <RotateCcw className="size-3.5" aria-hidden /> Start again
            </button>
          </div>
          <ul className="grid gap-3">
            {v.lines.map((l) => (
              <li key={l.id} className="grid gap-3 rounded-2xl border border-plum/10 bg-cream/60 p-3 sm:p-4">
                <div className="grid grid-cols-[1fr_auto] items-center gap-2 sm:grid-cols-[1fr_9.5rem_auto]">
                  <input
                    value={l.label}
                    maxLength={60}
                    onChange={(e) => setLine(l.id, { label: e.target.value })}
                    placeholder="What is it? e.g. Mehendi artist"
                    aria-label="Cost"
                    className="col-span-2 min-w-0 rounded-xl border border-plum/15 bg-paper px-3 py-2.5 font-medium outline-none focus:border-plum/50 sm:col-span-1"
                  />
                  <Money value={l.amount} onChange={(n) => setLine(l.id, { amount: n })} step={1000} />
                  <button type="button" onClick={() => removeLine(l.id)} aria-label={`Remove ${l.label || "this cost"}`} className="grid size-10 place-items-center rounded-xl text-charcoal/50 hover:bg-plum/5 hover:text-coral">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-charcoal/70">Paid for by</span>
                    <Segmented label="Who pays for it" options={payerOptions} value={l.payer} onChange={(x) => setLine(l.id, { payer: x })} accent={ACCENT} tint={TINT} />
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold text-charcoal/70">Vendor paid by</span>
                    <Segmented label="Who has paid the vendor" options={paidOptions} value={l.paidBy} onChange={(x) => setLine(l.id, { paidBy: x })} accent={ACCENT} tint={TINT} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" onClick={addLine} className="mt-4 inline-flex items-center gap-2 rounded-full border border-dashed px-4 py-2.5 text-sm font-semibold" style={{ borderColor: ACCENT, color: ACCENT }}>
            <Plus className="size-4" aria-hidden /> Add a cost
          </button>
          <p className="mt-4 text-xs text-charcoal/70">
            &ldquo;Paid for by&rdquo; is whose cost it is. &ldquo;Vendor paid by&rdquo; is who has actually paid the vendor so far. The list stays on this device only.
          </p>
        </section>
      </div>

      <div className="grid content-start gap-6 lg:sticky lg:top-24">
        <div id="split-result" className="scroll-mt-24 rounded-3xl p-6 text-cream md:p-8" style={{ background: "var(--plum)" }} aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Wedding costs</p>
          <p className="mt-2 font-display text-4xl leading-tight md:text-[2.6rem]">{lakh(r.total)}</p>
          <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-cream/15" aria-hidden>
            <div style={{ width: `${r.total ? (r.owes.a / r.total) * 100 : 50}%`, background: A_COLOR }} />
            <div className="flex-1" style={{ background: B_COLOR }} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-4">
            {(["a", "b"] as const).map((s) => (
              <div key={s}>
                <dt className="flex items-center gap-2 text-sm text-cream/75">
                  <span className="size-2.5 rounded-full" style={{ background: s === "a" ? A_COLOR : B_COLOR }} aria-hidden />
                  {name(s)}
                </dt>
                <dd className="mt-1 font-display text-2xl">{lakh(r.owes[s])}</dd>
                <dd className="text-xs text-cream/70">{r.total ? Math.round((r.owes[s] / r.total) * 100) : 0}% of the total</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 rounded-2xl bg-cream/10 p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-marigold">Settle up so far</p>
            <p className="mt-1.5 text-lg leading-snug">
              {r.settle ? (
                <>
                  {name(r.settle.from)} sends {name(r.settle.to)} <strong className="font-semibold whitespace-nowrap text-marigold">{lakh(r.settle.amount)}</strong>
                </>
              ) : r.paid.a + r.paid.b ? (
                "You're even. Nobody owes anybody."
              ) : (
                "Nothing paid yet. Mark who paid each vendor to see who owes whom."
              )}
            </p>
            {r.unpaid ? <p className="mt-1 text-sm text-cream/70">Still to pay vendors: {lakh(r.unpaid)}</p> : null}
          </div>
          <ResultActions cta="Track every payment in the planner, free" href="/planner/signup?utm_source=cost-splitter" onShare={share} />
        </div>

        <div className="card rounded-3xl p-6 md:p-8">
          <h2 className="mb-4 font-display text-2xl">Who pays what</h2>
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[20rem] text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-charcoal/70">
                  <th className="px-2 pb-2 font-semibold">Cost</th>
                  <th className="px-2 pb-2 text-right font-semibold">{short(name("a"))}</th>
                  <th className="px-2 pb-2 text-right font-semibold">{short(name("b"))}</th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((l) => (
                  <tr key={l.id} className="border-t border-plum/8">
                    <td className="px-2 py-2">{l.label || "Untitled cost"}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{l.a ? lakh(l.a) : "–"}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{l.b ? lakh(l.b) : "–"}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-plum/15 font-semibold text-plum">
                  <td className="px-2 py-2">Already paid to vendors</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{lakh(r.paid.a)}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{lakh(r.paid.b)}</td>
                </tr>
                <tr className="font-semibold text-plum">
                  <td className="px-2 py-2">Still to pay in all</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{signed(r.left.a)}</td>
                  <td className="px-2 py-2 text-right whitespace-nowrap tabular-nums">{signed(r.left.b)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-xs text-charcoal/70">&ldquo;Still to pay in all&rdquo; counts vendors and the other side. A minus means that side gets money back.</p>
        </div>
      </div>
    </div>
  );
}

/** "Bride's family" → "Bride's", for the narrow buttons. */
function short(s: string) {
  const first = s.split(/\s+/)[0];
  return first.length > 12 ? `${first.slice(0, 11)}…` : first;
}

const signed = (n: number) => (n < 0 ? `−${lakh(-n)}` : lakh(n));
