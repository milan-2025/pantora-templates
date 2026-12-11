// Sound effects for the ads, synthesised in plain JavaScript (no sample files, no licences to worry about).
// synth(name, { pitch, seed }) returns a mono Float32Array at SR, peak-normalised to 1.
// Names: whoosh, swish, pop, bloop, tap, chime, sparkle, shutter, scan, thud, slap, rattle.

export const SR = 48000;
const TAU = Math.PI * 2;

function rng(seed) {
  let s = (Math.floor(seed * 9973) ^ 0x9e3779b9) >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
}
const len = (sec) => Math.ceil(sec * SR);

// State-variable filter over a buffer; fc may be a number or a function of time (s).
function svf(x, fc, { damp = 0.8, mode = 'bp' } = {}) {
  const y = new Float32Array(x.length);
  let low = 0, band = 0;
  for (let i = 0; i < x.length; i++) {
    const f = 2 * Math.sin((Math.PI * Math.min(typeof fc === 'function' ? fc(i / SR) : fc, SR / 6)) / SR);
    const high = x[i] - low - damp * band;
    band += f * high;
    low += f * band;
    y[i] = mode === 'bp' ? band : mode === 'lp' ? low : high;
  }
  return y;
}
function noise(n, r) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) b[i] = r() * 2 - 1;
  return b;
}
// Add src into dst at time t (s), scaled by g.
function add(dst, src, t = 0, g = 1) {
  const o = Math.round(t * SR);
  for (let i = 0; i < src.length && o + i < dst.length; i++) if (o + i >= 0) dst[o + i] += src[i] * g;
  return dst;
}
// A sine whose frequency follows f(t); amplitude follows env(t).
function tone(sec, f, env) {
  const b = new Float32Array(len(sec));
  let ph = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    ph += (TAU * f(t)) / SR;
    b[i] = Math.sin(ph) * env(t);
  }
  return b;
}
const decay = (tau, attack = 0.002) => (t) => (1 - Math.exp(-t / attack)) * Math.exp(-t / tau);
const sweep = (a, b, sec) => (t) => a * Math.pow(b / a, Math.min(1, t / sec));
// A struck bell / glass partial set.
function bell(sec, f0, partials = [[1, 1, 0.9], [2.76, 0.32, 0.35], [5.4, 0.12, 0.15]]) {
  const b = new Float32Array(len(sec));
  for (const [ratio, amp, tau] of partials) add(b, tone(sec, () => f0 * ratio, decay(tau, 0.003)), 0, amp);
  return b;
}
function shape(b, env) {
  for (let i = 0; i < b.length; i++) b[i] *= env(i / SR);
  return b;
}

const SOUNDS = {
  // Air rushing past: band-passed noise sweeping up and back down. Scene changes.
  whoosh: (p, r) => {
    const d = 0.6;
    const n = svf(noise(len(d), r), (t) => p * (300 + 2600 * Math.pow(Math.sin((Math.PI * t) / d), 1.6)), { damp: 0.9 });
    return shape(n, (t) => { const k = t / d; return k < 0.6 ? Math.pow(k / 0.6, 2) : Math.pow(Math.max(0, 1 - (k - 0.6) / 0.4), 1.6); });
  },
  // A short, bright whoosh: something small flying past.
  swish: (p, r) => {
    const d = 0.26;
    const n = svf(noise(len(d), r), (t) => p * (1500 + 4500 * (t / d)), { damp: 0.7 });
    return shape(n, (t) => Math.pow(Math.sin((Math.PI * t) / d), 2));
  },
  // Bubble pop: falling sine blip with a tiny click. Badges, chips, ticks landing.
  pop: (p, r) => {
    const b = tone(0.14, sweep(950 * p, 320 * p, 0.07), decay(0.032));
    return add(b, shape(svf(noise(len(0.004), r), 4000, { mode: 'hp' }), () => 1), 0, 0.25);
  },
  // Two-note chat message sound.
  bloop: (p) => {
    const b = new Float32Array(len(0.36));
    for (const [t, f] of [[0, 587], [0.085, 880]]) {
      add(b, tone(0.25, () => f * p, decay(0.06, 0.004)), t, 1);
      add(b, tone(0.25, () => 2 * f * p, decay(0.03, 0.004)), t, 0.18);
    }
    return b;
  },
  // UI tap / key press: very short click.
  tap: (p, r) => {
    const b = tone(0.05, () => 2100 * p, decay(0.012, 0.0005));
    return add(b, shape(svf(noise(len(0.006), r), 5000, { mode: 'hp' }), (t) => Math.exp(-t / 0.0015)), 0, 0.6);
  },
  // Rising two-note glass chime. Success: scanned, approved, unlocked.
  chime: (p) => {
    const b = new Float32Array(len(1.5));
    add(b, bell(1.4, 1046.5 * p), 0, 0.8);
    return add(b, bell(1.4, 1568 * p), 0.09, 1);
  },
  // Fairy-dust pings for the end card.
  sparkle: (p, r) => {
    const b = new Float32Array(len(1.4));
    for (let i = 0; i < 11; i++) add(b, bell(0.5, p * (2200 + r() * 3800), [[1, 1, 0.06 + r() * 0.12]]), r() * 0.75, 0.25 + r() * 0.45);
    add(b, shape(svf(noise(len(0.9), r), 7000, { mode: 'hp' }), (t) => 0.05 * Math.sin((Math.PI * t) / 0.9)), 0, 1);
    return b;
  },
  // Camera shutter: two clicks and a small mechanical thump.
  shutter: (p, r) => {
    const b = new Float32Array(len(0.2));
    add(b, shape(svf(noise(len(0.02), r), 3200 * p, { damp: 0.5 }), (t) => Math.exp(-t / 0.003)), 0, 0.7);
    add(b, shape(svf(noise(len(0.03), r), 2200 * p, { damp: 0.5 }), (t) => Math.exp(-t / 0.005)), 0.065, 1);
    return add(b, tone(0.05, () => 150, decay(0.015, 0.001)), 0.065, 0.5);
  },
  // Scanner: soft rising tone with a flutter, then a confirm beep.
  scan: (p) => {
    const b = tone(0.6, sweep(500 * p, 1500 * p, 0.55), (t) => 0.35 * Math.min(1, t / 0.15) * (1 - 0.3 * (0.5 + 0.5 * Math.sin(TAU * 30 * t))) * Math.min(1, (0.6 - t) / 0.05));
    const out = new Float32Array(len(0.85));
    add(out, b, 0, 1);
    return add(out, tone(0.18, () => 1760 * p, decay(0.05, 0.002)), 0.6, 1);
  },
  // Soft landing thump: a card or phone settling.
  thud: (p, r) => {
    const b = tone(0.3, sweep(120 * p, 55 * p, 0.15), decay(0.09, 0.002));
    return add(b, shape(svf(noise(len(0.06), r), 300, { mode: 'lp' }), (t) => Math.exp(-t / 0.012)), 0, 1.2);
  },
  // A printed photo dropping onto a pile.
  slap: (p, r) => {
    const n = noise(len(0.12), r);
    const b = svf(n, 1800 * p, { mode: 'lp' });
    add(b, svf(n, 700 * p, { damp: 0.6 }), 0, 0.8);
    return shape(b, (t) => Math.exp(-t / 0.018));
  },
  // A quick shake: a few random taps.
  rattle: (p, r) => {
    const b = new Float32Array(len(0.4));
    for (let i = 0; i < 7; i++) add(b, SOUNDS.tap(p * (0.6 + r() * 0.7), r), (i / 7) * 0.3 + r() * 0.02, 0.5 + r() * 0.5);
    return b;
  },
};

export const NAMES = Object.keys(SOUNDS);

export function synth(name, { pitch = 1, seed = 1 } = {}) {
  const fn = SOUNDS[name];
  if (!fn) throw new Error(`Unknown sound effect "${name}". Known: ${NAMES.join(', ')}`);
  const b = fn(pitch, rng(seed));
  let peak = 0;
  for (const v of b) peak = Math.max(peak, Math.abs(v));
  if (peak > 0) for (let i = 0; i < b.length; i++) b[i] /= peak;
  // 3 ms fade at both ends so nothing clicks.
  const f = Math.min(b.length >> 1, len(0.003));
  for (let i = 0; i < f; i++) { b[i] *= i / f; b[b.length - 1 - i] *= i / f; }
  return b;
}
