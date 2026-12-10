"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Field, Money, ResultActions, ResultBar, Slider, shareOnWhatsApp } from "@/components/tools/ToolUi";
import { DEFAULT_SAVINGS, savingsPlan, type SavingsInput } from "@/lib/tools/savings";
import { lakh } from "@/lib/tools/weddingBudget";

const ACCENT = "#A23A2F";

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

/** The calculator on /wedding-savings-calculator. */
export function SavingsPlanner() {
  const [v, setV] = useState<SavingsInput>(DEFAULT_SAVINGS);
  const set = <K extends keyof SavingsInput>(k: K, x: SavingsInput[K]) => setV((o) => ({ ...o, [k]: x }));
  const r = useMemo(() => savingsPlan(v), [v]);
  const extra = r.loan.total - r.putIn; // what borrowing the gap costs you more than saving it

  const share = () =>
    shareOnWhatsApp(
      [
        r.covered
          ? `Our wedding budget of ${lakh(v.target)} is covered!`
          : `To reach our wedding budget of ${lakh(v.target)} in ${r.months} months, we need to save ${inr(r.monthly)} a month.`,
        r.covered ? "" : `A loan for the same would cost ${inr(r.loan.emi)} a month for ${r.loan.months} months, and ${lakh(r.loan.interest)} in interest.`,
        "",
        "Plan yours free: https://pandoratemplates.com/wedding-savings-calculator",
      ]
        .filter((l, i) => l || i === 2)
        .join("\n"),
    );

  return (
    <div className="grid gap-6 pb-20 lg:pb-0 lg:grid-cols-[1fr_1.05fr]">
      <ResultBar target="savings-result" label={r.covered ? "Good news" : "Save every month"} value={r.covered ? "The budget is covered" : inr(r.monthly)} href="/planner/signup?utm_source=savings-calculator&utm_content=result-bar" />
      <div className="card grid content-start gap-6 rounded-3xl p-6 md:p-8">
        <Field
          label="Wedding budget"
          hint={
            <>
              Not sure?{" "}
              <Link href="/wedding-budget-calculator" className="font-semibold underline underline-offset-2" style={{ color: ACCENT }}>
                Work it out with the budget calculator
              </Link>
            </>
          }
        >
          <Money value={v.target} onChange={(n) => set("target", n)} step={50_000} suffix={lakh(v.target)} />
        </Field>
        <Field label="Months until the wedding">
          <Slider value={v.months} onChange={(n) => set("months", n)} min={1} max={60} unit="months" accent={ACCENT} />
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Saved for it already">
            <Money value={v.saved} onChange={(n) => set("saved", n)} step={10_000} />
          </Field>
          <Field label="Family will give" hint="Money promised for the wedding">
            <Money value={v.family} onChange={(n) => set("family", n)} step={50_000} />
          </Field>
        </div>
        <Field label="Savings earn (a year)" hint="A recurring deposit or FD pays around 6.5–7.5%">
          <Slider value={v.returnRate} onChange={(n) => set("returnRate", n)} min={0} max={12} step={0.5} unit="%" accent={ACCENT} />
        </Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Loan interest, to compare" hint="Personal loans: about 11–16%">
            <Slider value={v.loanRate} onChange={(n) => set("loanRate", n)} min={8} max={24} step={0.5} unit="%" accent={ACCENT} />
          </Field>
          <Field label="Loan length">
            <Slider value={v.loanYears} onChange={(n) => set("loanYears", n)} min={1} max={5} unit="years" accent={ACCENT} />
          </Field>
        </div>
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-1.5 text-sm font-semibold text-plum">Saving together? Your monthly take-home pay</legend>
          <Field label="Partner 1">
            <Money value={v.incomes.a} onChange={(n) => set("incomes", { ...v.incomes, a: n })} step={5_000} />
          </Field>
          <Field label="Partner 2">
            <Money value={v.incomes.b} onChange={(n) => set("incomes", { ...v.incomes, b: n })} step={5_000} />
          </Field>
        </fieldset>
      </div>

      <div className="grid content-start gap-6">
        <div id="savings-result" className="scroll-mt-24 rounded-3xl p-6 text-cream md:p-8" style={{ background: "var(--plum)" }} aria-live="polite">
          {r.covered ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Good news</p>
              <p className="mt-2 font-display text-4xl leading-tight text-marigold">The budget is covered</p>
              <p className="mt-2 text-cream/80">Your savings and the family&rsquo;s help already add up to {lakh(v.target)}. Keep a 10% buffer for surprises.</p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Save every month</p>
              <p className="mt-2 font-display text-5xl leading-tight text-marigold md:text-6xl">{inr(r.monthly)}</p>
              <p className="mt-2 text-cream/80">
                for {r.months} months to raise {lakh(r.gap)}
                {r.split.pctOfPay !== null ? ` · ${Math.round(r.split.pctOfPay * 100)}% of what you both take home` : ""}
              </p>
              {r.split.pctOfPay !== null ? (
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-cream/15 pt-5">
                  <div>
                    <dt className="text-sm text-cream/70">Partner 1 puts in</dt>
                    <dd className="mt-1 font-display text-2xl">{inr(r.split.a)}</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-cream/70">Partner 2 puts in</dt>
                    <dd className="mt-1 font-display text-2xl">{inr(r.split.b)}</dd>
                  </div>
                </dl>
              ) : null}
              {r.split.pctOfPay !== null ? (
                <p className="mt-2 text-xs text-cream/60">
                  Split by income ({Math.round(r.split.shareA * 100)} : {100 - Math.round(r.split.shareA * 100)}), so it&rsquo;s fair to both.
                </p>
              ) : null}
            </>
          )}
          <ResultActions cta="Plan the budget in the planner, free" href="/planner/signup?utm_source=savings-calculator" onShare={share} />
        </div>

        {!r.covered ? (
          <div className="card rounded-3xl p-6 md:p-8">
            <h2 className="font-display text-2xl">Saving vs. a loan</h2>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl p-5" style={{ background: "#DCEDEA" }}>
                <p className="text-xs font-semibold uppercase tracking-wider text-teal">Save first</p>
                <p className="mt-2 font-display text-3xl text-plum">{inr(r.monthly)}</p>
                <p className="text-sm text-charcoal/70">a month for {r.months} months</p>
                <p className="mt-3 text-sm">
                  You <strong className="text-teal">earn {lakh(Math.max(0, r.interestEarned))}</strong> in interest.
                </p>
              </div>
              <div className="rounded-2xl p-5" style={{ background: "#FCE3DF" }}>
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: ACCENT }}>
                  Borrow it
                </p>
                <p className="mt-2 font-display text-3xl text-plum">{inr(r.loan.emi)}</p>
                <p className="text-sm text-charcoal/70">a month for {r.loan.months} months after</p>
                <p className="mt-3 text-sm">
                  You <strong style={{ color: ACCENT }}>pay {lakh(r.loan.interest)}</strong> in interest.
                </p>
              </div>
            </div>
            <p className="mt-5 rounded-2xl bg-sand/70 p-4 text-sm">
              Saving instead of borrowing leaves you <strong>{lakh(Math.max(0, extra))}</strong> better off, enough for the honeymoon. Start an RD the day you fix the date.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
