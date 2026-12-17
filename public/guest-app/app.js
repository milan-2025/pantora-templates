/* Wedding guest app (/w/<link>/<family key>): the page each family opens from WhatsApp. No download, no sign-in.
   The server puts the family's data in window.__APP__ (see lib/guestApp/page.ts); everything else comes from
   POST /api/guestapp/<link>. */
(function () {
  "use strict";
  var D = window.__APP__ || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  var LANG = ls.get("ga_lang") === "hi" ? "hi" : "en";
  var HI = {
    Home: "होम", Schedule: "कार्यक्रम", Camera: "कैमरा", Chat: "चैट", Games: "खेल", Gallery: "गैलरी",
    "days to go": "दिन बाकी", "hours": "घंटे", "Today is the day!": "आज शुभ दिन है!",
    "Announcements": "सूचनाएँ", "Your stay": "आपका ठहराव", "Hotel": "होटल", "Room": "कमरा", "Rooms": "कमरे", "Check-in": "चेक-इन", "Check-out": "चेक-आउट", "Room no.": "कमरा नं.", "Pickup": "पिकअप", "Departure": "वापसी",
    "Will you join us?": "क्या आप आएँगे?", "How many of you are coming?": "आप कितने लोग आ रहे हैं?", "Which functions?": "किन कार्यक्रमों में?", "A blessing for the couple (optional)": "जोड़े के लिए आशीर्वाद (वैकल्पिक)", "Send reply": "जवाब भेजें", "Thank you! The couple has your reply.": "धन्यवाद! आपका जवाब पहुँच गया।",
    "Directions": "रास्ता", "Add to calendar": "कैलेंडर में जोड़ें", "Next up": "अगला", "Open your invitation": "अपना निमंत्रण खोलें",
    "shots left": "फ़ोटो बाकी", "Take a photo": "फ़ोटो लें", "Everyone's photos": "सबकी फ़ोटो", "No photos yet. Be the first!": "अभी कोई फ़ोटो नहीं। पहली फ़ोटो आप लें!",
    "Saved!": "सेव हो गई!", "Uploading…": "अपलोड हो रही है…", "Opens on the day": "उसी दिन खुलेगा",
    "Everyone": "सब लोग", "Bride's side": "दुल्हन पक्ष", "Groom's side": "दूल्हा पक्ष", "Type a message": "संदेश लिखें", "Send": "भेजें", "Your name in chat": "चैट में आपका नाम", "No messages yet. Say hello!": "अभी कोई संदेश नहीं। नमस्ते कहिए!", "Loading…": "लोड हो रहा है…",
    "Wedding bingo": "शादी बिंगो", "Tap a square when you've done it. Three in a row is a bingo!": "काम पूरा होने पर खाने पर टैप करें। एक लाइन पूरी = बिंगो!", "Leaderboard": "लीडरबोर्ड", "line": "लाइन", "lines": "लाइन", "square": "खाना", "squares": "खाने", "Be the first on the board!": "बोर्ड पर पहले आप आइए!", "waiting for the couple's OK": "जोड़े की मंज़ूरी का इंतज़ार",
    "Add this app to your home screen": "इस ऐप को होम स्क्रीन पर जोड़ें", "Add to home screen": "होम स्क्रीन पर जोड़ें", "On iPhone: tap Share, then Add to Home Screen.": "iPhone पर: Share दबाएँ, फिर Add to Home Screen।",
    "Function": "कार्यक्रम", "Dear": "प्रिय"
  };
  var t = function (s) { return LANG === "hi" && HI[s] ? HI[s] : s; };
  var on = function (f) { return (D.features || []).indexOf(f) >= 0; };
  var KEY = D.key || "";
  var API = "/api/guestapp/" + encodeURIComponent(D.slug || "");
  var FEED = {};
  var READY = false; // true once the first feed has arrived, so counts and lists are real, not empty defaults
  var TAB = "home";

  function toast(m) { var o = $(".toast"); if (o) o.remove(); o = document.createElement("div"); o.className = "toast"; o.textContent = m; document.body.appendChild(o); setTimeout(function () { o.remove(); }, 3200); }
  function api(body) {
    body.key = KEY;
    return fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(j.error || "Something went wrong. Please try again."); e.status = r.status; throw e; } return j; });
    });
  }

  /* ---------- dates (functions are in India time, "YYYY-MM-DDTHH:MM") ---------- */
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function parts(d) { var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(d || ""); return m ? { y: +m[1], mo: +m[2], d: +m[3], h: m[4] ? +m[4] : null, mi: m[5] ? +m[5] : 0 } : null; }
  function istMs(d) { var p = parts(d); return p ? Date.UTC(p.y, p.mo - 1, p.d, p.h || 0, p.mi) - 330 * 60000 : NaN; }
  function clock(p) { if (p.h == null) return ""; var h = p.h % 12 || 12; return h + ":" + (p.mi < 10 ? "0" : "") + p.mi + " " + (p.h < 12 ? "AM" : "PM"); }
  function nice(d) { var p = parts(d); if (!p) return ""; var wd = DAY[new Date(Date.UTC(p.y, p.mo - 1, p.d)).getUTCDay()]; return wd + ", " + p.d + " " + MON[p.mo - 1] + " " + p.y + (p.h != null ? " · " + clock(p) : ""); }
  function plainDate(d) { var p = parts(d); return p ? p.d + " " + MON[p.mo - 1] : ""; }

  /* ---------- calendar ---------- */
  function utc(ms) { return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
  function icsFor(e) {
    var s = istMs(e.d), end = s + 3 * 3600000;
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pandora Templates//Wedding app//EN", "BEGIN:VEVENT", "UID:" + (D.slug + "-" + e.id).replace(/[^\w-]/g, "") + "@pandoratemplates.com", "DTSTAMP:" + utc(Date.now()),
      "DTSTART:" + utc(s), "DTEND:" + utc(end), "SUMMARY:" + icsText(e.n + " · " + D.couple), "LOCATION:" + icsText(e.v || ""), "DESCRIPTION:" + icsText((e.x ? e.x + "\n" : "") + location.href),
      "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:" + icsText(e.n + " tomorrow"), "END:VALARM",
      "BEGIN:VALARM", "TRIGGER:-PT2H", "ACTION:DISPLAY", "DESCRIPTION:" + icsText(e.n + " in 2 hours"), "END:VALARM", "END:VEVENT", "END:VCALENDAR"];
    return lines.join("\r\n");
  }
  function icsText(s) { return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n"); }
  function gcal(e) { var s = istMs(e.d); return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(e.n + " · " + D.couple) + "&dates=" + utc(s) + "/" + utc(s + 3 * 3600000) + "&location=" + encodeURIComponent(e.v || "") + "&details=" + encodeURIComponent((e.x ? e.x + "\n" : "") + location.href); }
  function addToCal(e) {
    if (/Android/i.test(navigator.userAgent)) { window.open(gcal(e), "_blank"); return; }
    var a = document.createElement("a"); a.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(icsFor(e)); a.download = (e.n || "wedding").replace(/[^\w ]/g, "") + ".ics"; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- layout ---------- */
  var TABS = [["home", "🏠", "Home"], ["schedule", "🗓️", "Schedule"]];
  if (on("camera")) TABS.push(["camera", "📸", "Camera"]);
  if (on("chat")) TABS.push(["chat", "💬", "Chat"]);
  if (on("games")) TABS.push(["games", "🏆", "Games"]);

  function devBar() {
    if (!D.devNotice) return;
    var b = document.createElement("div"); b.className = "dev"; b.setAttribute("role", "status"); b.textContent = "🚧 " + D.devNotice;
    document.body.insertBefore(b, document.body.firstChild);
  }
  function shell() {
    document.body.innerHTML = '<div class="top"><b class="serif">' + esc(D.couple) + '</b><button class="lang" data-lang>' + (LANG === "hi" ? "English" : "हिंदी") + '</button></div><div class="wrap" id="main"></div>' +
      '<nav class="tabs">' + TABS.map(function (x) { return '<button data-tab="' + x[0] + '"' + (x[0] === TAB ? ' class="on"' : "") + '><i>' + x[1] + "</i>" + esc(t(x[2])) + "</button>"; }).join("") + "</nav>";
    devBar();
    $("[data-lang]").onclick = function () { LANG = LANG === "hi" ? "en" : "hi"; ls.set("ga_lang", LANG); shell(); };
    Array.prototype.forEach.call(document.querySelectorAll("[data-tab]"), function (b) { b.onclick = function () { go(b.getAttribute("data-tab")); }; });
    draw();
  }
  function go(tab) { TAB = tab; history.replaceState(null, "", "#" + tab); Array.prototype.forEach.call(document.querySelectorAll("[data-tab]"), function (b) { b.className = b.getAttribute("data-tab") === tab ? "on" : ""; }); draw(); window.scrollTo(0, 0); load(); }
  function draw() { var m = $("#main"); if (!m) return; m.innerHTML = ""; ({ home: home, schedule: schedule, camera: camera, chat: chat, games: games }[TAB] || home)(m); }

  /* ---------- home ---------- */
  function countdown() {
    var first = (D.events || []).map(function (e) { return istMs(e.d); }).filter(function (x) { return !isNaN(x); }).sort(function (a, b) { return a - b; })[0];
    if (!first) first = istMs(D.date);
    if (isNaN(first)) return "";
    var left = first - Date.now();
    if (left <= 0) return '<div class="cd"><div><b>🎉</b><span>' + esc(t("Today is the day!")) + "</span></div></div>";
    var days = Math.floor(left / 864e5), hours = Math.floor((left % 864e5) / 36e5);
    return '<div class="cd"><div><b>' + days + "</b><span>" + esc(t("days to go")) + "</span></div><div><b>" + hours + "</b><span>" + esc(t("hours")) + "</span></div></div>";
  }
  function home(m) {
    var h = '<div class="hero"><div class="k">' + esc(t("Dear")) + " " + esc(D.name || "guest") + '</div><h1 class="serif">' + esc(D.b) + ' <span class="amp">&amp;</span> ' + esc(D.g) + '</h1><div class="d">' + esc(nice(D.date).split(" · ")[0]) + "</div>" + countdown() + "</div>";
    if (D.letter) h += '<div class="card"><div class="letter serif">' + esc(D.letter) + "</div></div>";
    var news = FEED.news || [];
    if (news.length) h += '<div class="card"><h2>' + esc(t("Announcements")) + "</h2>" + news.slice(0, 5).map(function (n) { return '<div class="news"><div class="t">' + esc(n.text) + '</div><div class="mut">' + esc(ago(n.at)) + "</div></div>"; }).join("") + "</div>";
    var nx = nextEvent();
    if (nx) h += '<div class="card"><h2>' + esc(t("Next up")) + ": " + esc(nx.n) + '</h2><div class="mut">' + esc(nice(nx.d)) + (nx.v ? " · " + esc(nx.v) : "") + "</div>" + (nx.x ? "<p>" + esc(nx.x) + "</p>" : "") + '<div class="ev"><div class="acts" style="margin:0">' + evActs(nx) + "</div></div></div>";
    if (D.stay) h += stayCard(D.stay);
    h += rsvpCard();
    h += '<div class="card"><a class="btn ghost wide" href="' + esc(D.invite) + '">💌 ' + esc(t("Open your invitation")) + "</a></div>";
    h += installCard();
    m.innerHTML = h;
    bindEvActs(m);
    bindRsvp(m);
    bindInstall(m);
  }
  function ago(at) { var s = (Date.now() - Date.parse(at)) / 1000; if (!(s >= 0)) return ""; if (s < 60) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " h ago"; return Math.round(s / 86400) + " days ago"; }
  function nextEvent() { var now = Date.now() - 3 * 3600000; return (D.events || []).filter(function (e) { return istMs(e.d) >= now; })[0] || null; }
  function stayCard(s) {
    var r = [];
    if (s.hotel) r.push([t("Hotel"), s.hotel]);
    if (s.room) r.push([t("Room"), s.room + (s.rooms ? " × " + s.rooms : "")]);
    if (s.roomNos && s.roomNos.length) r.push([t("Room no."), s.roomNos.join(", ")]);
    if (s.in) r.push([t("Check-in"), plainDate(s.in)]);
    if (s.out) r.push([t("Check-out"), plainDate(s.out)]);
    if (s.pickup && (s.pickup.date || s.pickup.from || s.pickup.vehicle)) r.push([t("Pickup"), [s.pickup.from, plainDate(s.pickup.date), s.pickup.time, s.pickup.vehicle].filter(Boolean).join(" · ")]);
    if (s.drop && (s.drop.date || s.drop.to)) r.push([t("Departure"), [s.drop.to, plainDate(s.drop.date), s.drop.time].filter(Boolean).join(" · ")]);
    if (!r.length) return "";
    return '<div class="card"><h2>🏨 ' + esc(t("Your stay")) + '</h2><div class="kv">' + r.map(function (x) { return "<span>" + esc(x[0]) + "</span><div>" + esc(x[1]) + "</div>"; }).join("") + "</div></div>";
  }
  function rsvpCard() {
    if (!on("rsvp") || !D.events || !D.events.length) return "";
    if (ls.get("ga_rsvp_" + D.slug + "_" + KEY)) return '<div class="card"><h2>' + esc(t("Will you join us?")) + '</h2><p class="mut">' + esc(t("Thank you! The couple has your reply.")) + '</p><button class="btn ghost sm" data-rsvp-again>Change reply</button></div>';
    return '<div class="card" id="rsvp"><h2>' + esc(t("Will you join us?")) + '</h2><label class="field">' + esc(t("How many of you are coming?")) + '<input class="inp" type="number" min="0" max="50" value="2" data-n></label><div class="field">' + esc(t("Which functions?")) + '<div class="chips" style="margin-top:6px">' +
      D.events.map(function (e) { return '<button type="button" class="chip on" data-ev="' + esc(e.n) + '">' + esc(e.n) + "</button>"; }).join("") + '</div></div><label class="field">' + esc(t("A blessing for the couple (optional)")) + '<textarea class="inp" data-msg maxlength="500"></textarea></label><button class="btn wide" data-send-rsvp>' + esc(t("Send reply")) + "</button></div>";
  }
  function bindRsvp(m) {
    var again = $("[data-rsvp-again]", m); if (again) again.onclick = function () { try { localStorage.removeItem("ga_rsvp_" + D.slug + "_" + KEY); } catch (e) {} draw(); };
    var box = $("#rsvp", m); if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll("[data-ev]"), function (c) { c.onclick = function () { c.classList.toggle("on"); }; });
    $("[data-send-rsvp]", box).onclick = function (ev) {
      var b = ev.currentTarget, n = Math.max(0, Math.min(50, parseInt($("[data-n]", box).value, 10) || 0));
      var evs = Array.prototype.filter.call(box.querySelectorAll("[data-ev]"), function (c) { return c.classList.contains("on"); }).map(function (c) { return c.getAttribute("data-ev"); });
      var body = { name: D.name || "Guest", guests: Math.max(1, n), events: n === 0 ? "Not coming" : evs.join(", "), guest: D.guestSlug || "", message: $("[data-msg]", box).value.trim() };
      b.disabled = true;
      fetch("/api/shaadi/rsvp/" + encodeURIComponent(D.slug), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error(); ls.set("ga_rsvp_" + D.slug + "_" + KEY, "1"); toast(t("Thank you! The couple has your reply.")); draw(); })
        .catch(function () { b.disabled = false; toast("Couldn't send. Please try again."); });
    };
  }
  var installEvt = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvt = e; if (TAB === "home") draw(); });
  function installCard() {
    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return "";
    var ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (!installEvt && !ios) return "";
    return '<div class="card"><h3>📲 ' + esc(t("Add this app to your home screen")) + "</h3>" + (installEvt ? '<button class="btn gold" data-install>' + esc(t("Add to home screen")) + "</button>" : '<p class="mut">' + esc(t("On iPhone: tap Share, then Add to Home Screen.")) + "</p>") + "</div>";
  }
  function bindInstall(m) { var b = $("[data-install]", m); if (b) b.onclick = function () { installEvt.prompt(); installEvt = null; }; }

  /* ---------- schedule ---------- */
  function evActs(e) {
    var a = "";
    if (e.mp) a += '<a class="btn sm ghost" href="' + esc(e.mp) + '" target="_blank" rel="noopener">📍 ' + esc(t("Directions")) + "</a>";
    else if (e.v) a += '<a class="btn sm ghost" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(e.v) + '" target="_blank" rel="noopener">📍 ' + esc(t("Directions")) + "</a>";
    if (!isNaN(istMs(e.d))) a += '<button class="btn sm ghost" data-cal="' + esc(e.id) + '">🗓️ ' + esc(t("Add to calendar")) + "</button>";
    return a;
  }
  function bindEvActs(m) { Array.prototype.forEach.call(m.querySelectorAll("[data-cal]"), function (b) { b.onclick = function () { var e = D.events.filter(function (x) { return x.id === b.getAttribute("data-cal"); })[0]; if (e) addToCal(e); }; }); }
  function schedule(m) {
    var nx = nextEvent();
    if (!D.events || !D.events.length) { m.innerHTML = '<div class="card empty">The couple will add the functions soon.</div>'; return; }
    m.innerHTML = '<div class="card"><h2>' + esc(t("Schedule")) + "</h2>" + D.events.map(function (e) {
      var p = parts(e.d);
      return '<div class="ev"><div class="when">' + (p ? "<b>" + p.d + "</b><span>" + MON[p.mo - 1] + "</span>" : "<b>·</b>") + '</div><div class="sp"><h3>' + esc(e.ic ? e.ic + " " : "") + esc(e.n) + (nx && nx.id === e.id ? '<span class="next">' + esc(t("Next up")) + "</span>" : "") + '</h3><div class="mut">' + esc(nice(e.d)) + "</div>" +
        (e.v ? "<div>" + esc(e.v) + "</div>" : "") + (e.x ? '<div class="mut" style="margin-top:4px">' + esc(e.x) + "</div>" : "") + '<div class="acts">' + evActs(e) + "</div></div></div>";
    }).join("") + "</div>";
    bindEvActs(m);
  }

  /* ---------- camera + gallery ---------- */
  var camFn = ls.get("ga_camfn_" + D.slug) || "";
  function camEvent() { var list = D.events || []; var e = list.filter(function (x) { return x.id === camFn; })[0]; if (e) return e; var open = list.filter(function (x) { return D.camOpen && D.camOpen[x.id]; }); return open[0] || nextEvent() || list[0] || null; }
  function camera(m) {
    var e = camEvent();
    if (!e) { m.innerHTML = '<div class="card empty">The camera opens once the couple adds the functions.</div>'; return; }
    var used = (FEED.used || {})[e.id] || 0, left = READY ? Math.max(0, D.shots - used) : 0, open = D.camOpen && D.camOpen[e.id];
    var dots = ""; for (var i = 0; i < D.shots; i++) dots += "<i" + (!READY || i < used ? ' class="used"' : "") + "></i>";
    var h = '<div class="card cam"><div class="chips" style="justify-content:center;margin-bottom:14px">' + D.events.map(function (x) { return '<button class="chip' + (x.id === e.id ? " on" : "") + '" data-fn="' + esc(x.id) + '">' + esc(x.n) + "</button>"; }).join("") + "</div>" +
      '<div class="shots">' + (READY ? left : "…") + '</div><div class="mut">' + esc(t("shots left")) + " · " + esc(e.n) + '</div><div class="dots">' + dots + "</div>" +
      (open ? '<label><input type="file" accept="image/*" capture="environment" class="hide" data-shot' + (left ? "" : " disabled") + '><span class="shutter" role="button" style="display:inline-flex;align-items:center;justify-content:center"' + (left ? "" : ' aria-disabled="true"') + ">📸</span></label><p class=\"mut\">" + esc(t("Take a photo")) + "</p>" : '<p class="pill">' + esc(t("Opens on the day")) + "</p>") + (FEED.waiting ? '<p class="mut">⏳ ' + FEED.waiting + " " + esc(t("waiting for the couple's OK")) + "</p>" : "") + "</div>";
    if (on("gallery")) h += '<div class="card"><h2>' + esc(t("Everyone's photos")) + "</h2>" + galleryHtml() + "</div>";
    m.innerHTML = h;
    Array.prototype.forEach.call(m.querySelectorAll("[data-fn]"), function (b) { b.onclick = function () { camFn = b.getAttribute("data-fn"); ls.set("ga_camfn_" + D.slug, camFn); draw(); }; });
    var inp = $("[data-shot]", m); if (inp) inp.onchange = function () { if (inp.files && inp.files[0]) shoot(e, inp.files[0]); inp.value = ""; };
    bindGallery(m);
  }
  function galleryHtml() {
    var g = FEED.gallery || [];
    if (!READY) return '<div class="empty">' + esc(t("Loading…")) + "</div>";
    if (!g.length) return '<div class="empty">' + esc(t("No photos yet. Be the first!")) + "</div>";
    return '<div class="grid">' + g.map(function (p, i) { return '<img loading="lazy" src="' + esc(p.t) + '" alt="" data-pic="' + i + '">'; }).join("") + "</div>";
  }
  function bindGallery(m) {
    Array.prototype.forEach.call(m.querySelectorAll("[data-pic]"), function (img) {
      img.onclick = function () {
        var p = (FEED.gallery || [])[+img.getAttribute("data-pic")]; if (!p) return;
        var fn = (D.events || []).filter(function (e) { return e.id === p.fn; })[0];
        var v = document.createElement("div"); v.className = "view"; v.innerHTML = '<img src="' + esc(p.d || p.t) + '" alt=""><p>' + esc(p.by) + (fn ? " · " + esc(fn.n) : "") + '</p><button class="btn ghost sm">Close</button>';
        v.onclick = function () { v.remove(); }; document.body.appendChild(v);
      };
    });
  }
  function loadImg(file) {
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return createImageBitmap(file); }).catch(viaImg);
    return viaImg();
    function viaImg() { return new Promise(function (res, rej) { var u = URL.createObjectURL(file), i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error("Couldn't read that photo.")); }; i.src = u; }); }
  }
  function shrink(src, max, q) {
    var w = src.width, h = src.height, s = Math.min(1, max / Math.max(w, h)), cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
    var c = document.createElement("canvas"); c.width = cw; c.height = ch; var x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, cw, ch);
    return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res({ blob: b, w: cw, h: ch }) : rej(new Error("Couldn't prepare the photo")); }, "image/jpeg", q); });
  }
  function put(url, blob, type) { return fetch(url, { method: "PUT", headers: { "content-type": type }, body: blob }).then(function (r) { if (!r.ok) throw new Error("Upload failed. Please try again."); }); }
  var busy = false;
  function shoot(e, file) {
    if (busy) return; busy = true; toast(t("Uploading…"));
    var d, th;
    loadImg(file).then(function (bmp) { return shrink(bmp, 2048, 0.85).then(function (x) { d = x; return shrink(bmp, 520, 0.75); }); })
      .then(function (x) { th = x; return api({ op: "camStart", fn: e.id, files: [{ kind: "photo", name: "camera.jpg", d: d.blob.size, t: th.blob.size, w: d.w, h: d.h, takenAt: Date.now() }] }); })
      .then(function (r) { var it = r.items[0]; return Promise.all(it.puts.map(function (p) { return put(p.url, p.part === "t" ? th.blob : d.blob, p.type); })).then(function () { return api({ op: "camFinish", ids: [it.id], ticket: r.ticket }); }); })
      .then(function (r) { if (!r.done || !r.done.length) throw new Error("The photo didn't arrive. Please try again."); busy = false; toast(t("Saved!") + " 📸"); return load(true); })
      .catch(function (err) { busy = false; toast(err.message); load(true); });
  }

  /* ---------- chat ---------- */
  var room = "all";
  function chat(m) {
    var rooms = D.rooms || ["all"], names = { all: t("Everyone"), bride: t("Bride's side"), groom: t("Groom's side") };
    if (rooms.indexOf(room) < 0) room = "all";
    var msgs = (FEED.chat || []).filter(function (x) { return x.room === room; });
    m.innerHTML = '<div class="card">' + (rooms.length > 1 ? '<div class="chips" style="margin-bottom:12px">' + rooms.map(function (r) { return '<button class="chip' + (r === room ? " on" : "") + '" data-room="' + r + '">' + esc(names[r] || r) + "</button>"; }).join("") + "</div>" : "") +
      '<div class="msgs">' + (msgs.length ? msgs.map(function (x) { return '<div class="msg' + (x.mine ? " me" : "") + '"><div class="n">' + esc(x.name) + '</div><div class="t">' + esc(x.text) + '</div><div class="mut" style="font-size:11px">' + esc(ago(x.at)) + "</div></div>"; }).join("") : '<div class="empty">' + esc(t(READY ? "No messages yet. Say hello!" : "Loading…")) + "</div>") + "</div>" +
      '<div class="send"><input class="inp" maxlength="500" placeholder="' + esc(t("Type a message")) + '" data-text><button class="btn" data-post>' + esc(t("Send")) + "</button></div>" +
      '<label class="field" style="margin-top:12px">' + esc(t("Your name in chat")) + '<input class="inp" maxlength="40" data-as value="' + esc(ls.get("ga_as") || "") + '" placeholder="' + esc(D.name) + '"></label></div>';
    var box = $(".msgs", m); box.scrollTop = box.scrollHeight;
    Array.prototype.forEach.call(m.querySelectorAll("[data-room]"), function (b) { b.onclick = function () { room = b.getAttribute("data-room"); draw(); }; });
    $("[data-as]", m).onchange = function (ev) { ls.set("ga_as", ev.target.value.trim()); };
    var send = function () {
      var inp = $("[data-text]", m), text = inp.value.trim(); if (!text) return;
      $("[data-post]", m).disabled = true;
      api({ op: "chat", room: room, text: text, as: ls.get("ga_as") || "" }).then(function () { inp.value = ""; return load(true); }).catch(function (e) { toast(e.message); }).then(function () { var b = $("[data-post]"); if (b) b.disabled = false; });
    };
    $("[data-post]", m).onclick = send;
    $("[data-text]", m).onkeydown = function (ev) { if (ev.key === "Enter") send(); };
  }

  /* ---------- games (bingo) ---------- */
  var gameFn = "";
  function games(m) {
    var list = D.events || [];
    if (!list.length) { m.innerHTML = '<div class="card empty">Games start once the couple adds the functions.</div>'; return; }
    var e = list.filter(function (x) { return x.id === gameFn; })[0] || nextEvent() || list[0]; gameFn = e.id;
    var board = (D.bingo || {})[e.id] || [], marks = ((FEED.marks || {})[e.id] || []).slice();
    var lines = countLines(marks);
    var h = '<div class="card"><h2>🎯 ' + esc(t("Wedding bingo")) + '</h2><p class="mut">' + esc(t("Tap a square when you've done it. Three in a row is a bingo!")) + '</p><div class="chips" style="margin-bottom:12px">' + list.map(function (x) { return '<button class="chip' + (x.id === e.id ? " on" : "") + '" data-gfn="' + esc(x.id) + '">' + esc(x.n) + "</button>"; }).join("") + "</div>" +
      '<div class="board">' + board.map(function (s, i) { return '<button class="sq' + (marks.indexOf(i) >= 0 ? " on" : "") + '" data-sq="' + i + '">' + esc(s) + "</button>"; }).join("") + "</div>" + (lines ? '<div class="bingo">BINGO! ×' + lines + "</div>" : "") + "</div>";
    var lb = FEED.leaders || [];
    h += '<div class="card"><h2>🏆 ' + esc(t("Leaderboard")) + "</h2>" + (lb.length ? '<table class="lb">' + lb.map(function (x, i) { return "<tr" + (x.me ? ' class="me"' : "") + "><td>" + (i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1) + "</td><td>" + esc(x.name) + '</td><td style="text-align:right">' + x.lines + " " + esc(t(x.lines === 1 ? "line" : "lines")) + " · " + x.marks + " " + esc(t(x.marks === 1 ? "square" : "squares")) + "</td></tr>"; }).join("") + "</table>" : '<div class="empty">' + esc(t(READY ? "Be the first on the board!" : "Loading…")) + "</div>") + "</div>";
    m.innerHTML = h;
    Array.prototype.forEach.call(m.querySelectorAll("[data-gfn]"), function (b) { b.onclick = function () { gameFn = b.getAttribute("data-gfn"); draw(); }; });
    Array.prototype.forEach.call(m.querySelectorAll("[data-sq]"), function (b) {
      b.onclick = function () {
        var i = +b.getAttribute("data-sq"), k = marks.indexOf(i); if (k >= 0) marks.splice(k, 1); else marks.push(i);
        FEED.marks = FEED.marks || {}; FEED.marks[e.id] = marks.slice(); draw();
        api({ op: "bingo", fn: e.id, marks: marks, as: ls.get("ga_as") || "" }).then(function (r) { if (r.lines > lines) toast("🎉 BINGO!"); return load(true); }).catch(function (err) { toast(err.message); });
      };
    });
  }
  function countLines(mk) { var L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]; return L.filter(function (l) { return l.every(function (i) { return mk.indexOf(i) >= 0; }); }).length; }

  /* ---------- the feed ---------- */
  var loading = null;
  function load(force) {
    if (loading) return force ? loading.then(function () { return load(true); }) : loading;
    loading = api({ op: "feed" }).then(function (f) {
      var el = document.activeElement, typing = !force && el && /INPUT|TEXTAREA/.test(el.tagName) && el.type !== "file";
      var same = JSON.stringify(f) === JSON.stringify(FEED);
      FEED = f;
      if (!READY) { READY = true; same = false; }
      if (!same && !typing && (force || !busy)) draw();
    }).catch(function () {}).then(function () { loading = null; });
    return loading;
  }

  /* ---------- the join page (/w/<link>): people without a family link ---------- */
  function joinPage() {
    document.body.className = "join";
    var saved = ls.get("ga_join_" + D.slug);
    var m = document.createElement("div"); m.className = "wrap";
    m.innerHTML = '<div class="hero"><div class="k">Wedding app</div><h1 class="serif">' + esc(D.b) + ' <span class="amp">&amp;</span> ' + esc(D.g) + '</h1><div class="d">' + esc(nice(D.date).split(" · ")[0]) + "</div></div>" +
      '<div class="card"><h2>Open your wedding app</h2><p>The couple sends each family its own link on WhatsApp. Open that link to see your schedule, stay and camera.</p>' +
      (D.joins ? '<p class="mut">No link? Ask to join and the couple will let you in.</p></div><div class="card" id="j"></div>' : "</div>");
    document.body.innerHTML = ""; document.body.appendChild(m); devBar();
    var box = $("#j"); if (!box) return;
    if (saved) { waiting(box, saved); return; }
    box.innerHTML = '<h2>Ask to join</h2><label class="field">Your name<input class="inp" maxlength="60" data-name></label><div class="field">You are from<div class="chips" style="margin-top:6px"><button class="chip" data-side="bride">' + esc(t("Bride's side")) + '</button><button class="chip" data-side="groom">' + esc(t("Groom's side")) + "</button></div></div>" +
      '<label class="field">Phone (optional, so the couple knows you)<input class="inp" type="tel" maxlength="20" data-phone></label><label class="field">A note (optional)<input class="inp" maxlength="200" data-note></label><button class="btn wide" data-ask>Ask to join</button>';
    var side = "";
    Array.prototype.forEach.call(box.querySelectorAll("[data-side]"), function (b) { b.onclick = function () { side = b.getAttribute("data-side"); Array.prototype.forEach.call(box.querySelectorAll("[data-side]"), function (x) { x.classList.toggle("on", x === b); }); }; });
    $("[data-ask]", box).onclick = function (ev) {
      var name = $("[data-name]", box).value.trim(); if (name.length < 2) { toast("Please enter your name"); return; }
      ev.currentTarget.disabled = true;
      fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "join", name: name, side: side, phone: $("[data-phone]", box).value, note: $("[data-note]", box).value }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error || "Couldn't send. Please try again."); return j; }); })
        .then(function (j) { ls.set("ga_join_" + D.slug, j.key); waiting(box, j.key); })
        .catch(function (e) { toast(e.message); ev.currentTarget.disabled = false; });
    };
  }
  function waiting(box, key) {
    box.innerHTML = '<h2>Request sent 🙏</h2><p>The couple will let you in soon. Keep this page open or come back to this link later.</p><p class="mut" data-st>Checking…</p>';
    var check = function () {
      fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "feed", key: key }) }).then(function (r) {
        if (r.ok) { location.href = "/w/" + encodeURIComponent(D.slug) + "/" + encodeURIComponent(key); return; }
        if (r.status === 409) { var s = $("[data-st]", box); if (s) s.textContent = "Waiting for the couple…"; setTimeout(check, 15000); return; }
        try { localStorage.removeItem("ga_join_" + D.slug); } catch (e) {}
        box.innerHTML = '<h2>Not this time</h2><p>The couple hasn\'t let this request in. Please message them directly.</p>';
      }).catch(function () { setTimeout(check, 20000); });
    };
    check();
  }

  /* ---------- start ---------- */
  if (D.mode === "join") { joinPage(); return; }
  var h = (location.hash || "").slice(1);
  if (TABS.some(function (x) { return x[0] === h; })) TAB = h;
  shell();
  load();
  setInterval(function () { if (!document.hidden) load(); }, 12000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
})();
