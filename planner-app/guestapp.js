/* ---------- Guest App page: the wedding app each family opens from WhatsApp (/w/<invite link>/<family key>) ----------
 * Families get their own schedule, stay, a disposable camera, chat and games (bingo, a couple quiz, live polls,
 * a scavenger hunt, song requests, joota chupai, a family leaderboard), with no download. The couple switches it on
 * here, picks what guests see, runs the games live, posts announcements, lets people in, and looks after chat and photos.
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

const GA_FEATS = { letter: ['💌', 'Personal letter', 'A letter to each family, with their name'], chat: ['💬', 'Guest chat', 'Everyone, bride’s side and groom’s side'], stay: ['🏨', 'Stay & pickup', 'Each family’s hotel, room and pickup from your Stay & Transport pages'], camera: ['📸', 'Disposable camera', 'A few shots per guest per function, saved to your photo gallery'], gallery: ['🖼️', 'Guest gallery', 'Everyone’s camera photos in one place'], games: ['🏆', 'Wedding games', 'Bingo, couple quiz, live polls, scavenger hunt, song requests, joota chupai and a family leaderboard'] };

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

/**
 * Keeps what is typed in a card but not saved yet. The page is drawn again whenever guests chat, vote or play,
 * which used to put the saved values back over a half-written letter or quiz.
 */
const GA_KEEP = new Map();
function gaKeep(c, name) {
  const boxes = $$('input,textarea,select', c), id = CLOUD.id + ':' + name, kept = GA_KEEP.get(id);
  const val = x => x.type === 'checkbox' ? x.checked : x.value;
  if (kept && kept.length === boxes.length) boxes.forEach((x, i) => {
    if (kept[i] === undefined) return;
    if (x.type === 'checkbox') x.checked = kept[i]; else x.value = kept[i];
    const d = x.closest('details'); if (d) d.open = true;
  });
  const save = e => {
    const i = boxes.indexOf(e.target); if (i < 0 || e.target.dataset.pack !== undefined) return;
    let k = GA_KEEP.get(id); if (!k || k.length !== boxes.length) { k = boxes.map(() => undefined); GA_KEEP.set(id, k); }
    k[i] = val(e.target);
  };
  c.addEventListener('input', save); c.addEventListener('change', save);
  return c;
}
const gaSaved = name => GA_KEEP.set(CLOUD.id + ':' + name, null);

/** The WhatsApp message that sends a link: it only names the parts this wedding's guests really get. */
const gaPitch = A => {
  const has = k => A.features.includes(k), more = [].concat(has('stay') ? 'your stay' : [], has('chat') ? 'a chat with everyone' : [], has('games') ? 'wedding bingo, polls and a quiz about us' : [], has('camera') ? 'a disposable camera for the functions' : []);
  return 'your functions, venues and directions' + (more.length ? ', plus ' + (more.length > 1 ? more.slice(0, -1).join(', ') + ' and ' + more[more.length - 1] : more[0]) : '');
};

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
      '<li>🗓️ Their functions only, with venue, dress code, directions and calendar reminders</li><li>💌 A letter from you, with their name</li><li>🏨 Their hotel, room and pickup</li><li>📸 A disposable camera: a few shots per guest per function, saved to your photo gallery</li><li>💬 Chat, 💌 a blessings wall and ❤️ reactions</li><li>🏆 Games: bingo, a quiz about you two, live polls, a scavenger hunt, song requests, joota chupai, and bride’s side vs groom’s side</li><li>📺 A venue screen with live photos and scores</li></ul>' +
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
    '<p class="note">Each family’s link is below. In WhatsApp messages (Contacts → Messages), <code>{app}</code> adds the family’s guest app link. People without a link can ask to join at ' + esc(A.url.replace(/^https?:\/\//, '')) + '.</p>' +
    (can && A.plan === 'free' && !A.trialUsed ? '<div class="banner" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="flex:1">🎁 Try everything free for ' + (A.trialHours || 48) + ' hours: the camera, gallery, games and chat, with your real guests.</span><button class="btn sm pri" data-trial>Start free trial</button></div>' : '') + '</div>');
  const tr = status.querySelector('[data-trial]'); if (tr) tr.onclick = () => { if (confirm('Start your one free ' + (A.trialHours || 48) + '-hour trial of everything now?')) gaDo({ op: 'trial' }, '🎁 Your trial is on. Guests see everything for ' + (A.trialHours || 48) + ' hours.'); };
  out.push(status);
  if (can) out.push(gaSettingsCard(A));
  if (A.features.includes('games')) out.push(gaLiveCard(A, can));
  if (can && (A.features.includes('gallery') || A.features.includes('games'))) out.push(gaScreenCard(A));
  if (can && A.features.includes('games') && (A.stamps || []).length) out.push(gaHuntCard(A));
  out.push(gaNewsCard(A, can));
  if (can) out.push(gaJoinsCard(A));
  if (can) out.push(gaLinksCard(A));
  if (A.features.includes('chat')) out.push(gaChatCard(A, can));
  if (A.features.includes('chat')) out.push(gaBlessCard(A, can));
  if (A.features.includes('games') && s.songs) out.push(gaSongsCard(A, can));
  if (A.features.includes('camera')) out.push(gaPhotosCard(A, can));
  out.push(gaPlansCard());
  return out;
};

function gaPlansCard() {
  const cfg = GA.cfg || { plans: [] }, cur = GA.app ? GA.app.plan : '', owner = CLOUD.meta.role === 'owner';
  // A paid plan can only move up, for the difference; on the free trial every plan is still for sale.
  const paid = Boolean(GA.app && GA.app.paid), rank = id => cfg.plans.findIndex(p => p.planId === id), have = cfg.plans[rank(cur)];
  const mine = p => p.planId === cur && (paid || !p.price), under = p => paid && rank(p.planId) < rank(cur);
  const label = p => paid && have ? 'Upgrade for ' + inr(Math.max(1, p.price - have.price)) : 'Choose ' + p.name;
  const c = el('<div class="card"><h3>Guest app plans</h3>' + (cfg.banner ? '<div class="banner">' + esc(cfg.banner) + '</div>' : '') + '<div class="plans">' + cfg.plans.map(p =>
    '<div class="plan' + (p.badge ? ' hot' : '') + '">' + (p.badge ? '<span class="pb">' + esc(p.badge) + '</span>' : '') + '<h3>' + esc(p.name) + '</h3><div class="pp">' + (p.price ? (p.contactOnly ? 'from ' : '') + inr(p.price) : 'Free') + '</div><div class="note">' + esc(p.tagline || '') + '</div><ul>' + p.features.map(x => '<li>' + esc(x.text) + '</li>').join('') + '</ul>' +
    (mine(p) ? '<p class="note"><b>Your plan</b></p>' : under(p) ? '' : p.price && cfg.salesOn && owner && !p.contactOnly && GA.app ? '<button class="btn pri wide keep" data-gabuy="' + esc(p.planId) + '">' + esc(label(p)) + '</button>' : p.price ? '<p class="note">' + (cfg.salesOn && !p.contactOnly ? (GA.app ? 'Only the owner can buy a plan.' : 'Switch the app on first.') : 'Message us to get this plan.') + '</p>' : '') + '</div>').join('') + '</div></div>');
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

const gaLines = v => v.split('\n').map(x => x.trim()).filter(Boolean);
/** Quiz lines: "Question | answer | *right answer | answer" (the * marks the right one). */
function gaQuizRead(v) {
  return gaLines(v).map(l => { const p = l.split('|').map(x => x.trim()); const q = p.shift(); const a = Math.max(0, p.findIndex(x => x.startsWith('*'))); return { q, o: p.map(x => x.replace(/^\*/, '').trim()).filter(Boolean), a }; }).filter(x => x.q && x.o.length >= 2);
}
const gaQuizText = qz => (qz || []).map(q => [q.q].concat(q.o.map((o, i) => (i === q.a ? '*' : '') + o)).join(' | ')).join('\n');

/** The games part of "What guests see": board, swaps, prizes, quiz, photo challenges, hunt, chat extras. */
function gaGamesFields(A) {
  const s = A.settings, ev = A.events || [];
  const sub = t => '<h4 style="margin:18px 0 6px">' + t + '</h4>';
  const chk = (k, on, t) => '<label class="chk" style="display:flex;gap:8px;margin:6px 0"><input type="checkbox" data-' + k + (on ? ' checked' : '') + '><span>' + t + '</span></label>';
  return sub('🏆 Games') +
    '<label class="field">Fill from a ready-made pack <select class="inp" data-pack><option value="">Choose a tradition…</option>' + (GA.packs || []).map(p => '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>').join('') + '</select></label>' +
    '<div class="row2"><label class="field">Bingo board<select class="inp" data-size>' + [3, 4, 5].map(n => '<option value="' + n + '"' + (s.bingoSize === n ? ' selected' : '') + '>' + n + ' × ' + n + '</option>').join('') + '</select></label>' +
    '<label class="field">Minutes between square swaps <span class="note">(0 = no swapping)</span><input class="inp" type="number" min="0" max="120" data-swap value="' + s.swapMins + '"></label></div>' +
    chk('free', s.bingoFree, 'A free square in the middle <span class="note">(3 × 3 and 5 × 5)</span>') +
    '<label class="field">Bingo squares, one per line <span class="note">(each guest gets their own shuffled board; guests can swap a square they can’t do for a new one)</span><textarea class="inp" rows="6" data-bingo>' + esc(s.bingo.join('\n')) + '</textarea></label>' +
    (ev.length ? '<details style="margin:0 0 10px"><summary class="note">Different squares for a function (optional)</summary>' + ev.map(e => '<label class="field">' + esc(e.n) + '<textarea class="inp" rows="3" data-bfn="' + esc(e.id) + '" placeholder="Leave empty to use the squares above">' + esc(((s.bingoFn || {})[e.id] || []).join('\n')) + '</textarea></label>').join('') + '</details>' : '') +
    '<label class="field">Quiz about you two, one question per line <span class="note">Question | answer | *right answer | answer (the * marks the right one)</span><textarea class="inp" rows="5" data-quiz placeholder="Where did we first meet? | College | *A friend’s wedding | Office">' + esc(gaQuizText(s.quiz)) + '</textarea></label>' +
    '<label class="field">Scavenger hunt stamps, one per line <span class="note">(you get a QR code for each to stick up at the venue)</span><textarea class="inp" rows="3" data-hunt placeholder="Mehndi corner&#10;Dessert counter&#10;Photo booth">' + esc((s.hunt || []).join('\n')) + '</textarea></label>' +
    '<div class="row2"><label class="field">🎁 Bingo prize<input class="inp" maxlength="120" data-pz="bingo" value="' + esc(s.prizes.bingo) + '" placeholder="First line wins a dance with the bride"></label><label class="field">🎁 Quiz prize<input class="inp" maxlength="120" data-pz="quiz" value="' + esc(s.prizes.quiz) + '"></label></div>' +
    '<label class="field">🎁 Prize for the top family<input class="inp" maxlength="120" data-pz="overall" value="' + esc(s.prizes.overall) + '" placeholder="The winning family cuts the cake with us"></label>' +
    chk('songs', s.songs, '🎶 Song requests for the sangeet (guests add and upvote)') +
    chk('joota', s.joota, '👟 Joota chupai: guests bid for the groom’s shoes') +
    sub('📸 Photo challenges') +
    '<label class="field">For every function<input class="inp" maxlength="100" data-prompt value="' + esc(s.prompt) + '" placeholder="Your best candid of the couple"></label>' +
    (ev.length ? '<details style="margin:0 0 10px"><summary class="note">A challenge per function (optional)</summary>' + ev.map(e => '<label class="field">' + esc(e.n) + '<input class="inp" maxlength="100" data-pfn="' + esc(e.id) + '" value="' + esc((s.prompts || {})[e.id] || '') + '"></label>').join('') + '</details>' : '') +
    sub('💬 Chat & blessings') +
    '<label class="field">Question of the day <span class="note">(pinned at the top of the chat)</span><input class="inp" maxlength="200" data-qotd value="' + esc(s.qotd) + '" placeholder="What’s your favourite memory with the couple?"></label>' +
    '<label class="field">Blessings wall<select class="inp" data-bless><option value="after"' + (s.blessings !== 'now' ? ' selected' : '') + '>Guests see the blessings after the wedding (you see them now)</option><option value="now"' + (s.blessings === 'now' ? ' selected' : '') + '>Everyone sees them right away</option></select></label>' +
    chk('recap', s.recap, '✨ Show the wedding recap now <span class="note">(it opens by itself 6 hours after the last function)</span>');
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
    gaGamesFields(A) +
    '<button class="btn pri" data-save>Save</button></div>');
  const fill = c.querySelector('[data-pack]');
  if (fill) fill.onchange = () => {
    const pk = (GA.packs || []).find(x => x.id === fill.value); fill.value = ''; if (!pk) return;
    if (!confirm('Fill bingo squares and the quiz from the “' + pk.name + '” pack? It replaces what is in those boxes now (nothing is saved until you press Save).')) return;
    c.querySelector('[data-bingo]').value = pk.bingo.join('\n');
    c.querySelector('[data-quiz]').value = pk.quiz.map(q => q + ' | *The right answer | Another answer | Another answer').join('\n');
    ['[data-bingo]', '[data-quiz]'].forEach(q => c.querySelector(q).dispatchEvent(new Event('input', { bubbles: true })));
    toast('Filled. Edit the quiz answers, then Save.');
  };
  c.querySelector('[data-save]').onclick = () => gaDo({ op: 'settings', settings: {
    on: c.querySelector('[data-on]').checked,
    off: Object.keys(GA_FEATS).filter(k => { const x = c.querySelector('[data-feat="' + k + '"]'); return x && !x.disabled && !x.checked; }),
    letter: c.querySelector('[data-letter]').value, shots: Number(c.querySelector('[data-shots]').value),
    review: c.querySelector('[data-review]').checked, camAlways: c.querySelector('[data-always]').checked, joins: c.querySelector('[data-joins]').checked,
    bingo: gaLines(c.querySelector('[data-bingo]').value),
    bingoSize: Number(c.querySelector('[data-size]').value), bingoFree: c.querySelector('[data-free]').checked, swapMins: Number(c.querySelector('[data-swap]').value),
    bingoFn: Object.fromEntries($$('[data-bfn]', c).map(x => [x.dataset.bfn, gaLines(x.value)]).filter(x => x[1].length)),
    prizes: { bingo: c.querySelector('[data-pz="bingo"]').value, quiz: c.querySelector('[data-pz="quiz"]').value, overall: c.querySelector('[data-pz="overall"]').value },
    quiz: gaQuizRead(c.querySelector('[data-quiz]').value),
    prompt: c.querySelector('[data-prompt]').value,
    prompts: Object.fromEntries($$('[data-pfn]', c).map(x => [x.dataset.pfn, x.value.trim()]).filter(x => x[1])),
    hunt: gaLines(c.querySelector('[data-hunt]').value),
    qotd: c.querySelector('[data-qotd]').value,
    blessings: c.querySelector('[data-bless]').value,
    songs: c.querySelector('[data-songs]').checked, joota: c.querySelector('[data-joota]').checked, recap: c.querySelector('[data-recap]').checked
  } }, 'Saved. Guests see it in a few seconds.').then(r => { if (r) { gaSaved('settings'); requestRender(); } });
  return gaKeep(c, 'settings');
}

/** Running the games live: polls and predictions, the leaderboard, joota chupai. */
function gaLiveCard(A, can) {
  const sc = A.scores || { board: [], sides: { bride: 0, groom: 0 }, players: 0 }, P = A.polls || [], J = A.joota;
  const pollRow = p => '<div style="padding:10px 0;border-top:1px solid var(--line,#eee)' + (p.status === 'hidden' ? ';opacity:.5' : '') + '"><b>' + (p.type === 'guess' ? '🔮 ' : '🗳️ ') + esc(p.q) + '</b> ' + (p.closed ? pill('Closed') : pill('Live', 'ok')) + ' <span class="note">' + p.total + ' ' + (p.total === 1 ? 'answer' : 'answers') + '</span>' +
    (p.type === 'poll' ? '<div class="note">' + p.o.map((o, i) => esc(o) + ': <b>' + p.counts[i] + '</b>').join(' · ') + '</div>' : '<div class="note">' + (p.answer != null ? 'Answer ' + esc(String(p.answer)) + ' · closest: ' + esc(p.winners.join(', ') || 'nobody') : p.guesses.slice(-8).map(g => esc(g.name) + ': ' + esc(g.g)).join(' · ')) + '</div>') +
    (can ? '<div class="bar" style="margin-top:6px;gap:6px">' + (p.closed ? '<button class="btn sm" data-pop="' + p.id + '">Reopen</button>' : '<button class="btn sm" data-pcl="' + p.id + '">Close</button>') + (p.type === 'guess' && p.answer == null ? ' <button class="btn sm pri" data-pans="' + p.id + '">Reveal answer</button>' : '') + ' <button class="btn sm" data-tog="' + p.id + '" data-st="' + p.status + '">' + (p.status === 'hidden' ? 'Show' : 'Hide') + '</button></div>' : '') + '</div>';
  const c = el('<div class="card"><h3>🎮 Live games <small>' + sc.players + ' ' + (sc.players === 1 ? 'family' : 'families') + ' playing</small></h3>' +
    ((sc.sides.bride || sc.sides.groom) ? '<p>⚔️ Bride’s side <b>' + sc.sides.bride + '</b> · Groom’s side <b>' + sc.sides.groom + '</b></p>' : '') +
    (sc.board.length ? '<ol style="margin:6px 0 10px;padding-left:22px">' + sc.board.slice(0, 10).map(x => '<li><b>' + esc(x.name) + '</b> ' + x.pts + ' pts <span class="note">' + esc(x.title) + '</span></li>').join('') + '</ol>' : '<p class="note">Nobody has played yet. Scores show here as families play.</p>') +
    (can && sc.board.length ? '<button class="btn sm" data-win>📣 Announce the leaderboard</button>' : '') +
    (can ? '<h4 style="margin:16px 0 6px">Start a poll</h4><div class="row2"><label class="field">Question<input class="inp" maxlength="200" data-pq placeholder="Who will cry first at the vidaai?"></label><label class="field">Type<select class="inp" data-pt><option value="poll">Poll: guests pick an answer</option><option value="guess">Prediction: guests guess a number or time</option></select></label></div>' +
      '<label class="field" data-pow>Answers, one per line<textarea class="inp" rows="3" data-po placeholder="Bride&#10;Groom&#10;Bride’s mother"></textarea></label>' +
      '<div class="bar" style="gap:6px;flex-wrap:wrap"><button class="btn pri" data-pgo>Start poll</button>' + (GA.packs || []).flatMap(pk => pk.polls.map(x => ({ x, pk }))).slice(0, 6).map((y, i) => ' <button class="btn sm" data-pidea="' + i + '">💡 ' + esc(y.x.q.slice(0, 32)) + '</button>').join('') + '</div>' : '') +
    (P.length ? '<h4 style="margin:16px 0 0">Polls</h4>' + P.map(pollRow).join('') : '') +
    (J ? '<h4 style="margin:16px 0 6px">👟 Joota chupai</h4><p>Bride’s side asks <b>' + inr(J.bride) + '</b> · Groom’s side offers <b>' + inr(J.groom) + '</b> (' + J.n + ' bids)' + (J.deal ? ' · ' + pill('Deal: ' + inr(J.deal), 'ok') : '') + '</p>' +
      (can ? '<div class="bar" style="gap:6px"><input class="inp" type="number" min="0" data-deal style="max-width:160px" placeholder="Agreed ₹" value="' + (J.deal || '') + '"><button class="btn sm pri" data-dealgo>' + (J.deal ? 'Change deal' : 'Seal the deal') + '</button></div>' : '') : '') + '</div>');
  const ideas = (GA.packs || []).flatMap(pk => pk.polls);
  const type = c.querySelector('[data-pt]'); if (type) type.onchange = () => { c.querySelector('[data-pow]').style.display = type.value === 'guess' ? 'none' : ''; };
  $$('[data-pidea]', c).forEach(b => b.onclick = () => { const x = ideas[+b.dataset.pidea]; c.querySelector('[data-pq]').value = x.q; c.querySelector('[data-po]').value = x.o.join('\n'); type.value = 'poll'; type.onchange(); });
  const go = c.querySelector('[data-pgo]'); if (go) go.onclick = () => gaDo({ op: 'poll', q: c.querySelector('[data-pq]').value, type: type.value, o: gaLines(c.querySelector('[data-po]').value) }, 'The poll is live on every guest’s app');
  $$('[data-pcl]', c).forEach(b => b.onclick = () => gaDo({ op: 'pollClose', id: b.dataset.pcl }, 'Closed'));
  $$('[data-pop]', c).forEach(b => b.onclick = () => gaDo({ op: 'pollOpen', id: b.dataset.pop }, 'Reopened'));
  $$('[data-pans]', c).forEach(b => b.onclick = () => { const a = prompt('The real answer (a number, or a time like 7:45 pm):'); if (a) gaDo({ op: 'pollAnswer', id: b.dataset.pans, answer: a }, 'Revealed. The closest guess wins 10 points.'); });
  $$('[data-tog]', c).forEach(x => x.onclick = () => gaDo({ op: x.dataset.st === 'hidden' ? 'show' : 'hide', id: x.dataset.tog }));
  const win = c.querySelector('[data-win]'); if (win) win.onclick = () => gaDo({ op: 'winners' }, 'Posted to every guest');
  const deal = c.querySelector('[data-dealgo]'); if (deal) deal.onclick = () => gaDo({ op: 'settings', settings: { jootaDeal: Number(c.querySelector('[data-deal]').value) || 0 } }, '🤝 Saved');
  return c;
}

function gaScreenCard(A) {
  const c = el('<div class="card"><h3>📺 Venue screen</h3><p class="note">Open this link on a TV or projector at the venue (tap it once for full screen). It cycles through guests’ photos, the leaderboard, the live poll, blessings and song requests. Keep it private: anyone with it sees the photos.</p><div class="bar" style="gap:6px"><a class="btn sm pri" target="_blank" rel="noopener" href="' + esc(A.screen) + '">Open the screen</a> <button class="btn sm" data-cp>Copy link</button></div></div>');
  c.querySelector('[data-cp]').onclick = () => gaCopy(A.screen);
  return c;
}

/** QR codes for the scavenger hunt, to print and stick up at the venue. */
function gaHuntCard(A) {
  const st = A.stamps || [];
  const c = el('<div class="card"><h3>🗺️ Scavenger hunt QR codes</h3><p class="note">Print these and stick them around the venue. Guests scan them with their phone camera to collect stamps (3 points each).</p><div data-qrs style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px">' + st.map((x, i) => '<div style="text-align:center"><div data-q="' + i + '">…</div><b>' + esc(x.name) + '</b></div>').join('') + '</div><div class="bar" style="margin-top:10px"><button class="btn sm pri" data-print>🖨️ Print</button></div></div>');
  loadQr().then(() => st.forEach((x, i) => { const q = qrcode(0, 'M'); q.addData(x.link); q.make(); c.querySelector('[data-q="' + i + '"]').innerHTML = q.createSvgTag(4, 8); })).catch(() => { c.querySelector('[data-qrs]').textContent = 'Couldn’t draw the codes. Please try again.'; });
  c.querySelector('[data-print]').onclick = () => {
    const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to print');
    w.document.write('<!doctype html><title>Scavenger hunt</title><style>body{font-family:sans-serif;display:grid;grid-template-columns:1fr 1fr;gap:24px;padding:24px}div{text-align:center;border:2px dashed #c99a3b;border-radius:16px;padding:16px;break-inside:avoid}svg{width:220px;height:220px}h2{margin:8px 0 0}</style>' +
      st.map((x, i) => '<div>' + c.querySelector('[data-q="' + i + '"]').innerHTML + '<h2>🗺️ ' + esc(x.name) + '</h2><p>Scan to collect this stamp</p></div>').join(''));
    w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  };
  return c;
}

function gaBlessCard(A, can) {
  const B = A.blessings || [];
  const c = el('<div class="card"><h3>💌 Blessings wall <small>' + B.length + '</small></h3><p class="note">' + (A.settings.blessings === 'now' ? 'Guests see these right away.' : 'Only you see these until the wedding is over; then they show for everyone, and in the recap.') + '</p>' +
    (B.length ? B.map(p => '<div style="display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-top:1px solid var(--line,#eee)"><div style="flex:1;white-space:pre-wrap' + (p.status === 'hidden' ? ';opacity:.5' : '') + '">' + esc(p.text) + '<div class="note">— ' + esc(p.name) + ' · ' + esc(ago(p.at)) + '</div></div>' + (can ? '<button class="btn sm" data-tog="' + p.id + '" data-st="' + p.status + '">' + (p.status === 'hidden' ? 'Show' : 'Hide') + '</button>' : '') + '</div>').join('') : '<p class="note">No blessings yet.</p>') + '</div>');
  $$('[data-tog]', c).forEach(x => x.onclick = () => gaDo({ op: x.dataset.st === 'hidden' ? 'show' : 'hide', id: x.dataset.tog }));
  return c;
}

function gaSongsCard(A, can) {
  const S = A.songs || [];
  const c = el('<div class="card"><h3>🎶 Song requests <small>' + S.length + '</small></h3><p class="note">Most-wanted first. Share this list with your DJ.</p>' +
    (S.length ? S.map(p => '<div style="display:flex;gap:10px;align-items:center;padding:6px 0;border-top:1px solid var(--line,#eee)' + (p.status === 'hidden' ? ';opacity:.5' : '') + '"><b style="min-width:42px">▲ ' + p.votes + '</b><div style="flex:1"><b>' + esc(p.text) + '</b> <span class="note">' + esc(p.name) + '</span></div>' + (can ? '<button class="btn sm" data-tog="' + p.id + '" data-st="' + p.status + '">' + (p.status === 'hidden' ? 'Show' : 'Hide') + '</button>' : '') + '</div>').join('') + '<div class="bar" style="margin-top:8px"><button class="btn sm" data-dj>Copy list for the DJ</button></div>' : '<p class="note">No requests yet.</p>') + '</div>');
  $$('[data-tog]', c).forEach(x => x.onclick = () => gaDo({ op: x.dataset.st === 'hidden' ? 'show' : 'hide', id: x.dataset.tog }));
  const dj = c.querySelector('[data-dj]'); if (dj) dj.onclick = () => gaCopy(S.filter(p => p.status !== 'hidden').map((p, i) => (i + 1) + '. ' + p.text + ' (' + p.votes + ')').join('\n'));
  return c;
}

function gaNewsCard(A, can) {
  const news = A.posts.filter(p => p.kind === 'news');
  const c = el('<div class="card"><h3>📣 Announcements</h3>' + (can ? '<p class="note">Shows at the top of every guest’s app, e.g. “Baraat leaves at 6:30 from the hotel lobby”.</p><textarea class="inp" rows="3" maxlength="600" data-news placeholder="Write an announcement"></textarea><div class="bar" style="margin:8px 0 12px"><button class="btn pri" data-post>Post to all guests</button></div>' : '') +
    (news.length ? news.map(p => '<div class="hb" style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-top:1px solid var(--line,#eee)"><div style="flex:1;white-space:pre-wrap' + (p.status === 'hidden' ? ';opacity:.5' : '') + '">' + esc(p.text) + '<div class="note">' + esc(ago(p.at)) + (p.status === 'hidden' ? ' · hidden' : '') + '</div></div>' + (can ? '<button class="btn sm" data-pin="' + p.id + '" data-on="' + (p.pin ? '' : '1') + '">' + (p.pin ? 'Unpin' : '📌 Pin') + '</button> <button class="btn sm" data-tog="' + p.id + '" data-st="' + p.status + '">' + (p.status === 'hidden' ? 'Show' : 'Hide') + '</button>' : '') + '</div>').join('') : '<p class="note">No announcements yet.</p>') + '</div>');
  $$('[data-pin]', c).forEach(x => x.onclick = () => gaDo({ op: 'pin', id: x.dataset.pin, on: Boolean(x.dataset.on) }, x.dataset.on ? 'Pinned' : 'Unpinned'));
  const b = c.querySelector('[data-post]'); if (b) b.onclick = () => { const t = c.querySelector('[data-news]').value.trim(); if (!t) return toast('Write the announcement first'); b.disabled = true; gaSaved('news'); gaDo({ op: 'news', text: t }, 'Posted to every guest').then(r => { if (!r) b.disabled = false; }); };
  $$('[data-tog]', c).forEach(x => x.onclick = () => gaDo({ op: x.dataset.st === 'hidden' ? 'show' : 'hide', id: x.dataset.tog }));
  return gaKeep(c, 'news');
}

function gaJoinsCard(A) {
  const pend = A.joins.filter(j => j.status === 'pending'), ok = A.joins.filter(j => j.status === 'approved');
  if (!pend.length && !ok.length) return el('<div class="card"><h3>🙋 Join requests</h3><p class="note">Nobody has asked to join yet. People without a family link can ask at ' + esc(A.url.replace(/^https?:\/\//, '')) + '.</p></div>');
  const row = j => '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line,#eee)"><div style="flex:1;min-width:180px"><b>' + esc(j.name) + '</b> ' + (j.side ? pill(j.side === 'bride' ? 'Bride’s side' : 'Groom’s side') : '') + (j.phone ? ' <span class="note">' + esc(j.phone) + '</span>' : '') + (j.note ? '<div class="note">' + esc(j.note) + '</div>' : '') + '</div>' +
    (j.status === 'pending' ? '<button class="btn sm pri" data-ok="' + j.id + '">Let in</button><button class="btn sm" data-no="' + j.id + '">Decline</button>' : '<button class="btn sm" data-copy="' + esc(j.link) + '">Copy link</button>' + (j.phone ? ' <a class="btn sm" target="_blank" rel="noopener" href="' + esc(waHref(j.phone, 'Here is your link to our wedding app: ' + gaPitch(A) + '. No download, just open: ' + j.link)) + '">💬 WhatsApp</a>' : '')) + '</div>';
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
    links.map((l, i) => { const g = fam(l.k || l.n)[0], phone = g && g.phone; return '<tr><td>' + esc(l.n) + (l.included ? '' : ' ' + pill('Not in your plan', 'warn')) + '</td><td style="white-space:nowrap;text-align:right">' + (l.included ? '<a class="btn sm" target="_blank" rel="noopener" href="' + esc(l.link) + '">Open</a> <button class="btn sm" data-cp="' + i + '">Copy</button>' + (phone ? ' <a class="btn sm" target="_blank" rel="noopener" href="' + esc(waHref(phone, 'Namaste ' + l.n + '! 💛 Here is your family’s own wedding app: ' + gaPitch(A) + '. No download, just open: ' + l.link)) + '">💬</a>' : '') : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>');
  $$('[data-cp]', c).forEach(b => b.onclick = () => gaCopy(links[+b.dataset.cp].link));
  return c;
}

function gaChatCard(A, can) {
  const chat = A.posts.filter(p => p.kind === 'chat');
  const room = r => r === 'bride' ? 'Bride’s side' : r === 'groom' ? 'Groom’s side' : 'Everyone';
  const c = el('<div class="card"><h3>💬 Guest chat <small>latest</small></h3>' + (chat.length ? chat.slice(0, 30).map(p => '<div style="display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-top:1px solid var(--line,#eee)"><div style="flex:1' + (p.status === 'hidden' ? ';opacity:.5' : '') + '"><b>' + esc(p.name) + '</b> <span class="note">' + esc(room(p.room)) + ' · ' + esc(ago(p.at)) + (p.status === 'hidden' ? ' · hidden' : '') + '</span><div style="white-space:pre-wrap">' + esc(p.text) + '</div></div>' + (can ? '<button class="btn sm" data-pin="' + p.id + '" data-on="' + (p.pin ? '' : '1') + '">' + (p.pin ? 'Unpin' : '📌') + '</button> <button class="btn sm" data-tog="' + p.id + '" data-st="' + p.status + '">' + (p.status === 'hidden' ? 'Show' : 'Hide') + '</button>' : '') + '</div>').join('') : '<p class="note">No messages yet. Set a question of the day to get people talking.</p>') + '</div>');
  $$('[data-tog]', c).forEach(x => x.onclick = () => gaDo({ op: x.dataset.st === 'hidden' ? 'show' : 'hide', id: x.dataset.tog }));
  $$('[data-pin]', c).forEach(x => x.onclick = () => gaDo({ op: 'pin', id: x.dataset.pin, on: Boolean(x.dataset.on) }, x.dataset.on ? 'Pinned for everyone in that chat' : 'Unpinned'));
  return c;
}

function gaPhotosCard(A, can) {
  const st = s => s === 'review' ? pill('Waiting for you', 'warn') : s === 'hidden' ? pill('Hidden', 'bad') : '';
  const c = el('<div class="card"><h3>📸 Camera photos <small>latest</small></h3><p class="note">Guests’ camera photos are also saved in your Photo Gallery, in “Guests’ photos”.</p>' + (A.photos.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px">' + A.photos.map(p => '<div><img src="' + esc(p.t) + '" alt="" style="width:100%;aspect-ratio:1;object-fit:cover;border-radius:8px' + (p.status === 'hidden' ? ';opacity:.4' : '') + '"><div class="note" style="font-size:11px">' + esc(p.by) + ' ' + st(p.status) + '</div>' +
    (can ? (p.status === 'ready' ? '<button class="btn sm" data-ph="' + p.id + '" data-to="hidden">Hide</button>' : '<button class="btn sm pri" data-ph="' + p.id + '" data-to="ready">' + (p.status === 'review' ? 'Approve' : 'Show') + '</button>' + (p.status === 'review' ? ' <button class="btn sm" data-ph="' + p.id + '" data-to="hidden">Hide</button>' : '')) : '') + '</div>').join('') + '</div>' : '<p class="note">No camera photos yet.</p>') + '</div>');
  $$('[data-ph]', c).forEach(b => b.onclick = () => gaDo({ op: 'photo', id: b.dataset.ph, status: b.dataset.to }));
  return c;
}
