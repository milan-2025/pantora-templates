/**
 * Draws the Workout Challenge Tracker's product images into content/product-cards/:
 *   workout_challange-card.jpg   1200×900, the card on the homepage and category pages
 *   workout_challange-share.jpg  1200×630, the picture shown when the product page is shared
 * Both show the workbook as it is (plan, daily tracker, streak, dashboard numbers), in the site's fonts.
 *
 *   node scripts/make-product-images.mjs        (needs Playwright's Chromium)
 *
 * The content release "2026-12-landing-fixes" uploads them once and sets them on the product when it has none.
 */
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "content/product-cards");
mkdirSync(out, { recursive: true });

const font = (f) => `url(data:font/woff2;base64,${readFileSync(path.join(root, "public/fonts", f)).toString("base64")}) format("woff2")`;
const FONTS = `
@font-face{font-family:DMSerif;src:${font("dm-serif-display-latin.woff2")}}
@font-face{font-family:Pop;font-weight:400;src:${font("poppins-400-latin.woff2")}}
@font-face{font-family:Pop;font-weight:500;src:${font("poppins-500-latin.woff2")}}
@font-face{font-family:Pop;font-weight:600;src:${font("poppins-600-latin.woff2")}}`;

const PLAN = [
  ["Day 19", "Build", "Full-Body Strength B", "32", "8,400", "Done"],
  ["Day 20", "Build", "Interval Cardio", "30", "10,250", "Done"],
  ["Day 21", "Build", "Mobility & Recovery", "25", "6,100", "Done"],
  ["Day 22", "Build", "Lower Body + Core", "30", "", "Today"],
  ["Day 23", "Build", "Steady Cardio", "30", "", ""],
];

/** A 7×10 streak map: the first 21 days done, two rest days, today ringed. */
const streak = Array.from({ length: 30 }, (_, i) => (i < 21 ? (i === 6 || i === 13 ? "rest" : "done") : i === 21 ? "today" : "")).map((c) => `<i class="${c}"></i>`).join("");

const HEAD = ["Day", "Phase", "Today's focus", "Min", "Steps", "Status"];
const sheet = (rows, head = HEAD) => `
<div class="sheet">
  <div class="tabs"><b>Daily Tracker</b><span>Workout Plan</span><span>Meal Log</span><span>PR Tracker</span><span>Dashboard</span></div>
  <table>
    <tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>
    ${rows.map((r) => `<tr>${r.map((c, i) => (i === r.length - 1 && c ? `<td class="s ${c.toLowerCase()}"><em>${c}</em></td>` : `<td>${c}</td>`)).join("")}</tr>`).join("")}
  </table>
</div>`;

const css = `${FONTS}
*{box-sizing:border-box;margin:0}
body{width:var(--w);height:var(--h);overflow:hidden;font-family:Pop,sans-serif;color:#2B2233;
  background:radial-gradient(circle at 85% 10%,#FCE7C6 0,transparent 45%),radial-gradient(circle at 0% 100%,#DFF0E4 0,transparent 50%),#FBF6EE}
.eye{font:600 15px Pop;letter-spacing:.22em;text-transform:uppercase;color:#2A6E45}
h1{font:400 var(--t) DMSerif;line-height:1.02;color:#3B1F4A;margin-top:10px}
h1 span{color:#E8A317}
.sub{font-size:var(--s);color:#5b5262;margin-top:12px;max-width:560px;line-height:1.45}
.pills{display:flex;gap:10px;margin-top:18px}
.pills span{font:500 15px Pop;background:#fff;border:1px solid #e9dfd2;border-radius:99px;padding:7px 14px}
.sheet{background:#fff;border-radius:18px;box-shadow:0 30px 60px rgba(59,31,74,.16),0 0 0 1px rgba(59,31,74,.06);overflow:hidden}
.tabs{display:flex;gap:4px;background:#F3EEE6;padding:10px 12px 0}
.tabs>*{font:500 13px Pop;padding:8px 12px;border-radius:9px 9px 0 0;color:#7a7180}
.tabs b{background:#fff;color:#2A6E45;font-weight:600}
table{border-collapse:collapse;width:100%;font-size:15px}
th{background:#2A6E45;color:#fff;font-weight:500;text-align:left;padding:10px 12px;font-size:13px;letter-spacing:.03em}
td{padding:11px 12px;border-bottom:1px solid #f0e9df;white-space:nowrap}
tr:nth-child(even) td{background:#FCFAF6}
td.s em{font-style:normal;font-weight:600;font-size:12.5px;padding:4px 10px;border-radius:99px}
td.done em{background:#DFF0E4;color:#2A6E45}td.today em{background:#FCE7C6;color:#9A5B00}
.dash{background:#3B1F4A;color:#fff;border-radius:18px;padding:20px 22px;box-shadow:0 24px 50px rgba(59,31,74,.28)}
.dash .k{display:flex;gap:22px}
.dash .k div{font:400 34px DMSerif;line-height:1}
.dash .k small{display:block;font:500 12px Pop;letter-spacing:.08em;text-transform:uppercase;color:#d9c9e4;margin-top:6px}
.map{display:grid;grid-template-columns:repeat(10,1fr);gap:6px;margin-top:16px}
.map i{aspect-ratio:1;border-radius:5px;background:rgba(255,255,255,.12)}
.map i.done{background:#7BC88F}.map i.rest{background:#E8A317}.map i.today{background:transparent;box-shadow:inset 0 0 0 2px #E8A317}
.fire{position:absolute;background:#fff;border-radius:14px;padding:10px 16px;font:500 16px Pop;box-shadow:0 14px 30px rgba(59,31,74,.18)}
.fire b{font:400 22px DMSerif;color:#3B1F4A;margin-right:4px}`;

const card = `<style>${css}
body{--w:1200px;--h:900px;--t:76px;--s:21px;padding:64px 70px}
.sheet{position:absolute;left:70px;right:70px;top:290px}
.dash{position:absolute;left:70px;right:70px;top:672px;display:flex;align-items:center;gap:34px}
.dash .map{flex:1;margin:0;grid-template-columns:repeat(15,1fr)}
.fire{right:96px;top:262px}</style>
<p class="eye">Excel · Google Sheets</p>
<h1>Workout Challenge <span>Tracker</span></h1>
<p class="sub">A 14 to 100-day plan, daily tracker, meal and body log, PR tracker and a dashboard.</p>
${sheet(PLAN)}
<div class="dash"><div class="k"><div>21<small>days done</small></div><div>12<small>day streak</small></div><div>+38%<small>plank</small></div></div><div class="map">${streak}</div></div>
<div class="fire"><b>🔥 12</b>day streak</div>`;

const share = `<style>${css}
body{--w:1200px;--h:630px;--t:64px;--s:20px;padding:58px 64px}
.sheet{position:absolute;left:600px;right:36px;top:150px;transform:rotate(-2deg)}
.sheet table{font-size:14px}
.dash{position:absolute;left:64px;top:392px;width:420px}
.map{grid-template-columns:repeat(15,1fr)}</style>
<p class="eye">Excel · Google Sheets</p>
<h1>Workout Challenge<br><span>Tracker</span></h1>
<p class="sub" style="max-width:500px">Day-by-day plan for 14 to 100 days, streaks and a dashboard.</p>
${sheet(PLAN.slice(0, 4).map((r) => [r[0], r[2], r[3], r[5]]), ["Day", "Today's focus", "Min", "Status"])}
<div class="dash"><div class="k"><div>21<small>days done</small></div><div>12<small>day streak</small></div><div>+38%<small>plank</small></div></div><div class="map">${streak}</div></div>`;

const browser = await chromium.launch();
for (const [name, html, w, h] of [["workout_challange-card", card, 1200, 900], ["workout_challange-share", share, 1200, 630]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><body>${html}</body>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(out, `${name}.jpg`), type: "jpeg", quality: 86 });
  await page.close();
  console.log("wrote", `content/product-cards/${name}.jpg`);
}
await browser.close();
