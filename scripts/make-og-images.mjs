/**
 * Draws the share pictures (1200×630 JPG, what WhatsApp, Facebook and LinkedIn show for a link) for the
 * landing pages, into public/og/<name>.jpg (and public/workout/og.jpg, which the workout app's own page names). Each is the top of the page itself,
 * so the preview always looks like the page it opens.
 *
 *   node scripts/make-og-images.mjs [site] [page…]   site defaults to https://pandoratemplates.com;
 *                                                  pages (e.g. /workout) limit it to those pages
 *
 * Re-run after changing a landing page's first screen, and commit the images.
 */
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "public");
mkdirSync(path.join(out, "og"), { recursive: true });
const site = (process.argv[2] || "https://pandoratemplates.com").replace(/\/$/, "");

/** output (under public/) → page, and how far to zoom out so the whole first screen fits in 630 px. */
const PAGES = [
  ["workout/og", "/workout", 1],
  ["og/shaadi", "/shaadi", 0.72],
  ["og/hostbook", "/hostbook", 0.8],
  ["og/stays", "/stays", 0.8],
  ["og/crm-software", "/crm-software", 0.8],
  ["og/real-estate-crm", "/real-estate-crm", 0.8],
];

/** Floating buttons, offer bars and cookie notes are not part of the page's picture. */
const HIDE = `
  [class*="whatsapp" i],[class*="wa-float" i],[class*="FloatingActions" i],[aria-label*="WhatsApp" i][class*="fixed"],
  .fixed.bottom-4,.fixed.bottom-5,.fixed.bottom-6,[data-sticky-cta],.sticky-cta,.lp-sticky,.lp-wa{display:none!important}
  *{animation-play-state:paused!important;transition:none!important}`;

const browser = await chromium.launch();
const only = process.argv.slice(3);
for (const [name, url, zoom] of PAGES.filter(([, u]) => !only.length || only.includes(u))) {
  const page = await browser.newPage({ viewport: { width: Math.round(1200 / zoom), height: Math.round(630 / zoom) }, deviceScaleFactor: zoom * 1 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(site + url, { waitUntil: "networkidle", timeout: 60000 });
  await page.addStyleTag({ content: HIDE });
  // Fixed-position round buttons in a corner (chat, WhatsApp) by shape, whatever their class.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("a,button,div")) {
      const s = getComputedStyle(el);
      if (s.position !== "fixed") continue;
      const r = el.getBoundingClientRect();
      if (r.width < 90 && r.height < 90 && r.right > innerWidth - 120) el.style.display = "none";
    }
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(out, `${name}.jpg`), type: "jpeg", quality: 84 });
  await page.close();
  console.log("wrote", `public/${name}.jpg`);
}
await browser.close();
