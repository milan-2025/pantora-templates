// Render HostBook ads to MP4.
//
//   node scripts/render.mjs [ad-id ...] [--audio-only] [--fps 30]
//
// For each ad: voice-over (Kokoro) -> scene timing -> music, effects and mixes
// -> 1080x1920 frames from player.html -> MP4s, audio stems and captions in out/.
// Needs ffmpeg, Python with kokoro-onnx, soundfile, scipy, and the Kokoro model
// files in $KOKORO_DIR (kokoro-v1.0.onnx and voices-v1.0.bin).
import { createRequire } from "node:module";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "./serve.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const HERE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ALL = ["01-one-book", "02-guest-register", "03-real-profit", "04-one-calendar", "05-booking-website", "06-a-day-with-hostbook"];

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f, d) => (args.includes(f) ? args[args.indexOf(f) + 1] : d);
const FPS = +opt("--fps", 30);
const ids = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1] === "--fps"));
const todo = ids.length ? ids : ALL;
const KOKORO = process.env.KOKORO_DIR || path.join(HERE, ".kokoro");
const PY = process.env.PYTHON || "python3";

const run = (cmd, a, o = {}) => execFileSync(cmd, a, { stdio: ["ignore", "inherit", "inherit"], ...o });

const { server, port } = await serve();
const browser = await chromium.launch();

async function openAd(id) {
  const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.error(`[${id}] page error:`, e.message));
  await page.goto(`http://127.0.0.1:${port}/marketing/hostbook-ads/player.html?ad=${id}&render`);
  await page.evaluate(() => window.loadAd());
  return page;
}

function srt(man, vo) {
  const fmt = (s) => {
    const ms = Math.round(s * 1000);
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
  };
  const cues = [];
  for (const ln of man.vo) {
    const dur = vo.lines[ln.i].dur;
    // split into short caption chunks at sentence/comma breaks, timed by length
    const parts = ln.text.match(/[^.!?,]+[.!?,]*/g).map((s) => s.trim()).filter(Boolean);
    const chunks = [];
    for (const p of parts) {
      const last = chunks[chunks.length - 1];
      if (last && (last + " " + p).length <= 42) chunks[chunks.length - 1] = last + " " + p;
      else chunks.push(p);
    }
    const total = chunks.reduce((a, c) => a + c.length, 0);
    let t = ln.at;
    for (const c of chunks) {
      const d = (dur * c.length) / total;
      cues.push([t, t + d, c.replace(/,$/, "")]);
      t += d;
    }
  }
  return cues.map(([a, b, c], i) => `${i + 1}\n${fmt(a)} --> ${fmt(b)}\n${c}\n`).join("\n");
}

async function renderAd(id) {
  const t0 = Date.now();
  const build = path.join(HERE, "build", id);
  const out = path.join(HERE, "out");
  fs.mkdirSync(build, { recursive: true });
  fs.mkdirSync(path.join(out, "stems", id), { recursive: true });
  console.log(`\n=== ${id}`);

  // 1. voice-over, from the ad's lines
  fs.rmSync(path.join(build, "vo.json"), { force: true });
  let page = await openAd(id);
  fs.writeFileSync(path.join(build, "manifest-pre.json"), JSON.stringify(await page.evaluate(() => E.manifest()), null, 1));
  await page.close();
  run(PY, [path.join(HERE, "scripts/make-vo.py"), path.join(build, "manifest-pre.json"), build, KOKORO]);
  const vo = JSON.parse(fs.readFileSync(path.join(build, "vo.json"), "utf8"));
  const keep = new Set(Object.values(vo.lines).map((l) => path.basename(l.file)));
  for (const f of fs.readdirSync(path.join(build, "vo"))) if (!keep.has(f)) fs.rmSync(path.join(build, "vo", f));

  // 2. final timing, now that scenes wait for the voice
  page = await openAd(id);
  const man = await page.evaluate(() => E.manifest());
  man.vo.forEach((l) => (l.file = vo.lines[l.i].file));
  fs.writeFileSync(path.join(build, "manifest.json"), JSON.stringify(man, null, 1));
  console.log(`  length ${man.total.toFixed(2)}s: ` + man.scenes.map((s) => `${s.name} ${s.d.toFixed(1)}`).join(" | "));
  fs.writeFileSync(path.join(out, `${id}.srt`), srt(man, vo));

  // 3. music, effects and mixes
  run(PY, [path.join(HERE, "scripts/make-audio.py"), path.join(build, "manifest.json"), build]);

  if (flag("--audio-only")) { await page.close(); return; }

  // 4. frames -> H.264
  const frames = Math.round(man.total * FPS);
  const silent = path.join(build, "video.mp4");
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "19", "-pix_fmt", "yuv420p", "-vf", "scale=1080:1920:flags=lanczos", "-r", String(FPS), "-movflags", "+faststart", silent], { stdio: ["pipe", "inherit", "inherit"] });
  const done = new Promise((r, j) => ff.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())));
  const cdp = await page.context().newCDPSession(page);
  for (let f = 0; f < frames; f++) {
    await page.evaluate((t) => E.seek(t), f / FPS);
    const { data } = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 93, optimizeForSpeed: true, clip: { x: 0, y: 0, width: 540, height: 960, scale: 2 } });
    if (!ff.stdin.write(Buffer.from(data, "base64"))) await new Promise((r) => ff.stdin.once("drain", r));
    if (f % 300 === 0) process.stdout.write(`  frames ${f}/${frames}\n`);
  }
  ff.stdin.end();
  await done;
  await page.close();

  // 5. versions: with voice-over, without, and silent; plus stems
  const mux = (wav, name) => run("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, "-i", path.join(build, wav),
    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", path.join(out, name)]);
  mux("mix-full.wav", `${id}.mp4`);
  mux("mix-no-vo.wav", `${id}_no-voiceover.mp4`);
  run("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, "-c:v", "copy", "-an", "-movflags", "+faststart", path.join(out, `${id}_silent.mp4`)]);
  for (const s of ["vo", "sfx", "music"]) run("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(build, "stems", `${s}.wav`), "-c:a", "aac", "-b:a", "192k", path.join(out, "stems", id, `${s}.m4a`)]);
  console.log(`  done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}

try {
  for (const id of todo) await renderAd(id);
} finally {
  await browser.close();
  server.close();
}
