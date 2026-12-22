"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BLEED, CARD_W, SCENE, SCRIPT_SKEW, SCRIPT_STROKE, SCRIPT_WORD_GAP, TABLE_LIGHT, cardHeight, layoutPage, picturesOf, sceneMatrix,
  type FontId, type LinkFor, type Measure, type Page, type PdfConfig,
} from "@/lib/pdfInvite/design";

const FAMILY: Record<FontId, string> = { script: "Card Script", serif: "Card Serif", italic: "Card Italic" };
const cache = new Map<string, number>();
let ctx: CanvasRenderingContext2D | null = null;

const measure: Measure = (v, f, s) => {
  const key = f + v;
  let w = cache.get(key);
  if (w === undefined) {
    ctx ??= document.createElement("canvas").getContext("2d")!;
    ctx.font = `100px "${FAMILY[f]}"`;
    w = ctx.measureText(v).width / 100;
    cache.set(key, w);
  }
  return (w + (f === "script" ? (v.match(/ /g)?.length ?? 0) * SCRIPT_WORD_GAP : 0)) * s;
};

/** Loads the card fonts for the text on screen; the number changes whenever lettering has to be measured again. */
export function useCardFonts(text: string) {
  const [ready, setReady] = useState(0);
  useEffect(() => {
    let on = true;
    // Every distinct character is enough to pick the right font files.
    const chars = [...new Set(`Aa1 ${text}`)].join("");
    Promise.all(Object.values(FAMILY).map((f) => document.fonts.load(`100px "${f}"`, chars).catch(() => []))).then((r) => {
      if (!on) return;
      const n = r.flat().length;
      setReady((was) => { if (was !== n) cache.clear(); return n; });
    });
    return () => { on = false; };
  }, [text]);
  return ready;
}

type Props = { page: Page; cfg: PdfConfig; names: { b: string; g: string }; guest?: string; links: LinkFor; fonts: number; label: string; className?: string };

/** One page of the PDF, drawn by the same layout as the file itself. */
export function CardPreview({ page, cfg, names, guest, links, fonts, label, className }: Props) {
  const prims = useMemo(() => (fonts ? layoutPage({ page, cfg, names, guest, links }, measure) : []), [page, cfg, names, guest, links, fonts]);
  const H = cardHeight(page.card, cfg.scene);
  const [w, h] = cfg.scene ? [SCENE.w, SCENE.h] : [CARD_W, H];
  const pics = picturesOf(page.card, cfg), wide = CARD_W + 2 * BLEED;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} className={className}>
      <image href={`/pdf-invites/${pics.back}.webp`} width={w} height={h} />
      <g transform={cfg.scene ? `matrix(${sceneMatrix(page.card).join(" ")})` : undefined}>
        {pics.laid.map((l, i) => (
          <svg key={`art${i}`} x={-BLEED} y={l.y} width={wide} height={l.h} viewBox={`0 ${l.y - l.at} ${wide} ${l.h}`}>
            <image href={`/pdf-invites/${pics.art}.webp`} width={wide} height={l.full} preserveAspectRatio="none" />
          </svg>
        ))}
        {pics.art && <rect x={-BLEED} y={-BLEED} width={wide} height={H + 2 * BLEED} fill={TABLE_LIGHT.color} opacity={TABLE_LIGHT.opacity} />}
        {prims.map((p, i) => {
          if (p.t === "path") return <path key={i} d={p.d} transform={`translate(${p.x} ${p.y}) scale(${p.k})`} fill={p.fill ?? "none"} stroke={p.stroke} strokeWidth={p.w} />;
          if (p.t === "link") return null;
          const script = p.f === "script";
          return (
            <text
              key={i} transform={`translate(${p.x} ${p.y})${script ? ` skewX(-${SCRIPT_SKEW})` : ""}`} fontFamily={`"${FAMILY[p.f]}"`} fontSize={p.s} fill={p.c} textAnchor="middle"
              {...(script ? { stroke: p.c, strokeWidth: p.s * SCRIPT_STROKE, style: { wordSpacing: p.s * SCRIPT_WORD_GAP } } : {})}
            >
              {p.v}
            </text>
          );
        })}
      </g>
    </svg>
  );
}
