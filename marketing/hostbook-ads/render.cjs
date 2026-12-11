#!/usr/bin/env node
/* Renders the HostBook ads to MP4: opens each page in headless Chromium, draws every frame with
   window.renderFrame(t), screenshots it and pipes the frames into ffmpeg. Optionally adds sound.

   node marketing/hostbook-ads/render.cjs                    all six ads and the how-to video → out/hostbook-<name>.mp4 (silent)
   node marketing/hostbook-ads/render.cjs ad2-profit         one ad (or `short` / `long` for the three of each, `howto` for the tutorial)
   node marketing/hostbook-ads/render.cjs ad2-profit --still 1,4.5,9   PNG stills at those seconds (for checking)

   Sound (each adds a copy next to the silent one; the silent file is always kept):
     --sfx                     sound effects                → out/hostbook-<ad>-sfx.mp4
     --voice                   voiceover                    → out/hostbook-<ad>-voice.mp4
     --sfx --voice             both                         → out/hostbook-<ad>-voice-sfx.mp4
     --audio-only              reuse the silent videos already in out/ instead of drawing the frames again (seconds, not minutes)
     --voice-model NAME        Piper voice (default en_GB-cori-high), downloaded once into .voices/
     --voice-dir DIR           your own recordings: DIR/<ad>/<line id>.wav|mp3|m4a replace the computer voice line by line
     --sfx-dir DIR             your own effects: DIR/<effect>.wav|mp3 (pop, tap, whoosh …) replace the built-in ones
     --voice-speed N           computer voice speed, 1 = normal, 1.1 = 10% faster
     --script                  print the voiceover lines (id, start, words) as a table, e.g. for a voice artist; renders nothing

   Needs Playwright (with Chromium) and ffmpeg on the PATH; sound also needs Python 3 with numpy, and piper-tts
   for the computer voice (`pip install numpy piper-tts`). Set PYTHON=/path/to/python if it isn't `python3`. */
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const DIR = __dirname;
const OUT = path.join(DIR, "out");
const FPS = 30;
const SHORT = ["ad1-paperwork", "ad2-profit", "ad3-calendar-website"];
const LONG = ["long1-day", "long2-guest-ids", "long3-direct-bookings"];
const HOWTO = ["howto"]; // 16:9 tutorial built from real app screens (howto/capture.cjs)
const ADS = [...SHORT, ...LONG, ...HOWTO];
const SIZE = { howto: [1920, 1080] }; // everything else is 1080 × 1920

// --- arguments ---
const VALUE_FLAGS = ["--still", "--voice-model", "--voice-dir", "--sfx-dir", "--voice-speed"];
const args = process.argv.slice(2);
const opt = {};
const names = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (VALUE_FLAGS.includes(a)) opt[a.slice(2)] = args[++i];
  else if (a.startsWith("--")) opt[a.slice(2)] = true;
  else if (a === "short") names.push(...SHORT);
  else if (a === "long") names.push(...LONG);
  else if (a === "howto") names.push(...HOWTO);
  else names.push(a.replace(/\.html$/, ""));
}
const unknown = names.filter((n) => !ADS.includes(n));
if (unknown.length) {
  console.error(`Unknown ad: ${unknown.join(", ")}. Choose from ${ADS.join(", ")}.`);
  process.exit(1);
}
const todo = names.length ? names : ADS;
const stills = opt.still ? String(opt.still).split(",").map(Number) : null;
const withSound = opt.sfx || opt.voice;
if (opt["audio-only"] && !withSound) {
  console.error("--audio-only needs --sfx and/or --voice.");
  process.exit(1);
}

const run = (cmd, argv, extra = {}) =>
  new Promise((res, rej) => {
    const p = spawn(cmd, argv, { stdio: ["ignore", "inherit", "inherit"], ...extra });
    p.on("error", rej);
    p.on("close", (c) => (c === 0 ? res() : rej(new Error(`${cmd} exited ${c}`))));
  });

async function open(browser, name) {
  const [width, height] = SIZE[name] ?? [1080, 1920];
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error(`[${name}] page error:`, e.message));
  await page.goto("file://" + path.join(DIR, name + ".html"));
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))));
  });
  return page;
}

async function renderStills(page, name) {
  for (const t of stills) {
    await page.evaluate((t) => window.renderFrame(t), t);
    const file = path.join(OUT, `${name}-${String(t).replace(".", "_")}s.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
}

async function renderVideo(page, name) {
  const duration = await page.evaluate(() => window.DURATION);
  const frames = Math.round(duration * FPS);
  const file = path.join(OUT, `hostbook-${name}.mp4`);
  const ff = spawn("ffmpeg", [
    "-y", "-loglevel", "error",
    "-f", "image2pipe", "-framerate", String(FPS), "-i", "-",
    "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
    "-shortest", "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p", "-profile:v", "high",
    "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", file,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error("ffmpeg exited " + c)))));
  for (let i = 0; i < frames; i++) {
    await page.evaluate((t) => window.renderFrame(t), i / FPS);
    const buf = await page.screenshot({ type: "jpeg", quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 60 === 0) process.stdout.write(`[${name}] ${i}/${frames}\n`);
  }
  ff.stdin.end();
  await done;
  console.log(file);
  return file;
}

/** Builds the sound track with audio.py and puts it on a copy of the silent video. */
async function addSound(page, name) {
  const silent = path.join(OUT, `hostbook-${name}.mp4`);
  if (!fs.existsSync(silent)) throw new Error(`${silent} is missing: render it first (leave out --audio-only).`);
  const cues = await page.evaluate(() => ({ duration: window.DURATION, sfx: window.SFX || [], vo: window.VO || [] }));
  cues.name = name;
  const work = path.join(OUT, ".work");
  fs.mkdirSync(work, { recursive: true });
  const cueFile = path.join(work, `${name}.json`);
  const wav = path.join(work, `${name}.wav`);
  fs.writeFileSync(cueFile, JSON.stringify(cues, null, 1));

  const py = [path.join(DIR, "audio.py"), cueFile, wav];
  if (opt.sfx) py.push("--sfx");
  if (opt.voice) py.push("--voice");
  if (opt["voice-model"]) py.push("--voice-model", opt["voice-model"]);
  if (opt["voice-dir"]) py.push("--voice-dir", path.resolve(opt["voice-dir"]));
  if (opt["sfx-dir"]) py.push("--sfx-dir", path.resolve(opt["sfx-dir"]));
  if (opt["voice-speed"]) py.push("--length-scale", String(1 / Number(opt["voice-speed"])));
  console.log(`[${name}] building sound${opt.voice ? " (voice lines below)" : ""}`);
  await run(process.env.PYTHON || "python3", py);

  const suffix = [opt.voice && "voice", opt.sfx && "sfx"].filter(Boolean).join("-");
  const file = path.join(OUT, `hostbook-${name}-${suffix}.mp4`);
  await run("ffmpeg", [
    "-y", "-loglevel", "error", "-i", silent, "-i", wav,
    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", file,
  ]);
  console.log(file);
}

const scripts = {};
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    await Promise.all(
      todo.map(async (n) => {
        const page = await open(browser, n);
        if (opt.script) {
          const vo = await page.evaluate(() => window.VO || []);
          scripts[n] = vo.map((l) => `| ${n} | \`${l.id}\` | ${l.t} s | ${l.text} |`);
        } else if (stills) await renderStills(page, n);
        else {
          if (!opt["audio-only"]) await renderVideo(page, n);
          if (withSound) await addSound(page, n);
        }
        await page.close();
      })
    );
  } finally {
    await browser.close();
  }
  if (opt.script) console.log(["| Ad | id | Starts | Line |", "|---|---|---|---|", ...todo.flatMap((n) => scripts[n])].join("\n"));
})().catch((e) => { console.error(e.message || e); process.exit(1); });
