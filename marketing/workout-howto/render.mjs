// Renders the how-to video: the clips filmed by capture.mjs inside a phone, with step captions, finger taps, a
// voiceover, sound effects and the ads' beat, into a 1080x1920 MP4 at out/howto.mp4.
//
//   node marketing/workout-howto/capture.mjs        # films the app (about 2.5 minutes); needed once, and after app changes
//   node marketing/workout-howto/render.mjs [--no-vo] [--no-sfx] [--no-music] [--voice <name>] [--vo-speed <n>] [--stills [--at <s,s,...>]]
//
// Lines, captions and when they come are in SCRIPT below, tied to the moments capture.mjs marks, so re-filming with
// other holds keeps them in step. Your own recordings win over text-to-speech: vo/howto-3.wav (or .mp3/.m4a) is line 3.
// Sound, voice and the mix come from ../workout-ads/audio.mjs. Needs Playwright (Chromium) and ffmpeg on PATH.
import { createRequire } from "node:module";
import { execSync, spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { beat, fitLines, mix, hash, ffmpeg } from "../workout-ads/audio.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "out"), cache = join(out, ".cache");
mkdirSync(cache, { recursive: true });
const argv = process.argv.slice(2);
const flag = (f) => argv.includes(f);
const opt = (f, d) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : d);
const voOn = !flag("--no-vo"), sfxOn = !flag("--no-sfx"), music = !flag("--no-music");
const voice = { voice: opt("--voice", "en_GB-cori-high"), speed: Number(opt("--vo-speed", "1.08")), cacheDir: join(cache, "vo") };
const FPS = 30;

// ---------- the script ----------
// Each entry happens at a marked moment of a clip (see capture.mjs) plus an offset in seconds.
// cap: a caption over the phone. vo: a voiceover line (say: how to pronounce it, if the spelling misleads the voice).
const SCRIPT = [
  { at: "intro", dt: 0.5, vo: "Here's how to use Pandora Workout." },
  { at: "A.wizard", dt: 0, cap: [1, "Step 1", "Pick your challenge", "A plan, how many days, your daily goals"] },
  { at: "A.wizard", dt: 0.25, vo: "First, pick your challenge." },
  { at: "A.length", dt: 0.1, vo: "Choose how many days, and set your daily goals." },
  { at: "A.start", dt: 0, vo: "Then tap, Start my challenge." },
  { at: "A.checkin", dt: 0, cap: [2, "Step 2", "Check in each morning", "Tired days get a lighter workout"] },
  { at: "A.checkin", dt: 0.2, vo: "Each morning, a ten-second check-in. Low on energy? The workout gets lighter." },
  { at: "A.toplay", dt: 0, cap: [3, "Step 3", "Press play", "Follow the moving guide and the timer"] },
  { at: "A.toplay", dt: 0.2, vo: "Your workout is ready. Just press play." },
  { at: "A.player", dt: 0.5, vo: "Follow the moving guide and the timer. You can pause, go back, or skip ahead." },
  { at: "A.done", dt: 0, cap: [4, "Step 4", "Say how it felt", "Your plan adapts to you"], badge: ["⏩  17 minutes later", 1.4] },
  { at: "A.done", dt: 0.3, vo: "When you're done, say how it felt, and your plan adapts." },
  { at: "A.checkpoints", dt: 0, cap: [5, "Step 5", "Tick your checkpoints", "Water, sleep, steps and stretching"] },
  { at: "A.checkpoints", dt: 0.4, vo: "Then tick off your checkpoints. Water, sleep, steps and stretching." },
  { at: "A.quests", dt: 0.2, vo: "Finish all three daily quests to open a chest." },
  { at: "gap", dt: 0.15, vo: "Keep showing up, and it all adds up." },
  { at: "B.today", dt: 0, cap: [0, "11 days later", "Keep showing up", "Your streak, level and XP grow"] },
  { at: "B.progress", dt: 0, cap: [0, "Progress", "See it working", "Workouts, weight and test results"] },
  { at: "B.progress", dt: 0.3, vo: "Progress shows your workouts, weight and test results." },
  { at: "B.food", dt: 0, cap: [0, "Food", "Log your meals", "Breakfast, lunch, snacks and dinner"] },
  { at: "B.food", dt: 0.3, vo: "Food keeps your meals in one place." },
  { at: "B.together", dt: 0, cap: [0, "Together", "Train with others", "In a group, or with a buddy"] },
  { at: "B.together", dt: 0.3, vo: "Train together in a group, or with a buddy." },
  { at: "B.rewards", dt: 0, cap: [0, "Rewards", "Earn as you go", "Badges and gifts for showing up"] },
  { at: "B.rewards", dt: 0.3, vo: "And earn badges and gifts for showing up." },
  { at: "outro", dt: 0.6, vo: "Start your challenge free, with Pandora Workout." },
];
const INTRO = 3.4, GAP = 1.5, OUTRO = 6.6;
const GAP_CARD = ["11 days later", "Same app, a demo account with sample data"];

// ---------- timeline ----------
const clips = {};
for (const c of ["A", "B"]) {
  const f = join(out, "frames", c, "marks.json");
  if (!existsSync(f)) { console.error(`No footage in out/frames/${c}. Run: node ${join("marketing", "workout-howto", "capture.mjs")}`); process.exit(1); }
  clips[c] = JSON.parse(readFileSync(f, "utf8"));
}
const aStart = INTRO, aEnd = aStart + clips.A.frames / FPS, bStart = aEnd + GAP, bEnd = bStart + clips.B.frames / FPS;
const DUR = +(bEnd + OUTRO).toFixed(3);
const when = (at, dt = 0) => {
  if (at === "intro") return dt;
  if (at === "gap") return aEnd + dt;
  if (at === "outro") return bEnd + dt;
  const [c, m] = at.split("."), start = c === "A" ? aStart : bStart;
  if (clips[c].marks[m] === undefined) throw new Error(`capture.mjs marks no moment "${m}" in clip ${c}`);
  return start + clips[c].marks[m] / FPS + dt;
};
const TL = {
  fps: FPS, screenScale: 646 / 390, introEnd: INTRO, outro: bEnd,
  segs: [
    { dir: "out/frames/A", t0: 0, start: aStart, frames: clips.A.frames, taps: clips.A.taps },
    { dir: "out/frames/B", t0: aEnd + GAP / 2, start: bStart, frames: clips.B.frames, taps: clips.B.taps },
  ],
  gap: { t0: aEnd, t1: bStart, title: GAP_CARD[0], sub: GAP_CARD[1] },
  sample: [aEnd],
  caps: SCRIPT.filter((s) => s.cap).map((s) => ({ t: when(s.at, s.dt), n: s.cap[0], kick: s.cap[1], title: s.cap[2], sub: s.cap[3] })),
  badges: SCRIPT.filter((s) => s.badge).map((s) => ({ t: when(s.at, s.dt), text: s.badge[0], d: s.badge[1] })),
};
TL.segs[0].t1 = TL.segs[1].t0; TL.segs[1].t1 = DUR + 1;

// ---------- sound ----------
function sfxCues() {
  const c = [{ t: 0.15, type: "pop", gain: 0.6 }, { t: INTRO - 0.6, type: "whoosh", gain: 0.35 }];
  for (const [clip, start] of [["A", aStart], ["B", bStart]]) {
    for (const k of clips[clip].taps) c.push(k.key ? { t: start + k.f / FPS, type: "key", gain: 0.5 } : { t: start + (k.f + 4) / FPS, type: "tap", gain: 0.6 });
  }
  for (const k of TL.caps.slice(1)) c.push({ t: k.t - 0.15, type: "whoosh", gain: 0.16 });
  for (const b of TL.badges) c.push({ t: b.t - 0.1, type: "whoosh", gain: 0.3 });
  c.push({ t: when("A.done", 0.05), type: "sparkle", gain: 0.8 });
  c.push({ t: aEnd - 0.35, type: "whoosh", gain: 0.3 });
  c.push({ t: bEnd, type: "whoosh", gain: 0.35 }, { t: bEnd + 0.45, type: "pop", gain: 0.6 }, { t: bEnd + 1.05, type: "thump", gain: 0.7 });
  return c.sort((a, b) => a.t - b.t);
}
function recording(n) {
  for (const ext of ["wav", "mp3", "m4a"]) { const f = join(here, "vo", `howto-${n}.${ext}`); if (existsSync(f)) return f; }
}
function voLines() {
  const lines = SCRIPT.filter((s) => s.vo).map((s, i) => ({ t: when(s.at, s.dt), text: s.vo, say: s.say, file: recording(i + 1) }));
  return fitLines(lines, DUR, voice, "how-to");
}

// ---------- picture ----------
async function launch() {
  const require = createRequire(import.meta.url);
  try { return require("playwright").chromium.launch(); } catch { return require(join(execSync("npm root -g").toString().trim(), "playwright")).chromium.launch(); }
}
async function openPage(browser) {
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await p.goto(pathToFileURL(join(here, "howto.html")).href);
  await p.evaluate((tl) => { window.TL = tl; return document.fonts.ready; }, TL);
  return p;
}
async function picture() {
  const key = hash(readFileSync(join(here, "howto.html"), "utf8") + JSON.stringify(TL) + JSON.stringify(clips) + FPS + DUR);
  const file = join(cache, `video-howto-${key}.mp4`);
  if (existsSync(file)) return file;
  const browser = await launch(), p = await openPage(browser);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-pix_fmt", "yuv420p", "-profile:v", "high", file + ".part.mp4"], { stdio: ["pipe", "inherit", "inherit"] });
  const n = Math.round(DUR * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => window.seek(t), i / FPS);
    const buf = await p.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 300 === 0) console.log(`  frame ${i}/${n}`);
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())));
  renameSync(file + ".part.mp4", file);
  await browser.close();
  return file;
}

console.log(`how-to: ${DUR.toFixed(1)} s (clip A ${(aEnd - aStart).toFixed(1)} s, clip B ${(bEnd - bStart).toFixed(1)} s)`);
if (flag("--stills")) {
  mkdirSync(join(out, "stills"), { recursive: true });
  const browser = await launch(), p = await openPage(browser);
  const times = flag("--at") ? opt("--at", "").split(",").map(Number) : [1.2, INTRO + 0.2, ...TL.caps.map((c) => c.t + 1.2), ...TL.badges.map((b) => b.t + 0.5), aEnd + 0.7, bEnd + 4.5];
  for (const t of times) { await p.evaluate((t) => window.seek(t), t); await p.screenshot({ path: join(out, "stills", `howto-${t.toFixed(2)}s.png`) }); }
  await browser.close();
  console.log(`wrote ${times.length} stills to out/stills`);
} else {
  const video = await picture();
  const wav = join(cache, "audio-howto.wav");
  mix({ dur: DUR, music: music ? beat(DUR, { bassHz: 55 }) : null, sfx: sfxOn ? sfxCues() : [], vo: voOn ? voLines() : [], file: wav });
  const suffix = (voOn ? "" : "-novo") + (sfxOn ? "" : "-nosfx") + (music ? "" : "-nomusic");
  const file = join(out, `howto${suffix}.mp4`);
  ffmpeg(["-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-t", String(DUR), "-movflags", "+faststart", file]);
  console.log("wrote", file);
}
