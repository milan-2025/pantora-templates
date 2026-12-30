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
    "Function": "कार्यक्रम", "Dear": "प्रिय", "Your table": "आपकी टेबल",
    "Photo IDs for the hotel": "होटल के लिए फ़ोटो पहचान पत्र", "The hotel needs a photo ID for every adult. Send them now and check-in is quick.": "होटल को हर बड़े व्यक्ति का फ़ोटो पहचान पत्र चाहिए। अभी भेज दें, तो चेक-इन जल्दी होगा।",
    "Remove": "हटाएँ", "Add another": "एक और जोड़ें", "Add an ID": "पहचान पत्र जोड़ें", "Name on the ID": "पहचान पत्र पर नाम", "Which ID?": "कौन सा पहचान पत्र?",
    "For Aadhaar, use a masked copy: only the last 4 digits show. You can download one from the UIDAI website or app.": "आधार के लिए मास्क्ड कॉपी भेजें, जिसमें सिर्फ़ आख़िरी 4 अंक दिखते हैं। इसे UIDAI की वेबसाइट या ऐप से डाउनलोड कर सकते हैं।",
    "I agree to share this with the couple, their wedding planner ({x}) and their hotel, for check-in only. It is stored encrypted and deleted after the wedding.": "मैं इसे सिर्फ़ चेक-इन के लिए जोड़े, उनके वेडिंग प्लानर ({x}) और उनके होटल के साथ साझा करने को सहमत हूँ। यह सुरक्षित (एन्क्रिप्टेड) रखा जाता है और शादी के बाद हटा दिया जाता है।",
    "I agree to share this with the couple and their hotel, for check-in only. It is stored encrypted and deleted after the wedding.": "मैं इसे सिर्फ़ चेक-इन के लिए जोड़े और उनके होटल के साथ साझा करने को सहमत हूँ। यह सुरक्षित (एन्क्रिप्टेड) रखा जाता है और शादी के बाद हटा दिया जाता है।", "days after": "दिन बाद",
    "Choose the photo and send": "फ़ोटो चुनें और भेजें", "Type the name first": "पहले नाम लिखें", "Tick the box to agree first": "पहले सहमति पर टिक करें", "Sending…": "भेज रहे हैं…", "Sent. Thank you!": "भेज दिया। धन्यवाद!", "Remove this ID?": "यह पहचान पत्र हटाएँ?",
    "Live now": "अभी चल रहा है", "Photo challenge": "फ़ोटो चैलेंज", "Your score": "आपके अंक", "points": "अंक", "Rank": "रैंक", "Your badges": "आपके बैज",
    "Bingo": "बिंगो", "Quiz": "क्विज़", "Polls": "पोल", "Hunt": "खोज", "Songs": "गाने", "Joota": "जूता", "Scores": "स्कोर",
    "Swap a square": "खाना बदलें", "Tap a square you can't do to swap it for a new one.": "जो काम नहीं हो सकता, उस खाने पर टैप करें, नया मिलेगा।", "Cancel": "रद्द करें",
    "Next swap in": "अगला बदलाव", "Swap ready": "बदलाव तैयार", "New square!": "नया खाना!", "Full house!": "पूरा कार्ड!",
    "Prize": "इनाम", "How well do you know the couple?": "आप जोड़े को कितना जानते हैं?", "Right!": "सही!", "Not quite": "सही नहीं", "Top quiz scores": "क्विज़ में सबसे आगे",
    "Live polls": "लाइव पोल", "Polls appear here when the couple starts one.": "जोड़ा पोल शुरू करेगा तो यहाँ दिखेगा।", "votes": "वोट", "Closed": "बंद", "Your guess": "आपका अनुमान", "Send guess": "अनुमान भेजें", "Answer": "जवाब", "Closest": "सबसे करीब", "You won!": "आप जीते!",
    "Scavenger hunt": "खज़ाने की खोज", "Find the QR codes at the venue and scan them with your phone camera.": "वेन्यू पर QR कोड ढूँढिए और फ़ोन के कैमरे से स्कैन कीजिए।", "stamps": "स्टैम्प",
    "Song requests": "गानों की फ़रमाइश", "Request a song": "गाना माँगें", "Add": "जोड़ें", "No requests yet. Add the first song!": "अभी कोई फ़रमाइश नहीं। पहला गाना जोड़िए!",
    "Joota chupai": "जूता चुराई", "Bride's side asks": "दुल्हन पक्ष की माँग", "Groom's side offers": "दूल्हा पक्ष की पेशकश", "Your bid (₹)": "आपकी बोली (₹)", "Bid": "बोली लगाएँ", "Deal done!": "सौदा पक्का!",
    "Bride's side vs groom's side": "दुल्हन पक्ष बनाम दूल्हा पक्ष", "Family leaderboard": "परिवार लीडरबोर्ड", "How to earn points": "अंक कैसे कमाएँ",
    "Blessings wall": "आशीर्वाद की दीवार", "Write a blessing for the couple": "जोड़े के लिए आशीर्वाद लिखें", "Send blessing": "आशीर्वाद भेजें", "The couple will see it now, and everyone after the wedding.": "जोड़ा अभी देखेगा, बाकी सब शादी के बाद।",
    "Question of the day": "आज का सवाल", "Pinned": "पिन किया", "Reply": "जवाब दें", "Replying to": "इसका जवाब",
    "My family": "मेरा परिवार", "All": "सब", "Slideshow": "स्लाइड शो", "Download": "डाउनलोड", "Close": "बंद करें",
    "Wedding recap": "शादी की यादें", "See the recap": "यादें देखें", "Save as PDF": "PDF में सेव करें", "Share": "शेयर करें", "photos": "फ़ोटो", "bingos": "बिंगो", "messages": "संदेश", "blessings": "आशीर्वाद", "families played": "परिवार खेले",
    "Sounds": "आवाज़", "Snap a photo as proof?": "सबूत के लिए फ़ोटो लें?", "uses 1 camera shot": "1 कैमरा शॉट लगेगा", "Snap": "फ़ोटो लें", "Skip": "छोड़ें",
    "1 square to bingo!": "बिंगो से 1 खाना दूर!", "A poll is live": "एक पोल चल रहा है", "The camera is open": "कैमरा खुला है", "Vote": "वोट करें",
    "Free": "फ़्री", "right": "सही", "to go": "बाकी", "All done": "सब पूरे", "Live": "लाइव", "bid": "बोली", "bids": "बोलियाँ", "Gap": "फ़ासला", "Play any game to get on the board": "कोई भी खेल खेलिए और बोर्ड पर आइए", "Tap a square when you've done it. A full row, column or diagonal is a bingo!": "काम पूरा होने पर खाने पर टैप करें। पूरी लाइन (आड़ी, खड़ी या तिरछी) = बिंगो!",
    "point": "अंक", "No internet right now. Please try again.": "अभी इंटरनेट नहीं है। फिर कोशिश करें।", "Couldn't read that photo.": "यह फ़ोटो नहीं खुली।",
    "Something went wrong. Please try again.": "कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।",
    "Too many tries. Please wait a moment.": "बहुत बार कोशिश हुई। कृपया थोड़ा रुकिए।",
    "Write your blessing first": "पहले आशीर्वाद लिखें",
    "Couldn't send that photo. Please try again.": "फ़ोटो नहीं भेजी जा सकी। फिर कोशिश करें।",
    "The photo didn't arrive. Please try again.": "फ़ोटो नहीं पहुँची। फिर कोशिश करें।",
    "Change reply": "जवाब बदलें",
    "How many of you are coming? (0 if you can't come)": "आप कितने लोग आ रहे हैं? (नहीं आ सकते तो 0)",
    "Pick the functions you're coming to, or type 0 if you can't come.": "जिन कार्यक्रमों में आ रहे हैं उन्हें चुनें, या नहीं आ सकते तो 0 लिखें।",
    "Couldn't send. Please try again.": "नहीं भेजा जा सका। फिर कोशिश करें।",
    "The couple will add the functions soon.": "जोड़ा जल्द ही कार्यक्रम जोड़ेगा।",
    "The camera opens once the couple adds the functions.": "जोड़ा कार्यक्रम जोड़ेगा, तब कैमरा खुलेगा।",
    "Bingo starts once the couple adds the functions. Check back soon!": "जोड़ा कार्यक्रम जोड़ेगा, तब बिंगो शुरू होगा। थोड़ी देर में देखिए!",
    "You've done that one! Swap a square you haven't done yet.": "यह तो हो चुका! वह खाना बदलें जो अभी नहीं हुआ।",
    "The bride's side has hidden the groom's shoes! Bid what it should cost to get them back.": "दुल्हन पक्ष ने दूल्हे के जूते छुपा दिए हैं! बोली लगाइए, कितने में वापस मिलेंगे।",
    "1 a square · 5 a line · 10 a full card": "खाना 1 · लाइन 5 · पूरा कार्ड 10",
    "3 a right answer": "सही जवाब 3",
    "1 a photo": "फ़ोटो 1",
    "3 a stamp": "स्टैम्प 3",
    "1 a vote · 10 for the closest guess": "वोट 1 · सबसे करीबी अनुमान 10",
    "Blessing": "आशीर्वाद",
    "1 a request (up to 3)": "फ़रमाइश 1 (ज़्यादा से ज़्यादा 3)",
    "Explorer": "खोजी",
    "Couple expert": "जोड़े के जानकार",
    "Fortune teller": "भविष्यवक्ता",
    "Paparazzi": "फ़ोटो उस्ताद",
    "Bingo!": "बिंगो!",
    "Full house": "पूरा कार्ड",
    "Voice of the people": "जनता की आवाज़",
    "DJ": "डीजे",
    "Well-wisher": "शुभचिंतक",
    "Chatterbox": "बातूनी",
    "Wedding app": "शादी का ऐप",
    "Open your family's wedding app link first (from WhatsApp), then scan this code again to collect the stamp.": "पहले WhatsApp से अपने परिवार का शादी ऐप लिंक खोलें, फिर स्टैम्प के लिए यह कोड दोबारा स्कैन करें।",
    "Open your wedding app": "अपना शादी ऐप खोलें",
    "The couple sends each family its own link on WhatsApp. Open that link to see your functions, venues and more.": "जोड़ा हर परिवार को WhatsApp पर उनका अपना लिंक भेजता है। उसे खोलें और अपने कार्यक्रम, जगह और बाकी सब देखें।",
    "No link? Ask to join and the couple will let you in.": "लिंक नहीं है? जुड़ने का अनुरोध भेजें, जोड़ा आपको जोड़ लेगा।",
    "Ask to join": "जुड़ने का अनुरोध भेजें",
    "Your name": "आपका नाम",
    "You are from": "आप किस पक्ष से हैं",
    "Phone (optional, so the couple knows you)": "फ़ोन (वैकल्पिक, ताकि जोड़ा पहचान सके)",
    "A note (optional)": "एक नोट (वैकल्पिक)",
    "Please enter your name": "कृपया अपना नाम लिखें",
    "Request sent": "अनुरोध भेज दिया",
    "The couple will let you in soon. Keep this page open or come back to this link later.": "जोड़ा जल्द ही आपको जोड़ेगा। यह पेज खुला रखें या बाद में इसी लिंक पर आएँ।",
    "Checking…": "देख रहे हैं…",
    "Waiting for the couple…": "जोड़े का इंतज़ार…",
    "Not this time": "इस बार नहीं",
    "The couple hasn't let this request in. Please message them directly.": "जोड़े ने यह अनुरोध नहीं माना। कृपया उन्हें सीधे संदेश भेजें।",
    "This poll has closed.": "यह पोल बंद हो चुका है।",
    "That poll has gone.": "यह पोल हटा दिया गया है।",
    "Type a number, or a time like 7:45 pm": "कोई संख्या लिखें, या समय जैसे 7:45 pm",
    "You've answered this one.": "इसका जवाब आप दे चुके हैं।",
    "That's 5 songs from your family. Upvote others' songs!": "आपके परिवार के 5 गाने हो गए। दूसरों के गानों को वोट दें!",
    "The deal is done! 🤝": "सौदा हो चुका! 🤝",
    "Pick your side first": "पहले अपना पक्ष चुनें",
    "That code isn't one of this wedding's stamps.": "यह कोड इस शादी का स्टैम्प नहीं है।",
    "The couple hasn't turned this on.": "जोड़े ने इसे चालू नहीं किया है।",
    "There are no new squares left to swap in.": "बदलने के लिए नए खाने नहीं बचे।",
    "guesses": "अनुमान",
    "guess": "अनुमान",
    "vote": "वोट"
  };
  var t = function (s) { return LANG === "hi" && HI[s] ? HI[s] : s; };
  /** "🎯 Bingo!": an icon, then words to translate. */
  var tt = function (s) { var i = String(s).indexOf(" "); return i > 0 ? s.slice(0, i + 1) + t(s.slice(i + 1)) : s; };
  /** "1 point", "2 points". */
  var pts = function (n) { return t(n === 1 ? "point" : "points"); };
  var on = function (f) { return (D.features || []).indexOf(f) >= 0; };
  var KEY = D.key || "";
  var API = "/api/guestapp/" + encodeURIComponent(D.slug || "");
  var FEED = {};
  var READY = false; // true once the first feed has arrived, so counts and lists are real, not empty defaults
  var TAB = "home";
  if (KEY && D.mode === "app") ls.set("ga_key_" + D.slug, KEY);

  /* ---------- sound, buzz and confetti (guests can switch sounds off) ---------- */
  var FX = ls.get("ga_fx") !== "off";
  var actx = null;
  function chime(kind) {
    if (!FX) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var notes = kind === "big" ? [523, 659, 784, 1047] : kind === "bad" ? [330, 262] : kind === "tap" ? [880] : [659, 880];
      notes.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), at = actx.currentTime + i * 0.11;
        o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(kind === "tap" ? 0.05 : 0.18, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + (kind === "tap" ? 0.08 : 0.3));
        o.connect(g); g.connect(actx.destination); o.start(at); o.stop(at + 0.35);
      });
    } catch (e) {}
  }
  function buzz(p) { if (FX && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }
  function confetti(n) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var c = document.createElement("canvas"), x = c.getContext("2d"), W = c.width = innerWidth, H = c.height = innerHeight, cols = ["#7a1424", "#c99a3b", "#e8be68", "#f5dfe2", "#1f7a4f", "#fff"], ps = [];
    c.className = "confetti"; document.body.appendChild(c);
    for (var i = 0; i < (n || 160); i++) ps.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 15 - 4, s: 5 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, c: cols[i % cols.length] });
    var t0 = Date.now();
    (function step() {
      x.clearRect(0, 0, W, H);
      ps.forEach(function (p) { p.vy += 0.42; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      if (Date.now() - t0 < 3200) requestAnimationFrame(step); else c.remove();
    })();
  }
  /** A big moment (bingo, full card, a stamp): confetti, a chime, a buzz and a card guests can share. */
  function celebrate(title, sub, shareText) {
    confetti(200); chime("big"); buzz([60, 40, 120]);
    var o = document.createElement("div"); o.className = "party";
    o.innerHTML = '<div class="pcard"><div class="pt serif">' + esc(title) + "</div>" + (sub ? '<p>' + esc(sub) + "</p>" : "") + '<div class="row" style="justify-content:center;gap:8px;margin-top:14px">' +
      (shareText ? '<button class="btn gold" data-share>📤 ' + esc(t("Share")) + "</button>" : "") + '<button class="btn ghost" data-x>' + esc(t("Close")) + "</button></div></div>";
    document.body.appendChild(o);
    o.onclick = function (ev) { if (ev.target === o || ev.target.hasAttribute("data-x")) o.remove(); };
    var sh = $("[data-share]", o); if (sh) sh.onclick = function () { share(shareText); };
    setTimeout(function () { if (o.parentNode) o.remove(); }, 9000);
  }
  function share(text) {
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
  }

  function toast(m) { var o = $(".toast"); if (o) o.remove(); o = document.createElement("div"); o.className = "toast"; o.textContent = m; document.body.appendChild(o); setTimeout(function () { o.remove(); }, 3200); }
  function api(body) {
    body.key = KEY;
    return fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(function () { throw new Error(t("No internet right now. Please try again.")); }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) { var e = new Error(t(j.error || "Something went wrong. Please try again.")); e.status = r.status; e.retryIn = j.retryIn; throw e; } return j; });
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
    var old = $(".dev"); if (old) old.remove();
    // Guests can close the "being tested" notice; it comes back only if the notice text changes.
    if (!D.devNotice || ls.get("ga_devx") === D.devNotice) return;
    var b = document.createElement("div"); b.className = "dev"; b.setAttribute("role", "status"); b.innerHTML = "🚧 " + esc(D.devNotice) + ' <button aria-label="Close" data-devx>✕</button>';
    document.body.insertBefore(b, document.body.firstChild);
    $("[data-devx]", b).onclick = function () { ls.set("ga_devx", D.devNotice); b.remove(); };
  }
  function shell() {
    document.body.innerHTML = '<div class="top"><b class="serif">' + esc(D.couple) + '</b><span><button class="lang" data-fx title="' + esc(t("Sounds")) + '">' + (FX ? "🔊" : "🔇") + '</button> <button class="lang" data-lang>' + (LANG === "hi" ? "English" : "हिंदी") + '</button></span></div><div class="wrap" id="main"></div>' +
      '<nav class="tabs">' + TABS.map(function (x) { return '<button data-tab="' + x[0] + '"' + (x[0] === TAB ? ' class="on"' : "") + '><i>' + x[1] + "</i>" + esc(t(x[2])) + "</button>"; }).join("") + "</nav>";
    devBar();
    $("[data-lang]").onclick = function () { LANG = LANG === "hi" ? "en" : "hi"; ls.set("ga_lang", LANG); shell(); };
    $("[data-fx]").onclick = function (ev) { FX = !FX; ls.set("ga_fx", FX ? "on" : "off"); ev.currentTarget.textContent = FX ? "🔊" : "🔇"; chime("tap"); };
    Array.prototype.forEach.call(document.querySelectorAll("[data-tab]"), function (b) { b.onclick = function () { go(b.getAttribute("data-tab")); }; });
    draw();
  }
  function go(tab) { TAB = tab; history.replaceState(null, "", "#" + tab); Array.prototype.forEach.call(document.querySelectorAll("[data-tab]"), function (b) { b.className = b.getAttribute("data-tab") === tab ? "on" : ""; }); draw(); window.scrollTo(0, 0); load(); }
  function draw() {
    var m = $("#main"); if (!m) return;
    // What a guest is typing, the box they are in and their place in the chat survive a redraw (the feed redraws often).
    var el = document.activeElement, was = el && m.contains(el) ? draftKey(el) : "", box = $(".msgs", m), at = was && el.selectionStart;
    CHAT_AT = box && box.scrollTop + box.clientHeight < box.scrollHeight - 40 ? { room: box.getAttribute("data-r"), top: box.scrollTop } : null;
    m.innerHTML = "";
    ({ home: home, schedule: schedule, camera: camera, chat: chat, games: games }[TAB] || home)(m);
    Array.prototype.forEach.call(m.querySelectorAll("input,textarea,select"), function (f) {
      var k = draftKey(f); if (!k) return;
      if (k in DRAFT) {
        if (f.type === "checkbox") f.checked = DRAFT[k]; else f.value = DRAFT[k];
        var d = f.closest("details"); if (d) d.open = true;
        if (f.tagName === "SELECT" && f.onchange) f.onchange();
      }
      if (k === was) { f.focus({ preventScroll: true }); try { if (typeof at === "number") f.setSelectionRange(at, at); } catch (e) {} }
    });
  }
  var DRAFT = {}, CHAT_AT = null;
  /** Names a box by its tab and its data- attribute (and its poll), so it can be found again after a redraw. */
  function draftKey(f) {
    if (f.type === "file" || !f.attributes) return "";
    for (var i = 0; i < f.attributes.length; i++) if (/^data-/.test(f.attributes[i].name)) { var p = f.closest("[data-poll]"); return TAB + "|" + f.attributes[i].name + (p ? "|" + p.getAttribute("data-poll") : ""); }
    return "";
  }
  /** Sent: the boxes start empty again. */
  function sent() { for (var i = 0; i < arguments.length; i++) for (var k in DRAFT) if (k.indexOf("|data-" + arguments[i]) > 0) delete DRAFT[k]; }
  document.addEventListener("input", function (ev) { var f = ev.target; if (!f.closest || !f.closest("#main")) return; var k = draftKey(f); if (k) DRAFT[k] = f.type === "checkbox" ? f.checked : f.value; });
  /** The couple changed something (a venue, a time, the games): fetch the page again, unless the guest is in the middle of something. */
  function refresh(rev) {
    if (!rev || !D.rev || rev === D.rev || busy || $(".view,.party,.sheet")) return;
    for (var k in DRAFT) if (DRAFT[k]) return;
    for (var n in RSVP_OFF) if (RSVP_OFF[n]) return;
    try { if (sessionStorage.getItem("ga_rev") === rev) return; sessionStorage.setItem("ga_rev", rev); } catch (e) { return; }
    location.reload();
  }

  /* ---------- home ---------- */
  /** Counts down to the family's next function. A roka or engagement months before must not end it early. */
  function countdown() {
    var now = Date.now(), day = function (ms) { return Math.floor((ms + 330 * 60000) / 864e5); };
    var times = (D.events || []).map(function (e) { return istMs(e.d); }).filter(function (x) { return !isNaN(x); }).sort(function (a, b) { return a - b; });
    if (!times.length && !isNaN(istMs(D.date))) times = [istMs(D.date)];
    var next = times.filter(function (x) { return x > now; })[0];
    if (times.some(function (x) { return x <= now && day(x) === day(now); })) return '<div class="cd"><div><b>🎉</b><span>' + esc(t("Today is the day!")) + "</span></div></div>";
    if (!next) return "";
    var ev = (D.events || []).filter(function (e) { return istMs(e.d) === next; })[0];
    var left = next - now, days = Math.floor(left / 864e5), hours = Math.floor((left % 864e5) / 36e5);
    return '<div class="cd"><div><b>' + days + "</b><span>" + esc(t("days to go")) + "</span></div><div><b>" + hours + "</b><span>" + esc(t("hours")) + "</span></div></div>" +
      // The date above is the wedding's: say so when this counts to an earlier function.
      (ev && ev.n && day(next) !== day(istMs(D.date)) ? '<div style="font-size:12px;opacity:.85;margin-top:6px">' + esc(t("Next up")) + ": " + esc(ev.n) + "</div>" : "");
  }
  /** The function happening right now: from 30 minutes before it starts until 5 hours after. */
  function liveEvent() { var now = Date.now(); return (D.events || []).filter(function (e) { var s = istMs(e.d); return !isNaN(s) && now >= s - 30 * 60000 && now < s + 5 * 3600000; })[0] || null; }
  function challengeOf(e) { return e ? (D.prompts || {})[e.id] || D.prompt || "" : D.prompt || ""; }
  function openPoll() { return (FEED.polls || []).filter(function (p) { return !p.closed && p.mine == null; })[0] || null; }
  function home(m) {
    var live = liveEvent();
    var h = '<div class="hero"><div class="k">' + esc(t("Dear")) + " " + esc(D.name || "guest") + '</div><h1 class="serif">' + esc(D.b) + ' <span class="amp">&amp;</span> ' + esc(D.g) + '</h1><div class="d">' + esc(nice(D.date).split(" · ")[0]) + "</div>" + (live ? '<div class="livepill">🔴 ' + esc(t("Live now")) + ": " + esc(live.n) + "</div>" : countdown()) + "</div>";
    if (FEED.recap) h += '<div class="card recapcta"><h2>✨ ' + esc(t("Wedding recap")) + '</h2><p class="mut">' + FEED.recap.photos + " " + esc(t("photos")) + " · " + FEED.recap.bingos + " " + esc(t("bingos")) + " · " + FEED.recap.messages + " " + esc(t("messages")) + '</p><button class="btn gold wide" data-recap>' + esc(t("See the recap")) + "</button></div>";
    if (live) h += liveCard(live);
    h += nudges(live);
    if (D.letter) h += '<div class="card"><div class="letter serif">' + esc(D.letter) + "</div></div>";
    var news = (FEED.news || []).slice().sort(function (a, b) { return (b.pin ? 1 : 0) - (a.pin ? 1 : 0); });
    if (news.length) h += '<div class="card"><h2>' + esc(t("Announcements")) + "</h2>" + news.slice(0, 5).map(function (n) { return '<div class="news' + (n.pin ? " pin" : "") + '">' + (n.pin ? '<div class="mut" style="font-size:12px">📌 ' + esc(t("Pinned")) + "</div>" : "") + '<div class="t">' + esc(n.text) + '</div><div class="mut">' + esc(ago(n.at)) + "</div>" + reactBar(n.id) + "</div>"; }).join("") + "</div>";
    h += scoreCard();
    var nx = nextEvent();
    if (nx && (!live || nx.id !== live.id)) h += '<div class="card"><h2>' + esc(t("Next up")) + ": " + esc(nx.n) + '</h2><div class="mut">' + esc(nice(nx.d)) + (nx.v ? " · " + esc(nx.v) : "") + "</div>" + (nx.x ? "<p>" + esc(nx.x) + "</p>" : "") + '<div class="ev"><div class="acts" style="margin:0">' + evActs(nx) + "</div></div></div>";
    if (D.stay) h += stayCard(D.stay);
    h += idsCard();
    h += rsvpCard();
    h += blessCard();
    h += '<div class="card"><a class="btn ghost wide" href="' + esc(D.invite) + '">💌 ' + esc(t("Open your invitation")) + "</a></div>";
    h += installCard();
    m.innerHTML = h;
    bindEvActs(m);
    bindRsvp(m);
    bindInstall(m);
    bindReacts(m);
    bindBless(m);
    bindIds(m);
    bindJump(m);
    var rc = $("[data-recap]", m); if (rc) rc.onclick = recapView;
  }
  function liveCard(e) {
    var ch = on("camera") ? challengeOf(e) : "", p = on("games") ? openPoll() : null;
    var h = '<div class="card live"><h2>🔴 ' + esc(t("Live now")) + ": " + esc(e.ic ? e.ic + " " : "") + esc(e.n) + "</h2>";
    if (ch) h += '<div class="chal"><b>📸 ' + esc(t("Photo challenge")) + ':</b> ' + esc(ch) + "</div>";
    if (p) h += pollHtml(p, true);
    var acts = "";
    if (on("camera")) acts += '<button class="btn sm" data-jump="camera">📸 ' + esc(t("Camera")) + "</button>";
    if (on("games")) acts += '<button class="btn sm ghost" data-jump="games">🎯 ' + esc(t("Bingo")) + "</button>";
    if (FEED.me && FEED.me.rank) acts += '<span class="pill">🏆 ' + esc(t("Rank")) + " #" + FEED.me.rank + " · " + FEED.me.pts + " " + esc(pts(FEED.me.pts)) + "</span>";
    return h + (acts ? '<div class="row" style="flex-wrap:wrap;gap:8px;margin-top:10px">' + acts + "</div>" : "") + "</div>";
  }
  /** Gentle pushes toward the fun: the camera is open, one square from bingo, a poll to answer. */
  function nudges(live) {
    var out = [];
    if (on("camera") && D.camOpen) {
      var e = live || (D.events || []).filter(function (x) { return D.camOpen[x.id]; })[0];
      if (e && D.camOpen[e.id] && READY && D.shots - ((FEED.used || {})[e.id] || 0) > 0) out.push(['camera', "📸", t("The camera is open") + " · " + (D.shots - ((FEED.used || {})[e.id] || 0)) + " " + t("shots left")]);
    }
    if (on("games") && READY) {
      var close = (D.events || []).filter(function (x) { return nearBingo(x.id); })[0];
      if (close) out.push(["games", "🎯", t("1 square to bingo!") + " · " + close.n]);
      if (!live && openPoll()) out.push(["games:polls", "🗳️", t("A poll is live")]);
    }
    return out.length ? '<div class="nudges">' + out.map(function (x) { return '<button class="nudge" data-jump="' + x[0] + '"><i>' + x[1] + "</i>" + esc(x[2]) + " ›</button>"; }).join("") + "</div>" : "";
  }
  function bindJump(m) { Array.prototype.forEach.call(m.querySelectorAll("[data-jump]"), function (b) { b.onclick = function () { var j = b.getAttribute("data-jump").split(":"); if (j[1]) { GAME = j[1]; ls.set("ga_game", GAME); } go(j[0]); }; }); bindPolls(m); }
  function scoreCard() {
    if (!(on("games") || on("camera")) || !FEED.me || !FEED.me.pts) return "";
    var me = FEED.me;
    return '<div class="card score"><div class="row"><div class="sp"><h2 style="margin:0">🏆 ' + esc(t("Your score")) + '</h2><div class="mut">' + esc(t("Rank")) + " #" + me.rank + " / " + me.of + '</div></div><div class="big">' + me.pts + '<small> ' + esc(pts(me.pts)) + "</small></div></div>" +
      (me.badges.length ? '<div class="badges">' + me.badges.map(function (b) { return '<span class="badge" title="' + esc(t(b.name)) + '">' + b.icon + " " + esc(t(b.name)) + "</span>"; }).join("") + "</div>" : "") +
      (on("games") ? '<button class="btn sm ghost" style="margin-top:10px" data-jump="games:scores">' + esc(t("Family leaderboard")) + " ›</button>" : "") + "</div>";
  }

  /* ---------- photo IDs for the hotel ---------- */
  function idsCard() {
    var I = D.ids; if (!I) return "";
    var h = '<div class="card" id="ids"><h2>🪪 ' + esc(t("Photo IDs for the hotel")) + '</h2><p class="mut">' + esc(t("The hotel needs a photo ID for every adult. Send them now and check-in is quick.")) + "</p>" + (I.note ? '<p>' + esc(I.note) + "</p>" : "");
    if (I.list.length) h += '<ul class="idl">' + I.list.map(function (x) { return "<li><span><b>" + esc(x.name) + '</b> <span class="mut">' + esc(x.label) + '</span></span><button class="lnk" data-iddrop="' + esc(x.id) + '">' + esc(t("Remove")) + "</button></li>"; }).join("") + "</ul>";
    h += '<details' + (I.list.length ? "" : " open") + '><summary>' + esc(t(I.list.length ? "Add another" : "Add an ID")) + '</summary><label class="field">' + esc(t("Name on the ID")) + '<input class="inp" maxlength="80" autocomplete="off" data-idname></label><label class="field">' + esc(t("Which ID?")) + '<select class="inp" data-idtype>' + Object.keys(I.types).map(function (k) { return '<option value="' + k + '">' + esc(I.types[k]) + "</option>"; }).join("") + "</select></label>" +
      '<p class="mut" data-idmask>' + esc(t("For Aadhaar, use a masked copy: only the last 4 digits show. You can download one from the UIDAI website or app.")) + "</p>" +
      '<label class="chk"><input type="checkbox" data-idok> <span>' + esc(I.by ? t("I agree to share this with the couple, their wedding planner ({x}) and their hotel, for check-in only. It is stored encrypted and deleted after the wedding.").replace("{x}", I.by) : t("I agree to share this with the couple and their hotel, for check-in only. It is stored encrypted and deleted after the wedding.")) + ' <span class="mut">(' + I.days + " " + esc(t("days after")) + ")</span></span></label>" +
      '<label class="btn wide" data-idbtn>' + esc(t("Choose the photo and send")) + '<input type="file" accept="image/*" class="hide" data-idfile></label></details></div>';
    return h;
  }
  function bindIds(m) {
    if (!D.ids) return;
    var f = $("[data-idfile]", m), ty = $("[data-idtype]", m), mask = $("[data-idmask]", m), btn = $("[data-idbtn]", m);
    ty.onchange = function () { mask.style.display = ty.value === "aadhaar" ? "" : "none"; };
    // The checks come before the photo picker opens, so nobody picks a photo and then finds something missing.
    f.onclick = function (ev) {
      if (!$("[data-idname]", m).value.trim()) { ev.preventDefault(); toast(t("Type the name first")); $("[data-idname]", m).focus(); }
      else if (!$("[data-idok]", m).checked) { ev.preventDefault(); toast(t("Tick the box to agree first")); }
    };
    f.onchange = function () {
      var file = f.files && f.files[0]; f.value = ""; if (!file || busy) return;
      busy = true; btn.style.opacity = ".55"; toast(t("Sending…"));
      loadImg(file).then(function (bmp) { return shrink(bmp, 1800, 0.85); }).then(function (x) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsDataURL(x.blob); }); })
        .then(function (url) { return api({ op: "idAdd", name: $("[data-idname]", m).value.trim(), type: ty.value, image: url, consent: true }); })
        .then(function (r) { sent("idname", "idok", "idtype"); D.ids.list = r.list; busy = false; draw(); toast(t("Sent. Thank you!")); chime(); })
        .catch(function (e) { busy = false; btn.style.opacity = ""; toast(t(e.message || "Couldn't send that photo. Please try again.")); });
    };
    Array.prototype.forEach.call(m.querySelectorAll("[data-iddrop]"), function (b) { b.onclick = function () { if (!confirm(t("Remove this ID?"))) return; b.disabled = true; api({ op: "idDrop", id: b.getAttribute("data-iddrop") }).then(function (r) { D.ids.list = r.list; draw(); }).catch(function (e) { b.disabled = false; toast(e.message); }); }; });
  }

  /* ---------- reactions (announcements and photos) ---------- */
  function reactBar(id) {
    var r = (FEED.reacts || {})[id] || {}, mine = (FEED.myReacts || {})[id] || "";
    return '<div class="reacts">' + (D.reactions || []).map(function (e) { var n = r[e] || 0; return '<button class="rx' + (mine === e ? " on" : "") + '" data-rx="' + esc(id) + '" data-e="' + e + '">' + e + (n ? "<b>" + n + "</b>" : "") + "</button>"; }).join("") + "</div>";
  }
  function bindReacts(m) {
    Array.prototype.forEach.call(m.querySelectorAll("[data-rx]"), function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var id = b.getAttribute("data-rx"), e = b.getAttribute("data-e"), mine = (FEED.myReacts || {})[id] || "", next = mine === e ? "" : e;
        // Show it at once; the server's count follows with the next feed.
        FEED.myReacts = FEED.myReacts || {}; FEED.reacts = FEED.reacts || {}; var r = FEED.reacts[id] = FEED.reacts[id] || {};
        if (mine) r[mine] = Math.max(0, (r[mine] || 1) - 1); if (next) r[next] = (r[next] || 0) + 1; FEED.myReacts[id] = next;
        chime("tap"); buzz(15); draw(); var v = $(".view"); if (v && v.redraw) v.redraw();
        api({ op: "react", id: id, e: next }).then(function () { return load(true); }).catch(function (err) { toast(err.message); load(true); });
      };
    });
  }

  /* ---------- blessings wall ---------- */
  function blessCard() {
    if (!on("chat")) return "";
    var B = FEED.blessings || { open: false, list: [], mine: "", n: 0 };
    var h = '<div class="card"><h2>💌 ' + esc(t("Blessings wall")) + (B.n ? ' <small class="mut">' + B.n + "</small>" : "") + "</h2>";
    h += '<label class="field">' + esc(t("Write a blessing for the couple")) + '<textarea class="inp" maxlength="300" data-bless>' + esc(B.mine || "") + '</textarea></label><button class="btn sm" data-send-bless>' + esc(t("Send blessing")) + "</button>";
    if (!B.open) h += '<p class="mut" style="margin-top:8px">' + esc(t("The couple will see it now, and everyone after the wedding.")) + "</p>";
    else if (B.list.length) h += '<div class="wall">' + B.list.slice(0, 30).map(function (x) { return '<div class="bl"><div>' + esc(x.text) + '</div><div class="mut">— ' + esc(x.name) + "</div></div>"; }).join("") + "</div>";
    return h + "</div>";
  }
  function bindBless(m) {
    var b = $("[data-send-bless]", m); if (!b) return;
    b.onclick = function () {
      var text = $("[data-bless]", m).value.trim(); if (text.length < 2) { toast(t("Write your blessing first")); return; }
      b.disabled = true;
      api({ op: "bless", text: text, as: ls.get("ga_as") || "" }).then(function () { sent("bless"); toast("💌 🙏"); chime(); return load(true); }).catch(function (e) { toast(e.message); }).then(function () { b.disabled = false; });
    };
  }

  /* ---------- the after-wedding recap ---------- */
  function recapView() {
    var R = FEED.recap; if (!R) return;
    var v = document.createElement("div"); v.className = "recap";
    var tile = function (n, l) { return '<div><b>' + n + "</b><span>" + esc(t(l)) + "</span></div>"; };
    var B = FEED.blessings || { list: [] };
    v.innerHTML = '<div class="wrap"><div class="hero"><div class="k">' + esc(t("Wedding recap")) + '</div><h1 class="serif">' + esc(D.b) + ' <span class="amp">&amp;</span> ' + esc(D.g) + '</h1><div class="d">' + esc(nice(D.date).split(" · ")[0]) + "</div></div>" +
      '<div class="tiles">' + tile(R.photos, "photos") + tile(R.bingos, "bingos") + tile(R.messages, "messages") + tile(R.blessings, "blessings") + tile(R.families, "families played") + "</div>" +
      (R.top.length ? '<div class="card"><h2>🏆 ' + esc(t("Family leaderboard")) + "</h2>" + R.top.map(function (x, i) { return '<div class="row" style="padding:6px 0"><span>' + ["🥇", "🥈", "🥉"][i] + '</span><b class="sp">' + esc(x.name) + '</b><span class="mut">' + esc(x.title) + "</span><b>" + x.pts + "</b></div>"; }).join("") + "</div>" : "") +
      (R.sides && (R.sides.bride || R.sides.groom) ? '<div class="card">' + sidesHtml(R.sides) + "</div>" : "") +
      (R.best.length ? '<div class="card"><h2>📸 ' + esc(t("Everyone's photos")) + '</h2><div class="grid">' + R.best.map(function (p) { return '<img src="' + esc(p.t) + '" alt="">'; }).join("") + "</div></div>" : "") +
      (B.list && B.list.length ? '<div class="card"><h2>💌 ' + esc(t("Blessings wall")) + '</h2><div class="wall">' + B.list.map(function (x) { return '<div class="bl"><div>' + esc(x.text) + '</div><div class="mut">— ' + esc(x.name) + "</div></div>"; }).join("") + "</div></div>" : "") +
      '<div class="row noprint" style="gap:8px;justify-content:center;margin:10px 0 30px"><button class="btn" data-print>🖨️ ' + esc(t("Save as PDF")) + '</button><button class="btn ghost" data-sh>📤 ' + esc(t("Share")) + '</button><button class="btn ghost" data-x>' + esc(t("Close")) + "</button></div></div>";
    document.body.appendChild(v); document.body.classList.add("inrecap"); window.scrollTo(0, 0);
    $("[data-print]", v).onclick = function () { window.print(); };
    $("[data-sh]", v).onclick = function () { share("What a wedding! " + D.couple + ": " + R.photos + " photos, " + R.bingos + " bingos and " + R.blessings + " blessings 💛"); };
    $("[data-x]", v).onclick = function () { v.remove(); document.body.classList.remove("inrecap"); };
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
  var RSVP_OFF = {}; // functions the guest has unticked, kept until the reply is sent
  function rsvpCard() {
    if (!on("rsvp") || !D.events || !D.events.length) return "";
    if (ls.get("ga_rsvp_" + D.slug + "_" + KEY)) return '<div class="card"><h2>' + esc(t("Will you join us?")) + '</h2><p class="mut">' + esc(t("Thank you! The couple has your reply.")) + '</p><button class="btn ghost sm" data-rsvp-again>' + esc(t("Change reply")) + "</button></div>";
    return '<div class="card" id="rsvp"><h2>' + esc(t("Will you join us?")) + '</h2><label class="field">' + esc(t("How many of you are coming? (0 if you can't come)")) + '<input class="inp" type="number" min="0" max="50" value="2" data-n></label><div class="field">' + esc(t("Which functions?")) + '<div class="chips" style="margin-top:6px">' +
      D.events.map(function (e) { return '<button type="button" class="chip' + (RSVP_OFF[e.n] ? "" : " on") + '" aria-pressed="' + !RSVP_OFF[e.n] + '" data-ev="' + esc(e.n) + '">' + esc(e.n) + "</button>"; }).join("") + '</div></div><label class="field">' + esc(t("A blessing for the couple (optional)")) + '<textarea class="inp" data-msg maxlength="500"></textarea></label><button class="btn wide" data-send-rsvp>' + esc(t("Send reply")) + "</button></div>";
  }
  function bindRsvp(m) {
    var again = $("[data-rsvp-again]", m); if (again) again.onclick = function () { try { localStorage.removeItem("ga_rsvp_" + D.slug + "_" + KEY); } catch (e) {} draw(); };
    var box = $("#rsvp", m); if (!box) return;
    Array.prototype.forEach.call(box.querySelectorAll("[data-ev]"), function (c) { c.onclick = function () { var n = c.getAttribute("data-ev"); RSVP_OFF[n] = c.classList.contains("on"); c.classList.toggle("on"); c.setAttribute("aria-pressed", String(!RSVP_OFF[n])); }; });
    $("[data-send-rsvp]", box).onclick = function (ev) {
      var b = ev.currentTarget, n = Math.max(0, Math.min(50, parseInt($("[data-n]", box).value, 10) || 0));
      var evs = Array.prototype.filter.call(box.querySelectorAll("[data-ev]"), function (c) { return c.classList.contains("on"); }).map(function (c) { return c.getAttribute("data-ev"); });
      if (n > 0 && !evs.length) { toast(t("Pick the functions you're coming to, or type 0 if you can't come.")); return; }
      var body = { name: D.name || "Guest", guests: Math.max(1, n), events: n === 0 ? "Not coming" : evs.join(", "), guest: D.guestSlug || "", message: $("[data-msg]", box).value.trim() };
      b.disabled = true;
      fetch("/api/shaadi/rsvp/" + encodeURIComponent(D.slug), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(function (r) { if (!r.ok) throw new Error(); ls.set("ga_rsvp_" + D.slug + "_" + KEY, "1"); sent("n", "msg"); RSVP_OFF = {}; toast(t("Thank you! The couple has your reply.")); draw(); })
        .catch(function () { b.disabled = false; toast(t("Couldn't send. Please try again.")); });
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
    if (!D.events || !D.events.length) { m.innerHTML = '<div class="card empty">' + esc(t("The couple will add the functions soon.")) + "</div>"; return; }
    m.innerHTML = '<div class="card"><h2>' + esc(t("Schedule")) + "</h2>" + D.events.map(function (e) {
      var p = parts(e.d);
      return '<div class="ev"><div class="when">' + (p ? "<b>" + p.d + "</b><span>" + MON[p.mo - 1] + "</span>" : "<b>·</b>") + '</div><div class="sp"><h3>' + esc(e.ic ? e.ic + " " : "") + esc(e.n) + (nx && nx.id === e.id ? '<span class="next">' + esc(t("Next up")) + "</span>" : "") + '</h3><div class="mut">' + esc(nice(e.d)) + "</div>" +
        (e.v ? "<div>" + esc(e.v) + "</div>" : "") + (D.table && D.table[e.id] ? '<div class="tbl">🪑 ' + esc(t("Your table")) + ": <b>" + esc(D.table[e.id]) + "</b></div>" : "") + (e.x ? '<div class="mut" style="margin-top:4px">' + esc(e.x) + "</div>" : "") + '<div class="acts">' + evActs(e) + "</div></div></div>";
    }).join("") + "</div>";
    bindEvActs(m);
  }

  /* ---------- camera + gallery ---------- */
  var camFn = ls.get("ga_camfn_" + D.slug) || "";
  function camEvent() { var list = D.events || []; var e = list.filter(function (x) { return x.id === camFn; })[0]; if (e) return e; var open = list.filter(function (x) { return D.camOpen && D.camOpen[x.id]; }); return open[0] || nextEvent() || list[0] || null; }
  function camera(m) {
    var e = camEvent();
    if (!e) { m.innerHTML = '<div class="card empty">' + esc(t("The camera opens once the couple adds the functions.")) + "</div>"; return; }
    var used = (FEED.used || {})[e.id] || 0, left = READY ? Math.max(0, D.shots - used) : 0, open = D.camOpen && D.camOpen[e.id];
    var dots = ""; for (var i = 0; i < D.shots; i++) dots += "<i" + (!READY || i < used ? ' class="used"' : "") + "></i>";
    var h = '<div class="card cam"><div class="chips" style="justify-content:center;margin-bottom:14px">' + D.events.map(function (x) { return '<button class="chip' + (x.id === e.id ? " on" : "") + '" data-fn="' + esc(x.id) + '">' + esc(x.n) + "</button>"; }).join("") + "</div>" +
      (challengeOf(e) ? '<div class="chal" style="text-align:left">📸 <b>' + esc(t("Photo challenge")) + ":</b> " + esc(challengeOf(e)) + "</div>" : "") +
      '<div class="shots">' + (READY ? left : "…") + '</div><div class="mut">' + esc(t("shots left")) + " · " + esc(e.n) + '</div><div class="dots">' + dots + "</div>" +
      (open ? '<label><input type="file" accept="image/*" capture="environment" class="hide" data-shot' + (left ? "" : " disabled") + '><span class="shutter" role="button" style="display:inline-flex;align-items:center;justify-content:center"' + (left ? "" : ' aria-disabled="true"') + ">📸</span></label><p class=\"mut\">" + esc(t("Take a photo")) + "</p>" : '<p class="pill">' + esc(t("Opens on the day")) + "</p>") + (FEED.waiting ? '<p class="mut">⏳ ' + FEED.waiting + " " + esc(t("waiting for the couple's OK")) + "</p>" : "") + "</div>";
    if (on("gallery")) h += '<div class="card"><div class="row" style="margin-bottom:10px"><h2 class="sp" style="margin:0">' + esc(t("Everyone's photos")) + "</h2>" + ((FEED.gallery || []).length ? '<button class="btn sm ghost" data-show>▶ ' + esc(t("Slideshow")) + "</button>" : "") + "</div>" +
      '<div class="chips" style="margin-bottom:10px"><button class="chip' + (galMine ? "" : " on") + '" data-gal="all">' + esc(t("All")) + '</button><button class="chip' + (galMine ? " on" : "") + '" data-gal="mine">' + esc(t("My family")) + "</button></div>" + galleryHtml() + "</div>";
    m.innerHTML = h;
    Array.prototype.forEach.call(m.querySelectorAll("[data-fn]"), function (b) { b.onclick = function () { camFn = b.getAttribute("data-fn"); ls.set("ga_camfn_" + D.slug, camFn); draw(); }; });
    var inp = $("[data-shot]", m); if (inp) inp.onchange = function () { if (inp.files && inp.files[0]) shoot(e, inp.files[0]); inp.value = ""; };
    Array.prototype.forEach.call(m.querySelectorAll("[data-gal]"), function (b) { b.onclick = function () { galMine = b.getAttribute("data-gal") === "mine"; draw(); }; });
    var sh = $("[data-show]", m); if (sh) sh.onclick = slideshow;
    bindGallery(m);
  }
  var galMine = false;
  function galList() { return (FEED.gallery || []).filter(function (p) { return !galMine || p.mine; }); }
  function loves(id) { var r = (FEED.reacts || {})[id] || {}, n = 0; for (var k in r) n += r[k]; return n; }
  function slideshow() {
    var g = galList(); if (!g.length) return;
    var i = 0, v = document.createElement("div"); v.className = "view show";
    var paint = function () { var p = g[i % g.length]; v.innerHTML = '<img src="' + esc(p.d || p.t) + '" alt=""><p>' + esc(p.by) + "</p>"; };
    paint(); document.body.appendChild(v);
    var timer = setInterval(function () { i++; paint(); }, 4000);
    v.onclick = function () { clearInterval(timer); v.remove(); };
  }
  function galleryHtml() {
    var g = FEED.gallery || [];
    if (!READY) return '<div class="empty">' + esc(t("Loading…")) + "</div>";
    g = galList();
    if (!g.length) return '<div class="empty">' + esc(t("No photos yet. Be the first!")) + "</div>";
    return '<div class="grid">' + g.map(function (p, i) { var n = loves(p.id); return '<div class="gi"><img loading="lazy" src="' + esc(p.t) + '" alt="" data-pic="' + i + '">' + (n ? "<span>❤️ " + n + "</span>" : "") + "</div>"; }).join("") + "</div>";
  }
  function bindGallery(m) {
    Array.prototype.forEach.call(m.querySelectorAll("[data-pic]"), function (img) {
      img.onclick = function () {
        var list = galList(), i = +img.getAttribute("data-pic"); if (!list[i]) return;
        var v = document.createElement("div"); v.className = "view";
        v.redraw = function () {
          var p = list[i], fn = (D.events || []).filter(function (e) { return e.id === p.fn; })[0];
          v.innerHTML = '<img src="' + esc(p.d || p.t) + '" alt=""><p>' + esc(p.by) + (fn ? " · " + esc(fn.n) : "") + "</p>" + reactBar(p.id) +
            '<div class="row" style="gap:8px;margin-top:10px"><button class="btn ghost sm" data-prev>‹</button><a class="btn ghost sm" href="' + esc(p.d || p.t) + '" download target="_blank" rel="noopener">⬇️ ' + esc(t("Download")) + '</a><button class="btn ghost sm" data-x>' + esc(t("Close")) + '</button><button class="btn ghost sm" data-next>›</button></div>';
          bindReacts(v);
          $("[data-prev]", v).onclick = function (ev) { ev.stopPropagation(); i = (i - 1 + list.length) % list.length; v.redraw(); };
          $("[data-next]", v).onclick = function (ev) { ev.stopPropagation(); i = (i + 1) % list.length; v.redraw(); };
          $("[data-x]", v).onclick = function () { v.remove(); };
        };
        v.onclick = function (ev) { if (ev.target === v) v.remove(); };
        v.redraw(); document.body.appendChild(v);
      };
    });
  }
  function loadImg(file) {
    if (window.createImageBitmap) return createImageBitmap(file, { imageOrientation: "from-image" }).catch(function () { return createImageBitmap(file); }).catch(viaImg);
    return viaImg();
    function viaImg() { return new Promise(function (res, rej) { var u = URL.createObjectURL(file), i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error(t("Couldn't read that photo."))); }; i.src = u; }); }
  }
  function shrink(src, max, q) {
    var w = src.width, h = src.height, s = Math.min(1, max / Math.max(w, h)), cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
    var c = document.createElement("canvas"); c.width = cw; c.height = ch; var x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, cw, ch);
    return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res({ blob: b, w: cw, h: ch }) : rej(new Error("Couldn't prepare the photo")); }, "image/jpeg", q); });
  }
  function put(url, blob, type) { return fetch(url, { method: "PUT", headers: { "content-type": type }, body: blob }).catch(function () { return {}; }).then(function (r) { if (!r.ok) throw new Error(t("The photo didn't arrive. Please try again.")); }); }
  var busy = false;
  function shoot(e, file, done) {
    if (busy) return; busy = true; toast(t("Uploading…"));
    var d, th;
    loadImg(file).then(function (bmp) { return shrink(bmp, 2048, 0.85).then(function (x) { d = x; return shrink(bmp, 520, 0.75); }); })
      .then(function (x) { th = x; return api({ op: "camStart", fn: e.id, files: [{ kind: "photo", name: "camera.jpg", d: d.blob.size, t: th.blob.size, w: d.w, h: d.h, takenAt: Date.now() }] }); })
      .then(function (r) { var it = r.items[0]; return Promise.all(it.puts.map(function (p) { return put(p.url, p.part === "t" ? th.blob : d.blob, p.type); })).then(function () { return api({ op: "camFinish", ids: [it.id], ticket: r.ticket }); }); })
      .then(function (r) { if (!r.done || !r.done.length) throw new Error(t("The photo didn't arrive. Please try again.")); busy = false; toast(t("Saved!") + " 📸"); chime(); if (done) done(); return load(true); })
      .catch(function (err) { busy = false; toast(err.message); load(true); });
  }

  /* ---------- chat ---------- */
  var room = "all", replyTo = null;
  function chat(m) {
    var rooms = D.rooms || ["all"], names = { all: t("Everyone"), bride: t("Bride's side"), groom: t("Groom's side") };
    if (rooms.indexOf(room) < 0) room = "all";
    var msgs = (FEED.chat || []).filter(function (x) { return x.room === room; });
    var pins = (FEED.pinned || []).filter(function (x) { return x.room === room; });
    m.innerHTML = (D.qotd ? '<div class="card qotd"><div class="k">💭 ' + esc(t("Question of the day")) + '</div><div class="serif" style="font-size:20px">' + esc(D.qotd) + "</div></div>" : "") +
      (pins.length ? '<div class="card pins">' + pins.map(function (x) { return '<div><span class="mut">📌 ' + esc(x.name) + ":</span> " + esc(x.text) + "</div>"; }).join("") + "</div>" : "") +
      '<div class="card">' + (rooms.length > 1 ? '<div class="chips" style="margin-bottom:12px">' + rooms.map(function (r) { return '<button class="chip' + (r === room ? " on" : "") + '" data-room="' + r + '">' + esc(names[r] || r) + "</button>"; }).join("") + "</div>" : "") +
      '<div class="msgs" data-r="' + esc(room) + '">' + (msgs.length ? msgs.map(function (x) { return '<div class="msg' + (x.mine ? " me" : "") + '" data-msg="' + esc(x.id) + '"><div class="n">' + esc(x.name) + (x.pin ? " 📌" : "") + "</div>" + (x.re ? '<div class="quote">' + esc(x.re.name) + ": " + esc(x.re.text) + "</div>" : "") + '<div class="t">' + esc(x.text) + '</div><div class="mut" style="font-size:11px">' + esc(ago(x.at)) + ' · <button class="lnk" data-re="' + esc(x.id) + '">' + esc(t("Reply")) + "</button></div></div>"; }).join("") : '<div class="empty">' + esc(t(READY ? "No messages yet. Say hello!" : "Loading…")) + "</div>") + "</div>" +
      (replyTo ? '<div class="replying">' + esc(t("Replying to")) + " <b>" + esc(replyTo.name) + "</b>: " + esc(replyTo.text.slice(0, 60)) + ' <button class="lnk" data-unre>✕</button></div>' : "") +
      '<div class="send"><input class="inp" maxlength="500" placeholder="' + esc(t("Type a message")) + '" data-text><button class="btn" data-post>' + esc(t("Send")) + "</button></div>" +
      '<label class="field" style="margin-top:12px">' + esc(t("Your name in chat")) + '<input class="inp" maxlength="40" data-as value="' + esc(ls.get("ga_as") || "") + '" placeholder="' + esc(D.name) + '"></label></div>';
    var box = $(".msgs", m); box.scrollTop = CHAT_AT && CHAT_AT.room === room ? CHAT_AT.top : box.scrollHeight;
    Array.prototype.forEach.call(m.querySelectorAll("[data-room]"), function (b) { b.onclick = function () { room = b.getAttribute("data-room"); replyTo = null; draw(); }; });
    Array.prototype.forEach.call(m.querySelectorAll("[data-re]"), function (b) { b.onclick = function () { var x = (FEED.chat || []).filter(function (y) { return y.id === b.getAttribute("data-re"); })[0]; if (x) { replyTo = { id: x.id, name: x.name, text: x.text }; draw(); var i = $("[data-text]"); if (i) i.focus(); } }; });
    var un = $("[data-unre]", m); if (un) un.onclick = function () { replyTo = null; draw(); };
    $("[data-as]", m).onchange = function (ev) { ls.set("ga_as", ev.target.value.trim()); sent("as"); };
    var send = function () {
      var inp = $("[data-text]", m), text = inp.value.trim(), go = $("[data-post]", m); if (!text || go.disabled) return;
      go.disabled = true; CHAT_AT = null;
      api({ op: "chat", room: room, text: text, as: ls.get("ga_as") || "", re: replyTo ? replyTo.id : "" }).then(function () { inp.value = ""; sent("text"); replyTo = null; chime("tap"); return load(true); }).catch(function (e) { toast(e.message); }).then(function () { var b = $("[data-post]"); if (b) b.disabled = false; });
    };
    $("[data-post]", m).onclick = send;
    $("[data-text]", m).onkeydown = function (ev) { if (ev.key === "Enter" && !ev.isComposing) send(); }; // composing: a Hindi keyboard is picking a word
  }

  /* ---------- games: bingo, quiz, polls, scavenger hunt, song requests, joota chupai and the scores ---------- */
  var gameFn = ls.get("ga_gfn_" + D.slug) || "";
  var GAME = ls.get("ga_game") || "bingo";
  var swapMode = false, justSwapped = -1, SWAP_AT = {}, PREV_RANK = null;
  var GAMES = [["bingo", "🎯", "Bingo"], ["quiz", "🧠", "Quiz"], ["polls", "🗳️", "Polls"], ["hunt", "🗺️", "Hunt"], ["songs", "🎶", "Songs"], ["joota", "👟", "Joota"], ["scores", "🏆", "Scores"]];
  function gamesOn() {
    return GAMES.filter(function (g) { var k = g[0]; return k === "quiz" ? (D.quiz || []).length : k === "hunt" ? (D.hunt || []).length : k === "songs" ? D.songs : k === "joota" ? D.joota : true; });
  }
  /** The little progress line under each game in the picker: "3/9", "1/3", "#2"… */
  function gameNote(k) {
    if (!READY) return "";
    if (k === "bingo") { var e = bingoEvent(); return e ? ((FEED.marks || {})[e.id] || []).length + "/" + cellsN() : ""; }
    if (k === "quiz") return ((FEED.quiz || {}).ans || []).filter(function (a) { return a >= 0; }).length + "/" + (D.quiz || []).length;
    if (k === "hunt") return (FEED.stamps || []).length + "/" + (D.hunt || []).length;
    if (k === "songs") return (FEED.songs || []).length ? String(FEED.songs.length) : "";
    if (k === "scores") return FEED.me && FEED.me.rank ? "#" + FEED.me.rank : "";
    return "";
  }
  /** Your points and rank, on top of every game; tap for the family leaderboard. */
  function meBar() {
    if (!READY || !FEED.me || GAME === "scores") return "";
    var me = FEED.me, side = D.side === "bride" ? t("Bride's side") : D.side === "groom" ? t("Groom's side") : "";
    return '<button class="mebar" data-game="scores"><span class="mepts"><b>' + me.pts + "</b> " + esc(pts(me.pts)) + "</span>" +
      '<span class="sp mut">' + (me.rank ? esc(t("Rank")) + " #" + me.rank + " / " + me.of : esc(t("Play any game to get on the board"))) + "</span>" +
      (side ? '<span class="side ' + esc(D.side) + '">' + esc(side) + "</span>" : "") + '<span aria-hidden="true">›</span></button>';
  }
  function games(m) {
    var list = gamesOn();
    if (!list.some(function (g) { return g[0] === GAME; })) GAME = "bingo";
    var open = (FEED.polls || []).filter(function (p) { return !p.closed && p.mine == null; }).length;
    m.innerHTML = meBar() + '<div class="gpick" role="tablist" style="--n:' + list.length + '">' + list.map(function (g) {
      var sel = g[0] === GAME, note = gameNote(g[0]);
      return '<button class="gt' + (sel ? " on" : "") + '" role="tab" aria-selected="' + sel + '" data-game="' + g[0] + '"><i>' + g[1] + (g[0] === "polls" && open ? '<s class="dot" aria-label="' + esc(t("A poll is live")) + '"></s>' : "") + "</i><span>" + esc(t(g[2])) + "</span>" + (note ? "<em>" + esc(note) + "</em>" : "") + "</button>";
    }).join("") + '</div><div id="g"></div>';
    var pick = $(".gpick", m), sel = $(".gt.on", m);
    if (pick && sel && pick.scrollWidth > pick.clientWidth) pick.scrollLeft = Math.max(0, sel.offsetLeft - (pick.clientWidth - sel.offsetWidth) / 2);
    Array.prototype.forEach.call(m.querySelectorAll("[data-game]"), function (b) { b.onclick = function () { GAME = b.getAttribute("data-game"); ls.set("ga_game", GAME); swapMode = false; chime("tap"); draw(); }; });
    ({ bingo: bingo, quiz: quiz, polls: polls, hunt: hunt, songs: songs, joota: joota, scores: scoresTab }[GAME] || bingo)($("#g", m));
  }
  function prize(k) { var p = (D.prizes || {})[k]; return p ? '<div class="prize">🎁 <b>' + esc(t("Prize")) + ":</b> " + esc(p) + "</div>" : ""; }

  /* ----- bingo ----- */
  function sizeN() { return D.bingoSize || 3; }
  function freeN() { return D.freeCell == null ? -1 : D.freeCell; }
  /** Squares a guest can mark (the free middle square doesn't count). */
  function cellsN() { return sizeN() * sizeN() - (freeN() >= 0 ? 1 : 0); }
  /** The function whose board is showing: the one picked, else the live one, else the next. */
  function bingoEvent() { var list = D.events || []; return list.filter(function (x) { return x.id === gameFn; })[0] || liveEvent() || nextEvent() || list[0] || null; }
  function winLines() {
    var n = sizeN(), out = [], r, c, a, b;
    for (r = 0; r < n; r++) { a = []; for (c = 0; c < n; c++) a.push(r * n + c); out.push(a); }
    for (c = 0; c < n; c++) { a = []; for (r = 0; r < n; r++) a.push(r * n + c); out.push(a); }
    a = []; b = []; for (r = 0; r < n; r++) { a.push(r * n + r); b.push(r * n + (n - 1 - r)); } out.push(a, b);
    return out;
  }
  function countLines(mk) { var f = freeN(); return winLines().filter(function (l) { return l.every(function (i) { return i === f || mk.indexOf(i) >= 0; }); }).length; }
  function fullOf(mk) { var f = freeN(), n = sizeN() * sizeN(); for (var i = 0; i < n; i++) if (i !== f && mk.indexOf(i) < 0) return false; return true; }
  /** One square away from a first line. */
  function nearBingo(fn) {
    var mk = (FEED.marks || {})[fn] || [], f = freeN();
    if (!mk.length || countLines(mk)) return false;
    return winLines().some(function (l) { return l.filter(function (i) { return i !== f && mk.indexOf(i) < 0; }).length === 1; });
  }
  function swapLeft(fn) {
    if (!D.swapMins) return 0;
    var at = Math.max(SWAP_AT[fn] || 0, (FEED.swapAt || {})[fn] || 0);
    return at ? Math.max(0, at + D.swapMins * 60000 - Date.now()) : 0;
  }
  function mmss(ms) { var s = Math.ceil(ms / 1000), m = Math.floor(s / 60); s = s % 60; return m + ":" + (s < 10 ? "0" : "") + s; }
  /** Every second: the swap countdown ticks, and the swap button comes back when it reaches zero. */
  function swapTick() {
    var el = $("[data-swapt]"); if (!el) return;
    var left = swapLeft(gameFn);
    if (left > 0) el.textContent = mmss(left); else if (TAB === "games" && GAME === "bingo") draw();
  }
  /** Squares tapped but not saved yet, by function: they stay as tapped while the feed catches up. */
  var PEND = {};
  function pendMarks() {
    FEED.marks = FEED.marks || {};
    for (var fn in PEND) for (var c in PEND[fn]) {
      var mk = (FEED.marks[fn] || []).filter(function (x) { return x !== +c; });
      FEED.marks[fn] = PEND[fn][c].on ? mk.concat(+c) : mk;
    }
  }
  function bingo(m) {
    var list = D.events || [];
    if (!list.length) { m.innerHTML = '<div class="card empty">🎯 ' + esc(t("Bingo starts once the couple adds the functions. Check back soon!")) + "</div>"; return; }
    var e = bingoEvent(); gameFn = e.id;
    var size = sizeN(), free = freeN(), board = (D.bingo || {})[e.id] || [], marks = ((FEED.marks || {})[e.id] || []).slice();
    var lines = countLines(marks), full = marks.length > 0 && fullOf(marks), left = swapLeft(e.id);
    // Squares in a finished line glow gold; the one square missing from an almost-done line gets a hint.
    var done = function (i) { return i === free || marks.indexOf(i) >= 0; }, win = {}, hot = {};
    winLines().forEach(function (l) {
      var miss = l.filter(function (i) { return !done(i); });
      if (!miss.length) l.forEach(function (i) { win[i] = 1; }); else if (miss.length === 1) hot[miss[0]] = 1;
    });
    var hint = swapMode ? t("Tap a square you can't do to swap it for a new one.") : size === 3 ? t("Tap a square when you've done it. Three in a row is a bingo!") : t("Tap a square when you've done it. A full row, column or diagonal is a bingo!");
    var swapUi = !D.swapMins ? "" : swapMode ? '<button class="btn sm" data-swap>' + esc(t("Cancel")) + "</button>" : left > 0 ? '<span class="pill">🔄 ' + esc(t("Next swap in")) + ' <b data-swapt>' + mmss(left) + "</b></span>" : '<button class="btn sm ghost" data-swap>🔄 ' + esc(t("Swap a square")) + "</button>";
    var pct = Math.round((marks.length / cellsN()) * 100);
    var h = '<div class="card"><h2>🎯 ' + esc(t("Wedding bingo")) + '</h2><p class="mut">' + esc(hint) + "</p>" + prize("bingo") +
      (list.length > 1 ? '<div class="seg">' + list.map(function (x) { return '<button class="' + (x.id === e.id ? "on" : "") + '" aria-pressed="' + (x.id === e.id) + '" data-gfn="' + esc(x.id) + '">' + esc(x.ic ? x.ic + " " : "") + esc(x.n) + "</button>"; }).join("") + "</div>" : "") +
      '<div class="bstat"><span><b>' + marks.length + "</b> / " + cellsN() + " " + esc(t("squares")) + '</span><span class="sp"></span><span>🎯 <b>' + lines + "</b> " + esc(t(lines === 1 ? "line" : "lines")) + '</span></div><div class="prog"><span style="width:' + pct + '%"></span></div>' +
      '<div class="board s' + size + (swapMode ? " swapping" : "") + '">' + board.map(function (sq, i) {
        if (i === free) return '<div class="sq on free' + (win[i] ? " win" : "") + '">★<small>' + esc(t("Free")) + "</small></div>";
        var mk = marks.indexOf(i) >= 0;
        return '<button class="sq' + (mk ? " on" : "") + (win[i] ? " win" : "") + (hot[i] && !swapMode ? " hot" : "") + (i === justSwapped ? " new" : "") + '" aria-pressed="' + mk + '" data-sq="' + i + '">' + esc(sq) + "</button>";
      }).join("") + "</div>" +
      (full ? '<div class="bingo">🃏 ' + esc(t("Full house!")) + "</div>" : lines ? '<div class="bingo">BINGO!' + (lines > 1 ? " ×" + lines : "") + "</div>" : "") +
      (swapUi ? '<div class="row" style="justify-content:center;margin-top:12px">' + swapUi + "</div>" : "") + "</div>";
    justSwapped = -1;
    var lb = FEED.leaders || [];
    h += '<div class="card"><h2>🏆 ' + esc(t("Leaderboard")) + "</h2>" + (lb.length ? '<table class="lb">' + lb.map(function (x, i) { return "<tr" + (x.me ? ' class="me"' : "") + "><td>" + medal(i) + "</td><td>" + esc(x.name) + '</td><td style="text-align:right">' + x.lines + " " + esc(t(x.lines === 1 ? "line" : "lines")) + " · " + x.marks + " " + esc(t(x.marks === 1 ? "square" : "squares")) + "</td></tr>"; }).join("") + "</table>" : '<div class="empty">' + esc(t(READY ? "Be the first on the board!" : "Loading…")) + "</div>") + "</div>";
    m.innerHTML = h;
    Array.prototype.forEach.call(m.querySelectorAll("[data-gfn]"), function (b) { b.onclick = function () { gameFn = b.getAttribute("data-gfn"); ls.set("ga_gfn_" + D.slug, gameFn); swapMode = false; draw(); }; });
    var sw = $("[data-swap]", m); if (sw) sw.onclick = function () { swapMode = !swapMode; chime("tap"); draw(); };
    Array.prototype.forEach.call(m.querySelectorAll("[data-sq]"), function (b) {
      b.onclick = function () {
        var i = +b.getAttribute("data-sq");
        if (swapMode) { if (marks.indexOf(i) >= 0) { toast(t("You've done that one! Swap a square you haven't done yet.")); return; } doSwap(e, i); return; }
        var adding = marks.indexOf(i) < 0, mine = { on: adding };
        (PEND[e.id] = PEND[e.id] || {})[i] = mine; pendMarks(); chime("tap"); buzz(12); draw();
        var over = function () { if (PEND[e.id][i] === mine) delete PEND[e.id][i]; };
        api({ op: "bingo", fn: e.id, cell: i, on: adding, as: ls.get("ga_as") || "" }).then(function (r) {
          over(); FEED.marks[e.id] = r.marks; pendMarks(); draw();
          if (r.newFull) celebrate("🃏 " + t("Full house!"), e.n, "Full house at " + D.couple + "'s " + e.n + "! Every bingo square done 🃏🎉");
          else if (r.newLine) celebrate("🎉 BINGO!", e.n + " · ×" + r.lines, "BINGO! 🎉 I just got a line at " + D.couple + "'s " + e.n + "!");
          else if (adding) proofSheet(e, board[i]);
          return load(true);
        }).catch(function (err) {
          // The save failed, so the square goes back to how it was: the board never shows a mark the server lacks.
          if (PEND[e.id][i] === mine) { over(); FEED.marks[e.id] = (FEED.marks[e.id] || []).filter(function (x) { return x !== i; }).concat(adding ? [] : [i]); }
          chime("bad"); draw(); toast(err.message);
        });
      };
    });
  }
  function medal(i) { return i < 3 ? '<span class="md">' + ["🥇", "🥈", "🥉"][i] + "</span>" : '<span class="rk">' + (i + 1) + "</span>"; }
  function doSwap(e, i) {
    if (swapLeft(e.id) > 0) { toast(t("Next swap in") + " " + mmss(swapLeft(e.id))); return; }
    api({ op: "swap", fn: e.id, cell: i }).then(function (r) {
      D.bingo[e.id] = r.board; SWAP_AT[e.id] = Date.now(); swapMode = false; justSwapped = i; chime(); buzz(30);
      toast("🔄 " + t("New square!") + " " + r.square); draw(); return load(true);
    }).catch(function (err) {
      if (err.retryIn) SWAP_AT[e.id] = Date.now() - (D.swapMins * 60000 - err.retryIn);
      swapMode = false; chime("bad"); toast(err.message); draw();
    });
  }
  /** After marking a square: offer a camera shot as proof (it goes to the gallery like any camera photo). */
  function proofSheet(e, sq) {
    var used = (FEED.used || {})[e.id] || 0;
    if (!on("camera") || !(D.camOpen && D.camOpen[e.id]) || D.shots - used <= 0 || $(".sheet")) return;
    var o = document.createElement("div"); o.className = "sheet";
    o.innerHTML = '<div class="pcard"><b>📸 ' + esc(t("Snap a photo as proof?")) + '</b><p class="mut">“' + esc(sq) + "” · " + esc(t("uses 1 camera shot")) + '</p><div class="row" style="gap:8px;justify-content:center"><label class="btn"><input type="file" accept="image/*" capture="environment" class="hide" data-proof>' + esc(t("Snap")) + '</label><button class="btn ghost" data-x>' + esc(t("Skip")) + "</button></div></div>";
    document.body.appendChild(o);
    var close = function () { if (o.parentNode) o.remove(); }, timer = setTimeout(close, 9000);
    $("[data-x]", o).onclick = close;
    var inp = $("[data-proof]", o);
    inp.onclick = function () { clearTimeout(timer); };
    inp.onchange = function () { if (inp.files && inp.files[0]) shoot(e, inp.files[0]); close(); };
  }

  /* ----- quiz: how well do you know the couple? ----- */
  function quiz(m) {
    var Q = D.quiz || [], F = FEED.quiz || { ans: [], right: [] }, A = F.ans || [], R = F.right || [];
    var score = Q.filter(function (q, i) { return A[i] >= 0 && A[i] === R[i]; }).length, done = A.filter(function (a) { return a >= 0; }).length;
    var h = '<div class="card"><h2>🧠 ' + esc(t("How well do you know the couple?")) + "</h2>" +
      '<div class="bstat"><span>✅ <b>' + score + "</b> / " + Q.length + " " + esc(t("right")) + '</span><span class="sp"></span><span class="mut">' + (done < Q.length ? (Q.length - done) + " " + esc(t("to go")) : "🎉 " + esc(t("All done"))) + '</span></div><div class="prog"><span style="width:' + (Q.length ? Math.round((done / Q.length) * 100) : 0) + '%"></span></div>' + prize("quiz") +
      Q.map(function (q, i) {
        var a = A[i] == null ? -1 : A[i];
        return '<div class="qq' + (a < 0 ? "" : " done") + '"><div class="qh"><span class="qn">' + (i + 1) + "</span><b>" + esc(q.q) + '</b></div><div class="opts">' + q.o.map(function (o, k) {
          var L = '<i class="ol">' + "ABCDEFGH".charAt(k) + "</i>";
          if (a < 0) return '<button class="opt" data-q="' + i + '" data-c="' + k + '">' + L + esc(o) + "</button>";
          return '<div class="opt' + (k === R[i] ? " right" : k === a ? " wrong" : "") + '">' + (k === R[i] ? '<i class="ol">✓</i>' : k === a ? '<i class="ol">✕</i>' : L) + esc(o) + "</div>";
        }).join("") + "</div></div>";
      }).join("") + "</div>";
    var qb = FEED.quizBoard || [];
    if (qb.length) h += '<div class="card"><h2>🏅 ' + esc(t("Top quiz scores")) + '</h2><table class="lb">' + qb.map(function (x, i) { return "<tr" + (x.me ? ' class="me"' : "") + "><td>" + medal(i) + "</td><td>" + esc(x.name) + '</td><td style="text-align:right">' + x.n + " / " + Q.length + "</td></tr>"; }).join("") + "</table></div>";
    m.innerHTML = h;
    Array.prototype.forEach.call(m.querySelectorAll("[data-q]"), function (b) {
      b.onclick = function () {
        var i = +b.getAttribute("data-q"), c = +b.getAttribute("data-c");
        Array.prototype.forEach.call(m.querySelectorAll('[data-q="' + i + '"]'), function (x) { x.disabled = true; });
        api({ op: "quiz", i: i, c: c, as: ls.get("ga_as") || "" }).then(function (r) {
          FEED.quiz = FEED.quiz || { ans: [], right: [] }; FEED.quiz.ans[i] = c; FEED.quiz.right[i] = r.a;
          if (r.right) { chime(); buzz(25); toast("✅ " + t("Right!")); } else { chime("bad"); toast("❌ " + t("Not quite")); }
          draw();
          if (r.score === Q.length && FEED.quiz.ans.filter(function (x) { return x >= 0; }).length === Q.length) celebrate("🧠 " + r.score + " / " + Q.length, t("How well do you know the couple?"), "I got " + r.score + "/" + Q.length + " in the couple quiz at " + D.couple + "'s wedding! 🧠");
          return load(true);
        }).catch(function (err) { toast(err.message); load(true); });
      };
    });
  }

  /* ----- live polls and predictions ----- */
  function pollHtml(p) {
    var h = '<div class="poll" data-poll="' + esc(p.id) + '"><div class="pq"><span class="sp">' + (p.type === "guess" ? "🔮 " : "🗳️ ") + esc(p.q) + "</span>" + (p.closed ? '<span class="pill">' + esc(t("Closed")) + "</span>" : '<span class="livetag">' + esc(t("Live")) + "</span>") + "</div>";
    if (p.type === "guess") {
      if (p.answer != null) h += '<p><b>' + esc(t("Answer")) + ":</b> " + esc(p.answer) + (p.winners.length ? "<br><b>" + esc(t("Closest")) + ":</b> " + p.winners.map(esc).join(", ") : "") + "</p>" + (p.won ? '<div class="bingo" style="font-size:20px">🎉 ' + esc(t("You won!")) + " +10</div>" : "") + (p.mine != null ? '<p class="mut">' + esc(t("Your guess")) + ": " + esc(p.mine) + "</p>" : "");
      else if (p.closed) h += '<p class="mut">' + esc(t("Closed")) + (p.mine != null ? " · " + esc(t("Your guess")) + ": " + esc(p.mine) : "") + "</p>";
      else h += '<div class="send"><input class="inp" maxlength="30" data-guess placeholder="e.g. 7:45 pm, or 120" value="' + esc(p.mine == null ? "" : p.mine) + '"><button class="btn" data-g>' + esc(t("Send guess")) + "</button></div>";
    } else {
      h += '<div class="opts">' + p.o.map(function (o, k) {
        if (!p.counts) return '<button class="opt vote" data-v="' + k + '"' + (p.closed ? " disabled" : "") + ">" + esc(o) + "</button>";
        var pct = p.total ? Math.round((p.counts[k] / p.total) * 100) : 0;
        return '<button class="bar' + (p.mine === k ? " on" : "") + '" data-v="' + k + '"' + (p.closed ? " disabled" : "") + '><span style="width:' + pct + '%"></span><em>' + (p.mine === k ? "✓ " : "") + esc(o) + "</em><b>" + pct + "%</b></button>";
      }).join("") + "</div>";
    }
    return h + '<div class="mut" style="font-size:12px;margin-top:6px">' + p.total + " " + esc(t("votes")) + "</div></div>";
  }
  function bindPolls(m) {
    Array.prototype.forEach.call(m.querySelectorAll("[data-poll]"), function (box) {
      var id = box.getAttribute("data-poll");
      Array.prototype.forEach.call(box.querySelectorAll("[data-v]"), function (b) {
        b.onclick = function () {
          var c = +b.getAttribute("data-v"), all = box.querySelectorAll("[data-v]"), lock = function (x) { Array.prototype.forEach.call(all, function (o) { o.disabled = x; }); };
          chime("tap"); buzz(12); lock(true);
          api({ op: "vote", poll: id, c: c, as: ls.get("ga_as") || "" }).then(function () { return load(true); }).catch(function (err) { toast(err.message); }).then(function () { lock(false); });
        };
      });
      var g = $("[data-g]", box); if (g) g.onclick = function () {
        var v = $("[data-guess]", box).value.trim(); if (!v) return;
        g.disabled = true;
        api({ op: "vote", poll: id, g: v, as: ls.get("ga_as") || "" }).then(function () { sent("guess"); toast("🔮 " + v); chime(); return load(true); }).catch(function (err) { toast(err.message); g.disabled = false; });
      };
    });
  }
  function polls(m) {
    var P = FEED.polls || [];
    m.innerHTML = '<div class="card"><h2>🗳️ ' + esc(t("Live polls")) + "</h2>" + (P.length ? P.map(function (p) { return pollHtml(p); }).join("") : '<div class="empty">' + esc(t(READY ? "Polls appear here when the couple starts one." : "Loading…")) + "</div>") + "</div>";
    bindPolls(m);
  }

  /* ----- scavenger hunt ----- */
  function hunt(m) {
    var names = D.hunt || [], have = FEED.stamps || [], n = names.filter(function (x, i) { return have.indexOf(i) >= 0; }).length;
    m.innerHTML = '<div class="card"><h2>🗺️ ' + esc(t("Scavenger hunt")) + '</h2><p class="mut">' + esc(t("Find the QR codes at the venue and scan them with your phone camera.")) + "</p>" +
      '<div class="prog"><span style="width:' + (names.length ? Math.round((n / names.length) * 100) : 0) + '%"></span></div><p><b>' + n + " / " + names.length + "</b> " + esc(t("stamps")) + (n === names.length && n ? " · 🗺️ Explorer!" : "") + "</p>" +
      '<div class="stamps">' + names.map(function (x, i) { var ok = have.indexOf(i) >= 0; return '<div class="stamp' + (ok ? " on" : "") + '"><i>' + (ok ? "✓" : "?") + "</i><span>" + esc(x) + "</span></div>"; }).join("") + "</div></div>";
  }

  /* ----- song requests ----- */
  function songs(m) {
    var S = FEED.songs || [];
    m.innerHTML = '<div class="card"><h2>🎶 ' + esc(t("Song requests")) + '</h2><div class="send"><input class="inp" maxlength="80" data-song placeholder="' + esc(t("Request a song")) + '"><button class="btn" data-add>' + esc(t("Add")) + "</button></div>" +
      (S.length ? '<div class="songs">' + S.map(function (x) { return '<div class="song"><button class="up' + (x.mine ? " on" : "") + '" aria-pressed="' + !!x.mine + '" data-up="' + esc(x.id) + '">▲<b>' + x.votes + '</b></button><div class="sp"><b>' + esc(x.text) + '</b><div class="mut" style="font-size:12px">' + esc(x.name) + "</div></div></div>"; }).join("") + "</div>" : '<div class="empty">' + esc(t(READY ? "No requests yet. Add the first song!" : "Loading…")) + "</div>") + "</div>";
    var add = function () {
      var i = $("[data-song]", m), v = i.value.trim(), go = $("[data-add]", m); if (v.length < 2 || go.disabled) return;
      go.disabled = true;
      api({ op: "song", text: v, as: ls.get("ga_as") || "" }).then(function () { i.value = ""; sent("song"); chime(); return load(true); }).catch(function (e) { toast(e.message); }).then(function () { go.disabled = false; });
    };
    $("[data-add]", m).onclick = add;
    $("[data-song]", m).onkeydown = function (ev) { if (ev.key === "Enter" && !ev.isComposing) add(); };
    Array.prototype.forEach.call(m.querySelectorAll("[data-up]"), function (b) { b.onclick = function () { b.disabled = true; chime("tap"); buzz(10); api({ op: "song", id: b.getAttribute("data-up") }).then(function () { return load(true); }).catch(function (e) { toast(e.message); }).then(function () { b.disabled = false; }); }; });
  }

  /* ----- joota chupai ----- */
  var bidSide = "";
  function joota(m) {
    var J = FEED.joota || { bride: 0, groom: 0, deal: 0, mine: 0, n: 0 }, inr = function (n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); };
    var h = '<div class="card"><h2>👟 ' + esc(t("Joota chupai")) + '</h2><p class="mut">' + esc(t("The bride's side has hidden the groom's shoes! Bid what it should cost to get them back.")) + "</p>" +
      '<div class="joota"><div class="jb' + (D.side === "bride" ? " mine" : "") + '"><span>' + esc(t("Bride's side asks")) + "</span><b>" + inr(J.bride) + '</b></div><div class="vs">⚔️</div><div class="jg' + (D.side === "groom" ? " mine" : "") + '"><span>' + esc(t("Groom's side offers")) + "</span><b>" + inr(J.groom) + "</b></div></div>" +
      (J.n ? '<p class="mut" style="text-align:center;margin:0 0 6px">' + J.n + " " + esc(t(J.n === 1 ? "bid" : "bids")) + (J.bride && J.groom && !J.deal ? " · " + esc(t("Gap")) + " " + inr(Math.abs(J.bride - J.groom)) : "") + "</p>" : "");
    if (J.deal) h += '<div class="bingo">🤝 ' + esc(t("Deal done!")) + " " + inr(J.deal) + "</div>";
    else {
      if (!D.side) h += '<div class="chips" style="margin:10px 0"><button class="chip' + (bidSide === "bride" ? " on" : "") + '" data-bs="bride">' + esc(t("Bride's side")) + '</button><button class="chip' + (bidSide === "groom" ? " on" : "") + '" data-bs="groom">' + esc(t("Groom's side")) + "</button></div>";
      h += '<div class="send"><input class="inp" type="number" min="1" inputmode="numeric" data-amt placeholder="' + esc(t("Your bid (₹)")) + '" value="' + (J.mine || "") + '"><button class="btn" data-bid>' + esc(t("Bid")) + "</button></div>";
    }
    m.innerHTML = h + "</div>";
    Array.prototype.forEach.call(m.querySelectorAll("[data-bs]"), function (b) { b.onclick = function () { bidSide = b.getAttribute("data-bs"); draw(); }; });
    var b = $("[data-bid]", m); if (b) b.onclick = function () {
      var amt = parseInt($("[data-amt]", m).value, 10); if (!(amt > 0)) return;
      b.disabled = true;
      api({ op: "bid", amt: amt, side: bidSide, as: ls.get("ga_as") || "" }).then(function () { sent("amt"); chime(); buzz(20); toast("👟 " + inr(amt)); return load(true); }).catch(function (e) { toast(e.message); }).then(function () { b.disabled = false; });
    };
  }

  /* ----- scores: the two sides and every family ----- */
  function sidesHtml(sd) {
    var tot = (sd.bride || 0) + (sd.groom || 0), pct = tot ? Math.round((sd.bride / tot) * 100) : 50;
    return '<h2>⚔️ ' + esc(t("Bride's side vs groom's side")) + '</h2><div class="row sides"><div class="sp"><span>' + esc(t("Bride's side")) + "</span><b>" + (sd.bride || 0) + '</b></div><div style="text-align:right"><span>' + esc(t("Groom's side")) + "</span><b>" + (sd.groom || 0) + '</b></div></div><div class="tug"><span style="width:' + pct + '%"></span></div>';
  }
  function scoresTab(m) {
    var B = FEED.board || [], me = FEED.me;
    var h = FEED.sides ? '<div class="card">' + sidesHtml(FEED.sides) + "</div>" : "";
    if (me && me.pts) h += scoreCard().replace(/<button[^]*?<\/button>/, "");
    // The top three stand on a podium (2nd, 1st, 3rd); everyone else is in the table under it.
    var pod = B.length >= 3 ? '<div class="podium">' + [1, 0, 2].map(function (i) {
      var x = B[i];
      return '<div class="pp p' + (i + 1) + (x.me ? " me" : "") + '"><i>' + ["🥇", "🥈", "🥉"][i] + "</i><b>" + esc(x.name) + "</b><span>" + x.pts + " " + esc(pts(x.pts)) + '</span><div class="step">' + (i + 1) + "</div></div>";
    }).join("") + "</div>" : "";
    var rest = pod ? B.slice(3) : B, off = pod ? 3 : 0;
    h += '<div class="card"><h2>🏆 ' + esc(t("Family leaderboard")) + "</h2>" + prize("overall") + (B.length ? pod + (rest.length ? '<table class="lb">' + rest.map(function (x, j) {
      var i = j + off, up = PREV_RANK && PREV_RANK[x.name] != null && i < PREV_RANK[x.name];
      return "<tr class=\"" + (x.me ? "me " : "") + (up ? "up" : "") + "\"><td>" + medal(i) + "</td><td>" + esc(x.name) + (x.title ? '<div class="mut" style="font-size:12px">' + esc(tt(x.title)) + "</div>" : "") + '</td><td style="text-align:right"><b>' + x.pts + "</b> " + esc(pts(x.pts)) + "</td></tr>";
    }).join("") + "</table>" : "") : '<div class="empty">' + esc(t(READY ? "Be the first on the board!" : "Loading…")) + "</div>") + "</div>";
    PREV_RANK = {}; B.forEach(function (x, i) { PREV_RANK[x.name] = i; });
    h += '<div class="card"><h3>' + esc(t("How to earn points")) + '</h3><div class="kv" style="font-size:14px">' + [["🎯", "Bingo", "1 a square · 5 a line · 10 a full card"], ["🧠", "Quiz", "3 a right answer"], ["📸", "Camera", "1 a photo"], ["🗺️", "Hunt", "3 a stamp"], ["🗳️", "Polls", "1 a vote · 10 for the closest guess"], ["💌", "Blessing", "2"], ["🎶", "Songs", "1 a request (up to 3)"]].map(function (x) { return "<span>" + x[0] + " " + esc(t(x[1])) + "</span><div>" + esc(t(x[2])) + "</div>"; }).join("") + "</div></div>";
    m.innerHTML = h;
  }

  /* ---------- the feed ---------- */
  var loading = null, RAW = "";
  function load(force) {
    if (loading) return force ? loading.then(function () { return load(true); }) : loading;
    loading = api({ op: "feed" }).then(function (f) {
      var el = document.activeElement, typing = !force && el && /INPUT|TEXTAREA/.test(el.tagName) && el.type !== "file";
      var raw = JSON.stringify(f), same = raw === RAW;
      FEED = f; RAW = raw; pendMarks();
      if (f.camOpen) D.camOpen = f.camOpen;
      if (!READY) { READY = true; same = false; }
      if (!same && !typing && (force || !busy)) draw();
      refresh(f.rev);
    }).catch(function () {}).then(function () { loading = null; });
    return loading;
  }
  /** Every 12 seconds, or every 5 while a function is live or a poll is open, so races and polls feel live. */
  function tick() {
    var fast = liveEvent() || (FEED.polls || []).some(function (p) { return !p.closed; });
    setTimeout(function () { if (!document.hidden) load(); tick(); }, fast ? 5000 : 12000);
  }

  /* ---------- the join page (/w/<link>): people without a family link ---------- */
  function joinPage() {
    document.body.className = "join";
    var stamp = /^#s=([\w.-]+)$/.exec(location.hash || ""), mine = ls.get("ga_key_" + D.slug);
    if (stamp && mine) { location.replace("/w/" + encodeURIComponent(D.slug) + "/" + encodeURIComponent(mine) + "#s=" + stamp[1]); return; }
    var saved = ls.get("ga_join_" + D.slug);
    var m = document.createElement("div"); m.className = "wrap";
    m.innerHTML = '<div class="hero"><div class="k">' + esc(t("Wedding app")) + '</div><h1 class="serif">' + esc(D.b) + ' <span class="amp">&amp;</span> ' + esc(D.g) + '</h1><div class="d">' + esc(nice(D.date).split(" · ")[0]) + "</div></div>" +
      (stamp ? '<div class="card"><h2>🗺️ ' + esc(t("Scavenger hunt")) + "</h2><p>" + esc(t("Open your family's wedding app link first (from WhatsApp), then scan this code again to collect the stamp.")) + "</p></div>" : "") +
      '<div class="card"><h2>' + esc(t("Open your wedding app")) + "</h2><p>" + esc(t("The couple sends each family its own link on WhatsApp. Open that link to see your functions, venues and more.")) + "</p>" +
      (D.joins ? '<p class="mut">' + esc(t("No link? Ask to join and the couple will let you in.")) + '</p></div><div class="card" id="j"></div>' : "</div>");
    document.body.innerHTML = '<div class="top"><b class="serif">' + esc(D.couple || D.b + " & " + D.g) + '</b><span><button class="lang" data-lang>' + (LANG === "hi" ? "English" : "हिंदी") + "</button></span></div>"; document.body.appendChild(m); devBar();
    $("[data-lang]").onclick = function () { LANG = LANG === "hi" ? "en" : "hi"; ls.set("ga_lang", LANG); clearTimeout(waitTimer); joinPage(); };
    var box = $("#j"); if (!box) return;
    if (saved) { waiting(box, saved); return; }
    box.innerHTML = '<h2>' + esc(t("Ask to join")) + '</h2><label class="field">' + esc(t("Your name")) + '<input class="inp" maxlength="60" data-name></label><div class="field">' + esc(t("You are from")) + '<div class="chips" style="margin-top:6px"><button class="chip" data-side="bride">' + esc(t("Bride's side")) + '</button><button class="chip" data-side="groom">' + esc(t("Groom's side")) + "</button></div></div>" +
      '<label class="field">' + esc(t("Phone (optional, so the couple knows you)")) + '<input class="inp" type="tel" maxlength="20" data-phone></label><label class="field">' + esc(t("A note (optional)")) + '<input class="inp" maxlength="200" data-note></label><button class="btn wide" data-ask>' + esc(t("Ask to join")) + "</button>";
    var side = "";
    Array.prototype.forEach.call(box.querySelectorAll("[data-side]"), function (b) { b.onclick = function () { side = b.getAttribute("data-side"); Array.prototype.forEach.call(box.querySelectorAll("[data-side]"), function (x) { x.classList.toggle("on", x === b); }); }; });
    $("[data-ask]", box).onclick = function (ev) {
      var name = $("[data-name]", box).value.trim(); if (name.length < 2) { toast(t("Please enter your name")); return; }
      var go = ev.currentTarget; go.disabled = true; // the event forgets its button once this function ends
      fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "join", name: name, side: side, phone: $("[data-phone]", box).value, note: $("[data-note]", box).value }) })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(t(j.error || "Couldn't send. Please try again.")); return j; }); })
        .then(function (j) { ls.set("ga_join_" + D.slug, j.key); waiting(box, j.key); })
        .catch(function (e) { toast(e.message); go.disabled = false; });
    };
  }
  var waitTimer = 0;
  function waiting(box, key) {
    box.innerHTML = '<h2>' + esc(t("Request sent")) + " 🙏</h2><p>" + esc(t("The couple will let you in soon. Keep this page open or come back to this link later.")) + '</p><p class="mut" data-st>' + esc(t("Checking…")) + "</p>";
    var check = function () {
      fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ op: "feed", key: key }) }).then(function (r) {
        if (r.ok) { location.href = "/w/" + encodeURIComponent(D.slug) + "/" + encodeURIComponent(key); return; }
        if (r.status === 409) { var s = $("[data-st]", box); if (s) s.textContent = t("Waiting for the couple…"); waitTimer = setTimeout(check, 15000); return; }
        // Only a clear "no" ends it; a busy or restarting server is asked again.
        if (r.status !== 403) { waitTimer = setTimeout(check, 20000); return; }
        try { localStorage.removeItem("ga_join_" + D.slug); } catch (e) {}
        box.innerHTML = "<h2>" + esc(t("Not this time")) + "</h2><p>" + esc(t("The couple hasn't let this request in. Please message them directly.")) + "</p>";
      }).catch(function () { waitTimer = setTimeout(check, 20000); });
    };
    check();
  }

  /* ---------- the venue screen (/w/<link>/<screen key>): a projector or TV cycles through photos, scores, polls and blessings ---------- */
  function screenPage() {
    document.body.className = "screen";
    document.body.innerHTML = '<div class="scr"><div class="scrtop"><b class="serif">' + esc(D.couple) + '</b><span data-clock></span></div><div class="scrmain" id="sm"><div class="scrhello serif">' + esc(D.b) + " &amp; " + esc(D.g) + '</div></div><div class="scrfoot" data-foot></div></div>';
    var S = {}, slide = 0, pic = 0, bl = 0;
    var kinds = function () {
      var k = [];
      if ((S.gallery || []).length) k.push("photos");
      if ((S.board || []).length) k.push("scores");
      if ((S.polls || []).length) k.push("poll");
      if ((S.blessings || []).length) k.push("bless");
      if ((S.gallery || []).length > 6) k.push("photos");
      if ((S.songs || []).length) k.push("songs");
      if (S.joota && (S.joota.bride || S.joota.groom || S.joota.deal)) k.push("joota");
      return k.length ? k : ["hello"];
    };
    var inr = function (n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); };
    function paint() {
      var ks = kinds(), k = ks[slide % ks.length], el = $("#sm"), h = "";
      if (k === "photos") {
        var g = S.gallery, few = [];
        for (var i = 0; i < Math.min(5, g.length); i++) few.push(g[(pic + i) % g.length]);
        pic += few.length;
        h = '<div class="collage">' + few.map(function (p, i) { return '<figure class="c' + i + '"><img src="' + esc(p.d || p.t) + '" alt=""><figcaption>' + esc(p.by) + "</figcaption></figure>"; }).join("") + "</div>";
      } else if (k === "scores") {
        h = '<h2 class="serif">🏆 Family leaderboard</h2>' + (S.sides ? '<div class="tug big"><span style="width:' + ((S.sides.bride + S.sides.groom) ? Math.round((S.sides.bride / (S.sides.bride + S.sides.groom)) * 100) : 50) + '%"></span></div><div class="row"><b class="sp">Bride\'s side · ' + S.sides.bride + "</b><b>" + S.sides.groom + " · Groom's side</b></div>" : "") +
          '<ol class="sboard">' + S.board.map(function (x) { return "<li><b>" + esc(x.name) + "</b><span>" + esc(x.title) + "</span><em>" + x.pts + "</em></li>"; }).join("") + "</ol>";
      } else if (k === "poll") {
        var p = S.polls[0];
        h = '<h2 class="serif">' + (p.type === "guess" ? "🔮 " : "🗳️ ") + esc(p.q) + "</h2>" + (p.type === "guess" ? (p.answer != null ? '<p class="huge">' + esc(p.answer) + "</p><p>Closest: " + p.winners.map(esc).join(", ") + "</p>" : '<p class="huge">' + p.total + " guesses</p><p>Make yours in the wedding app!</p>") :
          '<div class="sbars">' + p.o.map(function (o, i) { var pct = p.total ? Math.round((p.counts[i] / p.total) * 100) : 0; return '<div class="sbar"><span style="width:' + pct + '%"></span><em>' + esc(o) + "</em><b>" + pct + "%</b></div>"; }).join("") + "</div><p>" + p.total + " votes · vote in the wedding app</p>");
      } else if (k === "bless") {
        var B = S.blessings, few2 = [];
        for (var j = 0; j < Math.min(3, B.length); j++) few2.push(B[(bl + j) % B.length]);
        bl += few2.length;
        h = '<h2 class="serif">💌 Blessings</h2>' + few2.map(function (x) { return '<blockquote>“' + esc(x.text) + "”<cite>— " + esc(x.name) + "</cite></blockquote>"; }).join("");
      } else if (k === "songs") {
        h = '<h2 class="serif">🎶 Most-wanted songs</h2><ol class="sboard">' + S.songs.map(function (x) { return "<li><b>" + esc(x.text) + "</b><span>" + esc(x.name) + "</span><em>▲ " + x.votes + "</em></li>"; }).join("") + "</ol>";
      } else if (k === "joota") {
        h = '<h2 class="serif">👟 Joota chupai</h2>' + (S.joota.deal ? '<p class="huge">🤝 ' + inr(S.joota.deal) + "</p><p>Deal done!</p>" : '<div class="joota big"><div><span>Bride\'s side asks</span><b>' + inr(S.joota.bride) + '</b></div><div class="vs">⚔️</div><div><span>Groom\'s side offers</span><b>' + inr(S.joota.groom) + "</b></div></div>");
      } else h = '<div class="scrhello serif">' + esc(D.b) + " &amp; " + esc(D.g) + '</div><p>Open your family\'s wedding app to play bingo, vote in polls and share photos. They show up here!</p>';
      el.innerHTML = h; el.className = "scrmain"; void el.offsetWidth; el.className = "scrmain fade";
    }
    function feedS() {
      return api({ op: "screen" }).then(function (j) {
        var first = !S.board; S = j;
        var n = (S.news || [])[0]; $("[data-foot]").textContent = n ? "📣 " + n.text : "";
        if (first) paint();
      }).catch(function (e) { $("#sm").innerHTML = '<p>' + esc(e.message) + "</p>"; });
    }
    var clock = function () { var d = new Date(); $("[data-clock]").textContent = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); };
    clock(); setInterval(clock, 20000);
    feedS(); setInterval(feedS, 10000);
    setInterval(function () { slide++; paint(); }, 9000);
    document.body.onclick = function () { var r = document.documentElement; if (!document.fullscreenElement && r.requestFullscreen) r.requestFullscreen().catch(function () {}); };
  }


  /* ---------- start ---------- */
  if (D.mode === "join") { joinPage(); return; }
  if (D.mode === "screen") { screenPage(); return; }
  var h = (location.hash || "").slice(1), stampCode = /^s=([\w.-]+)$/.exec(h);
  if (TABS.some(function (x) { return x[0] === h; })) TAB = h;
  if (stampCode) { history.replaceState(null, "", location.pathname); if (on("games")) { TAB = "games"; GAME = "hunt"; } }
  shell();
  load().then(function () {
    if (!stampCode || !on("games")) return;
    api({ op: "stamp", s: stampCode[1] }).then(function (r) {
      if (r.already) toast("✅ " + r.name + " · " + r.have + "/" + r.total);
      else celebrate("🗺️ " + r.name, r.have + " / " + r.total + " " + t("stamps"), "I found the " + r.name + " stamp at " + D.couple + "'s wedding! 🗺️");
      return load(true);
    }).catch(function (e) { toast(e.message); });
  });
  tick();
  setInterval(swapTick, 1000);
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
})();
