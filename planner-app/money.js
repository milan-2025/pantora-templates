/* ---------- money: what's due when, totals by family, receipts and contracts ---------- */
const FAMS = ['Bride Family', 'Groom Family', 'Shared'];
/** Paid and still-to-pay amounts for each "Paid by" value, plus the shared costs split half-half between the two families. */
function sideTotals(pays) {
  const m = new Map(FAMS.map(w => [w, { w, paid: 0, due: 0 }]));
  pays.forEach(p => {
    const a = Number(p.amount) || 0; if (!a) return;
    const w = String(p.by || '').trim() || 'Not specified';
    if (!m.has(w)) m.set(w, { w, paid: 0, due: 0 });
    const x = m.get(w); if (p.status === 'Paid') x.paid += a; else x.due += a;
  });
  const rows = [...m.values()].filter(x => FAMS.indexOf(x.w) >= 0 || x.paid || x.due);
  const sh = m.get('Shared'), half = k => Math.round(sh[k] / 2);
  const split = ['Bride Family', 'Groom Family'].map(w => { const x = m.get(w); return { w, paid: x.paid + half('paid'), due: x.due + half('due') }; });
  return { rows, split, shared: sh.paid + sh.due };
}
/** Unpaid payments for the next `days` days in weeks from today, with what's overdue and what has no date. dd = days to due. */
function dueWeeks(pays, dd, days) {
  days = days || 60;
  const out = { over: { items: [], total: 0 }, weeks: [], later: 0, undated: 0 };
  for (let i = 0; i * 7 < days; i++) out.weeks.push({ from: i * 7, to: Math.min(i * 7 + 6, days - 1), items: [], total: 0 });
  pays.forEach(p => {
    if (p.status === 'Paid') return;
    const a = Number(p.amount) || 0, n = dd(p);
    if (n == null) { out.undated++; return; }
    const b = n < 0 ? out.over : n < days ? out.weeks[Math.floor(n / 7)] : null;
    if (!b) { out.later += a; return; }
    b.items.push(p); b.total += a;
  });
  [out.over].concat(out.weeks).forEach(b => b.items.sort((x, y) => dd(x) - dd(y)));
  return out;
}

/* ---------- the "What's due when" card on Payments ---------- */
function dueWhenCard(onPick) {
  const f = UI.f.dw = UI.f.dw || { open: false };
  const box = el('<div class="card duew noprint"></div>');
  const draw = () => {
    const o = d(), dd = p => { const c = o.payCalc[p.id]; return c && c.dd != null ? c.dd : null; }, w = dueWeeks(S.payments, dd, 60);
    const next = w.weeks.reduce((s, b) => s + b.total, 0), n = w.weeks.reduce((s, b) => s + b.items.length, 0), t = today();
    const day = k => { const x = new Date(t); x.setDate(x.getDate() + k); return x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }); };
    const head = '<div class="duew-h"><div><b>📅 What’s due when</b><small>' + (n ? inr(next) + ' due in the next 60 days · ' + n + ' payment' + (n > 1 ? 's' : '') : 'Nothing due in the next 60 days') + (w.over.total ? ' · <span class="red">' + inr(w.over.total) + ' overdue</span>' : '') + '</small></div><button class="btn sm ghost" data-dw>' + (f.open ? 'Hide' : 'Show by week') + '</button></div>';
    const item = p => '<button class="duew-i" data-dwp="' + p.id + '"><span>' + esc(p.payee || p.line || 'Payment') + (p.desc ? ' <small>' + esc(p.desc) + '</small>' : '') + '</span><span class="num">' + inr(num(p.amount)) + '</span><small>' + (p.due ? dshow(p.due) : '') + '</small></button>';
    const wk = (label, b, cls) => '<div class="duew-w' + (cls || '') + '"><div class="duew-wh"><b>' + label + '</b><span class="num">' + (b.items.length ? inr(b.total) : '–') + '</span></div>' + b.items.map(item).join('') + '</div>';
    const mx = Math.max.apply(null, w.weeks.map(b => b.total).concat([1]));
    const chart = '<div class="duew-c">' + w.weeks.map((b, i) => '<div title="' + esc((i ? day(b.from) + '–' + day(b.to) : 'This week') + ': ' + inr(b.total)) + '"><i style="height:' + Math.max(b.total ? 6 : 2, Math.round(b.total / mx * 60)) + 'px"></i><small>' + (i ? day(b.from) : 'Now') + '</small></div>').join('') + '</div>';
    box.innerHTML = head + (f.open ? chart + (w.over.items.length ? wk('Overdue', w.over, ' over') : '') + w.weeks.map((b, i) => b.items.length ? wk(i === 0 ? 'This week' : i === 1 ? 'Next week' : day(b.from) + ' – ' + day(b.to), b) : '').join('') +
      (w.later || w.undated ? '<p class="note">' + [w.later ? inr(w.later) + ' due later' : '', w.undated ? w.undated + ' unpaid without a due date' : ''].filter(Boolean).join(' · ') + '</p>' : '') : '');
  };
  box.onclick = e => {
    if (e.target.closest('[data-dw]')) { f.open = !f.open; draw(); return; }
    const p = e.target.closest('[data-dwp]'); if (p && onPick) onPick(p.dataset.dwp);
  };
  draw(); box.redraw = draw; return box;
}

/* ---------- totals by family on Budget ---------- */
function famCard(o) {
  const t = sideTotals(S.payments), mx = Math.max.apply(null, t.rows.map(x => x.paid + x.due).concat([1]));
  const col = w => w === 'Bride Family' ? '#E0675A' : w === 'Groom Family' ? '#1F7A74' : '#F2A93B';
  return '<div class="card"><h3>By family (from “Paid by” in Payments)</h3><div class="tw" style="max-height:none;margin:8px 0 10px"><table class="g"><thead><tr><th>Family</th><th>Paid</th><th>Still to pay</th><th>Total</th></tr></thead><tbody>' +
    t.rows.map(x => '<tr><td class="c">' + esc(x.w) + '</td><td class="c num">' + inr(x.paid) + '</td><td class="c num">' + inr(x.due) + '</td><td class="c num"><b>' + inr(x.paid + x.due) + '</b></td></tr>').join('') + '</tbody></table></div>' +
    t.rows.map(x => hbar(x.w, [{ v: x.paid + x.due, c: '#EADFC9' }, { v: x.paid, c: col(x.w), top: 1 }], mx, short(x.paid) + ' paid' + (o.paid ? ' · ' + pct(x.paid, o.paid) + '%' : ''))).join('') +
    (t.shared ? '<p class="note" style="margin-top:8px">With shared costs split half-half: ' + t.split.map(x => '<b>' + esc(x.w.replace(' Family', '’s family')) + '</b> ' + inr(x.paid + x.due) + ' (' + inr(x.paid) + ' paid)').join(' · ') + '</p>' : '') + '</div>';
}

/* ---------- receipts, bills and contracts (stored with the photo gallery's storage, see lib/planner/files.ts) ---------- */
const FILE_COLLS = { payments: 'payment', vendors: 'vendor' };
const filesBtn = (coll, r) => { const n = (r.files || []).length; if (!CLOUD.on || (RO() && !n)) return ''; return '<button class="btn sm ghost fbtn" data-files="' + coll + ':' + r.id + '" title="Receipts, bills and contracts">📎' + (n ? ' ' + n : '') + '</button>'; };
const fileUrl = k => api('/planners/' + CLOUD.id + '/files?k=' + encodeURIComponent(k)).then(x => x.url);
/** A phone photo made small enough to send quickly: at most 2000 px on the long side, as JPEG. */
async function shrinkPhoto(file) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('This photo could not be read. Try a JPEG or a screenshot.')); i.src = URL.createObjectURL(file); });
  const s = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.85));
}
async function uploadFile(file) {
  const pdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const blob = pdf ? file : await shrinkPhoto(file), type = pdf ? 'application/pdf' : 'image/jpeg';
  if (blob.size > 10 * 1024 * 1024) throw new Error(file.name + ' is over 10 MB');
  const s = await api('/planners/' + CLOUD.id + '/files', { method: 'POST', body: { op: 'start', size: blob.size, type } });
  const r = await fetch(s.url, { method: 'PUT', headers: { 'content-type': type }, body: blob });
  if (!r.ok) throw new Error('Upload failed (' + r.status + '). Please try again.');
  return { k: s.key, n: String(file.name || (pdf ? 'Document.pdf' : 'Photo.jpg')).slice(0, 80), t: pdf ? 'pdf' : 'jpg', at: new Date().toISOString().slice(0, 10), by: CLOUD.email || '' };
}
function filesModal(coll, id) {
  const r = (S[coll] || []).find(x => x.id === id); if (!r) return;
  if (!CLOUD.on) return toast('Sign in to attach receipts and contracts');
  const name = coll === 'vendors' ? r.vendor || 'vendor' : [r.payee, r.desc].filter(Boolean).join(' · ') || 'payment';
  const m = modal('<h2>📎 ' + esc(name) + '</h2><p class="note">Receipts, bills, quotes and contracts for this ' + FILE_COLLS[coll] + '. Everyone with access to the planner can open them.</p><div class="files" data-fl></div>' +
    (RO() ? '' : '<div class="bar" style="margin-top:12px"><label class="btn pri">📷 Add photo or PDF<input type="file" accept="image/*,application/pdf" multiple hidden data-fi></label><span class="note" data-fs></span></div>') +
    '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Close</button></div>');
  const fl = $('[data-fl]', m), st = $('[data-fs]', m);
  const draw = () => {
    const fs = r.files || [];
    fl.innerHTML = fs.length ? fs.map((f, i) => '<div class="file" data-i="' + i + '"><button class="fthumb" data-open="' + i + '">' + (f.t === 'pdf' ? '<span>📄</span>' : '<img alt="" data-k="' + esc(f.k) + '">') + '</button><div class="fmeta"><b>' + esc(f.n) + '</b><small>' + dshow(f.at) + (f.by ? ' · ' + esc(f.by) : '') + '</small></div>' + (RO() ? '' : '<button class="btn sm ghost" data-rm="' + i + '" title="Remove this file for everyone">✕</button>') + '</div>').join('') : '<p class="note">Nothing attached yet. Take a photo of the bill, receipt or signed contract.</p>';
    $$('img[data-k]', fl).forEach(im => fileUrl(im.dataset.k).then(u => { im.src = u; }).catch(() => { im.replaceWith(document.createTextNode('🖼')); }));
  };
  const sync = () => { dirty(); const y = window.scrollY; renderAll(); window.scrollTo(0, y); };
  m.addEventListener('click', async e => {
    if (e.target.closest('[data-x]')) return m.remove();
    const o = e.target.closest('[data-open]');
    if (o) { const f = r.files[+o.dataset.open], w = window.open('', '_blank'); try { const u = await fileUrl(f.k); if (w) w.location = u; else location.href = u; } catch (err) { if (w) w.close(); toast(err.message); } return; }
    const rm = e.target.closest('[data-rm]');
    if (rm && !RO()) {
      const f = r.files[+rm.dataset.rm];
      if (!(await ask('Remove “' + f.n + '”?', 'It is deleted for everyone and can’t be brought back.', 'Remove'))) return;
      try { await api('/planners/' + CLOUD.id + '/files', { method: 'POST', body: { op: 'delete', k: f.k } }); } catch (err) { if (err.status !== 404) return toast(err.message); }
      r.files = r.files.filter(x => x.k !== f.k); if (!r.files.length) delete r.files; sync(); draw();
    }
  });
  const fi = $('[data-fi]', m);
  if (fi) fi.onchange = async () => {
    const list = [...fi.files]; fi.value = '';
    for (const file of list) {
      if ((r.files || []).length >= 12) { toast('Up to 12 files each. Remove one to add more.'); break; }
      st.textContent = 'Uploading ' + file.name + '…';
      try { const f = await uploadFile(file); r.files = (r.files || []).concat([f]); sync(); draw(); } catch (err) { toast(err.message || 'Upload failed'); }
    }
    st.textContent = '';
  };
  draw();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-files]'); if (!b) return; e.preventDefault(); e.stopPropagation(); const [c, id] = b.dataset.files.split(':'); filesModal(c, id); });
