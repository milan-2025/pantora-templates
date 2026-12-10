// Renders each ad HTML to an MP4 (1080×1920, 30 fps, H.264, no audio).
// Usage: node render.mjs [ad-guests ad-qr ad-albums]   (needs Playwright's Chromium and ffmpeg)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const dir = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const ads = process.argv.slice(2).length ? process.argv.slice(2) : ['ad-guests', 'ad-qr', 'ad-albums'];
mkdirSync(path.join(dir, 'out'), { recursive: true });

const browser = await chromium.launch();
for (const name of ads) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error(name, e.message));
  await page.goto('file://' + path.join(dir, name + '.html'));
  const total = await page.evaluate(() => window.ready());
  const frames = Math.round(total * FPS);
  const out = path.join(dir, 'out', name + '.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((r, j) => ff.on('close', (c) => (c ? j(new Error('ffmpeg ' + c)) : r())));
  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => window.seek(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await done;
  console.log(`${name}: ${frames} frames → ${out}`);
  await page.close();
}
await browser.close();
