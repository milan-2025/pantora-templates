// Renders an ad's HTML to a silent MP4, frame by frame, and saves its sound cues for audio.py.
//   node marketing/photos-ads/render.mjs ad1-guests            -> out/ad1-guests.video.mp4 + out/ad1-guests.json
//   node marketing/photos-ads/render.mjs ad1-guests --stills 0,4.2,12   -> out/stills/ad1-guests-4.2.jpg ...
// Needs Playwright with Chromium, and ffmpeg.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
import { extname, join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const [name, ...rest] = process.argv.slice(2);
if (!name) throw new Error("usage: render.mjs <ad-name> [--stills t1,t2] [--fps 30]");
const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : undefined; };
const stills = opt("--stills")?.split(",").map(Number);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = createServer(async (req, res) => {
  const path = join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!path.startsWith(root)) return res.writeHead(403).end();
  try { res.writeHead(200, { "content-type": TYPES[extname(path)] || "application/octet-stream" }).end(await readFile(path)); }
  catch { res.writeHead(404).end(); }
}).listen(0);
const port = server.address().port;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") console.log("[page]", m.text()); });
page.on("pageerror", (e) => console.log("[page error]", e.message));
await page.goto(`http://localhost:${port}/marketing/photos-ads/${name}.html?render`);
await page.waitForFunction(() => window.AD && window.AD.ready, null, { timeout: 60000 });
const ad = await page.evaluate(() => ({ duration: AD.duration, fps: AD.fps, cues: AD.cues, vo: AD.vo, music: AD.music }));
const out = join(here, "out");
await mkdir(join(out, "stills"), { recursive: true });

if (stills) {
  for (const t of stills) {
    await page.evaluate((t) => AD.seek(t), t);
    await page.screenshot({ path: join(out, "stills", `${name}-${t}.jpg`), type: "jpeg", quality: 85 });
  }
  console.log("stills written");
} else {
  await writeFile(join(out, `${name}.json`), JSON.stringify(ad, null, 1));
  const fps = +(opt("--fps") || ad.fps);
  const n = Math.round(ad.duration * fps);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p", "-profile:v", "high", "-movflags", "+faststart",
    join(out, `${name}.video.mp4`)], { stdio: ["pipe", "inherit", "inherit"] });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => AD.seek(t), i / fps);
    const buf = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 150 === 0) console.log(`${name}: frame ${i}/${n} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  console.log(`${name}: video done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
await browser.close();
server.close();
