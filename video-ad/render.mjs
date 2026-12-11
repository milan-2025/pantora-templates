// Renders ad.html to an MP4: seeks the paused page frame by frame in 4 parallel browsers, encodes each quarter with
// ffmpeg, joins them and adds the soundtrack from music.py.
//   node video-ad/render.mjs [out.mp4] [fps]       (run from the repository root; needs ffmpeg, python3 + numpy)
import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { readFile } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'video-ad/pandora-wedding-planner-ad.mp4'));
const FPS = +(process.argv[3] || 30);
const WORKERS = 4;
const TMP = mkdtempSync(path.join(process.env.TMPDIR || tmpdir(), 'ad-'));
const TYPES = { '.html': 'text/html', '.webp': 'image/webp', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };

// a tiny static server for the repository (fonts and screenshots live in public/)
const server = http.createServer(async (req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream' }).end(b); }
  catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const URL_ = `http://127.0.0.1:${server.address().port}/video-ad/ad.html`;

async function worker(i, from, to) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.goto(URL_, { waitUntil: 'networkidle' });
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(im => im.decode())); });
  const seg = path.join(TMP, `seg${i}.mp4`);
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), seg], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, bad) => ff.on('close', c => (c ? bad(new Error('ffmpeg ' + c)) : ok())));
  for (let f = from; f < to; f++) {
    await page.evaluate(t => window.seek(t), f / FPS);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i === 0 && (f - from) % 60 === 0) console.log(`frame ${f - from} of ${to - from} (worker 1 of ${WORKERS})`);
  }
  ff.stdin.end(); await done; await browser.close();
  return seg;
}

const duration = await (async () => { const b = await chromium.launch(); const p = await b.newPage(); await p.goto(URL_); const d = await p.evaluate(() => window.DURATION); await b.close(); return d; })();
const total = Math.round(duration * FPS);
const per = Math.ceil(total / WORKERS);
console.log(`${total} frames at ${FPS} fps (${duration}s)`);
const segs = await Promise.all([...Array(WORKERS)].map((_, i) => worker(i, i * per, Math.min(total, (i + 1) * per))));
server.close();

writeFileSync(path.join(TMP, 'list.txt'), segs.map(s => `file '${s}'`).join('\n'));
execFileSync('python3', [path.join(ROOT, 'video-ad/music.py'), path.join(TMP, 'music.wav')], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(TMP, 'list.txt'),
  '-i', path.join(TMP, 'music.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest',
  '-movflags', '+faststart', OUT], { stdio: 'inherit' });
rmSync(TMP, { recursive: true, force: true });
console.log('wrote', OUT);
