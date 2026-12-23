/*
 * Pandora Templates: one Meta Pixel for every app page (planner, invites, photos, workout, HostBook, Stays, CRM).
 *
 *   <script src="/pt-track.js" data-id="planner" data-name="Online Wedding Planner" data-category="weddings" defer></script>
 *
 * - The Pixel ID comes from the admin (Settings → Site settings → Tracking), so there is one place to change it.
 * - Every event carries the product (content_ids / content_name / content_category), so each product gets its own
 *   custom conversion in Events Manager, while one Pixel keeps audiences shared across products.
 * - Sent by itself: PageView + ViewContent on load, Contact when a WhatsApp link is tapped, InitiateCheckout when the
 *   Razorpay window opens and Purchase when a payment succeeds (with its value; the order id is the event id).
 * - The apps add the rest with window.ptTrack('CompleteRegistration' | 'StartTrial' | 'Lead', params). Code that may run
 *   before this script has loaded pushes to window.ptq instead: (window.ptq = window.ptq || []).push([event, params]).
 * Tracking never breaks a page: every step is wrapped, and nothing happens when no Pixel ID is set.
 *
 * Consent: the Pixel (and its Meta cookies) loads only after the visitor taps "Allow" on a small banner. The choice
 * is kept in localStorage ("pt_consent": "yes" | "no") for every page of the site; browsers that send Global Privacy
 * Control count as "no". Events from before the choice wait, and are dropped on "No thanks".
 * window.ptConsent.show() opens the banner again (the "Cookie choices" links); window.ptConsent.get() reads the choice.
 * The shop's pages pass the ID directly with data-pixel="…", which skips the /api/site/pixel request.
 */
(function () {
  if (window.ptTrack) return;
  var me = document.currentScript || document.querySelector('script[src*="pt-track.js"]');
  var d = (me && me.dataset) || {};
  var product = {};
  if (d.id) product.content_ids = [d.id];
  if (d.name) product.content_name = d.name;
  if (d.category) product.content_category = d.category;
  if (d.id) product.content_type = 'product';
  // Ad headline version (?v=…, see lib/adVariants.ts): every event in the visit carries it as ad_variant, so a
  // sign-up or purchase made later is still credited to the headline that brought the visitor.
  if (d.variants) {
    try {
      var list = d.variants.split(','), key = 'pt_v_' + (d.id || '');
      var v = new URLSearchParams(location.search).get('v');
      var chosen = v && list.indexOf(v) >= 0 ? v : (v ? 'main' : null);
      if (chosen) sessionStorage.setItem(key, chosen);
      product.ad_variant = chosen || sessionStorage.getItem(key) || 'main';
    } catch (e) { product.ad_variant = 'main'; }
  }

  var STANDARD = ['AddPaymentInfo', 'AddToCart', 'AddToWishlist', 'CompleteRegistration', 'Contact', 'CustomizeProduct', 'Donate', 'FindLocation',
    'InitiateCheckout', 'Lead', 'PageView', 'Purchase', 'Schedule', 'Search', 'StartTrial', 'SubmitApplication', 'Subscribe', 'ViewContent'];
  var queue = [];
  var ready = false;
  var off = false;

  function send(ev, params, eventId) {
    try {
      var p = Object.assign({}, product, params || {});
      var opts = eventId ? { eventID: String(eventId) } : undefined;
      window.fbq(STANDARD.indexOf(ev) >= 0 ? 'track' : 'trackCustom', ev, p, opts);
    } catch (e) { /* never break the page */ }
  }

  /** Public: window.ptTrack('StartTrial', { value: 0, currency: 'INR' }, 'optional-event-id') */
  window.ptTrack = function (ev, params, eventId) {
    if (off || !ev) return;
    if (ready) send(ev, params, eventId); else queue.push([ev, params, eventId]);
  };
  window.ptTrack.product = product;
  // Calls made before this script loaded (apps push [event, params, eventId] to window.ptq).
  var early = window.ptq;
  window.ptq = { push: function (a) { window.ptTrack(a[0], a[1], a[2]); } };
  if (Array.isArray(early)) early.forEach(function (a) { window.ptTrack(a[0], a[1], a[2]); });

  // ---- Consent ----
  var CONSENT = 'pt_consent';
  function readConsent() {
    try { var c = localStorage.getItem(CONSENT); if (c === 'yes' || c === 'no') return c; } catch (e) { /* private mode */ }
    return navigator.globalPrivacyControl === true ? 'no' : null;
  }
  var known = ''; // the Pixel ID, once known
  var banner = null;
  function answer(c) {
    var before = readConsent();
    try { localStorage.setItem(CONSENT, c); } catch (e) { /* the choice holds for this page only */ }
    if (banner) { banner.remove(); banner = null; }
    if (c === 'yes' && known && !ready) { off = false; start(known); }
    else if (c === 'no') {
      off = true; queue = [];
      // The Pixel already ran on this page: reload so it is gone.
      if (before === 'yes' && ready) location.reload();
    }
  }
  function showBanner() {
    if (banner || !document.body) return;
    banner = document.createElement('div');
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Cookie choice');
    banner.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:440px;margin:0 auto;' +
      'background:#fff;color:#1d1d1f;border:1px solid rgba(0,0,0,.12);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.18);' +
      'padding:14px 16px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
    banner.innerHTML = '<p style="margin:0 0 10px">We use a Meta (Facebook) cookie to see which of our ads bring visitors. Is that OK? ' +
      '<a href="/privacy" style="color:inherit;text-decoration:underline">Privacy policy</a></p>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end">' +
      '<button type="button" data-c="no" style="font:inherit;padding:9px 14px;border-radius:999px;border:1px solid rgba(0,0,0,.2);background:#fff;color:inherit;cursor:pointer">No thanks</button>' +
      '<button type="button" data-c="yes" style="font:inherit;font-weight:600;padding:9px 16px;border-radius:999px;border:0;background:#1d1d1f;color:#fff;cursor:pointer">Allow</button></div>';
    banner.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-c]') : null;
      if (b) answer(b.getAttribute('data-c'));
    });
    document.body.appendChild(banner);
  }
  window.ptConsent = {
    get: readConsent,
    show: function () {
      if (document.body) showBanner();
      else document.addEventListener('DOMContentLoaded', showBanner);
    },
  };

  function boot(id) {
    if (!id) { off = true; queue = []; return; }
    known = id;
    var c = readConsent();
    if (c === 'yes') return start(id);
    if (c === 'no') { off = true; queue = []; return; }
    window.ptConsent.show();
  }

  function start(id) {
    try {
      if (!window.fbq) {
        !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      }
      window.fbq('init', id);
      window.fbq('track', 'PageView');
      ready = true;
      if (d.view !== 'off') send('ViewContent');
      var q = queue; queue = [];
      q.forEach(function (a) { send(a[0], a[1], a[2]); });
    } catch (e) { off = true; }
  }

  // Pixel ID: remembered for the visit, so moving between screens doesn't ask again.
  var KEY = 'pt_px';
  var cached = d.pixel != null ? String(d.pixel).replace(/\D/g, '') : null;
  if (cached === null) { try { cached = sessionStorage.getItem(KEY); } catch (e) { /* private mode */ } }
  if (cached !== null) boot(cached);
  else {
    fetch('/api/site/pixel', { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { var id = String((j && j.id) || '').replace(/\D/g, ''); try { sessionStorage.setItem(KEY, id); } catch (e) { /* ignore */ } boot(id); })
      .catch(function () { boot(''); });
  }

  // WhatsApp taps → Contact.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (a && /(^|\/\/)(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)\//.test(a.getAttribute('href') || '')) window.ptTrack('Contact');
  }, true);

  // Razorpay: InitiateCheckout when the window opens, Purchase when a payment succeeds.
  // A Proxy, so Razorpay's own script keeps reading and adding properties on the real Razorpay object; only
  // `new Razorpay(options)` is intercepted, to add the two events.
  var wrapped = typeof WeakSet === 'function' ? new WeakSet() : null;
  function wrapRazorpay(R) {
    if (typeof R !== 'function' || typeof Proxy !== 'function' || !wrapped || wrapped.has(R)) return R;
    var P = new Proxy(R, {
      construct: function (target, args, newTarget) {
        var opts = args[0];
        if (!opts || typeof opts !== 'object') return Reflect.construct(target, args, newTarget === P ? target : newTarget);
        var o = Object.assign({}, opts);
        var amount = Number(o.amount) > 0 ? Number(o.amount) / 100 : undefined;
        var money = amount !== undefined ? { value: amount, currency: o.currency || 'INR' } : { currency: o.currency || 'INR' };
        var handler = o.handler;
        o.handler = function () {
          try { window.ptTrack('Purchase', money, o.order_id ? 'purchase-' + o.order_id : undefined); } catch (e) { /* ignore */ }
          return typeof handler === 'function' ? handler.apply(this, arguments) : undefined;
        };
        var inst = Reflect.construct(target, [o].concat(Array.prototype.slice.call(args, 1)), newTarget === P ? target : newTarget);
        var open = inst && inst.open;
        if (typeof open === 'function') {
          inst.open = function () {
            try { window.ptTrack('InitiateCheckout', money, o.order_id ? 'checkout-' + o.order_id : undefined); } catch (e) { /* ignore */ }
            return open.apply(inst, arguments);
          };
        }
        return inst;
      },
    });
    wrapped.add(P);
    return P;
  }
  try {
    var current = wrapRazorpay(window.Razorpay);
    Object.defineProperty(window, 'Razorpay', {
      configurable: true,
      get: function () { return current; },
      set: function (v) { current = wrapRazorpay(v); },
    });
  } catch (e) { /* ignore */ }
})();
