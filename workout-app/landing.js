/* ---------- the page people see before signing in (/workout) ---------- */
/* Headline versions for ads: /workout?v=home shows the home-workout headline (unknown or no v: main).
   pt-track.js sends the version with every Pixel event as ad_variant. Keep in step with the README table. */
const LP_HERO = {
 "main": {
  "h": "A little every day.<br><span>Results all year.</span>",
  "p": "A plan for every day, a coach that counts with you, streaks and gifts that make you want to show up, and friends who notice when you don’t."
 },
 "home": {
  "h": "Get fit at home.<br><span>No gym, no equipment.</span>",
  "p": "Follow-along workouts for every day of the challenge, sized to your level. Press play in your living room and the app counts with you."
 },
 "family": {
  "h": "Work out together.<br><span>The whole family, one plan.</span>",
  "p": "One yearly plan covers you and up to 7 family members or friends. Everyone sees each other's ticks, and nobody wants to break the streak."
 },
 "streak": {
  "h": "Never miss a day.<br><span>Streaks, gifts and a buddy.</span>",
  "p": "Daily reminders, streak freezes, gifts at every milestone and a buddy who notices when you skip. Built to keep you showing up."
 },
 "beginner": {
  "h": "New to workouts?<br><span>Start with 10 minutes a day.</span>",
  "p": "Beginner challenges start gentle and grow with you. Every move has an easier version, and \"too hard\" makes the next workouts lighter."
 },
 "shaadi": {
  "h": "Shaadi coming up?<br><span>Get outfit-ready at home.</span>",
  "p": "Shaadi Fit is a wedding countdown plan: toned arms and back for the outfit, cardio for the sangeet and yoga for calm on the big day. No gym, no equipment."
 },
 "festive": {
  "h": "Fit for the festive season.<br><span>Garba, bhangra and 21 days.</span>",
  "p": "Navratri Dance Cardio and Diwali Glow 21: short full-body circuits and dance moves you do at home, sized to your level, with streaks and gifts to keep you going."
 }
};
const lpVariant = () => { try { const v = new URLSearchParams(location.search).get('v') || sessionStorage.getItem('wk_v'); return v && Object.prototype.hasOwnProperty.call(LP_HERO, v) ? v : 'main'; } catch (e) { return 'main'; } };
/* Drawn icons for the landing page (stroke icons, 24×24, coloured by the text around them). */
const LPI = {
 flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 .8 1.4 1.5 2 2.5 2C11 8 11 5 12 3z"/>',
 check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.7 2.7L16 10"/>',
 house: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>',
 walk: '<circle cx="13" cy="4.5" r="2"/><path d="M10 21l2.5-6.5L10 12l1-5 4 3h3"/><path d="M10.5 12L7 14v3"/><path d="M12.5 14.5L15 17v4"/>',
 run: '<circle cx="15" cy="4.5" r="2"/><path d="M6 21l3.5-5 3 1.5 1-5.5-4-2-3.5 3"/><path d="M13.5 12l3 2.5H20"/>',
 lotus: '<path d="M12 20c-4 0-8-2-9-5 3-1 6 0 9 5zM12 20c4 0 8-2 9-5-3-1-6 0-9 5zM12 20c-2.2-3-2.2-8.5 0-12.5 2.2 4 2.2 9.5 0 12.5z"/>',
 target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
 heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
 diya: '<path d="M3 13h18a9 5 0 0 1-18 0z"/><path d="M12 3c1.5 2 2 3.3 2 4.5a2 2 0 0 1-4 0C10 6.3 10.5 5 12 3z"/>',
 dumbbell: '<path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
 drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
 moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4 6.5 6.5 0 0 0 20 14.5z"/>',
 gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1-3-5-4-5-1.5S10 8 12 8zM12 8c1-3 5-4 5-1.5S14 8 12 8z"/>',
 sparkle: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 15l.7 1.8 1.8.7-1.8.7L19 20l-.7-1.8-1.8-.7 1.8-.7z"/>',
 lost: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
 down: '<path d="M3 7l6 6 4-4 8 8"/><path d="M21 11v6h-6"/>',
 up: '<path d="M3 17l6-6 4 4 8-8"/><path d="M21 13V7h-6"/>',
 hidden: '<path d="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a16 16 0 0 1-2.4 3M6.6 6.6C4.4 8 3 12 3 12s4 6 9 6a9 9 0 0 0 4.4-1.1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
 tired: '<rect x="2" y="7" width="17" height="10" rx="2"/><path d="M22 11v2M6 10v4"/>',
 level: '<circle cx="12" cy="12" r="9"/><path d="M12 16V8M8.5 11.5L12 8l3.5 3.5"/>',
 medal: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
 palette: '<path d="M12 3a9 9 0 0 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="14.5" cy="7" r="1"/>',
 trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0V4zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M10 17h4v4"/>',
 clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
 music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
};
const lpi = (n) => `<svg class="lpi" viewBox="0 0 24 24" aria-hidden="true">${LPI[n] || LPI.sparkle}</svg>`;
const LP_PROG_ICON = { home: 'house', walk: 'walk', c25k: 'run', yoga: 'lotus', core: 'target', hiit: 'zap', shaadi: 'heart', diwali: 'diya', navratri: 'music' };
let LANDING = null;
function showLanding() {
  const lp = $('#lp');
  // index.html already holds the main version (scripts/build-workout.mjs runs landingHtml); keep it rather than build it again.
  if (lp.dataset.pre !== lpVariant()) lp.innerHTML = landingHtml();
  delete lp.dataset.pre;
  animateFigures(); lpBind(); applyMode();
  try { (window.ptq = window.ptq || []).push(['ViewContent']); } catch (e) { /* tracking never breaks the page */ }
  api('plans').then((d) => { LANDING = d; lpFill(); }).catch(() => {});
}
/* Google's price data (SoftwareApplication with the live plans), added once the plans have loaded. */
function lpStructuredData(d) {
  try {
    if (document.getElementById('lp-ld')) return;
    const prices = d.plans.map((p) => Number(p.price) || 0);
    const s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'lp-ld';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Pandora Workout', url: location.origin + '/workout', applicationCategory: 'HealthApplication', operatingSystem: 'Web, Android, iOS (installable web app)', description: '9 to 100-day workout challenges with a daily plan, guided workouts, streaks, gifts and friends.', publisher: { '@type': 'Organization', name: 'Pandora Templates', url: 'https://pandoratemplates.com' }, offers: { '@type': 'AggregateOffer', priceCurrency: 'INR', lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length, offers: d.plans.map((p) => ({ '@type': 'Offer', name: p.name, price: Number(p.price) || 0, priceCurrency: 'INR' })) } });
    document.head.appendChild(s);
  } catch (e) { /* never break the page */ }
}
/* The start button fixed to the bottom on phones: after the first screen, hidden over the closing section and footer. */
let LP_STICKY = null;
function lpSticky() {
  const b = $('#lp-sticky'); if (!b || LP_STICKY === b) return; LP_STICKY = b;
  const seen = new Set();
  const tick = () => b.classList.toggle('on', window.scrollY > window.innerHeight * 0.8 && !seen.size && document.body.contains(b));
  try { const io = new IntersectionObserver((es) => { es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); tick(); }); $$('#lp [data-pt-final], #lp .lp-foot').forEach((e) => io.observe(e)); } catch (e) { /* old browsers: always allowed */ }
  window.addEventListener('scroll', tick, { passive: true }); tick();
}
function lpBind() {
  lpSticky();
  $$('#lp [data-go]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); gate(b.dataset.go); }));
  $$('#lp .lp-faq button').forEach((b) => (b.onclick = () => b.parentElement.classList.toggle('open')));
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }), { threshold: 0.15 }) : null;
  // Anything already on the first screen shows at once (no fade), so the hero never opens faint; the rest fades in on scroll.
  const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('#lp').classList.add('lp-js');
  $$('#lp .rv').forEach((el) => (io && !still && el.getBoundingClientRect().top > innerHeight ? io.observe(el) : el.classList.add('in', 'now')));
}
const lpPrice = (n) => '₹' + Number(n).toLocaleString('en-IN');
function lpFill() {
  const d = LANDING; if (!d) return;
  const paid = d.plans.filter((p) => !p.isFree), free = d.plans.find((p) => p.isFree);
  const el = $('#lp-plans');
  if (el) el.innerHTML = `<div class="lp-plan"><b>Free challenge</b><div class="lp-pr">₹0</div><p>${d.freeDays} days, one challenge</p><ul>${((free && free.features) || ['Any challenge, including festival specials', 'Workout player, streaks and gifts', 'Join friends’ groups']).map((f) => `<li>${esc(f)}</li>`).join('')}</ul><button class="btn ghost big" data-go="signup">Start free</button></div>` +
    paid.map((p) => `<div class="lp-plan ${p.badge ? 'best' : ''}">${p.badge ? `<span class="bdg">${esc(p.badge)}</span>` : ''}<b>${esc(p.name)}</b><div class="lp-pr">${lpPrice(p.price)}<small>/year</small></div><p>${esc(p.tagline || '')} · about ${lpPrice(Math.round(p.price / 12))} a month${p.seats ? `, or ${lpPrice(Math.round(p.price / (p.seats + 1) / 12))} a person` : ''}</p><ul>${p.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul><button class="btn big" data-go="signup">Start free, upgrade later</button></div>`).join('');
  const mb = $('#lp-mb'), tiers = d.moneyBack ? d.moneyBack.tiers.filter((t) => t.months > 0).sort((a, b) => a.days - b.days) : [];
  if (mb) { mb.innerHTML = tiers.map((t) => `<div class="lp-tier"><b>${t.days}</b><span>days logged</span><em>${t.months} free months</em></div>`).join(''); if (!tiers.length) mb.closest('.lp-mbox').hidden = true; }
  const gifts = $('#lp-gifts'); if (gifts && d.milestones.length) gifts.innerHTML = d.milestones.slice(0, 6).map((m) => `<div class="lp-gift"><span>${lpi(m.kind === 'streak' ? 'flame' : 'check')} ${m.days}</span><b>${esc(m.title)}</b><small>${esc(m.note || '')}</small></div>`).join('');
  $$('#lp [data-free]').forEach((x) => (x.textContent = d.freeDays));
  if (d.offerText) { const o = $('#lp-offer'); if (o) { o.textContent = d.offerText; o.hidden = false; } }
  if (d.friendOff && store.get('wk_ref')) { const o = $('#lp-offer'); if (o) { o.textContent = `Your friend’s link: ${lpPrice(d.friendOff)} off any plan`; o.hidden = false; } }
  if (d.whatsapp) { const w = $('#lp-wa'); if (w) { w.href = `https://wa.me/${d.whatsapp.number}?text=${encodeURIComponent(d.whatsapp.message)}`; w.hidden = false; } }
  // Real reviews from the admin (Content → Reviews); the section stays hidden when there are none.
  const rv = $('#lp-reviews');
  if (rv && d.reviews && d.reviews.length) { rv.innerHTML = `<h2 class="c">People keeping their streaks</h2><div class="lp-rv-grid">${d.reviews.map((r) => `<figure class="lp-rv"><blockquote>“${esc(r.quote)}”</blockquote><figcaption><b>${esc(r.name)}</b>${r.detail ? `<span>${esc(r.detail)}</span>` : ''}</figcaption></figure>`).join('')}</div>`; rv.hidden = false;
    const best = d.reviews.filter((r) => r.quote.length <= 140).sort((a, b) => a.quote.length - b.quote.length)[0], pf = $('#lp-proof');
    if (best && pf) { pf.innerHTML = `“${esc(best.quote)}” <b>${esc(best.name)}</b>${best.detail ? ` · ${esc(best.detail)}` : ''}`; pf.hidden = false; }
  }
  lpStructuredData(d);
  lpBind();
}
function landingHtml() {
  const prog = PROGRAM_IDS.map((id) => { const p = PROGRAMS[id]; return `<div class="lp-prog rv" style="--pc:${p.color}"><span class="e">${lpi(LP_PROG_ICON[id] || 'dumbbell')}</span><b>${esc(p.name)}</b><small>${esc(p.level)} · ${esc(p.gear)}</small><p>${esc(p.blurb)}</p></div>`; }).join('');
  const heat = Array.from({ length: 26 * 7 }, (_, i) => { const r = Math.sin(i * 12.9898) * 43758.5453 % 1; const v = Math.abs(r); return `<i class="${i > 150 ? (v > 0.2 ? 'c' : 'b') : v > 0.55 ? 'c' : v > 0.35 ? 'b' : v > 0.2 ? 'a' : ''}"></i>`; }).join('');
  return `<header class="lp-nav"><a href="/workout" class="lp-brand"><span class="g-logo">${LOGO}</span><b>Pandora <span>Workout</span></b></a><span class="sp"></span><button class="iconbtn lp-mode" type="button" aria-label="Light or dark"></button><a href="#" class="lp-in" data-go="login">Sign in</a><a href="#" class="btn sm" data-go="signup">Start free</a></header>
  <section class="lp-hero"><div class="lp-hero-t"><p class="lp-eye">9 to 100-day workout challenges · made for India · works offline</p>
    <h1>${LP_HERO[lpVariant()].h}</h1>
    <p class="lp-sub">${LP_HERO[lpVariant()].p}</p>
    <p class="lp-offer" id="lp-offer" hidden></p>
    <div class="lp-cta"><a href="#" class="btn big" data-go="signup"><span>Start your <b data-free>14</b>-day challenge free</span></a><a href="#lp-how" class="btn ghost big">See how it works</a></div>
    <div class="lp-trust"><span>✓ No card needed</span><span>✓ No equipment to start</span><span>✓ Install it like an app</span></div>
    <p class="lp-proof" id="lp-proof" hidden></p></div>
    <div class="lp-phone rv"><div class="lp-screen">
      <div class="lp-mini-top"><b>Day 12 of 30</b><span class="flame hot"><span class="f">${lpi('flame')}</span>12</span></div>
      <div class="lp-mini-card">${figureSvg('squat')}<div><small>Build phase</small><b>Full body · 18 min</b><div class="lp-mini-bar"><i></i></div></div></div>
      <div class="lp-mini-cps">${['dumbbell', 'drop', 'moon', 'walk', 'lotus'].map((n, i) => `<span class="${i < 3 ? 'on' : ''}">${lpi(n)}</span>`).join('')}</div>
      <div class="lp-mini-q"><span>✓</span> Drink 8 glasses of water <em>+15</em></div><div class="lp-mini-q"><span>✓</span> Log a meal <em>+15</em></div><div class="lp-mini-q off"><span></span> Write one line about today <em>+15</em></div>
      <div class="lp-mini-chest">${lpi('gift')} <b>1 quest to open today’s chest</b></div>
      <div class="lp-mini-week">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => `<span><small>${d}</small><i class="${i < 4 ? 'c' : i === 4 ? 't' : ''}">${i < 4 ? '✓' : ''}</i></span>`).join('')}</div>
      <div class="lp-toast">${lpi('sparkle')} <b>Riya</b> cheered you on</div></div></div></section>

  <section class="lp-reviews" id="lp-reviews" hidden></section>
  <section class="lp-sec lp-pain" id="lp-how"><h2 class="rv">Most challenges don’t fail on day 1.<br><span>They fade out by week 2.</span></h2>
    <div class="lp-grid4">${[['lost', 'You don’t know what to do today, so you skip it', 'The app shows today’s workout, sized for your level and phase.'], ['down', 'You can’t see progress, so motivation drops', 'Streaks, levels, tests and a year heatmap show every win.'], ['hidden', 'Nobody notices when you stop', 'Your group sees your tick. Your buddy nudges you.'], ['tired', 'One missed day becomes a missed week', 'Streak freezes and comeback mode get you back on track.']].map(([e, a, b]) => `<div class="lp-card rv"><span class="e">${lpi(e)}</span><b>${a}</b><p>${b}</p></div>`).join('')}</div></section>

  <section class="lp-sec"><p class="lp-eye c">Pick one. Switch any time.</p><h2 class="c rv">Nine challenges, a plan for every single day</h2><p class="lp-lead c">Choose 9 to 100 days, from Couch to 5K to Navratri dance cardio and a Shaadi Fit wedding countdown. The plan grows through four phases (Foundation, Build, Strengthen, Peak) with recovery days and test days built in.</p><div class="lp-progs">${prog}</div></section>

  <section class="lp-sec lp-split"><div class="rv"><p class="lp-eye">Your coach, in your pocket</p><h2>Press play. Just follow along.</h2><p class="lp-lead">Every move is animated, timed and counted. Beeps for the last 3 seconds, a voice that tells you what’s next, rest timers, and “too easy / too hard” that tunes the next workout to you.</p>
    <ul class="lp-ticks"><li>40+ moves with form tips and easier/harder swaps</li><li>Intervals for HIIT and Couch to 5K run/walks</li><li>Screen stays on; works with no internet</li><li>Did the gym instead? Log any activity in a tap</li></ul></div>
    <div class="lp-player rv"><div class="lp-pl-fig">${figureSvg('jacks')}</div><b>Jumping jacks</b><div class="lp-pl-t">0:24</div><small>Next: Squats · 12 reps</small><div class="lp-pl-ctl"><span>⏮</span><span class="m">⏸</span><span>⏭</span></div></div></section>

  <section class="lp-sec lp-game"><p class="lp-eye c">Built to be a little addictive</p><h2 class="c rv">Show up, and the app shows up for you</h2>
    <div class="lp-grid3">${[['flame', 'Streaks with freezes', 'Complete days stack up. Miss one? Use a freeze you earned and keep your streak.'], ['level', '20 levels', 'Every workout, glass of water and good night’s sleep earns XP. From Fresh Start to GOAT.'], ['target', 'Daily quests & a chest', 'Three small quests a day. Finish them all to open a chest of bonus XP.'], ['medal', '26 badges', 'Early bird, perfect week, record breaker, centurion… collect them all.'], ['up', 'Tests that prove it', 'Test on day 1, retest a third and two-thirds in. See the % you improved.'], ['palette', 'Themes to unlock', 'Ocean, Rose and Gold themes open up as you level up.']].map(([e, a, b]) => `<div class="lp-card rv"><span class="e">${lpi(e)}</span><b>${a}</b><p>${b}</p></div>`).join('')}</div></section>

  <section class="lp-sec lp-split rev"><div class="rv"><p class="lp-eye">Better together</p><h2>One plan for the whole family. Plus the office gang.</h2><p class="lp-lead">One person buys, and up to 7 friends or family use it free, each with their own challenge and streak.</p>
    <ul class="lp-ticks"><li><b>Groups:</b> do the same challenge from the same day, or just log together. Weekly XP leaderboard, cheers and nudges.</li><li><b>Random buddy:</b> get matched with another member for accountability. First names only; swap WhatsApp after a week if you both want.</li><li><b>Invite on WhatsApp</b> with one link.</li></ul></div>
    <div class="lp-board rv"><b>${lpi('trophy')} Sharma Fit Squad · this week</b>${[['1', 'Papa', 12, 'check', 860], ['2', 'Riya', 9, 'check', 790], ['3', 'You', 12, 'dumbbell', 760], ['4', 'Mummy', 5, 'clock', 410]].map(([m, n, s, t, x]) => `<div class="lp-brow"><span>${m}</span><b>${n}</b><small>${lpi('flame')} ${s} · ${lpi(t)}</small><em>${x}</em></div>`).join('')}<div class="lp-brow msg">${lpi('arrow')} Riya nudged Mummy: “Let’s do it together tomorrow”</div></div></section>

  <section class="lp-sec lp-gifts"><p class="lp-eye c">Rewards that are actually worth something</p><h2 class="c rv">Hit milestones. Unlock gifts.</h2><div class="lp-giftrow" id="lp-gifts"></div>
    <div class="lp-mbox rv"><div><p class="lp-eye">Free months for showing up</p><h2>Show up all year, get months free.</h2><p>On a yearly plan, log your days and we add free months to your plan. Only days logged on the day (or the next day) count.</p></div><div class="lp-tiers" id="lp-mb"></div></div></section>

  <section class="lp-sec lp-split"><div class="rv"><p class="lp-eye">For the long run</p><h2>Not just 30 days. Your whole fitness story.</h2><p class="lp-lead">Finish one challenge, start the next. Track weight, measurements, meals (with everyday Indian foods), private progress photos and long-term goals, all in one place, for years.</p>
    <ul class="lp-ticks"><li>Year heatmap and lifetime totals</li><li>Goals like “70 kg by March” or “100 workouts”</li><li>Before/after photo slider, private to you</li><li>Bought our Excel tracker? Import it in a tap</li></ul></div>
    <div class="lp-heat rv"><b>Your year</b><div class="heat">${heat}</div><div class="lp-heat-s"><span><b>214</b> workouts</span><span><b>96 h</b> moved</span><span><b>41</b> best streak</span></div></div></section>

  <section class="lp-sec" id="lp-pricing"><p class="lp-eye c">Simple yearly price. No auto-renew.</p><h2 class="c rv">Start free. Keep going all year.</h2><div class="lp-plans" id="lp-plans"><div class="lp-plan"><b>Loading prices…</b></div></div></section>

  <section class="lp-sec lp-faqs"><h2 class="c">Questions</h2>${[['Do I need a gym or equipment?', 'No. Most challenges need nothing but you. Couch to 5K needs running shoes; yoga, a mat or towel.'], ['I’m a complete beginner. Is this for me?', 'Yes. Start with Walking or Beginner Home Workout. Every move has an easier version, and “too hard” makes the next workouts lighter.'], ['How does sharing with family work?', 'Buy a plan and add people by email from the app: 3 on Basic, 7 on Pro. They sign in with their own email and get everything free for the year.'], ['How do I get free months?', 'On a yearly plan, the days you log on the day (or by the next day) are counted. Reach the target in your year and claim your free months; once we check your log, they are added to your plan.'], ['Does it work without internet?', 'Yes. After the first visit, install it to your home screen. Workouts and logging work offline and sync when you’re back online.'], ['Is my data private?', 'Your log and photos are private to you. Friends in a group only see your first name, streak, level and today’s tick.'], ['Is this medical advice?', 'No. It’s a planning and tracking app. Check with your doctor before starting a new exercise plan, and stop if anything hurts.']].map(([q, a]) => `<div class="lp-faq"><button>${q}<span>+</span></button><p>${a}</p></div>`).join('')}</section>

  <section class="lp-final" data-pt-final><h2>Your streak starts today.</h2><p>Pick a challenge, press play. We’ll handle the rest.</p><a href="#" class="btn big" data-go="signup"><span>Start <b data-free>14</b> days free</span></a></section>
  <div class="lp-sticky" id="lp-sticky"><a href="#" class="btn big" data-go="signup"><span>Start your <b data-free>14</b>-day challenge free</span></a></div>
  <footer class="lp-foot"><span>© Pandora Templates</span><a href="/">pandoratemplates.com</a><a href="/workout-challenge-tracker">Excel tracker</a><a href="/planner">Wedding planner</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a><a href="/refund">Refunds</a><a href="/contact">Contact</a><a id="lp-wa" target="_blank" rel="noopener" hidden>WhatsApp us</a></footer>`;
}
