/**
 * Makes every file of a PDF invite theme from its full-size artwork.
 *
 *   node scripts/make-pdf-invite-themes.mjs <folder> [theme ...]
 *
 * <folder> holds one 2:3 image per card, named <theme>-<card>.png (cover, mehendi, haldi, ceremony, reception).
 * Written to public/pdf-invites: art/ (the card), thumb/ (the pickers) and scene/ (the card on the linen table, set into
 * the classic theme's photographs). The corners below are the same as QUADS in lib/pdfInvite/design.ts.
 */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = path.resolve(import.meta.dirname, "../public/pdf-invites");
const CARDS = {
  cover: { w: 1086, h: 1448, q: [[148, 310], [922, 253], [1004, 1254], [218, 1298]] },
  mehendi: { w: 1086, h: 1448, q: [[168, 262], [872, 205], [956, 1258], [230, 1300]] },
  haldi: { w: 1086, h: 1448, q: [[183, 258], [855, 208], [928, 1228], [245, 1268]] },
  ceremony: { w: 1024, h: 1365, q: [[172, 191], [849, 192], [855, 1207], [170, 1205]] },
  reception: { w: 1086, h: 1448, q: [[183, 256], [870, 214], [938, 1232], [229, 1268]] },
};
const ART = [1440, 2160], SCENE = [1458, 1944];
/** The photographed cover is a shorter card (557 of 648 points): empty paper is taken out of its middle. */
const SHORT = Math.round((ART[1] * 557) / 648), JOIN = 0.45, BLEND = 260;

async function shortCover(art) {
  const [W, H] = ART, cut = H - SHORT, at = Math.round(SHORT * JOIN), src = await sharp(art).raw().toBuffer();
  const out = Buffer.alloc(W * SHORT * 3);
  for (let y = 0; y < SHORT; y++) {
    const t = Math.min(1, Math.max(0, (y - at) / BLEND + 0.5));
    for (let i = 0; i < W * 3; i++) out[y * W * 3 + i] = Math.round(src[y * W * 3 + i] * (1 - t) + src[(y + cut) * W * 3 + i] * t);
  }
  return { data: out, w: W, h: SHORT };
}

/** The projective map that takes the four corners `q` to a w × h card. */
function toCard(q, w, h) {
  const to = [[0, 0], [w, 0], [w, h], [0, h]], A = [];
  q.forEach(([x, y], i) => {
    const [u, v] = to[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r, i) => r[8] / r[i]);
}

async function onLinen(card, art) {
  const [W, H] = SCENE, { w, h, q } = CARDS[card];
  const photo = await sharp(path.join(OUT, `scene/${card}.jpg`)).resize(W, H).removeAlpha().raw().toBuffer();
  const c = card === "cover" ? await shortCover(art) : { data: await sharp(art).raw().toBuffer(), w: ART[0], h: ART[1] };
  // Half size with a proper filter first, since the card is about half as large in the photograph.
  const cw = Math.round(c.w * 0.66), ch = Math.round(c.h * 0.66);
  const px = await sharp(c.data, { raw: { width: c.w, height: c.h, channels: 3 } }).resize(cw, ch).raw().toBuffer();
  const m = toCard(q.map(([x, y]) => [(x / w) * W, (y / h) * H]), cw, ch);
  const LIGHT = [0.968, 0.955, 0.93]; // the table's soft, warm light on the paper
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const z = m[6] * x + m[7] * y + 1, u = (m[0] * x + m[1] * y + m[2]) / z, v = (m[3] * x + m[4] * y + m[5]) / z;
    const edge = Math.min(u, v, cw - u, ch - v) + 1.2; // a pixel over the old card's edge, so none of it shows
    if (edge <= 0) continue;
    const cover = Math.min(1, edge), fall = 1 - 0.05 * (u / cw) * 0.5 - 0.05 * (v / ch);
    const fx = Math.min(cw - 1.001, Math.max(0, u - 0.5)), fy = Math.min(ch - 1.001, Math.max(0, v - 0.5));
    const x0 = Math.floor(fx), y0 = Math.floor(fy), dx = fx - x0, dy = fy - y0, i = (y0 * cw + x0) * 3, o = (y * W + x) * 3;
    for (let k = 0; k < 3; k++) {
      const s = (px[i + k] * (1 - dx) + px[i + 3 + k] * dx) * (1 - dy) + (px[i + cw * 3 + k] * (1 - dx) + px[i + cw * 3 + 3 + k] * dx) * dy;
      photo[o + k] = Math.round(photo[o + k] * (1 - cover) + s * LIGHT[k] * fall * cover);
    }
  }
  return sharp(photo, { raw: { width: W, height: H, channels: 3 } });
}

const [from, ...only] = process.argv.slice(2);
if (!from) { console.error("Usage: node scripts/make-pdf-invite-themes.mjs <folder> [theme ...]"); process.exit(1); }
const themes = only.length ? only : ["palace", "midnight", "jaipur", "emerald", "wisteria", "sindoor"];
for (const theme of themes) {
  for (const dir of ["art", "thumb", "scene"]) await mkdir(path.join(OUT, dir, theme), { recursive: true });
  await Promise.all(Object.keys(CARDS).map(async (card) => {
    const file = path.join(from, `${theme}-${card}.png`), to = (dir, ext) => path.join(OUT, dir, theme, `${card}.${ext}`);
    if (!existsSync(file)) { console.warn("missing", file); return; }
    const art = await sharp(file).removeAlpha().resize(...ART, { fit: "cover" }).png().toBuffer();
    await sharp(art).jpeg({ quality: 82, mozjpeg: true, progressive: false }).toFile(to("art", "jpg"));
    await sharp(art).resize(864, 1296).webp({ quality: 80 }).toFile(to("art", "webp"));
    await sharp(art).resize(240, 360).webp({ quality: 78 }).toFile(to("thumb", "webp"));
    const scene = await (await onLinen(card, art)).png().toBuffer();
    await sharp(scene).jpeg({ quality: 82, mozjpeg: true, progressive: false }).toFile(to("scene", "jpg"));
    await sharp(scene).resize(972, 1296).webp({ quality: 80 }).toFile(to("scene", "webp"));
  }));
  console.log("made", theme);
}
