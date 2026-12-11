/* Timeline for howto.html (needs ads.js). Times in seconds. */
const P = (n) => `url(../../public/photos/samples/${n}.webp)`;
$$('.tick').forEach((e) => (e.innerHTML = TICK));
['#qr0', '#qr2'].forEach((s) => { $(s).innerHTML = qrSvg(); $(s).firstChild.style.cssText = 'width:100%;height:100%;fill:#2b1a1c'; });

// ---------- Build the dynamic parts first (positions are measured before any animation exists) ----------
const mos = ['haldi-marigold-hand', 'mehendi-hands', 'sangeet-dance', 'pheras-hands', 'couple-walking', 'sparkler-night', 'varmala-garlands', 'dhol-drum', 'bride-namaste', 'golden-stage', 'ring-exchange', 'mehendi-artist',
  'haldi-kumkum', 'white-horse', 'baraat-lights', 'couple-throne', 'fireworks-sky', 'floral-stage', 'groom-sehra', 'mehendi-palm', 'reception-stage', 'sangeet-colour-lights', 'mandap-drapes', 'tiered-cake',
  'diya-row', 'jasmine-garlands', 'safa-turbans', 'tree-pathway', 'lanterns-string-lights', 'rose-bouquet', 'marigold-field', 'kalash-mango-leaves', 'light-canopy', 'gajra-hair', 'mithai-platter', 'palace-arches',
  'flower-rangoli', 'turmeric-pile', 'bangle-rows', 'heart-cake'];
$('#mosaic').innerHTML = mos.map((p) => `<i style="background-image:${P(p)}"></i>`).join('');

const haldi = ['haldi-marigold-hand', 'haldi-backdrop', 'haldi-kumkum', 'turmeric-basket', 'turmeric-pile', 'turmeric-roots', 'turmeric-dried', 'turmeric-bananas', 'marigold-close', 'marigold-brass-bowl', 'marigolds-rose-petals', 'yellow-marigold-hand', 'marigold-tray', 'marigold-bowl'];
$('#ptiles').innerHTML = haldi.map((p, i) => `<div class="tile pt" style="width:130px;height:130px;left:${(i % 7) * 140}px;top:${Math.floor(i / 7) * 140}px;background-image:${P(p)}"></div>`).join('');

const slot = (k) => [(k % 4) * 214, Math.floor(k / 4) * 214];
$('#atiles').innerHTML = haldi.slice(0, 8).map((p, i) => `<div class="tile at" style="width:200px;height:200px;left:${slot(i)[0]}px;top:${slot(i)[1]}px;background-image:${P(p)}">` +
  (i === 5 ? '<i id="a-sel" style="position:absolute;inset:-5px;border:5px solid #7a1424;border-radius:16px;opacity:0"></i><span class="badge" id="a-cov" style="background:#7a1424;opacity:0">★ Cover</span>' : '') + '</div>').join('');

const guests = [['sparkler-hand', 'Priya'], ['sangeet-colour-lights', 'Rohan'], ['firework-burst', 'Bua']];
$('#rtiles').innerHTML = guests.map(([p, who], i) => `<div class="tile rt" style="width:290px;height:290px;left:${i * 310}px;top:0;background-image:${P(p)}">` +
  `<i class="r-sel" style="position:absolute;inset:-5px;border:5px solid #7a1424;border-radius:16px;opacity:0"></i>` +
  `<span class="badge r-wait" style="font-size:16px">from ${who} · waiting for you</span><span class="badge r-ok" style="font-size:16px;background:#2f5d4a;opacity:0">✓ Approved</span></div>`).join('');

const hg = ['haldi-marigold-hand', 'haldi-kumkum', 'turmeric-basket', 'haldi-backdrop', 'marigold-close', 'yellow-marigold-hand', 'turmeric-pile', 'marigolds-rose-petals', 'marigold-tray', 'turmeric-roots', 'marigold-brass-bowl', 'turmeric-bananas'];
const sg = ['sangeet-dance', 'dhol-drum', 'sangeet-colour-lights', 'sangeet-garlands', 'sangeet-tree-lights', 'sparkler-trails', 'ghungroo-feet', 'sangeet-snacks', 'fairy-lights', 'hanging-drum', 'musician-dolls', 'umbrella-lights'];
$('#pg1').innerHTML = hg.map((p) => `<i style="background-image:${P(p)}"></i>`).join('');
$('#pg2').innerHTML = sg.map((p) => `<i style="background-image:${P(p)}"></i>`).join('');
$('#pt-h').style.cssText = 'background:#7a1424;color:#fff;border-color:#7a1424';

// Dropdown sits under the "Into album" select.
{
  const s = $('#sel').getBoundingClientRect(), pane = $('#P-photos').getBoundingClientRect();
  $('#dd').style.left = s.left - pane.left + 'px';
  $('#dd').style.top = s.bottom - pane.top + 4 + 'px';
}
const ofan = ['haldi-marigold-hand', 'couple-walking', 'sangeet-dance'];
$('#ofan').innerHTML = ofan.map((p, i) => `<div class="polaroid of" style="width:280px;height:340px;left:${820 + (i - 1) * 230}px;top:${150 + Math.abs(i - 1) * 30}px;z-index:${i === 1 ? 2 : 1}"><i style="background-image:${P(p)}"></i></div>`).join('');

// ---------- Measure ----------
const SR0 = $('.stage').getBoundingClientRect();
const C = (el, dx = 0, dy = 0) => {
  const r = (typeof el === 'string' ? $(el) : el).getBoundingClientRect();
  return [Math.round(r.left - SR0.left + r.width / 2 + dx), Math.round(r.top - SR0.top + r.height / 2 + dy)];
};
const tabOf = (pane, i) => $$(`${pane} .dtabs span`)[i];
const at = $$('#atiles .tile');
const pt = {
  names: C('#f-names', -120), email: C('#f-email', -120), create: C('#f-create'), sel: C('#sel'), dd0: C('#dd0'), drop: C('#drop'),
  arr: C('#b-arr'), a5: C(at[5]), a0: C(at[0]), cover: C('#b-cover'), save: C('#b-save'), tabShare: C(tabOf('#P-arr', 2)),
  copy: C('#b-copy'), wa: C('#b-wa'), qr: C('#b-qr'), pin: C('#f-pin'), savePin: C('#b-pin'), tabSet: C(tabOf('#P-share', 3)),
  box: C('#c-box'), saveSet: C('#b-set'), tabPhotos: C(tabOf('#P-set', 0)), all: C('#b-all'), appr: C('#b-appr'),
  // phone
  dots: C('#pdots'), open: C('#p-open'), ptS: C('#pt-s'), pg2: C($('#pg2').firstElementChild), lbx: C('#lb-x'), dl: C('#p-dl'), add: C('#p-add'),
  gname: C('#g-name'), gsend: C('#g-send'), gchoose: C($('#g-send').previousElementSibling),
};
const slotPx = (k) => [slot(k)[0], slot(k)[1]];

// ---------- Helpers ----------
const cur = { pts: [[0, [1500, 900]]] };
function go(t, p, dur = 0.5) { const last = cur.pts[cur.pts.length - 1][1]; cur.pts.push([t - dur, last], [t, p]); }
function ripple(t, p, phone = false) {
  const r = document.createElement('div');
  r.className = 'rip';
  r.style.left = p[0] + 'px'; r.style.top = p[1] + 'px';
  if (phone) r.style.background = 'rgba(255,255,255,.45)';
  $('.stage').appendChild(r);
  tl(r, [[t, { opacity: 0, transform: 'scale(.3)' }], [t + 0.05, { opacity: 1 }], [t + 0.45, { opacity: 0, transform: 'scale(1.5)' }]]);
  sfx(t, 'tap', 0.7);
}
function press(t, sel, k = 0.93, base = '') { tl(sel, [[t, { transform: `${base} scale(1)` }], [t + 0.1, { transform: `${base} scale(${k})` }], [t + 0.25, { transform: `${base} scale(1)` }]]); }
function click(t, p, sel) { ripple(t, p); if (sel) press(t, sel); }
function toast(t, sel, d = 1.8) {
  tl(sel, [[t, { opacity: 0, transform: 'translateX(-50%) translateY(20px)' }], [t + 0.25, { opacity: 1, transform: 'translateX(-50%)' }], [t + d, { opacity: 1, transform: 'translateX(-50%)' }], [t + d + 0.3, { opacity: 0, transform: 'translateX(-50%)' }]]);
  sfx(t, 'pop', 0.5, 1.1);
}
function show(sel, windows, fade = 0.25) { // windows: [[a, b], …]
  const f = [];
  for (const [a, b] of windows) { if (a <= 0) f.push([0, { opacity: 1 }]); else f.push([a - fade, { opacity: 0 }], [a, { opacity: 1 }]); if (b) f.push([b - fade, { opacity: 1 }], [b, { opacity: 0 }]); }
  tl(sel, f);
}
function typeTaps(t0, text, cps) { [...text].forEach((ch, i) => ch !== ' ' && sfx(t0 + (i + 1) / cps, 'tap', 0.28, 0.9 + ((i * 7) % 5) * 0.05)); }

// ---------- Intro (0 – 6) ----------
show('#intro', [[0, 6.0]]);
tl('#mosaic', [[0, { transform: 'translateY(0) scale(1.05)' }], [6, { transform: 'translateY(-120px) scale(1)' }, 'linear']]);
tl('#i1', [[0, { transform: 'scale(1.04)' }], [1.5, { transform: 'none' }]]);
inn('#i0', 0.1, 'translateY(-20px)'); inn('#i2', 0.9); stagger('#i3 span', 1.6, 0.12, 'translateY(30px) scale(.9)', 0.4);
sfx(0.05, 'sparkle', 0.35); $$('#i3 span').forEach((_, i) => sfx(1.65 + i * 0.12, 'pop', 0.35, 0.9 + i * 0.06));
say(0.4, 'Here’s how to share every wedding photo in one link, with Pandora. It takes about a minute.');

// ---------- Frame: browser, step tracker, left column ----------
const STEPS = [[6.0, 17.0], [17.0, 29.0], [29.0, 38.9], [38.9, 49.0], [49.0, 61.2], [61.2, 74.0]];
tl('#br', [[5.6, { opacity: 0, transform: 'translateY(60px) scale(.97)' }], [6.3, { opacity: 1, transform: 'none' }], [60.9, { opacity: 1, transform: 'none' }], [61.5, { opacity: 0, transform: 'translateX(80px)' }]]);
show('#strip', [[6.2, 74.0]], 0.4);
$$('#strip > div').forEach((d, k) => {
  const [a, b] = STEPS[k];
  tl(d.querySelector('i'), [[a, { opacity: 0 }], [a + 0.3, { opacity: 1 }], [b, { opacity: 1 }], [b + 0.3, { opacity: 0 }]]);
  tl(d.querySelector('span'), [[a, { color: '#6f5a58' }], [a + 0.3, { color: '#ffffff' }], [b, { color: '#ffffff' }], [b + 0.3, { color: '#6f5a58' }]]);
  tl(d, [[a, { transform: 'scale(1)' }], [a + 0.15, { transform: 'scale(1.06)' }], [a + 0.35, { transform: 'scale(1)' }]]);
});
STEPS.forEach(([a, b], k) => {
  show(`#L${k + 1}`, [[a, b]], 0.3);
  inn(`#L${k + 1} .schip`, a + 0.05, 'translateX(-30px)');
  inn(`#L${k + 1} .stitle`, a + 0.15, 'translateX(-30px)');
  sfx(a - 0.2, 'whoosh', 0.45);
});

// ---------- Step 1 · Create (6 – 17) ----------
const b1 = $$('#L1 .bul'), b2 = $$('#L2 .bul'), b3 = $$('#L3 .bul'), b4 = $$('#L4 .bul'), b5 = $$('#L5 .bul'), b6 = $$('#L6 .bul');
inn(b1[0], 6.6); inn(b1[1], 7.4); inn(b1[2], 10.8); inn('#L1 .tip', 12.4);
show('#P-land', [[6.0, 11.65]], 0.2); show('#P-photos', [[11.65, 29.0]], 0.3);
tl('#url1', [[11.5, { opacity: 1 }], [11.65, { opacity: 0 }]]); tl('#url2', [[11.5, { opacity: 0 }], [11.65, { opacity: 1 }]]);
go(7.3, pt.names, 0.6); click(7.35, pt.names);
typing('#f-names', 'Aanya & Kabir', 7.5, 12); typeTaps(7.5, 'Aanya & Kabir', 12);
go(8.95, pt.email); click(9.0, pt.email);
typing('#f-email', 'aanya@example.com', 9.15, 14); typeTaps(9.15, 'aanya@example.com', 14);
go(10.95, pt.create); click(11.0, pt.create, '#f-create');
toast(11.9, '#t-created', 2.6); sfx(11.95, 'chime', 0.5);
go(13.0, [1500, 640], 0.8);
say(6.4, 'Go to pandora templates dot com, slash photos. Type your names and email, then tap Create my gallery.');
say(12.9, 'Your private dashboard opens, and its link is emailed to you.');

// ---------- Step 2 · Add photos (17 – 29) ----------
inn(b2[0], 17.3); inn(b2[1], 19.0); inn(b2[2], 24.2); inn('#L2 .tip', 25.6);
go(17.8, pt.sel, 0.6); click(17.85, pt.sel);
tl('#dd', [[17.9, { opacity: 0, transform: 'translateY(-10px)' }], [18.05, { opacity: 1, transform: 'none' }], [18.6, { opacity: 1 }], [18.7, { opacity: 0 }]]);
go(18.5, pt.dd0, 0.4); click(18.55, pt.dd0);
// Files from "the computer": appear at the right edge, picked up and dropped on the drop zone.
const fileStart = [1860, 760];
go(19.35, fileStart, 0.6);
cur.pts.push([20.5, pt.drop]);
const fpos = (p) => `translate(${p[0] - 70}px,${p[1] - 70}px)`;
tl('#files', [[19.0, { opacity: 0, transform: fpos([1990, 760]) }], [19.3, { opacity: 1, transform: fpos(fileStart) }], [19.4, { transform: fpos(fileStart) }],
  [20.5, { opacity: 1, transform: fpos(pt.drop) }], [20.75, { opacity: 0, transform: fpos(pt.drop) + ' scale(.5)' }]]);
sfx(19.4, 'swish', 0.4); sfx(20.55, 'thud', 0.5);
tl('#drop', [[20.2, { background: '#fffaf8', borderColor: '#d9bdb5' }], [20.4, { background: '#f4e0e0', borderColor: '#7a1424' }], [20.9, { background: '#f4e0e0', borderColor: '#7a1424' }], [21.2, { background: '#fffaf8', borderColor: '#d9bdb5' }]]);
tl('#drop-t', [[20.55, { opacity: 1 }], [20.7, { opacity: 0 }], [23.4, { opacity: 0 }], [23.7, { opacity: 1 }]]);
tl('#prog', [[20.6, { opacity: 0 }], [20.8, { opacity: 1 }], [23.3, { opacity: 1 }], [23.6, { opacity: 0 }]]);
tl('#upbar', [[20.8, { transform: 'scaleX(0)' }], [23.2, { transform: 'scaleX(1)' }, 'cubic-bezier(.3,0,.3,1)']]);
counter('#upn', 0, 120, 20.8, 23.2); counter('#n0', 0, 120, 20.8, 23.2);
tl('#empty', [[20.9, { opacity: 1 }], [21.1, { opacity: 0 }]]);
$$('#ptiles .pt').forEach((e, i) => { inn(e, 21.0 + i * 0.15, 'scale(.6)', 0.35); sfx(21.1 + i * 0.15, 'pop', 0.28, 0.9 + i * 0.03); });
toast(23.4, '#t-up', 2.0); sfx(23.45, 'chime', 0.45);
[96, 210, 388, 164].forEach((n, i) => counter('#n' + (i + 1), 0, n, 24.6 + i * 0.5, 25.6 + i * 0.5));
[0, 1, 2, 3].forEach((i) => { tl($$('#pchips span')[i + 1], [[24.6 + i * 0.5, { transform: 'scale(1)' }], [24.75 + i * 0.5, { transform: 'scale(1.12)' }], [25.0 + i * 0.5, { transform: 'scale(1)' }]]); sfx(25.6 + i * 0.5, 'pop', 0.4, 1 + i * 0.08); });
go(24.4, C($$('#pchips span')[2], 0, 40), 0.7);
say(17.3, 'In the Photos tab, pick an album under Into album, like Haldi{hˈʌldiː}. Then choose your photos and videos, or drop them in.');
say(24.3, 'Do the same for Mehendi{mˈɛhəndiː}, Sangeet{sˈʌŋɡiːt}, Wedding and Reception.');

// ---------- Step 3 · Arrange (29 – 38.9) ----------
show('#P-arr', [[29.0, 38.9]], 0.3);
inn(b3[0], 29.4); inn(b3[1], 30.8); inn(b3[2], 33.0);
go(29.95, pt.arr, 0.7); click(30.0, pt.arr, '#b-arr');
tl('#tb1', [[30.1, { opacity: 1 }], [30.25, { opacity: 0 }]]); tl('#tb2', [[30.1, { opacity: 0 }], [30.3, { opacity: 1 }]]);
go(30.75, pt.a5, 0.45); sfx(30.8, 'tap', 0.5);
cur.pts.push([32.0, pt.a0]);
// Tile 5 is dragged to the first place; tiles 0–4 move one place on.
const newSlot = (i) => (i < 5 ? i + 1 : i === 5 ? 0 : i);
at.forEach((e, i) => {
  const [x0, y0] = slotPx(i), [x1, y1] = slotPx(newSlot(i)), d = `translate(${x1 - x0}px,${y1 - y0}px)`;
  if (i === 5) {
    e.style.zIndex = 5;
    tl(e, [[30.8, { transform: 'none', boxShadow: '0 0 0 rgba(0,0,0,0)' }], [30.95, { transform: 'scale(1.08)', boxShadow: '0 30px 50px -10px rgba(0,0,0,.5)' }],
      [32.0, { transform: `${d} scale(1.08)`, boxShadow: '0 30px 50px -10px rgba(0,0,0,.5)' }], [32.2, { transform: d, boxShadow: '0 0 0 rgba(0,0,0,0)' }]]);
  } else if (newSlot(i) !== i) tl(e, [[31.3 + (4 - i) * 0.05, { transform: 'none' }], [31.8 + (4 - i) * 0.05, { transform: d }]]);
});
sfx(30.9, 'swish', 0.35); sfx(32.1, 'thud', 0.4, 1.2);
go(33.1, pt.a0, 0.5); click(33.15, pt.a0);
tl('#a-sel', [[33.2, { opacity: 0 }], [33.3, { opacity: 1 }], [34.6, { opacity: 1 }], [34.75, { opacity: 0 }]]);
tl('#sel1', [[33.25, { opacity: 0, transform: 'translateY(30px)' }], [33.5, { opacity: 1, transform: 'none' }], [34.6, { opacity: 1, transform: 'none' }], [34.8, { opacity: 0, transform: 'translateY(30px)' }]]);
go(34.25, pt.cover, 0.6); click(34.3, pt.cover, '#b-cover');
tl('#a-cov', [[34.4, { opacity: 0, transform: 'scale(.5)' }], [34.6, { opacity: 1, transform: 'none' }, 'cubic-bezier(.3,1.6,.5,1)']]); sfx(34.45, 'pop', 0.5);
go(35.45, pt.save, 0.6); click(35.5, pt.save, '#b-save');
toast(35.7, '#t-order', 1.8); sfx(35.75, 'chime', 0.45);
say(29.3, 'To change the order, open an album and choose Arrange. Drag photos where you want them.');
say(34.3, 'Set a cover, and save the order.');

// ---------- Step 4 · Share (38.9 – 49) ----------
go(38.6, pt.tabShare, 0.8); ripple(38.65, pt.tabShare);
show('#P-share', [[38.9, 52.55]], 0.25);
inn(b4[0], 39.0); inn(b4[1], 40.4); inn(b4[2], 43.8);
go(40.45, pt.copy, 0.7); click(40.5, pt.copy, '#b-copy'); toast(40.7, '#t-copy', 1.3);
go(41.95, pt.wa, 0.6); click(42.0, pt.wa, '#b-wa');
go(43.95, pt.qr, 0.7); click(44.0, pt.qr, '#b-qr');
tl('#qrcard', [[44.15, { opacity: 0, transform: `translate(${pt.qr[0] - 170}px,${pt.qr[1] - 150}px) scale(.3)` }],
  [44.7, { opacity: 1, transform: 'translate(1430px,500px) rotate(4deg)' }, 'cubic-bezier(.3,1.3,.5,1)'], [48.3, { opacity: 1, transform: 'translate(1430px,500px) rotate(4deg)' }], [48.7, { opacity: 0, transform: 'translate(1430px,560px) rotate(4deg)' }]]);
sfx(44.2, 'shutter', 0.55); sfx(44.6, 'thud', 0.5);
go(45.5, [1300, 470], 0.9);
say(39.0, 'Open the Share tab. Copy your link, or send it straight to the family on WhatsApp.');
say(44.0, 'Download the QR card, and print it for the reception tables.');

// ---------- Step 5 · Privacy & guest photos (49 – 61.2) ----------
inn(b5[0], 49.3); inn(b5[1], 52.3); inn(b5[2], 56.2); inn('#L5 .tip', 57.0);
go(49.65, pt.pin, 0.8); click(49.7, pt.pin);
tl('#pin-ph', [[49.8, { opacity: 1 }], [49.85, { opacity: 0 }]]);
const pinTxt = document.createElement('span'); pinTxt.id = 'pin-t'; pinTxt.style.position = 'absolute'; $('#f-pin').appendChild(pinTxt);
typing('#pin-t', '2512', 49.9, 8); typeTaps(49.9, '2512', 8);
go(50.75, pt.savePin, 0.5); click(50.8, pt.savePin, '#b-pin');
tl('#pin-off', [[50.9, { opacity: 1 }], [51.0, { opacity: 0 }]]); tl('#pin-on', [[50.9, { opacity: 0 }], [51.05, { opacity: 1 }]]);
toast(51.0, '#t-pin', 1.2); sfx(51.05, 'chime', 0.4, 1.1);
go(52.3, pt.tabSet, 0.8); ripple(52.35, pt.tabSet);
show('#P-set', [[52.55, 56.25]], 0.25);
go(53.65, pt.box, 0.7); click(53.7, pt.box);
tl('#c-on', [[53.75, { opacity: 0, transform: 'scale(.4)' }], [53.9, { opacity: 1, transform: 'none' }, 'cubic-bezier(.3,1.6,.5,1)']]);
go(54.55, pt.saveSet, 0.5); click(54.6, pt.saveSet, '#b-set'); toast(54.8, '#t-set', 0.9);
go(55.95, pt.tabPhotos, 0.7); ripple(56.0, pt.tabPhotos);
show('#P-rev', [[56.25, 61.4]], 0.25);
stagger('#rtiles .rt', 56.3, 0.1, 'scale(.85)', 0.4);
go(57.25, pt.all, 0.8); click(57.3, pt.all);
tl('.r-sel', [[57.35, { opacity: 0 }], [57.5, { opacity: 1 }], [58.7, { opacity: 1 }], [58.85, { opacity: 0 }]]);
tl('#sel2', [[57.4, { opacity: 0, transform: 'translateY(30px)' }], [57.65, { opacity: 1, transform: 'none' }], [58.75, { opacity: 1, transform: 'none' }], [58.95, { opacity: 0, transform: 'translateY(30px)' }]]);
go(58.45, pt.appr, 0.6); click(58.5, pt.appr, '#b-appr');
$$('.r-wait').forEach((e, i) => tl(e, [[58.6 + i * 0.1, { opacity: 1 }], [58.7 + i * 0.1, { opacity: 0 }]]));
$$('.r-ok').forEach((e, i) => { tl(e, [[58.6 + i * 0.1, { opacity: 0, transform: 'scale(.5)' }], [58.8 + i * 0.1, { opacity: 1, transform: 'none' }, 'cubic-bezier(.3,1.6,.5,1)']]); sfx(58.65 + i * 0.1, 'pop', 0.4, 1 + i * 0.1); });
toast(58.9, '#t-appr', 1.4); sfx(58.95, 'chime', 0.5);
go(60.2, [1500, 900], 1.0);
say(49.3, 'To keep it private, type a PIN, and save it.');
say(52.3, 'In Settings, tick Guests can add their photos.');
say(56.1, 'Their photos wait for you. Select them, and tap Approve.');

// Cursor path and visibility
tl('#cur', cur.pts.sort((a, b) => a[0] - b[0]).map(([t, p]) => [t, { transform: `translate(${p[0] - 4}px,${p[1] - 4}px)` }]));
tl('#cw', [[6.5, { opacity: 0 }], [6.8, { opacity: 1 }], [60.7, { opacity: 1 }], [61.0, { opacity: 0 }]]);

// ---------- Step 6 · What guests see (61.2 – 74) ----------
inn(b6[0], 61.5); inn(b6[1], 65.4); inn(b6[2], 69.8);
tl('#ph', [[61.2, { opacity: 0 }], [61.8, { opacity: 1 }], [73.7, { opacity: 1 }], [74.1, { opacity: 0 }]]);
sfx(61.5, 'thud', 0.45);
show('#S-pin', [[61.4, 63.45]], 0.2);
$$('#pdots b').forEach((e, i) => { tl(e, [[62.1 + i * 0.2, { opacity: 0, transform: 'scale(0)' }], [62.25 + i * 0.2, { opacity: 1, transform: 'none' }, 'cubic-bezier(.3,1.6,.5,1)']]); sfx(62.1 + i * 0.2, 'tap', 0.5, 1 + i * 0.05); });
sfx(63.0, 'chime', 0.4, 1.2);
show('#S-cover', [[63.45, 64.75]], 0.25);
ripple(64.3, pt.open, true); press(64.3, '#p-open', 0.95, 'translateX(-50%)');
tl('#S-gal', [[64.55, { opacity: 0 }], [64.8, { opacity: 1 }], [66.75, { opacity: 1 }], [66.95, { opacity: 0 }], [68.95, { opacity: 0 }], [69.2, { opacity: 1 }]]);
ripple(65.5, pt.ptS, true);
tl('#pt-h', [[65.5, { background: '#7a1424', color: '#ffffff' }], [65.65, { background: '#ffffff', color: '#6f5a58' }]]);
tl('#pt-s', [[65.5, { background: '#ffffff', color: '#6f5a58' }], [65.65, { background: '#7a1424', color: '#ffffff' }]]);
tl('#pg1', [[65.6, { opacity: 1 }], [65.85, { opacity: 0 }]]); tl('#pg2', [[65.6, { opacity: 0 }], [65.85, { opacity: 1 }]]);
ripple(66.55, pt.pg2, true);
show('#S-lb', [[66.95, 69.15]], 0.25);
tl('#lb1', [[67.9, { opacity: 1, transform: 'none' }], [68.2, { opacity: 0, transform: 'translateX(-120px)' }]]);
tl('#lb2', [[67.9, { opacity: 0, transform: 'translateX(120px)' }], [68.2, { opacity: 1, transform: 'none' }]]); sfx(67.9, 'swish', 0.4);
ripple(68.85, pt.lbx, true);
ripple(69.9, pt.dl, true); press(69.9, '#p-dl', 0.94); toast(70.05, '#t-dl', 1.2);
ripple(71.05, pt.add, true); press(71.05, '#p-add', 0.95, 'translateX(-50%)');
tl('#S-add', [[71.15, { opacity: 0, transform: 'translateY(560px)' }], [71.55, { opacity: 1, transform: 'none' }]]); sfx(71.2, 'swish', 0.4, 0.8);
typing('#g-name', 'Priya', 71.75, 10); typeTaps(71.75, 'Priya', 10);
ripple(72.45, pt.gchoose, true); tl('#g-n', [[72.55, { opacity: 0 }], [72.7, { opacity: 1 }]]);
ripple(73.05, pt.gsend, true); press(73.05, '#g-send', 0.95);
tl('#g-thanks', [[73.2, { opacity: 0, transform: 'translateY(10px)' }], [73.4, { opacity: 1, transform: 'none' }]]); sfx(73.25, 'chime', 0.45);
say(61.3, 'Guests just open the link, or scan the QR card. No app, no sign-up. If you set a PIN, they type it once.');
say(67.8, 'Then they browse each album, see photos full screen, download whole albums, and add their own photos.');

// ---------- Outro (74 – 82) ----------
show('#outro', [[74.0, null]], 0.4);
$$('#ofan .of').forEach((e, i) => { const r = (i - 1) * 8; tl(e, [[74.0, { opacity: 0, transform: `translateY(120px) rotate(${r * 2}deg) scale(.8)` }], [74.7 + i * 0.08, { opacity: 1, transform: `rotate(${r}deg)` }]]); });
inn('#o1', 74.3); inn('#o2', 74.6);
tl('#o3', [[74.9, { opacity: 0, transform: 'translateX(-50%) scale(.7)' }], [75.3, { opacity: 1, transform: 'translateX(-50%) scale(1.06)' }], [75.5, { opacity: 1, transform: 'translateX(-50%) scale(1)' }]]);
inn('#o4', 75.2);
sfx(73.8, 'whoosh', 0.7); sfx(74.55, 'thud', 0.5); sfx(74.6, 'sparkle', 0.4); sfx(75.15, 'pop', 0.55, 0.9);
say(74.3, 'Start free, and upgrade any time from the Plan tab. Make your gallery now, at pandora templates dot com, slash photos.');
