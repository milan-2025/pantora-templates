/* ---------- Seating: tables for a function, who sits where, and a chart to print or send ----------
 * S.tables: { id, fn (the function's id), name, seats, side, notes }
 * S.seats:  { id, table, guest, n } = n people of one guest row at one table (a big family can be split over tables).
 * Seats of guests who were deleted, or who said no, are kept but not counted; the page offers to clear them.
 */
(function () {
  const g = NAV.find(n => n[0] === 'Guests');
  if (g) g[1].push(['seating', '🪑', 'Seating']);
  const f = { k: 'seating', g: 'Guests', icon: '🪑', label: 'Seating charts', desc: 'Tables for the reception or any function: seat families together in one tap, print the chart and send guests their table.', def: 1 };
  FEATURES.push(f); FEAT[f.k] = f; ROUTE_FEAT[f.k] = f.k;
})();

/** Everyone who may need a seat at a function: one entry per guest row, without those who said no. */
function seatParties(st, fnName, onlyConfirmed) {
  return (st.guests || []).filter(g => g.name || g.group).map(g => ({ g, s: fnState(g, fnName) }))
    .filter(x => x.s && x.s !== 'Declined' && (!onlyConfirmed || x.s === 'Confirmed'))
    .map(x => ({ id: x.g.id, name: x.g.name || x.g.group, group: gk(x.g), side: x.g.side || '', diet: x.g.diet || '', n: heads(x.g), conf: x.s === 'Confirmed' }));
}
/** The tables of one function with who sits there, and who has no seat yet. */
function seatPlan(st, fn, onlyConfirmed) {
  const parties = seatParties(st, fn.name, onlyConfirmed), byId = new Map(parties.map(p => [p.id, p])), left = new Map(parties.map(p => [p.id, p.n]));
  const tables = (st.tables || []).filter(t => t.fn === fn.id).map(t => ({ t, seats: Math.max(0, Math.floor(num(t.seats))), used: 0, who: [] }));
  const tb = new Map(tables.map(x => [x.t.id, x])), stale = [];
  (st.seats || []).forEach(s => {
    const x = tb.get(s.table); if (!x) return;
    const p = byId.get(s.guest);
    if (!p) { stale.push(s); return; }
    const n = Math.min(left.get(p.id), Math.max(1, Math.floor(num(s.n) || 1)));
    if (n <= 0) { stale.push(s); return; }
    left.set(p.id, left.get(p.id) - n); x.used += n; x.who.push({ s, p, n });
  });
  const wait = parties.filter(p => left.get(p.id) > 0).map(p => Object.assign({}, p, { left: left.get(p.id) }));
  return { tables, parties, wait, stale, total: parties.reduce((a, p) => a + p.n, 0), seated: tables.reduce((a, x) => a + x.used, 0), seats: tables.reduce((a, x) => a + x.seats, 0) };
}
/**
 * Seats everyone who has no seat yet. Families stay together, and the two sides are kept at different tables while
 * there is room. A family bigger than any free table is split over as few tables as possible. Returns new seat rows
 * ({ table, guest, n }); people already seated are not moved.
 */
function autoSeat(plan) {
  const T = plan.tables.map(x => { const sides = {}; x.who.forEach(w => { sides[w.p.side] = 1; }); return { id: x.t.id, free: x.seats - x.used, side: x.t.side || '', sides, near: new Set(x.who.map(w => w.p.group)) }; });
  const G = new Map();
  plan.wait.forEach(p => { const k = p.side + '|' + p.group; if (!G.has(k)) G.set(k, { group: p.group, side: p.side, ps: [], n: 0 }); const g = G.get(k); g.ps.push(p); g.n += p.left; });
  const list = Array.from(G.values()).sort((a, b) => b.n - a.n || (a.side + a.group < b.side + b.group ? -1 : 1)), out = [];
  const fits = (t, side) => (!t.side || t.side === side) && Object.keys(t.sides).every(s => s === side);
  const put = (t, p, n) => { out.push({ table: t.id, guest: p.id, n }); t.free -= n; t.sides[p.side] = 1; t.near.add(p.group); };
  list.forEach(g => {
    const room = T.filter(t => t.free >= g.n);
    // Beside relatives already seated, then the tightest table of their own side, then any table.
    const best = arr => arr.slice().sort((a, b) => a.free - b.free)[0];
    const t = best(room.filter(x => x.near.has(g.group))) || best(room.filter(x => fits(x, g.side) && Object.keys(x.sides).length)) || best(room.filter(x => fits(x, g.side))) || best(room.filter(x => !x.side)) || best(room);
    if (t) { g.ps.forEach(p => put(t, p, p.left)); return; }
    g.ps.slice().sort((a, b) => b.left - a.left).forEach(p => {
      let need = p.left;
      while (need > 0) {
        const open = T.filter(x => x.free > 0); if (!open.length) return;
        const near = open.filter(x => x.near.has(g.group)), own = open.filter(x => fits(x, g.side)), pool = near.length ? near : own.length ? own : open;
        const pick = pool.filter(x => x.free >= need).sort((a, b) => a.free - b.free)[0] || pool.slice().sort((a, b) => b.free - a.free)[0];
        const n = Math.min(need, pick.free); put(pick, p, n); need -= n;
      }
    });
  });
  return out;
}

/** The function the page shows: the one picked here before, else the one that already has tables, else the reception. */
function seatFn() {
  const fs = S.functions.filter(f => f.name && f.active !== 'No');
  return fs.find(f => f.id === UI.f.seatFn) || fs.find(f => S.tables.some(t => t.fn === f.id)) || fs.find(f => /reception/i.test(f.name)) || fs.find(f => /wedding|pheras|dinner/i.test(f.name)) || fs[fs.length - 1] || null;
}
/** Every change here is one Undo step, even when it touches many rows. */
function seatChange(label, fn, again) {
  if (RO()) return;
  const t = copy(S.tables), s = copy(S.seats);
  fn();
  const e = { coll: 'tables', label, fn: () => { S.tables = t; S.seats = s; } };
  UNDO.push(e); if (UNDO.length > 40) UNDO.shift(); undoBtn(); dirty();
  const y = window.scrollY; renderAll(); window.scrollTo(0, y);
  toast(again || label, 'Undo', () => undo(e));
}
const seatRow = (table, guest, n) => ({ id: uid(), table, guest, n });
/** Seats n of a party at a table, joining a row they already have there. */
function seatAdd(table, guest, n) {
  const at = S.seats.find(s => s.table === table && s.guest === guest);
  if (at) at.n = num(at.n) + n; else S.seats.push(seatRow(table, guest, n));
}

/** The table seen from above: a chair for each seat, filled when someone sits there. */
function tableSvg(seats, used, over) {
  const n = Math.min(24, Math.max(seats, used, 1)), R = 41, dots = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2 - Math.PI / 2, full = i < used;
    dots.push('<circle cx="' + (50 + R * Math.cos(a)).toFixed(1) + '" cy="' + (50 + R * Math.sin(a)).toFixed(1) + '" r="' + (n > 16 ? 4 : 5.6) + '" fill="' + (full ? (i >= seats ? '#E0675A' : '#1F7A74') : '#fff') + '" stroke="' + (full ? 'none' : '#CDBE9F') + '" stroke-width="1.6"/>');
  }
  return '<svg viewBox="0 0 100 100" width="74" height="74" aria-hidden="true"><circle cx="50" cy="50" r="29" fill="' + (over ? '#FBE4E0' : used >= seats && seats ? '#DDEEEC' : '#FDF0D5') + '"/>' + dots.join('') + '<text x="50" y="51" text-anchor="middle" dominant-baseline="middle" font-family="DM Serif Display,Georgia,serif" font-size="19" fill="#3B1F4A">' + used + '/' + seats + '</text></svg>';
}

VIEWS.seating = function () {
  const fs = S.functions.filter(f => f.name && f.active !== 'No'), fn = seatFn();
  const head = el('<div>' + ph('Seating', 'Tables for a function, and who sits at each one. Families stay together; people who said no are left out.') + '</div>').firstChild;
  head.classList.add('noprint');
  if (!fn) return [head, el('<div class="card"><div class="empty">Add your functions first, then come back to plan the tables.</div></div>')];
  const only = !!UI.f.seatConf, P = seatPlan(S, fn, only), free = P.seats - P.seated, waitN = P.wait.reduce((a, p) => a + p.left, 0);
  const bar = el('<div class="bar noprint"><label class="note" for="seatfn">Function</label><select class="sel" id="seatfn" data-free>' + fs.map(f => '<option value="' + esc(f.id) + '"' + (f === fn ? ' selected' : '') + '>' + esc(f.name) + '</option>').join('') + '</select>' +
    '<label class="chip" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" data-free data-only' + (only ? ' checked' : '') + '> Confirmed only</label><span class="sp" style="flex:1"></span>' +
    (P.tables.length ? '<button class="btn ghost" data-print>🖨️ Print chart</button><button class="btn ghost" data-send>💬 Send tables</button>' : '') + '</div>');
  $('#seatfn', bar).onchange = e => { UI.f.seatFn = e.target.value; UI.f.seatPick = ''; renderAll(); };
  $('[data-only]', bar).onchange = e => { UI.f.seatConf = e.target.checked; renderAll(); };
  if ($('[data-print]', bar)) { $('[data-print]', bar).onclick = () => window.print(); $('[data-send]', bar).onclick = () => seatSend(fn); }
  if (!RO()) { const b = el('<button class="btn pri">+ Add tables</button>'); b.onclick = () => tableAdd(fn); head.appendChild(b); }
  if (!P.tables.length) {
    const need = Math.max(1, Math.ceil(P.total / 10));
    const c = el('<div class="card"><div class="empty"><p style="font-size:16px;color:var(--ink);margin:0 0 6px">No tables for ' + esc(fn.name) + ' yet.</p><p style="margin:0 0 14px">' + (P.total ? P.total + ' guests are ' + (only ? 'confirmed' : 'coming or still to reply') + ', so you need about ' + need + ' tables of 10.' : 'Nobody is invited to this function yet.') + '</p>' + (RO() || !P.total ? '' : '<button class="btn pri" data-mk>Add ' + need + ' tables of 10</button>') + '</div></div>');
    const mk = $('[data-mk]', c); if (mk) mk.onclick = () => seatChange('Added ' + need + ' tables', () => makeTables(fn, need, 10, 'Table'));
    return [head, bar, c];
  }
  const pick = P.wait.find(p => p.id === UI.f.seatPick) || null;
  const stats = el('<div class="seatstat noprint"><span><b>' + P.seated + '</b> of ' + P.total + ' seated</span><span><b>' + P.tables.length + '</b> tables, <b>' + P.seats + '</b> seats</span>' +
    (waitN > free ? '<span class="bad"><b>' + (waitN - free) + '</b> more seats needed</span>' : waitN ? '<span class="warn"><b>' + waitN + '</b> without a seat</span>' : '<span class="good">Everyone has a seat</span>') + '</div>');
  const out = [head, bar, stats];
  if (P.stale.length && !RO()) {
    const b = el('<div class="banner noprint"><span><b>' + P.stale.length + ' seat' + (P.stale.length > 1 ? 's are' : ' is') + ' held</b> for people who ' + (only ? 'haven’t confirmed or are' : 'said no or are') + ' no longer on the list. They aren’t counted.</span><span class="sp"></span><button class="btn sm">Free the seats</button></div>');
    $('button', b).onclick = () => { const ids = new Set(P.stale.map(s => s.id)); seatChange('Freed ' + ids.size + ' seat' + (ids.size > 1 ? 's' : ''), () => { S.seats = S.seats.filter(s => !ids.has(s.id)); }); };
    out.push(b);
  }
  const wrap = el('<div class="seatwrap noprint"></div>');
  /* who has no seat yet */
  const q = (UI.q.seat || '').toLowerCase(), byG = new Map();
  P.wait.filter(p => !q || (p.name + ' ' + p.group).toLowerCase().indexOf(q) >= 0).forEach(p => { if (!byG.has(p.group)) byG.set(p.group, []); byG.get(p.group).push(p); });
  const side = el('<div class="card seatwait"><h3>No seat yet <small>' + waitN + '</small></h3></div>');
  if (P.wait.length) {
    if (!RO()) { const a = el('<button class="btn pri wide" data-auto>Seat everyone for me</button>'); a.disabled = free <= 0; a.onclick = () => { const add = autoSeat(P), n = add.reduce((t, x) => t + x.n, 0); seatChange('Seated ' + n + ' people', () => add.forEach(x => seatAdd(x.table, x.guest, x.n)), 'Seated ' + n + (n < waitN ? '. Add tables for the other ' + (waitN - n) : ' people')); }; side.appendChild(a); }
    if (P.wait.length > 8) { const i = el('<input class="inp" type="search" data-free placeholder="Search a name…" style="width:100%;margin-top:10px">'); i.value = UI.q.seat || ''; i.oninput = () => { UI.q.seat = i.value; const at = i.selectionStart; renderAll(); const n = $('.seatwait input[type=search]'); if (n) { n.focus(); n.setSelectionRange(at, at); } }; side.appendChild(i); }
    side.appendChild(el('<p class="note" style="margin:10px 0 6px">' + (pick ? 'Now tap a table for <b>' + esc(pick.name) + '</b>.' : 'Tap a name, then tap a table. On a computer you can drag.') + '</p>'));
    const ul = el('<div class="seatlist"></div>');
    byG.forEach((ps, g) => {
      const n = ps.reduce((a, p) => a + p.left, 0);
      ul.appendChild(el('<div class="seatg"><div class="seatg-h">' + esc(g) + (ps.length > 1 ? ' <small>' + n + '</small>' : '') + '</div>' + ps.map(p => '<button type="button" class="seatp' + (pick === p ? ' on' : '') + '" data-p="' + esc(p.id) + '" draggable="' + !RO() + '" aria-pressed="' + (pick === p) + '"><span>' + esc(p.name) + '</span>' + (p.left > 1 || p.n > 1 ? '<b>' + p.left + (p.left < p.n ? ' of ' + p.n : '') + '</b>' : '') + (p.conf ? '' : '<i title="Has not replied yet">?</i>') + '</button>').join('') + '</div>'));
    });
    if (!byG.size) ul.appendChild(el('<p class="note">No one by that name is waiting for a seat.</p>'));
    ul.onclick = e => { const b = e.target.closest('[data-p]'); if (!b || RO()) return; UI.f.seatPick = UI.f.seatPick === b.dataset.p ? '' : b.dataset.p; const y = window.scrollY; renderAll(); window.scrollTo(0, y); if (UI.f.seatPick && MOBILE()) { const t = $('.seattabs'); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };
    ul.addEventListener('dragstart', e => { const b = e.target.closest('[data-p]'); if (b) { e.dataTransfer.setData('text/plain', 'p:' + b.dataset.p); e.dataTransfer.effectAllowed = 'move'; } });
    side.appendChild(ul);
  } else side.appendChild(el('<div class="ok-note">Everyone on the list has a seat.</div>'));
  /* the tables */
  const tb = el('<div class="seattabs"></div>');
  P.tables.forEach(x => {
    const over = x.used > x.seats, open = x.seats - x.used;
    const c = el('<div class="seatt' + (over ? ' over' : '') + (pick && open > 0 ? ' can' : '') + '" data-t="' + esc(x.t.id) + '"><div class="seatt-h">' + tableSvg(x.seats, x.used, over) + '<div><b>' + esc(x.t.name || 'Table') + '</b><small>' + (over ? (x.used - x.seats) + ' too many' : open ? open + ' free' : 'Full') + (x.t.side ? ' · ' + esc(x.t.side) : '') + '</small></div>' + (RO() ? '' : '<button class="btn sm ghost" data-edit aria-label="Edit ' + esc(x.t.name || 'table') + '">Edit</button>') + '</div>' +
      (x.t.notes ? '<p class="note" style="margin:4px 0 0">' + esc(x.t.notes) + '</p>' : '') +
      '<ul>' + x.who.map(w => '<li data-s="' + esc(w.s.id) + '" draggable="' + !RO() + '"><span>' + esc(w.p.name) + (w.n > 1 ? ' <b>× ' + w.n + '</b>' : '') + (w.p.diet && !/^(vegetarian|not specified)$/i.test(w.p.diet) ? ' <small>' + esc(w.p.diet) + '</small>' : '') + '</span>' + (RO() ? '' : '<button data-out title="Take off this table" aria-label="Take ' + esc(w.p.name) + ' off this table">×</button>') + '</li>').join('') + '</ul>' +
      (pick && !RO() ? '<button class="btn sm pri wide" data-here' + (open > 0 ? '' : ' disabled') + '>' + (open <= 0 ? 'Full' : 'Seat ' + (pick.left > open ? open + ' of them' : esc(pick.name.split(' ')[0])) + ' here') + '</button>' : '') + '</div>');
    tb.appendChild(c);
  });
  const place = (pid, tid) => { const p = P.wait.find(x => x.id === pid), x = P.tables.find(y => y.t.id === tid); if (!p || !x) return; const n = Math.min(p.left, x.seats - x.used); if (n <= 0) return toast(x.t.name + ' is full'); UI.f.seatPick = ''; seatChange('Seated ' + p.name, () => seatAdd(tid, pid, n), p.name + (n > 1 ? ' (' + n + ')' : '') + ': ' + (x.t.name || 'Table') + (n < p.left ? '. ' + (p.left - n) + ' still need a seat' : '')); };
  const move = (sid, tid) => { const s = S.seats.find(y => y.id === sid), x = P.tables.find(y => y.t.id === tid); if (!s || !x || s.table === tid) return; const n = Math.min(Math.max(1, num(s.n)), x.seats - x.used); if (n <= 0) return toast(x.t.name + ' is full'); seatChange('Moved to ' + (x.t.name || 'a table'), () => { if (n >= num(s.n)) S.seats = S.seats.filter(y => y !== s); else s.n = num(s.n) - n; seatAdd(tid, s.guest, n); }); };
  tb.onclick = e => {
    const c = e.target.closest('[data-t]'); if (!c || RO()) return;
    if (e.target.closest('[data-edit]')) return tableEdit(S.tables.find(t => t.id === c.dataset.t), P);
    const o = e.target.closest('[data-out]'); if (o) { const id = o.closest('[data-s]').dataset.s; return seatChange('Took someone off a table', () => { S.seats = S.seats.filter(s => s.id !== id); }, 'Seat freed'); }
    if (pick) place(pick.id, c.dataset.t);
  };
  tb.addEventListener('dragstart', e => { const li = e.target.closest('[data-s]'); if (li) { e.dataTransfer.setData('text/plain', 's:' + li.dataset.s); e.dataTransfer.effectAllowed = 'move'; } });
  tb.addEventListener('dragover', e => { const c = e.target.closest('[data-t]'); if (c && !RO()) { e.preventDefault(); $$('.drop', tb).forEach(z => { if (z !== c) z.classList.remove('drop'); }); c.classList.add('drop'); } });
  tb.addEventListener('dragleave', e => { const c = e.target.closest('[data-t]'); if (c && !c.contains(e.relatedTarget)) c.classList.remove('drop'); });
  tb.addEventListener('drop', e => { const c = e.target.closest('[data-t]'); if (!c || RO()) return; e.preventDefault(); const v = e.dataTransfer.getData('text/plain'); if (v.slice(0, 2) === 'p:') place(v.slice(2), c.dataset.t); else if (v.slice(0, 2) === 's:') move(v.slice(2), c.dataset.t); });
  wrap.appendChild(side); wrap.appendChild(tb); out.push(wrap, seatSheet(fn, P));
  return out;
};

/** The printed chart: table by table, then every name in A to Z order for the welcome desk. Only on paper. */
function seatSheet(fn, P) {
  const rows = [];
  P.tables.forEach(x => x.who.forEach(w => rows.push([w.p.name, w.n, x.t.name || 'Table'])));
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  return el('<div class="print-sheet seatprint"><h1>' + esc(names()) + '</h1><div class="d">Seating · ' + esc(fn.name) + (fn.date ? ' · ' + esc(dlong(fn.date)) : '') + '</div><div class="seatcols">' +
    P.tables.map(x => '<div class="seatbox"><b>' + esc(x.t.name || 'Table') + '</b> <small>' + x.used + ' of ' + x.seats + '</small><ul>' + x.who.map(w => '<li>' + esc(w.p.name) + (w.n > 1 ? ' × ' + w.n : '') + '</li>').join('') + '</ul></div>').join('') + '</div>' +
    '<h3>Find your table</h3><table><tr><th>Name</th><th>People</th><th>Table</th></tr>' + rows.map(r => '<tr><td>' + esc(r[0]) + '</td><td>' + r[1] + '</td><td><b>' + esc(r[2]) + '</b></td></tr>').join('') + '</table></div>');
}

function makeTables(fn, n, seats, name) {
  const used = new Set(S.tables.filter(t => t.fn === fn.id).map(t => t.name)); let k = 1;
  for (let i = 0; i < n; i++) { while (used.has(name + ' ' + k)) k++; const nm = name + ' ' + k; used.add(nm); S.tables.push({ id: uid(), fn: fn.id, name: nm, seats, side: '' }); }
}
function tableAdd(fn) {
  const m = modal('<h2>Add tables</h2><p class="note" style="margin-top:0">For ' + esc(fn.name) + '. You can rename each one afterwards.</p><div class="row2"><label class="field">How many<input class="inp" type="number" inputmode="numeric" min="1" max="100" value="5" data-n></label><label class="field">Seats at each<input class="inp" type="number" inputmode="numeric" min="1" max="60" value="10" data-s></label><label class="field">Name<input class="inp" data-m value="Table" maxlength="30"></label></div>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Add</button></div>');
  $('[data-x]', m).onclick = () => m.remove();
  $('[data-ok]', m).onclick = () => { const n = Math.min(100, Math.max(1, Math.floor(num($('[data-n]', m).value)))), s = Math.min(60, Math.max(1, Math.floor(num($('[data-s]', m).value)))), nm = $('[data-m]', m).value.trim() || 'Table'; m.remove(); seatChange('Added ' + n + ' table' + (n > 1 ? 's' : ''), () => makeTables(fn, n, s, nm)); };
}
function tableEdit(t, P) {
  if (!t) return;
  const has = S.seats.filter(s => s.table === t.id).length;
  const m = modal('<h2>' + esc(t.name || 'Table') + '</h2><div class="row2"><label class="field">Name<input class="inp" data-n maxlength="40"></label><label class="field">Seats<input class="inp" type="number" inputmode="numeric" min="1" max="60" data-s></label><label class="field">Keep for<select class="sel" data-d><option value="">Anyone</option>' + L('Side').map(x => '<option' + (x === t.side ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label></div><label class="field" style="margin-top:8px">Note<input class="inp" data-o maxlength="120" placeholder="e.g. near the stage, wheelchair space"></label>' +
    '<div class="bar" style="justify-content:space-between;margin-top:14px"><button class="btn danger" data-del>Delete table</button><span><button class="btn" data-x>Cancel</button> <button class="btn pri" data-ok>Save</button></span></div>');
  $('[data-n]', m).value = t.name || ''; $('[data-s]', m).value = t.seats || ''; $('[data-o]', m).value = t.notes || '';
  $('[data-x]', m).onclick = () => m.remove();
  $('[data-del]', m).onclick = () => { m.remove(); seatChange('Deleted ' + (t.name || 'a table'), () => { S.tables = S.tables.filter(x => x.id !== t.id); S.seats = S.seats.filter(s => s.table !== t.id); }, 'Deleted ' + (t.name || 'the table') + (has ? '. Its guests need a new seat' : '')); };
  $('[data-ok]', m).onclick = () => { const v = { name: $('[data-n]', m).value.trim() || t.name, seats: Math.min(60, Math.max(1, Math.floor(num($('[data-s]', m).value) || 1))), side: $('[data-d]', m).value, notes: $('[data-o]', m).value.trim() }; m.remove(); seatChange('Saved ' + v.name, () => { const r = S.tables.find(x => x.id === t.id); if (r) Object.assign(r, v); }); };
}

/** Each seated guest's tables at a function: { guestId: "Table 4" } (or "Table 4 and Table 5"). */
function tablesOf(st, fn) {
  const m = {}; seatPlan(st, fn, false).tables.forEach(x => x.who.forEach(w => { (m[w.p.id] = m[w.p.id] || []).push(x.t.name || 'your table'); }));
  Object.keys(m).forEach(k => { m[k] = Array.from(new Set(m[k])).join(' and '); }); return m;
}
/** Tells guests their table on WhatsApp, one message per phone number. */
function seatSend(fn) {
  const tb = tablesOf(S, fn), by = new Map();
  S.guests.forEach(g => { if (!tb[g.id] || !phoneDigits(g.phone) || !phoneOk(g.phone)) return; const k = pkey(g.phone); if (!by.has(k)) by.set(k, { phone: g.phone, name: g.name || g.group, t: new Set() }); by.get(k).t.add(tb[g.id]); });
  const list = Array.from(by.values()), noNum = S.guests.filter(g => tb[g.id] && !(phoneDigits(g.phone) && phoneOk(g.phone))).length;
  const text = x => 'Namaste ' + x.name + ' 🙏\n\nFor the ' + fn.name + ' of ' + names() + (fn.date ? ' on ' + dlong(fn.date) : '') + ', you are at *' + Array.from(x.t).join(' and ') + '*.\n\nSee you there!';
  const m = modal('<h2>Send guests their table</h2><p class="note" style="margin-top:0">WhatsApp opens with the message ready. One message per number.' + (noNum ? ' ' + noNum + ' seated guest' + (noNum > 1 ? 's have' : ' has') + ' no number.' : '') + '</p>' + (list.length ? '<ul class="plist2 slices">' + list.map(x => '<li><span><b>' + esc(x.name) + '</b><small>' + esc(Array.from(x.t).join(', ')) + '</small></span><a class="btn sm" data-w target="_blank" rel="noopener" href="' + esc(waHref(x.phone, text(x))) + '">💬 Send</a></li>').join('') + '</ul>' : '<p>No seated guest has a phone number yet.</p>') + '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Close</button></div>');
  $('[data-x]', m).onclick = () => m.remove();
  $$('[data-w]', m).forEach(a => a.addEventListener('click', () => { a.textContent = '✓ Opened'; }));
}
