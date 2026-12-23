/* ---------- Pandora Indian Wedding Planner (web app) ---------- */
const SEED = /*SEED*/null;
const KEY = 'pandora_wedding_planner_v1';
const COLLS = ['functions','guests','hotels','vehicles','roomAlloc','transAlloc','budgetCats','budgetLines','vendors','payments','tasks','rituals','runsheet','shagun','milni','shopping','people','tables','seats','perfs','rehears'];
const MEM = {}; // fallback when storage is blocked
let S = null, D = null, saveT = null;

/* ---------- small helpers ---------- */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
const uid = (() => { let n = 0; return () => 'r' + Date.now().toString(36) + (++n).toString(36); })();
const pd = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
const fd = d => d ? d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') : '';
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const diff = (a, b) => Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5);
const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
const MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYN = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const dshow = s => { const d = pd(s); return d ? d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() : ''; };
const dlong = s => { const d = pd(s); return d ? DAYN[d.getDay()] + ', ' + d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() : ''; };
const inr = n => '₹' + Math.round(n || 0).toLocaleString('en-IN');
const short = n => { n = n || 0; const a = Math.abs(n), s = n < 0 ? '-' : ''; if (a >= 1e7) return s + '₹' + (a / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr'; if (a >= 1e5) return s + '₹' + (a / 1e5).toFixed(a >= 1e6 ? 1 : 2).replace(/\.?0+$/, '') + ' L'; return inr(n); };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const pill = (t, k) => '<span class="pill ' + (k || '') + '">' + esc(t) + '</span>';
const gk = g => g.group || g.name || '(no name)';
/* Days a stay or a trip uses. Nights run from check-in up to the night before check-out (capped at 60). null = no dates yet. */
const stayNights = a => { const i = pd(a.in), o = pd(a.out); if (!i || !o) return null; const n = Math.min(60, Math.max(0, diff(o, i))), r = []; for (let k = 0; k < n; k++) r.push(fd(addDays(i, k))); return r; };
/* Rooms a hotel row has on one night: its own count for that night if one is set, else its usual count. */
const roomsOn = (h, n) => { const v = h && h.byNight && n ? h.byNight[n] : null; return v != null && v !== '' ? num(v) : num(h && h.rooms); };
const tripDays = a => { const r = [a.arrDate, a.depDate].filter(Boolean); return r.length ? Array.from(new Set(r)) : null; };
/* All of a family's stay rows together: hotels, first check-in, last check-out, rooms. */
function stayOfGroup(grp) {
  const rows = S.roomAlloc.filter(a => a.group === grp).sort((x, y) => (x.in || '').localeCompare(y.in || ''));
  if (!rows.length) return null;
  const hs = rows.map(a => S.hotels.find(h => h.hotel + ' - ' + h.type === a.hotelType)).filter(Boolean);
  const ins = rows.map(a => a.in).filter(Boolean).sort(), outs = rows.map(a => a.out).filter(Boolean).sort();
  return { rows, hotels: hs, h: hs[0] || null, hotelName: Array.from(new Set(hs.map(h => h.hotel))).join(' + '), types: Array.from(new Set(hs.map(h => h.type))).join(' + '), in: ins[0] || '', out: outs[outs.length - 1] || '', rooms: rows.reduce((t, a) => t + num(a.rooms), 0), hotelType: rows.map(a => a.hotelType).filter(Boolean).join(' + ') };
}
/* A family's first transport row with an arrival (else its first row). */
const tripOfGroup = grp => { const rows = S.transAlloc.filter(a => a.group === grp).sort((x, y) => (x.arrDate || '9').localeCompare(y.arrDate || '9')); return rows.find(a => a.arrDate || a.arrTime || a.arrFrom) || rows[0] || null; };
/* Peak use per key across days: rows with no dates count on every day. Returns { byKey: { k: { peak, day } }, peak, day, perDay: { day: { k: amt } } }. */
function peakUse(rows, keyOf, amtOf, daysOf) {
  const K = {}, perDay = {};
  rows.forEach(r => { const k = keyOf(r); if (!k) return; const a = amtOf(r), ds = daysOf(r), e = K[k] = K[k] || { fixed: 0, days: {} };
    if (!ds) e.fixed += a; else ds.forEach(x => { e.days[x] = (e.days[x] || 0) + a; (perDay[x] = perDay[x] || {})[k] = (perDay[x][k] || 0) + a; }); });
  const out = { byKey: {}, peak: 0, day: '', perDay };
  Object.keys(K).forEach(k => { let pk = 0, dy = ''; Object.keys(K[k].days).forEach(x => { if (K[k].days[x] > pk) { pk = K[k].days[x]; dy = x; } }); out.byKey[k] = { peak: K[k].fixed + pk, day: dy }; });
  const fixed = Object.keys(K).reduce((t, k) => t + K[k].fixed, 0);
  let pk = 0; Object.keys(perDay).sort().forEach(x => { const t = Object.keys(perDay[x]).reduce((u, k) => u + perDay[x][k], 0); if (t > pk) { pk = t; out.day = x; } });
  out.peak = fixed + pk;
  return out;
}
const L = k => (S && S.lists && S.lists[k]) || (SEED.lists[k] || []);
const copy = o => JSON.parse(JSON.stringify(o));

/* ---------- state ---------- */
function withIds(st) { COLLS.forEach(c => { st[c] = (st[c] || []).map(r => (r.id ? r : Object.assign({ id: uid() }, r))); }); return st; }

function demoState() {
  const st = copy(SEED);
  st.budgetCats = st.budgetCats.filter(c => c.name !== 'TOTAL');
  st.team = (SEED.lists['Family Members & Team'] || []).slice();
  st.people = teamToPeople(st.team);
  st.lists = copy(SEED.lists); delete st.lists['Language'];
  st.cat = { share: 0.7, childPct: 0.5, buffer: 0.1, perFn: {} };
  const meals = {Roka:['Lunch',900],Engagement:['Dinner',1800],Haldi:['Lunch',700],Mehndi:['High tea',450],Sangeet:['Dinner',1600],'Cocktail Night':['Dinner',2000],'Baraat & Milni':['Snacks only',500],'Wedding Ceremony':['Dinner',1900],Reception:['Dinner',1800],Vidaai:['Breakfast',400]};
  Object.keys(meals).forEach(k => { st.cat.perFn[k] = { meal: meals[k][0], cost: meals[k][1] }; });
  st.msg = defaultMsg();
  st.msgs = defaultMsgs();
  st.demo = true;
  return demoExtras(withIds(st));
}

/** Sample tables and sangeet acts for the sample wedding (the two pages' own code is in seating.js and sangeet.js). */
function demoExtras(st) {
  const fn = n => (st.functions.find(f => f.name === n) || {}).id || '';
  st.tables = [['Stage side', 6], ['Table 2', 6], ['Table 3', 4]].map((t, i) => ({ id: 'tb' + (i + 1), fn: fn('Reception'), name: t[0], seats: t[1], side: '' }));
  st.seats = st.guests.filter(g => g.group === 'Sharma Family' && (g.fn || {}).Reception).slice(0, 6).map((g, i) => ({ id: 'st' + (i + 1), table: 'tb1', guest: g.id, n: 1 }));
  st.perfs = [
    ['Ganesh vandana', 'Kavya', 'Classical piece', 4, 'Bride Side', 'Ready'], ['Groom’s brothers', 'Rohan, Karan, Dev', 'Bhangra mix', 5, 'Groom Side', 'Practising'],
    ['Bride’s friends', 'Meera, Tara, Kavya', 'Retro medley', 5, 'Bride Side', 'Practising'], ['Parents’ dance', 'Both sets of parents', 'Old love song', 4, '', 'Idea'], ['The couple', 'Ananya, Arjun', 'It’s a surprise', 4, '', 'Practising']
  ].map((x, i) => ({ id: 'pf' + (i + 1), title: x[0], who: x[1], song: x[2], mins: x[3], side: x[4], status: x[5], ord: i + 1 }));
  st.rehears = [{ id: 'rh1', date: '2027-02-14', time: '18:00', place: 'Dance studio, C-Scheme', perf: '', notes: '' }];
  st.sangeet = { fn: fn('Sangeet'), start: '20:30', gap: 1 };
  return st;
}

function defaultMsg() {
  return 'Namaste {name} 🙏\n\nWith the blessings of our families, {bride} & {groom} are getting married on {date} in {city}. We would be honoured to have you with us.\n\nPlease reply to let us know if you can join.\n\nWith love,\n{bride} & {groom}';
}

/** Family & team as contacts (name, role, phone). Ids come from the name, so two devices upgrading the same planner make the same rows. */
function teamToPeople(team) {
  const h = s => { let x = 5381; for (let i = 0; i < s.length; i++) x = (x * 33 + s.charCodeAt(i)) >>> 0; return x.toString(36); };
  return (team || []).filter(Boolean).map((n, i) => ({ id: 'tm' + i + '_' + h(String(n)), name: String(n), role: '', phone: '', side: '', star: 'No' }));
}

/* WhatsApp messages besides the invitation (which stays in S.msg). A line whose {placeholders} are all empty is left out. */
const MSG_KINDS = [
  ['invite', 'Invitation', 'Guest List: the WhatsApp button on guests not invited yet.'],
  ['remind', 'RSVP reminder', 'Guest List: guests who have not replied.'],
  ['stay', 'Stay & pickup details', 'Guest List and Hotels: guests with a room or a pickup.'],
  ['thanks', 'Thank-you', 'Shagun Register: shagun received.'],
  ['pay', 'Vendor payment note', 'Payments: to the vendor being paid.'],
  ['task', 'Task for someone', 'Tasks: the 💬 WhatsApp button, to the person the task is assigned to.'],
  ['tasklist', 'Someone’s task list', 'Tasks (pick a person) and Family & team: all of one person’s open tasks in one message.']
];
function defaultMsgs() {
  return {
    remind: 'Namaste {name} 🙏\n\nA gentle reminder about {bride} & {groom}’s wedding on {date} in {city}. Could you let us know if you will be joining us?\n\nWith love,\n{bride} & {groom}',
    stay: 'Namaste {name} 🙏\n\nYour stay for {bride} & {groom}’s wedding is arranged:\n🏨 {hotel}{room}\n📅 Check-in {checkin}, check-out {checkout}\n🚗 {pickup}\n\nCall us if you need anything. See you soon!',
    thanks: 'Dear {name} 🙏\n\nThank you so much for your blessings and your lovely gift. It meant a lot to us to have you with us.\n\nWith love,\n{bride} & {groom}',
    pay: 'Namaste {vendor} 🙏\n\nAbout {bride} & {groom}’s wedding on {date}: {payment}.\n\nPlease confirm. Thank you!',
    task: 'Namaste {name} 🙏\n\nA task for {bride} & {groom}’s wedding:\n✅ {task}\n📅 Deadline: {deadline} ({daysleft})\n⭐ Priority: {priority}\n🎉 Function: {function}\n📝 {notes}\n\nPlease let me know once it’s done. Thank you!',
    tasklist: 'Namaste {name} 🙏\n\nYour {count} open tasks for {bride} & {groom}’s wedding:\n{tasks}\n\nPlease tell me if anything is stuck. Thank you!'
  };
}
const MSG_HELP = { invite: '{name} {link} {bride} {groom} {date} {city}', remind: '{name} {bride} {groom} {date} {city}', stay: '{name} {hotel} {room} {checkin} {checkout} {pickup} {bride} {groom} {date} {city}', thanks: '{name} {gift} {bride} {groom} {date} {city}', pay: '{vendor} {payment} {amount} {due} {item} {bride} {groom} {date} {city}', task: '{name} {task} {deadline} {daysleft} {priority} {function} {category} {notes} {bride} {groom} {date} {city}', tasklist: '{name} {count} {tasks} {bride} {groom} {date} {city}' };
/** The invitation; with a connected, live wedding invite, a line with the family's invite link is added if the template has no {link} or {pdf}. */
function inviteText() { const t = S.msg || ''; return typeof INV !== 'undefined' && INV && INV.linked && INV.live && t.indexOf('{link}') < 0 && t.indexOf('{pdf}') < 0 ? t + '\n\n💌 Your invitation: {link}' : t; }
const msgText = k => k === 'invite' ? inviteText() : ((S.msgs || {})[k] || defaultMsgs()[k] || '');
function fillMsg(tpl, vals) {
  const s = S.settings, all = Object.assign({ bride: s.bride || '', groom: s.groom || '', date: dlong(s.date), city: s.city || '' }, vals || {});
  return String(tpl || '').split('\n').filter(line => {
    const keys = (line.match(/\{(\w+)\}/g) || []).map(x => x.slice(1, -1)).filter(k => k in all);
    return !keys.length || keys.some(k => all[k]);
  }).join('\n').replace(/\{(\w+)\}/g, (m, k) => (k in all ? all[k] : m)).replace(/\n{3,}/g, '\n\n').trim();
}

/* ---------- features: pages and tools each planner can switch on or off ---------- */
// def = on for a planner that never changed it; simple = part of the "Just the essentials" preset.
const FEATURES = [
  { k: 'tasks', g: 'Plan', icon: '✅', label: 'Tasks & Timeline', desc: 'Ready-made to-do list with deadlines that follow your wedding date.', def: 1, simple: 1 },
  { k: 'functions', g: 'Plan', icon: '🎊', label: 'Functions', desc: 'Roka to Vidaai: dates, venues and guest counts per function.', def: 1, simple: 1 },
  { k: 'runsheet', g: 'Plan', icon: '⏰', label: 'Run Sheet', desc: 'The hour-by-hour plan for each day: who does what, when and where.', def: 1 },
  { k: 'rituals', g: 'Plan', icon: '🪔', label: 'Rituals & Puja', desc: 'Checklist of puja items for each function.', def: 1 },
  { k: 'catering', g: 'Guests', icon: '🍽️', label: 'Catering & Plates', desc: 'Plates to order per function, from RSVPs.', def: 1 },
  { k: 'stay', g: 'Stay & Travel', icon: '🏨', label: 'Hotels & Rooms', desc: 'Hotels, room types and which family stays where.', def: 1 },
  { k: 'transport', g: 'Stay & Travel', icon: '🚐', label: 'Transport', desc: 'Cabs and buses for pickups and drops.', def: 1 },
  { k: 'budget', g: 'Money', icon: '💰', label: 'Budget', desc: 'Your total budget split into categories and lines.', def: 1, simple: 1 },
  { k: 'vendors', g: 'Money', icon: '🧾', label: 'Vendors', desc: 'Quotes, side-by-side comparison and your pick.', def: 1, simple: 1 },
  { k: 'payments', g: 'Money', icon: '💳', label: 'Payments', desc: 'Advances and instalments with due-date alerts.', def: 1, simple: 1 },
  { k: 'shagun', g: 'Customs', icon: '🎁', label: 'Shagun Register', desc: 'Shagun and gifts received and given.', def: 1 },
  { k: 'milni', g: 'Customs', icon: '🤝', label: 'Milni List', desc: 'Who meets whom at the baraat.', def: 1 },
  { k: 'shopping', g: 'Customs', icon: '🛍️', label: 'Shopping & Outfits', desc: 'Outfits, jewellery, gifts and trousseau.', def: 1 },
  { k: 'print', g: 'Share', icon: '🖨️', label: 'Family Handout', desc: 'A one-page summary to print or send as a PDF.', def: 1, simple: 1 },
  { k: 'contacts', g: 'Contacts & messages', icon: '📇', label: 'Contacts', desc: 'One phone book: family, team, vendors, hotels, drivers and guests, with call and WhatsApp buttons.', def: 1, simple: 1 },
  { k: 'templates', g: 'Contacts & messages', icon: '💬', label: 'Message templates', desc: 'Ready WhatsApp messages: RSVP reminders, stay & pickup details, thank-yous and vendor payment notes.', def: 1 },
  { k: 'phonecheck', g: 'Contacts & messages', icon: '☎️', label: 'Phone number checks', desc: 'Tidies numbers as you type, flags ones that look wrong and spots duplicate guests.', def: 1, simple: 1 },
  { k: 'search', g: 'Contacts & messages', icon: '🔍', label: 'Search everything', desc: 'One search box for guests, vendors, tasks, payments and contacts (Ctrl+K).', def: 1, simple: 1 },
  { k: 'daymode', g: 'Wedding-day tools', icon: '☀️', label: 'Wedding-day mode', desc: 'A simple phone screen for the day: what’s on now and next, and one-tap calls to the people and vendors involved.', def: 0 },
  { k: 'checkin', g: 'Wedding-day tools', icon: '🛬', label: 'Guest arrival check-in', desc: 'Tick off families as they arrive, see who is still on the way and call them.', def: 0 },
  { k: 'sharelink', g: 'Wedding-day tools', icon: '🔗', label: 'Share run sheet by link', desc: 'A view-only link for your event coordinator or caterer: run sheet and starred contacts, no sign-in needed.', def: 0 }
];
const FEAT = {}; FEATURES.forEach(f => { FEAT[f.k] = f; });
/** Is this feature switched on for this planner? */
/** Pages the couple can hide from one family member (Sharing). The server leaves their data out for that person too. */
const HIDE_PAGE_LIST = [['budget', 'Budget'], ['vendors', 'Vendors'], ['payments', 'Payments'], ['shagun', 'Shagun']];
const hiddenForMe = k => typeof CLOUD !== 'undefined' && CLOUD.meta && Array.isArray(CLOUD.meta.hidden) && CLOUD.meta.hidden.indexOf(k) >= 0;
const on = k => { if (hiddenForMe(k)) return false; const f = FEAT[k]; if (!f) return true; const v = S && S.features && S.features[k]; return v == null ? !!f.def : !!v; };
// Pages that belong to a feature (pages not listed are always on).
const ROUTE_FEAT = { tasks: 'tasks', functions: 'functions', runsheet: 'runsheet', rituals: 'rituals', catering: 'catering', stay: 'stay', transport: 'transport', budget: 'budget', vendors: 'vendors', payments: 'payments', shagun: 'shagun', milni: 'milni', shopping: 'shopping', print: 'print', contacts: 'contacts', today: 'daymode', checkin: 'checkin' };
const routeOn = r => (!PARENTS() || parentRoute(r)) && (!ROUTE_FEAT[r] || on(ROUTE_FEAT[r]));

function freshState() {
  const st = demoState();
  st.demo = false;
  const rep = s => (s == null ? s : String(s).replace(/Ananya/g, 'Bride').replace(/Arjun/g, 'Groom'));
  st.settings = { bride: '', groom: '', date: '', city: '', start: fd(today()) };
  st.totalBudget = 0;
  st.functions = st.functions.map(f => ({ id: f.id, name: f.name, active: f.active, time: f.time || '' }));
  ['guests','hotels','vehicles','roomAlloc','transAlloc','vendors','payments','runsheet','shagun','shopping','tables','seats','perfs','rehears'].forEach(c => { st[c] = []; });
  st.sangeet = {};
  st.tasks.forEach(t => { t.status = 'Not Started'; t.who = rep(t.who); });
  st.rituals.forEach(r => { r.status = 'To arrange'; r.who = rep(r.who); });
  st.milni.forEach(m => { m.bride = ''; m.groom = ''; m.amount = ''; m.done = 'No'; m.gift = m.gift || ''; });
  st.team = st.team.map(rep);
  st.people = teamToPeople(st.team);
  return st;
}

function normalize(st) {
  const base = demoState();
  st = Object.assign({}, st || {});
  COLLS.forEach(c => { if (!Array.isArray(st[c])) st[c] = []; });
  st.settings = Object.assign({ bride: '', groom: '', date: '', city: '', start: fd(today()) }, st.settings || {});
  st.cat = Object.assign({ share: 0.7, childPct: 0.5, buffer: 0.1, perFn: {} }, st.cat || {});
  st.cat.perFn = st.cat.perFn || {};
  st.lists = Object.assign({}, base.lists, st.lists || {});
  if (!Array.isArray(st.team)) st.team = base.team;
  // Planners from before Contacts: the family & team names become contacts once.
  if (!st.people.length && st.team.length) st.people = teamToPeople(st.team);
  if (!st.features || typeof st.features !== 'object' || Array.isArray(st.features)) st.features = {};
  st.msgs = Object.assign(defaultMsgs(), st.msgs && typeof st.msgs === 'object' ? st.msgs : {});
  if (st.totalBudget == null) st.totalBudget = 0;
  if (!st.msg) st.msg = defaultMsg();
  if (!st.sangeet || typeof st.sangeet !== 'object' || Array.isArray(st.sangeet)) st.sangeet = {};
  if (!st.cols || typeof st.cols !== 'object') st.cols = {};
  return withIds(st);
}

function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { raw = MEM[KEY] || null; }
  if (raw) { try { return normalize(JSON.parse(raw)); } catch (e) { /* fall through */ } }
  return demoState();
}
function save() { if (typeof CLOUD !== 'undefined' && CLOUD.on) { saveCache(); return; } const j = JSON.stringify(S); try { localStorage.setItem(KEY, j); } catch (e) { MEM[KEY] = j; } }
function dirty() { if (typeof CLOUD !== 'undefined' && CLOUD.readOnly) return; syncTeam(); D = null; clearTimeout(saveT); saveT = setTimeout(save, 250); if (typeof CLOUD !== 'undefined' && CLOUD.on) schedulePush(); }

/* ---------- derived numbers (the "formulas" of the Excel) ---------- */
const d = () => D || (D = compute());

/* A guest row can stand for a whole party: the head's name and number, and `plus`, how many come with them (not named). */
const PLUS_MAX = 49;
const plusOf = g => Math.min(PLUS_MAX, Math.max(0, Math.floor(num(g && g.plus))));
/** People on one guest row, and on several. */
const heads = g => 1 + plusOf(g);
const headsOf = gs => gs.reduce((t, g) => t + heads(g), 0);
/** One answer for the whole party: v is 'C' (coming) or 'N' (not coming), for every function they are invited to. */
function partyAnswer(g, v) {
  g.rsvp = v === 'C' ? 'Confirmed' : 'Declined';
  Object.keys(g.fn || {}).forEach(f => { if (g.fn[f]) g.fn[f] = v; });
}

function fnState(g, fn) {
  const c = (g.fn || {})[fn];
  if (!c) return null;
  if (c === 'N') return 'Declined';
  if (c === 'C') return 'Confirmed';
  if (g.rsvp === 'Confirmed') return 'Confirmed';
  if (g.rsvp === 'Declined') return 'Declined';
  return 'Pending';
}

function taskDeadline(t, o) {
  const fixed = pd(t.due); // a fixed date (or a postponed task) wins over "days before the wedding"
  if (fixed) return fixed;
  if (!o.wd) return null;
  const db = t.daysBefore === '' || t.daysBefore == null ? 0 : num(t.daysBefore);
  const comp = o.avail >= 365 ? 1 : Math.max(0, (o.avail - 14) / (365 - 14));
  const dd = db <= 14 ? db : 14 + (db - 14) * comp;
  const base = Date.UTC(o.wd.getFullYear(), o.wd.getMonth(), o.wd.getDate()) / 864e5;
  const dl = new Date(Math.round(base - dd) * 864e5);
  const res = new Date(dl.getUTCFullYear(), dl.getUTCMonth(), dl.getUTCDate());
  return res < o.st ? o.st : res;
}

function compute() {
  const o = {}, set = S.settings;
  o.T = today(); o.wd = pd(set.date); o.st = pd(set.start) || o.T;
  o.daysTo = o.wd ? diff(o.wd, o.T) : null;
  o.avail = o.wd ? diff(o.wd, o.st) : null;
  o.mode = o.avail == null ? '' : o.avail >= 270 ? 'Standard' : o.avail >= 120 ? 'Fast' : o.avail >= 45 ? 'Express' : 'Emergency';
  const G = S.guests.filter(g => g.name || g.group);
  o.G = G;
  /* groups */
  o.groups = new Map();
  G.forEach(g => { const k = gk(g); if (!o.groups.has(k)) o.groups.set(k, []); o.groups.get(k).push(g); });
  o.nGuests = headsOf(G); o.nGroups = o.groups.size;
  /* invitations go to rows (one message for a whole party); everything else counts people */
  o.nInvites = G.length; o.sent = G.filter(g => g.invited === 'Yes').length;
  o.conf = headsOf(G.filter(g => g.rsvp === 'Confirmed'));
  o.decl = headsOf(G.filter(g => g.rsvp === 'Declined'));
  o.await = o.nGuests - o.conf - o.decl;
  /* functions */
  const fns = S.functions.filter(f => f.active !== 'No' && f.name);
  o.fns = fns.map(f => {
    const r = { f, inv: 0, conf: 0, pend: 0, decl: 0, a: { Confirmed: 0, Pending: 0 }, k: { Confirmed: 0, Pending: 0 }, diet: {} };
    G.forEach(g => {
      const s = fnState(g, f.name), n = heads(g); if (!s) return;
      r.inv += n; if (s === 'Confirmed') r.conf += n; else if (s === 'Pending') r.pend += n; else r.decl += n;
      if (s !== 'Declined') {
        const age = g.age || 'Adult';
        if (age === 'Adult') r.a[s] += n; else if (age === 'Child') r.k[s] += n;
        const dt = g.diet || 'Not specified'; r.diet[dt] = (r.diet[dt] || 0) + (age === 'Infant' ? 0 : n);
      }
    });
    const c = S.cat, pf = c.perFn[f.name] || { meal: 'Dinner', cost: 0 };
    r.meal = pf.meal; r.costPer = num(pf.cost);
    const raw = (r.a.Confirmed + r.k.Confirmed * c.childPct + (r.a.Pending + r.k.Pending * c.childPct) * c.share) * (1 + num(c.buffer));
    r.plates = r.meal === 'No meal' ? 0 : Math.ceil(raw - 1e-9);
    r.food = r.plates * r.costPer;
    return r;
  });
  /* stay */
  const hk = h => h.hotel + ' - ' + h.type;
  o.hotelKey = hk;
  o.stayNeed = new Map();
  G.forEach(g => { if (g.stay === 'Yes') o.stayNeed.set(gk(g), (o.stayNeed.get(gk(g)) || 0) + heads(g)); });
  o.stayNeedN = Array.from(o.stayNeed.values()).reduce((a, b) => a + b, 0);
  o.roomCalc = {};
  /* beds per family per night, added up across all its rows (a family can be split across room types or hotels) */
  const bedsByNight = {};
  S.roomAlloc.forEach(a => { const h = S.hotels.find(x => hk(x) === a.hotelType), ns = stayNights(a); if (!h || !ns || !a.group) return; const cap = num(a.rooms) * num(h.pax), b = bedsByNight[a.group] = bedsByNight[a.group] || {}; ns.forEach(n => { b[n] = (b[n] || 0) + cap; }); });
  S.roomAlloc.forEach(a => {
    const h = S.hotels.find(x => hk(x) === a.hotelType);
    const nights = a.in && a.out ? Math.max(0, diff(pd(a.out), pd(a.in))) : 0;
    const rooms = num(a.rooms), cap = h ? rooms * num(h.pax) : 0, need = o.stayNeed.get(a.group) || 0;
    const cost = h ? rooms * num(h.rate) * nights : 0;
    const ns = stayNights(a) || [], b = bedsByNight[a.group] || {};
    const lack = ns.some(n => (b[n] || 0) < need);
    const status = !a.group ? 'Pick a group' : !h ? 'Pick a room type' : !a.in || !a.out ? 'Add dates' : !nights ? 'Check-out before check-in' : lack ? 'Needs more beds' : 'OK';
    o.roomCalc[a.id] = { need, cap, nights, cost, status };
  });
  o.roomCost = S.roomAlloc.reduce((s, a) => s + o.roomCalc[a.id].cost, 0);
  const allocG = new Set(S.roomAlloc.map(a => a.group));
  o.stayAwait = Array.from(o.stayNeed.entries()).filter(e => !allocG.has(e[0]));
  /* rooms in use on the busiest night, per room type and overall (multi-day events: a room used on 3 nights is still one room) */
  const ru = peakUse(S.roomAlloc, a => a.hotelType, a => num(a.rooms), stayNights);
  o.roomUse = ru;
  o.hotelBooked = {}; o.hotelPeakDay = {};
  Object.keys(ru.byKey).forEach(k => { o.hotelBooked[k] = ru.byKey[k].peak; o.hotelPeakDay[k] = ru.byKey[k].day; });
  /* a hotel can have a different number of rooms on different nights (byNight); the usual count fills the rest */
  const invOn = (k, n) => S.hotels.reduce((t, h) => t + (hk(h) === k ? roomsOn(h, n) : 0), 0);
  o.roomsOn = invOn;
  o.roomsTotal = S.hotels.reduce((s, h) => s + roomsOn(h, ru.day), 0);
  o.roomsBooked = ru.peak; o.roomsPeakDay = ru.day;
  /* rows with no dates hold their rooms on every night */
  const fixedUse = {}; S.roomAlloc.forEach(a => { if (a.hotelType && !stayNights(a)) fixedUse[a.hotelType] = (fixedUse[a.hotelType] || 0) + num(a.rooms); });
  /* per room type: fewest rooms left on any night, and that night */
  o.hotelLeft = {}; o.hotelTight = {};
  S.hotels.forEach(h => {
    const k = hk(h); if (k in o.hotelLeft) return;
    const ns = new Set(Object.keys(ru.perDay)); S.hotels.forEach(x => { if (hk(x) === k && x.byNight) Object.keys(x.byNight).forEach(n => { if (x.byNight[n] !== '' && x.byNight[n] != null) ns.add(n); }); });
    let left = null, tight = '';
    Array.from(ns).sort().forEach(n => { const l = invOn(k, n) - ((ru.perDay[n] || {})[k] || 0) - (fixedUse[k] || 0); if (left == null || l < left) { left = l; tight = n; } });
    if (left == null) left = invOn(k, '') - (fixedUse[k] || 0);
    o.hotelLeft[k] = left; o.hotelTight[k] = tight;
  });
  /* night by night: rooms, guests and any room type over what the hotel has that night */
  o.nights = Object.keys(ru.perDay).sort().map(n => {
    const use = Object.assign({}, ru.perDay[n]);
    Object.keys(fixedUse).forEach(k => { use[k] = (use[k] || 0) + fixedUse[k]; });
    const groups = new Set(S.roomAlloc.filter(a => { const ns = stayNights(a); return !ns || ns.indexOf(n) >= 0; }).map(a => a.group).filter(Boolean));
    const guests = Array.from(groups).reduce((t, g) => t + (o.stayNeed.get(g) || 0), 0);
    const over = Object.keys(use).filter(k => S.hotels.some(h => hk(h) === k) && use[k] > invOn(k, n));
    return { n, rooms: Object.keys(use).reduce((t, k) => t + use[k], 0), avail: S.hotels.reduce((t, h) => t + roomsOn(h, n), 0), guests, over, fns: fns.filter(f => f.date === n).map(f => f.name) };
  });
  /* transport */
  const vk = v => v.operator + ' - ' + v.type;
  o.vehKey = vk;
  o.trNeed = new Map();
  G.forEach(g => { if (g.transport === 'Yes') o.trNeed.set(gk(g), (o.trNeed.get(gk(g)) || 0) + heads(g)); });
  o.trNeedN = Array.from(o.trNeed.values()).reduce((a, b) => a + b, 0);
  o.trCalc = {};
  /* seats per family per day, added up across its rows */
  const seatsByDay = {};
  S.transAlloc.forEach(a => { const v = S.vehicles.find(x => vk(x) === a.vehicle); if (!v || !a.group) return; const cap = num(a.count) * num(v.seats), b = seatsByDay[a.group] = seatsByDay[a.group] || {}; (tripDays(a) || ['*']).forEach(x => { b[x] = (b[x] || 0) + cap; }); });
  S.transAlloc.forEach(a => {
    const v = S.vehicles.find(x => vk(x) === a.vehicle);
    const trips = Math.max(1, (a.arrDate ? 1 : 0) + (a.depDate ? 1 : 0));
    const n = num(a.count), cap = v ? n * num(v.seats) : 0, need = o.trNeed.get(a.group) || 0;
    const cost = v ? n * num(v.rate) * trips : 0;
    const b = seatsByDay[a.group] || {}, lack = (tripDays(a) || ['*']).some(x => (b[x] || 0) + (x === '*' ? 0 : b['*'] || 0) < need);
    const status = !a.group ? 'Pick a group' : !v ? 'Pick a vehicle' : lack ? 'Needs more seats' : 'OK';
    o.trCalc[a.id] = { need, cap, trips, cost, status };
  });
  o.trCost = S.transAlloc.reduce((s, a) => s + o.trCalc[a.id].cost, 0);
  const trG = new Set(S.transAlloc.map(a => a.group));
  o.trAwait = Array.from(o.trNeed.entries()).filter(e => !trG.has(e[0]));
  /* vehicles in use on the busiest day (a cab booked for day 1 pickups is free again for day 3 drops) */
  const vu = peakUse(S.transAlloc, a => a.vehicle, a => num(a.count), tripDays);
  o.vehBooked = {}; o.vehPeakDay = {};
  Object.keys(vu.byKey).forEach(k => { o.vehBooked[k] = vu.byKey[k].peak; o.vehPeakDay[k] = vu.byKey[k].day; });
  o.vehPeak = vu.peak; o.vehPeakAll = vu.day;
  /* payments */
  o.payCalc = {};
  S.payments.forEach(p => {
    const paid = p.status === 'Paid';
    const dd = p.due ? diff(pd(p.due), o.T) : null;
    const st = paid ? 'Paid' : dd == null ? 'No due date' : dd < 0 ? 'Overdue' : dd <= 7 ? 'Due this week' : dd <= 30 ? 'Due this month' : 'Upcoming';
    o.payCalc[p.id] = { st, dd, paid };
  });
  /* budget */
  const total = num(S.totalBudget);
  o.total = total;
  o.cats = S.budgetCats.map(c => ({ c, planned: total * num(c.pct), committed: 0, paid: 0, lines: 0, sub: 0 }));
  const cmap = {}; o.cats.forEach(x => { cmap[x.c.name] = x; });
  o.lineCalc = {};
  S.budgetLines.forEach(l => {
    const cat = cmap[l.cat];
    const planned = cat ? cat.planned * num(l.pctCat) : 0;
    let committed;
    if (l.source === 'Hotels') committed = o.roomCost;
    else if (l.source === 'Transport') committed = o.trCost;
    else committed = S.vendors.filter(v => v.line === l.line && v.decision === 'Selected').reduce((s, v) => s + (num(v.negotiated) || num(v.quoted)), 0);
    const paid = S.payments.filter(p => p.line === l.line && p.status === 'Paid').reduce((s, p) => s + num(p.amount), 0);
    o.lineCalc[l.id] = { planned, committed, paid };
    if (cat) { cat.committed += committed; cat.paid += paid; cat.lines++; cat.sub += num(l.pctCat); }
  });
  o.pctSum = S.budgetCats.reduce((s, c) => s + num(c.pct), 0);
  o.planned = o.cats.reduce((s, x) => s + x.planned, 0);
  o.committed = o.cats.reduce((s, x) => s + x.committed, 0);
  o.paid = o.cats.reduce((s, x) => s + x.paid, 0);
  o.catStatus = x => !x.planned ? 'No budget' : !x.committed ? 'Not started' : x.committed > x.planned ? 'Over budget' : x.committed / x.planned >= 0.9 ? 'Near limit' : 'On track';
  /* vendors */
  o.vCalc = {};
  const byLine = {};
  S.vendors.forEach(v => { (byLine[v.line] = byLine[v.line] || []).push(v); });
  S.vendors.forEach(v => {
    const eff = num(v.negotiated) || num(v.quoted), arr = byLine[v.line] || [];
    const effs = arr.map(x => num(x.negotiated) || num(x.quoted)).filter(x => x > 0);
    const avg = effs.length ? effs.reduce((a, b) => a + b, 0) / effs.length : 0;
    const rank = effs.filter(x => x < eff).length + 1;
    const lp = S.budgetLines.find(l => l.line === v.line);
    const planned = lp ? o.lineCalc[lp.id].planned : 0;
    const paid = S.payments.filter(p => p.line === v.line && p.payee === v.vendor && p.status === 'Paid').reduce((s, p) => s + num(p.amount), 0);
    const sel = v.decision === 'Selected';
    o.vCalc[v.id] = { eff, rank, vsAvg: avg && eff ? eff / avg - 1 : null, vsPlan: planned && eff ? eff / planned - 1 : null, paid, bal: sel ? eff - paid : null, st: !sel ? '' : paid >= eff && eff > 0 ? 'Fully paid' : paid > 0 ? 'Part-paid' : 'Unpaid', low: effs.length > 1 && eff === Math.min.apply(null, effs) };
  });
  /* tasks */
  o.tCalc = {};
  S.tasks.forEach(t => {
    const dl = taskDeadline(t, o), done = t.status === 'Done';
    const left = dl ? diff(dl, o.T) : null;
    const alert = done ? 'Done' : left == null ? '' : left < 0 ? 'Overdue' : left <= 7 ? 'Due soon' : 'On track';
    o.tCalc[t.id] = { dl, left, alert };
  });
  o.tDone = S.tasks.filter(t => t.status === 'Done').length;
  o.tOver = S.tasks.filter(t => o.tCalc[t.id].alert === 'Overdue').length;
  o.tSoon = S.tasks.filter(t => o.tCalc[t.id].alert === 'Due soon').length;
  /* money life */
  o.payOver = S.payments.filter(p => o.payCalc[p.id].st === 'Overdue');
  o.paySoon = S.payments.filter(p => { const c = o.payCalc[p.id]; return !c.paid && c.dd != null && c.dd >= 0 && c.dd <= 14; });
  o.payPending = S.payments.filter(p => p.status !== 'Paid').reduce((s, p) => s + num(p.amount), 0);
  o.payPaid = S.payments.filter(p => p.status === 'Paid').reduce((s, p) => s + num(p.amount), 0);
  o.shRecv = S.shagun.filter(x => x.dir === 'Received').reduce((s, x) => s + num(x.amount), 0);
  o.shGiven = S.shagun.filter(x => x.dir === 'Given').reduce((s, x) => s + num(x.amount), 0);
  o.thanksPending = S.shagun.filter(x => x.dir === 'Received' && x.thanks !== 'Yes').length;
  o.returnsPending = S.shagun.filter(x => x.ret === 'Yes' && x.retStatus !== 'Done').length;
  o.noVendorLines = S.budgetLines.filter(l => l.source !== 'Hotels' && l.source !== 'Transport' && S.vendors.some(v => v.line === l.line) && !S.vendors.some(v => v.line === l.line && v.decision === 'Selected'));
  return o;
}

/* ---------- team / lists ---------- */
// Contacts are the source of the family & team names; S.team keeps a copy for the Excel export and older devices.
const TEAM = () => { const p = (S.people || []).map(x => x.name).filter(Boolean); return p.length ? p : (S.team || []); };
function syncTeam() { if (!S || !Array.isArray(S.people)) return; const n = S.people.map(x => x.name).filter(Boolean); if (JSON.stringify(n) !== JSON.stringify(S.team || [])) S.team = n; }
const LINES = () => S.budgetLines.map(l => l.line);
const FNS = () => S.functions.filter(f => f.name).map(f => f.name);
const GROUPS = () => Array.from(d().groups.keys()).sort();
