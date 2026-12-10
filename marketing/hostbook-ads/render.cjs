#!/usr/bin/env node
/* Renders the HostBook ads to MP4: opens each page in headless Chromium, draws every frame with
   window.renderFrame(t), screenshots it and pipes the frames into ffmpeg.

   node marketing/hostbook-ads/render.cjs                    all three ads → out/*.mp4
   node marketing/hostbook-ads/render.cjs ad2-profit         one ad
   node marketing/hostbook-ads/render.cjs ad2-profit --still 1,4.5,9   PNG stills at those seconds (for checking)

   Needs Playwright (with Chromium) and ffmpeg on the PATH. */
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const DIR = __dirname;
const OUT = path.join(DIR, "out");
const FPS = 30;
const ADS = ["ad1-paperwork", "ad2-profit", "ad3-calendar-website"];

const args = process.argv.slice(2);
const stillIdx = args.indexOf("--still");
const stills = stillIdx >= 0 ? args[stillIdx + 1].split(",").map(Number) : null;
const names = args.filter((a, i) => !a.startsWith("--") && !(stillIdx >= 0 && i === stillIdx + 1));
const todo = names.length ? names : ADS;

async function open(browser, name) {
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error(`[${name}] page error:`, e.message));
  await page.goto("file://" + path.join(DIR, name + ".html"));
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(Array.from(document.images).map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))));
  });
  return page;
}

async function renderStills(browser, name) {
  const page = await open(browser, name);
  for (const t of stills) {
    await page.evaluate((t) => window.renderFrame(t), t);
    const file = path.join(OUT, `${name}-${String(t).replace(".", "_")}s.png`);
    await page.screenshot({ path: file });
    console.log(file);
  }
  await page.close();
}

async function renderVideo(browser, name) {
  const page = await open(browser, name);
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
  await page.close();
  console.log(file);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  try {
    await Promise.all(todo.map((n) => (stills ? renderStills(browser, n) : renderVideo(browser, n))));
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
