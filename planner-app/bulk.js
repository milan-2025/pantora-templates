/* ---------- bulk import of contacts: paste from Excel, a contacts file (.vcf / .csv / .xlsx) or the phone's own contacts ---------- */
// One window, used by the Guest List and by Contacts → Family & team. Every way in fills the same table,
// so the person checks the names and numbers before anything is added. Nothing in the plan changes until "Add".

/** What each list keeps. 'x' is the third column: family for guests, role for family & team. */
const BULK = {
  guests: { one: 'guest', many: 'guests', x: ['group', 'Family / group', 'e.g. Sharma family'], city: true },
  people: { one: 'person', many: 'people', x: ['role', 'Role / relation', 'e.g. Bride’s mama'], city: false }
};
const BULK_SHOW = 400; // rows drawn at once; search finds the rest

/* --- reading text --- */

/** Rows of cells from pasted text: tabs from Excel / Google Sheets, else commas or semicolons (a .csv). Quotes are honoured. */
function bulkTable(text) {
  text = String(text || '').replace(/^﻿/, '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  if (!text.trim()) return [];
  const first = text.split('\n', 1)[0];
  const sep = first.indexOf('\t') >= 0 ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"' && cell === '') q = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell); rows.push(row);
  return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
}

/** What a header cell is about, or ''. */
function bulkHead(h) {
  h = String(h || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!h) return '';
  if (/^(s ?no|sr ?no|sl ?no|no|#|serial|sr)$/.test(h)) return 'skip';
  if (/label|type|prefix|suffix|nick|phonetic|file as|e ?mail|count|pax|members|no of|number of|qty|total|rsvp|invited|sent/.test(h)) return 'skip';
  if (/(first|given|middle) ?name/.test(h)) return 'first';
  if (/(last|sur|family) ?name|surname/.test(h)) return 'last';
  if (/phone|mobile|mob\b|cell|whatsapp|contact (no|num)|\bnumber\b|\btel\b|\bph\b/.test(h)) return 'phone';
  if (/\bside\b/.test(h)) return 'side';
  if (/note|remark|comment/.test(h)) return 'notes';
  if (/organi[sz]ation|company|\borg\b/.test(h)) return 'role';
  if (/city|town|\bplace\b|location|^address$|\bfrom\b|village/.test(h)) return 'city';
  if (/role|relation|rishta|designation|\bjob\b|work/.test(h)) return 'role';
  if (/family|group|household|parivar|khandan/.test(h)) return 'group';
  if (/name|guest|naam|person|\bwho\b|contact/.test(h)) return 'name';
  return '';
}
const bulkPhoneLike = v => { const s = String(v || ''); return s.replace(/\D/g, '').length >= 7 && !/[a-z]{3}/i.test(s); };

/**
 * Pasted or uploaded rows → contacts. A header row (Name, Mobile, City…) sets the columns; without one,
 * the column that holds phone numbers is the phone and the first column with words is the name.
 * cols: the import table's own column order, used when pasting into a cell that isn't the first one.
 */
function bulkFromTable(cells, cols, startCol, keepAll) {
  if (!cells.length) return [];
  const width = Math.max.apply(null, cells.map(r => r.length));
  let map = null, body = cells;
  const hk = cells[0].map(bulkHead);
  if (hk.filter(k => k && k !== 'skip').length && !cells[0].some(bulkPhoneLike)) {
    map = hk; body = cells.slice(1);
    if (map.indexOf('name') < 0 && map.indexOf('first') < 0) { const i = map.indexOf(''); if (i >= 0) map[i] = 'name'; }
    // "Guest name | Family name" in an Indian guest list: the family is the group, not a surname.
    if (map.indexOf('name') >= 0) map = map.map((k, i) => k === 'last' && /family/i.test(cells[0][i]) ? 'group' : k);
  } else if (startCol > 0) {
    map = []; for (let i = 0; i < width; i++) map.push(cols[startCol + i] || '');
  } else {
    const share = i => { const v = cells.map(r => r[i]).filter(Boolean); return v.length ? v.filter(bulkPhoneLike).length / v.length : 0; };
    let ph = -1, best = 0.5;
    for (let i = 0; i < width; i++) { const s = share(i); if (s > best) { best = s; ph = i; } }
    const words = i => cells.some(r => /[^\d\s+()\-.]/.test(r[i] || ''));
    const nm = [...Array(width).keys()].find(i => i !== ph && words(i));
    map = [];
    const rest = cols.filter(k => k !== 'name' && k !== 'phone' && k !== 'side');
    for (let i = 0; i < width; i++) map.push(i === ph ? 'phone' : i === nm ? 'name' : (rest.shift() || ''));
  }
  return body.map(r => {
    const o = {}; const first = [], last = [];
    map.forEach((k, i) => {
      const v = (r[i] || '').trim(); if (!v || !k || k === 'skip') return;
      if (k === 'first') first.push(v); else if (k === 'last') last.push(v);
      else if (k === 'phone' && o.phone) o.notes = [o.notes, 'Also: ' + v].filter(Boolean).join(' · ');
      else o[k] = o[k] ? o[k] + ' ' + v : v;
    });
    if (!o.name && (first.length || last.length)) o.name = first.concat(last).join(' ');
    return o;
  }).filter(o => keepAll || o.name || o.phone);
}

/* --- .vcf (vCard 2.1, 3.0 and 4.0: what Android, iPhone, Google and Outlook export) --- */

function vcfDecodeQP(s, charset) {
  const bytes = []; s = s.replace(/=\n/g, '');
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { bytes.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; }
    else { const c = s.charCodeAt(i); if (c < 128) bytes.push(c); else new TextEncoder().encode(s[i]).forEach(b => bytes.push(b)); }
  }
  try { return new TextDecoder(charset || 'utf-8').decode(new Uint8Array(bytes)); } catch (e) { return new TextDecoder('utf-8').decode(new Uint8Array(bytes)); }
}
const vcfUnesc = s => s.replace(/\\n/gi, ' ').replace(/\\([,;:\\])/g, '$1').trim();
/** Split on ; or , that aren't escaped. */
const vcfSplit = (s, ch) => { const out = ['']; for (let i = 0; i < s.length; i++) { if (s[i] === '\\' && i + 1 < s.length) { out[out.length - 1] += s[i] + s[++i]; } else if (s[i] === ch) out.push(''); else out[out.length - 1] += s[i]; } return out; };

/** Contacts in a .vcf file: name, phone (mobile first; other numbers go to notes), organisation as the role, city, note. */
function parseVcf(text) {
  text = String(text || '').replace(/\r\n?/g, '\n');
  // Folded lines start with a space or tab; quoted-printable lines that carry on end in "=" (joined below).
  text = text.replace(/\n[ \t]/g, '');
  const out = [];
  let cur = null;
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    // Quoted-printable soft line breaks: join with the next line.
    while (/ENCODING=QUOTED-PRINTABLE/i.test(line.split(':')[0]) && /=$/.test(line) && i + 1 < lines.length) line = line + '\n' + lines[++i];
    const colon = line.indexOf(':'); if (colon < 0) continue;
    const left = line.slice(0, colon), parts = left.split(';'), key = parts[0].replace(/^[^.]*\./, '').toUpperCase();
    const params = parts.slice(1).join(';').toUpperCase();
    let val = line.slice(colon + 1);
    if (key === 'BEGIN' && /VCARD/i.test(val)) { cur = { tels: [] }; continue; }
    if (key === 'END' && /VCARD/i.test(val)) { if (cur) out.push(cur); cur = null; continue; }
    if (!cur) continue;
    if (/QUOTED-PRINTABLE/.test(params)) { const cs = (params.match(/CHARSET=([\w-]+)/) || [])[1]; val = vcfDecodeQP(val, cs); }
    if (key === 'FN') cur.fn = vcfUnesc(val);
    else if (key === 'N') { const n = vcfSplit(val, ';').map(vcfUnesc); cur.n = [n[3], n[1], n[2], n[0], n[4]].filter(Boolean).join(' '); }
    else if (key === 'TEL') {
      const num = vcfUnesc(val.replace(/^tel:/i, '')).replace(/;.*$/, '');
      if (num) cur.tels.push({ num, score: (/CELL|MOBILE/.test(params) ? 4 : 0) + (/PREF/.test(params) ? 2 : 0) - (/FAX|PAGER/.test(params) ? 9 : 0) - (/WORK/.test(params) ? 1 : 0) });
    }
    else if (key === 'ORG') cur.org = vcfSplit(val, ';').map(vcfUnesc).filter(Boolean).join(', ');
    else if (key === 'TITLE') cur.title = vcfUnesc(val);
    else if (key === 'NOTE') cur.note = vcfUnesc(val);
    else if (key === 'ADR' && !cur.city) cur.city = vcfUnesc(vcfSplit(val, ';')[3] || '');
  }
  return out.map(c => {
    const tels = c.tels.slice().sort((a, b) => b.score - a.score), seen = new Set(), nums = [];
    tels.forEach(t => { const k = phoneDigits(t.num) || t.num; if (!seen.has(k)) { seen.add(k); nums.push(t.num); } });
    const more = nums.slice(1);
    return {
      name: (c.fn || c.n || c.org || '').replace(/\s+/g, ' ').trim(), phone: nums[0] || '',
      role: [c.title, c.org].filter(Boolean).join(', '), group: '', city: c.city || '',
      notes: [c.note, more.length ? 'Also: ' + more.join(', ') : ''].filter(Boolean).join(' · ')
    };
  }).filter(o => o.name || o.phone);
}

/* --- the window --- */

/** Which side a typed value means ("bride", "Ladkiwale"…), or ''. */
function bulkSide(v) {
  const s = String(v || '').trim().toLowerCase(); if (!s) return '';
  const opts = L('Side'), hit = opts.find(o => o.toLowerCase() === s) || opts.find(o => o.toLowerCase().indexOf(s) === 0);
  if (hit) return hit;
  const bride = /bride|girl|ladki|dulhan|vadhu/.test(s), groom = /groom|boy|ladk[ae]|dulha(?!n)|\bvar\b/.test(s);
  if (bride !== groom) return opts.find(o => (bride ? /bride|girl/i : /groom|boy/i).test(o)) || '';
  if (/both|common|mutual|friend/.test(s)) return opts.find(o => /both|common|mutual/i.test(o)) || '';
  return '';
}

/** Open the import window. coll: 'guests' or 'people'. */
function bulkImport(coll) {
  if (RO()) { toast('This planner is view only.'); return; }
  const B = BULK[coll];
  const cols = ['name', 'phone', B.x[0]].concat(B.city ? ['city'] : []).concat(['side', 'notes']);
  const label = { name: 'Name', phone: 'Phone', group: 'Family / group', role: 'Role / relation', city: 'City', side: 'Side', notes: 'Notes' };
  const holder = { name: coll === 'guests' ? 'Guest name' : 'Name', phone: '98765 43210', group: B.x[2], role: B.x[2], city: 'City', side: '', notes: '' };
  let rows = [], q = '';
  const blank = () => ({ name: '', phone: '', group: '', role: '', city: '', side: '', notes: '', on: true });
  const pad = () => { let n = 0; for (let i = rows.length - 1; i >= 0 && bulkEmpty(rows[i]); i--) n++; const want = rows.length - n < 6 ? 6 - (rows.length - n) : 1; for (; n < Math.max(1, want); n++) rows.push(blank()); };
  const bulkEmpty = r => !cols.some(k => k !== 'side' && String(r[k] || '').trim());
  pad();

  const pick = 'contacts' in navigator && 'select' in navigator.contacts;
  const m = modal(
    '<h2>Import ' + B.many + '</h2>' +
    '<p class="note" style="margin-top:0">Copy rows from your Excel or Google Sheet and paste them into the first cell below. Copy the header row too (<b>Name</b>, <b>Mobile</b>, <b>City</b>…) so each column lands in the right place. Or bring in contacts from your phone. Check the list, then add.</p>' +
    '<div class="bar bi-src">' +
    (pick ? '<button class="btn dark" data-pick>📱 Pick from phone contacts</button>' : '') +
    '<label class="btn' + (pick ? '' : ' dark') + '" style="cursor:pointer">📇 Upload contacts file<input type="file" data-f multiple accept=".vcf,.vcard,.csv,.tsv,.txt,.xlsx,.xls,text/vcard,text/x-vcard,text/csv" hidden></label>' +
    '<button class="btn ghost" data-help>How do I get a .vcf?</button></div>' +
    '<div class="bi-help" hidden><p class="note"><b>Android:</b> Contacts app → ☰ or ⋮ → <i>Fix &amp; manage</i> / <i>Settings</i> → <i>Export</i> → save the .vcf file, then upload it here. ' +
    '<b>iPhone:</b> Contacts app → <i>Lists</i> → hold a list → <i>Export</i>, or open a contact → <i>Share Contact</i> → <i>Save to Files</i>. ' +
    '<b>Google Contacts</b> (contacts.google.com): select contacts → ⋮ → <i>Export</i> → vCard or Google CSV. You can untick anyone you don’t want before adding.</p></div>' +
    '<div class="bar bi-tools"><input class="inp" type="search" data-q placeholder="Search the list…" style="flex:1;min-width:150px">' +
    '<label class="note" style="display:flex;gap:6px;align-items:center">Side for all <select class="sel" data-sideall><option value="">—</option>' + L('Side').map(s => '<option>' + esc(s) + '</option>').join('') + '</select></label>' +
    '<button class="btn sm ghost" data-all>Tick all</button><button class="btn sm ghost" data-none>Untick all</button><button class="btn sm ghost" data-clear>Clear</button></div>' +
    '<div class="tw bi-tw"><table class="g bi"><thead><tr><th></th><th>#</th>' + cols.map(k => '<th>' + esc(label[k]) + '</th>').join('') + '<th>Check</th><th></th></tr></thead><tbody></tbody></table></div>' +
    '<div class="note bi-more" style="margin-top:6px"></div>' +
    '<div class="bar" style="justify-content:space-between;margin-top:14px"><span class="note bi-sum"></span><span><button class="btn" data-x>Cancel</button> <button class="btn pri" data-ok>Add</button></span></div>');
  m.firstChild.classList.add('wide');
  const tb = $('tbody', m), sum = $('.bi-sum', m), ok = $('[data-ok]', m), more = $('.bi-more', m);

  // What's already in the plan, so the same person isn't added twice. Someone already listed without a number gets the number.
  const have = { ph: new Set(), nm: new Set(), bare: new Map() };
  (S[coll] || []).forEach(r => {
    const p = phoneDigits(r.phone), key = String(r.name || '').trim().toLowerCase(); if (p) have.ph.add(p); if (!key) return;
    have.nm.add(key); if (!p) have.bare.set(key, have.bare.has(key) ? null : r);
  });

  /** Status of every row: '' to add, or why not. Repeats inside the list keep only the first. */
  let ST = [];
  const check = () => {
    const ph = new Set(), nm = new Set(), claimed = new Set();
    ST = rows.map(r => {
      if (bulkEmpty(r)) return { s: 'empty' };
      const name = String(r.name || '').trim(), p = phoneDigits(r.phone), key = name.toLowerCase();
      if (!name) return { s: 'noname', t: 'Add a name', k: 'warn' };
      if (p ? have.ph.has(p) : have.nm.has(key)) return { s: 'have', t: 'Already in your list', k: 'info' };
      if (p ? ph.has(p) : nm.has(key)) return { s: 'rep', t: 'Repeated above', k: 'info' };
      if (p) ph.add(p); nm.add(key);
      if (!r.on) return { s: 'off', t: 'Unticked', k: '' };
      if (p && have.bare.get(key) && phoneOk(r.phone) && !claimed.has(key)) { claimed.add(key); return { s: 'fill', t: 'Adds the number', k: 'ok', row: have.bare.get(key) }; }
      if (p && have.nm.has(key)) return { s: 'add', t: 'Same name, new number', k: 'warn' };
      if (r.phone && !phoneOk(r.phone)) return { s: 'add', t: 'Check number', k: 'warn' };
      if (!p) return { s: 'add', t: 'No number', k: '' };
      return { s: 'add', t: 'Ready', k: 'ok' };
    });
    const n = ST.filter(x => x.s === 'add').length, cnt = s => ST.filter(x => x.s === s).length, nf = cnt('fill');
    ok.textContent = n || nf ? [n && 'Add ' + n + ' ' + (n === 1 ? B.one : B.many), nf && (n ? 'update ' : 'Update ') + nf].filter(Boolean).join(', ') : 'Add';
    ok.disabled = !n && !nf;
    sum.innerHTML = [nf && nf + ' already listed without a number get one', cnt('have') && cnt('have') + ' already in your list', cnt('rep') && cnt('rep') + ' repeated', cnt('noname') && cnt('noname') + ' without a name', cnt('off') && cnt('off') + ' unticked'].filter(Boolean).join(' · ') + (ST.some(x => ['have', 'rep', 'noname', 'off'].indexOf(x.s) >= 0) ? ' (skipped)' : '');
  };
  const stCell = i => { const s = ST[i] || {}; return s.t ? pill(s.t, s.k) : ''; };
  const trHtml = (r, i) => '<tr data-i="' + i + '"><td class="x"><input type="checkbox" data-on' + (r.on ? ' checked' : '') + ' title="Add this one"></td><td class="idx">' + (i + 1) + '</td>' +
    cols.map(k => k === 'side'
      ? '<td><select data-k="side" style="min-width:110px"><option value=""></option>' + L('Side').map(s => '<option' + (r.side === s ? ' selected' : '') + '>' + esc(s) + '</option>').join('') + '</select></td>'
      : '<td><input data-k="' + k + '"' + (k === 'phone' ? ' type="tel" inputmode="tel"' : '') + ' value="' + esc(r[k] || '') + '" placeholder="' + (i ? '' : esc(holder[k])) + '" style="min-width:' + (k === 'name' ? 150 : k === 'notes' ? 150 : 110) + 'px"></td>').join('') +
    '<td class="c bi-st">' + stCell(i) + '</td><td class="x"><button data-del title="Remove this row">×</button></td></tr>';
  const visible = () => { const s = q.trim().toLowerCase(); return rows.map((r, i) => i).filter(i => !s || bulkEmpty(rows[i]) || cols.some(k => String(rows[i][k] || '').toLowerCase().indexOf(s) >= 0)); };
  const draw = () => {
    pad(); check();
    const vis = visible(), show = vis.slice(0, BULK_SHOW);
    tb.innerHTML = show.map(i => trHtml(rows[i], i)).join('');
    more.textContent = vis.length > show.length ? 'Showing ' + show.length + ' of ' + vis.length + ' rows. Search to find the others; all ticked rows are added.' : '';
    $('.bi-tools', m).style.display = rows.filter(r => !bulkEmpty(r)).length > 1 ? '' : 'none';
  };
  const restatus = () => { check(); $$('tr', tb).forEach(tr => { const c = $('.bi-st', tr); if (c) c.innerHTML = stCell(+tr.dataset.i); }); };

  /** Put contacts into the table: into the empty rows first, else at the end. */
  const fill = (list, at) => {
    if (!list.length) { toast('No names or numbers found there.'); return; }
    list = list.map(o => Object.assign(blank(), o, { side: bulkSide(o.side) }));
    if (at == null) { at = rows.findIndex(bulkEmpty); if (at < 0) at = rows.length; }
    let k = 0; while (at + k < rows.length && k < list.length && bulkEmpty(rows[at + k])) k++;
    rows.splice(at, k, ...list);
    q = ''; $('[data-q]', m).value = ''; draw();
    toast(list.length + ' row' + (list.length === 1 ? '' : 's') + ' ready to check');
  };

  // Typing: keep the row, update its status, and keep a blank row at the bottom (like Excel).
  tb.addEventListener('input', e => {
    const tr = e.target.closest('tr'); if (!tr) return; const i = +tr.dataset.i, r = rows[i];
    if (e.target.dataset.k) r[e.target.dataset.k] = e.target.value;
    if (e.target.hasAttribute('data-on')) r.on = e.target.checked;
    if (i === rows.length - 1 && !bulkEmpty(r)) { rows.push(blank()); tb.insertAdjacentHTML('beforeend', trHtml(rows[rows.length - 1], rows.length - 1)); }
    restatus();
  });
  tb.addEventListener('change', e => { if (e.target.dataset.k === 'phone' && on('phonecheck')) { const tr = e.target.closest('tr'), r = rows[+tr.dataset.i]; r.phone = phoneFmt(r.phone); e.target.value = r.phone; restatus(); } });
  // Paste: one value goes into the cell as usual; rows and columns from a spreadsheet spread out from here.
  tb.addEventListener('paste', e => {
    const inp = e.target.closest('input[data-k], select[data-k]'); if (!inp) return;
    const text = (e.clipboardData || window.clipboardData).getData('text');
    if (!/[\t\n]/.test(text.trim())) return;
    e.preventDefault();
    const i = +inp.closest('tr').dataset.i, c = cols.indexOf(inp.dataset.k);
    const list = bulkFromTable(bulkTable(text), cols, c, c > 0);
    if (c > 0) { // into an existing column: fill down from this row, keep what's in the other columns
      list.forEach((o, j) => { const r = rows[i + j] || (rows[i + j] = blank()); Object.keys(o).forEach(k => { r[k] = k === 'side' ? bulkSide(o[k]) : o[k]; }); });
      draw(); return;
    }
    fill(list, bulkEmpty(rows[i]) ? i : i + 1);
  });
  tb.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const inp = e.target.closest('input[data-k]'); if (!inp) return;
    const tr = e.target.closest('tr'), nx = e.key === 'ArrowUp' ? tr.previousElementSibling : tr.nextElementSibling;
    const t = nx && $('[data-k="' + inp.dataset.k + '"]', nx); if (t) { e.preventDefault(); t.focus(); if (t.select) t.select(); }
  });
  tb.addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (!b) return; rows.splice(+b.closest('tr').dataset.i, 1); draw(); });

  $('[data-q]', m).oninput = e => { q = e.target.value; draw(); };
  $('[data-sideall]', m).onchange = e => { const v = e.target.value; if (!v) return; visible().forEach(i => { if (!bulkEmpty(rows[i])) rows[i].side = v; }); draw(); };
  $('[data-all]', m).onclick = () => { visible().forEach(i => { rows[i].on = true; }); draw(); };
  $('[data-none]', m).onclick = () => { visible().forEach(i => { rows[i].on = false; }); draw(); };
  $('[data-clear]', m).onclick = () => { rows = []; q = ''; $('[data-q]', m).value = ''; draw(); };
  $('[data-help]', m).onclick = () => { const h = $('.bi-help', m); h.hidden = !h.hidden; };
  $('[data-x]', m).onclick = () => m.remove();

  $('[data-f]', m).onchange = async e => {
    const files = Array.from(e.target.files || []); e.target.value = '';
    let list = [];
    try {
      for (const f of files) {
        if (/\.xlsx?$/i.test(f.name)) {
          await loadXlsx();
          const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
          // The sheet with the most rows that looks like a list of people.
          let best = [];
          wb.SheetNames.forEach(n => {
            const aoa = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '' }).map(r => r.map(v => String(v).trim()));
            const h = aoa.findIndex(r => r.map(bulkHead).filter(k => k && k !== 'skip').length >= 1 && !r.some(bulkPhoneLike));
            const got = bulkFromTable(h >= 0 && h < 15 ? aoa.slice(h) : aoa.filter(r => r.some(Boolean)), cols, 0);
            if (got.length > best.length) best = got;
          });
          list = list.concat(best);
        } else {
          const text = await f.text();
          list = list.concat(/BEGIN:VCARD/i.test(text) ? parseVcf(text) : bulkFromTable(bulkTable(text), cols, 0));
        }
      }
    } catch (err) { toast('Could not read that file: ' + err.message); return; }
    if (coll === 'guests') list.forEach(o => { o.role = ''; }); else list.forEach(o => { o.group = ''; o.city = ''; });
    fill(list);
  };
  const pk = $('[data-pick]', m);
  if (pk) pk.onclick = async () => {
    try {
      const got = await navigator.contacts.select(['name', 'tel'], { multiple: true });
      fill((got || []).map(c => ({ name: ((c.name || [])[0] || '').trim(), phone: (c.tel || [])[0] || '', notes: (c.tel || []).length > 1 ? 'Also: ' + c.tel.slice(1).join(', ') : '' })));
    } catch (err) { if (err && err.name !== 'AbortError') toast('Could not open your contacts: ' + err.message); }
  };

  ok.onclick = () => {
    check();
    let take = rows.filter((r, i) => ST[i].s === 'add');
    const fills = ST.filter(x => x.s === 'fill').map(x => [x.row, rows[ST.indexOf(x)]]);
    if (!take.length && !fills.length) return;
    const lim = typeof limitOf === 'function' ? limitOf(coll) : null;
    if (lim != null) {
      const n = coll === 'guests' ? S.guests.filter(g => g.name || g.group).length : (S[coll] || []).length, room = Math.max(0, lim - n);
      if (take.length > room) {
        if (!room && !fills.length) { canAdd(coll); return; }
        take = take.slice(0, room);
        setTimeout(() => upgradeModal('Your ' + CLOUD.meta.plan.name + ' plan allows ' + lim + ' ' + (LIMIT_LABEL[coll] || coll) + ', so the first ' + room + ' were added. Upgrade to add the rest.'), 300);
      }
    }
    const tidy = p => on('phonecheck') ? phoneFmt(p) : String(p || '').trim();
    const added = take.map(r => {
      const base = coll === 'guests'
        ? { name: '', group: '', side: '', cat: 'Family', age: 'Adult', invited: 'No', rsvp: 'Pending', stay: 'No', transport: 'No', fn: {}, city: '', phone: '', notes: '' }
        : { name: '', role: '', phone: '', side: '', star: 'No', notes: '' };
      const o = Object.assign(base, { id: uid(), name: r.name.trim(), phone: tidy(r.phone), side: r.side || '', notes: String(r.notes || '').trim() });
      if (coll === 'guests') { o.group = String(r.group || '').trim(); o.city = String(r.city || '').trim(); } else o.role = String(r.role || '').trim();
      return o;
    });
    const ids = new Set(added.map(o => o.id));
    const before = fills.map(([ex]) => [ex.id, ex.phone, ex.side]);
    fills.forEach(([ex, r]) => { ex.phone = tidy(r.phone); if (!ex.side && r.side) ex.side = r.side; });
    S[coll] = (S[coll] || []).concat(added);
    const what = [added.length && added.length + ' ' + (added.length === 1 ? B.one : B.many), fills.length && fills.length + ' number' + (fills.length === 1 ? '' : 's')].filter(Boolean).join(' and ');
    undoFn('Imported ' + what, () => {
      S[coll] = S[coll].filter(r => !ids.has(r.id));
      before.forEach(([id, phone, side]) => { const ex = S[coll].find(r => r.id === id); if (ex) { ex.phone = phone; ex.side = side; } });
    });
    dirty(); m.remove(); renderAll();
    toast('Added ' + what, 'Undo', () => undo());
  };

  draw();
  setTimeout(() => { const f = $('[data-k="name"]', tb); if (f && !MOBILE()) f.focus(); }, 30);
}
