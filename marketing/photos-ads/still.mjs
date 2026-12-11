// Screenshots chosen moments of one ad for checking: node still.mjs ad-guests 1 4 8 12 14
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const [name, ...ts] = process.argv.slice(2);
const outDir = process.env.OUT || dir;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
page.on('pageerror', (e) => console.error(e.message));
page.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await page.goto('file://' + path.join(dir, name + '.html'));
// Each page can set its own size (window.AD_SIZE = [w, h]); the ads are 1080×1920.
const [w, h] = await page.evaluate(() => window.AD_SIZE || [1080, 1920]);
await page.setViewportSize({ width: w, height: h });
await page.evaluate(() => window.ready());
for (const t of ts) {
  await page.evaluate((t) => window.seek(t), +t);
  await page.screenshot({ path: path.join(outDir, `${name}-${t}.jpg`), type: 'jpeg', quality: 80 });
}
await browser.close();
