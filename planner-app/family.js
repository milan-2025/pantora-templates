/* ---------- for the family: quick add by voice, parents mode, Hindi ---------- */

/** What someone typed or said in Quick add, read as a guest (name + number), a task, or a payment (payee + amount). */
function quickParse(kind, text) {
  let t = String(text || '').replace(/\s+/g, ' ').trim();
  if (kind === 'guest') {
    const m = t.match(/\+?\d[\d\s-]{8,}\d/); let phone = '';
    if (m) { phone = m[0].replace(/[\s-]/g, ''); t = t.replace(m[0], ' '); }
    let plus = 0; // "+4" after the name: that many come with them
    const w = t.match(/(?:^|\s)\+\s?(\d{1,2})(?=\s|$|[,;:])/);
    if (w) { plus = Math.min(49, +w[1]); t = t.replace(w[0], ' '); }
    const out = { name: t.replace(/[,;:]+/g, ' ').replace(/\s+/g, ' ').trim(), phone };
    if (plus) out.plus = plus;
    return out;
  }
  if (kind === 'payment') {
    const m = t.match(/(?:₹|rs\.?|rupees?)?\s*(\d[\d,]*(?:\.\d+)?)\s*(lakhs?|lacs?|लाख|thousand|hazaar|hazar|हज़ार|हजार|k\b)?\s*(?:rupees?|rs\.?|रुपये|रुपए)?/i);
    let amount = '';
    if (m) {
      const mult = !m[2] ? 1 : /^(lakh|lac|लाख)/i.test(m[2]) ? 100000 : 1000;
      amount = Math.round(parseFloat(m[1].replace(/,/g, '')) * mult);
      t = t.replace(m[0], ' ');
    }
    const payee = t.replace(/\b(to|for|pay|paid|advance)\b|को|का|के|भुगतान|एडवांस/gi, ' ').replace(/[,;:₹]+/g, ' ').replace(/\s+/g, ' ').trim();
    return { payee, amount };
  }
  return { task: t.replace(/^[,;:\s]+|[,;:\s]+$/g, '') };
}

/* ---------- parents mode: big text, only Guests, Tasks and Contacts ---------- */
// Function declarations: the grid and the menu (loaded earlier) ask these before this file has run.
function PARENTS() { try { return localStorage.getItem('pp_parents') === '1'; } catch (e) { return false; } }
function parentRoute(r) { return ['tasks', 'guests', 'contacts'].indexOf(r) >= 0; }
function setParents(onOff) {
  try { if (onOff) localStorage.setItem('pp_parents', '1'); else localStorage.removeItem('pp_parents'); } catch (e) { /* private mode */ }
  document.documentElement.classList.toggle('parents', onOff);
  if (onOff && !parentRoute(route)) { route = 'tasks'; try { history.replaceState(null, '', '#tasks'); } catch (e) { /* ignore */ } }
  LAST_MOBILE = MOBILE(); renderAll(); window.scrollTo(0, 0);
}
// Text drawn here is in the language already picked (LANG, i18n.js) and marked data-notr; switching re-draws it.
const hi = (en, h) => LANG === 'hi' ? h : en;
function parentsBar() {
  return el('<div class="pmode noprint" data-notr><span>👵 <b>' + hi('Parents mode', 'बड़े अक्षर') + '</b> · ' + hi('big text, just Guests, Tasks and Contacts', 'सिर्फ़ मेहमान, काम और संपर्क') + '</span><span class="sp"></span>' +
    '<button class="btn sm" data-lang-sw type="button">' + (LANG === 'hi' ? 'English' : 'हिंदी') + '</button><button class="btn sm" data-parents="0">' + hi('Back to full planner', 'पूरा प्लानर') + '</button></div>');
}
function navExtras() {
  return '<div class="nav-x noprint" data-notr><button data-parents="1" title="' + hi('Large text and only Guests, Tasks and Contacts, on this device', 'बड़े अक्षर, सिर्फ़ मेहमान, काम और संपर्क, इसी फ़ोन पर') + '">👵 ' + hi('Parents mode', 'बड़े अक्षर') + '</button></div>';
}
document.addEventListener('click', e => {
  const p = e.target.closest('[data-parents]'); if (p) { e.preventDefault(); setParents(p.dataset.parents === '1'); }
});

/* ---------- Quick add: a floating + to add a guest, task or payment, by typing or speaking ---------- */
const SPEECH = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const QA_KINDS = [['guest', '👥', 'Guest', 'मेहमान', 'guests'], ['task', '✅', 'Task', 'काम', 'tasks'], ['payment', '💳', 'Payment', 'भुगतान', 'payments']];
function quickAdd(kind) {
  if (RO()) return;
  const kinds = QA_KINDS.filter(k => routeOn(k[4]));
  kind = kinds.some(k => k[0] === kind) ? kind : (kinds.find(k => k[4] === route) || kinds[0] || [])[0];
  if (!kind) return;
  const ph = { guest: hi('e.g. Sharma uncle 98290 12345 +4', 'जैसे शर्मा अंकल 98290 12345 +4'), task: hi('e.g. Book the mehndi artist', 'जैसे मेहंदी वाली को बुक करना'), payment: hi('e.g. Caterer advance 50 thousand', 'जैसे हलवाई एडवांस 50 हज़ार') };
  const m = modal('<div class="qa" data-notr><h2>➕ ' + hi('Quick add', 'जल्दी जोड़ें') + '</h2><div class="chips qa-k">' + kinds.map(k => '<button class="chip' + (k[0] === kind ? ' on' : '') + '" data-k="' + k[0] + '">' + k[1] + ' ' + hi(k[2], k[3]) + '</button>').join('') + '</div>' +
    '<div class="qa-in"><input class="inp" data-t autocomplete="off"><button class="btn qa-mic" data-mic title="' + hi('Speak', 'बोलें') + '"' + (SPEECH() ? '' : ' hidden') + '>🎤</button></div><div class="qa-x" data-who></div><p class="note" data-pv></p>' +
    '<div class="bar" style="justify-content:flex-end;margin-top:12px"><button class="btn" data-n>' + hi('Close', 'बंद करें') + '</button><button class="btn pri" data-y>' + hi('Add', 'जोड़ें') + '</button></div></div>');
  const t = $('[data-t]', m), pv = $('[data-pv]', m), who = $('[data-who]', m), mic = $('[data-mic]', m);
  const draw = () => {
    $$('[data-k]', m).forEach(b => b.classList.toggle('on', b.dataset.k === kind));
    t.placeholder = ph[kind];
    who.innerHTML = kind === 'task' ? '<label class="note">' + hi('Assign to', 'किसे सौंपें') + ' <select class="sel" data-as><option value=""></option>' + TEAM().map(n => '<option>' + esc(n) + '</option>').join('') + '</select></label>' :
      kind === 'payment' ? '<label class="note">' + hi('Due date', 'देने की तारीख़') + ' <input type="date" class="inp" data-due></label>' : '';
    prev();
  };
  const prev = () => {
    const x = quickParse(kind, t.value);
    pv.textContent = !t.value.trim() ? (SPEECH() ? hi('Type it, or tap 🎤 and speak in Hindi or English.', 'लिखें, या 🎤 दबाकर हिंदी या अंग्रेज़ी में बोलें।') : '') :
      kind === 'guest' ? '→ ' + (x.name || '?') + (x.phone ? ' · ' + x.phone : '') + (x.plus ? ' · +' + x.plus + ' ' + hi('with them', 'साथ में') : '') : kind === 'payment' ? '→ ' + (x.payee || '?') + (x.amount ? ' · ' + inr(x.amount) : '') : '→ ' + x.task;
  };
  t.oninput = prev;
  t.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('[data-y]', m).click(); } };
  m.addEventListener('click', e => {
    const k = e.target.closest('[data-k]'); if (k) { kind = k.dataset.k; draw(); t.focus(); return; }
    if (e.target.closest('[data-n]')) { stopMic(); m.remove(); }
  });
  let rec = null;
  const stopMic = () => { if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } rec = null; } mic.classList.remove('rec'); };
  mic.onclick = () => {
    if (rec) return stopMic();
    const R = SPEECH(); if (!R) return;
    rec = new R(); rec.lang = LANG === 'hi' ? 'hi-IN' : 'en-IN'; rec.interimResults = true; rec.continuous = false;
    const before = t.value ? t.value + ' ' : '';
    rec.onresult = ev => { t.value = before + [...ev.results].map(r => r[0].transcript).join(' '); prev(); };
    rec.onerror = ev => { stopMic(); if (ev.error === 'not-allowed') toast(hi('Allow the microphone for this site to speak.', 'बोलने के लिए इस साइट को माइक की अनुमति दें।')); };
    rec.onend = () => stopMic();
    mic.classList.add('rec'); rec.start();
  };
  $('[data-y]', m).onclick = () => {
    const x = quickParse(kind, t.value), coll = QA_KINDS.find(k => k[0] === kind)[4];
    let row;
    if (kind === 'guest') { if (!x.name) return toast(hi('Add a name', 'नाम लिखें')); row = { name: x.name, group: '', side: '', cat: 'Family', age: 'Adult', invited: 'No', rsvp: 'Pending', stay: 'No', transport: 'No', fn: {}, phone: x.phone ? (on('phonecheck') ? phoneFmt(x.phone) : x.phone) : '', plus: x.plus || '' }; }
    else if (kind === 'task') { if (!x.task) return toast(hi('Write the task', 'काम लिखें')); const a = $('[data-as]', m); row = { task: x.task, cat: 'Other', who: a ? a.value : '', priority: 'Medium', status: 'Not Started', daysBefore: 30 }; if (row.who && CLOUD.on && CLOUD.email) row.asgBy = CLOUD.email; }
    else { if (!x.payee && !x.amount) return toast(hi('Write who and how much', 'किसे और कितना, लिखें')); const du = $('[data-due]', m); row = { line: '', payee: x.payee, desc: 'Advance', amount: x.amount, status: 'Pending', mode: 'Bank Transfer', by: 'Bride Family', due: du ? du.value : '' }; }
    if (typeof canAdd === 'function' && !canAdd(coll, kind === 'guest' ? heads(row) : 1)) return;
    row.id = uid(); S[coll].push(row);
    UNDO.push({ coll, id: row.id, row: null, label: 'Added ' + (kind === 'task' ? 'a task' : 'a ' + kind), add: true }); undoBtn(); dirty();
    const y = window.scrollY; renderAll(); window.scrollTo(0, y);
    if (kind === 'task' && row.who && typeof taskAssigned === 'function') taskAssigned(row);
    else toast(hi('Added', 'जोड़ दिया') + ': ' + (row.name || row.task || row.payee || inr(row.amount)), route === coll ? '' : hi('Open', 'खोलें'), () => { location.hash = coll; });
    t.value = ''; prev(); t.focus();
  };
  draw(); setTimeout(() => t.focus(), 30);
}
function fabHtml() {
  if (RO() || !['guests', 'tasks', 'payments'].some(routeOn) || ['print', 'today', 'checkin'].indexOf(route) >= 0) return null;
  return el('<button class="qa-fab noprint" data-qa title="Quick add a guest, task or payment (you can speak too)" aria-label="Quick add">+</button>');
}
document.addEventListener('click', e => { if (e.target.closest('[data-qa]')) { e.preventDefault(); quickAdd(); } });

if (PARENTS()) document.documentElement.classList.add('parents');
