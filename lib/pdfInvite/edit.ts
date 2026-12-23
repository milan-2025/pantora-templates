/** Saving from the PDF invite maker. Pure: merges what the maker edits into the invite, and leaves the rest alone. */
import type { PdfEvent } from "./design";

type Doc = Record<string, unknown>;
export type PdfEdit = { b?: unknown; g?: unknown; date?: unknown; ev?: unknown; pdf?: unknown; ren?: unknown };
const low = (v: unknown) => String(v ?? "").trim().toLowerCase();
const evs = (v: unknown) => (Array.isArray(v) ? (v.filter((e) => e && typeof e === "object") as (PdfEvent & Doc)[]) : []);

/**
 * The invite's state with the maker's changes. The maker only sends names, date, events and PDF settings, so the
 * guest list and the website's design are never touched. When a wedding planner is connected it owns the names, the
 * dates and its own functions: for those only the card's settings, the dress code and the map link are taken.
 */
export function mergeEdit(state: Doc, edit: PdfEdit, linked: boolean): Doc {
  const out: Doc = { ...state };
  if (edit.pdf !== undefined) out.pdf = edit.pdf;
  if (!linked) {
    if (typeof edit.b === "string" && edit.b.trim()) out.b = edit.b.trim().slice(0, 60);
    if (typeof edit.g === "string" && edit.g.trim()) out.g = edit.g.trim().slice(0, 60);
    if (typeof edit.date === "string" && edit.date) out.date = edit.date.slice(0, 16);
    if (Array.isArray(edit.ev)) out.ev = evs(edit.ev);
    // Families remember their events by name, so a renamed event is renamed there too.
    const ren = new Map((Array.isArray(edit.ren) ? edit.ren : []).flatMap((r) => (Array.isArray(r) && low(r[0]) && low(r[1]) ? [[low(r[0]), low(r[1])] as [string, string]] : [])));
    if (ren.size && Array.isArray(state.gu)) out.gu = (state.gu as Doc[]).map((g) => (Array.isArray(g.en) ? { ...g, en: g.en.map((n) => ren.get(low(n)) ?? n) } : g));
    return out;
  }
  if (!Array.isArray(edit.ev)) return out;
  const saved = evs(state.ev), byKey = new Map(saved.filter((e) => e.pk).map((e) => [String(e.pk), e]));
  const seen = new Set<string>();
  const ev = evs(edit.ev).flatMap((e) => {
    if (!e.pk) return [e];
    const was = byKey.get(String(e.pk));
    if (!was || seen.has(String(e.pk))) return []; // the planner has dropped this function meanwhile
    seen.add(String(e.pk));
    const next: PdfEvent & Doc = { ...was };
    for (const k of ["x", "mp", "pdf"] as const) if (e[k] !== undefined) (next as Doc)[k] = e[k];
    if (!e.mp) delete next.mp;
    return [next];
  });
  out.ev = [...ev, ...saved.filter((e) => e.pk && !seen.has(String(e.pk)))];
  return out;
}

/**
 * The invite website's editor sends the whole invite back when it saves, including the PDF settings it loaded with.
 * Those may be older than what the PDF maker has saved since, so the saved ones always win.
 */
export function keepPdf(saved: Doc, state: Doc): Doc {
  const was = evs(saved.ev), out: Doc = { ...state };
  if (saved.pdf === undefined) delete out.pdf;
  else out.pdf = saved.pdf;
  if (!Array.isArray(state.ev) || !was.some((e) => e.pdf)) return out;
  const sameList = was.length === evs(state.ev).length;
  out.ev = evs(state.ev).map((e, i) => {
    const hit = (e.pk ? was.find((w) => w.pk === e.pk) : was.find((w) => !w.pk && low(w.n) === low(e.n))) ?? (sameList && !e.pk && !was[i].pk ? was[i] : null);
    if (!hit) return e;
    const { pdf: _old, ...rest } = e;
    return hit.pdf ? { ...rest, pdf: hit.pdf } : rest;
  });
  return out;
}

/** "Ananya & Kabir - Sharma Family.pdf", safe on every system. */
export const fileNameFor = (couple: string, guest?: string | null) =>
  `${[couple, guest].filter(Boolean).join(" - ").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Wedding invitation"}.pdf`;
