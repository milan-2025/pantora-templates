// Renders an ad page frame by frame into a silent MP4, and reads the page's scene list and sound cues.
//   node render.cjs lines  <ad.html>               -> prints the voice-over lines (JSON)
//   node render.cjs video  <ad.html> <outDir> [fps] -> outDir/video.mp4 + outDir/cues.json (uses outDir/timeline.json)
//   node render.cjs stills <ad.html> <outDir> t1 t2 ... -> outDir/still-<t>.jpg (quick checks)
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '../../..'); // repository root (fonts live in public/)
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json' };

function serve() {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    }).listen(0, () => res(srv));
  });
}

async function openAd(file, timeline) {
  const srv = await serve();
  const url = `http://localhost:${srv.address().port}/${path.relative(ROOT, path.resolve(file)).split(path.sep).join('/')}`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.addInitScript(() => { window.__RENDER__ = true; });
  await page.goto(url, { waitUntil: 'networkidle' });
  const info = await page.evaluate((tl) => window.AD.init(tl), timeline || null);
  return { srv, browser, page, info };
}

(async () => {
  const [mode, file, outDir, ...rest] = process.argv.slice(2);
  if (mode === 'lines') {
    const { srv, browser, page } = await openAd(file);
    console.log(JSON.stringify(await page.evaluate(() => window.AD.voLines()), null, 1));
    await browser.close(); srv.close(); return;
  }
  fs.mkdirSync(outDir, { recursive: true });
  const tlFile = path.join(outDir, 'timeline.json');
  const timeline = fs.existsSync(tlFile) ? JSON.parse(fs.readFileSync(tlFile, 'utf8')) : null;
  const { srv, browser, page, info } = await openAd(file, timeline);
  fs.writeFileSync(path.join(outDir, 'cues.json'), JSON.stringify(await page.evaluate(() => window.AD.cues()), null, 1));

  if (mode === 'stills') {
    for (const t of rest) {
      await page.evaluate((t) => window.AD.seek(t), +t);
      await page.screenshot({ path: path.join(outDir, `still-${t}.jpg`), type: 'jpeg', quality: 85 });
    }
    await browser.close(); srv.close(); return;
  }

  const fps = +(rest[0] || 30);
  const frames = Math.round(info.total * fps);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(outDir, 'video.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const cdp = await page.context().newCDPSession(page);
  const t0 = Date.now();
  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => window.AD.seek(t), f / fps);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, captureBeyondViewport: false });
    if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 150 === 0) process.stderr.write(`  ${path.basename(file)} frame ${f}/${frames} (${((Date.now() - t0) / 1000).toFixed(0)}s)\n`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close(); srv.close();
  console.log(JSON.stringify({ frames, total: info.total, seconds: (Date.now() - t0) / 1000 }));
})();
