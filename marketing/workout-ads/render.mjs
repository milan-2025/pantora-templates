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
import { execSync, execFileSync, spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";
import { CUES } from "./cues.mjs";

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
const hash = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const ffmpeg = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const duration = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

// ---------- music ----------
// Kick on every beat, hi-hat on the off-beat, fading in and out. Without --sfx, ad 1 keeps the app's 3-2-1 beeps in here.
function musicSrc(ad) {
  const DUR = ADS[ad].dur;
  const kick = "sin(2*PI*(45+110*exp(-mod(t,0.5)*28))*mod(t,0.5))*exp(-mod(t,0.5)*9)*0.55";
  const hat = "(random(0)*2-1)*exp(-mod(t+0.25,0.5)*55)*0.12";
  const bass = `sin(2*PI*${{ 3: 73.4, 5: 61.7, 6: 65.4 }[ad] || 55}*t)*0.07*exp(-mod(t,1)*2)`;
  const beep = ad === 1 && !sfxOn
    ? "+(between(t,6,6.15)+between(t,7,7.15)+between(t,8,8.15))*sin(2*PI*880*t)*0.3+between(t,9,9.4)*sin(2*PI*1320*t)*0.3"
    : "";
  const env = `min(1,t/0.6)*min(1,(${DUR}-t)/1.2)`;
  return `aevalsrc='(${kick}+${hat}+${bass}${beep})*${env}':s=44100:d=${DUR}`;
}

// ---------- sound effects: all synthesized, so there is nothing to license ----------
const SFX = {
  pop: "aevalsrc='sin(2*PI*(260+700*exp(-t*30))*t)*exp(-t*28)*0.55':s=44100:d=0.18",
  tick: "aevalsrc='sin(2*PI*2300*t)*exp(-t*110)*0.4':s=44100:d=0.06",
  whoosh: "aevalsrc='(random(0)*2-1)*pow(sin(PI*t/0.55),3)*0.7':s=44100:d=0.55,highpass=f=350,lowpass=f=3200",
  riser: "aevalsrc='(random(0)*2-1)*pow(t/0.9,2.5)*0.45':s=44100:d=0.9,highpass=f=1200",
  thump: "aevalsrc='sin(2*PI*(42+90*exp(-t*14))*t)*exp(-t*5)*0.9':s=44100:d=0.6",
  ding: "aevalsrc='(sin(2*PI*1318.5*t)+0.55*sin(2*PI*1975.5*t)+0.25*sin(2*PI*2637*t))*exp(-t*3.5)*0.22':s=44100:d=1.3",
  sparkle: `aevalsrc='${[1568, 1976, 2349, 3136].map((f, k) => `gte(t,${k * 0.07})*sin(2*PI*${f}*t)*exp(-(t-${k * 0.07})*7)`).join("+")}*0.14':s=44100:d=1`,
  notify: "aevalsrc='(lt(t,0.11)*sin(2*PI*988*t)*exp(-t*12)+gte(t,0.11)*sin(2*PI*1318.5*t)*exp(-(t-0.11)*8))*0.3':s=44100:d=0.6",
  beep: "aevalsrc='sin(2*PI*880*t)*0.32*min(1,(0.15-t)*60)':s=44100:d=0.15",
  beepHigh: "aevalsrc='sin(2*PI*1320*t)*0.32*min(1,(0.4-t)*30)':s=44100:d=0.4",
};

// ---------- voiceover ----------
let piperOk;
function hasPiper() {
  if (piperOk === undefined) { try { execSync("python3 -c 'import piper'", { stdio: "ignore" }); piperOk = true; } catch { piperOk = false; } }
  return piperOk;
}
function voiceModel() {
  const dir = join(homedir(), ".cache", "pantora-voices"), onnx = join(dir, `${VOICE}.onnx`);
  if (existsSync(onnx) && existsSync(onnx + ".json")) return onnx;
  mkdirSync(dir, { recursive: true });
  const m = VOICE.match(/^(([a-z]{2})_[A-Z]{2})-(.+)-(x_low|low|medium|high)$/);
  if (!m) throw new Error(`--voice ${VOICE}: expected a Piper voice name like en_GB-cori-high`);
  const base = `https://huggingface.co/rhasspy/piper-voices/resolve/main/${m[2]}/${m[1]}/${m[3]}/${m[4]}/${VOICE}.onnx`;
  console.log(`downloading voice ${VOICE}…`);
  for (const [url, f] of [[base, onnx], [base + ".json", onnx + ".json"]]) {
    execFileSync("curl", ["-fsSL", "-o", f + ".part", url]);
    renameSync(f + ".part", f);
  }
  return onnx;
}
function recording(ad, n) {
  for (const ext of ["wav", "mp3", "m4a"]) { const f = join(here, "vo", `ad${ad}-${n}.${ext}`); if (existsSync(f)) return f; }
}
function wholeTrack(ad) {
  for (const ext of ["wav", "mp3", "m4a"]) { const f = join(here, "vo", `ad${ad}.${ext}`); if (existsSync(f)) return f; }
}
function speak(text) {
  const engine = hasPiper() ? `piper:${VOICE}:${SPEED}` : "flite:slt";
  const f = join(cache, "vo", `${hash(engine + text)}.wav`);
  if (existsSync(f)) return f;
  if (hasPiper()) {
    execFileSync("python3", ["-m", "piper", "-m", voiceModel(), "-f", f, "--length-scale", String(1 / SPEED)], { input: text, stdio: ["pipe", "ignore", "ignore"] });
  } else {
    const txt = f.replace(/\.wav$/, ".txt");
    writeFileSync(txt, text);
    ffmpeg(["-f", "lavfi", "-i", `flite=textfile='${txt}':voice=slt`, f]);
  }
  return f;
}
// One entry per line: the file, when it starts, and how much to speed it up to end before the next line starts.
function voLines(ad) {
  const whole = wholeTrack(ad);
  if (whole) { console.log(`  vo: using your recording ${whole}`); return [{ file: whole, t: 0, tempo: 1 }]; }
  if (!hasPiper()) console.warn("  vo: Piper isn't installed (pip install piper-tts), so the robotic flite voice is used.");
  const lines = CUES[ad].vo;
  return lines.map((l, i) => {
    const own = recording(ad, i + 1);
    const file = own || speak(l.say || l.text);
    const room = (lines[i + 1] ? lines[i + 1].t - 0.1 : ADS[ad].dur - 0.25) - l.t;
    const len = duration(file);
    let tempo = len > room ? len / room : 1;
    if (tempo > 1.25) {
      console.warn(`  vo: ad ${ad} line ${i + 1} ("${l.text}") is ${len.toFixed(1)}s for a ${room.toFixed(1)}s gap; shorten it or move the next line.`);
      tempo = 1.25;
    }
    console.log(`  vo ${i + 1}: ${l.t.toFixed(1)}s +${(len / tempo).toFixed(1)}s ${own ? "(your recording)" : ""}${tempo > 1 ? ` sped up ${tempo.toFixed(2)}x` : ""}`);
    return { file, t: l.t, tempo };
  });
}

// ---------- audio mix ----------
function mixAudio(ad, file) {
  const DUR = ADS[ad].dur;
  const inputs = ["-f", "lavfi", "-i", music ? musicSrc(ad) : `anullsrc=r=44100:cl=mono:d=${DUR}`];
  const parts = [`[0:a]volume=${voOn ? 0.6 : 1}[m]`], sfx = [], vo = [];
  let k = 1;
  if (sfxOn) for (const c of CUES[ad].sfx) {
    if (!SFX[c.type]) throw new Error(`unknown sound effect "${c.type}" in cues.mjs`);
    inputs.push("-f", "lavfi", "-i", SFX[c.type]);
    const ms = Math.round(c.t * 1000);
    parts.push(`[${k}:a]adelay=${ms}:all=1,volume=${(c.gain ?? 1) * 0.9}[s${k}]`);
    sfx.push(`[s${k++}]`);
  }
  if (voOn) for (const l of voLines(ad)) {
    inputs.push("-i", l.file);
    const ms = Math.round(l.t * 1000);
    parts.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=mono,${l.tempo > 1 ? `atempo=${l.tempo.toFixed(3)},` : ""}adelay=${ms}:all=1,volume=1.6[v${k}]`);
    vo.push(`[v${k++}]`);
  }
  const mix = ["[m]"];
  if (vo.length) {
    // Duck the music while someone speaks.
    parts.push(`${vo.join("")}amix=inputs=${vo.length}:normalize=0:duration=longest,asplit[vo][key]`);
    parts.push(`[m][key]sidechaincompress=threshold=0.012:ratio=14:attack=10:release=400[md]`);
    mix[0] = "[md]";
  }
  if (sfx.length) { parts.push(`${sfx.join("")}amix=inputs=${sfx.length}:normalize=0:duration=longest[sx]`); mix.push("[sx]"); }
  if (vo.length) mix.push("[vo]");
  parts.push(`${mix.join("")}amix=inputs=${mix.length}:normalize=0:duration=first,atrim=0:${DUR},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100,aformat=channel_layouts=stereo[a]`);
  ffmpeg([...inputs, "-filter_complex", parts.join(";"), "-map", "[a]", "-c:a", "pcm_s16le", file]);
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
