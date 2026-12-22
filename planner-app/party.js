/* ---------- a family in one row: the head's name and number, and how many come with them ---------- */

/** One tap for the whole party (used by the Guest List; the grid has already kept the row for Undo). */
function partyRsvp(g, v) {
  partyAnswer(g, v);
  const n = heads(g), e = UNDO[UNDO.length - 1], who = g.name || g.group || 'guest';
  if (e) e.label = 'Changed RSVP of “' + String(who).slice(0, 30) + '”';
  toast(who + ': ' + n + (v === 'C' ? ' coming' : ' not coming'), 'Undo', () => undo(e));
}
/** The "RSVP for all" cell: coming / not coming, for the head and everyone with them. */
function partyBtns(r) {
  const n = heads(r), yes = r.rsvp === 'Confirmed', no = r.rsvp === 'Declined';
  return '<span class="pty"><button data-act="yes" class="btn sm' + (yes ? ' on' : '') + '"' + dis() + ' title="Everyone is coming, to every function they are invited to">✓ ' + n + '</button><button data-act="no" class="btn sm' + (no ? ' off' : '') + '"' + dis() + ' title="Nobody is coming">✕</button></span>';
}

/** Add a family by its head: name, number, +1/+2/+3/+4 or more, and the functions they are invited to. */
function addFamily(side) {
  if (RO()) return;
  const fns = S.functions.filter(f => f.name && f.active !== 'No').map(f => f.name), skip = new Set(); // functions they are not invited to
  let plus = 1, more = false;
  const m = modal('<div class="afam" data-notr><h2>👨‍👩‍👧 ' + hi('Add a family', 'परिवार जोड़ें') + '</h2><p class="note">' + hi('Only the head of the family. The others are counted, no names or numbers needed.', 'सिर्फ़ परिवार के मुखिया। बाकी लोग गिने जाएँगे, नाम या नंबर की ज़रूरत नहीं।') + '</p>' +
    '<div class="row2"><label class="field">' + hi('Head of the family', 'परिवार के मुखिया') + '<input class="inp" data-n autocomplete="off" placeholder="' + hi('e.g. Rakesh Sharma', 'जैसे राकेश शर्मा') + '"></label><label class="field">' + hi('Phone', 'फ़ोन') + '<input class="inp" data-p type="tel" inputmode="tel" autocomplete="off" placeholder="98765 43210"></label></div>' +
    '<div class="field">' + hi('How many come with them?', 'उनके साथ कितने लोग?') + '<div class="chips" data-plus></div></div>' +
    '<label class="field">' + hi('Side', 'पक्ष') + '<select class="sel" data-s><option value="">—</option>' + L('Side').map(x => '<option value="' + esc(x) + '"' + (x === side ? ' selected' : '') + '>' + esc(LANG === 'hi' ? trText(x) : x) + '</option>').join('') + '</select></label>' +
    (fns.length ? '<div class="field">' + hi('Invited to', 'किस-किस में बुलाया है') + '<div class="chips" data-fns></div></div>' : '') +
    '<p class="note" data-sum aria-live="polite"></p>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>' + hi('Close', 'बंद करें') + '</button><button class="btn" data-again>' + hi('Save & add another', 'सेव करें और एक और जोड़ें') + '</button><button class="btn pri" data-ok>' + hi('Save', 'सेव करें') + '</button></div></div>');
  const nm = $('[data-n]', m), tel = $('[data-p]', m), box = $('[data-plus]', m), fb = $('[data-fns]', m);
  const sum = () => { const n = heads({ plus }); $('[data-sum]', m).textContent = hi('Counts as ' + n + (n === 1 ? ' guest' : ' guests') + ' for plates, rooms and cars.', 'खाने, कमरों और गाड़ियों में ' + n + ' मेहमान गिने जाएँगे।'); };
  const draw = () => {
    const chip = (n, t, isOn) => '<button type="button" class="chip' + (isOn ? ' on' : '') + '" aria-pressed="' + isOn + '" data-v="' + n + '">' + t + '</button>';
    box.innerHTML = [0, 1, 2, 3, 4].map(n => chip(n, n ? '+' + n : hi('Just them', 'सिर्फ़ वही'), !more && plus === n)).join('') + chip('more', hi('More', 'ज़्यादा'), more) +
      (more ? ' <input class="inp" data-m type="number" inputmode="numeric" min="0" max="' + PLUS_MAX + '" value="' + plus + '" aria-label="' + hi('How many come with them', 'उनके साथ कितने लोग') + '">' : '');
    if (fb) fb.innerHTML = fns.map((f, i) => '<button type="button" class="chip' + (skip.has(f) ? '' : ' on') + '" aria-pressed="' + !skip.has(f) + '" data-f="' + i + '">' + esc(f) + '</button>').join('');
    sum();
  };
  box.onclick = e => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    more = b.dataset.v === 'more'; plus = more ? Math.max(5, plus) : +b.dataset.v; draw();
    if (more) { const i = $('[data-m]', m); i.focus(); i.select(); }
  };
  box.oninput = e => { if (e.target.dataset.m != null) { plus = plusOf({ plus: e.target.value }); sum(); } };
  if (fb) fb.onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; const f = fns[+b.dataset.f]; if (skip.has(f)) skip.delete(f); else skip.add(f); draw(); };
  const save = () => {
    const name = nm.value.trim(), raw = tel.value.trim();
    if (!name) { toast(hi('Add the name', 'नाम लिखें')); nm.focus(); return false; }
    if (!canAdd('guests', heads({ plus }))) return false;
    const fn = {}; fns.forEach(f => { if (!skip.has(f)) fn[f] = 'Y'; });
    const row = { id: uid(), name, group: '', side: $('[data-s]', m).value, cat: 'Family', age: 'Adult', invited: 'No', rsvp: 'Pending', stay: 'No', transport: 'No', fn, phone: raw && on('phonecheck') ? phoneFmt(raw) : raw, plus: plus || '' };
    S.guests.push(row); UNDO.push({ coll: 'guests', id: row.id, row: null, label: 'Added ' + name, add: true }); undoBtn(); dirty();
    const y = window.scrollY; renderAll(); window.scrollTo(0, y);
    toast(hi('Added', 'जोड़ दिया') + ': ' + name + (plus ? ' +' + plus : ''));
    return true;
  };
  $('[data-x]', m).onclick = () => m.remove();
  $('[data-ok]', m).onclick = () => { if (save()) m.remove(); };
  /* the next family keeps the same side and functions */
  $('[data-again]', m).onclick = () => { if (save()) { nm.value = ''; tel.value = ''; plus = 1; more = false; draw(); nm.focus(); } };
  [nm, tel].forEach(i => { i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (i === nm && !tel.value) tel.focus(); else $('[data-again]', m).click(); } }; });
  draw(); setTimeout(() => nm.focus(), 30);
}
