/* ---------- Auto WhatsApp: messages WhatsApp sends by itself, with one-tap RSVP buttons ----------
 * Built, and "coming soon" until Pandora switches it on (Admin → Automatic WhatsApp). Until then this page shows what it
 * will do and lets the couple ask to be told. The server decides which of the two it is (/planners/<id>/wa).
 */
(function () {
  const g = NAV.find(n => n[0] === 'Guests');
  if (g) g[1].splice(1, 0, ['autowa', '⚡', 'Auto WhatsApp']);
  const f = { k: 'autowa', g: 'Guests', icon: '⚡', label: 'Auto WhatsApp', desc: 'Coming soon: invitations and reminders sent by WhatsApp itself, with RSVP buttons that fill in your Guest List.', def: 1 };
  FEATURES.push(f); FEAT[f.k] = f; ROUTE_FEAT[f.k] = f.k;
})();
const WA_SOON = () => !(AW.loaded && AW.open);
let AW = { loaded: false }, AW_BUSY = false;
function awLoad(force) {
  if (!(CLOUD.on && CLOUD.id) || AW_BUSY || (!force && AW.loaded && AW.pid === CLOUD.id && Date.now() - AW.at < 15000)) return;
  const pid = CLOUD.id; AW_BUSY = true;
  api('/planners/' + pid + '/wa').then(r => { AW = Object.assign({ loaded: true, pid, at: Date.now() }, r); }, e => { AW = { loaded: true, pid, at: Date.now(), error: e.message }; }).then(() => { AW_BUSY = false; if (route === 'autowa') requestRender(); });
}
/* The menu entry carries a "Soon" tag until it is on. */
const _renderNavAw = renderNav;
renderNav = function () { _renderNavAw.apply(this, arguments); const a = $('#nav a[data-r=autowa]'); if (a && WA_SOON()) a.appendChild(el('<span class="soon">Soon</span>')); };

const waBold = s => esc(s).replace(/\*([^*\n]+)\*/g, '<b>$1</b>');
/** A message as it looks in the guest's WhatsApp. */
const waBubble = (text, btns) => '<div class="wab"><div class="wab-m">' + waBold(text) + '</div>' + (btns ? btns.map(b => '<div class="wab-b">↩ ' + esc(b) + '</div>').join('') : '') + '</div>';
const AW_DEMO = { text: 'Namaste Sharma Family 🙏\n\nWith the blessings of our families, *Riya & Kabir* are getting married on Sunday, 14 February 2027 in Chandigarh. We would love to have you with us.\n\nCan you make it? Tap a button to let the family know.', btns: ['Yes we are coming', 'Sorry cannot come'] };

VIEWS.autowa = function () {
  const head = el('<div>' + ph('Auto WhatsApp', 'Invitations, reminders and updates that WhatsApp sends by itself. Guests answer with one tap, and your Guest List fills in.') + '</div>').firstChild;
  awLoad();
  if (CLOUD.on && AW.pid !== CLOUD.id) AW = { loaded: false };
  if (CLOUD.on && !AW.loaded) return [head, el('<div class="card"><p class="note">Loading…</p></div>')];
  if (WA_SOON()) return [head, awSoon()];
  return [head].concat(awLive());
};

function awSoon() {
  const c = el('<div class="card awsoon"><div class="awsoon-t"><span class="soon big">Coming soon</span><h2>Send every invitation in one go</h2><ul><li>Each guest gets a personal message with their own invite link.</li><li>They tap <b>Yes</b> or <b>No</b>, and your Guest List updates by itself.</li><li>Reminders go only to people who haven’t answered.</li><li>You can see who has read it.</li></ul>' +
    (CLOUD.on ? AW.asked ? '<p class="ok-note" style="margin:0">Thank you! We’ll email you when it’s ready.</p>' : '<button class="btn pri" data-tell>Tell me when it’s ready</button>' : '') +
    '<p class="note" style="margin:16px 0 0">Until then, <b>Send one by one</b> in the Guest List opens WhatsApp with each message ready.</p><button class="btn ghost sm" data-gl style="margin-top:8px">Open the Guest List</button></div><div class="awsoon-p" aria-hidden="true">' + waBubble(AW_DEMO.text, AW_DEMO.btns) + '</div></div>');
  const t = $('[data-tell]', c); if (t) t.onclick = async () => { t.disabled = true; try { await api('/planners/' + CLOUD.id + '/wa', { method: 'POST', body: { op: 'interest' } }); AW.asked = true; renderAll(); } catch (e) { t.disabled = false; toast(e.message); } };
  $('[data-gl]', c).onclick = () => go('guests');
  return c;
}

async function awDo(body, ok) { try { const r = await api('/planners/' + CLOUD.id + '/wa', { method: 'POST', body }); if (ok) toast(typeof ok === 'function' ? ok(r) : ok); awLoad(true); return r; } catch (e) { if (e.status === 402 && e.data && e.data.reason === 'credits') awBuy(e.message); else if (e.status === 402) upgradeModal(e.message); else toast(e.message); return null; } }
function awLive() {
  const t = AW.totals, out = [];
  if (AW.testing) out.push(el('<div class="banner"><span><b>Testing.</b> Only this planner can see this page. Everyone else sees “Coming soon”.</span></div>'));
  const st = el('<div class="grid g4" style="margin-bottom:14px">' + kpi('Credits left', AW.credits, 'one per message', 'm') + kpi('Sent', t.sent, t.read + ' read' + (t.waiting ? ' · ' + t.waiting + ' waiting' : ''), 't') + kpi('Said yes', t.yes, 'by tapping a button', 't') + kpi('Said no', t.no, t.failed ? t.failed + ' couldn’t be delivered' : '', 'c') + '</div>'); out.push(st);
  const bar = el('<div class="bar"><button class="btn" data-buy>Get credits</button>' + (t.waiting && !RO() ? '<button class="btn ghost" data-stop>Stop the ' + t.waiting + ' waiting</button>' : '') + '<span class="note">Messages go out between 9 am and 8 pm.' + (AW.hours ? '' : ' It’s outside those hours now, so they’ll wait till morning.') + '</span></div>');
  $('[data-buy]', bar).onclick = () => awBuy(); if ($('[data-stop]', bar)) $('[data-stop]', bar).onclick = async () => { if (await ask('Stop the waiting messages?', 'They won’t be sent, and you get their credits back.', 'Stop them')) awDo({ op: 'cancel' }, r => r.cancelled + ' stopped. Credits returned'); };
  out.push(bar);
  const list = el('<ol class="sglist"></ol>');
  AW.preview.forEach(p => {
    const r = AW.ready.find(x => x.k === p.k) || { n: 0, missing: '' };
    const li = el('<li><div class="sgb"><b>' + esc(p.label) + '</b><small>' + esc(p.hint) + '</small>' + (r.missing ? '<small class="sgw">' + esc(r.missing) + '</small>' : '') + '</div><span class="sgx">' + pill(r.n + ' guest' + (r.n === 1 ? '' : 's'), r.n ? 'info' : '') + '<button class="btn sm pri" data-go1' + (!r.n || r.missing || RO() ? ' disabled' : '') + '>Send</button></span></li>');
    $('[data-go1]', li).onclick = () => awSendModal(p, r); list.appendChild(li);
  });
  out.push(list);
  if (AW.recent.length) {
    const ST = { queued: ['Waiting', ''], sending: ['Sending', ''], sent: ['Sent', 'info'], delivered: ['Delivered', 'info'], read: ['Read', 'ok'], failed: ['Not delivered', 'bad'], cancelled: ['Stopped', ''] };
    out.push(el('<div class="card" style="margin-top:14px"><h3>Latest messages</h3><ul class="plist2">' + AW.recent.map(x => '<li><span><b>' + esc(x.name) + '</b><small>' + esc(x.kind) + ' · ' + esc(fdt(x.at)) + (x.error ? ' · ' + esc(x.error) : '') + '</small></span>' + (x.answer ? pill(x.answer === 'yes' ? 'Coming' : 'Not coming', x.answer === 'yes' ? 'ok' : 'bad') : pill((ST[x.status] || [x.status])[0], (ST[x.status] || [])[1])) + '</li>').join('') + '</ul></div>'));
  }
  return out;
}
function awSendModal(p, r) {
  const m = modal('<h2>' + esc(p.label) + '</h2><div class="row2"><label class="field">Language<select class="sel" data-l><option value="en">English</option><option value="hi">हिंदी</option></select></label><label class="field">Who<select class="sel" data-s><option value="">Everyone</option>' + L('Side').map(x => '<option>' + esc(x) + '</option>').join('') + '</select></label></div>' + (p.k === 'update' ? '<label class="field" style="margin-top:8px">Your update (one paragraph)<textarea class="inp" data-t maxlength="500" placeholder="e.g. The sangeet now starts at 7 pm instead of 8 pm."></textarea></label>' : '') +
    '<p class="note" style="margin:14px 0 6px">An example of what they get. The wording is approved by WhatsApp, so it can’t be changed.</p><div data-pv></div><label style="display:flex;gap:10px;margin-top:14px"><input type="checkbox" class="ck" data-k><span>We know these guests, and they’re happy to get messages about the wedding.</span></label>' +
    '<div class="bar" style="justify-content:space-between;margin-top:14px"><span class="note">Up to ' + r.n + ' message' + (r.n > 1 ? 's' : '') + '. You have ' + AW.credits + ' credits.</span><span><button class="btn" data-x>Cancel</button> <button class="btn pri" data-ok>Send now</button></span></div>');
  const l = $('[data-l]', m), pv = () => { $('[data-pv]', m).innerHTML = waBubble(p[l.value], p.buttons && p.buttons[l.value]); }; l.onchange = pv; pv();
  $('[data-x]', m).onclick = () => m.remove();
  $('[data-ok]', m).onclick = async () => {
    if (!$('[data-k]', m).checked) return toast('Tick the box to confirm you know these guests');
    const b = $('[data-ok]', m); b.disabled = true; b.textContent = 'Sending…';
    const x = await awDo({ op: 'send', kind: p.k, lang: l.value, side: $('[data-s]', m).value, text: p.k === 'update' ? $('[data-t]', m).value : '', known: true }, q => q.now ? 'Sending ' + q.queued + ' messages' : q.queued + ' messages will go out from 9 am');
    if (x) m.remove(); else { b.disabled = false; b.textContent = 'Send now'; }
  };
}
function awBuy(why) {
  const owner = CLOUD.meta.role === 'owner';
  const m = modal('<h2>Get message credits</h2><p class="note" style="margin-top:0">' + esc(why || 'One credit sends one message to one phone number. If a message can’t be delivered, you get its credit back.') + '</p><div class="grid g3">' + AW.packs.map(p => '<button class="card awpack" data-p="' + esc(p.id) + '"' + (owner ? '' : ' disabled') + '><b>' + p.credits.toLocaleString('en-IN') + '</b><span>messages</span><strong>' + inr(p.price) + '</strong></button>').join('') + '</div>' + (owner ? '' : '<p class="note">Only the planner’s owner can buy credits.</p>') + '<div class="bar" style="justify-content:flex-end;margin-top:14px"><button class="btn" data-x>Close</button></div>');
  $('[data-x]', m).onclick = () => m.remove();
  $$('[data-p]', m).forEach(b => b.onclick = async () => {
    $$('[data-p]', m).forEach(x => { x.disabled = true; });
    try {
      const o = await api('/planners/' + CLOUD.id + '/wa', { method: 'POST', body: { op: 'checkout', pack: b.dataset.p } }); let res = {};
      if (o.provider === 'razorpay') { await loadRazorpay(); res = await new Promise((ok, bad) => { let done = false; new window.Razorpay(Object.assign({}, o.clientData, { order_id: o.orderId, name: 'Pandora Templates', description: 'WhatsApp message credits', prefill: { email: CLOUD.meta.owner }, theme: { color: '#3B1F4A' }, handler: x => { done = true; ok(x); }, modal: { ondismiss: () => { if (!done) bad(new Error('Payment cancelled')); } } })).open(); }); }
      await api('/planners/' + CLOUD.id + '/wa', { method: 'POST', body: Object.assign({ op: 'verify' }, res) });
      m.remove(); toast('Credits added. Thank you!'); awLoad(true);
    } catch (e) { toast(e.message); $$('[data-p]', m).forEach(x => { x.disabled = false; }); }
  });
}
