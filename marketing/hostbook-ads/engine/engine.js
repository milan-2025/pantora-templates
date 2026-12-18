/* HostBook ad engine.
 * Every ad is a list of scenes. Each scene builds its DOM once and returns an
 * update(t, d) function that sets every element's state for local time t
 * (seconds since the scene started) and scene length d. Because nothing is
 * left to CSS animations, any frame can be drawn exactly: seek(t) is pure.
 *
 * Scene length = max(min, voAt + voice-over length + tail), so the picture
 * always waits for the voice. Voice-over lengths come from build/<id>/vo.json
 * (written by scripts/make-vo.py); without it, min is used.
 */
(function () {
  const E = (window.E = {});
  const W = 540, H = 960;
  E.W = W; E.H = H;
  const TR = 0.5; // transition length (s)

  /* ---------- maths ---------- */
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  E.clamp = clamp;
  E.ease = {
    lin: (t) => t,
    out: (t) => 1 - Math.pow(1 - t, 3),
    out5: (t) => 1 - Math.pow(1 - t, 5),
    in: (t) => t * t * t,
    inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
    back: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
    spring: (t) => (t >= 1 ? 1 : 1 - Math.exp(-7 * t) * Math.cos(11 * t)),
  };
  /** progress 0..1 of t between a and b, eased */
  E.p = (t, a, b, e = "out") => {
    if (b <= a) return t >= a ? 1 : 0;
    return E.ease[e](clamp((t - a) / (b - a)));
  };
  E.lerp = (a, b, k) => a + (b - a) * k;
  /** fade/slide window: 0 before a, ramps in over din, holds, ramps out over dout ending at b */
  E.win = (t, a, b, din = 0.4, dout = 0.4) => Math.min(E.p(t, a, a + din), b == null ? 1 : 1 - E.p(t, b - dout, b, "in"));

  /* ---------- DOM ---------- */
  E.html = (str) => {
    const d = document.createElement("div");
    d.innerHTML = str.trim();
    return d.firstElementChild;
  };
  /** set transform/opacity; o opacity, x/y px, s scale, sx/sy, r deg, blur px */
  E.set = (el, v) => {
    if (!el) return;
    const tf = [];
    if (v.x || v.y) tf.push(`translate(${(v.x || 0).toFixed(2)}px,${(v.y || 0).toFixed(2)}px)`);
    if (v.r) tf.push(`rotate(${v.r.toFixed(2)}deg)`);
    if (v.s != null && v.s !== 1) tf.push(`scale(${v.s.toFixed(4)})`);
    if (v.sx != null || v.sy != null) tf.push(`scale(${(v.sx ?? 1).toFixed(4)},${(v.sy ?? 1).toFixed(4)})`);
    el.style.transform = tf.join(" ");
    if (v.o != null) {
      const o = clamp(v.o);
      el.style.opacity = o.toFixed(3);
    }
    if (v.blur != null) el.style.filter = v.blur > 0.05 ? `blur(${v.blur.toFixed(2)}px)` : "";
    if (v.clip != null) el.style.clipPath = v.clip;
  };
  /** standard pop/rise-in: returns progress. from: {y, x, s, r, blur} offsets at start */
  E.enter = (el, t, at, dur = 0.55, from = { y: 24 }, ease = "out", out) => {
    const k = E.p(t, at, at + dur, ease);
    let o = E.p(t, at, at + dur * 0.6, "out");
    let extra = { x: 0, y: 0 };
    if (out) {
      const ko = E.p(t, out.at, out.at + (out.dur || 0.4), "in");
      o *= 1 - ko;
      extra = { x: (out.x || 0) * ko, y: (out.y || 0) * ko };
    }
    E.set(el, {
      o,
      x: (from.x || 0) * (1 - k) + extra.x,
      y: (from.y || 0) * (1 - k) + extra.y,
      s: from.s != null ? E.lerp(from.s, 1, k) : 1,
      r: (from.r || 0) * (1 - k),
      blur: from.blur ? from.blur * (1 - k) : undefined,
    });
    return k;
  };
  E.fmtINR = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
  /** count a number up: sets textContent */
  E.count = (el, t, a, b, from, to, fmt = E.fmtINR, ease = "out") => {
    el.textContent = fmt(E.lerp(from, to, E.p(t, a, b, ease)));
  };
  /** type text in: chars per second */
  E.type = (el, t, at, text, cps = 18, caret = true) => {
    const n = clamp(Math.floor((t - at) * cps), 0, text.length);
    const done = n >= text.length;
    const blink = caret && t >= at - 0.3 && (!done || Math.floor(t * 2.2) % 2 === 0) && t < at + text.length / cps + 1.2;
    el.textContent = text.slice(0, n) + (blink ? "|" : "");
    return n / text.length;
  };


  /* ---------- icons (lucide-style strokes) ---------- */
  const ICONS = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
    message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
    calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    idcard: '<rect width="20" height="14" x="2" y="5" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/>',
    rupee: '<path d="M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10"/>',
    wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    file: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    star: '<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
    chart: '<path d="M3 3v18h18"/><path d="M18 17V9M13 17V5M8 17v-3"/>',
    login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    eyeoff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61M2 2l20 20"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    plane: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  };
  E.ico = (name, size = 22, color = "currentColor", sw = 2) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex:none">${ICONS[name] || ""}</svg>`;
  E.shot = (n) => `../../public/hostbook/shots/${n}.webp`;

  /* ---------- building blocks ---------- */
  E.icon = (size = 40) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 40 40" class="ic"><rect width="40" height="40" rx="11" fill="#1F5F5B"/><path d="M10 19.5 20 11l10 8.5V29a1.5 1.5 0 0 1-1.5 1.5h-17A1.5 1.5 0 0 1 10 29z" fill="#F6F1E9"/><path d="M16 30.5v-7h8v7" fill="#E9A23B"/><circle cx="20" cy="18.5" r="2" fill="#1F5F5B"/></svg>`;

  /** headline with per-word spans. *word* = highlighted with a sun marker bar. */
  E.headline = (text, { size = 50, color, align = "center", width = 470, top, left, lh } = {}) => {
    const parts = [];
    const re = /\*([^*]+)\*|(\n)|([^\s*]+)/g;
    let m;
    while ((m = re.exec(text))) {
      if (m[1]) parts.push(`<span class="mark"><span class="bar"></span><span class="txt">${m[1]}</span></span> `);
      else if (m[2]) parts.push("<br>");
      else parts.push(`<span class="w">${m[3]}</span> `);
    }
    const l = left != null ? left : (W - width) / 2;
    const el = E.html(`<div class="hl abs" style="left:${l}px;width:${width}px;top:${top ?? 0}px;font-size:${size}px;text-align:${align};${color ? `color:${color};` : ""}${lh ? `line-height:${lh};` : ""}">${parts.join("")}</div>`);
    return el;
  };
  /** animate headline words in (and optionally out at t=outAt) */
  E.words = (el, t, at, { stagger = 0.07, dur = 0.55, y = 26, outAt, outDur = 0.35 } = {}) => {
    const ws = el.querySelectorAll(".w, .mark");
    ws.forEach((w, i) => {
      const a = at + i * stagger;
      const k = E.p(t, a, a + dur, "out");
      let o = E.p(t, a, a + dur * 0.7);
      let dy = y * (1 - k);
      if (outAt != null) {
        const ko = E.p(t, outAt + i * 0.02, outAt + i * 0.02 + outDur, "in");
        o *= 1 - ko;
        dy -= 18 * ko;
      }
      E.set(w, { o, y: dy });
      const bar = w.querySelector && w.querySelector(".bar");
      if (bar) bar.style.transform = `scaleX(${E.p(t, a + 0.25, a + 0.75, "inOut").toFixed(3)})`;
    });
  };
  E.phone = ({ src, inner = "", left = 139, top = 210, width = 262, demo = true } = {}) => {
    const el = E.html(`<div class="phone" style="left:${left}px;top:${top}px;width:${width}px"><div class="screen">${src ? `<img src="${src}">` : ""}${inner}</div><div class="notch"></div>${demo ? `<div class="demo-tag" style="right:18px;bottom:-22px;background:transparent">Demo data</div>` : ""}</div>`);
    return el;
  };
  /** the Today screenshot was taken in the afternoon: relabel its greeting for morning scenes */
  E.goodMorning = (ph) => {
    const scr = ph.querySelector(".screen");
    const w = ph.offsetWidth ? ph.offsetWidth - 18 : parseFloat(ph.style.width) - 18;
    const k = w / 520;
    return scr.appendChild(E.html(`<div style="position:absolute;left:${16 * k}px;top:${120 * k}px;width:${300 * k}px;height:${56 * k}px;background:#f7f1ea;font:400 ${38.5 * k}px/${56 * k}px 'DM Serif Display';color:#1f2a2e;padding-left:${6 * k}px">Good morning</div>`));
  };
  E.notif = ({ title, body, when = "now", left = 30, top = 70, width = 480 } = {}) =>
    E.html(`<div class="notif" style="left:${left}px;top:${top}px;width:${width}px">${E.icon(34)}<div><b>${title}</b><span>${body}</span></div><i>${when}</i></div>`);
  E.finger = () =>
    E.html(`<svg class="finger abs" viewBox="0 0 24 24"><path fill="#fff" stroke="#1f2a2e" stroke-width="1.3" stroke-linejoin="round" d="M9 11V4.5a1.5 1.5 0 0 1 3 0V10l.2-.9a1.5 1.5 0 0 1 2.9.6v1l.2-.4a1.5 1.5 0 0 1 2.7 1.1v.6l.3-.2a1.4 1.4 0 0 1 2.2 1.3c-.3 3-1 5.4-2.6 7.2A4.5 4.5 0 0 1 14.6 22h-2.2a5 5 0 0 1-4-2l-3.6-4.8a1.5 1.5 0 0 1 2.3-1.9L9 15z"/></svg>`);
  /** finger glides to (x,y) by tAt then taps; ripple element shows the tap */
  E.tapAnim = (finger, ripple, t, at, x, y, from = { x: x + 60, y: y + 120 }) => {
    const k = E.p(t, at - 0.6, at - 0.05, "inOut");
    const press = E.p(t, at - 0.05, at + 0.05) * (1 - E.p(t, at + 0.12, at + 0.3));
    const o = E.p(t, at - 0.6, at - 0.4) * (1 - E.p(t, at + 0.5, at + 0.8));
    finger.style.left = E.lerp(from.x, x, k) + "px";
    finger.style.top = E.lerp(from.y, y, k) + "px";
    E.set(finger, { o, s: 1 - press * 0.12 });
    if (ripple) {
      ripple.style.left = x + "px"; ripple.style.top = y + "px";
      const r = E.p(t, at, at + 0.5);
      E.set(ripple, { o: t >= at ? 1 - r : 0, s: 0.4 + r * 1.2 });
    }
  };
  /** centre of an element in stage pixels (layout position, transforms ignored) */
  E.center = (el, dx = 0, dy = 0) => {
    let x = el.offsetWidth / 2, y = el.offsetHeight / 2, n = el;
    while (n && n.id !== "stage") { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x: x + dx, y: y + dy };
  };
  E.tapEls = (root) => {
    const ripple = E.html(`<div class="tap"></div>`);
    const finger = E.finger();
    root.append(ripple, finger);
    return { ripple, finger };
  };

  /* ---------- the ad ---------- */
  let AD = null;
  let VO = null; // { lines: { [sceneIndex]: { dur, file } } }

  E.ad = (def) => { AD = def; };
  E.setVO = (vo) => { VO = vo; };

  function layout() {
    let t = 0;
    const tl = [];
    AD.scenes.forEach((sc, i) => {
      const voAt = sc.voAt ?? 0.35;
      const voDur = VO && VO.lines[i] ? VO.lines[i].dur : 0;
      const tail = sc.tail ?? 0.55;
      const d = Math.max(sc.min || 3, sc.vo ? voAt + voDur + tail : 0);
      tl.push({ i, start: t, d, voAt, voDur });
      t += d;
    });
    return { scenes: tl, total: t };
  }

  let built = null;
  E.build = () => {
    const stage = document.getElementById("stage");
    stage.innerHTML = "";
    const bg = E.html(`<div class="layer" id="bg"></div>`);
    stage.appendChild(bg);
    const bgUpdate = (AD.background || E.bgSoft)(bg);
    const L = layout();
    const cues = [];
    const scenes = AD.scenes.map((sc, i) => {
      const root = E.html(`<div class="scene" data-name="${sc.name}"></div>`);
      if (sc.bg) root.style.background = sc.bg;
      stage.appendChild(root);
      const info = L.scenes[i];
      const S = {
        el: root,
        d: info.d,
        voAt: info.voAt,
        voEnd: info.voAt + info.voDur,
        add(str, parent = root) { const el = typeof str === "string" ? E.html(str) : str; parent.appendChild(el); return el; },
        sfx(name, at, opts = {}) { cues.push({ name, t: +(info.start + at).toFixed(3), ...opts }); },
      };
      const update = sc.build(S) || (() => {});
      return { sc, root, update, info };
    });
    const overlay = E.html(`<div class="layer" id="overlay" style="pointer-events:none;z-index:100"></div>`);
    stage.appendChild(overlay);
    const ovUpdate = AD.overlay ? AD.overlay(overlay, L) : () => {};
    // transition whooshes
    scenes.forEach((s, i) => { if (i > 0 && s.sc.tr !== "cut" && s.sc.whoosh !== false) cues.push({ name: s.sc.tr === "wipe" ? "swoosh" : "whoosh", t: +(s.info.start - 0.08).toFixed(3), gain: 0.55 }); });
    cues.sort((a, b) => a.t - b.t);
    built = { scenes, bgUpdate, ovUpdate, L, cues };
    return built;
  };

  /** draw frame at absolute time T */
  E.seek = (T) => {
    if (!built) E.build();
    const { scenes, bgUpdate, ovUpdate, L } = built;
    bgUpdate(T, L);
    scenes.forEach((s, idx) => {
      const { start, d } = s.info;
      const lt = T - start;
      const next = scenes[idx + 1];
      const visible = lt >= 0 && lt < d + (next ? TR : 1e9);
      if (!visible) { s.root.style.display = "none"; return; }
      s.root.style.display = "";
      s.root.style.zIndex = String(10 + idx);
      // entering transition
      const tr = s.sc.tr || "push";
      const kin = idx === 0 ? 1 : E.p(lt, 0, TR, "out");
      const kout = next ? E.p(lt, d, d + TR, "in") : 0;
      const nextTr = next ? next.sc.tr || "push" : "push";
      let o = 1, y = 0, x = 0, sc = 1, clip = "none", blur = 0;
      if (tr === "push") { o = kin; y = 40 * (1 - kin); }
      else if (tr === "slide") { x = W * (1 - kin); }
      else if (tr === "zoom") { o = kin; sc = 1.12 - 0.12 * kin; }
      else if (tr === "wipe") { clip = kin >= 1 ? "none" : `circle(${(kin * 120).toFixed(2)}% at ${s.sc.wipeAt || "50% 50%"})`; }
      else if (tr === "cut") { o = 1; }
      // leaving (only for see-through transitions of the next scene)
      if (kout > 0) {
        if (nextTr === "push" || nextTr === "zoom") { o *= 1 - kout; y -= 30 * kout; blur = 3 * kout; }
        else if (nextTr === "slide") { x -= W * 0.3 * E.p(lt, d, d + TR, "out"); }
      }
      E.set(s.root, { o, x, y, s: sc, blur, clip });
      s.update(Math.min(lt, d + TR), d);
    });
    ovUpdate(T, L);
  };
  E.total = () => (built ? built.L.total : layout().total);
  /** what the audio + VO tools need */
  E.manifest = () => {
    if (!built) E.build();
    return {
      id: AD.id,
      title: AD.title,
      voice: AD.voice || "af_heart",
      speed: AD.speed || 1.0,
      music: AD.music || {},
      total: built.L.total,
      vo: AD.scenes.map((sc, i) => (sc.vo ? { i, text: sc.vo, say: sc.say || sc.vo, at: +(built.L.scenes[i].start + built.L.scenes[i].voAt).toFixed(3) } : null)).filter(Boolean),
      scenes: built.L.scenes.map((s) => ({ name: AD.scenes[s.i].name, start: +s.start.toFixed(3), d: +s.d.toFixed(3) })),
      cues: built.cues,
    };
  };

  /* ---------- shared backgrounds ---------- */
  E.bgSoft = (bg) => {
    bg.style.background = "var(--sand)";
    const b1 = E.html(`<div class="blob" style="width:420px;height:420px;left:-120px;top:-80px;background:#cfe3de"></div>`);
    const b2 = E.html(`<div class="blob" style="width:380px;height:380px;right:-140px;bottom:120px;background:#f6d9a8"></div>`);
    const b3 = E.html(`<div class="blob" style="width:300px;height:300px;left:120px;bottom:-140px;background:#e9d3c4"></div>`);
    bg.append(b1, b2, b3);
    return (T) => {
      E.set(b1, { x: Math.sin(T * 0.25) * 40, y: Math.cos(T * 0.2) * 30 });
      E.set(b2, { x: Math.cos(T * 0.22) * 40, y: Math.sin(T * 0.3) * 40 });
      E.set(b3, { x: Math.sin(T * 0.18 + 1) * 50, y: Math.cos(T * 0.24) * 20 });
    };
  };

  /* ---------- shared end card ---------- */
  E.endCard = (S, { headline = "Every guest, booking\nand *rupee.* One book.", sub = "Try it free. No card needed.", price = "Plans from ₹999 a year · no auto-renewal" } = {}) => {
    const root = S.el;
    root.style.background = "linear-gradient(180deg, #1f5f5b 0%, #174744 100%)";
    const glow = S.add(`<div class="abs" style="left:-100px;top:120px;width:740px;height:740px;border-radius:50%;background:radial-gradient(circle, rgba(233,162,59,0.28), rgba(233,162,59,0) 60%)"></div>`);
    const logo = S.add(`<div class="abs center-x" style="top:170px;width:96px;height:96px">${E.icon(96)}</div>`);
    const name = S.add(`<div class="abs center-x serif" style="top:280px;width:400px;text-align:center;font-size:54px;color:#fff">HostBook</div>`);
    const by = S.add(`<div class="abs center-x" style="top:348px;width:400px;text-align:center;font:500 15px/1 Poppins;color:rgba(255,255,255,0.7);letter-spacing:0.04em">by Pandora Templates</div>`);
    const hl = S.add(E.headline(headline, { size: 40, color: "#fff", top: 420, width: 470 }));
    hl.querySelectorAll(".bar").forEach((b) => (b.style.opacity = "0.9"));
    const btn = S.add(`<div class="abs center-x" style="top:590px;width:300px;text-align:center"><span class="btn" style="background:var(--sun);color:#1f2a2e;font-size:19px;padding:17px 30px">Start free →</span></div>`);
    const subEl = S.add(`<div class="abs center-x" style="top:668px;width:460px;text-align:center;font:500 17px/1.3 Poppins;color:#fff">${sub}</div>`);
    const url = S.add(`<div class="abs center-x" style="top:712px;width:460px;text-align:center"><span class="url-pill" style="background:rgba(255,255,255,0.12);border-color:rgba(255,255,255,0.25);color:#fff">pandoratemplates.com/hostbook</span></div>`);
    const fine = S.add(`<div class="abs center-x" style="top:772px;width:460px;text-align:center;font:400 13px/1.4 Poppins;color:rgba(255,255,255,0.6)">${price}</div>`);
    S.sfx("sparkle", 0.25, { gain: 0.8 });
    S.sfx("success", 1.3, { gain: 0.6 });
    return (t) => {
      E.set(glow, { o: E.p(t, 0, 1), s: 1 + Math.sin(t * 1.2) * 0.04 });
      E.enter(logo, t, 0.1, 0.8, { s: 0.4, r: -12 }, "back");
      E.enter(name, t, 0.35, 0.6, { y: 20 });
      E.enter(by, t, 0.5, 0.6, { y: 10 });
      E.words(hl, t, 0.7, { stagger: 0.06 });
      E.enter(btn, t, 1.3, 0.6, { s: 0.7 }, "back");
      const pulse = t > 2.2 ? 1 + Math.max(0, Math.sin((t - 2.2) * 4)) * 0.035 : 1;
      if (t > 1.9) E.set(btn, { o: 1, s: pulse });
      E.enter(subEl, t, 1.6, 0.5, { y: 12 });
      E.enter(url, t, 1.8, 0.5, { y: 12 });
      E.enter(fine, t, 2.0, 0.5, { y: 8 });
    };
  };

  /* ---------- player hooks ---------- */
  E.ready = async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
  };
})();
