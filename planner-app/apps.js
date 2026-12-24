/* ---------- Photo Gallery and Wedding Invite pages: the photo gallery (/photos) and the invite maker (/shaadi) inside the planner ----------
 * Each page has a status card drawn here (plan, photos used, days left, deletion warnings, upgrade and publish), and
 * below it the full gallery dashboard / invite editor in a frame. The frames live in #appdock, outside #main, so they
 * stay loaded while the planner re-renders. They open with a pass that runs out after a few hours; when it does, the
 * frame asks for a new one (postMessage) and we fetch it. Who may edit each one is set by the owner in Sharing.
 */
NAV.splice(1, 0, ['Wedding apps', [['photos', '📸', 'Photo Gallery'], ['invite', '💌', 'Wedding Invite']]]);
[
  { k: 'photos', g: 'Wedding apps', icon: '📸', label: 'Photo gallery', desc: 'Your wedding photo gallery: albums for every function, QR code, guest uploads and videos. Free to start (the free days start with your first photo); upgrade any time.', def: 1, simple: 1 },
  { k: 'invite', g: 'Wedding apps', icon: '💌', label: 'Wedding invite', desc: 'Design your digital invite here; names, functions and families come from this planner and RSVPs come back to the Guest List. Publishing needs an invite plan.', def: 1, simple: 1 }
].forEach(f => { FEATURES.push(f); FEAT[f.k] = f; ROUTE_FEAT[f.k] = f.k; });

/** May the signed-in person edit the gallery / the invite? (The owner always; family members as the owner chose in Sharing.) */
const secCanEdit = s => !!(CLOUD.on && CLOUD.meta && CLOUD.meta.role !== 'support' && (CLOUD.meta.sections ? CLOUD.meta.sections[s] : (CLOUD.meta.role === 'owner' || CLOUD.meta.role === 'editor')));
const keyOf = u => ((u || '').match(/[#&]k=([a-f0-9]+)/) || [])[1] || '';
const sameBut = (a, b) => JSON.stringify(Object.assign({}, a, { embed: null })) === JSON.stringify(Object.assign({}, b, { embed: null }));

/* ---------- the gallery's status (GET /planners/<id>/photos) ---------- */
let PH = { loaded: false }, PH_AT = 0, PH_BUSY = null;
function phLoad(force) {
  if (!(CLOUD.on && CLOUD.id)) return Promise.resolve(PH);
  if (PH.pid !== CLOUD.id) { PH = { loaded: false, pid: CLOUD.id }; PH_AT = 0; }
  if (!force && Date.now() - PH_AT < 30000) return Promise.resolve(PH);
  if (PH_BUSY) return PH_BUSY;
  const pid = CLOUD.id;
  PH_BUSY = api('/planners/' + pid + '/photos').then(r => phSet(r, pid)).catch(e => { if (!PH.loaded) { PH = { loaded: true, pid, error: e.message }; if (route === 'photos') requestRender(); } return PH; }).finally(() => { PH_BUSY = null; });
  return PH_BUSY;
}
function phSet(r, pid) {
  const was = PH; PH = Object.assign({ loaded: true, pid: pid || CLOUD.id }, r); PH_AT = Date.now();
  if ((route === 'photos' || route === 'dash') && !sameBut(was, PH)) requestRender(); else if (route === 'photos') dockSync();
  return PH;
}
async function phOpen() {
  try { const r = await api('/planners/' + CLOUD.id + '/photos', { method: 'POST', body: { op: 'open' } }); phSet(r); track('PhotosStart'); toast('Your free gallery is ready. Add your first photo below.'); }
  catch (e) { toast(e.message); }
}

/* ---------- frames ---------- */
const DOCK = {};
function dockEl() {
  let d = $('#appdock');
  if (!d) { d = el('<div id="appdock" class="appdock" hidden><button type="button" class="btn sm dockx" data-dockx>✕ Exit full screen</button></div>'); $('#main').after(d); d.querySelector('[data-dockx]').onclick = () => dockFull(false); }
  return d;
}
function dockFull(onOff) { const d = dockEl(); d.classList.toggle('full', onOff); document.documentElement.classList.toggle('dock-full', onOff); }
function dockShow(sec, url) {
  const d = dockEl();
  Object.keys(DOCK).forEach(s => { if (s !== sec && DOCK[s]) DOCK[s].frame.hidden = true; });
  if (!url) { if (DOCK[sec]) DOCK[sec].frame.hidden = true; d.hidden = true; dockFull(false); return; }
  const base = url.split('#')[0];
  if (!DOCK[sec] || DOCK[sec].base !== base || DOCK[sec].pid !== CLOUD.id) {
    if (DOCK[sec]) DOCK[sec].frame.remove();
    const f = document.createElement('iframe');
    f.className = 'appframe'; f.src = url; f.title = sec === 'photos' ? 'Photo gallery dashboard' : sec === 'pdfinvite' ? 'PDF invite maker' : 'Invite editor';
    f.setAttribute('allow', 'clipboard-write; fullscreen; web-share; payment');
    d.appendChild(f);
    DOCK[sec] = { base, frame: f, pid: CLOUD.id };
  }
  // The PDF maker reads the invite again when its page is opened (the invite or the planner may have changed meanwhile).
  if (sec === 'pdfinvite' && DOCK[sec].frame.hidden) toFrame(sec, { type: 'pt-pdf-show' });
  DOCK[sec].frame.hidden = false; d.hidden = false;
}
function dockHide() { const d = $('#appdock'); if (!d) return; d.hidden = true; dockFull(false); Object.keys(DOCK).forEach(s => { if (DOCK[s]) DOCK[s].frame.hidden = true; }); }
/** Show the frame that belongs to the page on screen (called after every render). */
function dockSync() {
  if (route === 'photos' && routeOn('photos') && CLOUD.on && PH.loaded && PH.linked && PH.embed) dockShow('photos', PH.embed);
  else if (route === 'invite' && routeOn('invite') && CLOUD.on && INV.loaded && INV.linked && INV.embed) dockShow('invite', INV.embed);
  else if (route === 'pdfinvite' && routeOn('pdfinvite') && CLOUD.on && INV.loaded && secCanEdit('invite') && pdfEmbed()) dockShow('pdfinvite', pdfEmbed());
  else dockHide();
}
const _appsRenderAll = renderAll;
renderAll = function () { _appsRenderAll(); dockSync(); };
const toFrame = (sec, msg) => { const f = DOCK[sec] && DOCK[sec].frame; if (f && f.contentWindow) f.contentWindow.postMessage(msg, location.origin); };

window.addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data || typeof e.data.type !== 'string') return;
  const from = Object.keys(DOCK).find(s => DOCK[s] && DOCK[s].frame.contentWindow === e.source); if (!from) return;
  const t = e.data.type;
  if (t === 'pt-photos-pass') phLoad(true).then(() => toFrame('photos', { type: 'pt-photos-key', key: keyOf(PH.embed) }));
  else if (t === 'pt-photos-changed') { if (Date.now() - PH_AT > 3000) phLoad(true); }
  else if (t === 'pt-invite-pass') invLoad(true).then(() => toFrame('invite', { type: 'pt-invite-key', key: keyOf(INV.embed) }));
  else if (t === 'pt-invite-changed') { invLoad(true); track('InvitePublish'); }
  else if (t === 'pt-pdf-pass') invLoad(true).then(() => toFrame('pdfinvite', { type: 'pt-pdf-key', key: keyOf(INV.embed) }));
  else if (t === 'pt-pdf-changed') {
    invLoad(true); track('PdfInvitePublish');
    // The invite editor loaded before this change: it opens fresh next time, so it can't save the old details back.
    if (DOCK.invite && DOCK.invite.frame.hidden) { DOCK.invite.frame.remove(); delete DOCK.invite; }
  }
});

/* ---------- the Photo Gallery page ---------- */
const phDate = s => s ? fdt(s) : '';
function phPlansNote() {
  const paid = (PH.plans || []).filter(p => p.id !== 'free');
  if (!paid.length) return '';
  return '<div class="grid g3" style="margin-top:10px">' + paid.map(p => '<div class="kpi"><div class="l">' + esc(p.name) + (p.badge ? ' · ' + esc(p.badge) : '') + '</div><div class="v">' + inr(p.price) + '</div><div class="s">' + p.maxPhotos.toLocaleString('en-IN') + ' photos' + (p.videoGb ? ', ' + p.videoGb + ' GB video' : '') + (p.guestUploads ? ', guest uploads' : '') + (p.originals ? ', full-size originals' : '') + ' · ' + (p.months >= 12 ? (p.months / 12) + ' yr' + (p.months > 12 ? 's' : '') : p.months + ' months') + '</div></div>').join('') + '</div>';
}
VIEWS.photos = function () {
  const head = el('<div>' + ph('Photo Gallery', 'All your wedding photos in one private link: albums for every function, a QR code for the venue, guest uploads and videos. It has its own plan, separate from the planner’s.') + '</div>').firstChild;
  if (!CLOUD.on) return needCloud('Photo Gallery', 'the photo gallery');
  phLoad();
  if (!PH.loaded) return [head, el('<div class="card"><p class="note">Loading your gallery…</p></div>')];
  if (PH.error) return [head, el('<div class="card"><p>' + esc(PH.error) + '</p><button class="btn" data-ph="retry">Try again</button></div>')];
  const can = secCanEdit('photos'), owner = CLOUD.meta.owner || '';
  const card = el('<div class="card" id="phc"></div>');
  let top = '';
  if (!PH.linked) {
    card.innerHTML = can
      ? '<h3>📸 Your wedding photo gallery <small>free with your planner</small></h3>' + (PH.purged ? '<div class="banner bad" style="margin:6px 0"><span>Your earlier gallery went offline and its photos were deleted. You can start a new one.</span></div>' : '') +
        '<p>Start on the <b>Free plan</b>: up to <b>' + Number(PH.freeMax || 0).toLocaleString('en-IN') + ' photos</b>, albums for every function, a QR code and WhatsApp sharing. <b>Your ' + PH.freeDays + ' free days start when you add your first photo.</b> Upgrade any time for more photos, videos, guest uploads and years online.</p>' +
        phPlansNote() + '<div class="bar" style="margin-top:12px"><button class="btn pri" data-ph="open">✨ Start my free gallery</button></div>' +
        '<p class="note" style="margin-top:8px">Already made a gallery at pandoratemplates.com/photos with ' + esc(owner) + '? It is connected instead, with all its photos.</p>'
      : '<h3>📸 Photo gallery</h3><p>' + esc(owner) + ' hasn’t started the wedding photo gallery yet' + (CLOUD.meta.role === 'support' ? '.' : ', or hasn’t given you access to it. They can change this in <b>Sharing</b>.') + '</p>';
  } else {
    const off = !PH.online, paid = PH.paid;
    if (off) top = '<div class="banner bad"><span>⚠️ <b>Your gallery is offline for guests, and your photos will be deleted forever on ' + phDate(PH.deleteAt) + '.</b> ' + (paid ? 'Renew' : 'Upgrade') + ' before then to keep every photo.</span><span class="sp"></span>' + (can ? '<button class="btn pri sm keep" data-ph="plan">' + (paid ? 'Renew now' : 'Upgrade now') + '</button>' : '') + '</div>';
    else if (PH.daysLeft != null && PH.daysLeft <= 7) top = '<div class="banner"><span>⏳ Your gallery goes offline in <b>' + PH.daysLeft + ' day' + (PH.daysLeft === 1 ? '' : 's') + '</b> (' + phDate(PH.expiresAt) + '). After that, photos are kept for ' + (paid ? PH.grace.paid : PH.grace.free) + ' days and then deleted.</span><span class="sp"></span>' + (can ? '<button class="btn pri sm keep" data-ph="plan">' + (paid ? 'Renew' : 'Upgrade') + '</button>' : '') + '</div>';
    const online = off ? 'Offline' : paid ? 'Until ' + phDate(PH.expiresAt) : PH.freeStarted ? PH.daysLeft + ' day' + (PH.daysLeft === 1 ? '' : 's') + ' left' : 'Not started';
    const onlineSub = off ? 'Deleted on ' + phDate(PH.deleteAt) : paid ? 'Paid plan' : PH.freeStarted ? 'Free until ' + phDate(PH.expiresAt) : 'Free days start with your first photo';
    card.innerHTML = '<h3>📸 ' + esc(PH.names || 'Photo gallery') + ' <small>' + esc(PH.url.replace(/^https?:\/\//, '')) + '</small></h3>' +
      '<div class="grid g4" style="margin:6px 0 10px">' + kpi('Plan', esc(PH.planName), paid ? 'Paid' : 'Free plan', paid ? 't' : '') + kpi('Photos', Number(PH.photos).toLocaleString('en-IN') + ' <small>/ ' + (PH.maxPhotos == null ? '∞' : Number(PH.maxPhotos).toLocaleString('en-IN')) + '</small>', PH.videos ? PH.videos + ' videos' : (PH.videoGb === null ? 'Videos: no limit' : PH.videoGb ? 'Videos up to ' + PH.videoGb + ' GB' : 'Videos on Premium and Royal'), 'm') + kpi('Online', online, onlineSub, off ? 'c' : '') + kpi('Guest link', '<a href="' + esc(PH.url) + '" target="_blank" rel="noopener">Open</a>', 'Share it on WhatsApp or as a QR code') + '</div>' +
      (!paid && !off ? '<p class="note">' + (PH.freeStarted ? 'You are on the Free plan.' : 'You are on the Free plan: your ' + PH.freeDays + ' free days start with your first photo.') + ' Upgrade any time; photos you add now stay.</p>' : '') +
      '<div class="bar" style="margin-top:10px">' +
      (can ? '<button class="btn pri" data-ph="plan">' + (paid ? (PH.plan === 'royal' ? '⭐ Add a year' : '⭐ Upgrade or renew') : '⭐ Upgrade') + '</button><button class="btn" data-ph="share">📲 Share &amp; QR code</button><button class="btn" data-ph="full">⛶ Full screen</button>' : '') +
      '<a class="btn" href="' + esc(PH.url) + '" target="_blank" rel="noopener">👁 View as a guest</a></div>' +
      (can ? '' : '<p class="note" style="margin-top:8px">View only: ' + esc(owner) + ' chooses who can edit the gallery, in Sharing.</p>');
  }
  card.onclick = e => {
    const b = e.target.closest('[data-ph]'); if (!b) return;
    const a = b.dataset.ph;
    if (a === 'open') phOpen(); else if (a === 'retry') phLoad(true);
    else if (a === 'plan' || a === 'share') { dockSync(); toFrame('photos', { type: 'pt-photos-tab', tab: a }); const d = $('#appdock'); if (d) d.scrollIntoView({ behavior: 'smooth' }); }
    else if (a === 'full') dockFull(true);
  };
  const out = [head];
  if (top) { const t = el(top); t.onclick = card.onclick; out.push(t); }
  out.push(card);
  return out;
};

/* ---------- the Wedding Invite page ---------- */
VIEWS.invite = function () {
  const head = el('<div>' + ph('Wedding Invite', 'Your digital invite, made from this planner: names, date, functions and families are filled in, and RSVPs come back to the Guest List. Editing is free; publishing needs an invite plan.') + '</div>').firstChild;
  if (!CLOUD.on) return needCloud('Wedding Invite', 'the wedding invite');
  invLoad();
  if (!INV.loaded) return [head, el('<div class="card"><p class="note">Loading your invite…</p></div>')];
  const card = invCard(true) || el('<div class="card"><h3>💌 Wedding invite</h3><p>' + esc(CLOUD.meta.owner || '') + ' hasn’t made the invite yet, or hasn’t given you access to edit it. They can change this in <b>Sharing</b>.</p></div>');
  const out = [head, card];
  if (INV.linked && secCanEdit('invite')) {
    out.push(el('<div class="bar noprint" style="margin:10px 0 0"><span class="note">' + (INV.live ? 'Changes go live when you press <b>Save &amp; publish</b> in the editor.' : 'When the design is ready, choose a plan in the editor to publish it.') + '</span><span class="sp"></span><button class="btn sm" data-dockfull>⛶ Full screen</button></div>'));
    out[out.length - 1].querySelector('[data-dockfull]').onclick = () => dockFull(true);
  }
  return out;
};

/* ---------- the dashboard: the gallery at a glance, and a red alert while its photos wait to be deleted ---------- */
function phDashCard() {
  if (!CLOUD.on || !on('photos') || !PH.loaded || PH.error || PH.pid !== CLOUD.id) return null;
  const can = secCanEdit('photos');
  if (!PH.linked) {
    if (!can || PH.purged) return null;
    return el('<div class="card noprint" style="margin-bottom:14px"><h3>📸 Wedding photo gallery <small>free with your planner</small></h3><p style="margin-top:0">One private link for all your wedding photos, with albums for every function and a QR code for the venue. Free for ' + PH.freeDays + ' days from your first photo; upgrade any time.</p><button class="btn pri" data-go="photos">Start my free gallery</button></div>');
  }
  if (!PH.online) return el('<div class="banner bad noprint"><span>⚠️ <b>Your photo gallery is offline, and its photos will be deleted forever on ' + phDate(PH.deleteAt) + '.</b> ' + (PH.paid ? 'Renew' : 'Upgrade') + ' to keep them.</span><span class="sp"></span><button class="btn pri sm keep" data-go="photos">' + (can ? (PH.paid ? 'Renew now' : 'Upgrade now') : 'Open') + '</button></div>');
  const left = PH.paid ? 'online until ' + phDate(PH.expiresAt) : PH.freeStarted ? PH.daysLeft + ' free day' + (PH.daysLeft === 1 ? '' : 's') + ' left' : 'free days start with your first photo';
  return el('<div class="banner noprint' + (PH.daysLeft != null && PH.daysLeft <= 7 ? '' : ' info') + '"><span>📸 <b>Photo gallery</b> (' + esc(PH.planName) + '): ' + Number(PH.photos).toLocaleString('en-IN') + ' of ' + (PH.maxPhotos == null ? '∞' : Number(PH.maxPhotos).toLocaleString('en-IN')) + ' photos, ' + left + '.</span><span class="sp"></span><button class="btn sm keep" data-go="photos">Open</button></div>');
}
const _appsDash = VIEWS.dash;
VIEWS.dash = function () {
  const v = _appsDash(); if (CLOUD.on) phLoad();
  const c = phDashCard(); if (c) v.splice(Math.min(2, v.length), 0, c);
  return v;
};
