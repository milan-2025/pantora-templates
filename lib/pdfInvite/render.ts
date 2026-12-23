import "server-only";
import { readFile } from "fs/promises";
import path from "path";
import pdfFontkit from "@pdf-lib/fontkit";
import { create } from "fontkit";
import {
  PDFDocument, PDFName, PDFString, PDFHexString, concatTransformationMatrix, degrees, clip, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb,
  setLineWidth, setStrokingColor, setTextRenderingMode, TextRenderingMode,
  type PDFFont, type PDFImage, type PDFPage,
} from "pdf-lib";
import {
  CARD_W, SCENE, SCRIPT_SKEW, SCRIPT_STROKE, SCRIPT_WORD_GAP, THEMES, BLEED, TABLE_LIGHT, cardHeight, layoutPage, picturesOf, sceneMatrix,
  type FontId, type LinkFor, type Matrix, type Measure, type Page, type PdfConfig, type Prim,
} from "./design";

/** Draws a PDF invite: sharp text and shapes over the card artwork, with real links. */

const DIR = path.join(process.cwd(), "public/pdf-invites");
const files = new Map<string, Promise<Buffer>>();
function file(name: string) {
  let f = files.get(name);
  if (!f) { f = readFile(path.join(DIR, name)); files.set(name, f); f.catch(() => files.delete(name)); }
  return f;
}

const FONT_FILE: Record<FontId, string> = { script: "fonts/imperial-script.ttf", serif: "fonts/besley.ttf", italic: "fonts/besley-italic.ttf" };
/** Indian scripts the Latin fonts can't write. Drawn as shapes, so conjuncts and vowel signs always come out right. */
const SCRIPTS: [number, number, string][] = [
  [0x0900, 0x097f, "devanagari"], [0x0980, 0x09ff, "bengali"], [0x0a00, 0x0a7f, "gurmukhi"], [0x0a80, 0x0aff, "gujarati"],
  [0x0b80, 0x0bff, "tamil"], [0x0c00, 0x0c7f, "telugu"], [0x0c80, 0x0cff, "kannada"], [0x0d00, 0x0d7f, "malayalam"],
];
type Glyphs = { glyphs: { path: { commands: { command: string; args: number[] }[] }; advanceWidth: number }[]; positions: { xAdvance: number; xOffset: number; yOffset: number }[] };
type Kit = { unitsPerEm: number; hasGlyphForCodePoint(c: number): boolean; layout(s: string): Glyphs };
const kits = new Map<string, Promise<Kit>>();
const kit = (name: string) => {
  let k = kits.get(name);
  if (!k) { k = file(name).then((b) => create(b) as unknown as Kit); kits.set(name, k); k.catch(() => kits.delete(name)); }
  return k;
};
const scriptOf = (c: number) => SCRIPTS.find(([a, b]) => c >= a && c <= b)?.[2] ?? null;

type Run = { v: string; script: string | null };
/** Splits text into Latin runs and runs of one Indian script; characters no font has (emoji) are left out. */
export function runsOf(text: string, latin: (c: number) => boolean): Run[] {
  const out: Run[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0)!, last = out[out.length - 1], sc = scriptOf(c);
    if (sc) { if (last?.script === sc) last.v += ch; else out.push({ v: ch, script: sc }); }
    else if (c === 0x200c || c === 0x200d || c === 0x0964 || c === 0x0965) { if (last?.script) last.v += ch; }
    else if (latin(c)) { if (last && !last.script) last.v += ch; else out.push({ v: ch, script: null }); }
  }
  return out;
}

const hex = (h: string) => rgb(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
const OP: Record<string, string> = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" };

export type PdfInput = {
  pages: Page[]; cfg: PdfConfig; names: { b: string; g: string }; guest?: string; links: LinkFor; title: string;
  /** The free preview: "Pandora Templates, preview only" across every page. */
  watermark?: boolean;
};

export async function renderPdf(input: PdfInput): Promise<Uint8Array> {
  const { cfg } = input;
  const doc = await PDFDocument.create();
  doc.registerFontkit(pdfFontkit);
  doc.setTitle(input.title, { showInWindowTitleBar: true });
  doc.setSubject("Wedding invitation");
  doc.setAuthor(input.title.split(" · ")[0]);
  doc.setProducer("");
  doc.setCreator("");
  doc.setLanguage("en");

  const fonts = {} as Record<FontId, { pdf: PDFFont; kit: Kit }>;
  for (const id of Object.keys(FONT_FILE) as FontId[]) fonts[id] = { pdf: await doc.embedFont(await file(FONT_FILE[id]), { subset: true }), kit: await kit(FONT_FILE[id]) };
  const everything = JSON.stringify([input.names, cfg, input.guest ?? "", input.pages]);
  const indic = new Map<string, Kit>();
  for (const [a, b, name] of SCRIPTS) if ([...everything].some((ch) => ch.codePointAt(0)! >= a && ch.codePointAt(0)! <= b)) indic.set(name, await kit(`fonts/noto-${name}.ttf`));

  // In the script face each word is its own run, so the wider word gap can be added between them.
  const runs = (v: string, f: FontId) => runsOf(v, (c) => fonts[f].kit.hasGlyphForCodePoint(c))
    .flatMap((r) => (f === "script" && !r.script ? r.v.split(/(?<= )/).map((x) => ({ v: x, script: null })) : [r]));
  // The script face has small letters for its size; the other scripts are set to look the same height beside it.
  const indicSize = (s: number, f: FontId) => (f === "script" ? s * 0.66 : s);
  const runWidth = (r: Run, f: FontId, s: number) => {
    if (!r.script) return fonts[f].pdf.widthOfTextAtSize(r.v, s) + (f === "script" && r.v.endsWith(" ") ? SCRIPT_WORD_GAP * s : 0);
    const k = indic.get(r.script)!;
    return (k.layout(r.v).positions.reduce((a, p) => a + p.xAdvance, 0) * indicSize(s, f)) / k.unitsPerEm;
  };
  const measure: Measure = (v, f, s) => runs(v, f).reduce((a, r) => a + runWidth(r, f, s), 0);

  const images = new Map<string, PDFImage>();
  const image = async (name: string) => {
    if (!images.has(name)) images.set(name, await doc.embedJpg(await file(name)));
    return images.get(name)!;
  };

  for (const pg of input.pages) {
    const H = cardHeight(pg.card, cfg.scene), pics = picturesOf(pg.card, cfg);
    const size: [number, number] = cfg.scene ? [SCENE.w, SCENE.h] : [CARD_W, H];
    const page = doc.addPage(size);
    page.drawRectangle({ x: 0, y: 0, width: size[0], height: size[1], color: hex(THEMES[cfg.theme].paper) });
    page.drawImage(await image(`${pics.back}.jpg`), { x: 0, y: 0, width: size[0], height: size[1] });
    const prims = layoutPage({ page: pg, cfg, names: input.names, guest: input.guest, links: input.links }, measure);
    const M: Matrix = cfg.scene ? sceneMatrix(pg.card) : [1, 0, 0, 1, 0, 0];
    // Card points run down from the top; PDF points run up from the bottom.
    const PH = size[1];
    page.pushOperators(pushGraphicsState(), concatTransformationMatrix(M[0], -M[1], -M[2], M[3], M[4] + M[2] * H, PH - M[5] - M[3] * H));
    const up = (y: number) => H - y;
    if (pics.art) {
      const art = await image(`${pics.art}.jpg`), x = -BLEED, w = CARD_W + 2 * BLEED;
      for (const l of pics.laid) {
        page.pushOperators(pushGraphicsState(), rectangle(x, up(l.y + l.h), w, l.h), clip(), endPath());
        page.drawImage(art, { x, y: up(l.at + l.full), width: w, height: l.full });
        page.pushOperators(popGraphicsState());
      }
      page.drawRectangle({ x, y: -BLEED, width: w, height: H + 2 * BLEED, color: hex(TABLE_LIGHT.color), opacity: TABLE_LIGHT.opacity });
    }
    for (const p of prims) {
      if (p.t === "path") {
        page.drawSvgPath(p.d, { x: p.x, y: up(p.y), scale: p.k, ...(p.fill ? { color: hex(p.fill) } : {}), ...(p.stroke ? { borderColor: hex(p.stroke), borderWidth: p.w ?? 1 } : {}) });
      } else if (p.t === "text") {
        let x = p.x - measure(p.v, p.f, p.s) / 2;
        const heavy = p.f === "script";
        if (heavy) page.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.FillAndOutline), setStrokingColor(hex(p.c)), setLineWidth(p.s * SCRIPT_STROKE));
        for (const r of runs(p.v, p.f)) {
          if (!r.script) page.drawText(r.v, { x, y: up(p.y), size: p.s, font: fonts[p.f].pdf, color: hex(p.c), ...(p.f === "script" ? { ySkew: degrees(SCRIPT_SKEW) } : {}) });
          else drawOutline(page, indic.get(r.script)!, r.v, x, up(p.y), indicSize(p.s, p.f), p.c);
          x += runWidth(r, p.f, p.s);
        }
        if (heavy) page.pushOperators(popGraphicsState());
      }
    }
    page.pushOperators(popGraphicsState());
    if (input.watermark) mark(page, fonts.serif.pdf);
    const refs = prims.flatMap((p) => (p.t === "link" ? [link(doc, box(p, M, PH), p.url, p.label)] : []));
    if (refs.length) page.node.set(PDFName.of("Annots"), doc.context.obj(refs));
    page.node.set(PDFName.of("Tabs"), PDFName.of("S"));
  }
  return doc.save();
}

/**
 * Plain lettering for other PDFs (guest IDs, photo books): the same fonts, in every script the invites support, without
 * needing any font on the server. `all` is all the text that will be written, so only the scripts in it are loaded.
 */
export async function writer(doc: PDFDocument, all: string, faces: FontId[] = ["serif"]) {
  doc.registerFontkit(pdfFontkit);
  const fonts = new Map<FontId, { pdf: PDFFont; kit: Kit }>();
  for (const id of faces) fonts.set(id, { pdf: await doc.embedFont(await file(FONT_FILE[id]), { subset: true }), kit: await kit(FONT_FILE[id]) });
  const indic = new Map<string, Kit>();
  for (const [a, b, name] of SCRIPTS) if ([...all].some((ch) => ch.codePointAt(0)! >= a && ch.codePointAt(0)! <= b)) indic.set(name, await kit(`fonts/noto-${name}.ttf`));
  const f = (id: FontId) => fonts.get(id) ?? fonts.get(faces[0])!;
  const runs = (v: string, id: FontId) => runsOf(v, (c) => f(id).kit.hasGlyphForCodePoint(c)).filter((r) => !r.script || indic.has(r.script));
  const w = (r: Run, id: FontId, s: number) => (r.script ? (indic.get(r.script)!.layout(r.v).positions.reduce((a, p) => a + p.xAdvance, 0) * s) / indic.get(r.script)!.unitsPerEm : f(id).pdf.widthOfTextAtSize(r.v, s));
  const width = (v: string, s: number, id: FontId = faces[0]) => runs(v, id).reduce((a, r) => a + w(r, id, s), 0);
  return {
    width,
    /** Writes one line with its baseline at y, and shrinks it to fit `max` if it is wider. align is where x is on the line. */
    line(page: PDFPage, v: string, x: number, y: number, s: number, o: { color?: string; face?: FontId; max?: number; align?: "left" | "center" } = {}) {
      const id = o.face ?? faces[0], full = width(v, s, id), size = o.max && full > o.max ? (s * o.max) / full : s;
      let at = o.align === "center" ? x - width(v, size, id) / 2 : x;
      for (const r of runs(v, id)) {
        if (!r.script) page.drawText(r.v, { x: at, y, size, font: f(id).pdf, color: hex(o.color ?? "#2b1f2f") });
        else drawOutline(page, indic.get(r.script)!, r.v, at, y, size, o.color ?? "#2b1f2f");
        at += w(r, id, size);
      }
    },
  };
}

/** Small, see-through marks spread over the finished page. The buttons under them still work. */
function mark(page: PDFPage, font: PDFFont) {
  const { width: w, height: h } = page.getSize(), turn = 28, a = (turn * Math.PI) / 180;
  const lines: [string, number, number][] = [["PANDORA TEMPLATES", 0.042, 0], ["PREVIEW ONLY", 0.034, -0.05]]; // text, size, how far below
  for (let i = 0; i < 5; i++) {
    // Every other row is shifted, so the marks sit like bricks instead of in columns.
    for (const at of i % 2 ? [0.5] : [0.2, 0.8]) {
      for (const [text, k, below] of lines) {
        const size = w * k, half = font.widthOfTextAtSize(text, size) / 2, drop = w * below;
        page.drawText(text, {
          x: w * at - half * Math.cos(a) - drop * Math.sin(a), y: h * (0.9 - i * 0.2) - half * Math.sin(a) + drop * Math.cos(a),
          size, font, color: hex("#3b1f4a"), opacity: 0.2, rotate: degrees(turn),
        });
      }
    }
  }
}

/** The upright box around a (possibly tilted) link area, in PDF points. */
function box(p: Extract<Prim, { t: "link" }>, m: Matrix, pageH: number): [number, number, number, number] {
  const pts = [[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h]].map(([x, y]) => [m[0] * x + m[2] * y + m[4], pageH - (m[1] * x + m[3] * y + m[5])]);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
function link(doc: PDFDocument, rect: [number, number, number, number], url: string, label: string) {
  return doc.context.register(doc.context.obj({
    Type: "Annot", Subtype: "Link", Rect: rect, Border: [0, 0, 0], F: 4, H: "N",
    A: { Type: "Action", S: "URI", URI: PDFString.of(url.replace(/[\\()]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)) },
    Contents: PDFHexString.fromText(label),
  }));
}
function drawOutline(page: PDFPage, font: Kit, text: string, x: number, y: number, size: number, color: string) {
  const g = font.layout(text), d: string[] = [];
  let pen = 0;
  g.glyphs.forEach((gl, i) => {
    const pos = g.positions[i], ox = pen + pos.xOffset, oy = pos.yOffset;
    for (const c of gl.path.commands) d.push(OP[c.command] + c.args.map((a, j) => Math.round(j % 2 ? -(a + oy) : a + ox)).join(" "));
    pen += pos.xAdvance;
  });
  if (d.length) page.drawSvgPath(d.join(""), { x, y, scale: size / font.unitsPerEm, color: hex(color) });
}
