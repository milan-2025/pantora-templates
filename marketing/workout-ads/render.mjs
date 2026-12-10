// Renders ads.html into three 1080x1920 MP4s with a synthesized 120 BPM beat.
// Usage: node marketing/workout-ads/render.mjs [1|2|3] [--stills]
// Needs Playwright (Chromium) and ffmpeg on PATH.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { mkdirSync } from "node:fs";

// Playwright may be installed globally rather than in this project.
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(join(execSync("npm root -g").toString().trim(), "playwright"))); }

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
mkdirSync(out, { recursive: true });
const FPS = 30, DUR = 15;
const args = process.argv.slice(2);
const stills = args.includes("--stills");
const ads = args.filter((a) => /^[123]$/.test(a));
const names = { 1: "ad1-home", 2: "ad2-streak", 3: "ad3-shaadi" };

// Kick on every beat, hi-hat on the off-beat, fading in and out. Ad 1 adds the app's 3-2-1 countdown beeps.
function audio(ad) {
  const kick = "sin(2*PI*(45+110*exp(-mod(t,0.5)*28))*mod(t,0.5))*exp(-mod(t,0.5)*9)*0.55";
  const hat = "(random(0)*2-1)*exp(-mod(t+0.25,0.5)*55)*0.12";
  const bass = ad === 3 ? "sin(2*PI*73.4*t)*0.08*exp(-mod(t,1)*2)" : "sin(2*PI*55*t)*0.07*exp(-mod(t,1)*2)";
  const beep = ad === 1
    ? "+(between(t,6,6.15)+between(t,7,7.15)+between(t,8,8.15))*sin(2*PI*880*t)*0.3+between(t,9,9.4)*sin(2*PI*1320*t)*0.3"
    : "";
  const env = `min(1,t/0.6)*min(1,(${DUR}-t)/1.2)`;
  return `aevalsrc='(${kick}+${hat}+${bass}${beep})*${env}':s=44100:d=${DUR}`;
}

const browser = await chromium.launch();
for (const ad of ads.length ? ads.map(Number) : [1, 2, 3]) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(join(here, "ads.html")).href + `?ad=${ad}`);
  await page.evaluate(() => document.fonts.ready);
  if (stills) {
    for (const t of [1.6, 4.5, 7.2, 8.5, 10, 14]) {
      await page.evaluate((t) => window.seek(t), t);
      await page.screenshot({ path: join(out, `${names[ad]}-${t}s.png`) });
    }
    console.log("stills", names[ad]);
    continue;
  }
  const file = join(out, `${names[ad]}.mp4`);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-f", "lavfi", "-i", audio(ad).replace(/^aevalsrc=/, "aevalsrc="),
    "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-profile:v", "high",
    "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = 0; i < FPS * DUR; i++) {
    await page.evaluate((t) => window.seek(t), i / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())));
  console.log("wrote", file);
  await page.close();
}
await browser.close();
