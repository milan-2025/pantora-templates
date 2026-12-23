"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/** Small form pieces shared by the free calculators (see FREE_TOOLS in lib/siteLinks.ts). */

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-plum">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-charcoal/70">{hint}</span> : null}
    </label>
  );
}

/** Like Field, for a set of buttons: not a <label>, so tapping the space around them doesn't press the first one. */
export function Group({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="mb-1.5 text-sm font-semibold text-plum">{label}</p>
      {children}
      {hint ? <p className="mt-1 text-xs text-charcoal/70">{hint}</p> : null}
    </div>
  );
}

export function Money({ value, onChange, step = 100, suffix }: { value: number; onChange: (n: number) => void; step?: number; suffix?: string }) {
  return (
    <span className="flex items-center rounded-xl border border-plum/15 bg-paper focus-within:border-plum/50">
      <span className="pl-3 text-charcoal/70">₹</span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        step={step}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="w-full bg-transparent px-2 py-2.5 outline-none"
      />
      {suffix ? <span className="pr-3 text-xs whitespace-nowrap text-charcoal/70">{suffix}</span> : null}
    </span>
  );
}

export function Slider({
  value, onChange, min, max, step = 1, unit, accent,
}: { value: number; onChange: (n: number) => void; min: number; max: number; step?: number; unit?: string; accent: string }) {
  return (
    <span className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
        style={{ accentColor: accent }}
      />
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))}
        className="w-20 rounded-lg border border-plum/15 bg-paper px-2 py-1.5 text-right outline-none focus:border-plum/50"
        aria-label="Exact value"
      />
      {unit ? <span className="-ml-1 text-sm text-charcoal/70">{unit}</span> : null}
    </span>
  );
}

/** A row of choice buttons (radio-like, or several at once with `multi`). */
export function Choices<T extends string>({
  options, value, onChange, accent, tint, multi,
}: {
  options: { key: T; label: string; hint?: string }[];
  value: T | T[];
  onChange: (v: T) => void;
  accent: string;
  tint: string;
  multi?: boolean;
}) {
  const on = (k: T) => (Array.isArray(value) ? value.includes(k) : value === k);
  return (
    <div className="flex flex-wrap gap-2" role={multi ? "group" : "radiogroup"}>
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role={multi ? "checkbox" : "radio"}
          aria-checked={on(o.key)}
          title={o.hint}
          onClick={() => onChange(o.key)}
          className="rounded-full border px-3.5 py-2 text-sm font-medium transition-colors"
          style={on(o.key) ? { background: tint, borderColor: accent, color: accent } : { borderColor: "rgba(59,31,74,.15)", background: "var(--paper)" }}
        >
          {multi ? (on(o.key) ? "✓ " : "+ ") : ""}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Horizontal bars showing where the money goes. */
export function Bars({ rows, accent, format }: { rows: { key: string; label: string; amount: number; note?: string }[]; accent: string; format: (n: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium text-charcoal">{r.label}</span>
            <span className="font-semibold tabular-nums text-plum">{format(r.amount)}</span>
          </div>
          <div className="mt-1 h-2 rounded-full bg-plum/8">
            <div className="h-2 rounded-full" style={{ width: `${Math.max(1.5, (r.amount / max) * 100)}%`, background: accent }} />
          </div>
          {r.note ? <div className="mt-0.5 text-xs text-charcoal/70">{r.note}</div> : null}
        </li>
      ))}
    </ul>
  );
}

/** A compact segmented control (one choice), for choices inside a row. */
export function Segmented<T extends string>({
  options, value, onChange, accent, tint, label,
}: {
  options: { key: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  accent: string;
  tint: string;
  /** Read out by screen readers for the whole group. */
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-plum/15 bg-paper p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className="rounded-[0.6rem] px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors"
          style={value === o.key ? { background: tint, color: accent } : { color: "rgba(42,42,42,.7)" }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A plain number box (people, %, months), clamped to its range. */
export function NumberBox({
  value, onChange, min = 0, max, step = 1, suffix, label,
}: { value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; suffix?: string; label?: string }) {
  return (
    <span className="flex items-center rounded-xl border border-plum/15 bg-paper focus-within:border-plum/50">
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        aria-label={label}
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => {
          const n = Number(e.target.value) || 0;
          onChange(Math.max(min, max === undefined ? n : Math.min(max, n)));
        }}
        className="w-full bg-transparent px-3 py-2.5 outline-none"
      />
      {suffix ? <span className="pr-3 text-xs whitespace-nowrap text-charcoal/70">{suffix}</span> : null}
    </span>
  );
}

/** Opens WhatsApp with a message (the app on phones, WhatsApp Web on computers). */
export function shareOnWhatsApp(text: string) {
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}

/** The two buttons under every result: the app that does the rest (the lead), and sharing the result on WhatsApp. */
/**
 * Phones and tablets: the answer stays in view at the bottom of the screen while the form is filled in,
 * with the way into the planner next to it. Tapping the number scrolls to the full result.
 */
export function ResultBar({ target, label, value, href, cta = "Track in planner" }: { target: string; label: string; value: string; href: string; cta?: string }) {
  return (
    <div
      data-result-bar
      className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 bg-plum px-4 py-2.5 text-cream shadow-lift md:pr-24 lg:hidden"
      style={{ paddingBottom: "calc(0.625rem + env(safe-area-inset-bottom))" }}
    >
      <a href={`#${target}`} className="min-w-0 flex-1">
        <span className="block text-xs text-cream/70">{label}</span>
        <span className="block truncate font-display text-xl leading-tight tabular-nums">{value}</span>
      </a>
      <a href={href} className="shrink-0 rounded-full bg-marigold px-4 py-2 text-sm font-semibold text-plum">
        {cta} →
      </a>
    </div>
  );
}

export function ResultActions({ cta, href, onShare }: { cta: string; href: string; onShare: () => void }) {
  return (
    <div className="mt-6 flex flex-wrap gap-2">
      <a href={href} className="rounded-full bg-marigold px-5 py-2.5 font-semibold text-plum transition-transform hover:-translate-y-0.5">
        {cta}
      </a>
      <button type="button" onClick={onShare} className="rounded-full px-5 py-2.5 font-semibold ring-1 ring-cream/40 hover:bg-cream/10">
        Share on WhatsApp
      </button>
    </div>
  );
}

/**
 * State that is kept on this device (localStorage), so a half-filled list is still there next time.
 * It starts from `initial` (as the server rendered it) and loads the saved copy after the page has loaded.
 */
export function useSaved<T extends object>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const ready = useRef(false);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- loading the saved copy once, after hydration
      if (saved) setValue({ ...initial, ...JSON.parse(saved) });
    } catch {}
    ready.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per key
  }, [key]);
  useEffect(() => {
    if (!ready.current) return;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue] as const;
}

/** A plain text, date or time box. */
export function TextBox({
  value, onChange, placeholder, max, type = "text", numeric, label,
}: { value: string; onChange: (s: string) => void; placeholder?: string; max?: number; type?: "text" | "date" | "time" | "tel"; numeric?: boolean; label?: string }) {
  return (
    <input
      type={type}
      value={value}
      maxLength={max}
      placeholder={placeholder}
      inputMode={numeric ? "numeric" : undefined}
      aria-label={label}
      autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
      className="min-h-11 w-full min-w-0 rounded-xl border border-plum/15 bg-paper px-3 py-2.5 outline-none placeholder:text-charcoal/35 focus:border-plum/50"
    />
  );
}

/** Copies text and says so for a moment. Falls back to a hidden box where the clipboard isn't allowed (in-app browsers). */
export function CopyButton({ text, dark, big }: { text: string; dark?: boolean; big?: boolean }) {
  const [state, setState] = useState<"" | "ok" | "no">("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const t = document.createElement("textarea");
      t.value = text;
      t.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(t);
      t.select();
      try { ok = document.execCommand("copy"); } catch {}
      t.remove();
    }
    setState(ok ? "ok" : "no");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState(""), 1800);
  };
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={big ? undefined : `Copy ${text}`}
      className={`shrink-0 rounded-full font-semibold ${big ? "px-5 py-2.5" : "min-h-10 px-3 text-sm"} ${dark ? "text-cream ring-1 ring-cream/40 hover:bg-cream/10" : "text-plum hover:bg-plum/5"}`}
    >
      {state === "ok" ? "Copied" : state === "no" ? "Couldn't copy" : "Copy"}
    </button>
  );
}
