// Adds sound effects, a voiceover and/or music to the rendered ads, without re-rendering the frames.
//
//   node sound.mjs                          sound effects + voiceover for all three ads
//   node sound.mjs ad-qr --sfx              only sound effects, only the QR ad
//   node sound.mjs --voice                  only voiceover
//   node sound.mjs --sfx --voice --music bed.mp3    add your own music under both (ducked when the voice speaks)
//
// Options: --voice-name af_heart (any Kokoro voice: af_bella, bf_emma, am_michael, hf_alpha for Hindi…), --wav (also save the mixed
// audio as WAV in out/audio/).
// Reads out/<ad>.mp4 (made by render.mjs) and writes out/<ad>-sfx.mp4, out/<ad>-voice.mp4, out/<ad>-sfx-voice.mp4 (…-music).
// The cues live in each ad's HTML: sfx(t, name, gain, pitch) and say(t, text), next to the animation they belong to.
// Your own recordings win over the generated voice: put line n of an ad at voice/<ad>/<n>.wav (or .mp3, .m4a…), n from 1.

import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { SR, synth } from './sfx.mjs';

const dir = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const LEVEL = { sfx: 0.32, voiceRms: 0.1, music: 0.22, duck: 0.6 }; // duck: how far effects and music dip under the voice
const TEMPO_MAX = 1.3; // the most a voice line is sped up to fit its slot

function sh(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { maxBuffer: 1 << 30, ...opts });
  if (r.error) throw r.error;
  if (r.status) throw new Error(`${cmd} failed: ${(r.stderr || '').toString().slice(-800)}`);
  return r;
}

function decode(file, { tempo = 1, channels = 1 } = {}) {
  const af = [];
  for (let t = tempo; t > 1.0001; t /= Math.min(t, 2)) af.push(`atempo=${Math.min(t, 2).toFixed(4)}`);
  const r = sh('ffmpeg', ['-v', 'error', '-i', file, ...(af.length ? ['-af', af.join(',')] : []), '-f', 'f32le', '-ac', String(channels), '-ar', String(SR), '-']);
  const b = r.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}

// Cut silence off both ends (keeps 20 ms), so a line starts exactly on its cue.
function trim(x, thr = 0.008) {
  let a = 0, b = x.length - 1;
  while (a < b && Math.abs(x[a]) < thr) a++;
  while (b > a && Math.abs(x[b]) < thr) b--;
  const pad = Math.round(0.02 * SR);
  return x.slice(Math.max(0, a - pad), Math.min(x.length, b + pad));
}

function rms(x) {
  let s = 0, n = 0;
  for (const v of x) if (Math.abs(v) > 0.01) { s += v * v; n++; }
  return n ? Math.sqrt(s / n) : 0;
}

async function readCues(names) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  const out = {};
  for (const name of names) {
    const page = await browser.newPage();
    await page.goto('file://' + path.join(dir, name + '.html'));
    out[name] = await page.evaluate(() => ({ total: window.AD_TOTAL, ...window.AD_SOUND }));
    await page.close();
  }
  await browser.close();
  return out;
}

function pythonForVoice() {
  if (process.env.VOICE_PYTHON) return process.env.VOICE_PYTHON;
  const venv = path.join(dir, '.venv', 'bin', 'python');
  return existsSync(venv) ? venv : 'python3';
}

// Make (or reuse from .cache/tts) one WAV per line with Kokoro. lines: [{ key, text, speed }]
function tts(lines, voiceName) {
  const cacheDir = path.join(dir, '.cache', 'tts');
  mkdirSync(cacheDir, { recursive: true });
  for (const l of lines) l.file = path.join(cacheDir, createHash('sha1').update(`${voiceName}|${l.speed}|${l.text}`).digest('hex').slice(0, 16) + '.wav');
  const todo = lines.filter((l) => !existsSync(l.file));
  if (!todo.length) return;
  const input = JSON.stringify(todo.map((l) => ({ id: path.basename(l.file, '.wav'), text: l.text, speed: l.speed })));
  const r = spawnSync(pythonForVoice(), [path.join(dir, 'voice.py'), '--voice', voiceName, '--out', cacheDir], { input, stdio: ['pipe', 'inherit', 'inherit'] });
  if (r.status !== 0)
    throw new Error('Voice generation failed. Set it up once with:\n  cd marketing/photos-ads && python3 -m venv .venv && .venv/bin/pip install kokoro-onnx soundfile\n' +
      'or record the lines yourself into voice/<ad>/<n>.wav');
}

function recording(ad, n) {
  const d = path.join(dir, 'voice', ad);
  if (!existsSync(d)) return null;
  const f = readdirSync(d).find((f) => path.parse(f).name === String(n) && /\.(wav|mp3|m4a|aac|ogg|flac)$/i.test(f));
  return f ? path.join(d, f) : null;
}

// Every voice line of every ad, fitted into its slot (until the next line, or the end of the ad).
function buildVoice(cues, voiceName) {
  const plan = [];
  for (const [ad, c] of Object.entries(cues))
    c.voice.forEach(([t, text], i) => {
      const end = i + 1 < c.voice.length ? c.voice[i + 1][0] - 0.12 : c.total - 0.1;
      plan.push({ ad, n: i + 1, t, text, slot: end - t, speed: 1, rec: recording(ad, i + 1) });
    });
  const gen = plan.filter((p) => !p.rec);
  tts(gen, voiceName);
  // Lines that run long are made again a little faster (sounds better than stretching the audio).
  // The model's speed is not exactly proportional, so try up to three times.
  for (let pass = 0; pass < 3; pass++) {
    const long = gen.filter((p) => p.speed < TEMPO_MAX && trim(decode(p.file)).length / SR > p.slot);
    if (!long.length) break;
    for (const p of long) p.speed = Math.min(TEMPO_MAX, +(p.speed * (trim(decode(p.file)).length / SR / p.slot) * 1.03).toFixed(3));
    tts(long, voiceName);
  }
  for (const p of plan) {
    let audio = trim(decode(p.rec || p.file));
    p.tempo = 1;
    if (p.rec && audio.length / SR > p.slot) {
      p.tempo = Math.min(TEMPO_MAX, (audio.length / SR / p.slot) * 1.02);
      audio = trim(decode(p.rec, { tempo: p.tempo }));
    }
    const k = LEVEL.voiceRms / (rms(audio) || 1);
    p.audio = audio.map((v) => v * k);
    p.dur = audio.length / SR;
  }
  return plan;
}

function mix({ total, sfx, voice, music, withSfx }) {
  const n = Math.round((Math.round(total * FPS) / FPS) * SR);
  const vo = new Float32Array(n), fx = new Float32Array(n), L = new Float32Array(n), R = new Float32Array(n);
  for (const p of voice) vo.set(p.audio.subarray(0, Math.max(0, n - Math.round(p.t * SR))), Math.round(p.t * SR));
  if (withSfx)
    for (const [t, name, gain, pitch] of sfx) {
      const s = synth(name, { pitch, seed: t + 1 });
      const o = Math.round(t * SR);
      for (let i = 0; i < s.length && o + i < n; i++) if (o + i >= 0) fx[o + i] += s[i] * gain * LEVEL.sfx;
    }
  // Duck effects and music while the voice speaks: envelope follower with 15 ms attack, 300 ms release.
  const up = 1 - Math.exp(-1 / (0.015 * SR)), down = 1 - Math.exp(-1 / (0.3 * SR));
  let env = 0;
  const fade = Math.round(0.35 * SR);
  for (let i = 0; i < n; i++) {
    const a = Math.min(1, Math.abs(vo[i]) / 0.05);
    env += (a - env) * (a > env ? up : down);
    const duck = 1 - LEVEL.duck * env;
    const mL = music ? music.L[i % music.L.length] * LEVEL.music : 0, mR = music ? music.R[i % music.R.length] * LEVEL.music : 0;
    const tail = i > n - fade ? (n - i) / fade : 1;
    L[i] = (vo[i] + (fx[i] + mL) * duck) * tail;
    R[i] = (vo[i] + (fx[i] + mR) * duck) * tail;
  }
  const inter = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { inter[2 * i] = L[i]; inter[2 * i + 1] = R[i]; }
  return inter;
}

// Loudness for social feeds: −14 LUFS, true peak −1.5 dB (two-pass loudnorm, linear).
function loudnormFilter(raw) {
  const r = sh('ffmpeg', ['-hide_banner', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', raw, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-']);
  const m = JSON.parse(r.stderr.toString().match(/\{[\s\S]*?\}/g).pop());
  return `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,aresample=${SR}`;
}

export async function addSound(names, { sfx = true, voice = true, music = null, voiceName = 'af_heart', wav = false } = {}) {
  if (!sfx && !voice && !music) throw new Error('Nothing to add: pass --sfx, --voice and/or --music <file>.');
  for (const name of names)
    if (!existsSync(path.join(dir, 'out', name + '.mp4'))) throw new Error(`out/${name}.mp4 is missing: run node render.mjs ${name} first.`);
  const cues = await readCues(names);
  const plan = voice ? buildVoice(cues, voiceName) : [];
  let bed = null;
  if (music) {
    const st = decode(path.resolve(music), { channels: 2 });
    bed = { L: st.filter((_, i) => i % 2 === 0), R: st.filter((_, i) => i % 2 === 1) };
  }
  const suffix = [sfx && 'sfx', voice && 'voice', music && 'music'].filter(Boolean).join('-');
  const tmp = path.join(dir, '.cache', 'mix');
  mkdirSync(tmp, { recursive: true });
  for (const name of names) {
    const c = cues[name];
    const lines = plan.filter((p) => p.ad === name);
    for (const p of lines) {
      const over = p.dur - p.slot;
      const how = p.rec ? `recording${p.tempo > 1 ? ` ×${p.tempo.toFixed(2)}` : ''}` : `voice${p.speed > 1 ? ` ×${p.speed.toFixed(2)}` : ''}`;
      console.log(`  ${name} ${String(p.n).padStart(2)}  ${p.t.toFixed(2)}s → ${(p.t + p.dur).toFixed(2)}s  (${how})${over > 0.02 ? `  ⚠ ${over.toFixed(2)}s too long: shorten the line` : ''}  ${p.text.replace(/\{[^}]*\}/g, '')}`);
    }
    const raw = path.join(tmp, `${name}.f32`);
    writeFileSync(raw, Buffer.from(mix({ total: c.total, sfx: c.sfx, voice: lines, music: bed, withSfx: sfx }).buffer));
    const af = loudnormFilter(raw);
    const out = path.join(dir, 'out', `${name}-${suffix}.mp4`);
    sh('ffmpeg', ['-y', '-v', 'error', '-i', path.join(dir, 'out', name + '.mp4'), '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', raw,
      '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out]);
    if (wav) {
      mkdirSync(path.join(dir, 'out', 'audio'), { recursive: true });
      sh('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '2', '-i', raw, '-af', af, '-c:a', 'pcm_s16le', path.join(dir, 'out', 'audio', `${name}-${suffix}.wav`)]);
    }
    rmSync(raw);
    console.log(`${name}: → ${path.relative(process.cwd(), out)}`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
  const flag = (k) => { const i = args.indexOf(k); return i < 0 ? false : (args.splice(i, 1), true); };
  const music = opt('--music'), voiceName = opt('--voice-name') || 'af_heart';
  let sfx = flag('--sfx'), voice = flag('--voice');
  const wav = flag('--wav');
  if (!sfx && !voice) sfx = voice = true;
  const names = args.length ? args : ['ad-guests', 'ad-qr', 'ad-albums', 'ad-long-nani', 'ad-long-tour', 'ad-long-compare', 'howto'];
  addSound(names, { sfx, voice, music, voiceName, wav }).catch((e) => { console.error(e.message); process.exit(1); });
}
