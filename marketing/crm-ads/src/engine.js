/* Frame-accurate timeline for the LeadFlow ads.
   Every .scene runs for a duration the build sets (window.TIMELINE, from the voiceover length).
   CSS animations are paused and seeked, so each rendered frame is exact: an animation's
   delay is counted from the start of its own scene. Open a file in a browser to preview it
   in real time (press space to pause, arrow keys to step a second). */
(function () {
  const XF = 0.45; // cross-fade between scenes, seconds
  const scenes = [...document.querySelectorAll(".scene")];
  const stage = document.getElementById("stage");

  function layout() {
    if (!window.TIMELINE) {
      let s = 0;
      window.TIMELINE = {
        scenes: scenes.map((el) => {
          const d = +el.dataset.min || 5;
          const o = { start: s, dur: d };
          s += d;
          return o;
        }),
      };
      window.TIMELINE.total = s;
    }
    scenes.forEach((el, i) => {
      const sc = window.TIMELINE.scenes[i];
      el.__start = sc.start;
      el.__dur = sc.dur;
      el.style.zIndex = 10 + i;
      el.style.setProperty("--sd", sc.dur + "s");
    });
  }

  // Text helpers: count-ups and typing, both keyed to scene time.
  const counters = [...document.querySelectorAll("[data-count]")];
  const typers = [...document.querySelectorAll("[data-type]")];
  typers.forEach((el) => (el.__full = el.textContent));
  const inr = (n) => {
    const s = String(Math.round(n));
    if (s.length <= 3) return s;
    const last = s.slice(-3);
    const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    return rest + "," + last;
  };
  const ease = (x) => 1 - Math.pow(1 - x, 3);
  const local = (el, t) => {
    const sc = el.closest(".scene");
    return sc ? t - sc.__start : t;
  };

  window.setTime = function (t) {
    for (const el of scenes) {
      const lt = t - el.__start;
      const first = el === scenes[0];
      const on = lt >= (first ? -1 : 0) && lt < el.__dur + XF;
      el.style.visibility = on ? "visible" : "hidden";
      const fin = first ? 1 : Math.min(1, Math.max(0, lt / XF));
      el.style.opacity = fin;
      el.style.transform = `scale(${1.035 - 0.035 * ease(fin)})`;
    }
    for (const a of document.getAnimations()) {
      const tg = a.effect && a.effect.target;
      if (!tg) continue;
      a.pause();
      a.currentTime = Math.max(0, local(tg, t)) * 1000;
    }
    for (const el of counters) {
      const lt = local(el, t);
      const at = +el.dataset.at || 0, d = +el.dataset.d || 1;
      const from = +el.dataset.from || 0, to = +el.dataset.count;
      const p = ease(Math.min(1, Math.max(0, (lt - at) / d)));
      const v = from + (to - from) * p;
      const f = el.dataset.fmt;
      el.textContent = (el.dataset.pre || "") + (f === "inr" ? inr(v) : f === "1" ? v.toFixed(1) : Math.round(v)) + (el.dataset.post || "");
    }
    for (const el of typers) {
      const lt = local(el, t);
      const at = +el.dataset.at || 0, cps = +el.dataset.type || 18;
      const n = Math.max(0, Math.floor((lt - at) * cps));
      el.textContent = el.__full.slice(0, n);
      el.classList.toggle("typing", n > 0 && n < el.__full.length);
    }
  };

  // Scale the 1920x1080 stage to fit a preview window.
  function fit() {
    if (window.__RENDER) return;
    const k = Math.min(innerWidth / 1920, innerHeight / 1080);
    stage.style.transform = `scale(${k})`;
    stage.style.transformOrigin = "0 0";
  }

  window.__ready = (async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => (i.onload = i.onerror = r)))));
    layout();
    window.setTime(0);
    fit();
    return true;
  })();

  // Real-time preview when opened by hand.
  addEventListener("load", () => {
    if (window.__RENDER) return;
    addEventListener("resize", fit);
    let t = 0, last = performance.now(), playing = true;
    addEventListener("keydown", (e) => {
      if (e.code === "Space") playing = !playing;
      if (e.code === "ArrowRight") t += 1;
      if (e.code === "ArrowLeft") t = Math.max(0, t - 1);
    });
    const loop = (now) => {
      if (playing) t += (now - last) / 1000;
      last = now;
      if (t > window.TIMELINE.total) t = 0;
      window.setTime(t);
      requestAnimationFrame(loop);
    };
    window.__ready.then(() => requestAnimationFrame(loop));
  });
})();
