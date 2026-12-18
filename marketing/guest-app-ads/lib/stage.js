/* Ad stage: a deterministic timeline. Every frame is a pure function of time t (seconds),
 * so tools/render.mjs can call seek(t) for each frame and screenshot it.
 * Opened in a browser on its own, the page plays in real time (with ?t=12 to start at 12s,
 * ?still=12 to freeze at 12s). */
(function () {
  "use strict";
  const AD = (window.__AD__ = { dur: 60, fps: 30, music: "upbeat", cues: [], vo: [] });
  const tracks = [];
  const calls = [];

  /* ---------- easing ---------- */
  const E = {
    lin: (x) => x,
    in: (x) => x * x * x,
    out: (x) => 1 - Math.pow(1 - x, 3),
    io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    out5: (x) => 1 - Math.pow(1 - x, 5),
    back: (x) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2),
    el: (x) => (x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const prog = (t, t0, d, ease = "out") => E[ease](clamp(d <= 0 ? (t >= t0 ? 1 : 0) : (t - t0) / d));

  const els = (sel) => (typeof sel === "string" ? [...document.querySelectorAll(sel)] : Array.isArray(sel) ? sel : [sel]);
  const DEF = { o: 1, x: 0, y: 0, s: 1, sx: 1, sy: 1, r: 0, blur: 0 };

  /** Tween props of sel from `from` to `to` over [t0, t0+d]. Props: o x y s sx sy r blur. */
  function tw(sel, t0, d, from, to, ease = "out", stagger = 0) {
    els(sel).forEach((el, i) => tracks.push({ el, t0: t0 + i * stagger, d, from, to, ease }));
  }
  const FX = {
    up: [{ o: 0, y: 40 }, { o: 1, y: 0 }],
    down: [{ o: 0, y: -40 }, { o: 1, y: 0 }],
    left: [{ o: 0, x: 60 }, { o: 1, x: 0 }],
    right: [{ o: 0, x: -60 }, { o: 1, x: 0 }],
    fade: [{ o: 0 }, { o: 1 }],
    pop: [{ o: 0, s: 0.5 }, { o: 1, s: 1 }, "back"],
    zoom: [{ o: 0, s: 1.25, blur: 8 }, { o: 1, s: 1, blur: 0 }],
    blur: [{ o: 0, blur: 14, y: 12 }, { o: 1, blur: 0, y: 0 }],
    drop: [{ o: 0, y: -120, r: -8 }, { o: 1, y: 0, r: 0 }, "back"],
    rise: [{ o: 0, y: 220 }, { o: 1, y: 0 }, "out5"],
  };
  /** Bring sel in at t0 with an effect. */
  function show(sel, t0, d = 0.6, fx = "up", stagger = 0) {
    const [a, b, ease] = FX[fx];
    tw(sel, t0, d, a, b, ease || "out", stagger);
  }
  /** Take sel out at t0. */
  function hide(sel, t0, d = 0.5, fx = "fade", stagger = 0) {
    const [a, b] = FX[fx];
    const out = {};
    for (const k in a) out[k] = k === "y" || k === "x" ? -a[k] * 0.6 : a[k];
    tw(sel, t0, d, b, out, "in", stagger);
  }
  /** A scene container on screen from tIn to tOut, with soft in/out transitions. */
  function scene(sel, tIn, tOut, fxIn = "fade", fxOut = "fade", d = 0.5) {
    els(sel).forEach((el) => {
      el.classList.add("scene");
      el.dataset.tin = tIn;
      el.dataset.tout = tOut;
    });
    if (tIn > 0) show(sel, tIn, d, fxIn); // the opening scene is on screen from the first frame
    if (tOut < AD.dur) hide(sel, tOut - d, d, fxOut);
  }
  /** Run fn(t) every frame (counters, canvas, typing...). */
  const each = (fn) => calls.push(fn);
  /** Sound effect cue (see tools/audio.py for names). */
  const sfx = (t, name, gain = 1) => AD.cues.push({ t: +t.toFixed(3), name, gain });

  /* ---------- text helpers ---------- */
  /** Type text into sel from t0 at cps chars/second (keeps a caret while typing). */
  function type(sel, t0, cps = 22, caret = true, tick = false) {
    els(sel).forEach((el) => {
      const full = el.dataset.text ?? el.textContent;
      el.dataset.text = full;
      if (tick) for (let i = 0; i < full.length; i += 3) sfx(t0 + i / cps, "type", 0.35);
      each((t) => {
        const n = Math.floor(clamp((t - t0) * cps, 0, full.length));
        const typing = t >= t0 && n < full.length;
        el.textContent = full.slice(0, n);
        if (caret && typing) el.insertAdjacentHTML("beforeend", '<span class="caret"></span>');
      });
    });
  }
  /** Count a number in sel from a to b over [t0, t0+d]. */
  function count(sel, t0, d, a, b, fmt = (v) => Math.round(v).toLocaleString("en-IN")) {
    els(sel).forEach((el) => each((t) => (el.textContent = fmt(lerp(a, b, prog(t, t0, d, "out"))))));
  }
  /** Toggle a class on sel while t is in [t0, t1). */
  function cls(sel, name, t0, t1 = 1e9) {
    els(sel).forEach((el) => each((t) => el.classList.toggle(name, t >= t0 && t < t1)));
  }
  /** Split an element's words into spans for word-by-word reveals. */
  function words(sel) {
    const out = [];
    const walk = (node) => {
      [...node.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((p) => {
            if (!p) return;
            if (/^\s+$/.test(p)) return frag.appendChild(document.createTextNode(p));
            const w = document.createElement("span");
            w.className = "w";
            w.textContent = p;
            out.push(w);
            frag.appendChild(w);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1 && c.tagName !== "BR") walk(c);
      });
    };
    els(sel).forEach(walk);
    return out;
  }

  /* ---------- particles (canvas, seeded so frames repeat) ---------- */
  function rng(seed) {
    let s = seed >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  }
  /** Particle layer. kind: petals | confetti | sparkle | hearts | bokeh. Active in [t0, t1]. */
  function particles(canvasSel, { kind = "petals", t0 = 0, t1 = 999, n = 40, seed = 7, colors, burst = false, x0 = 0.5, y0 = 0.5 } = {}) {
    const cv = document.querySelector(canvasSel);
    const W = (cv.width = 1080), H = (cv.height = 1920);
    const ctx = cv.getContext("2d");
    const r = rng(seed);
    const C = colors || {
      petals: ["#f2a93b", "#ff8c1a", "#ffb84d", "#e0675a", "#ffd166"],
      confetti: ["#f2a93b", "#e0675a", "#1f7a74", "#ffffff", "#c99a3b", "#ff5e8a", "#6c4ab6"],
      sparkle: ["#ffe7a8", "#ffffff", "#f2c76b"],
      hearts: ["#ff5e7a", "#e0675a", "#ff9fb0"],
      bokeh: ["rgba(255,214,140,.28)", "rgba(255,180,120,.22)", "rgba(255,255,255,.18)"],
    }[kind];
    const P = Array.from({ length: n }, () => ({
      x: r(), y: r(), sp: 0.4 + r() * 0.8, sz: 0.6 + r() * 0.9, ph: r() * 6.28, rot: r() * 6.28, vr: (r() - 0.5) * 4,
      c: C[Math.floor(r() * C.length)], a: r() * 6.28, v: 0.5 + r(), delay: r() * 0.25,
    }));
    each((t) => {
      if (cv.dataset.owner && cv.dataset.owner !== String(seed)) return;
      if (!cv._clearedAt || cv._clearedAt !== t) { ctx.clearRect(0, 0, W, H); cv._clearedAt = t; }
      if (t < t0 || t > t1) return;
      const lt = t - t0;
      const fadeIn = clamp(lt / 0.6), fadeOut = clamp((t1 - t) / 0.6);
      for (const p of P) {
        let x, y, a = Math.min(fadeIn, fadeOut);
        if (burst) {
          const k = Math.max(0, lt - p.delay);
          const vx = Math.cos(p.a) * p.v * 900, vy = Math.sin(p.a) * p.v * 900 - 700;
          x = x0 * W + vx * k * 0.9; y = y0 * H + vy * k + 900 * k * k;
          a = clamp(1 - k / 2.6);
          if (k <= 0) continue;
        } else {
          x = (p.x * W + Math.sin(lt * p.sp + p.ph) * 60) % W;
          y = ((p.y * H + lt * 180 * p.sp) % (H + 80)) - 40;
          if (kind === "bokeh" || kind === "sparkle") y = p.y * H + Math.sin(lt * 0.5 * p.sp + p.ph) * 30;
        }
        const rot = p.rot + lt * p.vr;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate(rot); ctx.fillStyle = p.c;
        const s = p.sz;
        if (kind === "petals") {
          ctx.beginPath(); ctx.ellipse(0, 0, 16 * s, 9 * s, 0, 0, 6.29); ctx.fill();
          ctx.globalAlpha = a * 0.35; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(-4 * s, -2 * s, 6 * s, 2.5 * s, 0, 0, 6.29); ctx.fill();
        } else if (kind === "confetti") {
          ctx.fillRect(-9 * s, -5 * s, 18 * s, 10 * s * Math.abs(Math.cos(lt * 6 * p.sp + p.ph)) + 2);
        } else if (kind === "sparkle") {
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(lt * 2.2 * p.sp + p.ph));
          ctx.globalAlpha = a * tw; ctx.rotate(-rot); star(ctx, 0, 0, 14 * s * tw, 3 * s);
        } else if (kind === "hearts") {
          heart(ctx, 0, 0, 20 * s);
        } else if (kind === "bokeh") {
          ctx.beginPath(); ctx.arc(0, 0, 40 * s, 0, 6.29); ctx.fill();
        }
        ctx.restore();
      }
    });
  }
  function star(ctx, x, y, R, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const rad = i % 2 ? r : R, a = (i * Math.PI) / 4;
      ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
  }
  function heart(ctx, x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.3);
    ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
    ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
    ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); ctx.fill();
  }

  /* ---------- seek ---------- */
  let sorted = null;
  function seek(t) {
    if (!sorted) {
      sorted = tracks.slice().sort((a, b) => a.t0 - b.t0);
    }
    const st = new Map();
    const seen = new Map();
    for (const tr of sorted) {
      let s = st.get(tr.el);
      if (!s) st.set(tr.el, (s = { ...DEF }));
      let sn = seen.get(tr.el);
      if (!sn) seen.set(tr.el, (sn = new Set()));
      const keys = Object.keys(tr.to);
      if (t < tr.t0) {
        for (const k of keys) if (!sn.has(k)) { s[k] = tr.from[k] ?? s[k]; sn.add(k); }
        continue;
      }
      const k = prog(t, tr.t0, tr.d, tr.ease);
      for (const key of keys) { s[key] = lerp(tr.from[key] ?? DEF[key], tr.to[key], k); sn.add(key); }
    }
    for (const [el, s] of st) {
      el.style.opacity = clamp(s.o).toFixed(3);
      el.style.transform = `translate(${s.x.toFixed(2)}px,${s.y.toFixed(2)}px) rotate(${s.r.toFixed(2)}deg) scale(${(s.s * s.sx).toFixed(4)},${(s.s * s.sy).toFixed(4)})`;
      el.style.filter = s.blur > 0.05 ? `blur(${s.blur.toFixed(2)}px)` : "";
      el.style.visibility = s.o <= 0.001 ? "hidden" : "";
    }
    document.querySelectorAll(".scene").forEach((el) => {
      const on = t >= +el.dataset.tin - 0.01 && t <= +el.dataset.tout + 0.01;
      el.style.display = on ? "" : "none";
    });
    for (const fn of calls) fn(t);
    const bar = document.getElementById("prog");
    if (bar) bar.style.transform = `scaleX(${(t / AD.dur).toFixed(4)})`;
  }

  /* ---------- shared building blocks ---------- */
  const BRAND_MARK = `<svg viewBox="0 0 64 64" class="mark"><rect width="64" height="64" rx="14" fill="#FBF5EA"/><g transform="translate(10 11) scale(1.15)"><rect x="6" y="17" width="24" height="19" rx="4" fill="#3B1F4A"/><rect x="3" y="9" width="25" height="6.5" rx="2.2" fill="#3B1F4A" transform="rotate(-18 3 15.5)"/><path d="M32 2 C32.6 6.2 34.3 7.9 38.5 8.5 C34.3 9.1 32.6 10.8 32 15 C31.4 10.8 29.7 9.1 25.5 8.5 C29.7 7.9 31.4 6.2 32 2Z" fill="#F2A93B"/></g></svg>`;

  /** End card: brand, headline, CTA. Fills #end (a .scene) and animates it from t0. */
  function endCard(t0, { line1 = "The Wedding Guest App", line2 = "One link. Every guest. Every moment.", cta = "Start free at pandoratemplates.com" } = {}) {
    const el = document.getElementById("end");
    el.innerHTML = `
      <div class="end-glow"></div>
      <svg class="end-mandala" viewBox="-100 -100 200 200">${mandala()}</svg>
      <div class="end-in">
        <div class="end-brand">${BRAND_MARK}<span>Pandora Templates</span></div>
        <div class="end-l1">${line1}</div>
        <div class="end-rule"><i></i><b>✦</b><i></i></div>
        <div class="end-l2">${line2}</div>
        <div class="end-chips"><span>No download</span><span>No sign-in</span><span>Opens from WhatsApp</span></div>
        <div class="end-cta">${cta}</div>
      </div>`;
    scene(el, t0, AD.dur + 1, "fade");
    show("#end .end-mandala", t0, 1.4, "zoom");
    show("#end .end-brand", t0 + 0.2, 0.7, "down");
    show("#end .end-l1", t0 + 0.5, 0.8, "blur");
    show("#end .end-rule", t0 + 0.8, 0.6, "fade");
    show("#end .end-l2", t0 + 1.0, 0.7, "up");
    show("#end .end-chips span", t0 + 1.4, 0.5, "pop", 0.12);
    show("#end .end-cta", t0 + 2.0, 0.7, "pop");
    sfx(t0, "whoosh", 0.6);
    sfx(t0 + 0.5, "chime", 0.7);
    sfx(t0 + 2.0, "pop", 0.6);
    each((t) => {
      const m = el.querySelector(".end-mandala");
      if (m) m.style.rotate = `${(t * 6).toFixed(2)}deg`;
      const c = el.querySelector(".end-cta");
      if (c && t > t0 + 2.7) c.style.boxShadow = `0 0 0 ${(6 + 6 * Math.abs(Math.sin((t - t0) * 2.4))).toFixed(1)}px rgba(242,169,59,.22), 0 14px 30px rgba(0,0,0,.35)`;
    });
  }
  /** Gold mandala SVG markup (rings of petals), centred on 0,0, radius ~95. */
  function mandala(color = "#e8be68") {
    let s = `<g fill="none" stroke="${color}" stroke-width=".7" opacity=".9">`;
    s += `<circle r="94"/><circle r="88" stroke-dasharray="2 3"/><circle r="40"/><circle r="22"/>`;
    for (let i = 0; i < 24; i++) s += `<path transform="rotate(${i * 15})" d="M0 -40 C10 -55 10 -70 0 -86 C-10 -70 -10 -55 0 -40Z"/>`;
    for (let i = 0; i < 12; i++) s += `<path transform="rotate(${i * 30 + 15})" d="M0 -22 C7 -28 7 -34 0 -40 C-7 -34 -7 -28 0 -22Z"/>`;
    for (let i = 0; i < 36; i++) s += `<circle transform="rotate(${i * 10})" cy="-91" r="1.6" fill="${color}"/>`;
    return s + "</g>";
  }

  /** Phone mockup HTML wrapping `screen` markup (styled like the real guest app). */
  function phone(screen, { id = "", cls = "" } = {}) {
    return `<div class="phone ${cls}" ${id ? `id="${id}"` : ""}><div class="ph-notch"></div><div class="ph-scr">${screen}</div></div>`;
  }

  /** A finger tap at stage coordinates (x, y) at time t. */
  function tapAt(x, y, t, sound = "tap") {
    const el = document.createElement("div");
    el.className = "tap";
    el.style.left = x + "px";
    el.style.top = y + "px";
    document.getElementById("stage").appendChild(el);
    tw(el, t - 0.25, 0.25, { o: 0, s: 1.4 }, { o: 1, s: 1 }, "out");
    tw(el, t, 0.12, { s: 1 }, { s: 0.8 }, "out");
    tw(el, t + 0.12, 0.35, { o: 1, s: 0.8 }, { o: 0, s: 1.6 }, "out");
    if (sound) sfx(t, sound, 0.8);
  }
  /** Shake/float an element via its own `translate`/`rotate` properties (separate from tweens' transform). */
  function wobble(sel, t0, t1, { amp = 4, rot = 3, freq = 22 } = {}) {
    els(sel).forEach((el) => each((t) => {
      const on = t >= t0 && t < t1;
      const k = on ? Math.sin((t - t0) * freq) : 0;
      el.style.translate = on ? `${(k * amp).toFixed(2)}px 0px` : "";
      el.style.rotate = on ? `${(k * rot).toFixed(2)}deg` : "";
    }));
  }
  /** Gentle continuous float (idle motion) via the `translate` property. */
  function float(sel, amp = 6, speed = 1.2, phase = 0) {
    els(sel).forEach((el, i) => each((t) => {
      el.style.translate = `0px ${(Math.sin(t * speed + phase + i) * amp).toFixed(2)}px`;
    }));
  }

  /* ---------- run ---------- */
  function start() {
    const q = new URLSearchParams(location.search);
    if (q.has("render")) return; // the renderer drives seek()
    if (q.has("still")) return seek(+q.get("still"));
    const t0 = +(q.get("t") || 0);
    const s = performance.now();
    const loop = () => {
      const t = t0 + (performance.now() - s) / 1000;
      seek(t % AD.dur);
      requestAnimationFrame(loop);
    };
    loop();
  }

  Object.assign(window, { AD, E, tw, tapAt, wobble, float, show, hide, scene, each, sfx, type, count, cls, words, particles, seek, endCard, mandala, phone, prog, clamp, lerp, rng, BRAND_MARK, start });
  window.vo = (...times) => (AD.vo = times);
})();
