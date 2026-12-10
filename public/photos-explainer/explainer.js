/* ===== Photos "How it works" explainer: a ~31s looping motion graphic for the /photos landing page =====
   Self-contained: needs explainer.css (same folder). Mount with PandoraPhotosExplainer.mount(el, { ctaHref, ctaText }),
   or put <div data-photos-explainer data-cta-href="/photos#start"></div> on the page (auto-mounts).
   Wide 16:9 stage on laptops, ~88vh vertical stage on phones (switches on the container's width, not the viewport). */
(function () {
  'use strict';
  // Seconds per scene: hook, create, upload, share, guests, finale.
  const DUR = [4.5, 5, 6, 5.5, 6, 4.5];
  const START = DUR.reduce((a, d, i) => (a.push(i ? a[i - 1] + DUR[i - 1] : 0), a), []);
  const TOTAL = DUR.reduce((a, b) => a + b, 0);
  const LABELS = ['Intro', 'Create', 'Upload', 'Share', 'Guests', 'Start'];

  const FMT = { int: (n) => Math.round(n).toLocaleString('en-IN') };
  // A number that counts while its scene plays: driven by the same clock as everything else, so it pauses too.
  const num = (from, to, at, dur) =>
    `<span class="pe-num" data-from="${from}" data-to="${to}" data-at="${at}" data-dur="${dur}" data-fmt="int">${FMT.int(to)}</span>`;

  // Stand-in "photos": warm gradients with a soft light, in the wedding palette.
  const GRADS = [['#e8a317', '#c9503c'], ['#7a1424', '#b8456a'], ['#2f5d4a', '#9dbb8f'], ['#f0c98a', '#d98c5f'], ['#8a3b2f', '#e8b54a'], ['#b8456a', '#f0c98a'], ['#c9503c', '#7a1424'], ['#e8b54a', '#2f5d4a']];
  const ph = (i, cls = '', style = '', inner = '') => {
    const [a, b] = GRADS[i % GRADS.length];
    return `<i class="pe-ph ${cls}" style="--a:${a};--b:${b};--lx:${(i * 29) % 70 + 15}%;--ly:${(i * 41) % 55 + 15}%;${style}">${inner}</i>`;
  };
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const FOLDER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
  const TICKS = '<svg viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6.5l3 3L10.5 2M7 9.5l1 0.5L16.5 2"/></svg>';

  // A QR-looking code (decorative): three finder squares and seeded random modules.
  function qr() {
    const n = 21;
    let seed = 7, d = '';
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const inFinder = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rnd() > 0.52) d += `M${x} ${y}h1v1h-1z`;
    const fin = (x, y) => `<path d="M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5z" fill-rule="evenodd"/><path d="M${x + 2} ${y + 2}h3v3h-3z"/>`;
    return `<svg class="pe-qrc" viewBox="-1 -1 23 23" aria-hidden="true"><path d="${d}"/>${fin(0, 0)}${fin(14, 0)}${fin(0, 14)}</svg>`;
  }

  const cap = (step, title, text, extra = '') =>
    `<div class="pe-cap"><span class="pe-step">${step}</span><h3>${title}</h3><p>${text}</p>${extra}</div>`;
  const win = (title, right, body) =>
    `<div class="pe-win"><div class="pe-bar"><i></i><i></i><i></i><b>${title}</b><span>${right}</span></div><div class="pe-body">${body}</div></div>`;
  const tabs = (list, on) => `<div class="pe-tabs">${list.map((t, i) => `<span class="${i === on ? 'on' : ''}">${t}</span>`).join('')}</div>`;

  function scenes(o) {
    // 0 — Hook: photos scattered across chats, drives and phones fold into one gallery.
    const chaos = [
      ['pe-chat', '<small>Family group</small>Send the haldi pics!!', -1.05, -1.05, '-6deg', 0],
      ['pe-file', `${FOLDER}<span><b>Wedding_FINAL (2)</b><small>Google Drive</small></span>`, 1.0, -1.1, '4deg', 0.1],
      ['pe-file pe-xfer', '<span><b>1,240 files from photographer</b><small>Download link expires in 7 days</small></span>', -1.0, 0.95, '5deg', 0.22],
      ['pe-file pe-phn', '<span><b>Cousin’s phone</b><small>214 photos, not sent yet</small></span>', 1.05, 0.85, '-4deg', 0.32],
    ]
      .map(([c, t, x, y, r, d]) => `<div class="pe-chaos ${c}" style="--x:${x};--y:${y};--r:${r};--d:${d}s">${t}</div>`)
      .join('');
    const strays = [[0, -0.15, -1.7, '-10deg', 0.18], [3, 1.55, -0.1, '9deg', 0.28], [5, -1.6, 0.05, '7deg', 0.38]]
      .map(([i, x, y, r, d]) => ph(i, 'pe-chaos pe-stray', `--x:${x};--y:${y};--r:${r};--d:${d}s`))
      .join('');
    const cover = `<div class="pe-cover">${ph(1, 'pe-cover-ph')}<div class="pe-cover-in"><b>Aditi &amp; Kabir</b><small>12 Feb 2027 · 1,868 photos</small><span class="pe-linkchip">pandoratemplates.com/p/aditi-kabir</span></div></div>`;
    const s0 =
      `<div class="pe-cap pe-swap"><div class="a"><span class="pe-step">How it works</span><h3>Wedding photos end up <em>everywhere.</em></h3><p>Family WhatsApp groups, a Drive folder, the photographer’s download link and every cousin’s phone.</p></div>` +
      `<div class="b"><span class="pe-step">How it works</span><h3>One link for <em>every photo.</em></h3><p>All your wedding photos and videos in one beautiful gallery that family can open anywhere.</p></div></div>` +
      `<div class="pe-vis pe-hook">${chaos}${strays}${cover}</div>`;

    // 1 — Create the gallery
    const s1 =
      cap('Step 1 of 4', 'Create your gallery <em>in seconds.</em>', 'Type your names and the date. Your gallery link is ready straight away.') +
      `<div class="pe-vis">${win('Create your gallery', 'Free · no card needed',
        `<div class="pe-field"><small>Your names</small><div class="pe-inp"><span class="pe-type">Aditi &amp; Kabir</span></div></div>` +
        `<div class="pe-field"><small>Wedding date</small><div class="pe-inp"><span class="pe-fill">12 February 2027</span></div></div>` +
        `<div class="pe-row"><span class="pe-btn pe-press" style="--d:2.3s">Create gallery</span></div>` +
        `<div class="pe-ready"><b>Your gallery is ready</b><div class="pe-link"><span>pandoratemplates.com/p/aditi-kabir</span><span class="pe-swapchip"><i class="pre">Copy link</i><i class="post">Copied ✓</i></span></div></div>`)}</div>`;

    // 2 — Upload into albums
    const grid = Array.from({ length: 12 }, (_, i) =>
      ph(i + 2, 'pe-up', `--d:${(0.7 + i * 0.17).toFixed(2)}s`, i === 4 ? '<em class="pe-vid">▶ 2:14</em>' : '')).join('');
    const s2 =
      cap('Step 2 of 4', 'Add every photo <em>and video.</em>', 'Drag in hundreds at once, sort them into albums, or hand your dashboard link to your photographer.') +
      `<div class="pe-vis">${win('Aditi &amp; Kabir', 'Dashboard',
        tabs(['Haldi', 'Mehendi', 'Sangeet', 'Wedding', 'Reception', '+ New album'], 0) +
        `<div class="pe-prog"><div class="pe-row"><b>Uploading ${num(0, 486, 0.6, 2.8)} photos &amp; videos</b><span class="pe-sp"></span><span class="pe-who"><i>RS</i>Photographer uploading</span></div><div class="pe-track"><span></span></div></div>` +
        `<div class="pe-grid">${grid}</div>` +
        `<div class="pe-row"><span class="pe-chip pe-ok pe-popd" style="--d:3.6s">✓ 486 added to Haldi</span></div>`)}</div>`;

    // 3 — Share one link (WhatsApp + QR table card)
    const s3 =
      cap('Step 3 of 4', 'Share <em>one link.</em>', 'Send it to the family WhatsApp group, or print the QR code on table cards at the reception.') +
      `<div class="pe-vis pe-share">` +
      `<div class="pe-wa"><div class="pe-wa-top"><span class="pe-av">F</span><div><b>Family group</b><small>48 members</small></div></div><div class="pe-wa-body">` +
      `<div class="pe-msg out"><div class="pe-prev">${ph(1, 'pe-prev-ph')}<div><b>Aditi &amp; Kabir · Wedding photos</b><small>pandoratemplates.com</small></div></div><p>All our wedding photos are here ❤️</p><span class="pe-time">9:41 <span class="pe-ticks">${TICKS}</span></span></div>` +
      `<div class="pe-msg in" style="--d:1.9s"><b style="color:#b8456a">Mausi</b><p>So beautiful!! 😍</p></div>` +
      `<div class="pe-msg in" style="--d:2.6s"><b style="color:#2f5d4a">Rahul</b><p>Found myself in the sangeet ones 😂</p></div>` +
      `</div></div>` +
      `<div class="pe-qr"><small>Scan to see our photos</small>${qr()}<b>Aditi &amp; Kabir</b></div>` +
      `<span class="pe-views pe-popd" style="--d:3.1s">${num(0, 126, 3.2, 1.6)} family members opened it</span>` +
      `</div>`;

    // 4 — Guests: PIN, browse, download, add their own
    const masonry = [[0, 9], [4, 6.5], [6, 7], [2, 9.5], [5, 8], [3, 6]]
      .map(([i, h], k) => ph(i, k === 1 ? 'pe-tap' : '', `--hh:${h}em`))
      .join('');
    const s4 =
      cap('Step 4 of 4', 'Guests see everything, <em>and add theirs.</em>', 'No app, no sign-up. Guests download the photos they love and send in their own. You approve before anyone sees them.') +
      `<div class="pe-vis"><div class="pe-phone"><div class="pe-screen">` +
      `<div class="pe-g-top"><div><b>Aditi &amp; Kabir</b><small>12 Feb 2027</small></div><span class="pe-pinchip">${LOCK}PIN</span></div>` +
      tabs(['Haldi', 'Sangeet', 'Wedding', 'Reception'], 2) +
      `<div class="pe-mas">${masonry}</div>` +
      `<div class="pe-g-bot"><span class="pe-btn pe-press" style="--d:3.6s">+ Add your photos</span></div>` +
      `<div class="pe-toast t1">Saved to your phone ✓</div><div class="pe-toast t2">Sent to Aditi &amp; Kabir for approval</div>` +
      `<div class="pe-pin"><div class="pe-lock">${LOCK}</div><b>Aditi &amp; Kabir’s photos</b><small>Enter the PIN from your invite</small><div class="pe-dots">${[0, 1, 2, 3].map((i) => `<i style="--d:${(0.45 + i * 0.2).toFixed(2)}s"></i>`).join('')}</div></div>` +
      `</div></div></div>`;

    // 5 — Finale
    const fan = [[1, '-14deg', '-9em'], [3, '-6deg', '-4.5em'], [0, '0deg', '0em'], [5, '7deg', '4.5em'], [2, '14deg', '9em']]
      .map(([i, r, x], k) => ph(i, 'pe-fanph', `--r:${r};--fx:${x};--d:${(0.1 + k * 0.1).toFixed(1)}s`))
      .join('');
    const petals = Array.from({ length: 18 }, (_, i) => {
      const c = ['#e8a317', '#c9503c', '#f0c98a', '#b8456a'][i % 4];
      return `<i style="--l:${(i * 37 + 7) % 100}%;--d:${((i * 0.53) % 3.6).toFixed(2)}s;--t:${(3.8 + (i % 5) * 0.55).toFixed(2)}s;--s:${(0.7 + (i % 3) * 0.25).toFixed(2)};--c:${c};--r:${(i * 47) % 360}deg"></i>`;
    }).join('');
    const s5 =
      `<div class="pe-petals" aria-hidden="true">${petals}</div><div class="pe-fin"><div class="pe-fan">${fan}</div><h3>Every photo, <em>one link.</em></h3><p>Albums for every function, a QR code for the venue, and guest uploads. Free to start.</p><a class="pe-cta" href="${o.ctaHref}">${o.ctaText} →</a></div>`;

    return [s0, s1, s2, s3, s4, s5];
  }

  function mount(el, opts = {}) {
    if (!el || el.__pe) return;
    const o = {
      ctaHref: opts.ctaHref || el.dataset.ctaHref || '/photos#start',
      ctaText: opts.ctaText || el.dataset.ctaText || 'Create my gallery, free',
    };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    el.classList.add('pe-wrap');
    el.innerHTML =
      `<div class="pe" role="region" aria-roledescription="animation" aria-label="How Pandora wedding photo sharing works">` +
      `<div class="pe-garland" aria-hidden="true"></div>` +
      scenes(o).map((s, i) => `<section class="pe-scene pe-s${i}" aria-hidden="true">${s}</section>`).join('') +
      `<div class="pe-ctl"><div class="pe-segs">${LABELS.map((l) => `<button type="button" aria-label="Show ${l}"><span></span><small>${l}</small></button>`).join('')}</div>` +
      `<button type="button" class="pe-play" aria-label="Pause"></button></div></div>`;

    const stage = el.firstElementChild;
    const sc = [...stage.querySelectorAll('.pe-scene')];
    const segs = [...stage.querySelectorAll('.pe-segs button')];
    const fills = segs.map((b) => b.firstElementChild);
    const nums = sc.map((s) => [...s.querySelectorAll('.pe-num')]);
    const play = stage.querySelector('.pe-play');

    let t = 0, cur = -1, last = 0, visible = false, userPaused = reduce.matches, done = false;
    const playing = () => visible && !userPaused && !document.hidden;

    function show(i) {
      if (cur >= 0) { sc[cur].classList.remove('on'); sc[cur].setAttribute('aria-hidden', 'true'); }
      void sc[i].offsetWidth; // restart this scene's CSS animations even if it was just shown
      sc[i].classList.add('on');
      sc[i].removeAttribute('aria-hidden');
      segs.forEach((b, j) => b.classList.toggle('cur', j === i));
      cur = i;
    }
    function render() {
      let i = DUR.length - 1;
      while (t < START[i]) i--;
      if (i !== cur) show(i);
      const local = userPaused && reduce.matches ? 99 : t - START[i];
      fills.forEach((f, j) => (f.style.transform = `scaleX(${j < i ? 1 : j > i ? 0 : Math.min(1, local / DUR[i])})`));
      for (const n of nums[i]) {
        const p = Math.max(0, Math.min(1, (local - +n.dataset.at) / +n.dataset.dur));
        const e = 1 - Math.pow(1 - p, 3);
        n.textContent = FMT[n.dataset.fmt](+n.dataset.from + (+n.dataset.to - +n.dataset.from) * e);
      }
    }
    function frame(now) {
      if (done) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playing()) { t = (t + dt) % TOTAL; render(); }
      requestAnimationFrame(frame);
    }
    // Until it first plays (scrolled into view, tab in front), the scene shows its finished state, not a blank first frame.
    function sync() {
      stage.classList.toggle('pe-paused', !playing());
      if (playing() && stage.classList.contains('pe-fresh')) { stage.classList.remove('pe-fresh'); const i = cur; cur = -1; sc[i].classList.remove('on'); show(i); }
    }
    function setPaused(p) {
      userPaused = p;
      sync();
      play.setAttribute('aria-label', p ? 'Play' : 'Pause');
      play.classList.toggle('is-paused', p);
    }

    segs.forEach((b, i) => b.addEventListener('click', () => { t = START[i] + 0.001; cur = -1; sc.forEach((s) => s.classList.remove('on')); render(); }));
    play.addEventListener('click', () => setPaused(!userPaused));
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; sync(); }, { threshold: 0.3 }).observe(stage);
    } else visible = true;

    stage.classList.add('pe-fresh');
    render();
    setPaused(userPaused);
    requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });
    el.__pe = { destroy() { done = true; el.innerHTML = ''; el.__pe = null; } };
    return el.__pe;
  }

  window.PandoraPhotosExplainer = { mount, duration: TOTAL };
  const auto = () => document.querySelectorAll('[data-photos-explainer]').forEach((el) => mount(el));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
