/* ---------- wedding days: Now / Next on the run sheet, and each vendor's own timings on WhatsApp ---------- */

/** "HH:MM" → minutes since midnight, or null. */
function rsMin(t) { const m = /^(\d{1,2}):(\d\d)/.exec(String(t || '')); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; }

/** The run sheet of the functions on `date` (YYYY-MM-DD), in time order; items without a time go last. */
function dayRunsheet(st, date) {
  const fns = (st.functions || []).filter(f => f.name && String(f.date || '').slice(0, 10) === date && f.active !== 'No');
  const names = fns.map(f => f.name);
  const rows = (st.runsheet || []).filter(r => names.indexOf(r.fn) >= 0 && String(r.activity || '').trim());
  return { fns, rows: rows.slice().sort((a, b) => (rsMin(a.time) == null ? 1e4 : rsMin(a.time)) - (rsMin(b.time) == null ? 1e4 : rsMin(b.time))) };
}

/** What is on now (the last item that has started and isn't ticked done) and what comes next. */
function nowNextOf(rows, nowMin) {
  let now = null, next = null;
  for (const r of rows) {
    if (r.status === 'Done') continue;
    const m = rsMin(r.time); if (m == null) continue;
    if (m <= nowMin) now = r; else if (!next) next = r;
  }
  return { now, next, left: next ? rsMin(next.time) - nowMin : null };
}

/** How long until a start: "in 25 min", "in 1 hr 10 min". */
function inMin(n) { return n < 60 ? 'in ' + n + ' min' : 'in ' + Math.floor(n / 60) + ' hr' + (n % 60 ? ' ' + (n % 60) + ' min' : ''); }

/**
 * One vendor's part of the run sheet, as a WhatsApp message: their items with function, date, time, place and the
 * family's contact person for each. `rows` are already theirs; `fns` the planner's functions; `phone(name)` a number or ''.
 */
function vendorSliceText(vendor, rows, fns, names, phone) {
  const byFn = {};
  rows.forEach(r => { (byFn[r.fn || ''] = byFn[r.fn || ''] || []).push(r); });
  const fnRow = n => fns.find(f => f.name === n) || {};
  const order = Object.keys(byFn).sort((a, b) => (String(fnRow(a).date || '9') + (fnRow(a).time || '')) < (String(fnRow(b).date || '9') + (fnRow(b).time || '')) ? -1 : 1);
  const t12 = t => { const m = rsMin(t); if (m == null) return ''; const h = Math.floor(m / 60); return (h % 12 || 12) + ':' + String(m % 60).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
  const parts = order.map(n => {
    const f = fnRow(n), head = '*' + (n || 'Wedding') + '*' + [f.date ? dlong(f.date) : '', f.venue].filter(Boolean).map(x => ' · ' + x).join('');
    const items = byFn[n].slice().sort((a, b) => (rsMin(a.time) == null ? 1e4 : rsMin(a.time)) - (rsMin(b.time) == null ? 1e4 : rsMin(b.time))).map(r => {
      const who = r.who ? r.who + (phone(r.who) ? ' ' + phone(r.who) : '') : '';
      return '• ' + [t12(r.time), r.activity].filter(Boolean).join(' ') + (r.loc ? ' (at ' + r.loc + ')' : '') + (who ? '\n   Contact: ' + who : '') + (r.notes ? '\n   Note: ' + r.notes : '');
    });
    return head + '\n' + items.join('\n');
  });
  return 'Namaste ' + vendor + ' 🙏\nYour timings for ' + (names || 'the wedding') + ':\n\n' + parts.join('\n\n') + '\n\nPlease reply to confirm. Thank you!';
}

// Run sheet items for every vendor ("All vendors: reach the venue by 4 pm") go into each vendor's message.
const ALL_VENDORS = /^(all|all vendors|every vendor|everyone|sab|sabhi)$/i;
const forAll = r => ALL_VENDORS.test(String(r.vendor || '').trim()) && String(r.activity || '').trim();
/** The run sheet rows that belong to a vendor (by the Vendor column, or the vendor's name in the activity). */
function vendorRows(name, extra) {
  const names = [name].concat(extra || []).map(x => String(x || '').trim().toLowerCase()).filter(Boolean);
  const hit = s => { const t = String(s || '').trim().toLowerCase(); return t && names.some(n => t === n || t.indexOf(n) >= 0); };
  return (S.runsheet || []).filter(r => String(r.activity || '').trim() && (hit(r.vendor) || hit(r.activity)));
}
const coupleNames = () => { const s = S.settings || {}; return [s.bride, s.groom].filter(Boolean).join(' & ') || (CLOUD.meta && CLOUD.meta.names) || ''; };
function sendSlice(vendor, phone, rows) {
  rows = rows || vendorRows(vendor);
  if (rows.length) rows = rows.concat((S.runsheet || []).filter(r => forAll(r) && rows.indexOf(r) < 0));
  if (!rows.length) return toast('Nothing on the run sheet for ' + vendor + ' yet');
  const ph = n => { const h = phoneOf(n); return h ? h.phone : ''; };
  msgPicker({ phone, title: 'Timings for ' + vendor, choices: [['', 'Their timings', vendorSliceText(vendor, rows, S.functions || [], coupleNames(), ph)]] });
}

/** The vendors named on the run sheet, with a number and their item count, for "Send each vendor their timings". */
function sliceVendors() {
  const seen = {};
  (S.runsheet || []).forEach(r => { const v = String(r.vendor || '').trim(); if (v && !ALL_VENDORS.test(v) && String(r.activity || '').trim()) seen[v] = (seen[v] || 0) + 1; });
  return Object.keys(seen).sort().map(v => { const h = phoneOf(v); return { v, n: seen[v], phone: h ? h.phone : '' }; });
}
function slicesModal() {
  const list = sliceVendors();
  const m = modal('<h2>💬 Send each vendor their timings</h2><p class="note" style="margin-top:0">Each vendor gets only their own items: function, date, time, place and who to call. Names come from the Run Sheet’s “Vendor” column (items for “All vendors” go to everyone); numbers from Vendors and Contacts.</p>' +
    (list.length ? '<ul class="plist2 slices">' + list.map((x, i) => '<li><span><b>' + esc(x.v) + '</b><small>' + x.n + ' item' + (x.n > 1 ? 's' : '') + (x.phone ? ' · ' + esc(x.phone) : ' · no number: WhatsApp will ask for the chat') + '</small></span><button class="btn sm" data-sl="' + i + '">💬 Send</button></li>').join('') + '</ul>'
      : '<p>No vendors on the run sheet yet. Fill in the “Vendor” column for their items.</p>') +
    '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Close</button></div>');
  $('[data-x]', m).onclick = () => m.remove();
  $$('[data-sl]', m).forEach(b => b.onclick = () => { const x = list[+b.dataset.sl]; b.textContent = '✓ Opened'; sendSlice(x.v, x.phone); });
}

/** The live card on wedding days (Dashboard and Run Sheet): what's on now, what's next, and a tick for "done". */
function nowNextCard() {
  if (!on('runsheet')) return null;
  const day = dayRunsheet(S, fd(today()));
  if (!day.fns.length) return null;
  const t = new Date(), nowMin = t.getHours() * 60 + t.getMinutes(), x = nowNextOf(day.rows, nowMin);
  const line = (lab, r, sub) => '<div class="nn-r ' + lab.toLowerCase() + '"><span class="nn-l">' + lab + '</span><div class="nn-b"><b>' + esc(hm12(r.time) + ' · ' + (r.activity || '')) + '</b><small>' + [sub, r.fn, r.loc, r.who, r.vendor ? 'with ' + r.vendor : ''].filter(Boolean).map(esc).join(' · ') + '</small></div>' +
    '<span class="nn-a">' + (r.who ? whoBtns(r.who) : '') + (lab === 'Now' && !RO() ? '<button class="btn sm" data-nnd="' + r.id + '" title="Mark done">✓ Done</button>' : '') + '</span></div>';
  const done = day.rows.filter(r => r.status === 'Done').length;
  const body = !day.rows.length ? '<p class="note" style="margin:6px 0 0">Nothing on the run sheet for today yet.</p>' :
    (x.now ? line('Now', x.now) : '') + (x.next ? line('Next', x.next, inMin(x.left)) : '') +
    (!x.now && !x.next ? '<p class="note" style="margin:6px 0 0">' + (done === day.rows.length ? 'Everything on today’s run sheet is done. 🎉' : 'Nothing left with a time today.') + '</p>' : '');
  return el('<div class="card nownext noprint" data-nownext><div class="nn-h"><b>⏰ Today · ' + esc(day.fns.map(f => f.name).join(', ')) + '</b><span class="nn-live">live</span><span class="sp"></span><small>' + done + ' of ' + day.rows.length + ' done</small>' +
    (route !== 'runsheet' ? '<a class="btn sm ghost" data-go="runsheet">Run sheet</a>' : '') + '</div>' + body + '</div>');
}
// Kept fresh while open: the card alone is redrawn each half minute.
setInterval(() => { const c = document.querySelector('[data-nownext]'); if (!c || document.hidden || !S) return; const n = nowNextCard(); if (n) c.replaceWith(n); else c.parentNode.removeChild(c); }, 30000);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-nnd]'); if (b && !RO()) {
    const r = S.runsheet.find(x => x.id === b.dataset.nnd); if (!r) return;
    undoRow('runsheet', r, 'Ticked “' + String(r.activity || '').slice(0, 30) + '”'); r.status = 'Done'; dirty(); renderAll(); const u = UNDO[UNDO.length - 1]; toast('Done: ' + (r.activity || ''), 'Undo', () => undo(u));
    return;
  }
  if (e.target.closest('[data-slices]')) { e.preventDefault(); slicesModal(); }
});
