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
  // Blank rows stay where they are, so row 7 of the sheet stays row 7 here; only empty rows at the ends go.
  const out = rows.map(r => r.map(x => x.trim()));
  while (out.length && !out[0].some(Boolean)) out.shift();
  while (out.length && !out[out.length - 1].some(Boolean)) out.pop();
  return out;
}

/** What a header cell is about, or ''. */
function bulkHead(h) {
  h = String(h || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!h) return '';
  if (/^(s ?no|sr ?no|sl ?no|no|#|serial|sr)$/.test(h)) return 'skip';
  // How many people a row is for: 'pax' is the whole family with its head ("No. of guests"), 'plus' only the others ("Extra guests").
  if (!/phone|mobile|contact|whatsapp|name|room|table|card|gift|address|note|remark/.test(h)) {
    if (/with (them|him|her)\b|companion|accompany|\b(extra|additional) (guest|person|people|pax|member)|\bplus ?ones?\b/.test(h)) return 'plus';
    if (/^(pax|count|head ?count|members|people|persons)$|\bfamily (size|count|members)\b|\b(guests?|members?|persons?|people) count\b|\bkitne (log|mehmaa?n)\b/.test(h) ||
      /\b(no|nos|num|number|total|how many)\b.*\b(guests?|persons?|people|pax|members?|heads?|log|mehmaa?n)\b/.test(h)) return 'pax';
  }
  if (/label|type|prefix|suffix|nick|phonetic|file as|e ?mail|count|pax|members|no of|number of|qty|total|rsvp|invited|sent/.test(h)) return 'skip';
  if (/(first|given|middle) ?name/.test(h)) return 'first';
  if (/(last|sur|family) ?name|surname/.test(h)) return 'last';
  if (/phone|mobile|mob\b|cell|whatsapp|contact (no|num)|\bnumber\b|\btel\b|\bph\b/.test(h)) return 'phone';
  if (/\bside\b|taraf|paksh|ladki ?wale|ladke ?wale/.test(h)) return 'side';
  if (/note|remark|comment/.test(h)) return 'notes';
  if (/organi[sz]ation|company|\borg\b/.test(h)) return 'role';
  if (/city|town|\bplace\b|location|^address$|\bfrom\b|village|sh[ae]h[ae]r|gaon|\bgaav\b/.test(h)) return 'city';
  if (/role|relation|rishta|designation|\bjob\b|work/.test(h)) return 'role';
  if (/family|group|household|parivar|khandan/.test(h)) return 'group';
  if (/name|guest|naam|person|\bwho\b|contact/.test(h)) return 'name';
  return '';
}
const bulkPhoneLike = v => { const s = String(v || ''); return s.replace(/\D/g, '').length >= 7 && !/[a-z]{3}/i.test(s); };

/**
 * People in a "No. of guests" cell, the head included: "4", "4 persons", "2+2", "2 adults 1 kid", "4 (2 kids)"; "4-5" is 5, and
 * "+3" is the head and three more. 0 when it can't be read as 1 to 50 people.
 */
function bulkPax(v) {
  const t = String(v == null ? '' : v).replace(/[०-९]/g, d => '०१२३४५६७८९'.indexOf(d)).replace(/\([^)]*\)/g, ' ').trim();
  const ns = (t.match(/\d+(?:\.\d+)?/g) || []).map(x => Math.floor(+x)); if (!ns.length) return 0;
  const n = /^\d+\s*(?:-|–|to)\s*\d+\b/i.test(t) ? Math.max(ns[0], ns[1]) : ns.reduce((a, b) => a + b, 0) + (/^\+/.test(t) ? 1 : 0);
  return n >= 1 && n <= 50 ? n : 0;
}
/** A cell from a column that counts only the others ("Extra guests: 3") written the way bulkPax reads it: "+3". */
const bulkPlus = v => /^\s*[\d०-९]/.test(v) ? '+' + String(v).trim() : v;
/** Does this column really hold counts? "Members" can also be a list of names. */
const bulkCounts = vals => { const v = vals.filter(Boolean); return v.length > 0 && v.filter(x => bulkPax(x) || /^0+$/.test(x)).length / v.length > 0.5; };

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
    const pc = cols.indexOf('pax') < 0 ? -1 : map.findIndex((k, i) => (k === 'pax' || k === 'plus') && bulkCounts(body.map(r => r[i])));
    map = map.map((k, i) => (k === 'pax' || k === 'plus') && i !== pc ? 'skip' : k);
  } else if (startCol > 0) {
    map = []; for (let i = 0; i < width; i++) map.push(cols[startCol + i] || '');
  } else {
    const share = i => { const v = cells.map(r => r[i]).filter(Boolean); return v.length ? v.filter(bulkPhoneLike).length / v.length : 0; };
    let ph = -1, best = 0.5;
    for (let i = 0; i < width; i++) { const s = share(i); if (s > best) { best = s; ph = i; } }
    const words = i => cells.some(r => /[^\d\s+()\-.]/.test(r[i] || ''));
    const nm = [...Array(width).keys()].find(i => i !== ph && words(i));
    map = [];
    const rest = cols.filter(k => k !== 'name' && k !== 'phone' && k !== 'side' && k !== 'pax');
    // A later column of small numbers is how many people; 1, 2, 3… is only the row number.
    const small = i => { const v = cells.map(r => r[i]).filter(Boolean); return i > 0 && v.length > 0 && v.every(x => /^\+?\d{1,2}$/.test(x)) && !(v.length > 1 && v.every((x, j) => +x === +v[0] + j)); };
    const pc = cols.indexOf('pax') < 0 ? -1 : [...Array(width).keys()].findIndex(i => i !== ph && i !== nm && small(i));
    for (let i = 0; i < width; i++) map.push(i === ph ? 'phone' : i === nm ? 'name' : i === pc ? 'pax' : (rest.shift() || ''));
  }
  const res = body.map(r => {
    const o = {}; const first = [], last = [];
    map.forEach((k, i) => {
      const v = (r[i] || '').trim(); if (!v || !k || k === 'skip') return;
      if (k === 'first') first.push(v); else if (k === 'last') last.push(v);
      else if (k === 'phone' && o.phone) o.notes = [o.notes, 'Also: ' + v].filter(Boolean).join(' · ');
      else if (k === 'plus') o.pax = bulkPlus(v);
      else o[k] = o[k] ? o[k] + ' ' + v : v;
    });
    if (!o.name && (first.length || last.length)) o.name = first.concat(last).join(' ');
    return o;
  }).filter(o => keepAll || o.name || o.phone);
  Object.defineProperty(res, 'keys', { value: [...new Set(map.map(k => k === 'first' || k === 'last' ? 'name' : k === 'plus' ? 'pax' : k).filter(k => k && k !== 'skip'))] }); // which fields the paste covers
  return res;
}

/* --- spreadsheet files: the person matches the columns, as in the CRM import --- */

const bulkColName = i => { let s = ''; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26); } return s; };
/** The row (within the first 15) that holds the headings, or -1. */
const bulkHeadRow = aoa => {
  // The row with the most recognisable headings wins, so a title like "My Wedding Guests" above the table doesn't.
  let best = -1, score = 0;
  aoa.slice(0, 15).forEach((r, i) => { if (r.some(bulkPhoneLike)) return; const n = r.map(bulkHead).filter(k => k && k !== 'skip').length + r.filter(c => bulkHead(c) === 'skip').length * 0.5; if (n > score && r.filter(Boolean).length >= 2) { score = n; best = i; } });
  return best;
};

/** Best first guess at which column is which. Values are column numbers, -1 for none, or 'fl:a:b' for first + last name. */
function bulkGuess(aoa, hr, fields) {
  const g = {}; fields.forEach(f => { g[f] = -1; });
  const width = Math.max(0, ...aoa.map(r => r.length));
  if (hr >= 0) {
    const hk = aoa[hr].map(bulkHead), at = k => hk.indexOf(k);
    const phones = hk.map((k, i) => k === 'phone' ? i : -1).filter(i => i >= 0);
    if (at('name') >= 0) g.name = at('name');
    else if (at('first') >= 0 && at('last') >= 0) g.name = 'fl:' + at('first') + ':' + at('last');
    else if (at('first') >= 0) g.name = at('first');
    // "Guest name | Family name": the family is the group.
    if (at('name') >= 0 && at('last') >= 0 && /family/i.test(aoa[hr][at('last')]) && 'group' in g && at('group') < 0) g.group = at('last');
    if (phones[0] != null) g.phone = phones[0];
    if (phones[1] != null && 'phone2' in g) g.phone2 = phones[1];
    ['group', 'role', 'city', 'side', 'notes'].forEach(k => { if (k in g && g[k] < 0 && at(k) >= 0) g[k] = at(k); });
    if ('pax' in g) g.pax = hk.findIndex((k, i) => (k === 'pax' || k === 'plus') && bulkCounts(aoa.slice(hr + 1).map(r => r[i])));
  }
  const body = aoa.slice(hr + 1);
  if (g.phone === -1) {
    let best = 0.5;
    for (let i = 0; i < width; i++) { const v = body.map(r => r[i]).filter(Boolean), s = v.length ? v.filter(bulkPhoneLike).length / v.length : 0; if (s > best) { best = s; g.phone = i; } }
  }
  if (g.name === -1) { const i = [...Array(width).keys()].find(i => i !== g.phone && body.some(r => /[a-z\u0900-\u0DFF]/i.test(r[i] || ''))); if (i != null) g.name = i; }
  return g;
}

/** Rows of a sheet → contacts, by the chosen columns. Rows with nothing in the chosen columns are left out; nothing moves between rows. */
function bulkMapRows(aoa, hr, map) {
  const cell = (r, v) => { v = String(v); if (v.indexOf('fl:') === 0) { const p = v.split(':'); return ((r[+p[1]] || '') + ' ' + (r[+p[2]] || '')).trim(); } return +v >= 0 ? String(r[+v] == null ? '' : r[+v]).trim() : ''; };
  const others = hr >= 0 && +map.pax >= 0 && bulkHead(aoa[hr][+map.pax]) === 'plus';
  return aoa.slice(hr + 1).map(r => {
    const o = {}; Object.keys(map).forEach(k => { const v = cell(r, map[k]); if (v && k !== 'phone2') o[k] = k === 'pax' && others ? bulkPlus(v) : v; });
    const p2 = cell(r, map.phone2 == null ? -1 : map.phone2);
    if (p2) { if (!o.phone) o.phone = p2; else o.notes = [o.notes, 'Also: ' + p2].filter(Boolean).join(' · '); }
    return o;
  }).filter(o => Object.keys(o).length);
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
  const guests = coll === 'guests', cols = ['name', 'phone'].concat(guests ? ['pax'] : []).concat([B.x[0]]).concat(B.city ? ['city'] : []).concat(['side', 'notes']);
  const label = { name: 'Name', phone: 'Phone', pax: 'No. of guests', group: 'Family / group', role: 'Role / relation', city: 'City', side: 'Side', notes: 'Notes' };
  const holder = { name: coll === 'guests' ? 'Guest name' : 'Name', phone: '98765 43210', pax: 'e.g. 4', group: B.x[2], role: B.x[2], city: 'City', side: '', notes: '' };
  let rows = [], q = '';
  const blank = () => ({ name: '', phone: '', pax: '', group: '', role: '', city: '', side: '', notes: '', on: true });
  const paxOf = r => (guests && bulkPax(r.pax)) || 1; // people this row adds, the head included
  const tidyPax = v => { const n = bulkPax(v); return n ? String(n) : String(v || '').trim(); };
  const pad = () => { let n = 0; for (let i = rows.length - 1; i >= 0 && bulkEmpty(rows[i]); i--) n++; const want = rows.length - n < 6 ? 6 - (rows.length - n) : 1; for (; n < Math.max(1, want); n++) rows.push(blank()); };
  const bulkEmpty = r => !cols.some(k => k !== 'side' && String(r[k] || '').trim());
  pad();

  const pick = 'contacts' in navigator && 'select' in navigator.contacts;
  const m = modal(
    '<h2>Import ' + B.many + '</h2>' +
    '<p class="note" style="margin-top:0"><b>Upload your Excel</b> and pick which column is the name, the number and so on. Or copy rows from Excel or Google Sheets and paste them into the first cell below (copy the header row too). Blank cells stay blank, so names and numbers stay together. Check the list, then add.</p>' +
    (guests ? '<p class="note" style="margin-top:-6px">One row per family is fine: “No. of guests” is everyone who comes, with the head. 4 becomes the head +3.</p>' : '') +
    '<div class="bar bi-src">' +
    (pick ? '<button class="btn" data-pick>📱 Pick from phone contacts</button>' : '') +
    '<label class="btn dark" style="cursor:pointer">📊 Upload Excel / CSV<input type="file" data-x1 accept=".xlsx,.xls,.ods,.csv,.tsv,.txt,text/csv" hidden></label>' +
    '<label class="btn" style="cursor:pointer">📇 Upload contacts (.vcf)<input type="file" data-f multiple accept=".vcf,.vcard,text/vcard,text/x-vcard" hidden></label>' +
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
      if (guests && String(r.pax || '').trim() && !bulkPax(r.pax)) return { s: 'add', t: 'Check no. of guests', k: 'warn' };
      if (!p) return { s: 'add', t: 'No number', k: '' };
      return { s: 'add', t: 'Ready', k: 'ok' };
    });
    const n = ST.filter(x => x.s === 'add').length, cnt = s => ST.filter(x => x.s === s).length, nf = cnt('fill');
    const ppl = rows.reduce((t, r, i) => t + (ST[i].s === 'add' ? paxOf(r) : 0), 0);
    ok.textContent = n || nf ? [n && 'Add ' + ppl + ' ' + (ppl === 1 ? B.one : B.many), nf && (n ? 'update ' : 'Update ') + nf].filter(Boolean).join(', ') : 'Add';
    ok.disabled = !n && !nf;
    sum.innerHTML = [ppl > n && n + ' row' + (n === 1 ? '' : 's') + ', ' + ppl + ' people', nf && nf + ' already listed without a number get one', cnt('have') && cnt('have') + ' already in your list', cnt('rep') && cnt('rep') + ' repeated', cnt('noname') && cnt('noname') + ' without a name', cnt('off') && cnt('off') + ' unticked'].filter(Boolean).join(' · ') + (ST.some(x => ['have', 'rep', 'noname', 'off'].indexOf(x.s) >= 0) ? ' (skipped)' : '');
  };
  const stCell = i => { const s = ST[i] || {}; return s.t ? pill(s.t, s.k) : ''; };
  const trHtml = (r, i) => '<tr data-i="' + i + '"><td class="x"><input type="checkbox" data-on' + (r.on ? ' checked' : '') + ' title="Add this one"></td><td class="idx">' + (i + 1) + '</td>' +
    cols.map(k => k === 'side'
      ? '<td><select data-k="side" style="min-width:100px"><option value=""></option>' + L('Side').map(s => '<option' + (r.side === s ? ' selected' : '') + '>' + esc(s) + '</option>').join('') + '</select></td>'
      : '<td><input data-k="' + k + '"' + (k === 'phone' ? ' type="tel" inputmode="tel"' : k === 'pax' ? ' inputmode="numeric"' : '') + ' value="' + esc(r[k] || '') + '" placeholder="' + (i ? '' : esc(holder[k])) + '" style="min-width:' + (k === 'name' ? (guests ? 130 : 150) : k === 'notes' ? (guests ? 90 : 150) : k === 'pax' ? 60 : k === 'city' ? 80 : 110) + 'px"></td>').join('') +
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
    if (!list.some(o => o.name || o.phone)) { toast('No names or numbers found there.'); return; }
    // a "Total" line at the bottom of the sheet isn't a guest: shown, but not ticked
    list = list.map(o => Object.assign(blank(), o, { side: bulkSide(o.side), pax: tidyPax(o.pax), on: !(guests && !o.phone && /^(grand |sub ?)?total\b[\s:]*$/i.test(o.name || '')) }));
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
    const list = bulkFromTable(bulkTable(text), cols, c, true);
    if (c > 0) { // into an existing column: fill down from this row, keep what's in the other columns
      list.forEach((o, j) => { const r = rows[i + j] || (rows[i + j] = blank()); list.keys.forEach(k => { r[k] = k === 'side' ? bulkSide(o[k]) : k === 'pax' ? tidyPax(o[k]) : (o[k] || ''); }); });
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

  /** Spreadsheet file → its sheets as rows of text cells (blank cells and rows kept, so rows never shift). */
  const readSheets = async f => {
    if (/\.(xlsx|xls|ods)$/i.test(f.name)) {
      await loadXlsx();
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
      return wb.SheetNames.map(n => ({ name: n, aoa: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: false, defval: '', blankrows: true }).map(r => Array.from(r, v => String(v == null ? '' : v).trim())) }))
        .filter(x => x.aoa.some(r => r.some(Boolean)));
    }
    return [{ name: f.name, aoa: bulkTable(await f.text()) }];
  };
  const mapFile = async f => {
    let sheets;
    try { sheets = await readSheets(f); } catch (err) { toast('Could not read that file: ' + err.message); return; }
    if (!sheets.length) { toast('That file looks empty.'); return; }
    bulkMapper(sheets, f.name, coll, list => fill(list));
  };
  $('[data-x1]', m).onchange = e => { const f = (e.target.files || [])[0]; e.target.value = ''; if (f) mapFile(f); };

  $('[data-f]', m).onchange = async e => {
    const files = Array.from(e.target.files || []); e.target.value = '';
    const sheet = files.find(f => /\.(xlsx|xls|ods|csv|tsv)$/i.test(f.name)); if (sheet) { mapFile(sheet); return; }
    let list = [];
    try {
      for (const f of files) {
        const text = await f.text();
        list = list.concat(/BEGIN:VCARD/i.test(text) ? parseVcf(text) : bulkFromTable(bulkTable(text), cols, 0));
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
      const n = coll === 'guests' ? headsOf(S.guests.filter(g => g.name || g.group)) : (S[coll] || []).length, room = Math.max(0, lim - n);
      let fit = 0, used = 0; while (fit < take.length && used + paxOf(take[fit]) <= room) used += paxOf(take[fit++]); // whole families, in order
      if (fit < take.length) {
        if (!fit && !fills.length) { canAdd(coll, paxOf(take[0])); return; }
        take = take.slice(0, fit);
        setTimeout(() => upgradeModal('Your ' + CLOUD.meta.plan.name + ' plan allows ' + lim + ' ' + (LIMIT_LABEL[coll] || coll) + ', so the first ' + (guests ? used : fit) + ' were added. Upgrade to add the rest.'), 300);
      }
    }
    const tidy = p => on('phonecheck') ? phoneFmt(p) : String(p || '').trim();
    const added = take.map(r => {
      const base = coll === 'guests'
        ? { name: '', group: '', side: '', cat: 'Family', age: 'Adult', invited: 'No', rsvp: 'Pending', stay: 'No', transport: 'No', fn: {}, city: '', phone: '', notes: '' }
        : { name: '', role: '', phone: '', side: '', star: 'No', notes: '' };
      const o = Object.assign(base, { id: uid(), name: r.name.trim(), phone: tidy(r.phone), side: r.side || '', notes: String(r.notes || '').trim() });
      if (coll === 'guests') { o.group = String(r.group || '').trim(); o.city = String(r.city || '').trim();
        o.plus = paxOf(r) > 1 ? paxOf(r) - 1 : '';
        const raw = String(r.pax || '').trim(); if (raw && !bulkPax(raw)) o.notes = [o.notes, 'No. of guests: ' + raw].filter(Boolean).join(' · '); // not a number we can use: kept, not lost
      } else o.role = String(r.role || '').trim();
      return o;
    });
    const ids = new Set(added.map(o => o.id));
    const before = fills.map(([ex]) => [ex.id, ex.phone, ex.side]);
    fills.forEach(([ex, r]) => { ex.phone = tidy(r.phone); if (!ex.side && r.side) ex.side = r.side; });
    S[coll] = (S[coll] || []).concat(added);
    const ppl = guests ? headsOf(added) : added.length;
    const what = [added.length && ppl + ' ' + (ppl === 1 ? B.one : B.many), fills.length && fills.length + ' number' + (fills.length === 1 ? '' : 's')].filter(Boolean).join(' and ');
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

/**
 * "Match your columns": pick the sheet, the heading row and which column is the name, phone, family…
 * The preview follows every change. done(list) gets the rows in sheet order.
 */
function bulkMapper(sheets, fname, coll, done) {
  const B = BULK[coll];
  const F = [['name', 'Name'], ['phone', 'Phone'], ['phone2', 'Second number (goes to notes)']].concat(coll === 'guests' ? [['pax', 'No. of guests (with the head)']] : []).concat([[B.x[0], B.x[1]]]).concat(B.city ? [['city', 'City']] : []).concat([['side', 'Side'], ['notes', 'Notes']]);
  const fields = F.map(f => f[0]);
  // Start on the sheet with the most filled rows.
  let si = sheets.reduce((b, x, i) => (x.aoa.filter(r => r.some(Boolean)).length > sheets[b].aoa.filter(r => r.some(Boolean)).length ? i : b), 0);
  let hr, map;
  const memKey = () => 'pp_bimap:' + coll + ':' + (hr >= 0 ? sheets[si].aoa[hr].join('|') : '');
  const reset = () => {
    hr = bulkHeadRow(sheets[si].aoa);
    map = bulkGuess(sheets[si].aoa, hr, fields);
    try { const mem = JSON.parse(localStorage.getItem(memKey()) || 'null'); if (mem && hr >= 0) map = Object.assign(map, mem); } catch (e) { /* no storage */ }
  };
  reset();
  const m = modal('<h2>Match your columns</h2><p class="note" style="margin-top:0" data-sub></p><div class="bm-top"></div><div class="bm-fields"></div>' +
    '<div class="bm-pv"></div><div class="bar" style="justify-content:flex-end;margin-top:14px"><button class="btn ghost" data-reset>Reset</button><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Continue</button></div>');
  m.firstChild.classList.add('wide');
  const aoa = () => sheets[si].aoa;
  const sample = i => { for (const r of aoa().slice(hr + 1, hr + 40)) { const v = (r[i] || '').trim(); if (v) return v.length > 24 ? v.slice(0, 23) + '…' : v; } return ''; };
  const width = () => Math.max(0, ...aoa().map(r => r.length));
  const colLabel = i => bulkColName(i) + (hr >= 0 && aoa()[hr][i] ? ' · ' + aoa()[hr][i] : '') + (sample(i) ? ' — ' + sample(i) : '');
  const drawTop = () => {
    $('[data-sub]', m).innerHTML = esc(fname) + ' · <b>' + bulkMapRows(aoa(), hr, map).length + '</b> rows with something in them. Check each field points to the right column; the preview below follows your choices.';
    $('.bm-top', m).innerHTML = '<div class="row2" style="margin-bottom:10px">' +
      (sheets.length > 1 ? '<label class="field">Sheet<select class="sel" data-sheet>' + sheets.map((x, i) => '<option value="' + i + '"' + (i === si ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>' : '') +
      '<label class="field">Column headings are in<select class="sel" data-hr><option value="-1"' + (hr < 0 ? ' selected' : '') + '>No heading row</option>' +
      aoa().slice(0, 15).map((r, i) => '<option value="' + i + '"' + (i === hr ? ' selected' : '') + '>Row ' + (i + 1) + (r.some(Boolean) ? ': ' + esc(r.filter(Boolean).slice(0, 3).join(', ').slice(0, 40)) : ' (empty)') + '</option>').join('') + '</select></label></div>';
    const w = width(), first = String(map.name).indexOf('fl:') === 0 ? map.name : null;
    const hk = hr >= 0 ? aoa()[hr].map(bulkHead) : [], fi = hk.indexOf('first'), li = hk.indexOf('last');
    $('.bm-fields', m).innerHTML = '<div class="bm-grid">' + F.map(([k, n]) => '<label class="field">' + esc(n) + '<select class="sel" data-m="' + k + '"><option value="-1">— none —</option>' +
      (k === 'name' && fi >= 0 && li >= 0 ? '<option value="fl:' + fi + ':' + li + '"' + (first === 'fl:' + fi + ':' + li ? ' selected' : '') + '>First name + Last name</option>' : '') +
      [...Array(w).keys()].map(i => '<option value="' + i + '"' + (String(map[k]) === String(i) ? ' selected' : '') + '>' + esc(colLabel(i)) + '</option>').join('') + '</select></label>').join('') + '</div>';
    drawPv();
  };
  const drawPv = () => {
    const list = bulkMapRows(aoa(), hr, map), shown = list.slice(0, 6), pk = F.filter(f => f[0] !== 'phone2' && String(map[f[0]]) !== '-1');
    $('.bm-pv', m).innerHTML = '<b style="font-size:13px">Preview</b>' + (shown.length ? '<div class="tw" style="margin-top:6px;max-height:none"><table class="g"><thead><tr>' + pk.map(f => '<th>' + esc(f[1]) + '</th>').join('') + '</tr></thead><tbody>' +
      shown.map(o => '<tr>' + pk.map(f => '<td class="c" style="background:#fff">' + (o[f[0]] ? esc(o[f[0]]) : '<span class="note">blank</span>') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
      (list.length > shown.length ? '<div class="note" style="margin-top:4px">…and ' + (list.length - shown.length) + ' more</div>' : '') : '<div class="note">Pick at least the Name or Phone column.</div>');
    const n = list.filter(o => o.name || o.phone).length, ok = $('[data-ok]', m);
    ok.textContent = n ? 'Continue with ' + n + ' row' + (n === 1 ? '' : 's') : 'Continue'; ok.disabled = !n;
  };
  m.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-sheet]')) { si = +t.value; reset(); drawTop(); }
    else if (t.matches('[data-hr]')) { hr = +t.value; const keep = map; map = bulkGuess(aoa(), hr, fields); if (hr < 0) Object.assign(map, keep); drawTop(); }
    else if (t.matches('[data-m]')) { map[t.dataset.m] = t.value.indexOf('fl:') === 0 ? t.value : +t.value; drawTop(); }
  });
  $('[data-reset]', m).onclick = () => { try { localStorage.removeItem(memKey()); } catch (e) { /* ignore */ } reset(); drawTop(); };
  $('[data-x]', m).onclick = () => m.remove();
  $('[data-ok]', m).onclick = () => {
    try { if (hr >= 0) localStorage.setItem(memKey(), JSON.stringify(map)); } catch (e) { /* ignore */ }
    const list = bulkMapRows(aoa(), hr, map).filter(o => o.name || o.phone);
    if (coll !== 'guests') list.forEach(o => { delete o.group; delete o.city; }); else list.forEach(o => { delete o.role; });
    m.remove(); done(list);
  };
  drawTop();
}
