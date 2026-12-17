/* ---------- Guest App page: the wedding app each family opens from WhatsApp (/w/<invite link>/<family key>) ----------
 * Families get their own schedule, stay, a disposable camera, chat and wedding bingo, with no download. The couple
 * switches it on here, picks what guests see, posts announcements, lets people in, and looks after chat and photos.
 * The app opens from the wedding invite, so it needs the planner's invite (Wedding Invite page) to be published.
 * It has its own plan (Admin → Guest app plans & prices), separate from the planner's and the invite's.
 */
(function () {
  const grp = NAV.find(n => n[0] === 'Wedding apps');
  if (grp) grp[1].push(['guestapp', '📱', 'Guest App']);
  const f = { k: 'guestapp', g: 'Wedding apps', icon: '📱', label: 'Guest app', desc: 'A wedding app for your guests, opened from WhatsApp: each family’s own schedule, stay, a disposable camera, chat and games. No download.', def: 1, simple: 1 };
  FEATURES.push(f); FEAT[f.k] = f; ROUTE_FEAT[f.k] = f.k;
  MSG_HELP.invite += ' {app}';
  MSG_HELP.stay += ' {app}';
})();

const GA_FEATS = { letter: ['💌', 'Personal letter', 'A letter to each family, with their name'], chat: ['💬', 'Guest chat', 'Everyone, bride’s side and groom’s side'], stay: ['🏨', 'Stay & pickup', 'Each family’s hotel, room and pickup from your Stay & Transport pages'], camera: ['📸', 'Disposable camera', 'A few shots per guest per function, saved to your photo gallery'], gallery: ['🖼️', 'Guest gallery', 'Everyone’s camera photos in one place'], games: ['🏆', 'Wedding bingo', 'A bingo card per function and a leaderboard'] };

let GA = { loaded: false }, GA_AT = 0, GA_BUSY = null;
function gaLoad(force) {
  if (!(CLOUD.on && CLOUD.id)) return Promise.resolve(GA);
  if (GA.pid !== CLOUD.id) { GA = { loaded: false, pid: CLOUD.id }; GA_AT = 0; }
  if (!force && Date.now() - GA_AT < 30000) return Promise.resolve(GA);
  // A forced load after a change must not settle for a load that started before the change.
  if (GA_BUSY) return force ? GA_BUSY.then(() => gaLoad(true)) : GA_BUSY;
  const pid = CLOUD.id;
  GA_BUSY = api('/planners/' + pid + '/guestapp').then(r => {
    const same = GA.loaded && JSON.stringify(Object.assign({}, GA, { pid: 0 })) === JSON.stringify(Object.assign({ loaded: true }, r, { pid: 0 }));
    GA = Object.assign({ loaded: true, pid }, r); GA_AT = Date.now();
    if (route === 'guestapp' && !same) requestRender();
    return GA;
  }).catch(e => { if (!GA.loaded) { GA = { loaded: true, pid, error: e.message }; if (route === 'guestapp') requestRender(); } return GA; }).finally(() => { GA_BUSY = null; });
  return GA_BUSY;
}
async function gaDo(body, ok) {
  try { const r = await api('/planners/' + CLOUD.id + '/guestapp', { method: 'POST', body }); if (ok) toast(ok); await gaLoad(true); requestRender(); return r; }
  catch (e) { toast(e.message); return null; }
}

/** A family's guest app link, for WhatsApp messages ({app}). */
function gaLink(g) {
  if (!GA.app || !GA.invite || !GA.invite.live) return '';
  const k = gk(g), x = (GA.app.links || []).find(l => (l.k || l.n) === k);
  return x && x.included ? x.link : '';
}
const _gaGuestVals = guestVals;
guestVals = function (g) { return Object.assign(_gaGuestVals(g), { app: gaLink(g) }); };

const gaWhen = s => { try { return fdt(s); } catch (e) { return ''; } };
const gaCopy = t => { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Link copied')).catch(() => window.prompt('Copy this link', t)); };

VIEWS.guestapp = function () {
  const head = el('<div>' + ph('Guest App', 'A wedding app for your guests, opened from WhatsApp with no download: each family sees their own functions, stay and pickup, and can use a disposable camera, chat and play wedding bingo.') + '</div>').firstChild;
  if (!CLOUD.on) return needCloud('Guest App', 'the guest app');
  gaLoad();
  if (!GA.loaded) return [head, el('<div class="card"><p class="note">Loading your guest app…</p></div>')];
  if (GA.error) { const c = el('<div class="card"><p>' + esc(GA.error) + '</p><button class="btn">Try again</button></div>'); c.querySelector('button').onclick = () => { GA = { loaded: false }; gaLoad(true); requestRender(); }; return [head, c]; }
  const can = GA.canEdit, out = [head];
  if (!GA.invite) {
    const c = el('<div class="card"><h3>📱 First, your wedding invite</h3><p>The guest app opens from your wedding invite: it uses the same families, functions and personal links. Make the invite first, then switch the app on here.</p><button class="btn pri">Go to Wedding Invite</button></div>');
    c.querySelector('button').onclick = () => go('invite');
    return out.concat(c);
  }
  if (!GA.app) {
    const c = el('<div class="card"><h3>📱 Your wedding guest app</h3><p>Each family gets its own link (send it on WhatsApp with your invite). It opens like an app, with no download:</p><ul class="note" style="line-height:1.8">' +
      '<li>🗓️ Their functions only, with venue, dress code, directions and calendar reminders</li><li>💌 A letter from you, with their name</li><li>🏨 Their hotel, room and pickup</li><li>📸 A disposable camera: a few shots per guest per function, saved to your photo gallery</li><li>💬 Chat and 🏆 wedding bingo</li></ul>' +
      (GA.invite.live ? '' : '<p class="note">Guests can open it once your invite is published.</p>') +
      (can ? '<button class="btn pri" data-start>✨ Switch on the guest app (free plan)</button>' : '<p class="note">Ask ' + esc(CLOUD.meta.owner || 'the owner') + ' to switch it on, or to give you access to the wedding invite in Sharing.</p>') + '</div>');
    const b = c.querySelector('[data-start]'); if (b) b.onclick = () => gaDo({ op: 'start' }, 'Your guest app is on');
    return out.concat(c, gaPlansCard());
  }
  const A = GA.app, s = A.settings;
  if (!GA.invite.live) out.push(el('<div class="banner"><span>Guests can open the app once your wedding invite is published (Wedding Invite page).</span></div>'));
  const status = el('<div class="card"><h3>📱 Guest app <small>' + esc(A.url.replace(/^https?:\/\//, '')) + '</small></h3>' +
    '<div class="grid g3" style="margin:6px 0 10px">' + kpi('Plan', esc(A.planName), A.paidUntil ? 'Until ' + gaWhen(A.paidUntil) : A.plan === 'free' ? 'Free plan' : 'No end date', A.plan === 'free' ? '' : 't') + kpi('Families', String((A.links || []).filter(l => l.included).length), 'with their own link', 'm') + kpi('Chat', String(A.chats), A.chats === 1 ? 'message' : 'messages') + '</div>' +
    '<p style="margin:0 0 8px">' + (s.on ? pill('On for guests', 'ok') : pill('Switched off', 'bad')) + ' ' + A.features.map(k => GA_FEATS[k] ? pill(GA_FEATS[k][0] + ' ' + GA_FEATS[k][1]) : '').join(' ') + '</p>' +
    (GA.cfg && GA.cfg.devNotice ? '<p class="note" style="background:#fff4cc;padding:6px 10px;border-radius:8px">🚧 The guest app is still being tested, so guests see “' + esc(GA.cfg.devNotice) + '” at the top of every screen.</p>' : '') +
    '<p class="note">Each family’s link is below. In WhatsApp messages (Contacts → Messages), <code>{app}</code> adds the family’s guest app link. People without a link can ask to join at ' + esc(A.url.replace(/^https?:\/\//, '')) + '.</p></div>');
  out.push(status);
  if (can) out.push(gaSettingsCard(A));
  out.push(gaNewsCard(A, can));
  if (can) out.push(gaJoinsCard(A));
  if (can) out.push(gaLinksCard(A));
  if (A.features.includes('chat')) out.push(gaChatCard(A, can));
  if (A.features.includes('camera')) out.push(gaPhotosCard(A, can));
  out.push(gaPlansCard());
  return out;
};

function gaPlansCard() {
  const cfg = GA.cfg || { plans: [] }, cur = GA.app ? GA.app.plan : '', owner = CLOUD.meta.role === 'owner';
  const c = el('<div class="card"><h3>Guest app plans</h3>' + (cfg.banner ? '<div class="banner">' + esc(cfg.banner) + '</div>' : '') + '<div class="plans">' + cfg.plans.map(p =>
    '<div class="plan' + (p.badge ? ' hot' : '') + '">' + (p.badge ? '<span class="pb">' + esc(p.badge) + '</span>' : '') + '<h3>' + esc(p.name) + '</h3><div class="pp">' + (p.price ? (p.contactOnly ? 'from ' : '') + inr(p.price) : 'Free') + '</div><div class="note">' + esc(p.tagline || '') + '</div><ul>' + p.features.map(x => '<li>' + esc(x.text) + '</li>').join('') + '</ul>' +
    (p.planId === cur ? '<p class="note"><b>Your plan</b></p>' : p.price && cfg.salesOn && owner && !p.contactOnly && GA.app ? '<button class="btn pri wide keep" data-gabuy="' + esc(p.planId) + '">Choose ' + esc(p.name) + '</button>' : p.price ? '<p class="note">' + (cfg.salesOn && !p.contactOnly ? (GA.app ? 'Only the owner can buy a plan.' : 'Switch the app on first.') : 'Message us to get this plan.') + '</p>' : '') + '</div>').join('') + '</div></div>');
  $$('[data-gabuy]', c).forEach(b => b.onclick = async () => {
    b.disabled = true; const label = b.textContent; b.textContent = 'Opening payment…';
    try {
      const o = await api('/planners/' + CLOUD.id + '/guestapp', { method: 'POST', body: { op: 'checkout', plan: b.dataset.gabuy } });
      let res = {};
      if (o.provider === 'razorpay') {
        await loadRazorpay();
        res = await new Promise((ok, bad) => { let done = false; const r = new window.Razorpay(Object.assign({}, o.clientData, { order_id: o.orderId, name: 'Pandora Templates', description: 'Wedding guest app', prefill: { email: CLOUD.meta.owner }, theme: { color: '#3B1F4A' }, handler: x => { done = true; ok(x); }, modal: { ondismiss: () => { if (!done) bad(new Error('Payment cancelled. You can try again any time.')); } } })); r.open(); });
      }
      await api('/planners/' + CLOUD.id + '/guestapp', { method: 'POST', body: Object.assign({ op: 'verify' }, res) });
      toast('🎉 Your guest app plan is active. Thank you!'); await gaLoad(true); requestRender();
    } catch (e) { toast(e.message); b.disabled = false; b.textContent = label; }
  });
  return c;
}

function gaSettingsCard(A) {
  const s = A.settings, cfg = GA.cfg || { plans: [] }, plan = cfg.plans.find(p => p.planId === A.plan) || { unlocks: [] };
  const toggles = Object.keys(GA_FEATS).map(k => {
    const inPlan = (plan.unlocks || []).includes(k);
    return '<label class="chk" style="display:flex;gap:8px;align-items:flex-start;margin:6px 0' + (inPlan ? '' : ';opacity:.55') + '"><input type="checkbox" data-feat="' + k + '"' + (inPlan && !s.off.includes(k) ? ' checked' : '') + (inPlan ? '' : ' disabled') + '><span><b>' + GA_FEATS[k][0] + ' ' + esc(GA_FEATS[k][1]) + '</b> <span class="note">' + esc(GA_FEATS[k][2]) + (inPlan ? '' : ' · not in your plan') + '</span></span></label>';
  }).join('');
  const c = el('<div class="card"><h3>What guests see</h3>' +
    '<label class="chk" style="display:flex;gap:8px;margin:0 0 10px"><input type="checkbox" data-on' + (s.on ? ' checked' : '') + '><b>The guest app is on</b></label>' + toggles +
    '<label class="field" style="margin-top:12px">Letter to each family <span class="note">({name} = the family, {couple} = your names)</span><textarea class="inp" rows="6" data-letter maxlength="1500">' + esc(s.letter) + '</textarea></label>' +
    '<div class="row2"><label class="field">Camera shots per guest per function<input class="inp" type="number" min="1" max="30" data-shots value="' + s.shots + '"></label></div>' +
    '<label class="chk" style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" data-review' + (s.review ? ' checked' : '') + '><span>Camera photos wait for my OK before guests see them</span></label>' +
    '<label class="chk" style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" data-always' + (s.camAlways ? ' checked' : '') + '><span>Camera works any day <span class="note">(else from 3 hours before each function until the next morning)</span></span></label>' +
    '<label class="chk" style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" data-joins' + (s.joins ? ' checked' : '') + '><span>People without a link can ask to join (you approve each one)</span></label>' +
    '<label class="field" style="margin-top:12px">Bingo squares, one per line <span class="note">(each guest gets 9 of them, shuffled)</span><textarea class="inp" rows="6" data-bingo>' + esc(s.bingo.join('\n')) + '</textarea></label>' +
    '<button class="btn pri" data-save>Save</button></div>');
  c.querySelector('[data-save]').onclick = () => gaDo({ op: 'settings', settings: {
    on: c.querySelector('[data-on]').checked,
    off: Object.keys(GA_FEATS).filter(k => { const x = c.querySelector('[data-feat="' + k + '"]'); return x && !x.disabled && !x.checked; }),
    letter: c.querySelector('[data-letter]').value, shots: Number(c.querySelector('[data-shots]').value),
    review: c.querySelector('[data-review]').checked, camAlways: c.querySelector('[data-always]').checked, joins: c.querySelector('[data-joins]').checked,
    bingo: c.querySelector('[data-bingo]').value.split('\n').map(x => x.trim()).filter(Boolean)
  } }, 'Saved. Guests see it next time they open the app.');
  return c;
}

function gaNewsCard(A, can) {
  const news = A.posts.filter(p => p.kind === 'news');
  const c = el('<div class="card"><h3>📣 Announcements</h3>' + (can ? '<p class="note">Shows at the top of every guest’s app, e.g. “Baraat leaves at 6:30 from the hotel lobby”.</p><textarea class="inp" rows="3" maxlength="600" data-news placeholder="Write an announcement"></textarea><div class="bar" style="margin:8px 0 12px"><button class="btn pri" data-post>Post to all guests</button></div>' : '') +
    (news.length ? news.map(p => '<div class="hb" style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--line,#eee)"><div style="flex:1;white-space:pre-wrap' + (p.status === 'hidden' ? ';opacity:.5' : '') + '">' + esc(p.text) + '<div class="note">' + esc(ago(p.at)) + (p.status === 'hidden' ? ' · hidden' : '') + '</div></div>' + (can ? '<button class="btn sm" data-tog="' + p.id + '" data-st="' + p.status + '">' + (p.status === 'hidden' ? 'Show' : 'Hide') + '</button>' : '') + '</div>').join('') : '<p class="note">No announcements yet.</p>') + '</div>');
  const b = c.querySelector('[data-post]'); if (b) b.onclick = () => { const t = c.querySelector('[data-news]').value.trim(); if (!t) return toast('Write the announcement first'); gaDo({ op: 'news', text: t }, 'Posted to every guest'); };
  $$('[data-tog]', c).forEach(x => x.onclick = () => gaDo({ op: x.dataset.st === 'hidden' ? 'show' : 'hide', id: x.dataset.tog }));
  return c;
}

function gaJoinsCard(A) {
  const pend = A.joins.filter(j => j.status === 'pending'), ok = A.joins.filter(j => j.status === 'approved');
  if (!pend.length && !ok.length) return el('<div class="card"><h3>🙋 Join requests</h3><p class="note">Nobody has asked to join yet. People without a family link can ask at ' + esc(A.url.replace(/^https?:\/\//, '')) + '.</p></div>');
  const row = j => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line,#eee)"><div style="flex:1;min-width:180px"><b>' + esc(j.name) + '</b> ' + (j.side ? pill(j.side === 'bride' ? 'Bride’s side' : 'Groom’s side') : '') + (j.phone ? ' <span class="note">' + esc(j.phone) + '</span>' : '') + (j.note ? '<div class="note">' + esc(j.note) + '</div>' : '') + '</div>' +
    (j.status === 'pending' ? '<button class="btn sm pri" data-ok="' + j.id + '">Let in</button><button class="btn sm" data-no="' + j.id + '">Decline</button>' : '<button class="btn sm" data-copy="' + esc(j.link) + '">Copy link</button>' + (j.phone ? ' <a class="btn sm" target="_blank" rel="noopener" href="' + esc(waHref(j.phone, 'Here is your link to our wedding app: ' + j.link)) + '">💬 WhatsApp</a>' : '')) + '</div>';
  const c = el('<div class="card"><h3>🙋 Join requests' + (pend.length ? ' <small>' + pend.length + ' waiting</small>' : '') + '</h3>' + pend.map(row).join('') + (ok.length ? '<p class="note" style="margin-top:12px">Let in (they open the app from the same page; their link is here too):</p>' + ok.map(row).join('') : '') + '</div>');
  $$('[data-ok]', c).forEach(b => b.onclick = () => gaDo({ op: 'approve', id: b.dataset.ok }, 'Let in. Their page opens the app by itself.'));
  $$('[data-no]', c).forEach(b => b.onclick = () => gaDo({ op: 'decline', id: b.dataset.no }, 'Declined'));
  $$('[data-copy]', c).forEach(b => b.onclick = () => gaCopy(b.dataset.copy));
  return c;
}

function gaLinksCard(A) {
  const links = A.links || [];
  if (!links.length) return el('<div class="card"><h3>👨‍👩‍👧 Family links</h3><p class="note">Add families to your guest list (and to the invite) to get their links.</p></div>');
  const fam = k => d().groups.get(k) || [];
  const c = el('<div class="card"><h3>👨‍👩‍👧 Family links <small>' + links.length + '</small></h3><p class="note">Each link opens that family’s own app. Sending it from here opens WhatsApp with the message ready; you press send.</p><div class="tw"><table class="tbl"><thead><tr><th>Family</th><th></th></tr></thead><tbody>' +
    links.map((l, i) => { const g = fam(l.k || l.n)[0], phone = g && g.phone; return '<tr><td>' + esc(l.n) + (l.included ? '' : ' ' + pill('Not in your plan', 'warn')) + '</td><td style="white-space:nowrap;text-align:right">' + (l.included ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(l.link) + '">Open</a> <button class="btn sm" data-cp="' + i + '">Copy</button>' + (phone ? ' <a class="btn sm" target="_blank" rel="noopener" href="' + esc(waHref(phone, 'Namaste ' + l.n + '! Here is your link to our wedding app, with your schedule, stay and more: ' + l.link)) + '">💬</a>' : '') : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>');
  $$('[data-cp]', c).forEach(b => b.onclick = () => gaCopy(links[+b.dataset.cp].link));
  return c;
}

function gaChatCard(A, can) {
  const chat = A.posts.filter(p => p.kind === 'chat');
  const room = r => r === 'bride' ? 'Bride’s side' : r === 'groom' ? 'Groom’s side' : 'Everyone';
  const c = el('<div class="card"><h3>💬 Guest chat <small>latest</small></h3>' + (chat.length ? chat.slice(0, 30).map(p => '<div style="display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-top:1px solid var(--line,#eee)"><div style="flex:1' + (p.status === 'hidden' ? ';opacity:.5' : '') + '"><b>' + esc(p.name) + '</b> <span class="note">' + esc(room(p.room)) + ' · ' + esc(ago(p.at)) + (p.status === 'hidden' ? ' · hidden' : '') + '</span><div style="white-space:pre-wrap">' + esc(p.text) + '</div></div>' + (can ? '<button class="btn sm" data-tog="' + p.id + '" data-st="' + p.status + '">' + (p.status === 'hidden' ? 'Show' : 'Hide') + '</button>' : '') + '</div>').join('') : '<p class="note">No messages yet.</p>') + '</div>');
  $$('[data-tog]', c).forEach(x => x.onclick = () => gaDo({ op: x.dataset.st === 'hidden' ? 'show' : 'hide', id: x.dataset.tog }));
  return c;
}

function gaPhotosCard(A, can) {
  const st = s => s === 'review' ? pill('Waiting for you', 'warn') : s === 'hidden' ? pill('Hidden', 'bad') : '';
  const c = el('<div class="card"><h3>📸 Camera photos <small>latest</small></h3><p class="note">Guests’ camera photos are also saved in your Photo Gallery, in “Guests’ photos”.</p>' + (A.photos.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px">' + A.photos.map(p => '<div><img src="' + esc(p.t) + '" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px' + (p.status === 'hidden' ? ';opacity:.4' : '') + '"><div class="note" style="font-size:11px">' + esc(p.by) + ' ' + st(p.status) + '</div>' +
    (can ? (p.status === 'ready' ? '<button class="btn sm" data-ph="' + p.id + '" data-to="hidden">Hide</button>' : '<button class="btn sm pri" data-ph="' + p.id + '" data-to="ready">' + (p.status === 'review' ? 'Approve' : 'Show') + '</button>' + (p.status === 'review' ? ' <button class="btn sm" data-ph="' + p.id + '" data-to="hidden">Hide</button>' : '')) : '') + '</div>').join('') + '</div>' : '<p class="note">No camera photos yet.</p>') + '</div>');
  $$('[data-ph]', c).forEach(b => b.onclick = () => gaDo({ op: 'photo', id: b.dataset.ph, status: b.dataset.to }));
  return c;
}
