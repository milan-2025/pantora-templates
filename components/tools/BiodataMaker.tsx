"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Choices, Field, Group, ResultBar, Segmented, TextBox } from "@/components/tools/ToolUi";
import { BLESSINGS, DESIGNS, SECTION_TITLES, cleanBiodata, emptyBiodata, filled, relabel, wrap, type Biodata, type BiodataLang, type Section } from "@/lib/tools/biodata";

const ACCENT = "#A23A2F";
const TINT = "#F8E1DD";
const KEY = "pt-biodata";
/** A4 at 200 dots per inch. */
const W = 1654, H = 2339;

/** The page's own fonts, with the phone's Hindi and Punjabi fonts behind them. */
function fonts() {
  const css = getComputedStyle(document.body);
  const dm = css.getPropertyValue("--font-dm-serif").trim() || "Georgia", pop = css.getPropertyValue("--font-poppins").trim() || "Arial";
  return { serif: `${dm}, "Noto Serif Devanagari", "Noto Sans Devanagari", "Noto Sans Gurmukhi", "Noto Naskh Arabic", serif`, sans: `${pop}, "Noto Sans Devanagari", "Kohinoor Devanagari", "Noto Sans Gurmukhi", sans-serif` };
}

/** Draws the whole page. Everything is shrunk a step at a time until it fits on one A4 side. */
function draw(cv: HTMLCanvasElement, b: Biodata, photo: HTMLImageElement | null) {
  const c = cv.getContext("2d")!;
  const d = DESIGNS.find((x) => x.key === b.design) ?? DESIGNS[0];
  const f = fonts();
  const sections = filled(b);
  const M = 150, inner = W - M * 2;
  const PW = 400, PH = 500;

  const layout = (k: number, paint: boolean): number => {
    const font = (px: number, face: string, weight = 400) => { c.font = `${weight} ${Math.round(px * k)}px ${face}`; };
    const top = 175;
    let y = top;
    const textW = photo ? inner - PW - 60 : inner;
    const cx = photo ? M : W / 2;
    c.textAlign = photo ? "left" : "center";
    c.textBaseline = "alphabetic";
    if (b.blessing) {
      font(44, f.serif); y += 44 * k;
      if (paint) { c.fillStyle = d.accent; c.fillText(b.blessing, cx, y); }
      y += 34 * k;
    }
    font(104, f.serif);
    for (const line of wrap(b.name || (b.lang === "hi" ? "आपका नाम" : "Your name"), textW, (s) => c.measureText(s).width).slice(0, 3)) {
      y += 104 * k;
      if (paint) { c.fillStyle = d.ink; c.fillText(line, cx, y); }
      y += 12 * k;
    }
    y += 26 * k;
    if (paint) {
      c.fillStyle = d.accent;
      const lw = 170;
      c.fillRect(photo ? M : W / 2 - lw / 2, y, lw, 6);
    }
    y += 6;
    // With a photo, the first section sits beside it; the rest use the full width.
    const photoBottom = top + PH + 50;
    c.textAlign = "left";
    sections.forEach((s, si) => {
      const beside = Boolean(photo) && y < photoBottom && si === 0;
      if (!beside && photo && y < photoBottom) y = photoBottom;
      y += 62 * k;
      font(50, f.serif); y += 42 * k;
      if (paint) { c.fillStyle = d.accent; c.fillText(s.title, M, y); }
      y += 24 * k;
      const labelW = 380;
      for (const r of s.rows) {
        // Rows below the photo may use the whole width, even in the section that began beside it.
        const full = !photo || y > photoBottom;
        const right = full ? W - M : W - M - PW - 60;
        font(33, f.sans, 500);
        const ls = wrap(r.label, labelW - 30, (t) => c.measureText(t).width).slice(0, 2);
        font(35, f.sans);
        const vs = wrap(r.value, right - M - labelW, (t) => c.measureText(t).width).slice(0, 6);
        const lh = 50 * k, n = Math.max(ls.length, vs.length);
        if (paint) {
          font(33, f.sans, 500); c.fillStyle = d.accent;
          ls.forEach((t, i) => c.fillText(t, M, y + 40 * k + i * lh));
          font(35, f.sans); c.fillStyle = d.ink;
          vs.forEach((t, i) => c.fillText(t, M + labelW, y + 40 * k + i * lh));
        }
        y += n * lh + 14 * k;
      }
    });
    return y;
  };

  let k = 1;
  while (k > 0.5 && layout(k, false) > H - 170) k -= 0.03;
  c.fillStyle = d.paper; c.fillRect(0, 0, W, H);
  // Frame: a broad soft band with a thin line inside it, and a small paisley-like dot at each corner.
  c.strokeStyle = d.soft; c.lineWidth = 34; c.strokeRect(47, 47, W - 94, H - 94);
  c.strokeStyle = d.accent; c.lineWidth = 3; c.strokeRect(84, 84, W - 168, H - 168);
  for (const [x, y] of [[84, 84], [W - 84, 84], [84, H - 84], [W - 84, H - 84]]) {
    c.fillStyle = d.paper; c.beginPath(); c.arc(x, y, 24, 0, Math.PI * 2); c.fill();
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; c.fillStyle = d.accent; c.beginPath(); c.arc(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 6, 0, Math.PI * 2); c.fill(); }
  }
  if (photo) {
    const x = W - M - PW, y = 175;
    const scale = Math.max(PW / photo.naturalWidth, PH / photo.naturalHeight), sw = PW / scale, sh = PH / scale;
    c.save();
    c.beginPath(); c.roundRect(x, y, PW, PH, 18); c.clip();
    // Portraits keep the head: the crop leans to the top of the picture.
    c.drawImage(photo, (photo.naturalWidth - sw) / 2, (photo.naturalHeight - sh) * 0.25, sw, sh, x, y, PW, PH);
    c.restore();
    c.strokeStyle = d.soft; c.lineWidth = 12; c.beginPath(); c.roundRect(x, y, PW, PH, 18); c.stroke();
  }
  layout(k, true);
}

const toBlob = (cv: HTMLCanvasElement) => new Promise<Blob>((ok, no) => cv.toBlob((x) => (x ? ok(x) : no(new Error("no image"))), "image/jpeg", 0.92));
function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

/** The maker on /marriage-biodata-maker. The page is drawn, saved and turned into a PDF on this device. */
export function BiodataMaker() {
  const [b, setB] = useState<Biodata>(() => emptyBiodata());
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const cv = useRef<HTMLCanvasElement>(null);
  const ready = useRef(false);

  useEffect(() => {
    try {
      const s = localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- loading the saved copy once, after hydration
      if (s) setB(cleanBiodata(JSON.parse(s)));
    } catch {}
    ready.current = true;
  }, []);
  useEffect(() => {
    if (ready.current) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch {} }
    let live = true;
    const t = setTimeout(() => { void document.fonts.ready.then(() => { if (live && cv.current) draw(cv.current, b, photo); }); }, 120);
    return () => { live = false; clearTimeout(t); };
  }, [b, photo]);

  const field = (si: number, fi: number, k: "label" | "value", x: string) =>
    setB((o) => ({ ...o, sections: o.sections.map((s, i) => (i !== si ? s : { ...s, fields: s.fields.map((f, j) => (j !== fi ? f : { ...f, [k]: x })) })) }));
  const addField = (si: number) => setB((o) => ({ ...o, sections: o.sections.map((s, i) => (i !== si || s.fields.length >= 14 ? s : { ...s, fields: [...s.fields, { id: `x${Date.now().toString(36)}`, label: "", value: "" }] })) }));
  const dropField = (si: number, fi: number) => setB((o) => ({ ...o, sections: o.sections.map((s, i) => (i !== si ? s : { ...s, fields: s.fields.filter((_, j) => j !== fi) })) }));

  const pickPhoto = (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { setPhoto(img); setNote(""); };
    img.onerror = () => { URL.revokeObjectURL(url); setNote("That picture couldn't be opened. Please try a JPG or PNG."); };
    img.src = url;
  };
  const fileName = `Biodata ${b.name.replace(/[^\p{L}\p{M}\p{N} ]/gu, "").trim() || "Pandora"}`;
  const run = useCallback(async (what: "pdf" | "image" | "share") => {
    if (!cv.current) return;
    setBusy(what); setNote("");
    try {
      draw(cv.current, b, photo);
      const jpg = await toBlob(cv.current);
      if (what === "pdf") {
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.create();
        doc.setTitle(fileName);
        const page = doc.addPage([595.28, 841.89]);
        page.drawImage(await doc.embedJpg(await jpg.arrayBuffer()), { x: 0, y: 0, width: 595.28, height: 841.89 });
        save(new Blob([(await doc.save()) as BlobPart], { type: "application/pdf" }), `${fileName}.pdf`);
      } else {
        const file = new File([jpg], `${fileName}.jpg`, { type: "image/jpeg" });
        if (what === "share" && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
        else save(jpg, file.name);
      }
    } catch (e) {
      if ((e as Error)?.name !== "AbortError") setNote("That didn't work in this browser. Please open this page in Chrome or Safari and try again.");
    }
    setBusy("");
  }, [b, photo, fileName]);

  const section = (s: Section, si: number) => (
    <details key={s.key} open={si === 0} className="card rounded-3xl p-6 md:p-7">
      <summary className="cursor-pointer font-display text-2xl">{SECTION_TITLES[b.lang][s.key]}</summary>
      <div className="mt-4 grid gap-3">
        {s.fields.map((f, fi) => (
          <div key={f.id} className="flex items-end gap-1">
            <div className="grid min-w-0 flex-1 gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] sm:items-center sm:gap-2">
              <input
                aria-label="Heading"
                value={f.label}
                onChange={(e) => field(si, fi, "label", e.target.value)}
                maxLength={40}
                placeholder="Heading"
                className="min-w-0 rounded-md bg-transparent py-1 text-sm font-semibold text-plum outline-none placeholder:text-charcoal/40 focus:bg-plum/5"
              />
              <TextBox label={f.label || "Details"} value={f.value} onChange={(x) => field(si, fi, "value", x)} max={240} />
            </div>
            <button type="button" onClick={() => dropField(si, fi)} aria-label={`Remove ${f.label || "this line"}`} className="grid size-11 shrink-0 place-items-center rounded-full text-lg text-charcoal/50 hover:bg-plum/5">×</button>
          </div>
        ))}
        {s.fields.length < 14 ? <button type="button" onClick={() => addField(si)} className="justify-self-start rounded-full px-1 py-2 text-sm font-semibold" style={{ color: ACCENT }}>+ Add a line</button> : null}
      </div>
    </details>
  );

  return (
    <div className="grid gap-6 pb-20 lg:grid-cols-[1.1fr_1fr] lg:pb-0">
      <ResultBar target="biodata-result" label="Your biodata" value={b.name || "Fill in your name"} href="#biodata-result" cta="See it" />
      <div className="grid content-start gap-5">
        <div className="card grid gap-5 rounded-3xl p-6 md:p-7">
          <Field label={b.lang === "hi" ? "पूरा नाम" : "Full name"}><TextBox value={b.name} onChange={(x) => setB((o) => ({ ...o, name: x }))} max={80} placeholder="Riya Sharma" /></Field>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-plum">Photo (optional)</p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="cursor-pointer rounded-full border border-plum/20 bg-paper px-4 py-2.5 text-sm font-semibold text-plum">
                {photo ? "Change photo" : "Choose a photo"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {photo ? <button type="button" onClick={() => setPhoto(null)} className="py-2 text-sm font-semibold underline-offset-4 hover:underline" style={{ color: ACCENT }}>Remove</button> : null}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-semibold text-plum">Headings in</p>
            <Segmented label="Language of the headings" options={[{ key: "en", label: "English" }, { key: "hi", label: "हिंदी" }]} value={b.lang} onChange={(l: BiodataLang) => setB((o) => relabel(o, l))} accent={ACCENT} tint={TINT} />
          </div>
          <Group label="Words at the top"><Choices options={BLESSINGS} value={b.blessing} onChange={(x) => setB((o) => ({ ...o, blessing: x }))} accent={ACCENT} tint={TINT} /></Group>
          <Group label="Design"><Choices options={DESIGNS} value={b.design} onChange={(x) => setB((o) => ({ ...o, design: x }))} accent={ACCENT} tint={TINT} /></Group>
        </div>
        {b.sections.map(section)}
        <p className="text-sm text-charcoal/70">Empty lines are left out. Your details are kept on this device only; the photo is not saved. <button type="button" className="font-semibold underline underline-offset-4" onClick={() => { if (window.confirm("Clear everything you have typed?")) { setB(emptyBiodata(b.lang)); setPhoto(null); } }}>Clear everything</button></p>
      </div>
      <div id="biodata-result" className="scroll-mt-24 self-start lg:sticky lg:top-28">
        <canvas ref={cv} width={W} height={H} role="img" aria-label={`Biodata of ${b.name || "you"}`} className="h-auto w-full rounded-lg bg-paper shadow-lift" />
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" disabled={Boolean(busy)} onClick={() => run("pdf")} className="rounded-full bg-plum px-5 py-2.5 font-semibold text-cream disabled:opacity-60">{busy === "pdf" ? "Making the PDF…" : "Download PDF"}</button>
          <button type="button" disabled={Boolean(busy)} onClick={() => run("share")} className="rounded-full bg-marigold px-5 py-2.5 font-semibold text-plum disabled:opacity-60">Share picture</button>
          <button type="button" disabled={Boolean(busy)} onClick={() => run("image")} className="rounded-full px-4 py-2.5 font-semibold text-plum ring-1 ring-plum/25 disabled:opacity-60">Save picture</button>
        </div>
        {note ? <p role="alert" className="mt-3 text-sm font-medium" style={{ color: ACCENT }}>{note}</p> : null}
      </div>
    </div>
  );
}
