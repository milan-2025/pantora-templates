/* ---------- Sangeet: the performances in order, rehearsals, and a live screen for the night ----------
 * S.perfs:   { id, title, who (names, separated by commas), lead, phone, song, link, mins, side, status, ord, notes, done }
 * S.rehears: { id, date, time, place, perf ('' = everyone), notes }
 * S.sangeet: { fn (the function's id), start "HH:MM", gap (minutes between acts) }
 */
(function () {
  const g = NAV.find(n => n[0] === 'Plan');
  if (g) g[1].push(['sangeet', '💃', 'Sangeet']);
  const f = { k: 'sangeet', g: 'Plan', icon: '💃', label: 'Sangeet manager', desc: 'Performances in order with songs and timings, rehearsals, and a live screen for the anchor and the DJ.', def: 1 };
  FEATURES.push(f); FEAT[f.k] = f; ROUTE_FEAT[f.k] = f.k;
})();
const PERF_ST = ['Idea', 'Practising', 'Ready'];
const perfMins = p => { const n = num(p.mins); return n > 0 ? Math.min(60, n) : 4; };
/** The performers' names, tidied for comparing: "Riya, Kabir & Dadi ji" → ["riya", "kabir", "dadi ji"]. */
const perfNames = p => String(p.who || '').split(/,|&|\+|\n|\band\b/i).map(x => x.trim().toLowerCase()).filter(Boolean);
const perfOrder = st => (st.perfs || []).slice().sort((a, b) => num(a.ord) - num(b.ord) || (a.id < b.id ? -1 : 1));
/** The running order with a start time for each act, and who dances twice in a row (they need time to change). */
function sangeetPlan(st) {
  const set = st.sangeet || {}, gap = set.gap == null || set.gap === '' ? 1 : Math.max(0, num(set.gap)), m0 = rsMin(set.start);
  let t = m0; const list = perfOrder(st);
  const rows = list.map((p, i) => {
    const at = t; if (t != null) t += perfMins(p) + gap;
    const prev = i ? perfNames(list[i - 1]) : [], twice = perfNames(p).filter(n => prev.indexOf(n) >= 0);
    return { p, at, twice };
  });
  const total = list.reduce((a, p) => a + perfMins(p), 0) + Math.max(0, list.length - 1) * gap;
  return { rows, total, end: m0 == null ? null : m0 + total, gap };
}
/**
 * A better order: nobody dances twice in a row where that can be avoided, and the two sides take turns. The first and
 * last acts stay where they are, as families choose those on purpose.
 */
function sangeetSuggest(list) {
  if (list.length < 4) return list.slice();
  const first = list[0], last = list[list.length - 1], pool = list.slice(1, -1), out = [first];
  const clash = (a, b) => { const x = perfNames(a); return perfNames(b).some(n => x.indexOf(n) >= 0); };
  while (pool.length) {
    const prev = out[out.length - 1];
    let best = 0, bs = Infinity;
    pool.forEach((p, i) => {
      // People with the most acts still to come go first, or they pile up at the end.
      const busy = pool.filter(q => q !== p && clash(p, q)).length;
      const s = (clash(prev, p) ? 1000 : 0) + (pool.length === 1 && clash(p, last) ? 500 : 0) + (p.side && p.side === prev.side ? 20 : 0) - busy * 5 + i * 0.01;
      if (s < bs) { bs = s; best = i; }
    });
    out.push(pool.splice(best, 1)[0]);
  }
  out.push(last);
  return out;
}
const hmOf = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.round(m % 60)).padStart(2, '0');
const hm = m => (m == null ? '' : hm12(hmOf(m)));
const minWords = n => n < 60 ? n + ' min' : Math.floor(n / 60) + ' hr' + (n % 60 ? ' ' + n % 60 + ' min' : '');
function sangeetFn() { const fs = S.functions.filter(f => f.name && f.active !== 'No'), id = (S.sangeet || {}).fn; return fs.find(f => f.id === id) || fs.find(f => /sangeet|garba|music/i.test(f.name)) || null; }
function sgSet(k, v) { if (RO()) return; S.sangeet = Object.assign({}, S.sangeet || {}, { [k]: v }); dirty(); renderAll(); }
function sgChange(label, fn, say) {
  if (RO()) return;
  const p = copy(S.perfs), r = copy(S.rehears), x = copy(S.sangeet || {}), rs = copy(S.runsheet);
  fn();
  const e = { coll: 'perfs', label, fn: () => { S.perfs = p; S.rehears = r; S.sangeet = x; S.runsheet = rs; } };
  UNDO.push(e); if (UNDO.length > 40) UNDO.shift(); undoBtn(); dirty();
  const y = window.scrollY; renderAll(); window.scrollTo(0, y); toast(say || label, 'Undo', () => undo(e));
}
const safeUrl = u => /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
/** The order as a WhatsApp message for the DJ, the anchor or the family group. */
function sangeetText(st, title) {
  const P = sangeetPlan(st);
  return '*' + title + ': running order*\n\n' + P.rows.map((r, i) => (i + 1) + '. ' + (r.at != null ? hm(r.at) + ' · ' : '') + (r.p.title || 'Performance') + (r.p.who ? ' (' + r.p.who + ')' : '') + '\n    🎵 ' + (r.p.song || 'song to be decided') + ' · ' + perfMins(r.p) + ' min' + (safeUrl(r.p.link) ? '\n    ' + safeUrl(r.p.link) : '')).join('\n') + '\n\nTotal: about ' + minWords(P.total);
}

VIEWS.sangeet = function () {
  const tab = UI.tab.sangeet || 'order', P = sangeetPlan(S), set = S.sangeet || {}, fn = sangeetFn();
  const head = el('<div>' + ph('Sangeet', 'Who performs, in what order, to which song. Times follow the order, so moving one act moves the rest.') + '</div>').firstChild;
  head.classList.add('noprint');
  if (!RO()) { const b = el('<button class="btn pri">' + (tab === 'reh' ? '+ Add rehearsal' : '+ Add performance') + '</button>'); b.onclick = () => (tab === 'reh' ? rehEdit(null) : perfEdit(null)); head.appendChild(b); }
  const tb = tabs([['order', 'Running order'], ['reh', 'Rehearsals'], ['live', 'On the night']], tab, t => { UI.tab.sangeet = t; renderAll(); });
  tb.classList.add('noprint');
  if (tab === 'reh') return [head, tb, sgRehearsals()];
  if (tab === 'live') return [head, tb, sgLive(P)];
  if (!P.rows.length) {
    return [head, tb, el('<div class="card"><div class="empty"><p style="font-size:16px;color:var(--ink);margin:0 0 6px">No performances yet.</p><p style="margin:0">Add the first one, even if the song isn’t decided. Cousins, parents, the couple: one row each.</p></div></div>')];
  }
  const fs = S.functions.filter(f => f.name && f.active !== 'No');
  const bar = el('<div class="bar noprint"><label class="note">Function <select class="sel" data-fn><option value="">Pick one</option>' + fs.map(f => '<option value="' + esc(f.id) + '"' + (fn === f ? ' selected' : '') + '>' + esc(f.name) + '</option>').join('') + '</select></label><label class="note">First act at <input class="inp" type="time" data-st value="' + esc(set.start || '') + '"></label><label class="note">Gap <input class="inp" type="number" inputmode="numeric" min="0" max="15" data-gp style="width:64px" value="' + P.gap + '"> min</label><span style="flex:1"></span>' +
    (RO() ? '' : '<button class="btn ghost" data-sug>Suggest an order</button><button class="btn ghost" data-rs>Put on Run Sheet</button>') + '<button class="btn ghost" data-pr>🖨️ Print</button><button class="btn ghost" data-wa>💬 Send to DJ</button></div>');
  $('[data-fn]', bar).onchange = e => sgSet('fn', e.target.value);
  $('[data-st]', bar).onchange = e => sgSet('start', e.target.value);
  $('[data-gp]', bar).onchange = e => sgSet('gap', Math.min(15, Math.max(0, num(e.target.value))));
  $('[data-pr]', bar).onclick = () => window.print();
  $('[data-wa]', bar).onclick = () => { const dj = S.vendors.find(v => v.decision === 'Selected' && /dj|music|sound/i.test(v.line + ' ' + v.vendor)); msgPicker({ phone: dj ? dj.phone : '', title: 'Send the running order' + (dj ? ' to ' + (dj.vendor || dj.contact) : ''), choices: [['', 'Running order', sangeetText(S, (fn ? fn.name : 'Sangeet') + ' of ' + names())]] }); };
  if (!RO()) {
    $('[data-sug]', bar).onclick = () => { const was = P.rows.map(r => r.p.id).join(), nx = sangeetSuggest(P.rows.map(r => r.p)); if (nx.map(p => p.id).join() === was) return toast('This order already works well'); sgChange('Changed the order', () => nx.forEach((p, i) => { S.perfs.find(x => x.id === p.id).ord = i + 1; }), 'New order: sides take turns, and no one dances twice in a row where possible'); };
    $('[data-rs]', bar).onclick = () => {
      if (!fn) return toast('Pick the function first'); if (!on('runsheet')) return toast('Switch the Run Sheet on in Features first');
      sgChange('Put the performances on the Run Sheet', () => {
        const keep = new Set(P.rows.map(r => 'pf_' + r.p.id));
        S.runsheet = S.runsheet.filter(r => String(r.id).slice(0, 3) !== 'pf_' || keep.has(r.id));
        P.rows.forEach(r => { const id = 'pf_' + r.p.id, v = { fn: fn.name, time: r.at == null ? '' : hmOf(r.at), activity: 'Performance: ' + (r.p.title || r.p.who || ''), who: r.p.lead || '', loc: 'Stage', notes: r.p.song ? 'Song: ' + r.p.song : '' }, at = S.runsheet.find(x => x.id === id); if (at) Object.assign(at, v); else S.runsheet.push(Object.assign({ id, status: 'Pending' }, v)); });
      }, 'On the Run Sheet. Press it again after you change the order');
    };
  }
  const ready = S.perfs.filter(p => p.status === 'Ready').length, tw = P.rows.filter(r => r.twice.length).length;
  const stats = el('<div class="seatstat"><span><b>' + P.rows.length + '</b> performances</span><span><b>' + minWords(P.total) + '</b> in all' + (P.end != null ? ', ends about ' + hm(P.end) : '') + '</span><span class="' + (ready === P.rows.length ? 'good' : '') + '"><b>' + ready + '</b> ready</span>' + (tw ? '<span class="warn"><b>' + tw + '</b> quick change' + (tw > 1 ? 's' : '') + '</span>' : '') + '</div>');
  const list = el('<ol class="sglist"></ol>');
  P.rows.forEach((r, i) => {
    const p = r.p, u = safeUrl(p.link);
    list.appendChild(el('<li data-id="' + esc(p.id) + '" draggable="' + !RO() + '"><span class="sgt">' + (r.at == null ? i + 1 : esc(hm(r.at))) + '</span><div class="sgb"><b>' + esc(p.title || 'Performance') + '</b><small>' + [p.who, perfMins(p) + ' min', p.side].filter(Boolean).map(esc).join(' · ') + '</small><small>🎵 ' + (p.song ? esc(p.song) : '<i>Song not decided</i>') + (u ? ' <a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">Listen</a>' : '') + '</small>' + (r.twice.length ? '<small class="sgw">Dances in the act before this too: ' + esc(r.twice.map(n => n.replace(/(^|\s)\S/g, c => c.toUpperCase())).join(', ')) + '</small>' : '') + '</div><span class="sgx noprint">' + pill(p.status || 'Idea', p.status === 'Ready' ? 'ok' : p.status === 'Practising' ? 'warn' : '') + (RO() ? '' : '<button class="btn sm ghost" data-up' + (i ? '' : ' disabled') + ' aria-label="Move ' + esc(p.title) + ' earlier">↑</button><button class="btn sm ghost" data-dn' + (i < P.rows.length - 1 ? '' : ' disabled') + ' aria-label="Move ' + esc(p.title) + ' later">↓</button><button class="btn sm ghost" data-ed>Edit</button>') + '</span></li>'));
  });
  const reorder = (from, to) => { const a = P.rows.map(r => r.p.id); a.splice(to, 0, a.splice(from, 1)[0]); sgChange('Moved a performance', () => a.forEach((id, i) => { S.perfs.find(x => x.id === id).ord = i + 1; }), 'Moved. Times updated'); };
  list.onclick = e => {
    const li = e.target.closest('li'); if (!li || RO()) return; const i = P.rows.findIndex(r => r.p.id === li.dataset.id);
    if (e.target.closest('[data-up]')) reorder(i, i - 1); else if (e.target.closest('[data-dn]')) reorder(i, i + 1); else if (e.target.closest('[data-ed]')) perfEdit(P.rows[i].p);
  };
  list.addEventListener('dragstart', e => { const li = e.target.closest('li'); if (li && li.dataset.id) { e.dataTransfer.setData('text/plain', 'pf:' + li.dataset.id); e.dataTransfer.effectAllowed = 'move'; } });
  list.addEventListener('dragover', e => { const li = e.target.closest('li'); if (li && !RO()) { e.preventDefault(); $$('.drop', list).forEach(z => z.classList.remove('drop')); li.classList.add('drop'); } });
  list.addEventListener('drop', e => { const li = e.target.closest('li'), v = e.dataTransfer.getData('text/plain'); if (!li || v.slice(0, 3) !== 'pf:') return; e.preventDefault(); const a = P.rows.findIndex(r => r.p.id === v.slice(3)), b = P.rows.findIndex(r => r.p.id === li.dataset.id); if (a >= 0 && b >= 0 && a !== b) reorder(a, b); });
  const title = el('<div class="sgprint"><h1>' + esc(names()) + '</h1><p>' + esc(fn ? fn.name : 'Sangeet') + ' running order</p></div>');
  return [head, tb, bar, stats, title, list];
};

function perfEdit(p) {
  const isNew = !p; p = p || { mins: 4, status: 'Idea' };
  const m = modal('<h2>' + (isNew ? 'Add a performance' : 'Edit performance') + '</h2><label class="field">What is it?<input class="inp" data-k="title" maxlength="80" placeholder="e.g. Cousins’ group dance"></label><label class="field" style="margin-top:8px">Who performs? (names separated by commas)<input class="inp" data-k="who" maxlength="300" placeholder="Riya, Kabir, Dadi ji"></label>' +
    '<div class="row2" style="margin-top:8px"><label class="field" style="flex:2;min-width:180px">Song<input class="inp" data-k="song" maxlength="120"></label><label class="field">Minutes<input class="inp" type="number" inputmode="decimal" min="1" max="60" step="0.5" style="width:90px" data-k="mins"></label></div><label class="field" style="margin-top:8px">Link to the track (optional)<input class="inp" type="url" data-k="link" maxlength="300" placeholder="https://"></label>' +
    '<div class="row2" style="margin-top:8px"><label class="field">Side<select class="sel" data-k="side"><option value=""></option>' + L('Side').map(x => '<option>' + esc(x) + '</option>').join('') + '</select></label><label class="field">How far along?<select class="sel" data-k="status">' + PERF_ST.map(x => '<option>' + x + '</option>').join('') + '</select></label></div>' +
    '<div class="row2" style="margin-top:8px"><label class="field">Person in charge<input class="inp" data-k="lead" maxlength="60"></label><label class="field">Their phone<input class="inp" type="tel" data-k="phone" maxlength="20"></label></div><label class="field" style="margin-top:8px">Notes for the DJ or anchor<input class="inp" data-k="notes" maxlength="200" placeholder="e.g. start from 0:45, needs two chairs"></label>' +
    '<div class="bar" style="justify-content:space-between;margin-top:14px">' + (isNew ? '<span></span>' : '<button class="btn danger" data-del>Delete</button>') + '<span><button class="btn" data-x>Cancel</button> <button class="btn pri" data-ok>' + (isNew ? 'Add' : 'Save') + '</button></span></div>');
  $$('[data-k]', m).forEach(i => { i.value = p[i.dataset.k] == null ? '' : p[i.dataset.k]; });
  $('[data-x]', m).onclick = () => m.remove();
  if (!isNew) $('[data-del]', m).onclick = () => { m.remove(); sgChange('Deleted “' + (p.title || 'a performance') + '”', () => { S.perfs = S.perfs.filter(x => x.id !== p.id); S.rehears.forEach(r => { if (r.perf === p.id) r.perf = ''; }); S.runsheet = S.runsheet.filter(r => r.id !== 'pf_' + p.id); }); };
  $('[data-ok]', m).onclick = () => {
    const v = {}; $$('[data-k]', m).forEach(i => { v[i.dataset.k] = i.value.trim(); });
    if (!v.title && !v.who) { toast('Say what it is, or who performs'); return; }
    if (!v.title) v.title = v.who; v.mins = num(v.mins) > 0 ? Math.min(60, num(v.mins)) : 4;
    if (v.link && !safeUrl(v.link)) { toast('The link should start with https://'); return; }
    m.remove();
    sgChange((isNew ? 'Added “' : 'Saved “') + v.title + '”', () => { if (isNew) S.perfs.push(Object.assign({ id: uid(), ord: Math.max(0, ...S.perfs.map(x => num(x.ord))) + 1 }, v)); else Object.assign(S.perfs.find(x => x.id === p.id), v); });
  };
  setTimeout(() => { const i = $('[data-k=title]', m); if (i && isNew) i.focus(); }, 30);
}

/* ----- rehearsals ----- */
function rehText(r) {
  const p = S.perfs.find(x => x.id === r.perf);
  return 'Namaste 🙏\n\nRehearsal for ' + (p ? '*' + p.title + '*' : 'all the performances') + ' at ' + names() + '’s sangeet:\n📅 ' + (r.date ? dlong(r.date) : 'date to be decided') + (r.time ? ', ' + hm12(r.time) : '') + (r.place ? '\n📍 ' + r.place : '') + (p && p.song ? '\n🎵 ' + p.song + (safeUrl(p.link) ? '\n' + safeUrl(p.link) : '') : '') + (r.notes ? '\n📝 ' + r.notes : '') + '\n\nPlease be on time!';
}
function sgRehearsals() {
  const list = S.rehears.slice().sort((a, b) => ((a.date || '9') + (a.time || '')).localeCompare((b.date || '9') + (b.time || ''))), now = fd(today());
  if (!list.length) return el('<div class="card"><div class="empty">No rehearsals yet. Add a date and place, then send it to everyone on WhatsApp.</div></div>');
  const box = el('<ol class="sglist"></ol>');
  list.forEach(r => {
    const p = S.perfs.find(x => x.id === r.perf), past = r.date && r.date < now;
    box.appendChild(el('<li data-id="' + esc(r.id) + '"' + (past ? ' class="past"' : '') + '><span class="sgt">' + (r.date ? esc(dshow(r.date).replace(/ \d{4}$/, '')) : '–') + '</span><div class="sgb"><b>' + esc(p ? p.title : 'Everyone') + '</b><small>' + [r.time ? hm12(r.time) : '', r.place, p ? p.who : ''].filter(Boolean).map(esc).join(' · ') + '</small>' + (r.notes ? '<small>' + esc(r.notes) + '</small>' : '') + '</div><span class="sgx noprint">' + (past ? '' : '<button class="btn sm" data-wa>💬 Send</button>') + (RO() ? '' : '<button class="btn sm ghost" data-ed>Edit</button>') + '</span></li>'));
  });
  box.onclick = e => { const li = e.target.closest('li'); if (!li) return; const r = S.rehears.find(x => x.id === li.dataset.id), p = S.perfs.find(x => x.id === (r || {}).perf); if (!r) return; if (e.target.closest('[data-ed]')) rehEdit(r); else if (e.target.closest('[data-wa]')) msgPicker({ phone: p ? p.phone : '', title: 'Send the rehearsal', choices: [['', 'Rehearsal', rehText(r)]] }); };
  return box;
}
function rehEdit(r) {
  const isNew = !r; r = r || {};
  const m = modal('<h2>' + (isNew ? 'Add a rehearsal' : 'Edit rehearsal') + '</h2><label class="field">Which performance?<select class="sel" data-k="perf"><option value="">Everyone</option>' + perfOrder(S).map(p => '<option value="' + esc(p.id) + '">' + esc(p.title || p.who) + '</option>').join('') + '</select></label><div class="row2" style="margin-top:8px"><label class="field">Date<input class="inp" type="date" data-k="date"></label><label class="field">Time<input class="inp" type="time" data-k="time"></label></div><label class="field" style="margin-top:8px">Place, or a video call link<input class="inp" data-k="place" maxlength="200"></label><label class="field" style="margin-top:8px">Notes<input class="inp" data-k="notes" maxlength="200"></label>' +
    '<div class="bar" style="justify-content:space-between;margin-top:14px">' + (isNew ? '<span></span>' : '<button class="btn danger" data-del>Delete</button>') + '<span><button class="btn" data-x>Cancel</button> <button class="btn pri" data-ok>' + (isNew ? 'Add' : 'Save') + '</button></span></div>');
  $$('[data-k]', m).forEach(i => { i.value = r[i.dataset.k] || ''; });
  $('[data-x]', m).onclick = () => m.remove();
  if (!isNew) $('[data-del]', m).onclick = () => { m.remove(); sgChange('Deleted a rehearsal', () => { S.rehears = S.rehears.filter(x => x.id !== r.id); }); };
  $('[data-ok]', m).onclick = () => { const v = {}; $$('[data-k]', m).forEach(i => { v[i.dataset.k] = i.value.trim(); }); if (!v.date) { toast('Pick a date'); return; } m.remove(); sgChange(isNew ? 'Added a rehearsal' : 'Saved the rehearsal', () => { if (isNew) S.rehears.push(Object.assign({ id: uid() }, v)); else Object.assign(S.rehears.find(x => x.id === r.id), v); }); };
}

/* ----- on the night: what is on stage, who should get ready ----- */
function sgLive(P) {
  if (!P.rows.length) return el('<div class="card"><div class="empty">Add performances first. On the night, this screen shows who is on stage and who goes next.</div></div>');
  const left = P.rows.filter(r => !r.p.done), now = left[0], next = left[1], third = left[2], n = P.rows.length - left.length;
  const c = el('<div class="sglive"><div class="sq-prog"><i style="width:' + Math.round(n / P.rows.length * 100) + '%"></i></div><p class="note" style="margin:6px 0 0">' + n + ' of ' + P.rows.length + ' done</p>' +
    (now ? '<div class="sgnow"><small>On stage now</small><h2>' + esc(now.p.title) + '</h2>' + (now.p.who ? '<p>' + esc(now.p.who) + '</p>' : '') + '<p>🎵 ' + esc(now.p.song || 'Song not decided') + ' · ' + perfMins(now.p) + ' min</p>' + (now.p.notes ? '<p>📝 ' + esc(now.p.notes) + '</p>' : '') + (RO() ? '' : '<button class="btn pri" data-done>Done, next one</button>') + '</div>' : '<div class="sgnow"><h2>That’s everyone!</h2><p>Every performance is done. Time for the dance floor.</p></div>') +
    (next ? '<div class="card"><div class="note">Get ready</div><b style="font-size:17px">' + esc(next.p.title) + '</b><div class="note">' + esc([next.p.who, next.p.song].filter(Boolean).join(' · ')) + '</div>' + (next.p.phone ? telBtns(next.p.phone, { name: next.p.lead }) : '') + '</div>' : '') + (third ? '<p class="note">Then: ' + esc(third.p.title) + '</p>' : '') + (n && !RO() ? '<button class="btn ghost sm" data-back>Undo the last one</button> <button class="btn ghost sm" data-reset>Start again</button>' : '') + '</div>');
  const set = (p, v) => { S.perfs.find(x => x.id === p.id).done = v; dirty(); renderAll(); };
  if ($('[data-done]', c)) $('[data-done]', c).onclick = () => set(now.p, 1);
  if ($('[data-back]', c)) $('[data-back]', c).onclick = () => set(P.rows.filter(r => r.p.done).pop().p, '');
  if ($('[data-reset]', c)) $('[data-reset]', c).onclick = async () => { if (await ask('Start again?', 'Every performance goes back to “not done”. The order stays as it is.', 'Start again')) { S.perfs.forEach(p => { p.done = ''; }); dirty(); renderAll(); } };
  return c;
}
