/*
 * Asks a happy customer for a short review, inside the app (not on the landing page).
 *
 *   <script src="/pt-review.js" data-product="planner" data-app="the wedding planner" defer></script>
 *
 * - PTReview.seen()  : call when a signed-in person is using the app. After they have used it on
 *                      4 different days, the card shows once (and again at most every 30 days if they
 *                      tap "Not now"; never again after they send one or tap "Don't ask").
 * - PTReview.ask()   : show it now, for a real milestone (a 7-day streak, the 50th RSVP…), with the
 *                      same "not too often" rules.
 * - data-auto        : count today as "seen" as soon as the script loads (pages that are only for
 *                      signed-in people).
 *
 * Reviews are saved unticked in Content → Reviews: nothing reaches a page until the owner ticks it.
 */
(function () {
  if (window.PTReview) return;
  var me = document.currentScript;
  var product = (me && me.getAttribute('data-product')) || '';
  var appName = (me && me.getAttribute('data-app')) || 'the app';
  var KEY = 'pt_rv_' + product;
  // Only people signed in to the app are asked, and the review is sent with the app's own proof of that (the server
  // saves the account's email from it). Pages whose proof isn't a stored token set window.PTReviewProof.
  var TOKEN_KEYS = { planner: 'pp_token', workout: 'wk_token', hostbook: 'hb_token' };
  var ENDPOINT = (me && me.getAttribute('data-endpoint')) || '/api/reviews';
  function proof() {
    if (typeof window.PTReviewProof === 'function') { try { return window.PTReviewProof() || null; } catch (e) { return null; } }
    var t = null; try { t = TOKEN_KEYS[product] && localStorage.getItem(TOKEN_KEYS[product]); } catch (e) { /* private mode */ }
    return t ? { authorization: 'Bearer ' + t } : null;
  }
  var DAYS_BEFORE_ASK = 4, SNOOZE_DAYS = 30;

  function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function write(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* private mode */ } }
  function today() { return new Date().toISOString().slice(0, 10); }
  function canAsk(st) {
    if (!product || st.done || st.never || !proof()) return false;
    if (st.snoozed && Date.now() - st.snoozed < SNOOZE_DAYS * 864e5) return false;
    return true;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var CSS = '.ptrv{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;width:min(420px,calc(100vw - 24px));background:#fff;color:#2b1a35;border-radius:18px;box-shadow:0 18px 50px rgba(30,10,40,.28);padding:18px 18px 16px;font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '.ptrv h2{font-size:17px;margin:0 28px 4px 0;line-height:1.3}.ptrv p{margin:0 0 10px;color:#5c4c66;font-size:14px}' +
    '.ptrv .x{position:absolute;right:10px;top:8px;border:0;background:none;font-size:22px;line-height:1;color:#8a7a94;cursor:pointer;padding:4px}' +
    '.ptrv .st{display:flex;gap:4px;margin:2px 0 10px}.ptrv .st button{border:0;background:none;font-size:30px;line-height:1;cursor:pointer;color:#d9cfe0;padding:0 2px}.ptrv .st button.on{color:#F2A93B}' +
    '.ptrv textarea,.ptrv input[type=text],.ptrv input[type=email]{width:100%;box-sizing:border-box;border:1px solid #e3d9ea;border-radius:10px;padding:9px 11px;font:inherit;margin:0 0 8px;color:inherit;background:#fff}' +
    '.ptrv textarea{min-height:74px;resize:vertical}.ptrv .row{display:flex;gap:8px}.ptrv .row input{flex:1}' +
    '.ptrv label.ck{display:flex;gap:8px;align-items:flex-start;font-size:13px;color:#5c4c66;margin:2px 0 12px}.ptrv label.ck input{margin-top:3px}' +
    '.ptrv .go{width:100%;border:0;border-radius:999px;padding:11px 16px;font:600 15px/1 inherit;background:#3B1F4A;color:#fff;cursor:pointer}.ptrv .go:disabled{opacity:.6}' +
    '.ptrv .nv{display:flex;justify-content:space-between;margin-top:8px}.ptrv .nv button{border:0;background:none;color:#8a7a94;font-size:13px;cursor:pointer;padding:4px}' +
    '.ptrv .err{color:#b3261e;font-size:13px;margin:0 0 8px}.ptrv .hp{position:absolute;left:-9999px}';

  var open = false;
  function show() {
    if (open || !document.body) return;
    open = true;
    var st = read(); st.asked = Date.now(); write(st);
    if (!document.getElementById('ptrv-css')) { var s = document.createElement('style'); s.id = 'ptrv-css'; s.textContent = CSS; document.head.appendChild(s); }
    var box = document.createElement('div');
    box.className = 'ptrv'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Leave a review');
    box.innerHTML = '<button class="x" type="button" aria-label="Close">×</button>' +
      '<h2>Enjoying ' + esc(appName) + '?</h2><p>A line or two from you helps other families and teams decide. It takes a minute.</p>' +
      '<div class="st" role="radiogroup" aria-label="Stars">' + [1, 2, 3, 4, 5].map(function (n) { return '<button type="button" role="radio" aria-checked="false" aria-label="' + n + ' star' + (n > 1 ? 's' : '') + '" data-n="' + n + '">★</button>'; }).join('') + '</div>' +
      '<form hidden><textarea name="quote" maxlength="400" placeholder="What did it help you with?" required></textarea>' +
      '<div class="row"><input type="text" name="name" maxlength="60" placeholder="First name" required><input type="text" name="detail" maxlength="80" placeholder="e.g. Bride · Jaipur"></div>' +
      '<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<label class="ck"><input type="checkbox" name="consent"> You can show my words and first name on your website</label>' +
      '<p class="err" hidden></p><button class="go" type="submit">Send</button></form>' +
      '<div class="nv"><button type="button" data-later>Not now</button><button type="button" data-never>Don’t ask again</button></div>';
    document.body.appendChild(box);
    var rating = 0, form = box.querySelector('form'), el = form.elements, err = box.querySelector('.err');
    function close(update) { var o = read(); update(o); write(o); box.remove(); open = false; }
    box.querySelector('.x').onclick = box.querySelector('[data-later]').onclick = function () { close(function (o) { o.snoozed = Date.now(); }); };
    box.querySelector('[data-never]').onclick = function () { close(function (o) { o.never = true; }); };
    Array.prototype.forEach.call(box.querySelectorAll('.st button'), function (b) {
      b.onclick = function () {
        rating = +b.getAttribute('data-n');
        Array.prototype.forEach.call(box.querySelectorAll('.st button'), function (x) { var on = +x.getAttribute('data-n') <= rating; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(+x.getAttribute('data-n') === rating)); });
        form.hidden = false;
        el.quote.placeholder = rating >= 4 ? 'What did it help you with?' : 'What should we fix or add? We read every one.';
        el.consent.parentNode.hidden = rating < 4;
        el.quote.focus();
      };
    });
    form.onsubmit = function (e) {
      e.preventDefault();
      var btn = form.querySelector('.go'); btn.disabled = true; err.hidden = true;
      var headers = { 'Content-Type': 'application/json' }, p = proof() || {};
      for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) headers[k] = p[k];
      fetch(ENDPOINT, {
        method: 'POST', headers: headers, credentials: 'same-origin',
        body: JSON.stringify({ product: product, rating: rating, quote: el.quote.value, name: el.namedItem('name').value, detail: el.detail.value, consent: rating >= 4 && el.consent.checked, website: el.website.value })
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (res) {
        if (!res.ok && !(res.j && res.j.ok)) { err.textContent = (res.j && res.j.error) || 'Could not send it. Please try again.'; err.hidden = false; btn.disabled = false; return; }
        var o = read(); o.done = true; write(o);
        box.innerHTML = '<h2>Thank you!</h2><p>' + (rating >= 4 ? 'That means a lot to us.' : 'We read every one, and we’ll work on it.') + '</p>';
        setTimeout(function () { box.remove(); open = false; }, 2600);
      }).catch(function () { err.textContent = 'No connection. Please try again.'; err.hidden = false; btn.disabled = false; });
    };
  }

  window.PTReview = {
    seen: function () {
      var st = read(), d = today();
      st.days = (st.days || []).filter(function (x) { return x !== d; }).concat(d).slice(-10);
      write(st);
      if (canAsk(st) && st.days.length >= DAYS_BEFORE_ASK && (!st.asked || Date.now() - st.asked > SNOOZE_DAYS * 864e5)) setTimeout(show, 4000);
    },
    ask: function () { var st = read(); if (canAsk(st) && (!st.asked || Date.now() - st.asked > 3 * 864e5)) setTimeout(show, 1200); },
  };
  if (me && me.hasAttribute('data-auto')) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.PTReview.seen); else window.PTReview.seen();
  }
})();
