/*
 * A tiny timeline for the ad videos. Every frame is a pure function of time, so the renderer can seek to any
 * moment and get the same picture: tw() animates element styles, at() runs a callback with progress 0..1,
 * cue() marks a sound effect, vo() a voiceover line and music() the soundtrack. render.mjs reads window.AD.
 *
 * Open an ad's HTML in a browser to watch it play; add ?t=12.5 to freeze on a moment.
 */
(function () {
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const EASE = {
    linear: (t) => t,
    in: (t) => t * t * t,
    out: (t) => 1 - Math.pow(1 - t, 3),
    out5: (t) => 1 - Math.pow(1 - t, 5),
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    sine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
    back: (t) => { const c1 = 2.0, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    pop: (t) => { if (t === 0 || t === 1) return t; return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI) / 3.2) + 1; },
  };
  const DEF = { o: 1, x: 0, y: 0, s: 1, sx: 1, sy: 1, r: 0, blur: 0, bright: 1 };
  const tracks = new Map(); // element -> { prop -> [track] }
  const calls = [];
  const AD = { duration: 30, fps: 30, cues: [], vo: [], music: null, seek };
  window.AD = AD;

  const els = (sel) => (typeof sel === "string" ? [...document.querySelectorAll(sel)] : sel instanceof Element ? [sel] : [...sel]);

  /** Animate props ({o:[0,1], y:[40,0], s, sx, sy, x, r, blur, bright, clip:[[l,t,r,b],[l,t,r,b]] in %}) of each element. */
  function tw(sel, t0, dur, props, ease = "out", stagger = 0) {
    const list = els(sel);
    if (!list.length) console.warn("tw: nothing matches", sel);
    list.forEach((el, i) => {
      let m = tracks.get(el);
      if (!m) tracks.set(el, (m = {}));
      for (const [p, v] of Object.entries(props)) {
        const [a, b] = Array.isArray(v) && (p !== "clip" || Array.isArray(v[0])) ? v : [v, v];
        (m[p] ||= []).push({ t0: t0 + i * stagger, dur, a, b, ease: EASE[ease] || ease });
        m[p].sort((q, r) => q.t0 - r.t0);
      }
    });
  }
  /** Set props instantly at time t. */
  const set = (sel, t, props) => tw(sel, t, 0, Object.fromEntries(Object.entries(props).map(([k, v]) => [k, [v, v]])));
  /** Run fn(progress, t) every frame; progress is 0 before t0 and 1 after t0+dur. */
  function at(t0, dur, fn, ease = "linear") { calls.push({ t0, dur, fn, ease: EASE[ease] || ease }); }
  /** Show an element (a scene) from tIn to tOut with a fade (or nothing, with fade 0). */
  function scene(sel, tIn, tOut, fadeIn = 0.35, fadeOut = 0.35) {
    tw(sel, tIn - fadeIn, fadeIn, { o: [0, 1] }, "linear");
    tw(sel, tOut - fadeOut, fadeOut, { o: [1, 0] }, "linear");
  }
  const cue = (t, type, gain = 1) => AD.cues.push({ t, type, gain });
  const vo = (t, text) => AD.vo.push({ t, text });

  function val(list, t) {
    let tr = list[0];
    if (t < tr.t0) return tr.a;
    for (const q of list) if (q.t0 <= t) tr = q;
    const p = tr.dur > 0 ? clamp((t - tr.t0) / tr.dur) : 1;
    const e = tr.ease(p);
    if (Array.isArray(tr.a)) return tr.a.map((a, i) => a + (tr.b[i] - a) * e);
    return tr.a + (tr.b - tr.a) * e;
  }

  function seek(t) {
    for (const [el, m] of tracks) {
      const v = { ...DEF };
      for (const p in m) v[p] = val(m[p], t);
      if ("o" in m) { el.style.opacity = v.o; el.style.visibility = v.o < 0.002 ? "hidden" : ""; }
      if ("x" in m || "y" in m || "s" in m || "sx" in m || "sy" in m || "r" in m)
        el.style.transform = `translate(${v.x}px,${v.y}px) rotate(${v.r}deg) scale(${v.s * v.sx},${v.s * v.sy})`;
      if ("blur" in m || "bright" in m) el.style.filter = `blur(${v.blur}px) brightness(${v.bright})`;
      if ("clip" in m) { const c = v.clip; el.style.clipPath = `inset(${c[1]}% ${c[2]}% ${c[3]}% ${c[0]}%)`; }
    }
    for (const c of calls) c.fn(c.ease(c.dur > 0 ? clamp((t - c.t0) / c.dur) : t >= c.t0 ? 1 : 0), t);
  }

  /** Split an element's text into word spans (class "w") for word-by-word animation. */
  function words(sel) {
    return els(sel).flatMap((el) => {
      const out = [];
      const walk = (node) => {
        for (const n of [...node.childNodes]) {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) frag.append(part);
              else { const s = document.createElement("span"); s.className = "w"; s.textContent = part; frag.append(s); out.push(s); }
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && !n.classList.contains("w")) {
            if (n.dataset.word !== undefined) { n.classList.add("w"); out.push(n); } else walk(n);
          }
        }
      };
      walk(el);
      return out;
    });
  }

  /** Wait for fonts and images, then play (or freeze at ?t=). */
  async function ready() {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => (i.complete ? i.decode().catch(() => {}) : new Promise((r) => { i.onload = i.onerror = () => i.decode().then(r, r); }))));
    seek(0);
    AD.ready = true;
    const q = new URLSearchParams(location.search);
    if (q.has("render")) return;
    if (q.has("t")) return seek(+q.get("t"));
    const start = performance.now();
    const loop = (now) => { seek(((now - start) / 1000) % AD.duration); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // Seeded random numbers, so particles land in the same place on every render.
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  /** Marigold petals and gold sparkles drifting in a layer, as a pure function of time. */
  function petals(layer, n, seed, from = 0, to = 999, opts = {}) {
    const r = rng(seed);
    const W = 1080, H = 1920;
    const ps = Array.from({ length: n }, () => {
      const d = document.createElement("i");
      const kind = r() < (opts.sparkle ?? 0.35) ? "spark" : "petal";
      d.className = kind;
      const size = kind === "spark" ? 6 + r() * 10 : 18 + r() * 26;
      d.style.width = d.style.height = size + "px";
      if (kind === "petal") d.style.background = ["#e8a317", "#f2b632", "#d9661f", "#c8102e", "#f6c453"][Math.floor(r() * 5)];
      layer.append(d);
      return { d, x: r() * W, y0: r() * H, sp: 40 + r() * 90, sw: 20 + r() * 60, ph: r() * 6.28, rot: r() * 360, vr: -90 + r() * 180 };
    });
    at(0, 0, (_p, t) => {
      const on = t >= from && t <= to;
      layer.style.visibility = on ? "" : "hidden";
      if (!on) return;
      const k = t - from;
      for (const p of ps) {
        const y = ((p.y0 + k * p.sp) % (H + 100)) - 50;
        const x = p.x + Math.sin(k * 1.2 + p.ph) * p.sw;
        p.d.style.transform = `translate(${x}px,${y}px) rotate(${p.rot + k * p.vr}deg)`;
        if (p.d.className === "spark") p.d.style.opacity = 0.35 + 0.65 * Math.abs(Math.sin(k * 2.5 + p.ph));
      }
    });
  }

  /** A QR code (as an <svg>) for text, from the site's own qrcode-generator. */
  function qrSvg(text, cell = 8) {
    const q = window.qrcode(0, "M");
    q.addData(text);
    q.make();
    return q.createSvgTag({ cellSize: cell, margin: 0, scalable: true });
  }

  /** Scroll a top-anchored chat list up as messages appear, so the newest stays above visibleBottom (px). */
  function chatScroll(list, items, times, visibleBottom, dur = 0.3) {
    const box = typeof list === "string" ? document.querySelector(list) : list;
    at(0, 0, (_p, t) => {
      let shift = 0;
      items.forEach((el, i) => {
        if (t < times[i]) return;
        const need = Math.max(0, el.offsetTop + el.offsetHeight - visibleBottom);
        shift = Math.max(shift, need * EASE.out(clamp((t - times[i]) / dur)));
      });
      box.style.transform = `translateY(${-shift}px)`;
    });
  }

  /** A number with Indian digit grouping. */
  const num = (n) => Math.round(n).toLocaleString("en-IN");

  Object.assign(window, { tw, set, at, scene, cue, vo, words, ready, rng, petals, qrSvg, num, chatScroll, EASE });
})();
