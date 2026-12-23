/* ---------- select many rows and change them together; merge duplicate guests ---------- */
const pkBlank = v => v == null || v === '' || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
const pkName = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const FN_RANK = { Y: 1, N: 2, C: 3 };

/** The guests the Guest List flags as possible duplicates, in groups: each group is probably one guest entered more than once.
 *  Same rules as guestIssues: the same name, or one number shared by two different families with different names. */
function dupGroups(G) {
  const up = new Map(), top = id => { while (up.get(id) !== id) id = up.get(id); return id; };
  const join = (a, b) => { const x = top(a), y = top(b); if (x !== y) up.set(y, x); };
  G.forEach(g => up.set(g.id, g.id));
  const byName = new Map(), byPhone = new Map();
  G.forEach(g => {
    const n = pkName(g.name);
    if (n) { if (byName.has(n)) join(byName.get(n), g.id); else byName.set(n, g.id); }
    const p = phoneDigits(g.phone);
    if (p) { const prev = byPhone.get(p); if (prev && gk(prev) !== gk(g) && pkName(prev.name) !== n) join(prev.id, g.id); else if (!prev) byPhone.set(p, g); }
  });
  const out = new Map();
  G.forEach(g => { const t = top(g.id); if (!out.has(t)) out.set(t, []); out.get(t).push(g); });
  return [...out.values()].filter(a => a.length > 1);
}
const pkNote = (m, s) => { const n = String(m.notes || ''); if (n.indexOf(s) < 0) m.notes = n ? n + ' · ' + s : s; };
/** One guest made from several rows: the first one entered is kept where it stands, its empty fields are filled from the others,
 *  per-function answers keep the strongest (confirmed, then declined, then invited), and other names, numbers and notes go into Notes. */
function mergeGuests(rows) {
  const base = rows[0], m = JSON.parse(JSON.stringify(base));
  rows.forEach(r => {
    if (r === base) return;
    Object.keys(r).forEach(k => {
      const v = r[k]; if (k === 'id' || pkBlank(v)) return;
      if (k === 'fn') { m.fn = m.fn || {}; Object.keys(v).forEach(f => { if ((FN_RANK[v[f]] || 0) > (FN_RANK[m.fn[f]] || 0)) m.fn[f] = v[f]; }); return; }
      if (k === 'plus') { m.plus = Math.max(Number(m.plus) || 0, Number(v) || 0) || ''; return; }
      if (pkBlank(m[k])) { m[k] = typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; return; }
      if (k === 'invited' && v === 'Yes') m.invited = 'Yes';
      else if (k === 'notes') pkNote(m, String(v));
      else if ((k === 'name' || k === 'group' || k === 'city') && pkName(v) !== pkName(m[k])) pkNote(m, 'Also: ' + v);
      else if (k === 'phone' && phoneDigits(v) !== phoneDigits(m.phone)) pkNote(m, 'Also: ' + v);
    });
  });
  return { keep: base.id, row: m, drop: rows.filter(r => r !== base).map(r => r.id) };
}
/** Copies of the rows with these ids, with where each stood, so restoreRows can put them back exactly. */
const snapRows = (rows, ids) => rows.map((r, idx) => ({ r, idx })).filter(x => ids.has(x.r.id)).map(x => ({ row: JSON.parse(JSON.stringify(x.r)), idx: x.idx }));
function restoreRows(rows, snaps) {
  snaps.slice().sort((a, b) => a.idx - b.idx).forEach(s => {
    const at = rows.findIndex(r => r.id === s.row.id), row = JSON.parse(JSON.stringify(s.row));
    if (at >= 0) rows[at] = row; else rows.splice(Math.min(s.idx, rows.length), 0, row);
  });
}
/** Merge these groups in place: one row stays for each group, the rest go. Returns the snapshots to undo it. */
function mergeInto(rows, groups) {
  const ids = new Set(); groups.forEach(gr => gr.forEach(r => ids.add(r.id)));
  const snaps = snapRows(rows, ids);
  groups.forEach(gr => {
    const res = mergeGuests(gr), at = rows.findIndex(r => r.id === res.keep), drop = new Set(res.drop);
    if (at >= 0) rows[at] = res.row;
    for (let i = rows.length - 1; i >= 0; i--) if (drop.has(rows[i].id)) rows.splice(i, 1);
  });
  return snaps;
}
const PK_TYPES = ['text', 'sel', 'rating', 'num', 'money', 'date', 'time', 'chk', 'fn'];
/** Columns that can take one value for many rows: not calculated ones, phone numbers or the row's own name. */
const pkCols = cols => cols.filter(c => PK_TYPES.indexOf(c.t) >= 0 && !c.noBulk && !c.sticky);
const pkLabel = c => c.t === 'fn' ? c.k + ' (invited / confirmed)' : c.label;
function pkSet(r, c, v) {
  if (c.t === 'fn') { r.fn = r.fn || {}; if (v) r.fn[c.k] = v; else delete r.fn[c.k]; return; }
  r[c.k] = c.t === 'num' || c.t === 'money' || c.t === 'rating' ? (v === '' ? '' : +v) : c.t === 'chk' ? (v === 'Yes' ? c.on : c.off) : v;
}

/* ---------- the bar that shows while rows are ticked ---------- */
const pkPlural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
function pickBar(G) {
  const bar = G.bar, n = G.pick.size;
  if (RO() || (!n && !G.picking())) { bar.className = 'pickbar noprint'; bar.innerHTML = ''; return; }
  const shown = G.visible().length, cols = pkCols(G.cols()), own = G.cfg.bulk || [];
  const who = cols.find(c => c.k === 'who' && c.t === 'sel'), acts = own.concat(who && !own.some(b => b.set === 'who') ? [{ label: '👤 Assign to…', set: 'who' }] : []);
  bar.className = 'pickbar noprint on';
  bar.innerHTML = '<b>' + n + ' selected</b>' + (n < shown ? '<button class="btn sm ghost" data-pk="all">Select all ' + shown + '</button>' : '') + (n ? '<button class="btn sm ghost" data-pk="none">Clear</button>' : '') + '<span class="sp"></span>' +
    (n ? acts.map((b, i) => '<button class="btn sm" data-pk="x' + i + '">' + esc(b.label) + '</button>').join('') + (cols.length ? '<button class="btn sm" data-pk="set">✏️ Change a column</button>' : '') + (G.cfg.noDel ? '' : '<button class="btn sm danger" data-pk="del">🗑 Delete</button>') : '<span class="pk-hint">Tick the rows you want to change</span>') +
    '<button class="btn sm ghost" data-pk="done" title="Stop selecting">✕</button>';
  bar.onclick = e => {
    const b = e.target.closest('[data-pk]'); if (!b) return;
    const k = b.dataset.pk;
    if (k === 'all') { G.visible().forEach(r => G.pick.add(r.id)); G.update(); }
    else if (k === 'none') { G.pick.clear(); G.update(); }
    else if (k === 'done') G.stop();
    else if (k === 'del') pickDel(G);
    else if (k === 'set') pickSet(G);
    else if (k[0] === 'x') { const a = acts[+k.slice(1)]; if (a.set) pickSet(G, a.set); else pickApply(G, a.done || a.label.replace(/^\W+/, ''), a.fn); }
  };
}
/** Change every ticked row with fn(row), as one step that one Undo reverses. */
function pickApply(G, label, fn, own) {
  if (RO()) return;
  const rows = S[G.coll], ids = new Set(G.pick), snaps = snapRows(rows, ids), hit = rows.filter(r => ids.has(r.id));
  hit.forEach(r => {
    const before = JSON.parse(JSON.stringify(r)); fn(r);
    if (G.cfg.onChange) Object.keys(Object.assign({}, before, r)).forEach(k => { if (JSON.stringify(before[k]) !== JSON.stringify(r[k])) G.cfg.onChange(r, k, before[k], true); });
  });
  pickDone(G, label + ' · ' + pkPlural(hit.length, 'row'), snaps, own);
}
function pickDone(G, label, snaps, own) {
  const coll = G.coll, u = undoFn(label, () => restoreRows(S[coll], snaps));
  dirty(); G.rebuild();
  if (!(own && own())) toast(label, 'Undo', () => undo(u));
}
async function pickDel(G) {
  const n = G.pick.size; if (!n || RO()) return;
  if (n > 3 && !(await ask('Delete ' + pkPlural(n, 'row') + '?', 'You can undo this straight after.', 'Delete ' + n))) return;
  const rows = S[G.coll], ids = new Set(G.pick), snaps = snapRows(rows, ids);
  for (let i = rows.length - 1; i >= 0; i--) if (ids.has(rows[i].id)) rows.splice(i, 1);
  G.pick.clear(); pickDone(G, 'Deleted ' + pkPlural(n, 'row'), snaps);
}
function pkInput(c, rows) {
  if (c.t === 'sel' || c.t === 'rating') {
    const opts = c.t === 'rating' ? ['1', '2', '3', '4', '5'] : [...new Set([].concat(...rows.map(r => (typeof c.opts === 'function' ? c.opts(r) : c.opts) || [])))];
    return '<select data-v><option value="">(empty)</option>' + opts.map(o => '<option>' + esc(o) + '</option>').join('') + '</select>';
  }
  if (c.t === 'fn') return '<select data-v><option value="">(empty)</option><option value="Y">Y · invited</option><option value="C">C · confirmed</option><option value="N">N · declined</option></select>';
  if (c.t === 'chk') return '<select data-v><option>Yes</option><option>No</option></select>';
  const ty = c.t === 'num' || c.t === 'money' ? 'number" step="any' : c.t === 'date' ? 'date' : c.t === 'time' ? 'time' : 'text';
  return '<input type="' + ty + '" data-v' + (c.list ? ' list="' + c.list + '"' : '') + '>';
}
function pickSet(G, key) {
  const cols = pkCols(G.cols()), rows = S[G.coll].filter(r => G.pick.has(r.id)); if (!cols.length || !rows.length) return;
  const n = rows.length, at = cols.findIndex(c => c.k === key), start = at >= 0 ? at : Math.max(0, cols.findIndex(c => c.t === 'sel'));
  const m = modal('<h2>' + (key === 'who' ? '👤 Assign ' : '✏️ Change ') + pkPlural(n, 'row') + '</h2><div class="pkf"><label>Column</label><select data-pc>' + cols.map((c, i) => '<option value="' + i + '"' + (i === start ? ' selected' : '') + '>' + esc(pkLabel(c)) + '</option>').join('') + '</select>' +
    '<label>New value</label><div data-pv></div></div><p class="note">The same value goes into all ' + n + '. Leave it empty to clear the column. One Undo puts everything back.</p><div class="bar" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-n>Cancel</button><button class="btn pri" data-y>Change ' + n + '</button></div>');
  const pc = $('[data-pc]', m), pv = $('[data-pv]', m), y = $('[data-y]', m);
  const sync = () => { const v = $('[data-v]', pv); y.textContent = v && v.value.trim() ? 'Change ' + n : 'Clear it for ' + n; y.classList.toggle('danger', !(v && v.value.trim())); };
  const draw = () => { pv.innerHTML = pkInput(cols[+pc.value], rows); const v = $('[data-v]', pv); if (v) { v.focus(); v.oninput = v.onchange = sync; } sync(); };
  pc.onchange = draw; draw();
  $('[data-n]', m).onclick = () => m.remove();
  $('[data-y]', m).onclick = () => {
    const c = cols[+pc.value], v = $('[data-v]', pv).value.trim(); m.remove();
    pickApply(G, (v ? pkLabel(c) + ' → ' + v.slice(0, 24) : 'Cleared ' + pkLabel(c).toLowerCase()), r => pkSet(r, c, v), G.cfg.bulkDone ? () => G.cfg.bulkDone(c.k, v) : null);
  };
}

/* ---------- merge duplicate guests ---------- */
const mgLine = g => [g.name || '(no name)', g.group && g.group !== g.name ? g.group : '', g.phone, g.side, g.rsvp, g.city].filter(Boolean).map(esc).join(' · ');
function mergeDupes(after) {
  if (RO()) return;
  const skip = new Set(), keyOf = gr => gr.map(r => r.id).sort().join(','), fresh = () => dupGroups(S.guests).filter(gr => !skip.has(keyOf(gr)));
  let groups = fresh();
  if (!groups.length) return toast('No possible duplicates left ✔');
  const m = modal('<h2>🔗 Merge duplicate guests</h2><p class="note">Each box looks like one guest entered more than once. Merging keeps the one entered first and fills its empty fields from the others. Nothing filled in is lost: other names, numbers and notes go into Notes.</p><div data-mg></div>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-n>Close</button><button class="btn pri" data-all></button></div>');
  const list = $('[data-mg]', m), all = $('[data-all]', m);
  const draw = () => {
    list.innerHTML = groups.map((gr, i) => '<div class="mgg"><div class="mgr">' + gr.map(g => '<div>• ' + mgLine(g) + '</div>').join('') + '</div><div class="mgres">→ ' + mgLine(mergeGuests(gr).row) + '</div>' +
      '<button class="btn sm pri" data-one="' + i + '">Merge these ' + gr.length + '</button> <button class="btn sm ghost" data-skip="' + i + '">Not the same person</button></div>').join('') || '<p class="note">Nothing left to merge.</p>';
    const n = groups.length; all.textContent = 'Merge all ' + n + ' groups'; all.style.display = n > 1 ? '' : 'none';
  };
  const run = grs => {
    // Seats held by a row that goes move to the row that stays.
    const seats = JSON.parse(JSON.stringify(S.seats || [])), to = {}; grs.forEach(gr => gr.slice(1).forEach(g => { to[g.id] = gr[0].id; }));
    (S.seats || []).forEach(s => { if (to[s.guest]) s.guest = to[s.guest]; });
    const snaps = mergeInto(S.guests, grs), gone = grs.reduce((s, g) => s + g.length - 1, 0), label = 'Merged ' + pkPlural(gone, 'duplicate guest');
    const u = undoFn(label, () => { restoreRows(S.guests, snaps); S.seats = seats; }); dirty(); if (after) after();
    toast(label, 'Undo', () => undo(u));
    groups = fresh(); if (!groups.length) m.remove(); else draw();
  };
  list.onclick = e => {
    const o = e.target.closest('[data-one]'), s = e.target.closest('[data-skip]');
    if (o) run([groups[+o.dataset.one]]); else if (s) { skip.add(keyOf(groups[+s.dataset.skip])); groups = fresh(); draw(); }
  };
  all.onclick = () => run(groups);
  $('[data-n]', m).onclick = () => m.remove();
  draw();
}
