/* Tiny deterministic timeline for the ad videos.
   tl(el, [[t, {css}], ...]) makes one Web Animation that spans the whole ad; seek(t) sets every animation to t seconds,
   so render.mjs can screenshot frame by frame and a browser preview can play it in real time. */
(function () {
  const TOTAL = window.AD_TOTAL;
  const anims = [], hooks = [];
  const EASE = 'cubic-bezier(.22,.8,.24,1)';
  window.$ = (s) => document.querySelector(s);
  window.$$ = (s) => [...document.querySelectorAll(s)];
  window.tl = function (el, frames) {
    const els = typeof el === 'string' ? $$(el) : Array.isArray(el) ? el : [el];
    for (const e of els) {
      const kf = frames.map(([t, css, ease]) => ({ ...css, offset: Math.min(1, Math.max(0, t / TOTAL)), easing: ease || EASE }));
      if (kf[0].offset > 0) kf.unshift({ ...frames[0][1], offset: 0 });
      if (kf[kf.length - 1].offset < 1) kf.push({ ...frames[frames.length - 1][1], offset: 1 });
      const a = e.animate(kf, { duration: TOTAL * 1000, fill: 'both' });
      a.pause();
      anims.push(a);
    }
  };
  // Show a scene from a to b with a short cross-fade.
  window.scene = function (sel, a, b, fade = 0.35) {
    const f = [[a - fade, { opacity: 0 }], [a, { opacity: 1 }]];
    if (b < TOTAL) f.push([b - fade, { opacity: 1 }], [b, { opacity: 0 }]);
    tl(sel, a <= 0 ? [[0, { opacity: 1 }], ...f.slice(2)] : f);
  };
  // In: fade + rise (or any transform) at time t.
  window.inn = function (sel, t, from = 'translateY(50px)', dur = 0.6, to = 'none') {
    tl(sel, [[t, { opacity: 0, transform: from }], [t + dur, { opacity: 1, transform: to }]]);
  };
  window.stagger = function (sel, t, gap, from, dur, to) {
    $$(sel).forEach((e, i) => inn(e, t + i * gap, from, dur, to));
  };
  window.hook = (fn) => hooks.push(fn);
  // Sound cues, read by sound.mjs (the HTML preview itself stays silent).
  // sfx(t, name, gain, pitch): a sound effect from sfx.mjs at t seconds.
  // say(t, text): a voiceover line starting at t. It must end before the next line starts (sound.mjs speeds it up a little to fit,
  // or warns). Give a word an exact pronunciation in IPA with Word{ipa}, e.g. Sangeet{sˈʌŋɡiːt}.
  window.AD_SOUND = { sfx: [], voice: [] };
  window.sfx = (t, name, gain = 1, pitch = 1) => AD_SOUND.sfx.push([t, name, gain, pitch]);
  window.say = (t, text) => AD_SOUND.voice.push([t, text]);
  // Number that counts from a to b between t0 and t1.
  window.counter = function (sel, a, b, t0, t1) {
    const e = $(sel);
    hook((t) => {
      const k = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
      const ease = 1 - Math.pow(1 - k, 3);
      e.textContent = Math.round(a + (b - a) * ease).toLocaleString('en-IN');
    });
  };
  // Text typed letter by letter from t0 at cps characters a second, with a blinking caret while it is being typed.
  window.typing = function (sel, text, t0, cps = 14) {
    const e = $(sel);
    hook((t) => {
      const n = Math.max(0, Math.min(text.length, Math.floor((t - t0) * cps)));
      const caret = t < t0 + text.length / cps + 1.2 && Math.floor(t * 2.5) % 2 === 0;
      e.innerHTML = text.slice(0, n).replace(/&/g, '&amp;') + `<span class="caret" style="opacity:${caret ? 1 : 0}"></span>`;
    });
  };
  window.seek = function (t) {
    for (const a of anims) a.currentTime = Math.min(TOTAL, t) * 1000;
    for (const h of hooks) h(t);
  };
  window.ready = async function () {
    await document.fonts.ready;
    const urls = new Set();
    for (const e of $$('*')) {
      const m = getComputedStyle(e).backgroundImage.match(/url\("?(.*?)"?\)/);
      if (m) urls.add(m[1]);
    }
    await Promise.all([...urls].map((u) => new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = u; })));
    seek(0);
    return TOTAL;
  };
  // Live preview in a normal browser: open the HTML file; ?t=5 freezes at 5s.
  addEventListener('load', async () => {
    await ready();
    if (navigator.webdriver) return;
    const q = new URLSearchParams(location.search);
    if (q.has('t')) return seek(+q.get('t'));
    const s = performance.now();
    const loop = () => { seek(((performance.now() - s) / 1000) % TOTAL); requestAnimationFrame(loop); };
    loop();
  });
  // Decorative QR code, 21×21.
  window.qrSvg = function () {
    let seed = 7, d = '';
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const fin = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) if (!fin(x, y) && rnd() > 0.5) d += `M${x} ${y}h1v1h-1z`;
    for (const [x, y] of [[0, 0], [14, 0], [0, 14]]) d += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
    return `<svg viewBox="-1 -1 23 23"><path fill-rule="evenodd" d="${d}"/></svg>`;
  };
  window.TICK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  window.img = (n) => `url(../../public/photos/samples/${n}.webp)`;
})();
