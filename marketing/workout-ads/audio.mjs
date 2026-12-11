// Sound for the marketing videos: synthesized sound effects, a Piper text-to-speech voice and the final mix.
// Shared by workout-ads/render.mjs and workout-howto/render.mjs. Needs ffmpeg on PATH; Piper (pip install piper-tts) is optional.
import { execSync, execFileSync } from "node:child_process";
import { join } from "node:path";
import { existsSync, mkdirSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import { homedir } from "node:os";

export const hash = (s) => createHash("sha1").update(s).digest("hex").slice(0, 12);
export const ffmpeg = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: ["ignore", "inherit", "inherit"] });
export const duration = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

// ---------- sound effects: all synthesized, so there is nothing to license ----------
export const SFX = {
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
  tap: "aevalsrc='sin(2*PI*(900+600*exp(-t*60))*t)*exp(-t*70)*0.35':s=44100:d=0.07",
  key: "aevalsrc='(random(0)*2-1)*exp(-t*160)*0.3':s=44100:d=0.04,highpass=f=1500",
};

/** The ads' 120 BPM beat: kick on every beat, hi-hat on the off-beat, a bass note at bassHz, fading in and out. extra is added to the expression. */
export function beat(dur, { bassHz = 55, extra = "" } = {}) {
  const kick = "sin(2*PI*(45+110*exp(-mod(t,0.5)*28))*mod(t,0.5))*exp(-mod(t,0.5)*9)*0.55";
  const hat = "(random(0)*2-1)*exp(-mod(t+0.25,0.5)*55)*0.12";
  const bass = `sin(2*PI*${bassHz}*t)*0.07*exp(-mod(t,1)*2)`;
  const env = `min(1,t/0.6)*min(1,(${dur}-t)/1.2)`;
  return `aevalsrc='(${kick}+${hat}+${bass}${extra})*${env}':s=44100:d=${dur}`;
}

// ---------- voiceover ----------
let piperOk;
export function hasPiper() {
  if (piperOk === undefined) { try { execSync("python3 -c 'import piper'", { stdio: "ignore" }); piperOk = true; } catch { piperOk = false; } }
  return piperOk;
}
function voiceModel(voice) {
  const dir = join(homedir(), ".cache", "pantora-voices"), onnx = join(dir, `${voice}.onnx`);
  if (existsSync(onnx) && existsSync(onnx + ".json")) return onnx;
  mkdirSync(dir, { recursive: true });
  const m = voice.match(/^(([a-z]{2})_[A-Z]{2})-(.+)-(x_low|low|medium|high)$/);
  if (!m) throw new Error(`--voice ${voice}: expected a Piper voice name like en_GB-cori-high`);
  const base = `https://huggingface.co/rhasspy/piper-voices/resolve/main/${m[2]}/${m[1]}/${m[3]}/${m[4]}/${voice}.onnx`;
  console.log(`downloading voice ${voice}…`);
  for (const [url, f] of [[base, onnx], [base + ".json", onnx + ".json"]]) {
    execFileSync("curl", ["-fsSL", "-o", f + ".part", url]);
    renameSync(f + ".part", f);
  }
  return onnx;
}
/** A WAV of text spoken by Piper (or ffmpeg's flite voice without Piper), cached in cacheDir. */
export function speak(text, { voice = "en_GB-cori-high", speed = 1.08, cacheDir }) {
  mkdirSync(cacheDir, { recursive: true });
  const engine = hasPiper() ? `piper:${voice}:${speed}` : "flite:slt";
  const f = join(cacheDir, `${hash(engine + text)}.wav`);
  if (existsSync(f)) return f;
  if (hasPiper()) {
    execFileSync("python3", ["-m", "piper", "-m", voiceModel(voice), "-f", f, "--length-scale", String(1 / speed)], { input: text, stdio: ["pipe", "ignore", "ignore"] });
  } else {
    const txt = f.replace(/\.wav$/, ".txt");
    writeFileSync(txt, text);
    ffmpeg(["-f", "lavfi", "-i", `flite=textfile='${txt}':voice=slt`, f]);
  }
  return f;
}
/**
 * Turns cue lines ({t, text, say?, file?}) into {file, t, tempo}: each line is spoken (unless it has its own recording
 * in file) and sped up, at most 1.25x, so it ends before the next line starts.
 */
export function fitLines(lines, dur, voiceOpts, label = "") {
  if (!hasPiper()) console.warn("  vo: Piper isn't installed (pip install piper-tts), so the robotic flite voice is used.");
  return lines.map((l, i) => {
    const file = l.file || speak(l.say || l.text, voiceOpts);
    const room = (lines[i + 1] ? lines[i + 1].t - 0.1 : dur - 0.25) - l.t;
    const len = duration(file);
    let tempo = len > room ? len / room : 1;
    if (tempo > 1.25) {
      console.warn(`  vo: ${label} line ${i + 1} ("${l.text}") is ${len.toFixed(1)}s for a ${room.toFixed(1)}s gap; shorten it or move the next line.`);
      tempo = 1.25;
    }
    console.log(`  vo ${i + 1}: ${l.t.toFixed(1)}s +${(len / tempo).toFixed(1)}s ${l.file ? "(your recording)" : ""}${tempo > 1 ? ` sped up ${tempo.toFixed(2)}x` : ""}`);
    return { file, t: l.t, tempo };
  });
}

// ---------- mix ----------
/**
 * Mixes music (an ffmpeg source, or null for silence), sound effects ([{t, type, gain?}]) and voice lines
 * ([{file, t, tempo}]) into a stereo WAV of exactly dur seconds. The music ducks while someone speaks.
 */
export function mix({ dur, music, sfx = [], vo = [], file }) {
  const inputs = ["-f", "lavfi", "-i", music || `anullsrc=r=44100:cl=mono:d=${dur}`];
  const parts = [`[0:a]volume=${vo.length ? 0.6 : 1}[m]`], sx = [], vx = [];
  let k = 1;
  for (const c of sfx) {
    if (!SFX[c.type]) throw new Error(`unknown sound effect "${c.type}"`);
    inputs.push("-f", "lavfi", "-i", SFX[c.type]);
    parts.push(`[${k}:a]adelay=${Math.round(c.t * 1000)}:all=1,volume=${(c.gain ?? 1) * 0.9}[s${k}]`);
    sx.push(`[s${k++}]`);
  }
  for (const l of vo) {
    inputs.push("-i", l.file);
    parts.push(`[${k}:a]aformat=sample_rates=44100:channel_layouts=mono,${l.tempo > 1 ? `atempo=${l.tempo.toFixed(3)},` : ""}adelay=${Math.round(l.t * 1000)}:all=1,volume=1.6[v${k}]`);
    vx.push(`[v${k++}]`);
  }
  const all = ["[m]"];
  if (vx.length) {
    parts.push(`${vx.join("")}amix=inputs=${vx.length}:normalize=0:duration=longest,asplit[vo][key]`);
    parts.push(`[m][key]sidechaincompress=threshold=0.012:ratio=14:attack=10:release=400[md]`);
    all[0] = "[md]";
  }
  if (sx.length) { parts.push(`${sx.join("")}amix=inputs=${sx.length}:normalize=0:duration=longest[sx]`); all.push("[sx]"); }
  if (vx.length) all.push("[vo]");
  parts.push(`${all.join("")}amix=inputs=${all.length}:normalize=0:duration=first,atrim=0:${dur},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=44100,aformat=channel_layouts=stereo[a]`);
  ffmpeg([...inputs, "-filter_complex", parts.join(";"), "-map", "[a]", "-c:a", "pcm_s16le", file]);
}
