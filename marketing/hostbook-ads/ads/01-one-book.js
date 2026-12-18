/* Ad 1 · "One book" — the overview: from paper-register chaos to one app. */
E.ad({
  id: "01-one-book",
  title: "HostBook: every guest, booking and rupee. One book.",
  voice: "af_heart",
  music: { bpm: 100, key: 62, mood: "bright" },
  scenes: [
    {
      name: "chaos",
      min: 6,
      vo: "Running an Airbnb or a homestay? Then you know the mess. A paper register. Endless WhatsApp chats. And three different calendars.",
      build(S) {
        const hl = S.add(E.headline("Running a\n*homestay?*", { size: 58, top: 92 }));
        const items = [
          // paper register
          [`<div class="paper abs" style="left:34px;top:330px;width:230px;height:250px;padding:16px 16px">
              <div class="handwriting" style="font-size:24px;color:#3b3b8f;border-bottom:2px solid #d9cdb8;padding-bottom:4px">Guest Register</div>
              ${["R. Mehta · Delhi · 4/12", "J. Clarke · UK · 4/12", "A. Nair · Kochi · ??", "S. Kapoor · Mumbai"].map((l, i) => `<div class="handwriting" style="font-size:20px;color:#3b3b8f;border-bottom:1px solid #e8dcc8;padding:5px 0;${i === 2 ? "text-decoration:line-through" : ""}">${l}</div>`).join("")}
            </div>`, -7, 0.6, { x: -200 }],
          // whatsapp bubbles
          [`<div class="abs" style="left:270px;top:300px;width:240px;display:flex;flex-direction:column;gap:8px">
              <div class="bubble" style="max-width:100%">Hi! Please send your ID photo before check-in</div>
              <div class="bubble out" style="max-width:100%">Sending in 5 min!<span class="meta">11:42 pm</span></div>
              <div class="bubble" style="max-width:100%">Still waiting for the ID...</div>
            </div>`, 5, 1.6, { x: 200 }],
          // calendars
          [`<div class="chip" style="left:290px;top:540px;transform-origin:left"><span class="dot" style="background:var(--airbnb)"></span>Airbnb calendar</div>`, -4, 2.9, { y: 120 }],
          [`<div class="chip" style="left:300px;top:600px"><span class="dot" style="background:var(--booking)"></span>Booking.com calendar</div>`, 3, 3.2, { y: 120 }],
          [`<div class="chip" style="left:310px;top:660px"><span class="dot" style="background:var(--teal)"></span>Direct bookings diary</div>`, -2, 3.5, { y: 120 }],
          // sticky note + receipt
          [`<div class="abs handwriting" style="left:60px;top:610px;width:170px;height:150px;background:#ffe58a;padding:14px;font-size:26px;line-height:1.1;color:#5a4a00;box-shadow:0 14px 24px -12px rgba(0,0,0,0.35)">AC service??<br>Pay electricity<br>bill by 5th!</div>`, 6, 2.2, { y: 160 }],
          [`<div class="paper abs" style="left:250px;top:730px;width:200px;padding:12px 14px;font:500 13px/1.6 Poppins;color:#444">
              <div style="font-weight:700;letter-spacing:0.1em;font-size:11px;color:#888">RECEIPT</div>
              <div style="display:flex;justify-content:space-between"><span>Cleaning</span><span>₹1,500</span></div>
              <div style="display:flex;justify-content:space-between"><span>Plumber</span><span>₹800</span></div>
              <div style="display:flex;justify-content:space-between"><span>Linen</span><span>₹2,350</span></div>
            </div>`, -5, 2.6, { y: 180 }],
        ].map(([h, r, at, from]) => ({ el: S.add(h), r, at, from }));
        items.forEach((it) => S.sfx("pop", it.at + 0.05, { gain: 0.6 }));
        return (t, d) => {
          E.words(hl, t, 0.1);
          items.forEach((it, i) => {
            const k = E.p(t, it.at, it.at + 0.7, "back");
            const o = E.p(t, it.at, it.at + 0.3);
            const bob = Math.sin(t * 1.6 + i) * 4;
            // everything gets sucked to the centre at the end
            const suck = E.p(t, d - 0.7, d + 0.3, "in");
            const cx = 270 - (parseFloat(it.el.style.left) + it.el.offsetWidth / 2);
            const cy = 560 - (parseFloat(it.el.style.top) + it.el.offsetHeight / 2);
            E.set(it.el, {
              o: o * (1 - E.p(t, d - 0.2, d + 0.3)),
              x: (it.from.x || 0) * (1 - k) + cx * suck,
              y: (it.from.y || 0) * (1 - k) + bob + cy * suck,
              r: it.r * k + (1 - k) * it.r * 3 + suck * 40,
              s: 1 - suck * 0.8,
            });
          });
        };
      },
    },
    {
      name: "missing-id",
      min: 4,
      tr: "cut",
      whoosh: false,
      bg: "#1f2a2e",
      vo: "And somewhere in there is the guest ID you need for the police register.",
      build(S) {
        const hl = S.add(E.headline("Where's that\nguest's *ID?*", { size: 56, top: 120, color: "#fff" }));
        const card = S.add(`<div class="abs center-x" style="top:380px;width:320px;height:210px;border-radius:18px;background:linear-gradient(135deg,#d7d2c8,#b9b2a6);overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,0.6)">
            <div style="position:absolute;left:22px;top:30px;width:86px;height:104px;border-radius:10px;background:#8d867b"></div>
            <div style="position:absolute;left:126px;top:38px;width:160px;height:14px;border-radius:7px;background:#8d867b"></div>
            <div style="position:absolute;left:126px;top:66px;width:120px;height:12px;border-radius:6px;background:#9d968b"></div>
            <div style="position:absolute;left:126px;top:92px;width:140px;height:12px;border-radius:6px;background:#9d968b"></div>
            <div style="position:absolute;left:22px;bottom:26px;width:270px;height:20px;border-radius:6px;background:#8d867b"></div>
          </div>`);
        const label = S.add(`<div class="abs center-x" style="top:606px;width:320px;text-align:center;font:500 14px/1 Poppins;color:rgba(255,255,255,0.6)">IMG_2041.jpg · blurry · sent 11:58 pm</div>`);
        const q = S.add(`<div class="abs serif" style="left:360px;top:330px;font-size:120px;color:var(--sun)">?</div>`);
        S.sfx("thud", 0.05, { gain: 0.9 });
        S.sfx("error", 1.4, { gain: 0.5 });
        return (t, d) => {
          E.words(hl, t, 0.15);
          const k = E.enter(card, t, 0.3, 0.7, { s: 0.85, r: -6 });
          card.style.filter = `blur(${(3.5 + Math.sin(t * 3) * 1.2).toFixed(2)}px)`;
          E.set(card, { o: k * (1 - E.p(t, d - 0.3, d)), r: Math.sin(t * 2) * 2, s: 0.95 + k * 0.05 - E.p(t, d - 0.4, d, "in") * 0.3 });
          E.enter(label, t, 0.8, 0.5, { y: 10 });
          E.enter(q, t, 1.4, 0.6, { s: 0.2, r: 30 }, "back");
        };
      },
    },
    {
      name: "reveal",
      min: 5,
      tr: "wipe",
      bg: "linear-gradient(180deg,#1f5f5b,#174744)",
      vo: "Meet HostBook. Every guest, every booking, and every rupee, in one book.",
      build(S) {
        const rays = S.add(`<div class="abs" style="left:-230px;top:-30px;width:1000px;height:1000px;border-radius:50%;background:repeating-conic-gradient(from 0deg, rgba(255,255,255,0.05) 0deg 10deg, rgba(255,255,255,0) 10deg 20deg)"></div>`);
        const logo = S.add(`<div class="abs center-x" style="top:300px;width:120px;height:120px">${E.icon(120)}</div>`);
        const name = S.add(`<div class="abs center-x serif" style="top:440px;width:440px;text-align:center;font-size:72px;color:#fff">HostBook</div>`);
        const hl = S.add(E.headline("Every guest, booking\nand *rupee.* One book.", { size: 36, color: "#f6f1e9", top: 550 }));
        S.sfx("riser", -0.4, { gain: 0.5 });
        S.sfx("impact", 0.25, { gain: 0.9 });
        return (t) => {
          E.set(rays, { r: t * 8, o: E.p(t, 0, 1) });
          E.enter(logo, t, 0.15, 0.9, { s: 0.2, r: -25 }, "back");
          E.enter(name, t, 0.55, 0.6, { y: 30 });
          E.words(hl, t, 1.4, { stagger: 0.09 });
        };
      },
    },
    {
      name: "today",
      min: 6.5,
      tr: "zoom",
      vo: "Open it in the morning to see who's arriving, who's leaving, and what you've made this month.",
      build(S) {
        const hl = S.add(E.headline("Your day,\n*at a glance*", { size: 46, top: 64 }));
        const ph = S.add(E.phone({ src: E.shot("today"), top: 230 }));
        const gm = E.goodMorning(ph);
        const img = ph.querySelector("img");
        const c1 = S.add(`<div class="chip" style="left:16px;top:400px">${E.ico("login", 18, "#1f5f5b")}2 arriving today</div>`);
        const c2 = S.add(`<div class="chip" style="left:330px;top:470px">${E.ico("logout", 18, "#c4552d")}2 leaving</div>`);
        const c3 = S.add(`<div class="chip" style="left:300px;top:600px;font-size:16px"><span style="color:var(--leaf)">₹25,314</span>&nbsp;profit so far</div>`);
        [1.6, 2.6, 4.0].forEach((a) => S.sfx("pop", a, { gain: 0.55 }));
        return (t, d) => {
          E.words(hl, t, 0.1);
          E.enter(ph, t, 0.2, 0.9, { y: 300 }, "out5");
          E.set(img, { y: -E.p(t, 2.2, d, "inOut") * 34 });
          E.set(gm, { y: -E.p(t, 2.2, d, "inOut") * 34 });
          E.enter(c1, t, 1.6, 0.5, { x: -30, s: 0.8 }, "back");
          E.enter(c2, t, 2.6, 0.5, { x: 30, s: 0.8 }, "back");
          E.enter(c3, t, 4.0, 0.5, { y: 20, s: 0.8 }, "back");
        };
      },
    },
    {
      name: "checkin",
      min: 7,
      vo: "Guests send their details and ID photos from a link, before they even arrive.",
      build(S) {
        const hl = S.add(E.headline("Check-in,\n*before they arrive*", { size: 44, top: 64 }));
        const chat = S.add(`<div class="chat" style="left:40px;top:220px;width:300px;height:420px;border-radius:26px;box-shadow:0 24px 50px -24px rgba(0,0,0,0.4)">
            <div class="top"><div class="av">R</div><div>Riya Mehta<small>online</small></div></div>
            <div class="msgs">
              <div class="bubble out b1">Hi Riya! Looking forward to hosting you on 4 Dec. Please fill in your check-in details here:<br><span class="link">pandoratemplates.com/hostbook/c/R7K2Q</span><span class="meta">10:14 am</span></div>
              <div class="bubble b2">Done! Super easy</div>
            </div></div>`);
        const b1 = chat.querySelector(".b1"), b2 = chat.querySelector(".b2");
        const form = S.add(`<div class="card abs" style="left:200px;top:400px;width:300px;padding:16px;box-shadow:0 30px 60px -20px rgba(15,47,45,0.45)">
            <div class="serif" style="font-size:22px;margin-bottom:10px">Guest check-in</div>
            <div style="font:500 10px/1 Poppins;color:var(--muted);margin-bottom:4px">FULL NAME (AS ON ID)</div>
            <div class="f-name" style="border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:500 14px/1.2 Poppins;min-height:34px"></div>
            <div style="font:500 10px/1 Poppins;color:var(--muted);margin:10px 0 4px">AADHAAR NUMBER</div>
            <div style="display:flex;align-items:center;gap:8px"><div class="f-id" style="flex:1;border:1px solid var(--line);border-radius:10px;padding:8px 10px;font:500 14px/1.2 Poppins;min-height:34px;letter-spacing:0.04em"></div><span class="ok" style="color:var(--leaf)">${E.ico("check", 22, "#2e8b57", 3)}</span></div>
            <div class="up" style="margin-top:12px;display:flex;gap:8px;align-items:center;padding:9px 10px;border-radius:10px;background:var(--mist);font:600 12px/1 Poppins;color:var(--teal)">${E.ico("camera", 16, "#1f5f5b")} ID photo uploaded ${E.ico("check", 16, "#2e8b57", 3)}</div>
            <div class="send btn" style="margin-top:12px;width:100%;font-size:14px;padding:11px">Send my details</div>
          </div>`);
        const fName = form.querySelector(".f-name"), fId = form.querySelector(".f-id"), ok = form.querySelector(".ok"), up = form.querySelector(".up"), send = form.querySelector(".send");
        const n = S.add(E.notif({ title: "New guest details", body: "Riya Mehta sent their details and ID", top: 720, left: 30, width: 480 }));
        const tap = E.tapEls(S.el);
        S.sfx("send", 0.75, { gain: 0.6 });
        S.sfx("type", 2.0, { dur: 1.1, gain: 0.4 });
        S.sfx("type", 3.0, { dur: 0.9, gain: 0.4 });
        S.sfx("tick", 3.95, { gain: 0.6 });
        S.sfx("tap", 4.7, { gain: 0.6 });
        S.sfx("ding", 5.0, { gain: 0.8 });
        return (t) => {
          E.words(hl, t, 0.1);
          E.enter(chat, t, 0.2, 0.7, { x: -60 });
          E.enter(b1, t, 0.75, 0.4, { y: 12, s: 0.95 });
          E.enter(b2, t, 5.3, 0.4, { y: 12, s: 0.95 });
          E.enter(form, t, 1.6, 0.7, { y: 60, s: 0.9 }, "back");
          E.type(fName, t, 2.0, "Riya Mehta", 9);
          E.type(fId, t, 2.95, "4821 7730 6195", 16);
          E.enter(ok, t, 3.95, 0.4, { s: 0.2 }, "back");
          E.enter(up, t, 4.2, 0.4, { y: 8 });
          const c = E.center(send);
          E.tapAnim(tap.finger, tap.ripple, t, 4.7, c.x, c.y);
          E.set(send, { s: 1 - E.p(t, 4.65, 4.72) * 0.05 + E.p(t, 4.72, 4.9) * 0.05 });
          E.enter(n, t, 5.0, 0.6, { y: 60, s: 0.95 }, "back");
        };
      },
    },
    {
      name: "sync",
      min: 6.5,
      vo: "Airbnb and Booking.com bookings come into one calendar, on their own.",
      build(S) {
        const hl = S.add(E.headline("All your bookings,\n*one calendar*", { size: 44, top: 64 }));
        const srcs = [
          ["Airbnb", "var(--airbnb)", 40],
          ["Booking.com", "var(--booking)", 192],
          ["Direct", "var(--teal)", 380],
        ].map(([n, c, x]) => S.add(`<div class="chip" style="left:${x}px;top:220px"><span class="dot" style="background:${c}"></span>${n}</div>`));
        const days = ["1", "2", "3", "4", "5", "6", "7"];
        const rows = ["Cedar Cottage", "Pine View 2BHK", "Studio 7"];
        const cal = S.add(`<div class="card abs" style="left:24px;top:320px;width:492px;height:330px;overflow:hidden">
            <div style="display:grid;grid-template-columns:130px repeat(7,1fr);font:600 11px/1 Poppins;color:var(--muted);border-bottom:1px solid var(--line)">
              <div style="padding:14px 12px">LISTING</div>${days.map((d, i) => `<div style="padding:10px 0;text-align:center;${i === 3 ? "background:var(--teal);color:#fff" : ""}">${d}<br><span style="font-weight:400">DEC</span></div>`).join("")}
            </div>
            ${rows.map((r) => `<div style="height:92px;display:grid;grid-template-columns:130px repeat(7,1fr);border-bottom:1px solid var(--line);font:500 13px/1.2 Poppins"><div style="padding:0 12px;display:flex;align-items:center">${r}</div>${days.map(() => `<div style="border-left:1px solid #f1ebe1"></div>`).join("")}</div>`).join("")}
          </div>`);
        const colW = (492 - 130) / 7;
        const bars = [
          [0, 0.5, 3, "Arjun N.", "var(--airbnb)", 0],
          [1, 0.5, 3, "James C.", "var(--booking)", 1],
          [1, 3.5, 3, "Riya M.", "var(--teal)", 2],
          [2, 3.5, 2.5, "Sana K.", "var(--airbnb)", 0],
          [0, 4, 3, "Kabir S.", "var(--booking)", 1],
        ].map(([row, c0, len, name, col, src], i) => ({
          el: S.add(`<div class="abs" style="left:${24 + 130 + c0 * colW}px;top:${320 + 41 + row * 92 + 24}px;width:${len * colW - 4}px;height:44px;border-radius:10px;background:${col};color:#fff;font:600 12px/44px Poppins;padding:0 10px;white-space:nowrap;overflow:hidden;box-shadow:0 8px 16px -8px rgba(0,0,0,0.4)">${name}</div>`),
          src, at: 1.5 + i * 0.55,
        }));
        const fine = S.add(`<div class="abs center-x fineprint" style="top:672px;width:480px;text-align:center">Paste your calendar links once. They sync every few hours.</div>`);
        bars.forEach((b) => S.sfx("drop", b.at + 0.35, { gain: 0.5 }));
        return (t) => {
          E.words(hl, t, 0.1);
          srcs.forEach((s, i) => E.enter(s, t, 0.4 + i * 0.15, 0.5, { y: -30 }, "back"));
          E.enter(cal, t, 0.6, 0.7, { y: 40 });
          bars.forEach((b) => {
            const srcEl = srcs[b.src];
            const sx = parseFloat(srcEl.style.left) + 30 - parseFloat(b.el.style.left);
            const sy = 225 - parseFloat(b.el.style.top);
            const k = E.p(t, b.at, b.at + 0.45, "inOut");
            E.set(b.el, { o: E.p(t, b.at, b.at + 0.15), x: sx * (1 - k), y: sy * (1 - k), s: 0.5 + 0.5 * k });
          });
          E.enter(fine, t, 4.4, 0.5, { y: 8 });
        };
      },
    },
    {
      name: "money",
      min: 6.5,
      vo: "And you finally see the real profit for every listing.",
      build(S) {
        const hl = S.add(E.headline("See what you\n*really earn*", { size: 46, top: 64 }));
        const ph = S.add(E.phone({ src: E.shot("money"), top: 240, left: 250, width: 250 }));
        const big = S.add(`<div class="abs" style="left:28px;top:330px;width:240px">
            <div class="kicker">Profit this month</div>
            <div class="serif num" style="font-size:62px;color:var(--leaf);margin-top:8px">₹0</div>
            <div style="font:500 16px/1.4 Poppins;color:var(--muted)">after fees, cleaning,<br>bills and repairs</div>
          </div>`);
        const num = big.querySelector(".num");
        const tags = ["Pine View 2BHK", "Cedar Cottage", "Studio 7"].map((n, i) => S.add(`<div class="chip" style="left:28px;top:${520 + i * 62}px;font-size:13px">${E.ico("home", 16, "#1f5f5b")}${n}</div>`));
        S.sfx("count", 0.9, { dur: 1.4, gain: 0.45 });
        S.sfx("cash", 2.35, { gain: 0.7 });
        return (t) => {
          E.words(hl, t, 0.1);
          E.enter(ph, t, 0.2, 0.8, { x: 200 }, "out5");
          E.enter(big, t, 0.6, 0.6, { y: 20 });
          E.count(num, t, 0.9, 2.3, 0, 62411);
          E.set(num, { s: 1 + E.p(t, 2.3, 2.45) * 0.08 - E.p(t, 2.45, 2.8) * 0.08 });
          tags.forEach((g, i) => E.enter(g, t, 2.8 + i * 0.25, 0.45, { x: -20 }, "back"));
        };
      },
    },
    {
      name: "more",
      min: 6.5,
      vo: "Plus caretaker accounts, repeat reminders, WhatsApp templates, and your own booking website.",
      build(S) {
        const hl = S.add(E.headline("And so\n*much more*", { size: 50, top: 70 }));
        const tiles = [
          ["users", "Caretaker accounts", "They see only what you allow"],
          ["repeat", "Repeat reminders", "AC service every 3 months"],
          ["message", "WhatsApp templates", "Filled in from the booking"],
          ["globe", "Your booking website", "Guests book direct, no commission"],
        ].map(([ic, a, b], i) => S.add(`<div class="card abs" style="left:${i % 2 ? 278 : 30}px;top:${250 + Math.floor(i / 2) * 230}px;width:232px;height:206px;padding:20px">
            <div style="width:52px;height:52px;border-radius:16px;background:var(--mist);display:grid;place-items:center">${E.ico(ic, 28, "#1f5f5b")}</div>
            <div style="font:600 18px/1.25 Poppins;margin-top:18px">${a}</div>
            <div style="font:400 13px/1.4 Poppins;color:var(--muted);margin-top:6px">${b}</div></div>`));
        const at = [0.7, 1.9, 3.1, 4.3];
        at.forEach((a) => S.sfx("pop", a, { gain: 0.55 }));
        return (t) => {
          E.words(hl, t, 0.1);
          tiles.forEach((el, i) => E.enter(el, t, at[i], 0.6, { y: 40, s: 0.85 }, "back"));
        };
      },
    },
    {
      name: "end",
      min: 7,
      tr: "wipe",
      wipeAt: "50% 90%",
      vo: "HostBook, by Pandora Templates. Try it free today. No card needed.",
      build(S) { return E.endCard(S, {}); },
    },
  ],
});
