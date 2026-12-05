"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, RotateCcw } from "lucide-react";
import { ResultActions, shareOnWhatsApp, useSaved } from "@/components/tools/ToolUi";
import { ALL_TASKS, STAGES, addDays, countdownWords, daysBetween, plan, type StageState } from "@/lib/tools/weddingChecklist";

const ACCENT = "#A23A2F";

type Saved = { date: string; done: string[] };

const BADGE: Record<StageState, { label: string; bg: string; fg: string }> = {
  late: { label: "Catch up", bg: "#FCE3DF", fg: "#A23A2F" },
  now: { label: "Do now", bg: "#A23A2F", fg: "#FFFDF8" },
  next: { label: "Up next", bg: "#FBE9C8", fg: "#8A5414" },
  later: { label: "Later", bg: "rgba(59,31,74,.06)", fg: "rgba(42,42,42,.7)" },
  after: { label: "After", bg: "rgba(59,31,74,.06)", fg: "rgba(42,42,42,.7)" },
};

const monthYear = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
const longDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** The checklist on /wedding-checklist. The date and ticks stay on this device. */
export function WeddingChecklist() {
  const [v, setV] = useSaved<Saved>("pt-tool-checklist-v1", { date: "", done: [] });
  const [today, setToday] = useState("");
  useEffect(() => {
    const t = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD, in the visitor's own time zone
    // eslint-disable-next-line react-hooks/set-state-in-effect -- "today" is only known in the browser
    setToday(t);
    setV((o) => (o.date ? o : { ...o, date: addDays(t, 270) })); // a first look: a wedding about nine months away
  }, [setV]);

  const days = today && v.date ? daysBetween(today, v.date) : NaN;
  const known = Number.isFinite(days);
  const stages = useMemo(() => (known ? plan(days) : STAGES.map((s) => ({ ...s, state: "later" as StageState }))), [days, known]);
  const done = new Set(v.done);
  const toggle = (id: string) => setV((o) => ({ ...o, done: o.done.includes(id) ? o.done.filter((x) => x !== id) : [...o.done, id] }));
  const doneCount = ALL_TASKS.filter((t) => done.has(t.id)).length;
  const current = stages.find((s) => s.state === "now");
  const behind = stages.filter((s) => s.state === "late").flatMap((s) => s.tasks).filter((t) => !done.has(t.id));
  const married = known && days < 0;

  const share = () => {
    const todo = (current?.tasks ?? []).filter((t) => !done.has(t.id)).map((t) => `☐ ${t.text}`);
    shareOnWhatsApp(
      [
        `${days} days to our wedding! (${longDate(v.date)})`,
        todo.length ? `\nTo do now:\n${todo.join("\n")}` : "",
        behind.length ? `\nAnd ${behind.length} to catch up on.` : "",
        "\nMake your wedding checklist free: https://pandoratemplates.com/wedding-checklist",
      ].join("\n"),
    );
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="grid content-start gap-6 lg:sticky lg:top-24">
        <div className="rounded-3xl p-6 text-cream md:p-8" style={{ background: "var(--plum)" }} aria-live="polite">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.2em] text-cream/70">Our wedding date</span>
            <input
              type="date"
              value={v.date}
              min={today || undefined}
              onChange={(e) => setV((o) => ({ ...o, date: e.target.value }))}
              className="w-full rounded-xl border border-cream/25 bg-cream/10 px-3 py-2.5 text-cream outline-none [color-scheme:dark] focus:border-marigold"
            />
          </label>
          <div className="mt-6 flex items-end gap-3">
            <p className="font-display text-7xl leading-none text-marigold tabular-nums">{known ? (married ? "🎉" : days) : "–"}</p>
            {known && !married ? <p className="pb-1.5 text-lg text-cream/85">{days === 1 ? "day to go" : "days to go"}</p> : null}
          </div>
          <p className="mt-2 text-cream/80">
            {!known ? "Pick your date to start the countdown." : married ? "Congratulations! Here is what's left after the wedding." : `${countdownWords(days)} · ${longDate(v.date)}`}
          </p>
          <div className="mt-6">
            <div className="flex justify-between text-sm text-cream/80">
              <span>
                {doneCount} of {ALL_TASKS.length} done
              </span>
              {behind.length && !married ? <span className="font-semibold text-marigold">{behind.length} to catch up on</span> : null}
            </div>
            <div className="mt-2 h-2 rounded-full bg-cream/15">
              <div className="h-2 rounded-full bg-marigold transition-[width]" style={{ width: `${(doneCount / ALL_TASKS.length) * 100}%` }} />
            </div>
          </div>
          {days >= 0 && days < 60 ? (
            <p className="mt-5 rounded-2xl bg-cream/10 p-4 text-sm text-cream/85">
              Short on time? Book what has a date first (venue, caterer, photographer, makeup), then send invites. Everything else can be done in parallel by family.
            </p>
          ) : null}
          <ResultActions cta="Get reminders for every task in the planner" href="/planner/signup?utm_source=wedding-checklist" onShare={share} />
        </div>
      </div>

      <ol className="grid content-start gap-4" aria-label="Checklist by stage">
        {stages.map((s, i) => {
          const b = BADGE[s.state];
          const left = s.tasks.filter((t) => !done.has(t.id)).length;
          const start = known && s.from >= 0 ? addDays(v.date, -s.from) : "";
          const end = known && STAGES[i + 1] && s.from >= 0 ? addDays(v.date, -Math.max(0, STAGES[i + 1].from)) : "";
          return (
            <li key={s.key} className={`card rounded-3xl p-5 md:p-6 ${s.state === "now" ? "ring-2" : ""}`} style={s.state === "now" ? { ["--tw-ring-color" as string]: ACCENT } : undefined}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl md:text-2xl">{s.label}</h2>
                  {start ? (
                    <p className="text-xs text-charcoal/70">
                      {monthYear(start)}
                      {end && monthYear(end) !== monthYear(start) ? ` – ${monthYear(end)}` : ""}
                    </p>
                  ) : null}
                </div>
                <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: left === 0 ? "#DCEDEA" : b.bg, color: left === 0 ? "#1F7A74" : b.fg }}>
                  {left === 0 ? "All done" : b.label}
                </span>
              </div>
              <ul className="mt-4 grid gap-1">
                {s.tasks.map((t) => {
                  const on = done.has(t.id);
                  return (
                    <li key={t.id}>
                      <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-plum/[0.03]">
                        <input type="checkbox" checked={on} onChange={() => toggle(t.id)} className="peer sr-only" />
                        <span
                          className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-plum/40"
                          style={on ? { background: ACCENT, borderColor: ACCENT } : { borderColor: s.state === "late" && !married ? ACCENT : "rgba(59,31,74,.25)" }}
                          aria-hidden
                        >
                          {on ? <Check className="size-3.5 text-paper" strokeWidth={3} /> : null}
                        </span>
                        <span className={on ? "text-charcoal/50 line-through" : "text-charcoal"}>
                          {t.text}
                          {t.tip && !on ? <span className="mt-0.5 block text-xs text-charcoal/70">{t.tip}</span> : null}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
        <li className="flex justify-end">
          <button type="button" onClick={() => setV((o) => ({ ...o, done: [] }))} className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal/70 hover:text-plum">
            <RotateCcw className="size-3.5" aria-hidden /> Clear all ticks
          </button>
        </li>
      </ol>
    </div>
  );
}
