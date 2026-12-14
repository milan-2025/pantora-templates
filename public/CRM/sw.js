/*
 * LeadFlow CRM offline worker (scope /CRM/).
 * - Every CRM screen is saved on the device when it installs, so the installed app opens with no internet.
 * - Data (api.php GETs): network first; the last good answer is kept on this device and used offline.
 * - Changes made offline (leads, visits, unit status…) wait in an outbox here and are sent, in order, as soon as
 *   the connection is back. A lead added offline gets a temporary id, swapped for the real one when it syncs.
 *   The saved lead list is updated straight away, so the app shows offline changes at once.
 * - The open lead list asks every few seconds for only the leads that changed (api.php?r=leads&since=…). Those answers
 *   are not saved as they are: they are folded into the saved lead list, so it stays current for offline use.
 * - Signing out wipes the saved data and any unsent changes.
 * - CRM screens and files are always asked for past every cache on the way (the browser's and the hosting CDN's),
 *   so a new deploy shows up on the next visit instead of an old copy of the page.
 * Bump VERSION when CRM pages change so phones fetch the new ones.
 */
const VERSION = "crm-v11";
const SHELL = VERSION + "-shell";
const DATA = "crm-data";
const PAGES = ["index.html", "properties.html", "partners.html", "reports.html", "visits.html", "admin.html", "login.html", "signup.html", "meta-sheet-guide.html"];
const FILES = PAGES.concat(["shim.js", "offline.js", "re.css", "manifest.json", "icon-192.png", "icon-512.png"]);
const BASE = new URL("./", self.location).pathname; // "/CRM/"

// Changes that can wait for the connection. Everything else (uploads, sign-in, user admin, imports) needs internet.
const QUEUEABLE = new Set(["leads_add", "leads_update", "leads_delete", "settings_set", "visit_save", "visit_done", "visit_delete", "unit_status", "unit_hold", "unit_release", "commission_update"]);

/** A CRM file straight from the server: a one-off address skips any cached copy (the hosting CDN can keep serving an
 * old page for a while after a deploy). The answer is rebuilt so it keeps the address the page asked for. */
async function fresh(path) {
  const res = await fetch(path + (path.indexOf("?") < 0 ? "?" : "&") + "fresh=" + Date.now(), { cache: "no-store", credentials: "same-origin" });
  if (!res.ok || res.redirected) return res;
  return new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => Promise.all(FILES.map(async (f) => {
    const res = await fresh(BASE + f);
    if (!res.ok) throw new Error("Could not save " + f);
    await c.put(BASE + f, res);
  }))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("crm-") && k.endsWith("-shell") && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

/* ---------- tiny IndexedDB outbox ---------- */
function db() {
  return new Promise((ok, bad) => {
    const r = indexedDB.open("crm-offline", 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("outbox", { keyPath: "seq", autoIncrement: true }); r.result.createObjectStore("meta"); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => bad(r.error);
  });
}
async function store(name, mode, fn) {
  const d = await db();
  return new Promise((ok, bad) => {
    const t = d.transaction(name, mode), s = t.objectStore(name);
    const req = fn(s);
    t.oncomplete = () => { d.close(); ok(req && req.result); };
    t.onerror = () => { d.close(); bad(t.error); };
  });
}
const outbox = () => store("outbox", "readonly", (s) => s.getAll());
const meta = (k) => store("meta", "readonly", (s) => s.get(k));
const setMeta = (k, v) => store("meta", "readwrite", (s) => s.put(v, k));

/* ---------- helpers ---------- */
const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { "content-type": "application/json" } });
const timeout = (ms) => new Promise((_, bad) => setTimeout(() => bad(new Error("timeout")), ms));
const route = (url) => url.searchParams.get("r") || "";
/** Cache key for a data request: the same question asked at another minute is the same answer offline. */
function dataKey(url) {
  const u = new URL(url);
  u.searchParams.delete("now");
  u.searchParams.delete("_");
  u.searchParams.sort();
  return u.toString();
}
async function tell(msg) {
  for (const c of await self.clients.matchAll({ type: "window" })) c.postMessage(msg);
}
async function status() {
  const box = await outbox();
  const failed = (await meta("failed")) || [];
  await tell({ type: "crm-queue", pending: box.length, failed });
}

/* ---------- reads ---------- */
const OFFLINE_NEW = "You're offline and this hasn't been opened on this device yet.";
const NO_SERVER = "Could not reach the LeadFlow server. Please check your internet and try again.";
const waiting = new Map(); // data key -> the server answer still on its way, so repeated checks don't pile up
const LEADS_KEY = () => dataKey(new URL(BASE + "api.php?r=leads", self.location));
/** The lead list saved on this device, as a response the page can use while offline (or while the server is slow). */
async function savedLeads() {
  const hit = await (await caches.open(DATA)).match(LEADS_KEY());
  if (!hit) return null;
  const h = new Headers(hit.headers); h.set("x-offline", "1");
  return new Response(await hit.blob(), { status: 200, headers: h });
}
/** Fold a "what changed" answer into the saved lead list, and note the time it is current to. */
async function mergeSaved(d) {
  const c = await caches.open(DATA);
  const hit = await c.match(LEADS_KEY());
  if (!hit) return;
  let list = await hit.json().catch(() => null);
  if (!Array.isArray(list)) return;
  if (!(await outbox()).length) list = list.filter((l) => !String(l.id).startsWith("tmp_")); // sent now: the real lead comes with this answer
  const byId = new Map(list.map((l) => [l.id, l]));
  for (const l of d.rows || []) byId.set(l.id, l);
  for (const id of d.gone || []) byId.delete(id);
  list = [...byId.values()].sort((a, b) => (b.created || 0) - (a.created || 0));
  const h = new Headers(hit.headers); h.set("x-at", String(d.at || 0));
  await c.put(LEADS_KEY(), new Response(JSON.stringify(list), { status: 200, headers: h }));
}
/** Only the leads that changed. While changes are still waiting to be sent, or with no connection, the saved list
 * (which already shows those changes) answers instead. */
async function readDelta(req) {
  await flush();
  if ((await outbox()).length) return (await savedLeads()) || json({ error: NO_SERVER }, 503);
  try {
    const res = await Promise.race([fetch(req), timeout(20000)]);
    if (res.status === 401) await wipe();
    if (res.ok) {
      const d = await res.clone().json().catch(() => null);
      if (d && !Array.isArray(d)) await mergeSaved(d);
      else if (Array.isArray(d)) await (await caches.open(DATA)).put(LEADS_KEY(), res.clone());
    }
    return res;
  } catch (e) {
    return (await savedLeads()) || json({ error: self.navigator && self.navigator.onLine === false ? OFFLINE_NEW : NO_SERVER }, 503);
  }
}
async function read(req, url) {
  if (route(url) === "leads" && url.searchParams.get("since")) return readDelta(req);
  const c = await caches.open(DATA);
  const key = dataKey(url);
  await flush(); // send waiting changes first, so fresh data includes them
  const hit = await c.match(key);
  let net = waiting.get(key);
  if (!net) {
    net = fetch(req).then(async (res) => {
      if (res.ok) await c.put(key, res.clone());
      if (res.status === 401) await wipe();
      return res;
    }).finally(() => waiting.delete(key));
    waiting.set(key, net);
  }
  const answer = net.then((res) => res.clone());
  answer.catch(() => {});
  // Nothing saved on this device yet (a new phone or laptop): wait much longer for the server instead of giving up
  // after a few seconds and calling it "offline". A big lead list can take a while the first time.
  if (!hit) {
    try { return await Promise.race([answer, timeout(60000)]); }
    catch (e) { return json({ error: self.navigator && self.navigator.onLine === false ? OFFLINE_NEW : NO_SERVER }, 503); }
  }
  // A saved copy exists: use the server if it answers quickly, otherwise show the saved copy (the slow answer still
  // refreshes the saved copy in the background for next time).
  try {
    return await Promise.race([answer, timeout(6000)]);
  } catch (e) {
    const h = new Headers(hit.headers); h.set("x-offline", "1");
    return new Response(await hit.blob(), { status: 200, headers: h });
  }
}

/* ---------- writes ---------- */
async function write(req, url) {
  const r = route(url);
  const body = await req.clone().text();
  if (r === "logout") { await wipe(); return fetch(req).catch(() => json({ ok: 1 })); }
  // While older changes are still waiting, send this one after them so they stay in order.
  const waiting = (await outbox()).length > 0;
  if (!waiting) {
    try {
      const res = await fetch(req);
      return res;
    } catch (e) { /* offline: queue it below */ }
  } else {
    await flush();
    if (!(await outbox()).length) { try { return await fetch(req); } catch (e) { /* queue */ } }
  }
  if (!QUEUEABLE.has(r)) return json({ error: "You're offline. This needs an internet connection." }, 503);
  let newVisit = false;
  if (r === "visit_save") { try { newVisit = !JSON.parse(body || "{}").id; } catch (e) { newVisit = false; } }
  const tmp = r === "leads_add" || newVisit ? "tmp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) : "";
  await store("outbox", "readwrite", (s) => s.add({ url: url.toString(), body, tmp, at: Date.now() }));
  await patchLeads(r, url, body, tmp);
  try { await self.registration.sync.register("crm-sync"); } catch (e) { /* not supported: the page asks us to flush when online */ }
  status();
  return json(tmp ? { id: tmp, queued: true } : { ok: 1, queued: true });
}

/** Show offline lead changes straight away by editing the saved lead list. */
async function patchLeads(r, url, body, tmp) {
  if (!r.startsWith("leads_")) return;
  const c = await caches.open(DATA);
  const key = LEADS_KEY();
  const hit = await c.match(key);
  if (!hit) return;
  let list = await hit.json().catch(() => null);
  if (!Array.isArray(list)) return;
  let d = {};
  try { d = JSON.parse(body || "{}"); } catch (e) { d = {}; }
  const id = url.searchParams.get("id");
  if (r === "leads_add") list = [Object.assign({ created: Date.now(), notes: [] }, d, { id: tmp })].concat(list);
  else if (r === "leads_update") list = list.map((l) => (l.id === id ? Object.assign({}, l, d) : l));
  else if (r === "leads_delete") list = list.filter((l) => l.id !== id);
  await c.put(key, new Response(JSON.stringify(list), { status: 200, headers: hit.headers }));
}

let flushing = null;
/** Sends waiting changes in order. Stops at the first network failure; a change the server refuses is dropped and reported. */
function flush() {
  if (flushing) return flushing;
  flushing = (async () => {
    const ids = (await meta("ids")) || {};
    let sent = 0;
    for (const item of await outbox()) {
      let u = item.url, b = item.body;
      for (const [t, real] of Object.entries(ids)) { u = u.split(t).join(real); b = b.split(t).join(real); }
      let res;
      try { res = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: b, credentials: "same-origin" }); }
      catch (e) { break; }
      if (res.status === 401) break; // signed out: keep the changes until they sign in again
      if (res.ok && item.tmp) { const j = await res.clone().json().catch(() => ({})); if (j.id) { ids[item.tmp] = j.id; await setMeta("ids", ids); } }
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        const failed = (await meta("failed")) || [];
        failed.push({ what: new URL(u).searchParams.get("r"), error: j.error || "Error " + res.status, at: item.at });
        await setMeta("failed", failed.slice(-20));
      }
      await store("outbox", "readwrite", (s) => s.delete(item.seq));
      sent++;
    }
    if (!(await outbox()).length) await setMeta("ids", {});
    if (sent) { await status(); await tell({ type: "crm-synced", sent }); }
  })().finally(() => { flushing = null; });
  return flushing;
}

async function wipe() {
  await caches.delete(DATA);
  await store("outbox", "readwrite", (s) => s.clear());
  await setMeta("ids", {});
  await setMeta("failed", []);
}

/* ---------- routing ---------- */
self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname === BASE + "api.php") {
    const r = route(url);
    if (r === "sheet" || r === "sheet_cron" || r === "webhook" || r === "enquiry" || r === "login" || r === "signup") return; // straight to the server
    e.respondWith(req.method === "GET" ? read(req, url) : write(req, url));
    return;
  }
  if (req.method !== "GET") return;
  if (req.mode === "navigate") {
    e.respondWith((async () => {
      const c = await caches.open(SHELL);
      let page = url.pathname.slice(BASE.length) || "index.html";
      const known = PAGES.indexOf(page) >= 0;
      if (!known) page = "index.html";
      try {
        const res = await Promise.race([known ? fresh(BASE + page) : fetch(req), timeout(4000)]);
        if (res.ok && !res.redirected) c.put(BASE + page, res.clone());
        return res;
      } catch (err) {
        return (await c.match(BASE + page)) || (await c.match(BASE + "index.html")) || new Response("<h1>You're offline</h1><p>Open LeadFlow once with internet on this device, and it will open offline after that.</p>", { status: 503, headers: { "content-type": "text/html; charset=utf-8" } });
      }
    })());
    return;
  }
  // CRM files: from the device, refreshed in the background.
  e.respondWith((async () => {
    const c = await caches.open(SHELL);
    const hit = await c.match(req, { ignoreSearch: true });
    const net = fresh(url.pathname).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await net) || Response.error();
  })());
});

self.addEventListener("sync", (e) => { if (e.tag === "crm-sync") e.waitUntil(flush()); });
self.addEventListener("message", (e) => {
  const t = e.data && e.data.type;
  if (t === "flush") e.waitUntil(flush().then(status));
  else if (t === "status") e.waitUntil(status());
  else if (t === "clear-failed") e.waitUntil(setMeta("failed", []).then(status));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: "window" }).then((c) => (c.length ? c[0].focus() : clients.openWindow("./index.html"))));
});
