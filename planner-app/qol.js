/* ---------- quality of life: "me", my tasks, task lists on WhatsApp, the send queue, UPI, calendar ---------- */

/* ----- who am I (the Family & team name tasks are assigned to) ----- */
function myName() {
  const m = CLOUD.on && CLOUD.meta && CLOUD.meta.me;
  return m || store.get(CLOUD.on ? 'pp_me_' + CLOUD.id : 'pp_me') || '';
}
function setMyName(n) {
  n = String(n || '').trim();
  store.set(CLOUD.on ? 'pp_me_' + CLOUD.id : 'pp_me', n);
  if (CLOUD.on) {
    if (CLOUD.meta) CLOUD.meta.me = n;
    api('/planners/' + CLOUD.id + '/notify', { method: 'POST', body: { me: n } }).then(r => { if (NT) NT.data = r; }).catch(e => toast(e.message));
  }
}
/** Asks once which Family & team person you are, then calls back with the name. */
function pickMe(cb) {
  const names = TEAM();
  if (!names.length) { toast('Add the family & team first (Contacts → Family & team)'); return; }
  const m = modal('<h2>Which person are you?</h2><p class="note">Pick your name in Family &amp; team. Tasks “Assigned to” you will show as yours, here and in 🔔 notifications.</p>' +
    '<select class="sel" data-n style="width:100%;margin:6px 0 14px"><option value="">Choose…</option>' + names.map(n => '<option' + (n === myName() ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select>' +
    '<div class="bar" style="justify-content:flex-end"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Save</button></div>');
  $('[data-x]', m).onclick = () => m.remove();
  $('[data-ok]', m).onclick = () => { const v = $('[data-n]', m).value; if (!v) return; setMyName(v); m.remove(); if (cb) cb(v); };
}

/* ----- one person's open tasks ----- */
const leftWords = n => n == null ? '' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? 'in ' + n + ' days' : (-n) + ' day' + (n === -1 ? '' : 's') + ' overdue';
function openTasksOf(name) {
  const o = d(), k = String(name || '').trim().toLowerCase();
  return S.tasks.filter(t => t.status !== 'Done' && String(t.task || '').trim() && String(t.who || '').trim().toLowerCase() === k)
    .sort((a, b) => ((o.tCalc[a.id] || {}).dl || Infinity) - ((o.tCalc[b.id] || {}).dl || Infinity));
}
function taskListVals(name) {
  const o = d(), ts = openTasksOf(name);
  const lines = ts.slice(0, 25).map((t, i) => { const c = o.tCalc[t.id] || {}; return (c.left != null && c.left < 0 ? '⚠️ ' : (i + 1) + '. ') + t.task + (c.dl ? ' (' + dshow(fd(c.dl)) + ', ' + leftWords(c.left) + ')' : ''); });
  if (ts.length > 25) lines.push('…and ' + (ts.length - 25) + ' more');
  return { name, count: String(ts.length), tasks: lines.join('\n') };
}
/** WhatsApp link for someone's open-task list, or null when they have no number or no open tasks. */
function taskListWa(name) {
  const p = phoneOf(name), v = taskListVals(name);
  return p && +v.count ? { phone: p.phone, href: waHref(p.phone, fillMsg(msgText('tasklist'), v)), n: +v.count } : null;
}
const taskListBtn = (name, short) => { const w = taskListWa(name); return w ? '<a class="btn sm wa-b" href="' + esc(w.href) + '" target="_blank" rel="noopener" title="WhatsApp ' + esc(name) + ' all their open tasks">💬 ' + (short ? '' : 'Send ' + esc(name) + ' their ') + w.n + ' task' + (w.n > 1 ? 's' : '') + '</a>' : ''; };

/* ----- dashboard: your next tasks ----- */
const _dashView = VIEWS.dash;
VIEWS.dash = function () {
  const out = _dashView.apply(this, arguments);
  if (!on('tasks') || !Array.isArray(out)) return out;
  const me = myName(), o = d();
  let h;
  if (!me) h = '<p class="note" style="margin:0 0 10px">See the tasks assigned to you here.</p><button class="btn sm" data-pickme>👤 Pick your name</button>';
  else {
    const ts = openTasksOf(me);
    h = ts.length ? '<ul class="todo">' + ts.slice(0, 5).map(t => { const c = o.tCalc[t.id] || {}; return '<li data-jt="' + esc(t.id) + '"><span class="dot' + (c.alert === 'Overdue' ? ' r' : '') + '"></span><div><b>' + esc(t.task) + '</b><small>' + (c.dl ? 'Due ' + dshow(fd(c.dl)) + ' · ' + leftWords(c.left) : 'No deadline') + (t.priority === 'High' ? ' · High priority' : '') + '</small></div></li>'; }).join('') + '</ul>' +
      (ts.length > 5 ? '<button class="btn sm" data-mine>All ' + ts.length + ' of my tasks →</button>' : '') : '<p class="note" style="margin:0">Nothing assigned to you right now. 🎉</p>';
  }
  const card = el('<div class="card mytasks" style="margin-top:14px"><h3>Your next tasks' + (me ? ' <small class="note">(' + esc(me) + ' · <a href="#" data-pickme>change</a>)</small>' : '') + '</h3>' + h + '</div>');
  card.addEventListener('click', e => {
    if (e.target.closest('[data-pickme]')) { e.preventDefault(); pickMe(() => renderAll()); return; }
    if (e.target.closest('[data-mine]')) { UI.f.t = { st: 'Open', who: me, cat: '', q: '' }; go('tasks'); return; }
    const li = e.target.closest('[data-jt]'); if (li) jumpTo({ route: 'tasks', coll: 'tasks', id: li.dataset.jt });
  });
  out.splice(2, 0, card);
  return out;
};

/* ----- send queue: invitations, reminders, stay details and thank-yous, one after another ----- */
const pkey = p => phoneDigits(p).slice(-10);
function queueKinds() {
  const t3 = fd(new Date(Date.now() - 3 * 864e5)), ok = g => !!phoneDigits(g.phone) && phoneOk(g.phone);
  const ks = [
    { k: 'invite', label: 'Invitations', sub: 'Guests not invited yet', rows: S.guests.filter(g => g.invited !== 'Yes' && ok(g)), mark: g => { g.invited = 'Yes'; } },
    on('templates') && { k: 'remind', label: 'RSVP reminders', sub: 'Invited, no reply yet (skips anyone reminded in the last 3 days)', rows: S.guests.filter(g => g.invited === 'Yes' && g.rsvp !== 'Confirmed' && g.rsvp !== 'Declined' && ok(g) && !(g.remAt && g.remAt > t3)), mark: g => { g.remAt = fd(today()); } },
    on('templates') && { k: 'stay', label: 'Stay & pickup details', sub: 'Guests with a room or a pickup, not sent yet', rows: S.guests.filter(g => ok(g) && !g.staySent && (S.roomAlloc.some(a => a.group === gk(g)) || S.transAlloc.some(a => a.group === gk(g)))), mark: g => { g.staySent = fd(today()); } }
  ].filter(Boolean);
  if (on('shagun') && on('templates')) {
    const rows = S.shagun.filter(r => r.dir === 'Received' && r.thanks !== 'Yes').map(r => { const h = phoneOf(r.name) || (r.group && phoneOf(r.group)); return h && phoneDigits(h.phone) && phoneOk(h.phone) ? Object.assign({}, r, { phone: h.phone, _src: r }) : null; }).filter(Boolean);
    ks.push({ k: 'thanks', label: 'Thank-yous', sub: 'Shagun & gifts received, not thanked yet', coll: 'shagun', rows, mark: r => { r.thanks = 'Yes'; } });
  }
  return ks;
}
/** One message per phone number: a family sharing a number gets one. */
function queueItems(kind, side) {
  const rows = kind.rows.filter(r => !side || r.side === side), by = new Map();
  rows.forEach(r => { const k = pkey(r.phone); if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
  return Array.from(by.values()).map(rs => {
    const r = rs[0], fam = rs.length > 1 && r.group ? r.group : '';
    const vals = kind.coll === 'shagun' ? { name: r.name || '', gift: r.gift || '' } : Object.assign(guestVals(r), fam ? { name: fam } : {});
    return { rows: rs, phone: r.phone, who: fam ? fam + ' (' + rs.map(x => x.name).filter(Boolean).join(', ') + ')' : (r.name || r.group || r.phone), text: fillMsg(msgText(kind.k), vals) };
  });
}
function sendQueue(after) {
  if (RO()) return;
  const m = modal('<h2>📨 Send one by one</h2><div data-q></div>');
  m.querySelector('.modal').classList.add('sendq');
  const box = $('[data-q]', m);
  let kind = null, items = [], i = 0, sent = 0, skipped = 0, opened = false;
  const sides = L('Side');
  const start = () => {
    const ks = queueKinds();
    box.innerHTML = '<p class="note" style="margin-top:0">WhatsApp opens with the message ready for each person in turn. Send it, come back here, and the next one is ready. Families sharing a number get one message.</p>' +
      ks.map((k, n) => '<label class="feat"><span class="ic"><input type="radio" name="qk" value="' + n + '"' + (n === 0 ? ' checked' : '') + '></span><span class="ft"><b>' + esc(k.label) + ' · ' + queueItems(k, '').length + '</b><small>' + esc(k.sub) + '</small></span></label>').join('') +
      '<label class="nt-l">Side<select class="sel" data-side><option value="">Both sides</option>' + sides.map(s => '<option>' + esc(s) + '</option>').join('') + '</select></label>' +
      '<div class="bar" style="justify-content:space-between;margin-top:14px"><a class="btn ghost" data-ed>✎ Edit messages</a><span><button class="btn" data-x>Close</button> <button class="btn pri" data-qgo>Start</button></span></div>';
  };
  const card = () => {
    if (i >= items.length) {
      box.innerHTML = '<p style="font-size:18px">✔ Done. ' + sent + ' sent' + (skipped ? ', ' + skipped + ' skipped' : '') + '.</p><div class="bar" style="justify-content:flex-end"><button class="btn" data-again>Send something else</button> <button class="btn pri" data-x>Close</button></div>';
      return;
    }
    const it = items[i];
    opened = false;
    box.innerHTML = '<div class="sq-prog"><i style="width:' + Math.round(i / items.length * 100) + '%"></i></div><p class="note">' + esc(kind.label) + ' · ' + (i + 1) + ' of ' + items.length + '</p>' +
      '<h3 style="margin:4px 0">' + esc(it.who) + '</h3><p class="note" style="margin:0 0 8px">' + esc(phoneFmt(it.phone)) + '</p>' +
      '<textarea class="inp" data-t style="width:100%;min-height:170px">' + esc(it.text) + '</textarea>' +
      '<div class="bar" style="justify-content:space-between;margin-top:12px"><span><button class="btn" data-stop>Stop</button> <button class="btn" data-skip>Skip</button></span><span><button class="btn" data-next hidden>Next →</button> <a class="btn pri" data-wa target="_blank" rel="noopener">💬 Open WhatsApp</a></span></div>';
    const t = $('[data-t]', box), a = $('[data-wa]', box);
    const upd = () => { a.href = waHref(it.phone, t.value); };
    t.oninput = upd; upd();
  };
  const markSent = () => {
    const it = items[i];
    it.rows.forEach(r => { const src = r._src || r; undoRow(kind.coll || 'guests', src, kind.label + ': ' + (src.name || 'a guest')); kind.mark(src); });
    dirty(); sent++;
  };
  const next = () => { i++; card(); };
  const back = () => { if (opened && document.visibilityState === 'visible' && document.body.contains(m)) setTimeout(() => { if (opened) next(); }, 500); };
  document.addEventListener('visibilitychange', back);
  window.addEventListener('focus', back);
  const close = () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); m.remove(); if (sent && after) after(); };
  m.addEventListener('click', e => {
    if (e.target === m || e.target.closest('[data-x]')) { close(); return; }
    if (e.target.closest('[data-ed]')) { close(); UI.tab.msg = 'invite'; go('setup'); return; }
    if (e.target.closest('[data-qgo]')) {
      const n = +($('input[name=qk]:checked', box) || {}).value || 0;
      kind = queueKinds()[n]; items = queueItems(kind, $('[data-side]', box).value); i = 0; sent = 0; skipped = 0;
      if (!items.length) { toast('Nobody to send that to right now'); return; }
      card(); return;
    }
    if (e.target.closest('[data-again]')) { start(); return; }
    if (e.target.closest('[data-stop]')) { i = items.length; card(); return; }
    if (e.target.closest('[data-skip]')) { skipped++; next(); return; }
    if (e.target.closest('[data-next]')) { opened = false; next(); return; }
    if (e.target.closest('[data-wa]')) { if (!opened) markSent(); opened = true; const nb = $('[data-next]', box); if (nb) nb.hidden = false; }
  });
  start();
}

/* ----- UPI: pay a vendor from Payments ----- */
const upiOk = v => /^[\w.\-]{2,256}@[a-zA-Z][\w.\-]{1,63}$/.test(String(v || '').trim());
function upiOf(p) { const v = vendorByName(p.payee); return [p.upi, v && v.upi].map(x => String(x || '').trim()).find(upiOk) || ''; }
function upiHref(p) {
  const s = S.settings, amt = num(p.amount), note = ((p.desc || 'Payment') + ' · ' + [s.bride, s.groom].filter(Boolean).join(' & ') + ' wedding').slice(0, 60);
  return 'upi://pay?' + ['pa=' + encodeURIComponent(upiOf(p)), 'pn=' + encodeURIComponent(String(p.payee || 'Vendor').slice(0, 40)), amt ? 'am=' + amt.toFixed(2) : '', 'cu=INR', 'tn=' + encodeURIComponent(note)].filter(Boolean).join('&');
}
const payUpiCell = p => p.status === 'Paid' ? '' : upiOf(p) ? '<button class="btn sm" data-act="upi" title="Pay with GPay, PhonePe, Paytm or any UPI app">₹ Pay' + (num(p.amount) ? ' ' + inr(p.amount) : '') + '</button>' : '<span class="note" title="Add the vendor’s UPI ID (on Vendors or here) to pay from the planner">–</span>';
function markPaid(p) {
  undoRow('payments', p, 'Marked paid: ' + (p.payee || 'a payment'));
  p.status = 'Paid'; p.paid = fd(today()); if (L('Payment Mode').indexOf('UPI') >= 0) p.mode = 'UPI';
  dirty(); renderAll(); toast('Marked as paid ✔', 'Undo', () => undo());
}
const isPhone = () => /android|iphone|ipad|ipod/i.test(navigator.userAgent);
function payUpi(p) {
  const href = upiHref(p), what = (num(p.amount) ? inr(p.amount) + ' ' : '') + 'to ' + (p.payee || 'the vendor');
  if (isPhone()) {
    let left = false;
    const back = () => { if (document.visibilityState === 'hidden') { left = true; return; } if (!left) return; document.removeEventListener('visibilitychange', back); toast('Paid ' + what + '?', 'Mark as paid', () => markPaid(p)); };
    document.addEventListener('visibilitychange', back);
    location.href = href;
    setTimeout(() => { if (!left) { document.removeEventListener('visibilitychange', back); toast('No UPI app opened. Scan the code from a computer, or pay in your UPI app: ' + upiOf(p)); } }, 2500);
    return;
  }
  const m = modal('<h2>Pay ' + esc(what) + '</h2><p class="note">Scan with GPay, PhonePe, Paytm or any UPI app. The amount and note are filled in.</p><div class="upi-qr" data-qr>Loading…</div><p class="note" style="text-align:center">UPI ID: <b>' + esc(upiOf(p)) + '</b></p>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Close</button> <button class="btn pri" data-paid' + dis() + '>✔ Mark as paid</button></div>');
  $('[data-x]', m).onclick = () => m.remove();
  $('[data-paid]', m).onclick = () => { m.remove(); markPaid(p); };
  loadQr().then(() => { const q = qrcode(0, 'M'); q.addData(href); q.make(); $('[data-qr]', m).innerHTML = q.createSvgTag(5, 8); }).catch(() => { $('[data-qr]', m).textContent = 'Couldn’t draw the code. Pay to the UPI ID below.'; });
}
let qrP = null;
function loadQr() {
  if (window.qrcode) return Promise.resolve();
  return qrP = qrP || new Promise((res, rej) => { const s = document.createElement('script'); s.src = '/vendor/qrcode-generator-1.4.4.min.js'; s.onload = res; s.onerror = () => { qrP = null; rej(); }; document.head.appendChild(s); });
}

/* ----- calendar link (in 🔔 Settings) ----- */
function calHtml(cal) {
  if (!cal) return '<div class="feat"><span class="ic">📅</span><span class="ft"><b>Add to your calendar</b><small>Functions, run sheet, task deadlines and payments in Google Calendar or on your iPhone. It updates by itself.</small></span><span><button class="btn sm pri" data-cal="on">Get link</button></span></div>';
  const web = cal.replace(/^https?:/, 'webcal:'), g = 'https://calendar.google.com/calendar/render?cid=' + encodeURIComponent(web);
  return '<div class="feat"><span class="ic">📅</span><span class="ft"><b>Your wedding calendar</b><small>Functions, run sheet, ' + (myName() ? 'your task deadlines' : 'task deadlines') + ' and payments. Calendars refresh it every few hours. Keep the link private: anyone with it can see these dates.</small>' +
    '<span class="bar" style="margin-top:8px;flex-wrap:wrap;gap:6px"><a class="btn sm pri" href="' + esc(g) + '" target="_blank" rel="noopener">Google Calendar</a><a class="btn sm" href="' + esc(web) + '">iPhone / Outlook</a><button class="btn sm" data-calcopy="' + esc(cal) + '">Copy link</button><button class="btn sm ghost" data-cal="reset">New link</button><button class="btn sm ghost" data-cal="off">Turn off</button></span></span></div>';
}
