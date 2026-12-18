/* Timeline engine for the ads.
   A scene is <section class="scene" data-vo="..." data-min="4">. Its length is
   the voice-over length (plus breathing room) or data-min, whichever is longer.
   The build writes the real timings to ../out/<ad>/timeline.json; without it the page
   uses data-min so it can be previewed in a browser (add ?t=12.5 to freeze a moment,
   or ?play to watch it run). */
(function () {
  const AD = (window.AD = { scenes: [], total: 0, hooks: [] });
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const num = (v, d = 0) => (v === undefined || v === null || v === '' || isNaN(+v) ? d : +v);
  const OVERLAP = 0.7; // a scene stays visible this long under the next one's entrance

  // deterministic random
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  function splitWords() {
    $$('.words').forEach((el) => {
      const base = num(getComputedStyle(el).getPropertyValue('--d'), 0);
      const step = num(el.dataset.step, 0.09);
      const anim = el.dataset.anim || 'in-up';
      const walk = (node) => {
        [...node.childNodes].forEach((n) => {
          if (n.nodeType === 3) {
            const frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
              const s = document.createElement('span');
              s.className = 'w ' + anim; s.textContent = part;
              s.style.setProperty('--d', (base + step * walk.i++).toFixed(3));
              frag.appendChild(s);
            });
            n.replaceWith(frag);
          } else if (n.nodeType === 1 && !n.classList.contains('w')) {
            if (n.tagName === 'BR') return;
            // keep styled spans as one word-group
            n.classList.add('w', anim); n.style.setProperty('--d', (base + step * walk.i++).toFixed(3));
          }
        });
      };
      walk.i = 0; walk(el);
    });
  }

  function layout(timeline) {
    const secs = $$('.scene');
    let t = 0;
    AD.scenes = secs.map((el, i) => {
      const id = el.dataset.id || 's' + (i + 1);
      const tl = timeline && timeline.scenes && timeline.scenes.find((s) => s.id === id);
      const start = tl ? tl.start : t;
      const dur = tl ? tl.dur : num(el.dataset.min, 4);
      t = start + dur;
      el.style.setProperty('--S', start.toFixed(3));
      el.style.setProperty('--D', dur.toFixed(3));
      el.style.zIndex = 10 + i;
      return { id, el, start, dur, last: i === secs.length - 1 };
    });
    AD.total = timeline && timeline.total ? timeline.total : t;
  }

  // ----- per-frame hooks -----
  function counters() {
    $$('[data-count]').forEach((el) => {
      const sc = AD.scenes.find((s) => s.el.contains(el));
      const to = num(el.dataset.count), from = num(el.dataset.from, 0);
      const at = sc.start + num(el.dataset.at, 0), dur = num(el.dataset.dur, 1.4);
      const fmt = el.dataset.fmt || 'int', pre = el.dataset.pre || '', post = el.dataset.post || '';
      AD.hooks.push((t) => {
        let k = Math.min(1, Math.max(0, (t - at) / dur)); k = 1 - Math.pow(1 - k, 3);
        const v = from + (to - from) * k;
        let s;
        if (fmt === 'inr') s = Math.round(v).toLocaleString('en-IN');
        else if (fmt === 'lakh') s = (v).toFixed(v >= 10 ? 1 : 2).replace(/\.0+$/, '') + ' L';
        else if (fmt === 'pct') s = Math.round(v) + '%';
        else s = Math.round(v).toString();
        el.textContent = pre + s + post;
      });
    });
  }
  function typers() {
    $$('[data-type]').forEach((el) => {
      const sc = AD.scenes.find((s) => s.el.contains(el));
      const full = el.dataset.type, at = sc.start + num(el.dataset.at, 0), cps = num(el.dataset.cps, 22);
      AD.hooks.push((t) => {
        const n = Math.max(0, Math.min(full.length, Math.floor((t - at) * cps)));
        el.textContent = full.slice(0, n);
        el.classList.toggle('typing', n > 0 && n < full.length);
      });
    });
  }
  function bars() { // <i data-fill="62" data-at="1">
    $$('[data-fill]').forEach((el) => {
      const sc = AD.scenes.find((s) => s.el.contains(el));
      const to = num(el.dataset.fill), at = sc.start + num(el.dataset.at, 0), dur = num(el.dataset.dur, 1.2);
      const prop = el.dataset.prop || 'width';
      AD.hooks.push((t) => {
        let k = Math.min(1, Math.max(0, (t - at) / dur)); k = 1 - Math.pow(1 - k, 3);
        el.style[prop] = (to * k).toFixed(2) + '%';
      });
    });
  }
  function donuts() { // <circle data-arc="42" r=..>
    $$('[data-arc]').forEach((el) => {
      const sc = AD.scenes.find((s) => s.el.contains(el));
      const r = num(el.getAttribute('r')), C = 2 * Math.PI * r;
      const to = num(el.dataset.arc), at = sc.start + num(el.dataset.at, 0), dur = num(el.dataset.dur, 1.4);
      const off = num(el.dataset.off, 0);
      el.style.strokeDasharray = `0 ${C}`;
      AD.hooks.push((t) => {
        let k = Math.min(1, Math.max(0, (t - at) / dur)); k = 1 - Math.pow(1 - k, 3);
        el.style.strokeDasharray = `${(C * to * k) / 100} ${C}`;
        el.style.strokeDashoffset = `${(-C * off) / 100}`;
      });
    });
  }
  function petals() { // <div class="fx" data-fx="petals" data-n="26">
    $$('.fx').forEach((box, bi) => {
      const sc = AD.scenes.find((s) => s.el.contains(box));
      const kind = box.dataset.fx || 'petals', n = num(box.dataset.n, 24), R = rng(97 + bi * 13);
      const at = (sc ? sc.start : 0) + num(box.dataset.at, 0);
      const cols = ['#F2A93B', '#E0675A', '#1F7A74', '#3B1F4A', '#FFD27A', '#F6C8C0'];
      const ps = [...Array(n)].map((_, i) => {
        const el = document.createElement('i');
        el.className = kind === 'confetti' ? 'conf' : 'petal';
        if (kind === 'confetti') el.style.background = cols[i % cols.length];
        box.appendChild(el);
        return { el, x: R() * 1080, y: -80 - R() * 1900, vy: 90 + R() * 110, sway: 30 + R() * 60, f: 0.4 + R() * 0.9, ph: R() * 6.28, rot: R() * 360, vr: -120 + R() * 240, s: 0.6 + R() * 0.8,
          ang: -Math.PI / 2 + (R() - 0.5) * 2.2, sp: 900 + R() * 1300 };
      });
      AD.hooks.push((t) => {
        const dt = t - at;
        ps.forEach((p) => {
          if (dt < 0) { p.el.style.opacity = 0; return; }
          let x, y;
          if (kind === 'confetti') { // burst from the bottom centre, then fall
            const vx = Math.cos(p.ang) * p.sp, vy0 = Math.sin(p.ang) * p.sp;
            x = 540 + vx * dt * Math.exp(-dt * 0.9) + Math.sin(dt * 3 * p.f + p.ph) * 20;
            y = 1500 + vy0 * (1 - Math.exp(-dt * 1.6)) / 1.6 + 260 * dt * dt * 0.5;
          } else {
            x = p.x + Math.sin(dt * p.f * 2 + p.ph) * p.sway;
            y = ((p.y + p.vy * dt) % 2050 + 2050) % 2050 - 80;
          }
          p.el.style.opacity = 1;
          p.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(p.rot + p.vr * dt).toFixed(1)}deg) scale(${p.s})`;
        });
      });
    });
  }

  function seek(t) {
    for (const a of document.getAnimations()) { if (a.playState !== 'paused') a.pause(); a.currentTime = t * 1000; }
    for (const s of AD.scenes) {
      const on = t >= s.start - 0.001 && (s.last ? true : t < s.start + s.dur + OVERLAP);
      s.el.style.visibility = on ? 'visible' : 'hidden';
    }
    for (const h of AD.hooks) h(t);
  }

  // cue list for the sound effects: data-sfx="whoosh" on an element plays when it appears
  // (scene start + its --d + optional data-sfx-at); data-sfx="pop@1.2 ding@3" on a scene uses times inside the scene
  function cues() {
    const out = [];
    AD.scenes.forEach((s) => {
      $$('[data-sfx]', s.el).concat(s.el.dataset.sfx ? [s.el] : []).forEach((el) => {
        el.dataset.sfx.split(/\s+/).filter(Boolean).forEach((tok) => {
          let [name, at] = tok.split('@');
          let time;
          if (el === s.el) time = s.start + num(at, 0);
          else time = s.start + num(getComputedStyle(el).getPropertyValue('--d'), 0) + num(at, num(el.dataset.sfxAt, 0));
          const [nm, gain] = name.split(':'); // pop:0.6 plays at 60% volume
          out.push({ t: +time.toFixed(3), sfx: nm, gain: gain ? +gain : 1, scene: s.id });
        });
      });
    });
    return out.sort((a, b) => a.t - b.t);
  }
  function voLines() {
    return { meta: { ...document.body.dataset }, lines: $$('.scene').map((el, i) => ({ id: el.dataset.id || 's' + (i + 1), vo: (el.dataset.vo || '').trim(), say: (el.dataset.say || '').trim(), hi: (el.dataset.hi || '').trim(), title: [...el.querySelectorAll('.h1, .h2')].map((h) => h.textContent.replace(/\s+/g, ' ').trim()).join(' '), kicker: ((el.querySelector('.kicker') || {}).textContent || '').trim(),
      min: num(el.dataset.min, 3), lead: num(el.dataset.lead, 0.35), tail: num(el.dataset.tail, 0.5), fill: el.hasAttribute('data-fill-rest') })) };
  }

  // marigold garland (toran) across the top: <div class="toran"></div>
  function torans() {
    $$('.toran').forEach((box, bi) => {
      const R = rng(7 + bi), W = 1120, swags = num(box.dataset.swags, 4), sag = num(box.dataset.sag, 70);
      let svg = `<svg viewBox="0 0 ${W} 170" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">`;
      const cols = ['#F2A93B', '#E8902A', '#FFC14D', '#E0675A'];
      for (let s = 0; s < swags; s++) {
        const x0 = (W / swags) * s, x1 = (W / swags) * (s + 1), n = 16;
        for (let i = 0; i <= n; i++) {
          const k = i / n, x = x0 + (x1 - x0) * k, y = 18 + sag * 4 * k * (1 - k);
          if (i % 4 === 2) svg += `<path d="M${x} ${y + 10} q -14 30 0 52 q 14 -22 0 -52z" fill="#3E8E5A"/>`;
          svg += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(13 + R() * 3).toFixed(1)}" fill="${cols[(i + s) % 3]}"/>`;
          svg += `<circle cx="${(x - 3).toFixed(1)}" cy="${(y - 3).toFixed(1)}" r="5" fill="#FFE2A3" opacity=".6"/>`;
        }
        svg += `<line x1="${x1}" y1="0" x2="${x1}" y2="150" stroke="#E8902A" stroke-width="3"/>`;
        for (let j = 0; j < 6; j++) svg += `<circle cx="${x1}" cy="${20 + j * 24}" r="11" fill="${cols[j % 4]}"/>`;
      }
      box.innerHTML = svg + '</svg>';
    });
  }

  // keeps phones and floating cards gently alive after they land
  function drift() {
    $$('.phone, .drift').forEach((el, i) => {
      const amp = el.classList.contains('phone') ? 9 : 6, f = 0.42 + (i % 3) * 0.07, ph = i * 1.7;
      AD.hooks.push((t) => { el.style.translate = `0 ${(Math.sin(t * f * 2 * Math.PI / 2 + ph) * amp).toFixed(2)}px`; });
    });
  }

  // the Pandora gift-box mark, usable anywhere as <svg><use href="#gift"/></svg>
  function defs() {
    if (document.getElementById('gift')) return;
    const d = document.createElement('div');
    d.innerHTML = '<svg width="0" height="0" style="position:absolute"><defs><symbol id="gift" viewBox="0 0 40 40"><rect x="3" y="12" width="34" height="25" rx="5" fill="#FBF5EA"/><rect x="3" y="12" width="34" height="8" rx="3" fill="#F2A93B"/><rect x="17.5" y="12" width="5" height="25" fill="#E0675A"/><path d="M20 12c-3-7-11-5-8 0 2 2 6 1 8 0zm0 0c3-7 11-5 8 0-2 2-6 1-8 0z" fill="none" stroke="#F2A93B" stroke-width="2.2" stroke-linejoin="round"/><text x="10" y="32" font-family="DM Serif Display,Georgia,serif" font-size="13" fill="#3B1F4A">P</text></symbol></defs></svg>';
    document.body.prepend(d.firstChild);
  }

  AD.init = async function (timeline) {
    defs();
    torans();
    splitWords();
    layout(timeline);
    counters(); typers(); bars(); donuts(); petals(); drift();
    await document.fonts.ready;
    await Promise.all($$('img').map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))));
    seek(0);
    return { total: AD.total, scenes: AD.scenes.map(({ id, start, dur }) => ({ id, start, dur })) };
  };
  AD.seek = seek; AD.cues = cues; AD.voLines = voLines;

  // browser preview: ?t=12 freezes, ?play runs in real time, ?tl loads out/<ad>/timeline.json
  window.addEventListener('load', async () => {
    if (window.__RENDER__) return;
    const q = new URLSearchParams(location.search);
    let tl = null;
    try { const name = location.pathname.split('/').pop().replace('.html', ''); const r = await fetch(`../out/${name}/timeline.json`); if (r.ok) tl = await r.json(); } catch (e) {}
    await AD.init(tl);
    if (q.has('t')) seek(+q.get('t'));
    else { const t0 = performance.now(); const loop = () => { const t = ((performance.now() - t0) / 1000) % AD.total; seek(t); requestAnimationFrame(loop); }; loop(); }
  });
})();
