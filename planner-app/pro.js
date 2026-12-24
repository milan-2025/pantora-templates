/* ---------- Planner Pro: all of a wedding planner's weddings in one login, with their own name and logo ----------
 * The home screen lists every wedding with what needs attention; each one opens as an ordinary planner. Couples see
 * the business's logo in place of ours. Rules and prices: lib/planner/proCore.ts, lib/planner/pro.ts (/api/planner/pro).
 */
let PRO = null, PRO_TAB = 'weddings';
const BRAND0 = $('.brand').innerHTML;
const PRO_WANT = () => store.get('pp_pro') === '1';
if (/[?&]pro=1(&|$)/.test(location.search)) store.set('pp_pro', '1');
const studioNow = () => (CLOUD.on && CLOUD.meta && CLOUD.meta.studio) || null;
/** Is the signed-in person on this wedding's planning team (not the couple's family)? */
const proStaff = () => { const s = studioNow(); return !!(s && CLOUD.studio && CLOUD.studio.id === s.id); };
const proApi = b => api('/pro', b ? { method: 'POST', body: b } : {});

/** After sign-in: a business goes to its list of weddings, a new one to the start form. True when it took over. */
function proRoute(noAuto, last) {
  if (CLOUD.studio) {
    const want = PRO_WANT(); store.del('pp_pro');
    if (!noAuto && !want && last && CLOUD.list.some(p => p.id === last)) return false;
    proHome(); return true;
  }
  if (PRO_WANT()) { proStart(); return true; }
  return false;
}
function proUnbrand() { const b = $('.brand'); b.innerHTML = BRAND0; delete b.dataset.pro; }
function proGate(html) {
  clearInterval(CLOUD.pollT); CLOUD.on = false; hideLanding(); proUnbrand();
  document.body.classList.add('gated'); const g = $('#gate'); g.className = 'prog'; g.innerHTML = '<div class="prow">' + html + '</div>'; g.style.display = 'block'; g.scrollTop = 0; return g;
}
const _gatePro = gate; gate = function () { proUnbrand(); $('#gate').className = ''; return _gatePro.apply(this, arguments); };
const _ungatePro = ungate; ungate = function () { $('#gate').className = ''; return _ungatePro.apply(this, arguments); };
const proModal = h => { const m = modal(h); m.classList.add('trad-m'); return m; };

function proStart() {
  const g = gate('<h1>Your weddings, your name on them</h1><p class="note">Signed in as <b>' + esc(CLOUD.email) + '</b>. The free trial needs no card.</p><form><label class="field">Business name<input class="inp" name="name" maxlength="60" required autocomplete="organization" placeholder="Saffron Weddings"></label><label class="field">Phone for couples (optional)<input class="inp" name="phone" type="tel" maxlength="20" autocomplete="tel"></label><button class="btn pri wide">Start free trial</button></form><button class="btn ghost wide" data-own>I’m planning my own wedding instead</button><button class="btn ghost wide" data-out>Sign out</button>');
  $('form', g).onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('button', f); b.disabled = true;
    try { await proApi({ op: 'start', name: f.name.value, phone: f.phone.value }); track('StartTrial', { value: 0, currency: 'INR', content_name: 'Planner Pro' }); await startCloud(true); } catch (err) { toast(err.message); b.disabled = false; }
  };
  $('[data-own]', g).onclick = () => { store.del('pp_pro'); startCloud(true); };
  $('[data-out]', g).onclick = () => { store.del('pp_pro'); signOut(); };
}

async function proHome(tab) {
  if (tab) PRO_TAB = tab;
  if (!PRO) proGate('<p class="note" style="padding:40px 0;text-align:center">Opening your weddings…</p>'); else proDraw();
  try { PRO = await proApi(); if (!PRO.studio) return proStart(); proDraw(); }
  catch (e) {
    if (e.status === 401) return signOut(true);
    if (PRO) return toast(e.message);
    const g = gate('<h1>Couldn’t open your weddings</h1><p class="note">' + esc(e.message) + '</p><button class="btn pri wide" data-again>Try again</button><button class="btn ghost wide" data-out>Sign out</button>');
    $('[data-again]', g).onclick = () => proHome(); $('[data-out]', g).onclick = () => signOut();
  }
}
const proLogo = (s, size) => s.logo ? '<img class="prologo" src="' + esc(s.logo) + '" alt="" style="height:' + size + 'px">' : '<span class="proini" style="width:' + size + 'px;height:' + size + 'px;background:' + esc(s.color || '#3B1F4A') + '">' + esc((s.name || '?').trim().charAt(0).toUpperCase()) + '</span>';
function proDraw() {
  const s = PRO.studio, own = s.role === 'owner', tabs = [['weddings', 'Weddings']].concat(own ? [['team', 'Team'], ['business', 'Business'], ['plan', 'Plan']] : []);
  if (!tabs.some(t => t[0] === PRO_TAB)) PRO_TAB = 'weddings';
  const g = proGate('<header class="proh">' + proLogo(s, 44) + '<div class="sp"><h1>' + esc(s.name) + '</h1><small>' + esc(CLOUD.email) + '</small></div><button class="btn ghost sm" data-out>Sign out</button></header>' +
    '<nav class="protabs">' + tabs.map(t => '<button type="button" data-tab="' + t[0] + '" aria-current="' + (t[0] === PRO_TAB) + '">' + t[1] + '</button>').join('') + '</nav>' + proBanner(s, own) + '<div data-body></div>');
  $$('[data-tab]', g).forEach(b => b.onclick = () => { PRO_TAB = b.dataset.tab; proDraw(); });
  $('[data-out]', g).onclick = () => signOut();
  const up = $('[data-renew]', g); if (up) up.onclick = () => { PRO_TAB = 'plan'; proDraw(); };
  ({ weddings: proWeddings, team: proTeam, business: proBusiness, plan: proPlans })[PRO_TAB]($('[data-body]', g));
}
function proBanner(s, own) {
  const t = s.status === 'suspended' ? 'Your account is paused. Please contact Pandora Templates.' : s.status === 'ended' ? 'Your plan has ended. Every wedding can still be read; renew to edit them again.' : s.status === 'trial' ? 'Free trial: ' + s.daysLeft + ' day' + (s.daysLeft === 1 ? '' : 's') + ' left, with room for ' + (s.limits.weddings == null ? '∞' : s.limits.weddings) + ' weddings.' : s.daysLeft <= 14 ? 'Your plan ends in ' + s.daysLeft + ' day' + (s.daysLeft === 1 ? '' : 's') + '.' : '';
  return t ? '<div class="banner"><span>' + esc(t) + '</span>' + (own && s.status !== 'suspended' && PRO_TAB !== 'plan' ? '<button class="btn sm pri keep" data-renew>' + (s.status === 'trial' ? 'See plans' : 'Renew') + '</button>' : '') + '</div>' : '';
}
const proWhen = l => l < -1 ? -l + ' days late' : l === -1 ? '1 day late' : l === 0 ? 'Today' : l === 1 ? 'Tomorrow' : 'In ' + l + ' days';
const proDate = d => d ? fdt(d + 'T00:00:00') : 'Date not set';

function proWeddings(box) {
  const s = PRO.studio, all = PRO.weddings, open = all.filter(w => !w.done).sort((a, b) => (a.daysTo == null) - (b.daysTo == null) || (a.daysTo < 0) - (b.daysTo < 0) || a.daysTo - b.daysTo), done = all.filter(w => w.done);
  const every = open.reduce((n, w) => n + w.todo.length, 0), todo = open.flatMap(w => w.todo.slice(0, 3).map(t => Object.assign({ w }, t))).sort((a, b) => a.left - b.left).slice(0, 6), // a few from each, so one busy wedding doesn't hide the rest
    mineIds = new Set(all.map(w => w.id)), other = CLOUD.list.filter(p => !mineIds.has(p.id));
  const card = w => '<article class="prow-c" data-id="' + esc(w.id) + '"><button type="button" class="procard" data-open><span class="prod"><b>' + (w.daysTo == null ? '–' : w.daysTo < 0 ? '✓' : w.daysTo) + '</b><small>' + (w.daysTo == null ? 'no date' : w.daysTo < 0 ? 'wedding over' : w.daysTo === 0 ? 'today' : w.daysTo === 1 ? 'day to go' : 'days to go') + '</small></span><span class="prot"><b>' + esc(w.names) + '</b><small>' + esc([proDate(w.date), w.city].filter(Boolean).join(' · ')) + '</small></span></button>' +
    '<p class="prol">' + (w.guests ? '<b>' + w.yes + '</b> of ' + w.guests + ' guests coming' + (w.waiting ? ', ' + w.waiting + ' yet to reply' : '') : 'No guests added yet') + '</p>' +
    '<p class="prol">' + ([w.late ? '<span class="late">' + w.late + ' task' + (w.late > 1 ? 's' : '') + ' late</span>' : '', w.week ? w.week + ' task' + (w.week > 1 ? 's' : '') + ' this week' : '', w.dueLate ? '<span class="late">' + inr(w.dueLate) + ' overdue</span>' : '', w.dueWeek ? inr(w.dueWeek) + ' to pay this week' : ''].filter(Boolean).join(' · ') || 'Nothing due this week') + '</p>' +
    '<div class="prof"><small>' + (w.shared.length ? 'Shared with ' + esc(w.shared[0]) + (w.shared.length > 1 ? ' +' + (w.shared.length - 1) : '') : 'Not shared with the couple') + '</small><button type="button" class="btn sm ghost" data-more aria-label="More for ' + esc(w.names) + '">More</button></div></article>';
  box.innerHTML = '<div class="proa"><h2>' + open.length + ' open wedding' + (open.length === 1 ? '' : 's') + '</h2><button class="btn pri" data-add' + (s.live ? '' : ' disabled') + '>+ New wedding</button></div>' +
    (todo.length ? '<section class="proneed"><h3>Needs attention</h3><ul>' + todo.map((t, i) => '<li><button type="button" data-todo="' + i + '"><span class="' + (t.left < 0 ? 'late' : '') + '">' + proWhen(t.left) + '</span><span><b>' + esc((t.kind === 'pay' ? 'Pay ' + t.text + ' ' + inr(t.amount) : t.text)) + '</b><small>' + esc(t.w.names) + '</small></span></button></li>').join('') + '</ul>' + (every > todo.length ? '<p class="note">' + (every - todo.length) + ' more in the weddings below</p>' : '') + '</section>' : '') +
    (open.length ? '<div class="progrid">' + open.map(card).join('') + '</div>' : '<div class="empty">Add your first wedding. Pick a tradition and its functions, tasks, rituals and budget heads are filled in for you.</div>') +
    (done.length ? '<details class="prodone"><summary>Done (' + done.length + ')</summary><ul>' + done.map(w => '<li data-id="' + esc(w.id) + '"><button type="button" class="lnk" data-open>' + esc(w.names) + '</button><small>' + esc(proDate(w.date)) + '</small><button type="button" class="btn sm ghost" data-re>Open again</button></li>').join('') + '</ul></details>' : '') +
    (other.length ? '<section class="prodone"><h3>Also on this login</h3><div class="plist">' + other.map(p => '<button class="pitem" data-oth="' + esc(p.id) + '"><b>' + esc(p.names) + '</b><small>' + (p.role === 'owner' ? 'Your own planner' : 'Shared with you') + '</small></button>').join('') + '</div></section>' : '');
  const byId = e => all.find(w => w.id === e.closest('[data-id]').dataset.id);
  $('[data-add]', box).onclick = proNew;
  $$('[data-open]', box).forEach(b => b.onclick = () => openPlanner(byId(b).id));
  $$('[data-todo]', box).forEach(b => b.onclick = async () => { const t = todo[+b.dataset.todo]; await openPlanner(t.w.id); if (CLOUD.on) go(t.kind === 'pay' ? 'payments' : 'tasks'); });
  $$('[data-more]', box).forEach(b => b.onclick = () => proMore(byId(b)));
  $$('[data-re]', box).forEach(b => b.onclick = () => proDo({ op: 'reopen', id: byId(b).id }, 'Open again'));
  $$('[data-oth]', box).forEach(b => b.onclick = () => openPlanner(b.dataset.oth));
}
async function proDo(body, ok) { try { const r = await proApi(body); if (ok) toast(ok); await proHome(); return r || true; } catch (e) { toast(e.message); if (e.data && (e.data.reason === 'weddings' || e.data.reason === 'team' || e.data.reason === 'ended') && PRO.studio.role === 'owner') { PRO_TAB = 'plan'; proDraw(); } return null; } }

function proNew() {
  const m = proModal('<h2>New wedding</h2><form><div class="row2"><label class="field">Bride<input class="inp" name="bride" maxlength="60" autocomplete="off" required></label><label class="field">Groom<input class="inp" name="groom" maxlength="60" autocomplete="off" required></label></div><div class="row2"><label class="field">Wedding date<input class="inp" type="date" name="date"></label><label class="field">City<input class="inp" name="city" maxlength="60" autocomplete="off"></label></div>' +
    '<label class="field">Traditions<select class="inp" name="trad">' + TRAD_KEYS.map(k => '<option value="' + k + '">' + esc(TRADITIONS[k].label) + '</option>').join('') + '</select><small class="note">Fills in the functions, tasks, rituals and budget heads. You can change all of it.</small></label>' +
    '<label class="field">Couple’s email (optional)<input class="inp" type="email" name="email" autocomplete="off"><small class="note">They get their own login to this wedding, with your name on it. You can also share it later from Sharing.</small></label>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn" data-x>Cancel</button><button class="btn pri">Create</button></div></form>');
  $('[data-x]', m).onclick = () => m.remove(); $('[name=bride]', m).focus();
  $('form', m).onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('.pri', f), st = traditionState(f.trad.value); b.disabled = true; b.textContent = 'Creating…';
    st.demo = false; Object.assign(st.settings, { bride: f.bride.value.trim(), groom: f.groom.value.trim(), date: f.date.value, city: f.city.value.trim() });
    try { const r = await proApi({ op: 'wedding', state: stripLocal(st), email: f.email.value }); m.remove(); PRO = null; if (r.invited === false) toast('The wedding is ready, but the couple’s email didn’t go. Share it from Sharing.'); await openPlanner(r.id); }
    catch (err) { toast(err.message); b.disabled = false; b.textContent = 'Create'; if (err.data && err.data.reason) { m.remove(); if (PRO.studio.role === 'owner') { PRO_TAB = 'plan'; proDraw(); } } }
  };
}
function proMore(w) {
  const own = PRO.studio.role === 'owner';
  const m = proModal('<h2>' + esc(w.names) + '</h2><div class="plist"><button class="pitem" data-o><b>Open the planner</b><small>Guests, budget, vendors, tasks and everything else</small></button><button class="pitem" data-d><b>Mark as done</b><small>It moves to Done, stays readable, and frees a place on your plan</small></button>' + (own ? '<button class="pitem" data-h><b>Hand over to the couple</b><small>They become the owner. It leaves your list, and you keep access as a helper</small></button>' : '') + '</div><div class="bar" style="justify-content:flex-end"><button class="btn" data-x>Close</button></div>');
  $('[data-x]', m).onclick = () => m.remove(); $('[data-o]', m).onclick = () => { m.remove(); openPlanner(w.id); };
  $('[data-d]', m).onclick = () => { m.remove(); proDo({ op: 'done', id: w.id }, 'Moved to Done'); };
  const h = $('[data-h]', m); if (h) h.onclick = () => {
    m.remove();
    const n = proModal('<h2>Hand over ' + esc(w.names) + '</h2><p>The couple becomes the owner for good, and you can’t undo this yourself. Editing stays open until ' + esc(PRO.studio.expiresAt ? fdt(PRO.studio.expiresAt) : 'your plan ends') + '; after that they can choose their own plan.</p><form><label class="field">Couple’s email<input class="inp" type="email" name="email" required value="' + esc(w.shared[0] || '') + '"></label><div class="bar" style="justify-content:flex-end;margin-top:14px"><button type="button" class="btn" data-x>Cancel</button><button class="btn pri">Hand over</button></div></form>');
    $('[data-x]', n).onclick = () => n.remove();
    $('form', n).onsubmit = async e => { e.preventDefault(); const b = $('.pri', n); b.disabled = true; if (await proDo({ op: 'handover', id: w.id, email: e.target.email.value }, 'Handed over. We’ve emailed them.')) n.remove(); else b.disabled = false; };
  };
}
function proTeam(box) {
  const s = PRO.studio;
  box.innerHTML = '<div class="card"><h3>Team <small>' + s.team.length + ' of ' + (s.limits.team == null ? '∞' : s.limits.team) + '</small></h3><p>Everyone here can open and edit every wedding, and add new ones. Only you can change the team, the business details and the plan.</p><ul class="plist2">' +
    s.team.map(e => '<li><span>' + esc(e) + '</span><button class="btn sm ghost" data-rm="' + esc(e) + '">Remove</button></li>').join('') + '</ul><form class="bar" style="margin-top:12px"><input class="inp" type="email" name="email" required placeholder="teammate@example.com" aria-label="Email" style="flex:1;min-width:200px"><button class="btn pri">Add</button></form></div>';
  $('form', box).onsubmit = async e => { e.preventDefault(); const b = $('.pri', box); b.disabled = true; await proDo({ op: 'teamAdd', email: e.target.email.value }, 'Added. We’ve emailed them.'); b.disabled = false; };
  $$('[data-rm]', box).forEach(b => b.onclick = async () => { if (await askPro('Remove ' + b.dataset.rm + '?', 'They lose access to all your weddings straight away.', 'Remove')) proDo({ op: 'teamRemove', email: b.dataset.rm }, 'Removed'); });
}
const askPro = (a, b, c) => { const p = ask(a, b, c); const m = $$('.mask').pop(); if (m) m.classList.add('trad-m'); return p; };
/** A logo small enough to show on every screen. */
async function proShrink(file) {
  const im = await createImageBitmap(file), k = Math.min(1, 360 / im.width, 180 / im.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  let u = c.toDataURL('image/png'); if (u.length > 100000) u = c.toDataURL('image/webp', .85); if (u.length > 100000 || !/^data:image\/(png|webp)/.test(u)) u = c.toDataURL('image/jpeg', .8); return u;
}
function proBusiness(box) {
  const s = PRO.studio; let logo;
  const draw = () => { $('[data-prev]', box).innerHTML = proLogo(Object.assign({}, s, { logo: logo === undefined ? s.logo : logo, color: $('[name=color]', box).value, name: $('[name=name]', box).value }), 56); };
  box.innerHTML = '<div class="card"><h3>What couples see</h3><p>Your logo and name replace ours in their planner’s menu and head the run sheets you share. The email that invites them comes in your name.</p><form><div class="bar" style="margin-bottom:12px"><span data-prev></span><label class="btn sm" style="cursor:pointer">Choose a logo<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-logo></label><button type="button" class="btn sm ghost" data-nologo>No logo</button></div>' +
    '<label class="field">Business name<input class="inp" name="name" maxlength="60" required value="' + esc(s.name) + '"></label><div class="row2"><label class="field">Phone<input class="inp" type="tel" name="phone" maxlength="20" value="' + esc(s.phone) + '"></label><label class="field">Website or Instagram link<input class="inp" name="website" maxlength="200" value="' + esc(s.website) + '" placeholder="saffronweddings.in"></label></div><label class="field" style="max-width:160px">Brand colour<input class="inp" type="color" name="color" value="' + esc(s.color || '#3b1f4a') + '" style="height:44px;padding:4px"></label><button class="btn pri" style="margin-top:12px">Save</button></form></div>';
  draw(); $('[name=color]', box).oninput = $('[name=name]', box).oninput = draw;
  $('[data-logo]', box).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { logo = await proShrink(f); draw(); } catch (er) { toast('That picture didn’t work. Use a PNG or JPG.'); } };
  $('[data-nologo]', box).onclick = () => { logo = ''; draw(); };
  $('form', box).onsubmit = async e => { e.preventDefault(); const f = e.target, b = $('.pri', f); b.disabled = true; await proDo(Object.assign({ op: 'business', name: f.name.value, phone: f.phone.value, website: f.website.value, color: f.color.value }, logo === undefined ? {} : { logo }), 'Saved'); b.disabled = false; };
}
function proPlans(box) {
  const s = PRO.studio, open = PRO.weddings.filter(w => !w.done).length;
  box.innerHTML = '<div class="card" style="margin-bottom:14px"><h3>' + (s.plan ? esc(s.plan.name) + ' plan' : 'Free trial') + '</h3><p>' + (s.live ? 'Until <b>' + fdt(s.expiresAt) + '</b>' : 'Ended ' + (s.expiresAt ? 'on ' + fdt(s.expiresAt) : '')) + ' · ' + open + ' of ' + (s.limits.weddings == null ? '∞' : s.limits.weddings) + ' open weddings · ' + s.team.length + ' of ' + (s.limits.team == null ? '∞' : s.limits.team) + ' team members</p></div><div class="plans">' +
    PRO.plans.map(p => '<div class="plan' + (p.badge ? ' hot' : '') + '">' + (p.badge ? '<span class="pb">' + esc(p.badge) + '</span>' : '') + '<h3>' + esc(p.name) + '</h3><div class="pp">' + inr(p.price) + '</div><div class="note">' + esc(p.tagline) + ' · valid ' + (p.days % 365 === 0 ? p.days / 365 + ' year' + (p.days > 365 ? 's' : '') : p.days + ' days') + '</div><ul><li>' + p.weddings + ' weddings open at once</li><li>' + p.team + ' team member' + (p.team === 1 ? '' : 's') + '</li><li>No limit on guests or vendors</li><li>Your logo for every couple</li></ul><button class="btn pri wide keep" data-buy="' + esc(p.id) + '">' + (s.plan && s.plan.id === p.id ? 'Renew' : 'Choose ' + esc(p.name)) + '</button></div>').join('') + '</div><p class="note" style="margin-top:12px">Done weddings don’t count. When a plan ends, every wedding stays readable and can be exported.</p>';
  $$('[data-buy]', box).forEach(b => b.onclick = async () => {
    const label = b.textContent; b.disabled = true; b.textContent = 'Opening payment…';
    try {
      const o = await proApi({ op: 'checkout', plan: b.dataset.buy }); let res = {};
      if (o.provider === 'razorpay') {
        await loadRazorpay();
        res = await new Promise((ok, bad) => { let fin = false; new window.Razorpay(Object.assign({}, o.clientData, { order_id: o.orderId, name: 'Pandora Templates', description: 'Planner Pro', prefill: { email: CLOUD.email }, theme: { color: '#3B1F4A' }, handler: x => { fin = true; ok(x); }, modal: { ondismiss: () => { if (!fin) bad(new Error('Payment cancelled. You can try again any time.')); } } })).open(); });
      }
      if (await proDo(Object.assign({ op: 'verify' }, res), 'Your plan is active. Thank you!')) return;
    } catch (e) { toast(e.message); }
    b.disabled = false; b.textContent = label;
  });
}

/* ---------- inside one wedding ---------- */
function proBrand() {
  const s = studioNow(), b = $('.brand'), key = s ? [s.name, s.logo, s.color, s.phone, proStaff()].join('|') : ''; if (b.dataset.pro === key || (!s && !b.dataset.pro)) return; b.dataset.pro = key;
  const top = $('.top b'); if (top) { if (!top.dataset.was) top.dataset.was = top.textContent; top.textContent = s ? s.name : top.dataset.was; if (s) top.setAttribute('data-notr', ''); else top.removeAttribute('data-notr'); }
  b.innerHTML = s ? proLogo(s, 42) + '<div data-notr><b class="pron">' + esc(s.name) + '</b>' + (s.phone && !proStaff() ? '<a class="prophone" href="tel:' + esc(s.phone.replace(/[^\d+]/g, '')) + '">' + esc(s.phone) + '</a>' : '') + '</div>' : BRAND0;
}
const _planChipPro = planChip; planChip = function () {
  proBrand(); const s = studioNow(), e = $('#planchip'); if (!s || !e) return _planChipPro.apply(this, arguments);
  const ended = CLOUD.meta.status !== 'active';
  e.innerHTML = proStaff() ? '<a class="pc" data-prohome><b>‹ All weddings</b>' + (ended ? ' · <b style="color:#E0675A">View only</b>' : '') + '</a>' : '<a data-go="plan" class="pc"><b>Your wedding planner</b>' + (ended ? ' · view only' : '') + '</a>';
};
document.addEventListener('click', async e => { if (!e.target.closest('[data-prohome]')) return; if (CLOUD.pushT || CLOUD.inflight) { try { await push(); } catch (x) { /* kept on this device and sent next time */ } } PRO = null; proHome('weddings'); });
const _upgradePro = upgradeModal; upgradeModal = function (reason) {
  const s = studioNow(); if (!s) return _upgradePro.apply(this, arguments);
  if (proStaff()) { PRO = null; return proHome('plan'); }
  modal('<h2>Ask ' + esc(s.name) + '</h2><p>' + esc(reason || 'They look after the plan for this wedding.') + '</p>' + (s.phone ? '<p><a class="btn pri" href="tel:' + esc(s.phone.replace(/[^\d+]/g, '')) + '">Call ' + esc(s.phone) + '</a></p>' : ''));
};
const _viewPlanPro = VIEWS.plan; VIEWS.plan = function () {
  const s = studioNow(); if (!s) return _viewPlanPro.apply(this, arguments);
  const m = CLOUD.meta, live = m.status === 'active';
  return [el('<div>' + ph(proStaff() ? 'Plan' : 'Your wedding planner', '') + '</div>').firstChild, el('<div class="card"><div class="bar" style="align-items:center">' + proLogo(s, 56) + '<h3 style="margin:0">' + esc(s.name) + '</h3></div>' +
    (proStaff() ? '<p>This wedding is on your Planner Pro plan' + (m.expiresAt ? (live ? ', open until <b>' : ', which closed on <b>') + fdt(m.expiresAt) + '</b>' : '') + '. No limit on guests, vendors or payments.</p><button class="btn pri keep" data-prohome>All weddings</button>'
      : '<p>' + esc(s.name) + ' runs this planner for you' + (live ? '' : '. It can be read but not changed at the moment, so ask them to open it again') + '. You can use every page here, and share it with your family from Sharing.</p><div class="bar">' + (s.phone ? '<a class="btn pri keep" href="tel:' + esc(s.phone.replace(/[^\d+]/g, '')) + '">Call ' + esc(s.phone) + '</a>' : '') + (s.website ? '<a class="btn keep" target="_blank" rel="noopener" href="' + esc(s.website) + '">Their website</a>' : '') + '</div>') + '</div>')];
};
const _pickPro = pickScreen; pickScreen = function () { if (CLOUD.studio) { PRO = null; return proHome('weddings'); } return _pickPro.apply(this, arguments); };
const _accountPro = VIEWS.account; VIEWS.account = function () {
  const out = _accountPro.apply(this, arguments);
  if (CLOUD.on && !CLOUD.studio && !studioNow() && CLOUD.meta && CLOUD.meta.role === 'owner') { const c = el('<div class="card"><h3>Plan weddings for clients?</h3><p>Planner Pro keeps every wedding in one login, with your logo on each couple’s planner.</p><a class="btn keep" href="/planner-pro">See Planner Pro</a></div>'); out.push(c); }
  return out;
};
