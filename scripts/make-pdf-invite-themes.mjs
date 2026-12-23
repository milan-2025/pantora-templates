/**
 * Makes the picture files of PDF invite themes from their full-size artwork.
 *
 *   node scripts/make-pdf-invite-themes.mjs <folder> [theme ...]
 *
 * <folder> holds one 2:3 image per card, named <theme>-<card>.png (cards: cover and CARD_IDS in lib/pdfInvite/design.ts;
 * a card that is not there is skipped). Written to public/pdf-invites: art/ (the card: jpg for the PDF, webp for the
 * screen) and thumb/ (the pickers). The classic theme's files stand directly in those folders, every other theme's in a
 * folder of its own. "On a linen table" needs no files: the card is laid on the classic photographs when it is drawn.
 */
import { mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const OUT = path.resolve(import.meta.dirname, "../public/pdf-invites");
const [from, ...only] = process.argv.slice(2);
if (!from) { console.error("Usage: node scripts/make-pdf-invite-themes.mjs <folder> [theme ...]"); process.exit(1); }
const files = (await readdir(from)).map((f) => /^([a-z]+)-([a-z]+)\.png$/.exec(f)).filter((m) => m && (!only.length || only.includes(m[1])));
for (const [file, theme, card] of files) {
  const to = async (dir, ext) => {
    const folder = path.join(OUT, dir, theme === "classic" ? "" : theme);
    await mkdir(folder, { recursive: true });
    return path.join(folder, `${card}.${ext}`);
  };
  const art = await sharp(path.join(from, file)).removeAlpha().resize(1440, 2160, { fit: "cover" }).png().toBuffer();
  await sharp(art).jpeg({ quality: 80, mozjpeg: true, progressive: false }).toFile(await to("art", "jpg"));
  await sharp(art).resize(864, 1296).webp({ quality: 78, effort: 6 }).toFile(await to("art", "webp"));
  await sharp(art).resize(240, 360).webp({ quality: 76, effort: 6 }).toFile(await to("thumb", "webp"));
  console.log("made", theme, card);
}
if (!files.length) { console.error("No <theme>-<card>.png found in", from); process.exit(1); }
