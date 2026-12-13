/* ---------- language: English or Hindi (हिंदी) ---------- */
// The planner is written in English. In Hindi, whatever appears on screen is translated as it appears, from the
// dictionary in hindi.js (window.PP_HI, built into /planner/hi.js and loaded only for people who pick Hindi). What people type
// (names, notes, amounts) and the values the planner stores stay exactly as they are, so switching language never
// changes the plan, and family members can each pick their own language on their own phone.
const LANG_KEY = 'pp_lang';
let LANG = (() => { try { return localStorage.getItem(LANG_KEY) === 'hi' ? 'hi' : 'en'; } catch (e) { return 'en'; } })();
const HI = {}; // English → Hindi, filled by hi.js
let HI_READY = false;
const TR_TEXT = new WeakMap(); // text node → { en, hi }
const TR_ATTR = new WeakMap(); // element → { attr: { en, hi } }
const TR_ATTRS = ['placeholder', 'title', 'aria-label', 'data-l'];
// Not translated: what people type, code, the signed-out landing page, and anything marked data-notr.
const TR_SKIP = 'script,style,textarea,input,code,pre,datalist,[contenteditable="true"],[data-notr],#lp';
const TR_MEMO = new Map();
const TR_NUM = /\d+(?:[.,:]\d+)*/g;
const HI_MON = { Jan: 'जन॰', Feb: 'फ़र॰', Mar: 'मार्च', Apr: 'अप्रैल', May: 'मई', Jun: 'जून', Jul: 'जुलाई', Aug: 'अग॰', Sep: 'सित॰', Oct: 'अक्टू॰', Nov: 'नव॰', Dec: 'दिस॰' };
const HI_DAY = { Sunday: 'रविवार', Monday: 'सोमवार', Tuesday: 'मंगलवार', Wednesday: 'बुधवार', Thursday: 'गुरुवार', Friday: 'शुक्रवार', Saturday: 'शनिवार' };

/** Fills the numbers of the English text back into a Hindi template: # in order, or #1, #2… by position. */
function trFill(tpl, nums) {
  if (/#\d/.test(tpl)) return tpl.replace(/#(\d)/g, (m, i) => (nums[+i - 1] != null ? nums[+i - 1] : m));
  let i = 0; return tpl.replace(/#/g, () => (i < nums.length ? nums[i++] : '#'));
}
// Entries with {} hold a name or other text that stays as it is: "Call {}" → "{} को कॉल करें".
let TR_PATS = null;
function trPats() {
  if (TR_PATS) return TR_PATS;
  const rx = s => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&');
  TR_PATS = Object.keys(HI).filter(k => k.indexOf('{}') >= 0).sort((a, b) => b.length - a.length)
    .map(k => ({ re: new RegExp('^' + rx(k).replace(/\\\{\\\}|\{\}/g, '(.+?)').replace(/#/g, '(\\d+(?:[.,:]\\d+)*)') + '$'), v: HI[k] }));
  return TR_PATS;
}
function trLook(t) {
  if (Object.prototype.hasOwnProperty.call(HI, t)) return HI[t];
  const nums = t.match(TR_NUM);
  if (nums) { const k = t.replace(TR_NUM, '#'); if (Object.prototype.hasOwnProperty.call(HI, k)) return trFill(HI[k], nums); }
  for (const p of trPats()) {
    const m = p.re.exec(t); if (!m) continue;
    const got = m.slice(1).map(x => { const r = /[A-Za-z]/.test(x) ? trCore(x) : null; return r != null ? r : x; });
    if (/\{\d\}/.test(p.v)) return p.v.replace(/\{(\d)\}/g, (z, i) => (got[+i - 1] != null ? got[+i - 1] : ''));
    let i = 0; return p.v.replace(/\{\}|#/g, () => (i < got.length ? got[i++] : ''));
  }
  return null;
}
/** Hindi for one piece of English text, or null when the dictionary doesn't have it. */
function trCore(t) {
  let r = trLook(t); if (r != null) return r;
  // Icons, arrows and punctuation around the words: "📲 Install the app", "Rooms:", "+ Add guest", "Status ▾".
  const m = /^([^A-Za-z#\d₹(“"']*)([\s\S]*?)([\s:.…!?▾▸→↗✔＋+*·,;)]*)$/.exec(t);
  if (m && (m[1] || m[3]) && m[2]) {
    // Try the words alone, then with more and more of the trailing marks kept: "₹5 (₹2 paid) ·" needs its ")".
    for (let k = 0; k <= m[3].length; k++) {
      r = trLook(m[2] + m[3].slice(0, k));
      if (r != null) return m[1] + r + m[3].slice(k);
    }
  }
  // "Confirmed · 3 guests": each piece on its own.
  for (const sep of [' · ', ' | ', ' / ', ' – ', ' — ', ', ']) {
    if (t.indexOf(sep) < 0) continue;
    const parts = t.split(sep), out = parts.map(p => trCore(p.trim()));
    if (out.some(x => x != null)) return parts.map((p, i) => (out[i] != null ? p.replace(p.trim(), out[i]) : p)).join(sep);
  }
  // Dates: "12 Dec 2026", "Saturday, 12 Dec 2026", "Dec 2026".
  if (/^(?:(?:Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day,?\s)?(?:\d{1,2}\s)?(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)(?:\s\d{4})?$/.test(t)) {
    return t.replace(/[A-Z][a-z]+day/, d => HI_DAY[d] || d).replace(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/, mm => HI_MON[mm]);
  }
  return null;
}
function trText(s) {
  if (!s || !/[A-Za-z]/.test(s)) return null;
  if (TR_MEMO.has(s)) return TR_MEMO.get(s);
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s);
  const core = m[2].replace(/\s+/g, ' ');
  let r = trCore(core);
  if (r != null) r = m[1] + r + m[3];
  if (TR_MEMO.size > 20000) TR_MEMO.clear();
  TR_MEMO.set(s, r);
  return r;
}
/** Translates in place what is shown in this node and everything inside it. */
function trNode(node) {
  if (LANG !== 'hi' || !HI_READY || !node) return;
  if (node.nodeType === 3) { trTextNode(node); return; }
  if (node.nodeType !== 1 && node.nodeType !== 11) return;
  if (node.nodeType === 1 && node.closest(TR_SKIP)) return;
  if (node.nodeType === 1) trEl(node);
  const w = document.createTreeWalker(node, 5 /* elements and text */, { acceptNode: n => (n.nodeType === 1 && n.matches(TR_SKIP) ? 2 /* reject */ : 1) });
  let n = w.nextNode();
  while (n) { if (n.nodeType === 3) trTextNode(n); else trEl(n); n = w.nextNode(); }
}
function trTextNode(n) {
  const p = n.parentElement; if (!p || p.closest(TR_SKIP)) return;
  const cur = n.nodeValue, was = TR_TEXT.get(n);
  if (was && was.hi === cur) return; // already ours
  const t = trText(cur);
  if (t != null && t !== cur) { TR_TEXT.set(n, { en: cur, hi: t }); n.nodeValue = t; }
}
function trEl(e) {
  // An option without a value is chosen by its text: keep the English as its value before showing Hindi.
  if (e.tagName === 'OPTION' && !e.hasAttribute('value')) e.setAttribute('value', e.textContent);
  for (const a of TR_ATTRS) {
    if (!e.hasAttribute(a)) continue;
    const cur = e.getAttribute(a), map = TR_ATTR.get(e) || {}, was = map[a];
    if (was && was.hi === cur) continue;
    const t = trText(cur);
    if (t != null && t !== cur) { map[a] = { en: cur, hi: t }; TR_ATTR.set(e, map); e.setAttribute(a, t); }
  }
}
/** Puts the English back everywhere (switching to English without reloading). */
function trUndo(root) {
  const w = document.createTreeWalker(root, 5);
  let n = w.nextNode();
  while (n) {
    if (n.nodeType === 3) { const was = TR_TEXT.get(n); if (was && was.hi === n.nodeValue) n.nodeValue = was.en; TR_TEXT.delete(n); }
    else { const map = TR_ATTR.get(n); if (map) { for (const a in map) if (n.getAttribute(a) === map[a].hi) n.setAttribute(a, map[a].en); TR_ATTR.delete(n); } }
    n = w.nextNode();
  }
}
let TR_OBS = null;
function trWatch(onOff) {
  if (TR_OBS) { TR_OBS.disconnect(); TR_OBS = null; }
  if (!onOff || typeof MutationObserver === 'undefined') return;
  TR_OBS = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(trNode);
      else if (m.type === 'characterData') trTextNode(m.target);
      else if (m.type === 'attributes') trEl(m.target);
    }
  });
  TR_OBS.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: TR_ATTRS });
}
/** Loads the Hindi dictionary once (a separate file, so English users don't download it). */
let HI_LOADING = null;
function loadHindi() {
  if (HI_READY) return Promise.resolve();
  if (HI_LOADING) return HI_LOADING;
  HI_LOADING = new Promise((ok, bad) => {
    const s = document.createElement('script');
    s.src = '/planner/hi.js?v=/*HIV*/';
    s.onload = () => { Object.assign(HI, window.PP_HI || {}); TR_PATS = null; TR_MEMO.clear(); HI_READY = Object.keys(HI).length > 0; if (HI_READY) ok(); else { HI_LOADING = null; bad(new Error('Couldn’t load Hindi. Check your connection and try again.')); } };
    s.onerror = () => { HI_LOADING = null; bad(new Error('Couldn’t load Hindi. Check your connection and try again.')); };
    document.head.appendChild(s);
  });
  return HI_LOADING;
}
function langApply() {
  document.documentElement.lang = LANG;
  document.documentElement.classList.toggle('lang-hi', LANG === 'hi');
  $$('[data-lang-sw]').forEach(b => { b.textContent = LANG === 'hi' ? 'English' : 'हिंदी'; b.title = LANG === 'hi' ? 'Switch to English' : 'हिंदी में देखें'; b.setAttribute('aria-label', b.title); });
  $$('[data-lang-pick]').forEach(b => b.classList.toggle('on', b.dataset.langPick === LANG));
  if (LANG === 'hi') { trWatch(true); trNode(document.body); }
  else { trWatch(false); trUndo(document.body); }
}
/** Switches the whole planner to 'hi' or 'en', and remembers the choice on this device. */
async function setLang(l) {
  l = l === 'hi' ? 'hi' : 'en';
  if (l === 'hi') {
    try { await loadHindi(); } catch (e) { toast(e.message); return; }
  }
  LANG = l;
  try { localStorage.setItem(LANG_KEY, l); } catch (e) { /* private mode: for this visit only */ }
  langApply();
  if (typeof renderAll === 'function' && S) renderAll();
  toast(l === 'hi' ? 'Hindi is on' : 'English is on');
}
document.addEventListener('click', e => {
  const sw = e.target.closest('[data-lang-sw]'); if (sw) { setLang(LANG === 'hi' ? 'en' : 'hi'); return; }
  const pk = e.target.closest('[data-lang-pick]'); if (pk) setLang(pk.dataset.langPick);
});
// Someone who picked Hindi before: load it straight away. The page waits a moment for it (see .lang-wait in
// style.css) so they don't see English first, but never more than 3 seconds.
if (LANG === 'hi') {
  document.documentElement.classList.add('lang-wait');
  const done = () => { document.documentElement.classList.remove('lang-wait'); langApply(); };
  setTimeout(() => document.documentElement.classList.remove('lang-wait'), 3000);
  loadHindi().then(done, () => { LANG = 'en'; document.documentElement.classList.remove('lang-wait'); });
}
/** The language card (Setup & Data and Account). */
function langCard() {
  return el('<div class="card" style="margin-top:14px"><h3>🌐 Language / भाषा</h3><p class="note" style="margin-top:0">Show the planner in English or Hindi. It changes only what you see on this device: names and notes stay as typed, and everyone on the planner picks their own language.</p>' +
    '<div class="bar"><button class="btn langpick' + (LANG === 'en' ? ' on' : '') + '" data-lang-pick="en" data-notr type="button">English</button><button class="btn langpick' + (LANG === 'hi' ? ' on' : '') + '" data-lang-pick="hi" data-notr type="button">हिंदी (Hindi)</button></div></div>');
}
