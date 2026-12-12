/* Offline support for the wedding planner (/planner). Built into public/planner/sw.js by `npm run build-planner`.
 * - The planner page: network first (so updates arrive), the saved copy when there is no connection.
 * - Its own files, icons and fonts: served from the cache, refreshed in the background.
 * - /api/*: never cached here. The app keeps its own copy of the planner and syncs when back online. */
const VERSION = '7acbb9af455e';
const CACHE = 'pp-' + VERSION;
const PAGE = '/planner';
const PAGES = ['/planner', '/planner/', '/planner/signup', '/planner/login'];
const SHELL = [PAGE, '/planner/xlsx.mini.min.js', '/planner/manifest.webmanifest', '/planner/icon-192.png', '/planner/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('pp-') === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const timeout = (ms) => new Promise((_, bad) => setTimeout(() => bad(new Error('timeout')), ms));

async function page(req) {
  const c = await caches.open(CACHE);
  try {
    // Weak signal at the venue: wait a few seconds, then use the saved copy.
    const res = await Promise.race([fetch(req), timeout(4000)]);
    if (res && res.ok) c.put(PAGE, res.clone());
    return res;
  } catch (err) {
    return (await c.match(PAGE)) || new Response('<h1>You are offline</h1><p>Open the planner once with internet, and it will work offline after that.</p>', { status: 503, headers: { 'content-type': 'text/html; charset=utf-8' } });
  }
}

async function asset(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req);
  const fresh = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => null);
  return hit || (await fresh) || Response.error();
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.indexOf('/api/') === 0) return;
    if (req.mode === 'navigate' && PAGES.indexOf(url.pathname) >= 0) { e.respondWith(page(req)); return; }
    if (url.pathname.indexOf('/planner/') === 0 && /\.(js|png|jpg|jpeg|webp|svg|webmanifest|css)$/.test(url.pathname) && url.pathname !== '/planner/sw.js') e.respondWith(asset(req));
    else if (url.pathname.indexOf('/fonts/') === 0 && /\.woff2$/.test(url.pathname)) e.respondWith(asset(req));
    return;
  }
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') e.respondWith(asset(req));
});

/* ---------- notifications ---------- */
// The server sends an empty push; the worker asks for the newest notifications (signed in with the copy of the
// sign-in the page keeps in the "planner-auth" cache) and shows the ones it hasn't shown yet.
const AUTH = 'planner-auth';
async function authGet(k) { const c = await caches.open(AUTH); const r = await c.match(k); return r ? r.text() : ''; }
async function authPut(k, v) { const c = await caches.open(AUTH); await c.put(k, new Response(v)); }
async function showLatest() {
  const tok = await authGet('/__pp_token').catch(() => '');
  let items = [];
  if (tok) {
    try {
      const r = await fetch('/api/planner/notify/latest', { headers: { authorization: 'Bearer ' + tok }, cache: 'no-store' });
      if (r.ok) items = (await r.json()).items || [];
    } catch (e) { /* offline: show the general note below */ }
  }
  const last = await authGet('/__pp_shown').catch(() => '');
  const fresh = items.filter((i) => i.at > last);
  if (items.length) await authPut('/__pp_shown', items.reduce((m, i) => (i.at > m ? i.at : m), last)).catch(() => null);
  const icon = '/planner/icon-192.png';
  if (!fresh.length) return self.registration.showNotification('Wedding planner', { body: 'You have a new update. Tap to open.', icon, tag: 'pp', data: { route: '' } });
  if (fresh.length === 1) {
    const i = fresh[0];
    // Buttons to act without opening the app (where the phone shows them).
    const kind = i.type === 'payments' ? 'payment' : 'task';
    const actions = !i.ref || !i.planner || i.type === 'updates' ? [] : kind === 'payment' ? [{ action: 'paid', title: '✔ Mark paid' }] : [{ action: 'done', title: '✔ Mark done' }, { action: 'snooze', title: '⏰ Snooze 2 days' }];
    return self.registration.showNotification(i.title, { body: i.body || '', icon, tag: 'pp-' + i.id, actions, data: { route: i.route, planner: i.planner, ref: i.ref, kind, title: i.title } });
  }
  return self.registration.showNotification(fresh.length + ' new notifications', { body: fresh.slice(0, 4).map((i) => '• ' + i.title).join('\n'), icon, tag: 'pp', data: { route: '#notifications' } });
}
self.addEventListener('push', (e) => { e.waitUntil(showLatest()); });
const DONE_TEXT = { done: '✔ Marked done', snooze: '⏰ Snoozed 2 days', paid: '✔ Marked paid' };
async function act(d, a) {
  const icon = '/planner/icon-192.png', tok = await authGet('/__pp_token').catch(() => '');
  let msg = '';
  try {
    const r = await fetch('/api/planner/notify/act', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ planner: d.planner, kind: d.kind, ref: d.ref, act: a }) });
    const j = await r.json().catch(() => ({}));
    msg = r.ok ? DONE_TEXT[a] + (j.due ? ' (now due ' + j.due.split('-').reverse().join('-') + ')' : '') : (j.error || 'That didn’t work. Open the planner to do it.');
  } catch (er) { msg = 'You seem to be offline. Open the planner to do it.'; }
  return self.registration.showNotification(msg, { body: d.title || '', icon, tag: 'pp-act', silent: true, data: { route: d.kind === 'payment' ? 'payments' : 'tasks' } });
}
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const d = e.notification.data || {};
  if (e.action && DONE_TEXT[e.action] && d.planner && d.ref) { e.waitUntil(act(d, e.action)); return; }
  const r = (e.notification.data && e.notification.data.route) || '';
  const url = '/planner' + (r ? (r.charAt(0) === '#' ? r : '#' + r) : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    const w = list.find((c) => new URL(c.url).pathname.indexOf('/planner') === 0);
    if (w) return w.focus().then((f) => (f && 'navigate' in f ? f.navigate(url) : null)).catch(() => self.clients.openWindow(url));
    return self.clients.openWindow(url);
  }));
});
