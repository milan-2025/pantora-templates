/* ---------- Guest IDs: the photo IDs hotels ask for at check-in ----------
 * Families send theirs from the guest app (or the couple adds one here). Pictures are encrypted in storage, are shown
 * only to the couple and people they tick in Sharing, and delete themselves a few days after the wedding.
 * S.guestIds: { on, days, note }. The IDs themselves are never part of the planner's data: they come from
 * /planners/<id>/ids when this page is open.
 */
(function () {
  const g = NAV.find(n => n[0] === 'Stay & Travel');
  if (g) g[1].push(['ids', '🪪', 'Guest IDs']);
  const f = { k: 'ids', g: 'Stay & Travel', icon: '🪪', label: 'Guest IDs', desc: 'Collect the photo IDs hotels ask for: guests send them from their phone, you download one PDF per hotel, and they delete themselves after the wedding.', def: 1 };
  FEATURES.push(f); FEAT[f.k] = f; ROUTE_FEAT[f.k] = f.k;
})();

let GI = { loaded: false }, GI_BUSY = false;
function giLoad(force) {
  if (!(CLOUD.on && CLOUD.id) || GI_BUSY || (!force && GI.loaded && GI.pid === CLOUD.id && Date.now() - GI.at < 20000)) return;
  const pid = CLOUD.id; GI_BUSY = true;
  api('/planners/' + pid + '/ids').then(r => { GI = Object.assign({ loaded: true, pid, at: Date.now() }, r); }, e => { GI = { loaded: true, pid, at: Date.now(), error: e.message }; }).then(() => { GI_BUSY = false; if (route === 'ids') requestRender(); });
}
/** A picture or PDF from the server, as a local link (the sign-in goes in a header, so it can't be a plain link). */
async function giFile(q) {
  const r = await fetch('/api/planner/planners/' + CLOUD.id + '/ids?' + q, { headers: { authorization: 'Bearer ' + token() }, cache: 'no-store' });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'That couldn’t be opened. Please try again.'); }
  return URL.createObjectURL(await r.blob());
}
function giSet(k, v) { if (RO()) return; S.guestIds = Object.assign({}, S.guestIds || {}, { [k]: v }); dirty(); renderAll(); }
async function giDo(body, ok) { try { await api('/planners/' + CLOUD.id + '/ids', { method: 'POST', body }); if (ok) toast(ok); giLoad(true); return true; } catch (e) { if (e.status === 402) upgradeModal(e.message); else toast(e.message); return false; } }

VIEWS.ids = function () {
  const head = el('<div>' + ph('Guest IDs', 'Hotels ask for a photo ID for every adult at check-in. Collect them here before the wedding, then give each hotel one PDF.') + '</div>').firstChild;
  if (!CLOUD.on) return needCloud('Guest IDs', 'guest IDs');
  if (GI.pid !== CLOUD.id) GI = { loaded: false };
  const may = CLOUD.meta.sections && CLOUD.meta.sections.ids;
  if (!may) return [head, el('<div class="card"><p style="margin:0">IDs are private, so only ' + esc(CLOUD.meta.owner || 'the owner') + ' can see them. They can give you access in <b>Sharing</b>.</p></div>')];
  giLoad();
  if (!GI.loaded) return [head, el('<div class="card"><p class="note">Loading…</p></div>')];
  if (GI.error) { const c = el('<div class="card"><p>' + esc(GI.error) + '</p><button class="btn">Try again</button></div>'); $('button', c).onclick = () => { GI = { loaded: false }; renderAll(); }; return [head, c]; }
  const set = Object.assign({ on: false, days: 7, note: '' }, S.guestIds || {}), by = new Map(); GI.ids.forEach(x => { if (!by.has(x.family)) by.set(x.family, []); by.get(x.family).push(x); });
  const fams = GI.families.slice(); by.forEach((v, k) => { if (!fams.some(f => f.family === k)) fams.push({ family: k, people: 0, hotel: '', phone: '' }); });
  if (!RO()) { const b = el('<button class="btn pri">+ Add an ID</button>'); b.onclick = () => giAdd(''); head.appendChild(b); }
  const appOk = typeof GA !== 'undefined' && GA.app && (GA.app.features || []).indexOf('stay') >= 0 && GA.invite && GA.invite.live; if (typeof gaLoad === 'function') gaLoad().then(() => { if (!GI.ga && GA.loaded) { GI.ga = 1; if (route === 'ids') requestRender(); } });
  const card = el('<div class="card" style="margin-bottom:14px"><label style="display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" class="ck" data-on' + (set.on ? ' checked' : '') + ' style="margin-top:2px"><span><b>Let families send their IDs from the guest app</b><br><span class="note">They see it on the home page of their own link. Each person agrees to it being shared with the hotel first.</span></span></label>' +
    (set.on && !appOk ? '<p class="banner" style="margin:12px 0 0"><span>' + (!GA.app ? 'Switch on the <b>Guest App</b> first, so families have a link to send them from.' : !GA.invite || !GA.invite.live ? 'Publish your wedding invite first: the guest app opens from it.' : 'This needs a guest app plan with <b>Stay &amp; pickup</b>.') + '</span><span class="sp"></span><button class="btn sm" data-ga>Guest App</button></p>' : '') +
    '<div class="row2" style="margin-top:12px"><label class="field">Delete them<select class="sel" data-days>' + [3, 7, 14, 30].map(n => '<option value="' + n + '"' + (set.days === n ? ' selected' : '') + '>' + n + ' days after the wedding</option>').join('') + '</select></label><label class="field" style="flex:1;min-width:220px">A note for guests (optional)<input class="inp" data-note maxlength="300" placeholder="e.g. Please send before 10 February"></label></div>' +
    '<p class="note" style="margin:12px 0 0">🔒 Pictures are encrypted. Only you, and people you tick in Sharing, can open them.' + (GI.deletesOn ? ' They are deleted on <b>' + esc(dshow(GI.deletesOn.slice(0, 10))) + '</b>.' : ' Add your wedding date so we know when to delete them.') + '</p></div>');
  $('[data-note]', card).value = set.note || '';
  $('[data-on]', card).onchange = e => giSet('on', e.target.checked); $('[data-days]', card).onchange = e => { giSet('days', +e.target.value); setTimeout(() => giLoad(true), 1500); }; $('[data-note]', card).onchange = e => giSet('note', e.target.value.trim());
  if ($('[data-ga]', card)) $('[data-ga]', card).onclick = () => go('guestapp');
  if (!fams.length) return [head, card, el('<div class="card"><div class="empty">Nobody needs a room yet. Mark “Needs stay” in the Guest List, or give a family a room in Hotels &amp; Rooms, and they appear here.</div></div>')];
  const people = fams.reduce((a, f) => a + f.people, 0), none = fams.filter(f => f.people && !(by.get(f.family) || []).length);
  const stats = el('<div class="seatstat"><span><b>' + GI.ids.length + '</b> ID' + (GI.ids.length === 1 ? '' : 's') + ' received</span><span><b>' + people + '</b> guests staying</span>' + (none.length ? '<span class="warn"><b>' + none.length + '</b> famil' + (none.length > 1 ? 'ies haven’t' : 'y hasn’t') + ' sent any</span>' : '<span class="good">Every family has sent something</span>') + '</div>');
  const hotels = Array.from(new Set(fams.flatMap(f => f.hotel ? f.hotel.split(' + ') : []))).sort(), hc = h => GI.ids.filter(x => (fams.find(f => f.family === x.family) || {}).hotel.split(' + ').indexOf(h) >= 0).length;
  const dl = GI.ids.length ? el('<div class="bar"><span class="note">Download as one PDF:</span>' + hotels.filter(hc).map(h => '<button class="btn sm" data-pdf="' + esc(h) + '">' + esc(h) + ' (' + hc(h) + ')</button>').join('') + '<button class="btn sm" data-pdf="">Everyone (' + GI.ids.length + ')</button><span style="flex:1"></span><button class="btn sm danger" data-all>Delete all now</button></div>') : null;
  if (dl) dl.onclick = async e => {
    const p = e.target.closest('[data-pdf]');
    if (p) { const t = p.textContent; p.disabled = true; p.textContent = 'Making the PDF…'; try { const u = await giFile('pdf=1&hotel=' + encodeURIComponent(p.dataset.pdf)), a = el('<a></a>'); a.href = u; a.download = ('Guest IDs ' + (p.dataset.pdf || names())).replace(/&/g, 'and').replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() + '.pdf'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); } catch (x) { toast(x.message); } p.disabled = false; p.textContent = t; }
    if (e.target.closest('[data-all]') && await ask('Delete all ' + GI.ids.length + ' IDs?', 'They are deleted for good, straight away. Do this once every hotel has them.', 'Delete all')) giDo({ op: 'deleteAll' }, 'All IDs deleted');
  };
  const list = el('<ol class="sglist"></ol>');
  fams.forEach(f => {
    const got = by.get(f.family) || [], g = S.guests.find(x => gk(x) === f.family), link = g && set.on && appOk ? gaLink(g) : '';
    const li = el('<li><div class="sgb"><b>' + esc(f.family || 'Other guests') + '</b><small>' + [f.people ? f.people + ' staying' : 'No room planned', f.hotel].filter(Boolean).map(esc).join(' · ') + '</small>' + (got.length ? '<div class="idrow">' + got.map(x => '<button class="chip" data-see="' + esc(x.id) + '">' + esc(x.name) + ' <small>' + esc(x.label.replace(/ \(.*/, '')) + '</small></button>').join('') + '</div>' : '') + '</div><span class="sgx">' + pill(got.length ? got.length + ' received' : f.people ? 'None yet' : '', got.length ? 'ok' : 'warn') + (link && !got.length ? '<button class="btn sm" data-ask>💬 Ask</button>' : '') + (RO() ? '' : '<button class="btn sm ghost" data-add>+ Add</button>') + '</span></li>');
    li.onclick = e => {
      const s = e.target.closest('[data-see]'); if (s) return giSee(GI.ids.find(x => x.id === s.dataset.see));
      if (e.target.closest('[data-add]')) return giAdd(f.family);
      if (e.target.closest('[data-ask]')) msgPicker({ phone: f.phone, title: 'Ask for their IDs', choices: [['', 'IDs', 'Namaste ' + (f.family || '') + ' 🙏\n\nFor your stay at ' + (f.hotel || 'the hotel') + ', the hotel needs a photo ID for each adult. Please send them here, it takes a minute:\n' + link + '\n\nThey go only to us and the hotel, and are deleted after the wedding.\n\n' + names()]] });
    };
    list.appendChild(li);
  });
  return [head, card, stats, dl, list].filter(Boolean);
};

async function giSee(x) {
  if (!x) return;
  const m = modal('<h2>' + esc(x.name) + '</h2><p class="note" style="margin-top:0">' + esc(x.label) + ' · ' + esc(x.family) + (x.byGuest ? ' · sent by the family' : ' · added in the planner') + '</p><div data-pic style="min-height:180px;display:grid;place-items:center"><span class="note">Opening…</span></div><div class="bar" style="justify-content:space-between;margin-top:14px"><button class="btn danger" data-del>Delete</button><button class="btn" data-x>Close</button></div>');
  let u = ''; const shut = () => { m.remove(); if (u) URL.revokeObjectURL(u); };
  $('[data-x]', m).onclick = shut;
  $('[data-del]', m).onclick = async () => { if (await ask('Delete this ID?', 'It is deleted for good.', 'Delete')) { shut(); giDo({ op: 'delete', id: x.id }, 'Deleted'); } };
  try { u = await giFile('img=' + encodeURIComponent(x.id)); const i = new Image(); i.alt = 'Photo ID of ' + x.name; i.style.cssText = 'max-width:100%;max-height:60vh;border-radius:8px'; i.src = u; $('[data-pic]', m).replaceChildren(i); } catch (e) { $('[data-pic]', m).textContent = e.message; }
}
function giAdd(family) {
  const m = modal('<h2>Add an ID</h2><div class="row2"><label class="field" style="flex:1;min-width:180px">Family<input class="inp" data-f list="dl-groups" maxlength="80"></label><label class="field" style="flex:1;min-width:180px">Name on the ID<input class="inp" data-n maxlength="80" autocomplete="off"></label></div><label class="field" style="margin-top:8px">Which ID?<select class="sel" data-t>' + Object.keys(GI.types).map(k => '<option value="' + k + '">' + esc(GI.types[k]) + '</option>').join('') + '</select></label><p class="note">For Aadhaar, use a masked copy where only the last 4 digits show.</p>' +
    '<label class="field">Photo<input type="file" accept="image/*" data-p></label><label style="display:flex;gap:10px;margin-top:12px"><input type="checkbox" class="ck" data-ok1><span>This person agreed to share it with the hotel.</span></label><div class="bar" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-x>Cancel</button><button class="btn pri" data-ok>Add</button></div>');
  $('[data-f]', m).value = family; $('[data-x]', m).onclick = () => m.remove();
  $('[data-ok]', m).onclick = async () => {
    const file = $('[data-p]', m).files[0], name = $('[data-n]', m).value.trim(), b = $('[data-ok]', m);
    if (!name) return toast('Type the name on the ID'); if (!file) return toast('Choose a photo'); if (!$('[data-ok1]', m).checked) return toast('Tick the box once they have agreed');
    b.disabled = true; b.textContent = 'Sending…';
    let image = '';
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); image = c.toDataURL('image/jpeg', .85);
    } catch (e) { toast('That photo couldn’t be read. Try a JPG or PNG.'); b.disabled = false; b.textContent = 'Add'; return; }
    if (await giDo({ op: 'add', family: $('[data-f]', m).value.trim(), name, type: $('[data-t]', m).value, image, consent: true }, 'ID added')) m.remove(); else { b.disabled = false; b.textContent = 'Add'; }
  };
}
