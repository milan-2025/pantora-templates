"use client";

import { useEffect, useState } from "react";
import { FieldLabel, useDocumentInfo, useField, useFormFields } from "@payloadcms/ui";
import { mergeFieldStyles } from "@payloadcms/ui/shared";
import type { NumberFieldClientComponent, NumberFieldClientProps } from "payload";
import { NO_LIMIT } from "@/lib/ownLimits";
import type { OwnLimitKind } from "@/lib/cms/ownLimitField";

type Info = { plans: Record<string, { name: string; limits: Record<string, number | null> }>; used: Record<string, number>; links?: { label: string; href: string }[] };
type Props = NumberFieldClientProps & { kind: OwnLimitKind; limit: string; lower: string; decimals?: boolean };

// Every limit on the page asks for the same thing, so they share one request (asked again after each save).
const asked = new Map<string, Promise<Info | null>>();
const load = (url: string, version: string) => {
  const key = `${url}#${version}`;
  if (!asked.has(key)) {
    asked.clear();
    asked.set(key, fetch(url, { credentials: "same-origin" }).then((r) => (r.ok ? (r.json() as Promise<Info>) : null)).catch(() => null));
  }
  return asked.get(key)!;
};
function useInfo(kind: OwnLimitKind) {
  const { id, lastUpdateTime } = useDocumentInfo();
  const [info, setInfo] = useState<Info | null>(null);
  useEffect(() => {
    let on = true;
    void load(`/api/planner/admin-limits?kind=${kind}&id=${encodeURIComponent(String(id ?? ""))}`, String(lastUpdateTime ?? "")).then((i) => on && setInfo(i));
    return () => { on = false; };
  }, [kind, id, lastUpdateTime]);
  return info;
}
const idOf = (v: unknown) => String(v && typeof v === "object" ? ((v as { id?: unknown; value?: unknown }).id ?? (v as { value?: unknown }).value ?? "") : (v ?? ""));
const show = (n: number | null | undefined) => (n == null ? "no limit" : n.toLocaleString("en-IN"));

const box: React.CSSProperties = { width: "100%", height: 40, padding: "0 10px", borderRadius: 4, border: "1px solid var(--theme-elevation-150)", background: "var(--theme-input-bg)", color: "var(--theme-elevation-800)", fontSize: 13 };

/** One limit for one customer: same as their plan, their own number, or no limit. Shows what the plan gives and what is used. */
export const OwnLimitField = ((props: Props) => {
  const { field, path, kind, limit, lower, decimals, readOnly } = props;
  const { value, setValue, showError, errorMessage, disabled } = useField<number | null>({ path });
  const plan = useFormFields(([f]) => {
    // A Planner Pro business has a plan picked even on its trial, so its status decides.
    if (kind === "studio" && f?.status?.value !== "paid") return "trial";
    return idOf(f?.plan?.value) || (kind === "planner" ? "" : "free");
  });
  const info = useInfo(kind);
  const [typing, setTyping] = useState(false);
  const mode = value == null ? (typing ? "own" : "plan") : value < 0 ? "none" : "own";
  const given = info?.plans[plan]?.limits[limit], used = info?.used[limit], known = Boolean(info?.plans[plan]);
  const off = Boolean(readOnly || disabled);
  const pick = (m: string) => {
    setTyping(m === "own");
    setValue(m === "plan" ? null : m === "none" ? NO_LIMIT : (given ?? used ?? 0));
  };
  const own = mode === "own" && value != null ? value : null;
  const id = `field-${path.replace(/\./g, "__")}`;
  return (
    <div className="field-type number" style={mergeFieldStyles(field)}>
      <FieldLabel htmlFor={id} label={field.label} path={path} />
      <div style={{ display: "flex", gap: 6 }}>
        <select id={id} value={mode} disabled={off} onChange={(e) => pick(e.target.value)} style={{ ...box, flex: 1, minWidth: 0, fontWeight: mode === "plan" ? 400 : 700 }}>
          <option value="plan">{known ? `Same as plan (${show(given)})` : "Same as plan"}</option>
          <option value="own">Own number</option>
          <option value="none">No limit</option>
        </select>
        {mode === "own" && (
          <input
            type="number" min={0} step={decimals ? "any" : 1} disabled={off} aria-label={`${String(field.label)}: own number`} value={value ?? ""}
            onChange={(e) => { setTyping(true); setValue(e.target.value === "" ? null : Math.max(0, Number(e.target.value))); }}
            style={{ ...box, flex: "0 0 90px", borderColor: showError ? "var(--theme-error-500)" : undefined }}
          />
        )}
      </div>
      <p style={{ margin: "6px 0 0", fontSize: 12, lineHeight: 1.45, color: "var(--theme-elevation-500)" }}>
        {showError && errorMessage ? <b style={{ color: "var(--theme-error-500)" }}>{errorMessage}. </b> : null}
        {used != null ? `Using ${show(used)} now. ` : ""}
        {mode !== "plan" && known ? `The ${info!.plans[plan].name} plan gives ${show(given)}. ` : ""}
        {own != null && used != null && own < used ? <b style={{ color: "var(--theme-warning-600)" }}>{lower}</b> : null}
      </p>
    </div>
  );
}) as unknown as NumberFieldClientComponent;

/** Where this customer's other limits are: their photo gallery, guest app, wedding invite and Planner Pro business. */
export function OwnLimitLinks() {
  const info = useInfo("planner");
  if (!info?.links?.length) return null;
  return (
    <p style={{ margin: "0 0 20px", fontSize: 13 }}>
      Limits kept with their other apps:{" "}
      {info.links.map((l, i) => (
        <span key={l.href}>{i ? " · " : ""}<a href={l.href}>{l.label}</a></span>
      ))}
    </p>
  );
}
