// Renders ads.html (ads 1–3, 15 s) and ads-long.html (ads 4–6, 30 s) into 1080x1920 MP4s with a synthesized 120 BPM beat, and optionally sound effects and a voiceover.
//
//   node marketing/workout-ads/render.mjs [1-6 ...] [--sfx] [--vo] [--no-music] [--voice <name>] [--vo-speed <n>] [--stills]
//
//   --sfx           add sound effects (whooshes, pops, ticks, chimes) timed to the animation. Cues are in cues.mjs.
//   --vo            add a voiceover. Lines and timings are in cues.mjs. Your own recordings in vo/ win over text-to-speech:
//                   vo/ad1.wav (or .mp3/.m4a) is a whole track that starts at 0:00; vo/ad1-2.wav is line 2 of ad 1 alone.
//                   Lines without a recording are spoken by Piper (pip install piper-tts), or by ffmpeg's built-in
//                   flite voice if Piper isn't installed.
//   --no-music      leave the beat out.
//   --voice <name>  Piper voice (default en_GB-cori-high). Downloaded once into ~/.cache/pantora-voices.
//   --vo-speed <n>  speaking speed, 1 = normal (default 1.08).
//   --stills        write PNG previews to out/stills instead of video.
//
// The output name says what's in it: out/ad1-home.mp4, out/ad1-home-sfx-vo.mp4, ... The picture is rendered once
// and cached in out/.cache (keyed on the page and ads.css), so trying other audio takes seconds, not minutes.
// Needs Playwright (Chromium) and ffmpeg on PATH.
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { CUES } from "./cues.mjs";
import { beat, fitLines, mix, hash, ffmpeg } from "./audio.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out");
const cache = join(out, ".cache");
mkdirSync(join(out, "stills"), { recursive: true });
mkdirSync(join(cache, "vo"), { recursive: true });
const FPS = 30;
const ADS = {
  1: { name: "ad1-home", page: "ads.html", dur: 15 },
  2: { name: "ad2-streak", page: "ads.html", dur: 15 },
  3: { name: "ad3-shaadi", page: "ads.html", dur: 15 },
  4: { name: "ad4-tour", page: "ads-long.html", dur: 30 },
  5: { name: "ad5-beginner", page: "ads-long.html", dur: 30 },
  6: { name: "ad6-family", page: "ads-long.html", dur: 30 },
};

const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const opt = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const sfxOn = flag("--sfx"), voOn = flag("--vo"), music = !flag("--no-music"), stills = flag("--stills");
const VOICE = opt("--voice", "en_GB-cori-high");
const SPEED = Number(opt("--vo-speed", "1.08"));
const ads = argv.filter((a, i) => /^[1-6]$/.test(a) && !["--voice", "--vo-speed"].includes(argv[i - 1])).map(Number);

// ---------- sound ----------
// Without --sfx, ad 1 keeps the app's 3-2-1 beeps in the music.
function musicSrc(ad) {
  const extra = ad === 1 && !sfxOn
    ? "+(between(t,6,6.15)+between(t,7,7.15)+between(t,8,8.15))*sin(2*PI*880*t)*0.3+between(t,9,9.4)*sin(2*PI*1320*t)*0.3"
    : "";
  return beat(ADS[ad].dur, { bassHz: { 3: 73.4, 5: 61.7, 6: 65.4 }[ad] || 55, extra });
}
function recording(ad, n) {
  for (const ext of ["wav", "mp3", "m4a"]) { const f = join(here, "vo", `ad${ad}-${n}.${ext}`); if (existsSync(f)) return f; }
}
function wholeTrack(ad) {
  for (const ext of ["wav", "mp3", "m4a"]) { const f = join(here, "vo", `ad${ad}.${ext}`); if (existsSync(f)) return f; }
}
// One entry per line: the file, when it starts, and how much to speed it up to end before the next line starts.
function voLines(ad) {
  const whole = wholeTrack(ad);
  if (whole) { console.log(`  vo: using your recording ${whole}`); return [{ file: whole, t: 0, tempo: 1 }]; }
  const lines = CUES[ad].vo.map((l, i) => ({ ...l, file: recording(ad, i + 1) }));
  return fitLines(lines, ADS[ad].dur, { voice: VOICE, speed: SPEED, cacheDir: join(cache, "vo") }, `ad ${ad}`);
}
function mixAudio(ad, file) {
  mix({ dur: ADS[ad].dur, music: music ? musicSrc(ad) : null, sfx: sfxOn ? CUES[ad].sfx : [], vo: voOn ? voLines(ad) : [], file });
}

// ---------- picture ----------
let browser;
async function page(ad) {
  if (!browser) {
    const require = createRequire(import.meta.url);
    let chromium;
    try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(join(execSync("npm root -g").toString().trim(), "playwright"))); }
    browser = await chromium.launch();
  }
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto(pathToFileURL(join(here, ADS[ad].page)).href + `?ad=${ad}`);
  await p.evaluate(() => document.fonts.ready);
  return p;
}
async function picture(ad) {
  const { page: html, dur: DUR } = ADS[ad];
  const file = join(cache, `video-ad${ad}-${hash(readFileSync(join(here, html), "utf8") + readFileSync(join(here, "ads.css"), "utf8") + FPS + DUR)}.mp4`);
  if (existsSync(file)) return file;
  const p = await page(ad);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-profile:v", "high", file + ".part.mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = 0; i < FPS * DUR; i++) {
    await p.evaluate((t) => window.seek(t), i / FPS);
    const buf = await p.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())));
  renameSync(file + ".part.mp4", file);
  await p.close();
  return file;
}

for (const ad of ads.length ? ads : [1, 2, 3, 4, 5, 6]) {
  if (stills) {
    const p = await page(ad);
    const times = ADS[ad].dur > 15 ? [2.4, 5.6, 9, 11.4, 14.6, 16, 19.6, 23, 24.8, 28.5] : [1.6, 4.5, 7.2, 8.5, 10, 14];
    for (const t of times) {
      await p.evaluate((t) => window.seek(t), t);
      await p.screenshot({ path: join(out, "stills", `${ADS[ad].name}-${t}s.png`) });
    }
    console.log("stills", ADS[ad].name);
    continue;
  }
  console.log(ADS[ad].name);
  const video = await picture(ad);
  const wav = join(cache, `audio-ad${ad}.wav`);
  mixAudio(ad, wav);
  const suffix = (sfxOn ? "-sfx" : "") + (voOn ? "-vo" : "") + (music ? "" : "-nomusic");
  const file = join(out, `${ADS[ad].name}${suffix}.mp4`);
  ffmpeg(["-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", String(ADS[ad].dur), "-movflags", "+faststart", file]);
  console.log("  wrote", file);
}
if (browser) await browser.close();
