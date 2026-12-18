/* Ad 5 · "Booking website" — your own page, guests book direct on WhatsApp, no commission. */
(() => {
  const URL = "pandoratemplates.com/h/pine-view-stays";
  /** an illustrated stand-in for a listing photo: hills, pines and a cottage at golden hour */
  const photo = (h) => `<div style="position:relative;height:${h}px;overflow:hidden;background:linear-gradient(180deg,#f7c98b 0%,#f3dcb8 45%,#e9eef0 100%)">
      <div style="position:absolute;left:62%;top:18%;width:${h * 0.22}px;height:${h * 0.22}px;border-radius:50%;background:#fff1c9;box-shadow:0 0 40px 10px rgba(255,236,190,0.8)"></div>
      <div style="position:absolute;left:-10%;right:-10%;bottom:28%;height:55%;background:#8fa9a3;clip-path:polygon(0 100%,18% 30%,32% 62%,52% 10%,70% 55%,85% 28%,100% 70%,100% 100%)"></div>
      <div style="position:absolute;left:-10%;right:-10%;bottom:12%;height:45%;background:#5f8a7e;clip-path:polygon(0 100%,0 55%,22% 35%,40% 60%,62% 30%,80% 58%,100% 40%,100% 100%)"></div>
      <div style="position:absolute;left:0;right:0;bottom:0;height:22%;background:#3f6b5f"></div>
      ${[8, 16, 74, 84, 92].map((x, i) => `<div style="position:absolute;left:${x}%;bottom:${12 + (i % 2) * 3}%;width:${h * 0.12}px;height:${h * 0.3}px;background:#24493f;clip-path:polygon(50% 0,100% 100%,0 100%)"></div>`).join("")}
      <div style="position:absolute;left:38%;bottom:14%;width:${h * 0.42}px;height:${h * 0.24}px;background:#f6efe3;box-shadow:0 6px 14px rgba(0,0,0,0.25)">
        <div style="position:absolute;left:-8%;right:-8%;top:-${h * 0.13}px;height:${h * 0.14}px;background:#a4472a;clip-path:polygon(50% 0,100% 100%,0 100%)"></div>
        <div style="position:absolute;left:14%;top:28%;width:22%;height:32%;background:#f2c86b"></div>
        <div style="position:absolute;right:14%;top:28%;width:22%;height:32%;background:#f2c86b"></div>
        <div style="position:absolute;left:43%;bottom:0;width:16%;height:46%;background:#7a4a2c"></div></div></div>`;

  E.ad({
    id: "05-booking-website",
    title: "HostBook: your own booking website, no commission",
    voice: "af_heart",
    music: { bpm: 96, key: 65, mood: "calm" },
    scenes: [
      {
        name: "commission",
        min: 7,
        vo: "Your returning guests love your place. So why are you still paying commission every time they book?",
        build(S) {
          const hl = S.add(E.headline("Returning guests,\nstill paying *commission?*", { size: 42, top: 70 }));
          const card = S.add(`<div class="card abs center-x" style="top:270px;width:400px;padding:22px">
              <div style="display:flex;align-items:center;gap:12px"><div style="width:48px;height:48px;border-radius:50%;background:var(--mist);display:grid;place-items:center;font:600 18px/1 Poppins;color:var(--teal)">M</div>
              <div><div style="font:600 17px/1.2 Poppins">Meera Iyer <span class="tag" style="margin-left:6px">4th stay</span></div><div style="font:400 12px/1.3 Poppins;color:var(--muted)">Booked again through a platform</div></div></div>
              <div style="display:flex;justify-content:space-between;margin-top:18px;font:500 15px/1 Poppins"><span>Booking</span><span>₹9,600</span></div>
              <div class="cut" style="display:flex;justify-content:space-between;margin-top:12px;font:600 15px/1 Poppins;color:var(--rust)"><span>Platform commission</span><span>− ₹ ? ? ?</span></div>
              <div style="height:1px;background:var(--line);margin:14px 0"></div>
              <div style="display:flex;justify-content:space-between;font:600 17px/1 Poppins"><span>You keep</span><span class="keep">less</span></div></div>`);
          const cut = card.querySelector(".cut");
          const coins = Array.from({ length: 7 }, (_, i) => S.add(`<div class="abs" style="left:${200 + (i % 4) * 34}px;top:540px;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ffe08a,#e9a23b 60%,#b9781f);border:2px solid #b9781f;display:grid;place-items:center;font:700 14px/1 Poppins;color:#8a5a12">₹</div>`));
          const heart = S.add(`<div class="abs" style="left:398px;top:250px;font-size:0">${E.ico("star", 40, "#e9a23b", 2)}</div>`);
          S.sfx("pop", 0.5, { gain: 0.5 });
          S.sfx("error", 2.4, { gain: 0.35 });
          coins.forEach((_, i) => S.sfx("drop", 2.7 + i * 0.12, { gain: 0.25 }));
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(card, t, 0.4, 0.6, { y: 40 });
            E.enter(heart, t, 1.2, 0.5, { s: 0.2, r: -40 }, "back");
            E.enter(cut, t, 2.3, 0.4, { x: 20 });
            E.set(cut, { o: E.p(t, 2.3, 2.6), x: t > 2.3 && t < 3 ? Math.sin(t * 50) * 2 : 0 });
            coins.forEach((c, i) => {
              const a = 2.7 + i * 0.12;
              const k = E.p(t, a, a + 1.0, "in");
              E.set(c, { o: E.p(t, a, a + 0.1) * (1 - E.p(t, a + 0.7, a + 1.0)), y: k * 360, x: (i - 3) * 20 * k, r: k * 200 * (i % 2 ? 1 : -1) });
            });
          };
        },
      },
      {
        name: "what-if",
        min: 4.5,
        tr: "wipe",
        bg: "linear-gradient(180deg,#1f5f5b,#174744)",
        vo: "What if they could book you directly?",
        build(S) {
          const hl = S.add(E.headline("What if they booked\n*you,* directly?", { size: 50, top: 360, color: "#fff" }));
          hl.querySelectorAll(".bar").forEach((b) => (b.style.opacity = "0.9"));
          S.sfx("impact", 0.3, { gain: 0.5 });
          return (t) => { E.words(hl, t, 0.2, { stagger: 0.1 }); E.set(hl, { s: 1 + t * 0.01 }); };
        },
      },
      {
        name: "site",
        min: 9.5,
        tr: "wipe",
        bg: "var(--sand)",
        vo: "HostBook gives you your own booking page, for free. Your photos, prices and free dates, at your own link.",
        build(S) {
          const hl = S.add(E.headline("Your own\n*booking website*", { size: 44, top: 56 }));
          const inner = `<div style="background:#fff;height:100%">
              <div style="padding:34px 10px 8px;background:#f1ece3"><div class="url" style="background:#fff;border-radius:10px;padding:7px 10px;font:500 9.5px/1.2 Poppins;color:#3e4a4e;display:flex;gap:6px;align-items:center;min-height:26px">${E.ico("lock", 10, "#2e8b57")}<span class="u"></span></div></div>
              <div class="pg" style="opacity:0">
                <div style="display:flex;align-items:center;gap:6px;padding:8px 10px;font:400 13px/1 DM Serif Display">${E.icon(18)}Pine View Stays</div>
                <div class="hero">${photo(160)}</div>
                <div style="padding:10px 12px">
                  <div class="serif" style="font-size:19px">Pine View 2BHK</div>
                  <div style="font:400 10px/1.4 Poppins;color:var(--muted)">Shimla · 2 bedrooms · up to 4 guests</div>
                  <div style="display:flex;gap:5px;margin-top:8px">${["Mountain view", "Wi-Fi", "Kitchen"].map((x) => `<span class="tag">${x}</span>`).join("")}</div>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px"><div><span class="serif" style="font-size:18px">₹3,200</span><span style="font:400 10px/1 Poppins;color:var(--muted)"> a night</span></div><span class="pill" style="background:var(--teal);color:#fff;font-size:10px;padding:7px 10px">Check dates</span></div>
                  <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:12px">${[110, 200, 290].map((h) => `<div style="border-radius:8px;overflow:hidden;height:52px;filter:hue-rotate(${h - 200}deg) saturate(0.9)">${photo(52)}</div>`).join("")}</div>
                </div></div></div>`;
          const ph = S.add(E.phone({ inner, top: 200, demo: false }));
          const u = ph.querySelector(".u"), pg = ph.querySelector(".pg"), hero = ph.querySelector(".hero");
          const pills = [["camera", "Your photos", 26, 330], ["rupee", "Your prices", 360, 450], ["calendar", "Your free dates", 26, 600]].map(([ic, txt, x, y]) => S.add(`<div class="chip" style="left:${x}px;top:${y}px">${E.ico(ic, 18, "#1f5f5b")}${txt}</div>`));
          const free = S.add(`<div class="abs center-x" style="top:800px;width:480px;text-align:center;font:500 15px/1.4 Poppins;color:var(--teal-deep)">Free with HostBook · no website builder needed</div>`);
          S.sfx("type", 0.7, { dur: 1.3, gain: 0.35 });
          S.sfx("swoosh", 2.1, { gain: 0.35 });
          [3.0, 3.8, 4.6].forEach((a) => S.sfx("pop", a, { gain: 0.5 }));
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(ph, t, 0.2, 0.7, { y: 240 }, "out5");
            E.type(u, t, 0.7, URL, 30, t < 2.2);
            E.set(pg, { o: E.p(t, 2.1, 2.5), y: 20 * (1 - E.p(t, 2.1, 2.6)) });
            E.set(hero, { s: 1.1 - 0.1 * E.p(t, 2.1, 5, "out") });
            hero.style.overflow = "hidden";
            pills.forEach((p, i) => E.enter(p, t, 3.0 + i * 0.8, 0.5, { s: 0.6, x: i === 1 ? 30 : -30 }, "back"));
            E.enter(free, t, 5.4, 0.5, { y: 10 });
          };
        },
      },
      {
        name: "dates",
        min: 7.5,
        vo: "Guests check your free dates, and see the price for their whole stay.",
        build(S) {
          const hl = S.add(E.headline("Free dates and\n*the price,* upfront", { size: 44, top: 60 }));
          const booked = [3, 4, 5, 11, 12, 24, 25, 26];
          const card = S.add(`<div class="card abs" style="left:56px;top:210px;width:428px;padding:20px">
              <div style="display:flex;justify-content:space-between;align-items:center"><div class="serif" style="font-size:22px">December 2026</div><div style="font:500 12px/1 Poppins;color:var(--muted)">Check dates</div></div>
              <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:14px;font:600 10px/1 Poppins;color:var(--muted);text-align:center">${["M", "T", "W", "T", "F", "S", "S"].map((d) => `<div>${d}</div>`).join("")}</div>
              <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:8px"><div></div>${Array.from({ length: 31 }, (_, i) => {
                const d = i + 1, b = booked.includes(d);
                return `<div class="d d${d}" style="height:44px;border-radius:10px;display:grid;place-items:center;font:500 14px/1 Poppins;${b ? "color:#bbb;text-decoration:line-through" : "color:var(--ink);background:#f6f1e9"}">${d}</div>`;
              }).join("")}</div>
              <div style="font:400 11px/1.3 Poppins;color:var(--muted);margin-top:10px">Crossed-out nights are booked</div></div>`);
          const sel = [18, 19, 20, 21].map((d) => card.querySelector(".d" + d));
          const sum = S.add(`<div class="card abs" style="left:56px;top:680px;width:428px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center">
              <div><div style="font:600 16px/1.2 Poppins">18 Dec → 21 Dec</div><div style="font:400 12px/1.3 Poppins;color:var(--muted)">3 nights · 2 guests</div></div>
              <div class="serif" style="font-size:30px">₹9,600</div></div>`);
          const fine = S.add(`<div class="abs center-x fineprint" style="top:782px;width:440px;text-align:center">You book directly with the host. No booking fee.</div>`);
          const tap = E.tapEls(S.el);
          S.sfx("tap", 1.6, { gain: 0.6 });
          S.sfx("tap", 2.6, { gain: 0.6 });
          S.sfx("pop", 2.9, { gain: 0.5 });
          S.sfx("cash", 3.3, { gain: 0.45 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(card, t, 0.3, 0.6, { y: 40 });
            const a = E.center(sel[0]), b = E.center(sel[3]);
            E.tapAnim(tap.finger, tap.ripple, t, 1.6, a.x, a.y);
            if (t > 1.9) E.tapAnim(tap.finger, tap.ripple, t, 2.6, b.x, b.y, a);
            sel.forEach((el, i) => {
              const on = (i === 0 && t >= 1.6) || t >= 2.6 + (i === 3 ? 0 : i * 0.05);
              el.style.background = on ? (i === 0 || i === 3 ? "var(--teal)" : "var(--mist)") : "#f6f1e9";
              el.style.color = on && (i === 0 || i === 3) ? "#fff" : "var(--ink)";
            });
            E.enter(sum, t, 2.9, 0.5, { y: 30 }, "back");
            E.enter(fine, t, 3.4, 0.5, {});
          };
        },
      },
      {
        name: "whatsapp",
        min: 8.5,
        vo: "Then they message you on WhatsApp to book. No middleman. No commission.",
        build(S) {
          const hl = S.add(E.headline("They book you\n*on WhatsApp*", { size: 46, top: 60 }));
          const btn = S.add(`<div class="abs center-x" style="top:200px;width:360px;text-align:center"><span class="btn" style="background:var(--wa);font-size:17px;padding:15px 24px">${E.ico("message", 20, "#fff")} Send enquiry on WhatsApp</span></div>`);
          const chat = S.add(`<div class="chat" style="left:90px;top:290px;width:360px;height:470px;border-radius:28px;box-shadow:0 30px 60px -24px rgba(0,0,0,0.45)">
              <div class="top"><div class="av" style="background:var(--teal);color:#fff">P</div><div>Pine View Stays<small>online</small></div></div>
              <div class="msgs">
                <div class="bubble out m1" style="font-size:12.5px">Hi Pine View Stays! I'd like to book Pine View 2BHK.<br>Dates: 18 Dec to 21 Dec (3 nights)<br>Guests: 2<br>Name: Meera<br><span style="color:#667781">(from ${URL})</span><span class="meta">7:12 pm</span></div>
                <div class="bubble m2" style="font-size:12.5px">Hi Meera, lovely to have you back! Those dates are yours. Sending payment details now.<span class="meta">7:14 pm</span></div>
              </div></div>`);
          const m1 = chat.querySelector(".m1"), m2 = chat.querySelector(".m2");
          const stamp = S.add(`<div class="abs" style="left:300px;top:690px"><span class="pill" style="background:var(--leaf);color:#fff;font-size:16px;padding:10px 16px">${E.ico("check", 18, "#fff", 3)} 0% commission</span></div>`);
          const tap = E.tapEls(S.el);
          S.sfx("tap", 0.9, { gain: 0.6 });
          S.sfx("send", 1.5, { gain: 0.6 });
          S.sfx("ding", 3.2, { gain: 0.6 });
          S.sfx("impact", 4.3, { gain: 0.45 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(btn, t, 0.2, 0.5, { y: 20 }, "back", { at: 1.2, y: -10 });
            const c = E.center(btn.firstElementChild);
            E.tapAnim(tap.finger, tap.ripple, t, 0.9, c.x, c.y);
            E.enter(chat, t, 1.1, 0.6, { y: 80, s: 0.95 });
            E.enter(m1, t, 1.5, 0.45, { y: 16, s: 0.95 });
            E.enter(m2, t, 3.2, 0.45, { y: 16, s: 0.95 });
            E.enter(stamp, t, 4.3, 0.45, { s: 2, r: -10, blur: 4 }, "out5");
          };
        },
      },
      {
        name: "share",
        min: 8,
        vo: "Put your link in your Instagram bio, your WhatsApp status, or send it to past guests.",
        build(S) {
          const hl = S.add(E.headline("Share one link\n*everywhere*", { size: 46, top: 60 }));
          const link = S.add(`<div class="abs center-x" style="top:212px;width:480px;text-align:center"><span class="url-pill" style="font-size:15px">${E.ico("link", 16, "#174744")}${URL}</span></div>`);
          const profile = S.add(`<div class="card abs" style="left:36px;top:300px;width:468px;padding:18px;display:flex;gap:16px;align-items:center">
              <div style="width:76px;height:76px;border-radius:50%;padding:3px;background:conic-gradient(#e9a23b,#c4552d,#3b1f4a,#e9a23b)"><div style="width:100%;height:100%;border-radius:50%;overflow:hidden;border:3px solid #fff">${photo(64)}</div></div>
              <div style="flex:1"><div style="font:600 16px/1.2 Poppins">pineviewstays</div><div style="font:400 12px/1.4 Poppins;color:#444;margin-top:4px">Cosy 2BHK homestay in the Shimla hills. Book direct:</div><div style="font:600 12px/1.4 Poppins;color:#1d4e9e">${URL}</div></div></div>`);
          const status = S.add(`<div class="abs" style="left:36px;top:470px;width:220px;height:300px;border-radius:22px;overflow:hidden;box-shadow:0 20px 40px -20px rgba(0,0,0,0.4)">${photo(300)}
              <div style="position:absolute;left:12px;right:12px;top:12px;height:3px;border-radius:2px;background:rgba(255,255,255,0.5)"><div style="width:60%;height:100%;background:#fff"></div></div>
              <div style="position:absolute;left:12px;right:12px;bottom:16px;background:rgba(0,0,0,0.55);color:#fff;border-radius:12px;padding:10px;font:500 12px/1.35 Poppins">December dates open! Book direct with us<br><span style="text-decoration:underline">${URL.replace("pandoratemplates.com", "pandoratemplates…")}</span></div></div>`);
          const past = S.add(`<div class="chat" style="left:280px;top:470px;width:224px;height:300px;border-radius:22px;box-shadow:0 20px 40px -20px rgba(0,0,0,0.4)">
              <div class="top" style="padding-top:14px"><div class="av">S</div><div>Sana Kapoor<small>stayed in May</small></div></div>
              <div class="msgs"><div class="bubble out" style="font-size:11.5px;max-width:95%">Hi Sana! Next time, book direct and skip the fees:<br><span class="link">${URL}</span><span class="meta">11:02 am</span></div><div class="bubble sb" style="font-size:11.5px">Saved it, thank you!</div></div></div>`);
          const sb = past.querySelector(".sb");
          [0.9, 1.9, 2.9].forEach((a) => S.sfx("pop", a, { gain: 0.5 }));
          S.sfx("ding", 4.2, { gain: 0.45 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(link, t, 0.4, 0.5, { s: 0.7 }, "back");
            E.enter(profile, t, 0.9, 0.5, { y: 30 });
            E.enter(status, t, 1.9, 0.5, { y: 40, r: -4 }, "back");
            E.enter(past, t, 2.9, 0.5, { y: 40, r: 4 }, "back");
            E.enter(sb, t, 4.2, 0.4, { y: 10 });
          };
        },
      },
      {
        name: "enquiry",
        min: 6,
        vo: "And HostBook tells you the moment someone enquires.",
        build(S) {
          const ph = S.add(E.phone({ src: E.shot("today"), top: 250 }));
          const n = S.add(E.notif({ title: "Website enquiry: Pine View 2BHK", body: "Meera · 18 Dec to 21 Dec · 2 guests. They are messaging you on WhatsApp.", top: 290, left: 30, width: 480 }));
          const hl = S.add(E.headline("Never miss\nan *enquiry*", { size: 48, top: 70 }));
          S.sfx("ding", 1.0, { gain: 0.8 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(ph, t, 0.2, 0.7, { y: 200 }, "out5");
            E.enter(n, t, 1.0, 0.5, { y: -50, s: 0.92 }, "back");
          };
        },
      },
      {
        name: "end",
        min: 8,
        tr: "wipe",
        wipeAt: "50% 90%",
        vo: "Your own booking website, free with HostBook. Start today.",
        build(S) { return E.endCard(S, { headline: "Your own booking website.\n*No commission.*" }); },
      },
    ],
  });
})();
