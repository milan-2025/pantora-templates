// Contact sheet of stills for checking an ad: node snap.mjs <ad-id> <outdir> [t1 t2 ...]
// With no times, takes one still per scene at 70% of the scene.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";
import { serve } from "./serve.mjs";

const [id, out, ...times] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const { server, port } = await serve();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("PAGE ERROR", e.message));
page.on("console", (m) => m.type() === "error" && console.error("console:", m.text()));
await page.goto(`http://127.0.0.1:${port}/marketing/hostbook-ads/player.html?ad=${id}&render`);
await page.evaluate(() => window.loadAd());
const man = await page.evaluate(() => E.manifest());
const ts = times.length ? times.map(Number) : man.scenes.map((s) => +(s.start + s.d * 0.7).toFixed(2));
for (const t of ts) {
  await page.evaluate((t) => E.seek(t), t);
  await page.locator("#stage").screenshot({ path: `${out}/${id}_${t.toFixed(2).padStart(6, "0")}.png` });
}
console.log(JSON.stringify({ total: man.total, scenes: man.scenes }, null, 0));
await browser.close();
server.close();
