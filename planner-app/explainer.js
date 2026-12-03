/* ===== "How it works" explainer: a ~28s looping motion graphic for the planner landing page =====
   Self-contained: needs explainer.css. Mount with PandoraExplainer.mount(el, { ctaHref, ctaText }),
   or put <div data-pandora-explainer data-cta-href="/planner/signup"></div> on the page (auto-mounts).
   Wide 16:9 stage on laptops, ~88vh vertical stage on phones (switches on the container's width, not the viewport). */
(function () {
  'use strict';
  // Seconds per scene: hook, checklist, budget, RSVP, together.
  const DUR = [4, 6, 6, 6, 6];
  const START = DUR.reduce((a, d, i) => (a.push(i ? a[i - 1] + DUR[i - 1] : 0), a), []);
  const TOTAL = DUR.reduce((a, b) => a + b, 0);
  const LABELS = ['Intro', 'Checklist', 'Budget', 'Guests', 'Together'];

  const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
  const FMT = { inr, int: (n) => String(Math.round(n)), pct: (n) => Math.round(n) + '%' };
  // A number that counts up while its scene plays: driven by the same clock as everything else, so it pauses too.
  const num = (from, to, at, dur, fmt) =>
    `<span class="px-num" data-from="${from}" data-to="${to}" data-at="${at}" data-dur="${dur}" data-fmt="${fmt}">${FMT[fmt](to)}</span>`;

  const LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="3" y="12" width="34" height="25" rx="5" fill="#FBF5EA"/><rect x="3" y="12" width="34" height="8" rx="3" fill="#F2A93B"/><rect x="17.5" y="12" width="5" height="25" fill="#E0675A"/><path d="M20 12c-3-7-11-5-8 0 2 2 6 1 8 0zm0 0c3-7 11-5 8 0-2 2-6 1-8 0z" fill="none" stroke="#F2A93B" stroke-width="2.2" stroke-linejoin="round"/><text x="10" y="32" font-family="DM Serif Display,Georgia,serif" font-size="13" fill="#3B1F4A">P</text></svg>';
  const TICK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path pathLength="1" d="M2.5 6.4l2.3 2.3 4.7-5"/></svg>';
  const CURSOR = '<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M1 1l13 11h-6.5l-3.8 6.5z"/></svg>';

  const cap = (step, title, text, extra = '') =>
    `<div class="px-cap"><span class="px-step">${step}</span><h3>${title}</h3><p>${text}</p>${extra}</div>`;
  const win = (title, body, right = '') =>
    `<div class="px-win"><div class="px-bar"><i></i><i></i><i></i><b>${title}</b><span>${right}</span></div><div class="px-body">${body}</div></div>`;

  function scenes(o) {
    // 0 — Hook: the mess of notes, chats and sheets folds into one place.
    const chaos = [
      ['px-note', 'Book caterer??', -1.1, -1, '-8deg', 0],
      ['px-chat', 'Mummy: guest list kab bhejoge? 😅', 1, -1.15, '5deg', 0.12],
      ['px-sheet', '<b>budget_final_v7.xlsx</b><i></i><i></i><i></i>', -1, 0.9, '6deg', 0.24],
      ['px-chat px-chat2', 'Who is calling the decorator?', 1.1, 0.75, '-4deg', 0.36],
      ['px-note px-note2', 'RSVP count = ??', 0.05, -1.75, '3deg', 0.3],
    ]
      .map(([c, t, x, y, r, d]) => `<div class="px-chaos ${c}" style="--x:${x};--y:${y};--r:${r};--d:${d}s">${t}</div>`)
      .join('');
    const pills = ['Checklist', 'Budget', 'Guests & RSVP', 'Together']
      .map((p, i) => `<span style="--d:${2.5 + i * 0.15}s">${p}</span>`)
      .join('');
    const s0 =
      cap('How it works', 'Your whole wedding, <em>one calm place.</em>', 'No more scattered notes, chats and spreadsheets. Pandora keeps every plan in one place you share.') +
      `<div class="px-vis px-hook">${chaos}<div class="px-brand">${LOGO}<div><b>Pandora</b><small>Wedding Planner</small></div></div><div class="px-pills">${pills}</div></div>`;

    // 1 — Checklist
    const tasks = [
      ['Book the venue', '9 months before', 'pre'],
      ['Shortlist photographers', '6 months before', 0.9],
      ['Send save-the-dates', '4 months before', 1.6],
      ['Finalise mehendi artist', '3 months before', 2.3],
      ['Order wedding cards', '2 months before', null],
    ]
      .map(([t, w, d]) => {
        const cls = d === null ? '' : d === 'pre' ? ' done pre' : ' done';
        return `<li class="px-task${cls}" style="--d:${typeof d === 'number' ? d : 0}s"><span class="px-chk">${TICK}</span><span class="px-t">${t}</span><small>${w}</small></li>`;
      })
      .join('');
    const s1 =
      cap('Step 1 of 4', 'Know what to do, <em>and when.</em>', 'A month-by-month checklist that tells you what’s next. Tick things off as you go.') +
      `<div class="px-vis">${win('Checklist', `<div class="px-row px-head"><div class="px-ring"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16"/><circle class="px-arc" cx="20" cy="20" r="16" pathLength="100"/></svg>${num(40, 68, 0.6, 2.2, 'pct')}</div><div><b>On track</b><small>Tasks done</small></div><span class="px-chip px-gold">74 days to go</span></div><ul class="px-list">${tasks}</ul>`, 'Riya & Rohan')}</div>`;

    // 2 — Budget (plan vs spent: 13.4L planned, 12.6L spent → 80k under)
    const cats = [
      ['Venue', 500000, 550000, 0.5],
      ['Catering', 420000, 440000, 0.8],
      ['Décor', 210000, 200000, 1.1],
      ['Photography', 130000, 150000, 1.4],
    ]
      .map(([n, spent, plan, d]) => {
        const over = spent > plan;
        const pct = Math.min(100, (spent / plan) * 100).toFixed(1);
        return `<div class="px-cat${over ? ' over' : ''}" style="--d:${d}s;--w:${pct}%"><div class="px-row"><b>${n}</b>${over ? `<span class="px-flag">+${inr(spent - plan)}</span>` : ''}<span class="px-sp"></span><small>${num(0, spent, d, 1.4, 'inr')} <i>/ ${inr(plan)}</i></small></div><div class="px-track"><span></span></div></div>`;
      })
      .join('');
    const s2 =
      cap('Step 2 of 4', 'Every rupee, <em>accounted for.</em>', 'Set a budget per category and log what you spend. You’ll know if you’re over before it hurts.') +
      `<div class="px-vis">${win('Budget', `<div class="px-row px-tiles"><div class="px-tile"><small>Planned</small><b>${inr(1340000)}</b></div><div class="px-tile px-plum"><small>Spent so far</small><b>${num(0, 1260000, 0.5, 2.4, 'inr')}</b></div></div><div class="px-cats">${cats}</div><div class="px-row"><span class="px-chip px-teal px-popd" style="--d:3.2s">✓ ${inr(80000)} under plan</span></div>`)}</div>`;

    // 3 — Guests & RSVP
    const guests = [
      ['SF', 'Sharma family', 'Bride’s side · 4', 0.9],
      ['KU', 'Kapoor uncle', 'Groom’s side · 2', 1.5],
      ['NA', 'Neha & Arjun', 'Friends · 2', 2.1],
      ['GJ', 'Gupta ji', 'Groom’s side · 3', null],
      ['DS', 'Dadi’s sisters', 'Bride’s side · 5', 2.7],
    ]
      .map(([ini, n, s, d]) => {
        const pill =
          d === null
            ? '<span class="px-pill"><i class="pend">Pending</i></span>'
            : `<span class="px-pill flip" style="--d:${d}s"><i class="pend">Pending</i><i class="yes">Attending</i></span>`;
        return `<li class="px-guest"><span class="px-av">${ini}</span><div><b>${n}</b><small>${s}</small></div>${pill}</li>`;
      })
      .join('');
    const s3 =
      cap('Step 3 of 4', 'RSVPs that <em>count themselves.</em>', 'Send one invite link on WhatsApp. Replies land in your guest list and the head-count updates live.') +
      `<div class="px-vis">${win('Guests & RSVP', `<div class="px-row px-stats"><div><b class="px-c-teal">${num(148, 212, 0.9, 2.2, 'int')}</b><small>Attending</small></div><div><b class="px-c-gold">${num(95, 31, 0.9, 2.2, 'int')}</b><small>Pending</small></div><div><b class="px-c-coral">17</b><small>Declined</small></div></div><ul class="px-list px-guests">${guests}</ul><div class="px-toast" style="--d:2.3s">💬 Neha replied: “We’ll be there! 🎉”</div>`, '<span class="px-chip px-teal px-popd" style="--d:.2s">Invite link sent ✓</span>')}</div>`;

    // 4 — Together + call to action
    const people = [
      ['Me', 'var(--plum)'],
      ['R', 'var(--teal)'],
      ['Ma', 'var(--coral)'],
      ['Di', 'var(--marigold)'],
    ]
      .map(([n, c], i) => `<span class="px-av px-popd" style="--d:${0.3 + i * 0.25}s;background:${c}">${n}</span>`)
      .join('');
    const s4 =
      cap('Step 4 of 4', 'Plan it <em>together.</em>', 'Invite your partner and family. Everyone sees the same plan, live, on their own phone.',
        `<a class="px-cta" href="${o.ctaHref}">${o.ctaText} →</a>`) +
      `<div class="px-vis">${win('Mehendi night', `<div class="px-row px-team"><div class="px-avs">${people}</div><small class="px-fade" style="--d:1.3s">4 people planning</small></div><ul class="px-list px-shared"><li><span class="px-chk on">${TICK}</span><span class="px-t">Book dhol players</span></li><li class="px-edit"><span class="px-chk"></span><span class="px-t">Make the dance playlist <span class="px-add">+ Punjabi set</span></span><span class="px-cursor">${CURSOR}<b>Rohan</b></span></li><li><span class="px-chk"></span><span class="px-t">Mehendi cones for 40 guests</span></li></ul><div class="px-comment"><span class="px-av" style="background:var(--coral)">Ma</span><p>Add Sharma uncle’s family too 🙏</p></div>`, '<span class="px-live">● Live</span>')}</div>`;

    return [s0, s1, s2, s3, s4];
  }

  function mount(el, opts = {}) {
    if (!el || el.__px) return;
    const o = {
      ctaHref: opts.ctaHref || el.dataset.ctaHref || '/planner/signup',
      ctaText: opts.ctaText || el.dataset.ctaText || 'Start planning free',
    };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    el.classList.add('px-wrap');
    el.innerHTML =
      `<div class="px" role="region" aria-roledescription="animation" aria-label="How Pandora Wedding Planner works">` +
      `<div class="px-toran" aria-hidden="true"></div>` +
      scenes(o).map((s, i) => `<section class="px-scene px-s${i}" aria-hidden="true">${s}</section>`).join('') +
      `<div class="px-ctl"><div class="px-segs">${LABELS.map((l, i) => `<button type="button" aria-label="Show ${l}"><span></span></button>`).join('')}</div>` +
      `<button type="button" class="px-play" aria-label="Pause"></button></div></div>`;

    const stage = el.firstElementChild;
    const sc = [...stage.querySelectorAll('.px-scene')];
    const segs = [...stage.querySelectorAll('.px-segs button')];
    const fills = segs.map((b) => b.firstElementChild);
    const nums = sc.map((s) => [...s.querySelectorAll('.px-num')]);
    const play = stage.querySelector('.px-play');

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
    function setPaused(p) {
      userPaused = p;
      stage.classList.toggle('px-paused', !playing());
      play.setAttribute('aria-label', p ? 'Play' : 'Pause');
      play.classList.toggle('is-paused', p);
    }
    function sync() { stage.classList.toggle('px-paused', !playing()); }

    segs.forEach((b, i) => b.addEventListener('click', () => { t = START[i] + 0.001; cur = -1; sc.forEach((s) => s.classList.remove('on')); render(); }));
    play.addEventListener('click', () => setPaused(!userPaused));
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; sync(); }, { threshold: 0.3 }).observe(stage);
    } else visible = true;

    setPaused(userPaused);
    render();
    requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });
    el.__px = { destroy() { done = true; el.innerHTML = ''; el.__px = null; } };
    return el.__px;
  }

  window.PandoraExplainer = { mount, duration: TOTAL };
  const auto = () => document.querySelectorAll('[data-pandora-explainer]').forEach((el) => mount(el));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
