/* Tiny deterministic animation kit. Each ad defines window.DURATION (seconds) and window.renderFrame(t);
   render.cjs calls renderFrame for every frame and screenshots it, so nothing here depends on real time. */

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const E = {
  lin: (t) => t,
  out: (t) => 1 - Math.pow(1 - t, 3),
  in: (t) => t * t * t,
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
/** Progress 0..1 of an animation that starts at `a` and lasts `d` seconds. */
const P = (t, a, d, e = E.out) => e(clamp((t - a) / d));
/** 0..1 visibility of something that fades in at `a` and out so it is gone by `b`. */
const vis = (t, a, b, din = 0.45, dout = 0.4) => Math.min(P(t, a, din), 1 - P(t, b - dout, dout, E.inOut));

const $ = (s) => (typeof s === "string" ? document.querySelector(s) : s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

/** Set position / scale / rotation / opacity in one go. */
function tf(el, { x = 0, y = 0, s = 1, r = 0, o = 1 } = {}) {
  el = $(el);
  if (!el) return;
  el.style.transform = `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)`;
  el.style.opacity = o;
}

/** Wrap each word of an element in a span so words can rise in one by one. */
function splitWords(el) {
  el = $(el);
  el.innerHTML = el.innerHTML
    .split(/(<br>|\s+)/)
    .map((w) => (w === "<br>" || /^\s+$/.test(w) || !w ? w : `<span class="w">${w}</span>`))
    .join("");
  return el;
}
function riseWords(el, t, a, stagger = 0.07, d = 0.5, dist = 60) {
  $(el).querySelectorAll(".w").forEach((w, i) => {
    const k = P(t, a + i * stagger, d);
    tf(w, { y: (1 - k) * dist, o: k });
  });
}

/** Typewriter: shows the first n characters, with a caret while typing. */
function typeText(el, text, t, a, cps = 18) {
  el = $(el);
  const n = Math.floor(clamp((t - a) * cps, 0, text.length));
  el.textContent = text.slice(0, n);
  el.classList.toggle("caret", t >= a && n < text.length);
}

const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
function countUp(el, from, to, t, a, d, fmt = inr) {
  $(el).textContent = fmt(lerp(from, to, P(t, a, d, E.out)));
}

/** Ripple of a finger tap at time a. */
function tapAt(el, t, a) {
  const k = clamp((t - a) / 0.5);
  tf(el, { s: 0.4 + k * 1.1, o: k <= 0 || k >= 1 ? 0 : 0.9 * (1 - k) });
}

/** Background colour blobs drift slowly so even still moments move a little. */
function drift(t) {
  $$(".blob").forEach((b, i) => {
    const sp = 0.25 + i * 0.07;
    tf(b, { x: Math.sin(t * sp + i * 2) * 70, y: Math.cos(t * sp * 0.8 + i) * 60, s: 1 + Math.sin(t * 0.3 + i) * 0.06, o: 0.55 });
  });
}

const LOGO =
  '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="11" fill="#1F5F5B"/><path d="M10 19.5 20 11l10 8.5V29a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 10 29z" fill="#F6F1E9"/><path d="M16 30.5v-7h8v7" fill="#E9A23B"/><circle cx="20" cy="18.5" r="2" fill="#1F5F5B"/></svg>';
document.querySelectorAll("[data-logo]").forEach((el) => el.insertAdjacentHTML("afterbegin", LOGO));

/* ---- Sound cues, read by render.cjs --sfx / --voice (see audio.py for the effect names) ----
   window.SFX: [seconds, effect, gain?, pitch?]   window.VO: { t, id, text, say? } (say = how the voice should read it) */

/** One soft key tick per typed character, matching typeText(el, text, t, a, cps). */
function typingTicks(text, a, cps, gain = 0.5) {
  return [...text].map((ch, i) => (ch === " " ? null : [a + (i + 1) / cps, "tick", gain])).filter(Boolean);
}
/** Chord as the end card arrives, pop as its button lands (see endCard below). */
const endCardSfx = (a) => [[a, "swell", 1], [a + 1.0, "pop", 0.8, 1.3]];

/** Shared end card markup is in each page; this animates it. */
function endCard(t, a) {
  const k = P(t, a, 0.6);
  tf(".endcard", { o: k });
  tf(".endcard .logo-big", { y: (1 - P(t, a, 0.7, E.back)) * 80, s: lerp(0.6, 1, P(t, a, 0.7, E.back)), o: k });
  riseWords(".endcard .h1", t, a + 0.25, 0.06);
  const c = P(t, a + 1.0, 0.6, E.back);
  tf(".endcard .cta", { s: lerp(0.7, 1, c) * (1 + Math.max(0, Math.sin((t - a - 1.8) * 4)) * 0.035 * (t > a + 1.8 ? 1 : 0)), o: P(t, a + 1.0, 0.3) });
  tf(".endcard .url", { y: (1 - P(t, a + 1.3, 0.5)) * 30, o: P(t, a + 1.3, 0.5) });
  tf(".endcard .fine", { o: P(t, a + 1.6, 0.5) });
}
