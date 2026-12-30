/* ---------- landing page: what visitors (and ad clicks) see at /planner before signing in ---------- */
// Settings come from Admin → Wedding planner → Planner landing page (via /api/planner/landing); prices from Planner plans.
// Every "start" button links to /planner/signup; "Sign in" links to /planner/login.

let LP_CFG = null;
const lpConfig = () => (LP_CFG = LP_CFG || api('/landing').catch(() => ({ plans: [], testimonials: [] })));

/* Headline versions for ads: /planner?v=budget shows the budget headline, so the page matches the ad that was tapped.
   Unknown or missing ?v= shows the main one. The version is sent with ViewContent (ad_variant) and saved with the source. */
const LP_HERO = {
  main: { h: 'Your whole wedding, planned <em>in one place.</em>', p: 'Guests, functions, budget, vendors, payments and shagun, from Roka to Vidaai. One planner the whole family can open, live on every phone.' },
  family: { h: 'Plan the wedding together, <em>the whole family on one plan.</em>', p: 'Mummy, Papa, Didi and your planner see the same guest list, budget and to-dos, live on every phone. No more forwarded Excel files.' },
  budget: { h: 'Know where every rupee goes, <em>from Roka to Vidaai.</em>', p: 'Set the budget once. Every advance, balance and vendor payment is tracked, with reminders before each one is due.' },
  guests: { h: 'Every guest, RSVP and room, <em>in one list.</em>', p: 'Families and groups, RSVPs per function, rooms, pickups and dietary notes. Know exactly who is coming and where they stay.' },
  invite: { h: 'Plan the wedding and send the invite, <em>from one app.</em>', p: 'A digital invite your guests open on WhatsApp. Their RSVPs land straight in your guest list, function by function.' },
};
const lpVariant = () => { try { const v = new URLSearchParams(location.search).get('v'); return LP_HERO[v] ? v : 'main'; } catch (e) { return 'main'; } };

/* Where the visitor came from (first touch, kept 30 days) — saved on their planner so you can see which ads bring trials. */
(function rememberSource() {
  try {
    const q = new URLSearchParams(location.search);
    // ?pack=1: show the Shaadi pack in the plan window after sign-in. ?pack=buy (the "Get the Shaadi Pack" button): open straight to its payment.
    if (q.get('pack') === '1' || q.get('pack') === 'buy') store.set('pp_pack', JSON.stringify({ t: Date.now(), buy: q.get('pack') === 'buy' }));
    const code = (q.get('code') || '').trim().toUpperCase();
    if (/^[A-Z0-9_-]{3,30}$/.test(code)) store.set('pp_code', JSON.stringify({ c: code, t: Date.now() }));
    const parts = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].map(k => q.get(k)).filter(Boolean);
    if (parts.length && LP_HERO[q.get('v')]) parts.push('v=' + q.get('v'));
    if (!parts.length && q.get('fbclid')) parts.push('facebook (fbclid)');
    if (!parts.length && q.get('gclid')) parts.push('google (gclid)');
    const old = JSON.parse(store.get('pp_src') || 'null');
    if (parts.length && !(old && Date.now() - old.t < 30 * 864e5)) store.set('pp_src', JSON.stringify({ s: parts.join(' / ').slice(0, 200), t: Date.now() }));
  } catch (e) { /* ignore */ }
})();
function lpSource() { try { const o = JSON.parse(store.get('pp_src') || 'null'); return o && Date.now() - o.t < 30 * 864e5 ? o.s : ''; } catch (e) { return ''; } }

/* Meta Pixel: /pt-track.js (loaded by the page) uses the Pixel ID from Site settings and labels every event
   "Online Wedding Planner". It sends PageView, InitiateCheckout and Purchase (Razorpay) and WhatsApp Contact by itself;
   this adds ViewContent (landing page), Lead (sign-in code requested), StartTrial (planner created). */
function track(ev, params) {
  try { if (ev === 'PageView') return; (window.ptq = window.ptq || []).push([ev, params || {}]); } catch (e) { /* tracking must never break the app */ }
}

/* ---------- page ---------- */
function hideLanding() {
  document.body.classList.remove('lp-on'); document.documentElement.classList.remove('boot-out', 'boot-lp');
  const l = $('#lp'); if (l) { const x = $('.lp-how-x', l); if (x && x.__px) x.__px.destroy(); l.innerHTML = ''; }
  if (SIGN_PAGE()) { try { history.replaceState(null, '', '/planner' + location.hash); } catch (e) { /* ignore */ } }
}

const SIGNUP = '/planner/signup';
const lpCta = (label, cls, extra) => '<a class="lp-btn ' + (cls || '') + '" href="' + SIGNUP + '" data-cta="' + esc(extra || label) + '">' + label + '</a>';
// A full-width "start now" band used between sections.
const lpBand = (title, sub, label) => '<div class="lp-band"><div><b>' + title + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div>' + lpCta(label || 'Start free trial', '', title) + '</div>';

function lpPhone(src, alt, eager) {
  return '<div class="lp-phone"><img src="/planner/lp/' + src + '.webp" alt="' + esc(alt) + '" width="300" height="649" ' + (eager ? 'fetchpriority="high"' : 'loading="lazy"') + ' decoding="async"></div>';
}

const LP_FEATURES = [
  ['guests', 'Guests & RSVP', 'Every family and every function, in one list.', ['Bring your list in at once: paste it from Excel, or import your phone contacts. A “No. of guests” column is read too', 'Add a whole family by its head (“Sharma uncle +4”), then answer the RSVP for all of them in one tap', 'Families grouped by bride’s side and groom’s side', 'RSVP per function: who’s coming to Haldi, who’s only at the Reception', 'Send your invite on WhatsApp in one tap, with each family’s own invite link, and see who still hasn’t got it', 'Ready WhatsApp messages for invites, reminders and thank-yous, sent one family after another: tap, send, next', 'Guests entered twice found and merged in one click, wrong phone numbers flagged']],
  ['functions', 'Every function', 'From Roka to Vidaai, all set up.', ['Roka, Haldi, Mehndi, Sangeet, Baraat & Milni, Pheras, Reception…', 'Starter plans for Punjabi, Marwari, Gujarati, Bengali and South Indian weddings, with their own functions, rituals and tasks; two traditions in one wedding work too', 'Rename, switch off, or add your own functions', 'Date, time and countdown for each', 'Day-of run sheet: who does what, when', 'On the day: what’s on now and what’s next, and a nudge 15 minutes before your part', 'Send each vendor just their timings, place and contact on WhatsApp']],
  ['budget', 'Budget', 'Planned, committed and paid, side by side.', ['Your total budget split into categories, ready to adjust', 'Planned vs committed vs paid, for every line', 'Warns you before a category goes over', 'What the bride’s family and the groom’s family have each paid and still have to pay']],
  ['vendors', 'Vendors & quotes', 'Three caterers, three quotes? Compare them side by side.', ['Log every quote with contact, rating and notes', 'Compare quotes for the same job and pick one', 'The chosen vendor flows straight into your budget', 'Keep photos of quotes and signed contracts with each vendor']],
  ['payments', 'Payments', 'Who got an advance, and when the rest is due.', ['Every advance and instalment with its due date', 'Overdue and due-soon alerts on the dashboard', 'What’s due in the next 60 days, week by week, with weekly totals', 'Snap the receipt or bill and keep it with the payment', 'Pay a vendor by UPI from the planner: GPay, PhonePe or Paytm opens with the amount filled in', 'Paid amounts update the budget automatically']],
  ['seating', 'Seating', 'Who sits where, without the paper napkins.', ['Set up your tables and place families on them, with a running count of free seats', 'Seat everyone in one tap: families stay together, and nobody is seated who isn’t coming', 'Guests see their own table in the wedding app', 'Print a table list for the hall']],
  ['sangeet', 'Sangeet', 'Every performance, from first rehearsal to final bow.', ['Songs, dancers and lengths, in stage order', 'Rehearsals with dates and who should be there', 'Spots a dancer in two acts back to back and suggests a better order', 'Puts the line-up on the run sheet for the DJ and the anchor']],
  ['stay', 'Stay, travel & food', 'Rooms, cars and plates, all counted.', ['Allocate families to hotel rooms; see who still needs one', 'Cars and pickups, with who travels in which', 'Plates to order per function, worked out from your guest list']],
  ['shagun', 'Shagun & len-den', 'Who gave what, remembered for you.', ['Shagun and gifts received and given, per function', 'Thank-yous still to send', 'Returns pending, so nothing gets missed']],
  ['tasks', 'Tasks & timeline', '90+ tasks, already in order.', ['A ready checklist with deadlines worked out from your wedding date', 'Only a few weeks left? Express and emergency timelines squeeze it to fit', 'Assign a task and that person gets a notification on their phone, or a 1-tap WhatsApp with the task and deadline filled in', 'Reminders before deadlines and payments are due, and when they’re overdue', 'Break a task into steps, post updates for the family, or push it back a few days']],
];

/* Line icons (24×24, stroke), used instead of emoji so the page looks the same on every phone. */
const LP_ICONS = {
  wifi: '<path d="M2 8.8a15 15 0 0 1 20 0"/><path d="M5 12.4a10 10 0 0 1 14 0"/><path d="M8.5 15.9a5 5 0 0 1 7 0"/><path d="M12 19.5h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.7A8.4 8.4 0 1 1 21 11.5z"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  ring: '<circle cx="12" cy="14" r="7"/><path d="m9 3 3 4 3-4z"/>',
};
const lpI = (name, size = 20) => '<svg class="lp-ico" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + LP_ICONS[name] + '</svg>';

/* The landing page's markup. Pure (no page access), so scripts/build-planner.mjs also runs it to put the main
   version straight into index.html: search engines and the first paint get the real page, not an empty box. */
function lpMarkup(brand, variant, year) {
  const F = LP_FEATURES;
  return (
    '<div class="lp-offerbar" hidden></div>' +
    '<header class="lp-nav"><div class="lp-w"><a class="lp-logo" href="/planner" aria-label="Pandora Wedding Planner">' + brand + '</a><span class="sp"></span><nav class="lp-links"><a href="#lp-how">How it works</a><a href="#lp-features">Features</a><a href="#lp-pricing">Pricing</a><a href="#lp-faq">FAQ</a></nav><a class="lp-link" href="/planner/login">Sign in</a>' + lpCta('Start free trial', 'sm', 'nav') + '</div></header>' +

    // HERO
    '<section class="lp-hero"><div class="lp-toran" aria-hidden="true"></div><div class="lp-w lp-hero-in"><div class="lp-hero-txt">' +
      '<p class="lp-eyebrow">Online Indian Wedding Planner</p>' +
      '<h1>' + LP_HERO[variant].h + '</h1>' +
      '<p class="lp-lead">' + LP_HERO[variant].p + '</p>' +
      '<div class="lp-ctas">' + lpCta('Start your <span data-trial-days>31</span>-day free trial →', 'big', 'hero') + '<button class="lp-btn ghost big" data-lp-demo>See a sample wedding</button></div>' +
      '<p class="lp-micro">✓ No card needed &nbsp; ✓ Free for <span data-trial-days>31</span> days &nbsp; ✓ Ready in 2 minutes</p>' +
      '<p class="lp-proof" hidden></p>' +
    '</div><div class="lp-hero-vis">' + lpPhone('dash', 'Wedding dashboard: days to go, guests, budget and payments', true) +
      '<div class="lp-float f1"><b>286</b> confirmed for Sangeet</div><div class="lp-float f2"><b>₹5.79 L</b> paid · ₹10.9 L to go</div><div class="lp-float f3">' + lpI('bell', 16) + ' 2 payments due this week</div>' +
    '</div></div>' +
    '<div class="lp-w"><div class="lp-stats"><div><b>90+</b><span>tasks with deadlines, ready</span></div><div><b>10</b><span>functions set up, Roka to Vidaai</span></div><div><b>20+</b><span>planning screens in one place</span></div><div><b>1</b><span>planner for the whole family</span></div></div></div></section>' +

    // TESTIMONIALS (right under the hero, so proof comes first; filled only when some are ticked in the admin)
    '<section class="lp-sec lp-tst" hidden><div class="lp-w"><h2 class="c">Families planning with Pandora</h2><div class="lp-g3 lp-quotes"></div></div></section>' +

    // HOW IT WORKS (animated explainer, explainer.js; mounted below once the page is in the DOM)
    '<section class="lp-sec lp-how" id="lp-how"><div class="lp-w"><p class="lp-eyebrow c">How it works</p><h2 class="c">Your wedding plan, <em>in half a minute.</em></h2><div class="lp-how-x" data-cta-href="' + SIGNUP + '"></div></div></section>' +

    // BEFORE / AFTER
    '<section class="lp-sec lp-vs"><div class="lp-w"><p class="lp-eyebrow c">Sound familiar?</p><h2 class="c">Wedding planning, <em>before and after.</em></h2><div class="lp-vsgrid">' +
      '<div class="lp-vscol bad"><h3>Without Pandora</h3><ul>' +
        '<li><b>5 WhatsApp groups, 3 Excel sheets, 1 diary.</b> The latest guest list is… somewhere.</li>' +
        '<li><b>“Beta, kitne guests final hue?”</b> Asked every evening, answered from memory.</li>' +
        '<li><b>“Caterer ko advance kitna diya tha?”</b> Receipts in one place, promises in another.</li>' +
        '<li><b>Rooms and cars on paper.</b> Someone’s Mausi still has no room on the wedding night.</li>' +
      '</ul></div>' +
      '<div class="lp-vscol good"><h3>With Pandora</h3><ul class="lp-ticks">' +
        '<li><b>One guest list</b> with RSVP for every function, always up to date</li>' +
        '<li><b>Live counts</b> everyone in the family can check on their phone</li>' +
        '<li><b>Every payment</b> with its due date, and alerts before it’s due</li>' +
        '<li><b>Rooms and cars allocated</b>, with a list of who still needs one</li>' +
      '</ul></div>' +
    '</div></div></section>' +

    // FEATURES (tabs)
    '<section class="lp-sec lp-featsec" id="lp-features"><div class="lp-w"><p class="lp-eyebrow c">Everything inside</p><h2 class="c">Built for Indian weddings, <em>not adapted to them.</em></h2>' +
      '<div class="lp-tabs" role="tablist">' + F.map((f, i) => '<button role="tab" data-ft="' + i + '"' + (i ? '' : ' aria-selected="true"') + '>' + esc(f[1]) + '</button>').join('') + '</div>' +
      '<div class="lp-feat"><div class="lp-feat-vis">' + lpPhone(F[0][0], F[0][1]) + '</div><div class="lp-feat-txt" aria-live="polite"></div></div>' +
      '<div class="lp-also"><b>Coming soon:</b> invitations and reminders sent by WhatsApp itself, with RSVP buttons that fill in your guest list</div><div class="lp-also"><b>Also inside:</b> guests’ photo IDs for hotel check-in, encrypted and deleted after the wedding · works offline at the venue · wedding-day mode with arrivals check-in · ready WhatsApp messages · phone notifications for tasks, deadlines & payments · a morning summary as the day gets close · functions and deadlines in Google Calendar or on your iPhone · import guests from Excel or phone contacts · milni list · shopping & outfits · printable family handout · import & export to Excel · activity log & restore · search everything (Ctrl+K) & undo · tick many rows and change them at once · quick add with voice, in Hindi or English · switch off the pages you don’t need</div>' +
    '</div></section>' +

    // WEDDING INVITE (connected to the invite maker)
    '<section class="lp-sec lp-inv"><div class="lp-w lp-split"><div><p class="lp-eyebrow">New · Digital wedding invite</p><h2>Send the invite, <em>and the RSVPs come back by themselves.</em></h2>' +
      '<p>Make a beautiful digital invite right inside your planner. Names, date, functions and venues are already filled in from your plan. Designing and editing it is free; you choose an invite plan when you’re ready to publish.</p><ul class="lp-ticks">' +
      '<li>Every family gets <b>its own invite link</b>, showing only the functions they’re invited to</li>' +
      '<li>Prefer a card? <b>PDF invites are included</b> in every invite plan: send the website, the PDF or both</li>' +
      '<li>Replies land in your Guest List <b>by themselves</b>: who’s coming to which function, how many, veg or non-veg</li>' +
      '<li>Blessings from guests are saved, with a thank-you message ready to send</li>' +
      '<li>Change a function’s date or venue in the planner, and the invite updates too</li></ul>' +
      '<div class="lp-bundle" data-lp-bundle hidden></div>' +
      '<div class="lp-ctas">' + lpCta('Plan & invite, free', '', 'invite') + '<a class="lp-link" href="/shaadi" target="_blank" rel="noopener">See invite designs →</a></div></div>' +
      '<div class="lp-invmock" aria-hidden="true"><div class="lp-invcard"><small>Together with their families</small><b>Aanya &amp; Rohan</b><span>request the pleasure of your company</span><div class="lp-invfn"><i>Mehendi · 12 Feb</i><i>Wedding · 14 Feb</i></div><em>Dear Sharma family</em></div>' +
        '<div class="lp-famcard lp-invfeed"><div class="lp-act"><i style="background:#1F7A74">' + lpI('check', 16) + '</i><div><b>Sharma family</b> replied: 4 coming<small>Mehendi, Wedding · veg · just now</small></div></div><div class="lp-act"><i style="background:#F2A93B">' + lpI('heart', 16) + '</i><div><b>Verma ji</b> left a blessing<small>“Bahut bahut badhai!” · 5 min ago</small></div></div><div class="lp-act"><i style="background:#552C69">' + lpI('mail', 16) + '</i><div><b>12 families</b> got their invite<small>Sent from the Guest List · today</small></div></div></div></div>' +
    '</div></section>' +

    // GUEST APP (planner-app/guestapp.js; guests open it from the published invite)
    '<section class="lp-sec" id="lp-guestapp"><div class="lp-w lp-split"><div><p class="lp-eyebrow">New · Wedding guest app</p><h2>An app for your guests, <em>with nothing to download.</em></h2>' +
      '<p>Send each family one link on WhatsApp. It opens like an app, in Hindi or English, and answers the questions you would otherwise get by phone.</p><ul class="lp-ticks">' +
      '<li><b>Only their functions</b>, with the time, dress code, directions and a calendar reminder</li>' +
      '<li>Their <b>hotel, room and pickup</b>, and the table they are seated at</li>' +
      '<li>A <b>disposable camera</b>: a few shots each per function, saved to your photo gallery</li>' +
      '<li><b>Games for the whole hall:</b> wedding bingo, a quiz about you two, live polls, song requests and bride’s side vs groom’s side</li>' +
      '<li>Guest chat, a blessings wall, your announcements, and a big-screen view for the venue</li></ul>' +
      '<p class="note"><b>Free for your first <span data-ga-free>10</span> families:</b> functions, RSVP and announcements. <span data-ga-from>Stay details, chat, games and the camera come with a guest app plan.</span> It opens from your published wedding invite.</p>' +
      '<div class="lp-ctas">' + lpCta('Start planning, free', '', 'guest app') + '</div></div>' +
      '<div style="display:grid;justify-items:center">' + lpPhone('guestapp', 'The wedding guest app on a phone: a family’s bingo board, with the camera, chat and games tabs') + '</div>' +
    '</div></section>' +

    // PHOTO GALLERY (the gallery from /photos, inside the planner)
    '<section class="lp-sec"><div class="lp-w lp-split"><div><p class="lp-eyebrow">Included · Wedding photo gallery</p><h2>All your wedding photos, <em>in one private link.</em></h2>' +
      '<p>Every planner comes with a free wedding photo gallery, right inside the app. Albums for every function, a QR code for the venue and one link to share on WhatsApp.</p><ul class="lp-ticks">' +
      '<li><b>Free to start:</b> up to <span data-photo-free-max>300</span> photos. The gallery has its own <span data-photo-free-days>30</span> free days, separate from the planner trial, and they start when you add your <b>first photo</b></li>' +
      '<li><b>Upgrade any time</b> for thousands of photos, wedding videos, guest uploads and years online</li>' +
      '<li>Guests can add their own photos (you approve them), with an optional PIN</li>' +
      '</ul>' +
      '<div class="lp-ctas">' + lpCta('Start planning, free', '', 'photos') + '<a class="lp-link" href="/photos" target="_blank" rel="noopener">See the photo gallery →</a></div></div>' +
      '<div class="lp-famcard lp-invfeed" aria-hidden="true"><div class="lp-act"><i style="background:#E0675A">' + lpI('camera', 16) + '</i><div><b>Haldi album</b>: 86 photos added<small>From the planner · just now</small></div></div><div class="lp-act"><i style="background:#1F7A74">' + lpI('check', 16) + '</i><div><b>Riya</b> added 12 photos from the Sangeet<small>Approved by Mummy · 1 h ago</small></div></div><div class="lp-act"><i style="background:#552C69">' + lpI('link', 16) + '</i><div><b>Gallery link</b> shared on WhatsApp<small>QR code printed for the venue</small></div></div></div>' +
    '</div></section>' +

    // FAMILY
    '<section class="lp-sec lp-fam"><div class="lp-w lp-split"><div><p class="lp-eyebrow">Plan together</p><h2>Mummy, Papa, Didi… <em>everyone on one plan.</em></h2>' +
      '<p>Invite your family with their email. Each person signs in on their own phone and sees the same planner, live.</p><ul class="lp-ticks">' +
      '<li><b>Can edit</b> or <b>view only</b>: you decide for each person</li><li>Keep the budget, payments or shagun private: hide any page from any one person</li><li><b>Parents mode</b>: big text, just guests, tasks and contacts, in Hindi or English</li><li>Changes show on everyone’s phone within seconds</li><li>Activity log shows who changed what, and you can restore an earlier version</li><li data-fam-count></li></ul>' +
      '<div class="lp-ctas">' + lpCta('Start planning together', '', 'family') + '</div></div>' +
      '<div class="lp-famcard" aria-hidden="true"><div class="lp-act"><i style="background:#F2A93B">M</i><div><b>Mummy</b> marked 4 guests as confirmed<small>Sangeet · just now</small></div></div><div class="lp-act"><i style="background:#1F7A74">P</i><div><b>Papa</b> added a payment of ₹50,000<small>Caterer advance · 3 min ago</small></div></div><div class="lp-act"><i style="background:#E0675A">D</i><div><b>Didi</b> finished “Book mehndi artist”<small>Tasks · 10 min ago</small></div></div><div class="lp-act"><i style="background:#552C69">A</i><div><b>You</b> invited Chacha ji as view only<small>Sharing · 1 hr ago</small></div></div></div>' +
    '</div></section>' +

    // PRICING
    '<section class="lp-sec lp-price" id="lp-pricing"><div class="lp-w"><p class="lp-eyebrow c">Simple pricing</p><h2 class="c">Try it free. <em>Pay once</em> if you love it.</h2><p class="c lp-sub">One payment covers the whole wedding: a tiny slice of the wedding budget. No subscription, no auto-renewal.</p><div class="lp-bundles" hidden><h3 class="c">Everything for the wedding, one payment</h3><div class="lp-plans two"></div><h3 class="c lp-or">Or start with the planner on its own</h3></div><div class="lp-plans lp-main"><div class="lp-empty">Loading plans…</div></div><p class="c lp-paynote"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Secure payment by Razorpay: UPI, cards, netbanking. Upgrade any time from inside the planner.</p></div></section>' +

    // FAQ
    '<section class="lp-sec" id="lp-faq"><div class="lp-w lp-narrow"><h2 class="c">Questions</h2><div class="lp-faq"></div></div></section>' +

    // FINAL CTA
    '<section class="lp-final"><div class="lp-w lp-narrow c"><h2>When is the shaadi?</h2><p>Pick the date and see how much time you have.</p>' +
      '<div class="lp-date"><input type="date" class="inp" data-lp-date aria-label="Wedding date"><div class="lp-left" data-lp-left></div></div>' +
      lpCta('Start your free trial →', 'big', 'final') + '<p class="lp-micro">No card needed · <span data-trial-days>31</span> days free · Your date carries into your planner</p></div></section>' +

    '<footer class="lp-foot"><div class="lp-w">© <span data-lp-year>' + (year || '') + '</span> Pandora Templates · <a href="/">pandoratemplates.com</a> · <a href="/planner/login">Sign in</a> · <a href="/planner-pro">For wedding planners</a> · Open the box. Everything’s ready.' +
    '<div class="lp-more">More for your wedding: <a href="/shaadi">Wedding invite maker</a> · <a href="/wedding-planner-spreadsheet">Wedding planner spreadsheet</a> · <a href="/stays">Stays for your guests</a> · <a href="/contact">Contact</a></div></div></footer>' +
    '<div class="lp-sticky">' + lpCta('Start free trial', '', 'sticky') + '</div>' +
    '<a class="lp-wa" hidden target="_blank" rel="noopener" aria-label="Chat with us on WhatsApp"><svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path fill="#fff" d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3zm0 23.7a10.7 10.7 0 0 1-5.5-1.5l-.4-.2-3.9 1 1-3.8-.2-.4A10.7 10.7 0 1 1 16 26.7zm5.9-8c-.3-.2-1.9-.9-2.2-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.8 8.8 0 0 1-4.4-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6a1.2 1.2 0 0 0-.9.4 3.6 3.6 0 0 0-1.1 2.7 6.3 6.3 0 0 0 1.3 3.3 14.3 14.3 0 0 0 5.5 4.9c2 .9 2.8.9 3.8.8a3.2 3.2 0 0 0 2.1-1.5 2.6 2.6 0 0 0 .2-1.5c-.1-.2-.3-.3-.5-.4z"/></svg></a>');
}

function landingScreen() {
  document.body.classList.add('lp-on');
  const root = $('#lp');
  const F = LP_FEATURES;
  const variant = lpVariant();
  // index.html already holds the main version (see lpMarkup); keep it rather than build it again.
  if (root.dataset.pre !== variant) root.innerHTML = lpMarkup($('.brand').innerHTML, variant, new Date().getFullYear());
  delete root.dataset.pre;
  $$('[data-lp-year]', root).forEach(e => { e.textContent = new Date().getFullYear(); });

  $$('[data-lp-demo]', root).forEach(b => b.onclick = () => startLocal());
  // Smooth scroll for the in-page links in the header.
  $$('.lp-links a', root).forEach(a => a.onclick = e => { const t = $(a.getAttribute('href'), root); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth' }); } });

  // feature tabs (auto-advance every 6 s until the visitor taps one)
  let auto = null, cur = 0;
  const showFeat = i => {
    cur = i; const f = F[i];
    $$('[data-ft]', root).forEach(b => b.setAttribute('aria-selected', String(+b.dataset.ft === i)));
    const img = $('.lp-feat-vis img', root); img.src = '/planner/lp/' + f[0] + '.webp'; img.alt = f[1];
    $('.lp-feat-txt', root).innerHTML = '<h3>' + esc(f[1]) + '</h3><p class="lp-hing">' + esc(f[2]) + '</p><ul class="lp-ticks">' + f[3].map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' +
      '<div class="lp-ctas">' + lpCta('Try ' + esc(f[1]) + ' free', '', 'feature ' + f[0]) + (i < F.length - 1 ? '<button class="lp-link" data-ft-next>Next: ' + esc(F[i + 1][1]) + ' →</button>' : '') + '</div>';
    const n = $('[data-ft-next]', root); if (n) n.onclick = () => { stopAuto(); showFeat(i + 1); };
  };
  const stopAuto = () => { clearInterval(auto); auto = null; };
  $$('[data-ft]', root).forEach(b => b.onclick = () => { stopAuto(); showFeat(+b.dataset.ft); });
  showFeat(0);
  const how = $('.lp-how-x', root);
  if (how && window.PandoraExplainer) { try { window.PandoraExplainer.mount(how); const c = $('.px-cta', how); if (c) c.dataset.cta = 'explainer'; } catch (e) { /* the explainer must never break the page */ } }
  const featSec = $('#lp-features', root);
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let started = false;
    new IntersectionObserver(es => { if (es[0].isIntersecting && !started) { started = true; auto = setInterval(() => { if (!document.body.classList.contains('lp-on')) return stopAuto(); showFeat((cur + 1) % F.length); }, 6000); } }, { threshold: 0.4 }).observe(featSec);
    featSec.addEventListener('pointerdown', stopAuto, { once: true });
  }
  // Warm the cache so feature tabs switch instantly, but only once the page has finished loading (so these
  // ten screenshots don't compete with the first screen) and not on data-saver or slow connections.
  const warm = () => {
    const net = navigator.connection || {};
    if (net.saveData || /(^|-)2g|3g/.test(net.effectiveType || '')) return;
    F.forEach(f => { const im = new Image(); im.src = '/planner/lp/' + f[0] + '.webp'; });
  };
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(warm, { timeout: 4000 }) : setTimeout(warm, 1500));
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });

  // countdown (the date is carried into the new planner)
  const di = $('[data-lp-date]', root), left = $('[data-lp-left]', root);
  const showLeft = () => {
    const v = di.value; if (!v) { left.textContent = ''; return; }
    const days = Math.ceil((new Date(v + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5);
    left.innerHTML = days < 0 ? 'That date has passed. Pick the wedding date.' : days === 0 ? '<b>It’s today!</b> Shubh vivah!' : '<b>' + days + ' days to go</b> · ' + (days < 60 ? 'tight, but the express timeline was made for this.' : days < 180 ? 'perfect time to get organised.' : 'plenty of time, if you start early.');
    try { store.set('pp_lp_date', v); } catch (e) { /* ignore */ }
  };
  di.min = new Date().toISOString().slice(0, 10); di.value = store.get('pp_lp_date') || ''; di.oninput = showLeft; showLeft();

  // sticky CTA once the hero button scrolls away
  const sticky = $('.lp-sticky', root), hero = $('.lp-hero .lp-ctas', root), fin = $('.lp-final', root);
  if ('IntersectionObserver' in window) {
    let heroGone = false, finIn = false; const upd = () => sticky.classList.toggle('on', heroGone && !finIn);
    new IntersectionObserver(es => { heroGone = !es[0].isIntersecting && es[0].boundingClientRect.top < 0; upd(); }).observe(hero);
    new IntersectionObserver(es => { finIn = es[0].isIntersecting; upd(); }).observe(fin);
  }

  lpConfig().then(c => lpFill(root, c));
  track('ViewContent', { ad_variant: lpVariant() });
}

/* Google's price data: SoftwareApplication with the free trial and the live paid plans (added once, after they load). */
function lpStructuredData(trial, paid, bundle) {
  try {
    if (document.getElementById('lp-ld')) return;
    const offers = (trial ? [{ name: trial.name, price: 0 }] : []).concat(paid.map(p => ({ name: p.name, price: Number(p.price) || 0 })));
    if (bundle && bundle.on && bundle.price) offers.push({ name: 'Planner + digital invite', price: Number(bundle.price) });
    if (!offers.length) return;
    const prices = offers.map(o => o.price);
    const s = document.createElement('script'); s.type = 'application/ld+json'; s.id = 'lp-ld';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Pandora Online Wedding Planner', url: location.origin + '/planner', applicationCategory: 'LifestyleApplication', operatingSystem: 'Web, Android, iOS (installable web app)', description: 'Plan an Indian wedding online with your family: guests and RSVPs, budget, vendors, payments, stay and shagun.', publisher: { '@type': 'Organization', name: 'Pandora Templates', url: 'https://pandoratemplates.com' }, offers: { '@type': 'AggregateOffer', priceCurrency: 'INR', lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: offers.length, offers: offers.map(o => ({ '@type': 'Offer', name: o.name, price: o.price, priceCurrency: 'INR' })) } });
    document.head.appendChild(s);
  } catch (e) { /* never break the page */ }
}
function lpFill(root, c) {
  if (!root.isConnected || !document.body.classList.contains('lp-on')) return;
  const plans = c.plans || [], trial = plans.find(p => p.isTrial), paid = plans.filter(p => !p.isTrial && p.active);
  const days = trial ? trial.durationDays : 14, tg = trial && trial.limits ? trial.limits.guests : null;
  lpStructuredData(trial, paid, c.bundle);
  $$('[data-trial-days]', root).forEach(e => { e.textContent = days; });
  $$('[data-trial-guests]', root).forEach(e => { e.textContent = tg == null ? 'unlimited' : tg; });
  const maxCol = paid.reduce((m, p) => Math.max(m, p.collaborators || 0), 0);
  const ph = c.photos || {}, photoFreeMax = Number(ph.freeMax || 300).toLocaleString('en-IN'), photoFreeDays = ph.freeDays || 30;
  const fillText = (sel, v) => Array.from(root.querySelectorAll(sel)).forEach(e => { e.textContent = v; });
  fillText('[data-photo-free-max]', photoFreeMax);
  fillText('[data-photo-free-days]', photoFreeDays);
  fillText('[data-photo-grace-free]', ph.freeGraceDays || 14);
  fillText('[data-photo-grace-paid]', ph.paidGraceDays || 31);
  const fc = $('[data-fam-count]', root);
  const trialCol = trial ? trial.collaborators || 0 : 0;
  if (fc) { if (maxCol || trialCol) fc.textContent = (trialCol ? 'The free trial includes ' + trialCol + ' family member' + (trialCol === 1 ? '' : 's') + (maxCol > trialCol ? '; paid plans up to ' + maxCol : '') : 'Paid plans include up to ' + maxCol + ' family members'); else fc.remove(); }
  const valid = p => p.durationDays % 365 === 0 ? (p.durationDays / 365) + ' year' + (p.durationDays > 365 ? 's' : '') : p.durationDays + ' days';
  $('.lp-main', root).innerHTML = (trial ? '<div class="lp-plan"><h3>' + esc(trial.name) + '</h3><div class="lp-pp">Free</div><div class="lp-pn">for ' + days + ' days · no card</div><ul class="lp-ticks">' + (trial.features || []).map(f => '<li>' + esc(f) + '</li>').join('') + '</ul><p class="lp-after">After ' + days + ' days your planner turns read-only. Nothing is deleted; pay once to keep editing.</p>' + lpCta('Start free', 'ghost wide', 'plan trial') + '</div>' : '') +
    paid.map(p => '<div class="lp-plan' + (p.badge ? ' hot' : '') + '">' + (p.badge ? '<span class="lp-badge">' + esc(p.badge) + '</span>' : '') + '<h3>' + esc(p.name) + '</h3><div class="lp-pp">' + inr(p.price) + '</div><div class="lp-pn">one-time · valid ' + valid(p) + (p.tagline ? ' · ' + esc(p.tagline) : '') + '</div><ul class="lp-ticks">' + (p.features || []).map(f => '<li>' + esc(f) + '</li>').join('') + '</ul>' + lpCta('Start free, upgrade later', (p.badge ? '' : 'ghost ') + 'wide', 'plan ' + p.planId) + '</div>').join('') ||
    '<div class="lp-empty">Plans will appear here.</div>';
  // Planner + Invite bundle (price from the admin)
  const bundle = c.bundle && c.bundle.on ? c.bundle : null;
  const fam = paid.find(p => p.planId === 'family');
  const gs = c.guestApp || {}, gf = $('[data-ga-free]', root), gp = $('[data-ga-from]', root);
  if (gf && gs.freeFamilies) gf.textContent = gs.freeFamilies;
  if (gp && gs.chatFrom && gs.gamesFrom) gp.textContent = 'Stay details and chat start at ' + inr(gs.chatFrom) + ', and games and the camera at ' + inr(gs.gamesFrom) + ', paid once for the wedding.';
  const bb = $('[data-lp-bundle]', root);
  if (bundle && bb) {
    const save = fam && c.bundle.invitePremium ? fam.price + c.bundle.invitePremium - bundle.price : 0;
    bb.innerHTML = lpI('ring', 18) + ' <b>Planner + Invite bundle: ' + inr(bundle.price) + '</b> one-time' + (save > 0 ? ' · save ' + inr(save) : '') + '. Family plan and the invite on Premium (website and PDF), together.';
    bb.hidden = false;
  }
  // Shaadi pack: Planner + Invite + Photo gallery (price and photo plan from the admin)
  const pack = c.pack && c.pack.on ? c.pack : null;
  if (pack) {
    const worth = (fam ? fam.price : 0) + (c.bundle && c.bundle.invitePremium || 0) + (pack.photoPrice || 0);
    $('.lp-bundles .lp-plans', root).insertAdjacentHTML('afterbegin', '<div class="lp-plan hot"><span class="lp-badge">Best value · all three</span><h3>Shaadi Pack: Planner + Invite + Photos</h3><div class="lp-pp">' + inr(pack.price) + '</div><div class="lp-pn">one-time' + (worth > pack.price ? ' · worth ' + inr(worth) : '') + '</div><ul class="lp-ticks"><li>Everything in ' + esc(fam ? fam.name : 'Family') + '</li><li>Wedding invite website on Premium</li><li>PDF wedding invites included</li><li>Wedding photo gallery ' + esc(pack.photoPlanName || '') + '</li><li>RSVPs land in your Guest List</li></ul><a class="lp-btn wide" href="/shaadi-pack" data-cta="plan pack">See the Shaadi Pack</a></div>');
  }
  if (bundle) {
    const save = fam && c.bundle.invitePremium ? fam.price + c.bundle.invitePremium - bundle.price : 0;
    $('.lp-bundles .lp-plans', root).insertAdjacentHTML('beforeend', '<div class="lp-plan"><span class="lp-badge">Planner + invite</span><h3>Planner + Invite</h3><div class="lp-pp">' + inr(bundle.price) + '</div><div class="lp-pn">one-time' + (save > 0 ? ' · save ' + inr(save) : '') + ' · ' + esc(fam ? fam.name : 'Family') + ' plan + digital invite Premium</div><ul class="lp-ticks"><li>Everything in ' + esc(fam ? fam.name : 'Family') + '</li><li>Wedding invite website on Premium, a link for every family</li><li>PDF wedding invites included, a PDF for every family</li><li>RSVPs and blessings land in your Guest List</li></ul>' + lpCta('Start free, upgrade later', 'ghost wide', 'plan bundle') + '</div>');
  }
  if (pack || bundle) $('.lp-bundles', root).hidden = false;
  if (c.offerText) {
    $('.lp-bundles', root).insertAdjacentHTML('beforebegin', '<div class="lp-offer">' + lpI('gift', 18) + ' ' + esc(c.offerText) + '</div>');
    const bar = $('.lp-offerbar', root); bar.innerHTML = lpI('gift', 16) + ' ' + esc(c.offerText) + ' · <a href="#lp-pricing">See plans</a>'; bar.hidden = false;
    $('a', bar).onclick = e => { e.preventDefault(); $('#lp-pricing', root).scrollIntoView({ behavior: 'smooth' }); };
  }

  // testimonials: only real ones ticked "Show on page" in the admin
  const t = c.testimonials || [];
  if (t.length) {
    const sec = $('.lp-tst', root); sec.hidden = false;
    const best = t.slice(0, 6).reduce((a, q) => (q.quote || '').length < (a.quote || '').length ? q : a, t[0]);
    const pr = $('.lp-proof', root);
    if (pr && best.quote && best.quote.length <= 140) { pr.innerHTML = '“' + esc(best.quote) + '” <b>' + esc(best.name) + '</b>' + (best.detail ? ' · ' + esc(best.detail) : ''); pr.hidden = false; }
    $('.lp-quotes', sec).innerHTML = t.slice(0, 6).map(q => '<figure class="lp-q"><div class="lp-stars" aria-hidden="true">★★★★★</div><blockquote>“' + esc(q.quote) + '”</blockquote><figcaption><b>' + esc(q.name) + '</b>' + (q.detail ? '<small>' + esc(q.detail) + '</small>' : '') + '</figcaption></figure>').join('');
  }

  // FAQ (uses the live trial and plan settings)
  const minPaid = paid.length ? Math.min.apply(null, paid.map(p => p.price)) : null;
  const faq = [
    ['Is the trial really free?', 'Yes. ' + days + ' days, every screen unlocked' + (tg != null ? ', up to ' + tg + ' guests' : '') + (trialCol ? ', and ' + trialCol + ' family member' + (trialCol === 1 ? '' : 's') + ' can plan with you' : '') + '. No card needed, just your email.'],
    ['What happens when the trial ends? Is it a subscription?', 'Your planner turns read-only; nothing is deleted, and you can still open it and export it to Excel. To keep editing, pay once' + (minPaid != null ? ' (from ' + inr(minPaid) + ')' : '') + '. It is not a subscription: nothing renews automatically.'],
    ['Can my family use it on their phones?', 'Yes. Invite them by email' + (maxCol ? ': up to ' + (trialCol || maxCol) + ' on the free trial' + (maxCol > trialCol ? ' and ' + maxCol + ' on a paid plan' : '') : '') + '. Each person signs in on their own phone, and you choose who can edit and who can only view.'],
    ['I’ve already started my guest list in Excel. Do I type it all again?', 'No. Copy the rows from your Excel or Google Sheet and paste them into Import contacts on the Guest List: names, numbers, families, cities and sides land in the right columns. You can also upload your phone’s contacts (a .vcf file), or pick them straight from your phone on Android. You check the list before anything is added, and people already on it are skipped. Import works on every plan, the free trial included.'],
    ['Will my family know what they have to do?', 'Yes. Assign a task to someone and they get a notification on their phone right away, then reminders as the deadline comes close and if it’s overdue. Payments due soon or overdue are reminded too. Everyone chooses for themselves which notifications they get. For family who aren’t on the planner, one tap opens WhatsApp with the task, deadline and priority already written.'],
    ['Do I need an app, or internet at the venue?', 'No app to download: it runs in the browser on any phone or laptop. Tap “Add to Home screen” and it opens like an app, and keeps working without internet, syncing when you’re back online.'],
    ['Can I send invites and share photos from it?', 'Yes. Design your digital invite inside the planner (editing is free; publish it on an invite plan' + (c.bundle && c.bundle.on ? ' or the Planner + Invite bundle at ' + inr(c.bundle.price) : '') + '), and RSVPs fill in your Guest List. Every invite plan and bundle includes both the invite website and PDF invites, so you can send either one. Every planner also includes a free photo gallery for up to ' + photoFreeMax + ' photos.'],
  ];
  $('.lp-faq', root).innerHTML = faq.map((f, i) => '<details' + (i ? '' : ' open') + '><summary>' + esc(f[0]) + '</summary><p>' + esc(f[1]) + '</p></details>').join('');

  // WhatsApp
  const wa = $('.lp-wa', root);
  if (c.whatsapp) { wa.href = 'https://wa.me/' + c.whatsapp.number + (c.whatsapp.message ? '?text=' + encodeURIComponent(c.whatsapp.message) : ''); wa.hidden = false; }
}
