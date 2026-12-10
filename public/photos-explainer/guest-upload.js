/* ===== Guest uploads explainer: QR at the venue → guest scans → uploads → couple approves → everyone sees =====
   Self-contained: needs guest-upload.css (same folder). Mount with PandoraGuestUpload.mount(el, { ctaHref, ctaText }),
   or put <div data-guest-upload data-cta-href="/photos#start"></div> on the page (auto-mounts).
   Wide 16:9 stage on laptops, ~88vh vertical stage on phones (switches on the container's width).
   mount(el, { record: true }) turns off the clock and returns { seek(t) } so a script can render it frame by frame. */
(function () {
  'use strict';
  // Seconds per scene: venue, scan, upload, approve, everyone, finale.
  const DUR = [5, 5, 7, 6, 6, 4.5];
  const START = DUR.reduce((a, d, i) => (a.push(i ? a[i - 1] + DUR[i - 1] : 0), a), []);
  const TOTAL = DUR.reduce((a, b) => a + b, 0);
  const LABELS = ['Venue', 'Scan', 'Upload', 'Approve', 'Everyone', 'Start'];

  const FMT = { int: (n) => Math.round(n).toLocaleString('en-IN') };
  const num = (from, to, at, dur) =>
    `<span class="gu-num" data-from="${from}" data-to="${to}" data-at="${at}" data-dur="${dur}">${FMT.int(to)}</span>`;

  // Stand-in photos: warm gradients with a soft light. PRIYA = the three photos the guest sends, used in every scene.
  const GRADS = [['#e8a317', '#c9503c'], ['#7a1424', '#b8456a'], ['#2f5d4a', '#9dbb8f'], ['#f0c98a', '#d98c5f'], ['#8a3b2f', '#e8b54a'], ['#b8456a', '#f0c98a'], ['#c9503c', '#7a1424'], ['#e8b54a', '#2f5d4a'], ['#5b2a6e', '#e07a8a'], ['#d98c5f', '#f6dcb0']];
  const PRIYA = [8, 3, 6];
  const ph = (i, cls = '', style = '', inner = '') => {
    const [a, b] = GRADS[i % GRADS.length];
    return `<i class="gu-ph ${cls}" style="--a:${a};--b:${b};--lx:${(i * 29) % 70 + 15}%;--ly:${(i * 41) % 55 + 15}%;${style}">${inner}</i>`;
  };
  const CURSOR = '<svg viewBox="0 0 16 20" aria-hidden="true"><path d="M1 1l13 11h-6.5l-3.8 6.5z"/></svg>';
  const CHECK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.4l2.3 2.3 4.7-5"/></svg>';

  // A QR-looking code (decorative). Returns the path data in a 21×21 grid.
  function qrPath() {
    const n = 21;
    let seed = 11, d = '';
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const inFinder = (x, y) => (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rnd() > 0.52) d += `M${x} ${y}h1v1h-1z`;
    for (const [x, y] of [[0, 0], [14, 0], [0, 14]]) d += `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`;
    return d;
  }
  const QR = qrPath();
  const qrSvg = (cls) => `<svg class="${cls}" viewBox="-1 -1 23 23" aria-hidden="true"><path fill-rule="evenodd" d="${QR}"/></svg>`;

  // The reception hall, drawn once per use (ids are prefixed so two copies can share a page).
  function venue(id) {
    const beads = (x1, y1, x2, y2, c, w = 12, gap = 15) =>
      `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="0 ${gap}"/>`;
    const strands = Array.from({ length: 12 }, (_, i) => {
      const x = 398 + i * 30, len = [150, 210, 120, 190, 240, 170, 170, 240, 190, 120, 210, 150][i];
      return beads(x, 150 + Math.abs(5.5 - i) * 6, x, 150 + len, i % 2 ? '#f2a33a' : '#e8732a', 11, 14);
    }).join('');
    const lights = [[40, 0.9], [95, 1.1], [150, 0.8]]
      .map(([y, k], j) => {
        const d = `M-20 ${y}Q400 ${y + 120 * k} 800 ${y + 10}T1620 ${y}`;
        return `<path d="${d}" fill="none" stroke="#2a1212" stroke-width="2"/><path class="gu-bulbs" d="${d}" fill="none" stroke="#ffd98a" stroke-width="9" stroke-linecap="round" stroke-dasharray="0 46" stroke-dashoffset="${j * 15}"/><path class="gu-bulbs gu-tw" d="${d}" fill="none" stroke="#fff3c9" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 92" stroke-dashoffset="${j * 15 + 23}"/>`;
      })
      .join('');
    const table = (x, y, s, guests) => {
      const g = guests
        .map(([dx, c, h]) => `<g transform="translate(${dx} 0)"><path d="M-26 0q0-46 26-46t26 46z" fill="${c}"/><circle cy="${-58 - h}" r="15" fill="#2b1418"/><path d="M-15 ${-62 - h}q15-16 30 0" fill="#1a0b0e"/></g>`)
        .join('');
      return `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-150" y="-95" width="26" height="70" rx="10" fill="#c99a52"/><rect x="124" y="-95" width="26" height="70" rx="10" fill="#c99a52"/>` +
        `<g transform="translate(0 -18)">${g}</g>` +
        `<ellipse cy="58" rx="150" ry="16" fill="#000" opacity=".28"/><path d="M-138 0L-148 56H148L138 0z" fill="#efe0d2"/><ellipse rx="140" ry="26" fill="#fff8f0"/>` +
        `<rect x="-6" y="-58" width="12" height="44" rx="5" fill="#d9a441"/><circle cy="-66" r="20" fill="#e8732a"/><circle cx="-16" cy="-56" r="12" fill="#f2a33a"/><circle cx="16" cy="-56" r="12" fill="#b8456a"/><circle cx="0" cy="-80" r="10" fill="#f6c76b"/></g>`;
    };
    return `<svg viewBox="0 0 1600 900" aria-hidden="true"><defs>
<linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e0a16"/><stop offset=".5" stop-color="#4e1626"/><stop offset=".56" stop-color="#5a2218"/><stop offset="1" stop-color="#1d0d0a"/></linearGradient>
<linearGradient id="${id}d" x1="0" x2="1"><stop offset="0" stop-color="#f6e3d3" stop-opacity="0"/><stop offset=".5" stop-color="#f6e3d3" stop-opacity=".16"/><stop offset="1" stop-color="#f6e3d3" stop-opacity="0"/></linearGradient>
<radialGradient id="${id}s" cx=".5" cy=".45" r=".55"><stop offset="0" stop-color="#ffcf7a" stop-opacity=".6"/><stop offset="1" stop-color="#ffcf7a" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}q" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffe3a0" stop-opacity=".55"/><stop offset="1" stop-color="#ffe3a0" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1600" height="900" fill="url(#${id}h)"/>
${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 100}" y="0" width="100" height="500" fill="url(#${id}d)"/>`).join('')}
<ellipse cx="560" cy="360" rx="480" ry="300" fill="url(#${id}s)"/>
<ellipse cx="800" cy="640" rx="760" ry="120" fill="#ffcf7a" opacity=".06"/>
<g class="gu-zoom">
<rect x="372" y="165" width="22" height="310" fill="#d9a441"/><rect x="726" y="165" width="22" height="310" fill="#d9a441"/>
<path d="M350 182Q560 62 770 182L770 204Q560 92 350 204Z" fill="#8a1d2c" stroke="#e9b955" stroke-width="4"/>
${strands}
<path d="M395 200Q560 280 725 200" fill="none" stroke="#f2a33a" stroke-width="13" stroke-linecap="round" stroke-dasharray="0 15"/>
<rect x="320" y="470" width="480" height="30" fill="#6b1522"/><rect x="320" y="468" width="480" height="5" fill="#e9b955"/>
<path d="M470 470V410q0-36 40-36h100q40 0 40 36v60z" fill="#b3283a" stroke="#e9b955" stroke-width="4"/>
<g transform="translate(528 430)"><path d="M-24 40q0-44 24-44t24 44z" fill="#c9503c"/><circle cy="-16" r="14" fill="#2b1418"/></g>
<g transform="translate(592 430)"><path d="M-24 40q0-44 24-44t24 44z" fill="#f0e2c8"/><circle cy="-16" r="14" fill="#2b1418"/><path d="M-12 -28h24v-8l-12-6-12 6z" fill="#e8a317"/></g>
${lights}
${table(190, 560, 0.62, [[-70, '#2f5d4a', 0], [70, '#7a1424', 4]])}
${table(1400, 560, 0.62, [[-70, '#5b2a6e', 2], [65, '#c9503c', 0]])}
${table(330, 690, 0.85, [[-80, '#e8a317', 0], [20, '#2f5d4a', 6], [100, '#b8456a', 2]])}
${table(1330, 700, 0.85, [[-90, '#7a1424', 4], [10, '#d98c5f', 0], [95, '#2f5d4a', 2]])}
<g transform="translate(1160 560)"><path d="M-30 110q0-80 30-80t30 80z" fill="#b8456a"/><circle cy="10" r="18" fill="#2b1418"/><path d="M14 46l30-34" stroke="#2b1418" stroke-width="12" stroke-linecap="round"/><rect x="34" y="-20" width="24" height="40" rx="4" fill="#1a0b0e" transform="rotate(12 46 0)"/><rect x="37" y="-16" width="18" height="30" rx="2" fill="#bfe3ff" opacity=".85" transform="rotate(12 46 0)"/></g>
<path d="M700 712L640 900H1340L1280 712z" fill="#f1e3d6"/><ellipse cx="990" cy="712" rx="292" ry="46" fill="#fff8f0"/>
<ellipse cx="990" cy="560" rx="190" ry="170" fill="url(#${id}q)"/>
<g class="gu-standee">
<rect x="900" y="692" width="180" height="18" rx="4" fill="#d9a441"/>
<rect x="905" y="456" width="170" height="240" rx="12" fill="#fffaf3" stroke="#e9b955" stroke-width="4"/>
<text x="990" y="490" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-size="22" font-weight="600" fill="#7a1424">Share your photos</text>
<g transform="translate(935 503) scale(4.8)" fill="#2b1a1c"><path fill-rule="evenodd" d="${QR}"/></g>
<text x="990" y="636" text-anchor="middle" font-family="Mukta,system-ui,sans-serif" font-size="13" fill="#6f5a58">Scan with your camera</text>
<text x="990" y="670" text-anchor="middle" font-family="Cormorant Garamond,Georgia,serif" font-size="22" font-style="italic" fill="#2b1a1c">Aditi &amp; Kabir</text>
<circle cx="932" cy="452" r="12" fill="#e8732a"/><circle cx="1048" cy="452" r="12" fill="#f2a33a"/>
<rect class="gu-ring" x="893" y="444" width="194" height="264" rx="18" fill="none" stroke="#f2a33a" stroke-width="5"/>
</g>
</g>
</svg>`;
  }

  const cap = (step, title, text, extra = '') =>
    `<div class="gu-cap"><span class="gu-step">${step}</span><h3>${title}</h3><p>${text}</p>${extra}</div>`;
  const phone = (screen, cls = '') => `<div class="gu-phone ${cls}"><div class="gu-screen">${screen}</div></div>`;
  // The guest gallery page (top part), as it looks after scanning.
  const galleryTop = (on = 'Wedding') =>
    `<div class="gu-g-top">${ph(1, 'gu-cover')}<b>Aditi &amp; Kabir</b><small>12 Feb 2027</small></div>` +
    `<div class="gu-tabs">${['Haldi', 'Sangeet', 'Wedding', 'Guests’ photos'].map((t) => `<span class="${t === on ? 'on' : ''}">${t}</span>`).join('')}</div>`;

  function scenes(o) {
    // 0 — The venue: a QR standee on the table; the view moves in towards it.
    const s0 = `<div class="gu-venue gu-sharp">${venue('gv0')}</div><div class="gu-scrim"></div>` +
      cap('At the wedding', 'A QR code on <em>every table.</em>', 'Print it on table cards or a standee. Your guests already have their phones out.');

    // 1 — Scan with the camera
    const bokeh = Array.from({ length: 9 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 100}%;--s:${2 + (i % 3)}em;--c:${['#ffd98a', '#e8732a', '#f6c76b'][i % 3]}"></i>`).join('');
    const cam =
      `<div class="gu-cam"><div class="gu-bokeh">${bokeh}</div>` +
      `<div class="gu-card"><b>Share your photos</b>${qrSvg('gu-qr')}<small>Scan with your camera</small><em>Aditi &amp; Kabir</em><span class="gu-frame"></span><span class="gu-scanline"></span><span class="gu-found"></span></div>` +
      `<div class="gu-camui"><span>PHOTO</span><i></i></div>` +
      `<div class="gu-linkpill"><span>🔗 pandoratemplates.com</span><b>Open</b></div></div>` +
      `<div class="gu-page gu-arrive">${galleryTop()}<div class="gu-mas">${[0, 4, 2, 5].map((i) => ph(i)).join('')}</div><div class="gu-addbtn"><span class="gu-btn">+ Add your photos</span></div></div>`;
    const s1 = cap('Step 1 · Guest', 'Scan it with <em>the phone camera.</em>', 'The link opens Aditi &amp; Kabir’s gallery. No app to install, no sign-up.') +
      `<div class="gu-vis">${phone(cam)}</div>`;

    // 2 — Add photos from the phone's gallery (mirrors the real "Add your photos" dialog)
    const picker = Array.from({ length: 12 }, (_, k) => {
      const sel = { 1: [0, 2.3], 4: [1, 2.6], 6: [2, 2.9] }[k];
      const i = sel ? PRIYA[sel[0]] : [0, 0, 2, 4, 0, 5, 0, 7, 9, 1, 2, 4][k];
      return sel ? ph(i, 'gu-pick sel', `--d:${sel[1]}s`, `<em class="gu-chk">${sel[0] + 1}</em>`) : ph(i, 'gu-pick');
    }).join('');
    const ups = PRIYA.map((i, k) => `<div class="gu-uprow">${ph(i)}<span class="gu-uptrack"><i style="--d:${(4.3 + k * 0.25).toFixed(2)}s"></i></span></div>`).join('');
    const upScreen =
      `<div class="gu-page">${galleryTop()}<div class="gu-mas">${[0, 4, 2, 5].map((i) => ph(i)).join('')}</div><div class="gu-addbtn"><span class="gu-btn gu-press" style="--d:.35s">+ Add your photos</span></div></div>` +
      `<div class="gu-dlg"><h4>Add your photos</h4><p>Share the photos you clicked. The couple sees them first, then adds them to the gallery.</p>` +
      `<div class="gu-dstack"><div class="gu-form"><small>Your name</small><div class="gu-inp"><span class="gu-type">Priya (bride’s cousin)</span></div>` +
      `<div class="gu-choose gu-press" style="--d:1.65s"><span class="a">Choose photos</span><span class="b">3 photos chosen ✓</span></div>` +
      `<div class="gu-dlgbtns"><span class="gu-btn gu-press" style="--d:4s">Send</span><span class="gu-btn gu-x">Cancel</span></div></div>` +
      `<div class="gu-sending"><small>Sending 1–3 of 3…</small>${ups}</div>` +
      `<div class="gu-thanks"><b>Thank you!</b><p>The couple will add your photos soon.</p></div></div></div>` +
      `<div class="gu-sheet"><div class="gu-sheet-top"><span>Cancel</span><b>Recents</b><span class="gu-addsel gu-press" style="--d:3.3s">Add (3)</span></div><div class="gu-pgrid">${picker}</div></div>`;
    const s2 = cap('Step 2 · Guest', 'Add photos <em>from their gallery.</em>', 'They type their name and pick photos from the phone. The photos go to the couple first, not straight to everyone.') +
      `<div class="gu-vis">${phone(upScreen)}</div>`;

    // 3 — The couple approves (mirrors the dashboard's "To approve" filter and Approve button)
    const chips = [['All', '1,868'], ['Haldi', '412'], ['Sangeet', '538'], ['Wedding', '806'], ['Guests’ photos', '112'], ['To approve', '3']]
      .map(([n, c]) => `<span class="${n === 'To approve' ? 'on' : ''}">${n} <i>${n === 'To approve' ? '<em class="a">3</em><em class="b">0</em>' : c}</i></span>`).join('');
    const review = PRIYA.map((i, k) => `<div class="gu-rv" style="--d:${(0.5 + k * 0.15).toFixed(2)}s">${ph(i, '', '', `<em class="gu-sel" style="--d:${(1.3 + k * 0.2).toFixed(2)}s">${CHECK}</em>`)}<small>from Priya</small></div>`).join('');
    const dash =
      `<div class="gu-win"><div class="gu-bar"><i></i><i></i><i></i><b>Aditi &amp; Kabir</b><span>Your dashboard</span></div><div class="gu-body">` +
      `<div class="gu-chips">${chips}</div>` +
      `<div class="gu-row gu-rvhead"><b>New photos from guests</b><span class="gu-sp"></span><span class="gu-btn gu-ghost">Hide</span><span class="gu-btn gu-press gu-approve" style="--d:2.6s">Approve 3<span class="gu-cursor">${CURSOR}</span></span></div>` +
      `<div class="gu-rvwrap"><div class="gu-rvgrid">${review}</div><div class="gu-done"><div class="gu-donethumbs">${PRIYA.map((i) => ph(i)).join('')}</div><b>✓ 3 photos approved</b><small>Now in “Guests’ photos” for everyone to see.</small></div></div>` +
      `</div></div>`;
    const s3 = cap('Step 3 · Couple', 'You approve <em>what goes live.</em>', 'Guest photos wait for you under “To approve”. Approve them all at once, or hide any you’d rather keep private.') +
      `<div class="gu-vis">${dash}</div>`;

    // 4 — Every guest sees them
    const feed = (who, k) =>
      `<div class="gu-who">${who}</div>` +
      phone(`<div class="gu-page">${galleryTop('Guests’ photos')}<div class="gu-feed">${PRIYA.map((i, j) => ph(i, 'gu-new', `--d:${(0.9 + k * 0.35 + j * 0.12).toFixed(2)}s`)).join('')}${[0, 2, 4, 5, 7, 9].map((i) => ph(i)).join('')}</div>` +
        `<div class="gu-toast" style="--d:${(0.7 + k * 0.35).toFixed(2)}s">Priya added 3 photos</div></div>`, `gu-p${k}`);
    const hearts = [0, 1, 2, 3].map((k) => `<i style="--d:${(2.2 + k * 0.35).toFixed(2)}s;--x:${[-1, 1, -0.4, 0.6][k]}em">♥</i>`).join('');
    const s4 = cap('Step 4 · Everyone', 'Every guest <em>sees them.</em>', 'Priya’s candid shots land in “Guests’ photos”, on every phone that opens the link.') +
      `<div class="gu-vis gu-trio"><div class="gu-slot gu-k0">${feed('Mausi', 0)}</div><div class="gu-slot gu-k1">${feed('Rahul', 1)}<div class="gu-hearts">${hearts}</div></div><div class="gu-slot gu-k2">${feed('Dadi', 2)}</div>` +
      `<span class="gu-seen">Seen by ${num(0, 212, 2.4, 2)} guests</span></div>`;

    // 5 — Finale
    const petals = Array.from({ length: 18 }, (_, i) => {
      const c = ['#e8a317', '#c9503c', '#f0c98a', '#b8456a'][i % 4];
      return `<i style="--l:${(i * 37 + 7) % 100}%;--d:${((i * 0.53) % 3.6).toFixed(2)}s;--t:${(3.8 + (i % 5) * 0.55).toFixed(2)}s;--s:${(0.7 + (i % 3) * 0.25).toFixed(2)};--c:${c};--r:${(i * 47) % 360}deg"></i>`;
    }).join('');
    const s5 = `<div class="gu-petals" aria-hidden="true">${petals}</div><div class="gu-fin"><div class="gu-fan">${PRIYA.map((i, k) => ph(i, 'gu-fanph', `--r:${[-9, 0, 9][k]}deg;--fx:${[-5, 0, 5][k]}em;--d:${(0.1 + k * 0.12).toFixed(2)}s`)).join('')}</div>` +
      `<h3>Every candid moment, <em>collected.</em></h3><p>One QR code at your wedding. Every guest’s photos in one gallery, once you approve them.</p><a class="gu-cta" href="${o.ctaHref}">${o.ctaText} →</a></div>`;

    return [s0, s1, s2, s3, s4, s5];
  }

  function mount(el, opts = {}) {
    if (!el || el.__gu) return el && el.__gu;
    const o = {
      ctaHref: opts.ctaHref || el.dataset.ctaHref || '/photos#start',
      ctaText: opts.ctaText || el.dataset.ctaText || 'Create my gallery, free',
    };
    const record = Boolean(opts.record);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    el.classList.add('gu-wrap');
    el.innerHTML =
      `<div class="gu${record ? ' gu-rec' : ''}" role="region" aria-roledescription="animation" aria-label="How guests add photos to your wedding gallery">` +
      `<div class="gu-back" aria-hidden="true">${venue('gvb')}</div>` +
      scenes(o).map((s, i) => `<section class="gu-scene gu-s${i}" aria-hidden="true">${s}</section>`).join('') +
      `<div class="gu-ctl"><div class="gu-segs">${LABELS.map((l) => `<button type="button" aria-label="Show ${l}"><span></span><small>${l}</small></button>`).join('')}</div>` +
      `<button type="button" class="gu-play" aria-label="Pause"></button></div></div>`;

    const stage = el.firstElementChild;
    const sc = [...stage.querySelectorAll('.gu-scene')];
    const segs = [...stage.querySelectorAll('.gu-segs button')];
    const fills = segs.map((b) => b.firstElementChild);
    const nums = sc.map((s) => [...s.querySelectorAll('.gu-num')]);
    const play = stage.querySelector('.gu-play');

    let t = 0, cur = -1, last = 0, visible = false, userPaused = reduce.matches && !record, done = false;
    const playing = () => !record && visible && !userPaused && !document.hidden;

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
        n.textContent = FMT.int(+n.dataset.from + (+n.dataset.to - +n.dataset.from) * e);
      }
    }
    function frame(now) {
      if (done) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playing()) { t = (t + dt) % TOTAL; render(); }
      requestAnimationFrame(frame);
    }
    function sync() { stage.classList.toggle('gu-paused', !playing() && !record); }
    function setPaused(p) {
      userPaused = p;
      sync();
      play.setAttribute('aria-label', p ? 'Play' : 'Pause');
      play.classList.toggle('is-paused', p);
    }
    // Frame-exact rendering for video export: every animation in the current scene started when the scene did.
    function seek(sec) {
      t = Math.max(0, Math.min(TOTAL - 0.001, sec));
      render();
      for (const a of stage.getAnimations({ subtree: true })) {
        const tgt = a.effect && a.effect.target;
        const inScene = tgt && tgt.closest && tgt.closest('.gu-scene');
        a.pause();
        a.currentTime = (inScene ? t - START[cur] : t) * 1000;
      }
    }

    segs.forEach((b, i) => b.addEventListener('click', () => { t = START[i] + 0.001; cur = -1; sc.forEach((s) => s.classList.remove('on')); render(); }));
    play.addEventListener('click', () => setPaused(!userPaused));
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; sync(); }, { threshold: 0.3 }).observe(stage);
    } else visible = true;

    setPaused(userPaused);
    render();
    if (!record) requestAnimationFrame((n) => { last = n; requestAnimationFrame(frame); });
    el.__gu = { seek, duration: TOTAL, destroy() { done = true; el.innerHTML = ''; el.__gu = null; } };
    return el.__gu;
  }

  window.PandoraGuestUpload = { mount, duration: TOTAL };
  const auto = () => document.querySelectorAll('[data-guest-upload]').forEach((el) => mount(el, { record: el.hasAttribute('data-record') }));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
