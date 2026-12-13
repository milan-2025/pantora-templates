/* ---------- notifications: the 🔔 bell, each person's settings, phone notifications ---------- */
// The server keeps each person's list and settings (api /planners/:id/notify). It sends them when a task is
// assigned to someone, and once a day for deadlines and payments that are close or overdue.
const NOTE_TYPES = [
  ['assign', '🆕', 'A task is assigned to me', 'Right away, when someone else gives you a task.'],
  ['myTasks', '⏰', 'My task deadlines', '7, 3 and 1 day before, on the day, then while it is overdue.'],
  ['allTasks', '📋', 'Other people’s overdue tasks', 'Tasks of everyone else once they are past their deadline.'],
  ['payments', '💸', 'Payments due soon or overdue', '7, 3 and 1 day before the due date, on the day, then while unpaid.'],
  ['updates', '💬', 'Updates on tasks', 'When someone posts an update on a task you’re assigned or gave out.'],
  ['runsheet', '⏰', 'Run sheet: starting soon', 'On wedding days, about 15 minutes before an item you’re responsible for.'],
  ['morning', '☀️', 'Morning summary', 'Each morning of the last 30 days: days to go, your tasks for the day and payments due soon.']
];
const NT = { data: null, tab: 'list', tokSaved: false };
const AUTH_CACHE = 'planner-auth'; // not "pp-…": the offline worker clears those on each update
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function bellBadge() {
  const n = (CLOUD.on && CLOUD.meta && CLOUD.meta.unread) || 0;
  $$('.bellb').forEach(b => { b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n); });
}

/** The offline worker can't read the sign-in kept by the page, so phones with notifications on get a copy it can use. */
function saveTokenForWorker() {
  if (!('caches' in window) || !token()) return Promise.resolve();
  return caches.open(AUTH_CACHE).then(c => c.put('/__pp_token', new Response(token()))).catch(() => null);
}
function forgetWorkerToken() {
  if ('caches' in window) caches.delete(AUTH_CACHE).catch(() => null);
  if (pushSupported()) navigator.serviceWorker.getRegistration('/planner').then(r => r && r.pushManager.getSubscription()).then(s => s && s.unsubscribe()).catch(() => null);
}
/** Called with each fresh meta: keep the worker's copy of the sign-in current while this device gets notifications. */
function notifyMeta() {
  bellBadge(); bellFromHash();
  if (NT.tokSaved || !pushSupported() || Notification.permission !== 'granted') return;
  NT.tokSaved = true; saveTokenForWorker();
}

const b64u = s => { const b = atob((s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const swReady = () => Promise.race([navigator.serviceWorker.ready, new Promise((res, rej) => setTimeout(() => rej(new Error('The app’s offline helper isn’t running yet. Reload the page and try again.')), 8000))]);
async function deviceSub() {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration('/planner').catch(() => null);
  return reg ? reg.pushManager.getSubscription().catch(() => null) : null;
}
async function pushTurnOn(vapid) {
  if (!pushSupported()) throw new Error(isIOS() && !standalone() ? 'On iPhone, first add the planner to your Home Screen (Share → Add to Home Screen), open it from there, then turn this on.' : 'This browser can’t show notifications. Try Chrome, Edge or Firefox, or the installed app.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.' : 'Notifications were not allowed.');
  const reg = await swReady();
  let sub = await reg.pushManager.getSubscription();
  const key = b64u(vapid);
  if (sub && sub.options && sub.options.applicationServerKey) {
    const old = new Uint8Array(sub.options.applicationServerKey);
    if (old.length !== key.length || old.some((x, i) => x !== key[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  await saveTokenForWorker(); NT.tokSaved = true;
  return api('/planners/' + CLOUD.id + '/notify', { method: 'POST', body: { sub: sub.toJSON() } });
}
async function pushTurnOff() {
  const sub = await deviceSub();
  if (!sub) return NT.data;
  const r = await api('/planners/' + CLOUD.id + '/notify', { method: 'POST', body: { sub: null, endpoint: sub.endpoint } });
  await sub.unsubscribe().catch(() => null);
  return r;
}

/* ---------- what needs attention now (worked out here, so it works offline and without signing in too) ---------- */
function attention(me) {
  const o = d(), out = [], left = n => n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : n > 0 ? 'due in ' + n + ' days' : (-n) + ' day' + (n === -1 ? '' : 's') + ' overdue';
  S.tasks.forEach(t => {
    const c = o.tCalc[t.id]; if (!c || (c.alert !== 'Overdue' && c.alert !== 'Due soon') || !String(t.task || '').trim()) return;
    if (me && t.who !== me && c.alert !== 'Overdue') return; // with a name picked: my tasks soon, everyone's once overdue
    out.push({ k: c.left, ic: c.alert === 'Overdue' ? '🔴' : '🟠', title: t.task, sub: (t.who ? (t.who === me ? 'Your task' : t.who) : 'Not assigned') + ' · ' + left(c.left), h: { route: 'tasks', coll: 'tasks', id: t.id } });
  });
  if (on('payments')) S.payments.forEach(p => {
    const c = o.payCalc[p.id]; if (!c || c.paid || c.dd == null || c.dd > 7) return;
    out.push({ k: c.dd, ic: c.dd < 0 ? '🔴' : '🟠', title: 'Payment ' + (num(p.amount) ? inr(num(p.amount)) + ' ' : '') + left(c.dd), sub: [p.payee, p.desc].filter(Boolean).join(' · ') || p.line || '', h: { route: 'payments', coll: 'payments', id: p.id } });
  });
  return out.sort((a, b) => a.k - b.k);
}
const ntRow = (i, n, unread) => '<button class="nt-i' + (unread ? ' new' : '') + '" data-j="' + n + '"><span class="ic">' + i.ic + '</span><span class="ft"><b>' + esc(i.title) + '</b><small>' + esc(i.sub || '') + (i.when ? ' · ' + esc(i.when) : '') + '</small></span></button>';
const TYPE_IC = { assign: '🆕', myTasks: '⏰', allTasks: '📋', payments: '💸', updates: '💬', runsheet: '⏰', morning: '☀️' };

function bellModal(tab) {
  NT.tab = tab || NT.tab || 'list';
  const m = modal('<h2>🔔 Notifications</h2><div class="tabs" data-nts><button data-nt="list">Notifications</button><button data-nt="set">Settings</button></div><div data-nb></div>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-x>Close</button></div>');
  const box = $('[data-nb]', m);
  let jumps = [];
  const me = () => (NT.data && NT.data.prefs.me) || '';
  const draw = () => {
    $$('[data-nt]', m).forEach(b => b.classList.toggle('on', b.dataset.nt === NT.tab));
    jumps = [];
    if (NT.tab === 'list') {
      const att = attention(me()), more = att.length > 8 ? att.length - 8 : 0;
      let h = '<h3 class="nt-h">Needs attention</h3>' + (att.length ? att.slice(0, 8).map(i => { jumps.push(i.h); return ntRow(i, jumps.length - 1); }).join('') + (more ? '<p class="note">and ' + more + ' more in Tasks and Payments.</p>' : '') : '<p class="note">Nothing due in the next 7 days. 🎉</p>');
      if (CLOUD.on) {
        h += '<h3 class="nt-h">Recent</h3>';
        if (!NT.data) h += '<p class="note">Loading…</p>';
        else if (!NT.data.inbox.length) h += '<p class="note">No notifications yet. You’ll see them here when a task is given to you, and as deadlines and payments come close.</p>';
        else h += NT.data.inbox.slice(0, 25).map(i => { jumps.push({ route: i.route, coll: i.route, id: i.ref }); return ntRow({ ic: TYPE_IC[i.type] || '🔔', title: i.title, sub: i.body, when: ago(i.at) }, jumps.length - 1, i.at > (NT.seenBefore || '')); }).join('');
      } else h += '<p class="note" style="margin-top:12px">Sign in to the online planner to get notifications on your phone when tasks are given to you or deadlines come close.</p>';
      box.innerHTML = h;
      return;
    }
    if (!CLOUD.on) { box.innerHTML = '<p>Phone notifications come with the online planner, where your family and team work on the same plan.</p><p class="note">You’re using the planner on this device only. Sign in from the sidebar to share it and get notifications.</p>'; return; }
    if (!NT.data) { box.innerHTML = '<p class="note">' + (NT.err ? esc(NT.err) : 'Loading…') + '</p>'; return; }
    const p = NT.data.prefs, names = TEAM();
    box.innerHTML = '<p class="note" style="margin-top:0">These settings are yours alone: everyone on the planner picks their own.</p>' +
      '<label class="nt-l">Which person are you in Family &amp; team?<select class="sel" data-me><option value="">Not picked</option>' + names.map(n => '<option' + (n === p.me ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + (p.me && names.indexOf(p.me) < 0 ? '<option selected>' + esc(p.me) + '</option>' : '') + '</select></label>' +
      '<p class="note">Tasks “Assigned to” this name count as yours. A person whose sign-in email is saved in Family &amp; team is matched too.</p>' +
      '<h3 class="nt-h">Notify me about</h3>' + NOTE_TYPES.map(t => '<label class="feat"><span class="ic">' + t[1] + '</span><span class="ft"><b>' + esc(t[2]) + '</b><small>' + esc(t[3]) + '</small></span><span class="sw"><input type="checkbox" data-on="' + t[0] + '"' + (p.on[t[0]] ? ' checked' : '') + '><i></i></span></label>').join('') +
      '<h3 class="nt-h">Where</h3>' +
      '<div class="feat"><span class="ic">📱</span><span class="ft"><b>Phone notifications on this device</b><small data-ps>Checking…</small></span><span><button class="btn sm" data-push hidden></button></span></div>' +
      calHtml(NT.data.cal) +
      '<p class="note" style="margin-top:14px">💡 To notify someone of a task, pick them in Tasks → Assigned to. They’re notified if they’re on this planner (Share) and picked their name here or have their sign-in email in Family &amp; team. For anyone else, use the 💬 WhatsApp button on the task.</p>';
    pushState();
  };
  const pushState = async () => {
    const st = $('[data-ps]', m), b = $('[data-push]', m); if (!st) return;
    const sub = await deviceSub(), perm = 'Notification' in window ? Notification.permission : 'default';
    if (!pushSupported()) { st.textContent = isIOS() && !standalone() ? 'On iPhone: add the planner to your Home Screen (Share → Add to Home Screen), open it from there, then turn this on.' : 'This browser can’t show notifications.'; b.hidden = true; return; }
    if (perm === 'denied') { st.textContent = 'Blocked in this browser. Allow notifications for this site in the browser’s settings.'; b.hidden = true; return; }
    const onHere = !!sub && perm === 'granted';
    st.textContent = onHere ? 'On for this device. ' + (NT.data.push > 1 ? 'Also on ' + (NT.data.push - 1) + ' other device' + (NT.data.push > 2 ? 's' : '') + '.' : '') : 'Get a notification on this phone or computer, even when the planner is closed.' + (NT.data.push ? ' (On for ' + NT.data.push + ' other device' + (NT.data.push > 1 ? 's' : '') + '.)' : '');
    b.hidden = false; b.textContent = onHere ? 'Turn off' : 'Turn on'; b.className = 'btn sm' + (onHere ? '' : ' pri'); b.dataset.push = onHere ? 'off' : 'on';
  };
  const save = async body => {
    try {
      NT.data = await api('/planners/' + CLOUD.id + '/notify', { method: 'POST', body }); toast(body.cal === 'off' ? 'Calendar link turned off' : body.cal === 'reset' ? 'New link made. Add it again in your calendar: the old one stopped working.' : 'Saved ✔');
      if ('me' in body) { if (CLOUD.meta) CLOUD.meta.me = NT.data.prefs.me; store.set('pp_me_' + CLOUD.id, NT.data.prefs.me); }
    } catch (e) { toast(e.message); }
    draw();
  };
  m.addEventListener('click', async e => {
    const t = e.target.closest('[data-nt]'); if (t) { NT.tab = t.dataset.nt; draw(); return; }
    if (e.target.closest('[data-x]')) { m.remove(); return; }
    const j = e.target.closest('[data-j]'); if (j) { const h = jumps[+j.dataset.j]; if (h && h.route) { m.remove(); jumpTo(h); } return; }
    const cb = e.target.closest('[data-cal]'); if (cb) { save({ cal: cb.dataset.cal }); return; }
    const cc = e.target.closest('[data-calcopy]'); if (cc) { (navigator.clipboard ? navigator.clipboard.writeText(cc.dataset.calcopy) : Promise.reject()).then(() => toast('Link copied'), () => prompt('Copy this link', cc.dataset.calcopy)); return; }
    const pb = e.target.closest('[data-push]');
    if (pb) {
      pb.disabled = true;
      try { NT.data = pb.dataset.push === 'on' ? await pushTurnOn(NT.data.vapid) : await pushTurnOff(); toast(pb.dataset.push === 'on' ? 'Phone notifications on ✔' : 'Phone notifications off on this device'); } catch (er) { toast(er.message || 'Couldn’t change that. Try again.'); }
      draw();
    }
  });
  m.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.on) save({ on: { [t.dataset.on]: t.checked } });
    else if ('me' in t.dataset) save({ me: t.value });
  });
  draw();
  if (CLOUD.on) {
    api('/planners/' + CLOUD.id + '/notify').then(r => {
      NT.data = r; NT.err = ''; NT.seenBefore = r.seen || '';
      if (r.unread) { api('/planners/' + CLOUD.id + '/notify', { method: 'POST', body: { seen: true } }).catch(() => null); if (CLOUD.meta) CLOUD.meta.unread = 0; bellBadge(); }
      if (document.body.contains(m)) draw();
    }).catch(e => { NT.err = e.message; if (document.body.contains(m)) draw(); });
  }
  return m;
}
document.addEventListener('click', e => { if (e.target.closest('#bell,#bell-m')) bellModal('list'); });
// A tap on a phone notification about several things opens /planner#notifications: show the list once the planner is ready.
function bellFromHash() {
  if (location.hash !== '#notifications' || $('.mask [data-nts]')) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignore */ }
  bellModal('list');
}
window.addEventListener('hashchange', bellFromHash);

/* ---------- WhatsApp the person a task is assigned to ---------- */
function taskVals(t) {
  const c = d().tCalc[t.id] || {}, n = c.left;
  const left = n == null ? '' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 0 ? 'in ' + n + ' days' : (-n) + ' day' + (n === -1 ? '' : 's') + ' overdue';
  return { name: t.who || '', task: t.task || '', deadline: c.dl ? dlong(fd(c.dl)) : '', daysleft: t.status === 'Done' ? 'done' : left, priority: t.priority || '', function: t.fn || '', category: t.cat || '', notes: t.notes || '' };
}
function taskWa(t) {
  const p = t.who ? phoneOf(t.who) : null;
  return p ? { phone: p.phone, href: waHref(p.phone, fillMsg(msgText('task'), taskVals(t))) } : null;
}
function taskWaCell(t) {
  if (!t.who) return '';
  const w = taskWa(t);
  return w ? '<a class="btn sm wa-b" href="' + esc(w.href) + '" target="_blank" rel="noopener" title="WhatsApp ' + esc(t.who) + ' this task with its deadline">💬 WhatsApp</a>' : '<span class="note" title="No phone number for ' + esc(t.who) + ' yet. Add it in Contacts → Family &amp; team.">–</span>';
}
/** After picking who does a task: offer to send it on WhatsApp right away. */
function taskAssigned(t) {
  const w = taskWa(t);
  if (w) toast('Assigned to ' + t.who, '💬 WhatsApp', () => window.open(w.href, '_blank', 'noopener'));
  else toast('Assigned to ' + t.who + '. Add their number in Family & team to send it on WhatsApp.');
}
