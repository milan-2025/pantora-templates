/* Ad 4 · "One calendar" — Airbnb, Booking.com and direct bookings together, and a caretaker who knows the day. */
(() => {
  const SRC = { airbnb: ["Airbnb", "var(--airbnb)"], booking: ["Booking.com", "var(--booking)"], direct: ["Direct", "var(--teal)"] };

  /** a mini month grid for the "three apps" scene */
  const month = (booked, color) => `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:4px;padding:10px">${Array.from({ length: 28 }, (_, i) => `<div style="aspect-ratio:1;border-radius:6px;font:500 9px/1 Poppins;display:grid;place-items:center;${booked.includes(i) ? `background:${color};color:#fff` : "background:#f3eee6;color:#8a8f90"}">${i + 1}</div>`).join("")}</div>`;

  /** the HostBook calendar grid: returns { el, bar(row, c0, len, name, src) } */
  function grid(S, { top = 250, rows, days = 9, today = 3 }) {
    const W = 492, lw = 128, colW = (W - lw) / days, rh = 84;
    const el = S.add(`<div class="card abs" style="left:24px;top:${top}px;width:${W}px;overflow:hidden">
        <div style="display:grid;grid-template-columns:${lw}px repeat(${days},1fr);font:600 10px/1 Poppins;color:var(--muted);border-bottom:1px solid var(--line)">
          <div style="padding:14px 12px">LISTING</div>${Array.from({ length: days }, (_, i) => `<div style="padding:9px 0;text-align:center;${i === today ? "background:var(--teal);color:#fff" : ""}">${10 + i}<br><span style="font-weight:400">DEC</span></div>`).join("")}
        </div>
        ${rows.map((r) => `<div style="height:${rh}px;display:grid;grid-template-columns:${lw}px repeat(${days},1fr);border-bottom:1px solid var(--line);font:500 12.5px/1.2 Poppins"><div style="padding:0 12px;display:flex;align-items:center">${r}</div>${Array.from({ length: days }, (_, i) => `<div style="border-left:1px solid #f1ebe1;${i === today ? "background:rgba(31,95,91,0.06)" : ""}"></div>`).join("")}</div>`).join("")}
      </div>`);
    const bar = (row, c0, len, name, src) =>
      S.add(`<div class="abs" style="left:${24 + lw + c0 * colW + 2}px;top:${top + 37 + row * rh + 18}px;width:${len * colW - 4}px;height:46px;border-radius:10px;background:${SRC[src][1]};color:#fff;font:600 12px/46px Poppins;padding:0 10px;white-space:nowrap;overflow:hidden;box-shadow:0 8px 16px -8px rgba(0,0,0,0.4)">${name}</div>`);
    return { el, bar, colW, rh, top };
  }

  const legend = (S, top) => S.add(`<div class="abs center-x" style="top:${top}px;width:492px;display:flex;justify-content:center;gap:16px;font:500 13px/1 Poppins;color:var(--muted)">${Object.values(SRC).map(([n, c]) => `<span style="display:flex;align-items:center;gap:6px"><span style="width:10px;height:10px;border-radius:50%;background:${c}"></span>${n}</span>`).join("")}</div>`);

  E.ad({
    id: "04-one-calendar",
    title: "HostBook: Airbnb, Booking.com and direct bookings in one calendar",
    voice: "af_bella",
    music: { bpm: 108, key: 64, mood: "bright" },
    scenes: [
      {
        name: "three-apps",
        min: 7.5,
        vo: "Airbnb in one app. Booking.com in another. And direct bookings in a diary.",
        build(S) {
          const hl = S.add(E.headline("Three calendars.\n*One* set of rooms.", { size: 46, top: 70 }));
          const cards = [
            [`<div style="background:var(--airbnb);color:#fff;font:600 14px/1 Poppins;padding:14px 12px">Airbnb</div>${month([3, 4, 5, 11, 12, 19, 20, 21], "var(--airbnb)")}`, -9, 40, 300],
            [`<div style="background:var(--booking);color:#fff;font:600 14px/1 Poppins;padding:14px 12px">Booking.com</div>${month([6, 7, 14, 15, 16, 24], "var(--booking)")}`, 3, 180, 340],
            [`<div class="handwriting" style="background:#f3e1b8;color:#5a4a00;font-size:26px;padding:8px 12px">My diary</div><div class="handwriting" style="padding:12px 14px;font-size:22px;line-height:1.35;color:#3b3b8f">8–9 Dec: Kabir<br>direct, ₹7,400 paid?<br>17 Dec: Sharma ji<br>(call back!!)<br>22–24: Meera?</div>`, 8, 320, 300],
          ].map(([inner, r, x, y], i) => ({ el: S.add(`<div class="abs" style="left:${x}px;top:${y}px;width:190px;height:${i === 2 ? 250 : 236}px;border-radius:18px;overflow:hidden;background:${i === 2 ? "#fffaf0" : "#fff"};box-shadow:0 24px 40px -18px rgba(0,0,0,0.35)">${inner}</div>`), r }));
          const at = [0.5, 1.9, 3.3];
          at.forEach((a) => S.sfx("pop", a, { gain: 0.55 }));
          return (t) => {
            E.words(hl, t, 0.1);
            cards.forEach((c, i) => {
              const k = E.enter(c.el, t, at[i], 0.6, { y: 260, r: c.r * 3 }, "back");
              E.set(c.el, { o: E.p(t, at[i], at[i] + 0.3), y: 260 * (1 - k) + Math.sin(t * 1.4 + i * 2) * 5, r: c.r + c.r * 2 * (1 - k) });
            });
          };
        },
      },
      {
        name: "juggle",
        min: 5,
        tr: "cut",
        whoosh: false,
        vo: "Keeping them all straight is a full-time job.",
        build(S) {
          const cols = ["var(--airbnb)", "var(--booking)", "#f3e1b8"];
          const cards = cols.map((c, i) => S.add(`<div class="abs" style="left:175px;top:330px;width:190px;height:236px;border-radius:18px;background:#fff;box-shadow:0 24px 40px -18px rgba(0,0,0,0.35);overflow:hidden"><div style="height:44px;background:${c}"></div>${month([i * 3 + 2, i * 3 + 3, i * 5 + 10], c)}</div>`));
          const hl = S.add(E.headline("Keeping them straight is\na *full-time job*", { size: 38, top: 680 }));
          const sweat = S.add(`<div class="abs serif" style="left:400px;top:250px;font-size:80px;color:var(--rust)">!</div>`);
          S.sfx("whoosh", 0.3, { gain: 0.4 });
          S.sfx("whoosh", 1.1, { gain: 0.4 });
          S.sfx("whoosh", 1.9, { gain: 0.4 });
          S.sfx("error", 2.8, { gain: 0.35 });
          return (t) => {
            cards.forEach((c, i) => {
              const ph = t * 3.2 + (i * Math.PI * 2) / 3;
              const amp = E.p(t, 0, 0.6) * 150;
              E.set(c, { o: 1, x: Math.cos(ph) * amp, y: Math.sin(ph) * amp * 0.6 - 40, r: Math.sin(ph * 1.3) * 18 });
              c.style.zIndex = String(Math.round(Math.sin(ph) * 10) + 10);
            });
            E.words(hl, t, 0.4);
            E.enter(sweat, t, 2.8, 0.4, { s: 0.2, r: 30 }, "back");
          };
        },
      },
      {
        name: "paste",
        min: 8,
        tr: "wipe",
        bg: "var(--sand)",
        vo: "With HostBook, you paste each calendar link once.",
        build(S) {
          const hl = S.add(E.headline("Paste your calendar\nlinks *once*", { size: 44, top: 70 }));
          const card = S.add(`<div class="card abs" style="left:36px;top:240px;width:468px;padding:22px">
              <div style="display:flex;align-items:center;gap:10px">${E.icon(32)}<div><div style="font:600 18px/1.2 Poppins">Calendar sync</div><div style="font:400 12px/1.3 Poppins;color:var(--muted)">Pine View 2BHK</div></div></div>
              ${["airbnb", "booking"].map((s) => `<div style="margin-top:18px"><div style="display:flex;align-items:center;gap:8px;font:600 12px/1 Poppins;color:var(--muted)"><span style="width:10px;height:10px;border-radius:50%;background:${SRC[s][1]}"></span>${SRC[s][0]} calendar link</div>
                <div class="in in-${s}" style="margin-top:8px;border:1.5px solid var(--line);border-radius:12px;padding:12px;font:500 12.5px/1.3 Poppins;min-height:44px;color:#3e4a4e;word-break:break-all;display:flex;justify-content:space-between;gap:10px"><span class="v"></span><span class="ok pill" style="background:var(--mist);color:var(--leaf);font-size:11px;padding:5px 9px;opacity:0;white-space:nowrap;align-self:center">${E.ico("check", 14, "#2e8b57", 3)}Connected</span></div></div>`).join("")}
              <div style="margin-top:18px;font:400 12px/1.4 Poppins;color:var(--muted)">Bookings come in on their own. Syncs every few hours.</div>
            </div>`);
        const A = card.querySelector(".in-airbnb"), B = card.querySelector(".in-booking");
          const flow = S.add(`<svg class="abs" style="left:0;top:590px" width="540" height="300" viewBox="0 0 540 300">
              <path class="l1" d="M110 30 C 110 140, 270 110, 270 200" fill="none" stroke="var(--airbnb)" stroke-width="4" stroke-dasharray="8 10"/>
              <path class="l2" d="M430 30 C 430 140, 270 110, 270 200" fill="none" stroke="var(--booking)" stroke-width="4" stroke-dasharray="8 10"/></svg>`);
          const fa = S.add(`<div class="chip" style="left:50px;top:596px"><span class="dot" style="background:var(--airbnb)"></span>Airbnb</div>`);
          const fb = S.add(`<div class="chip" style="left:360px;top:596px"><span class="dot" style="background:var(--booking)"></span>Booking.com</div>`);
          const hb = S.add(`<div class="abs center-x" style="top:770px;width:84px;height:84px">${E.icon(84)}</div>`);
          const l1 = flow.querySelector(".l1"), l2 = flow.querySelector(".l2");
          S.sfx("type", 0.9, { dur: 1.3, gain: 0.35 });
          S.sfx("success", 2.4, { gain: 0.45 });
          S.sfx("type", 3.2, { dur: 1.3, gain: 0.35 });
          S.sfx("success", 4.7, { gain: 0.45 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(card, t, 0.3, 0.6, { y: 40 });
            E.type(A.querySelector(".v"), t, 0.9, "https://www.airbnb.co.in/calendar/ical/48151623.ics", 38, t < 2.4);
            E.enter(A.querySelector(".ok"), t, 2.4, 0.4, { s: 0.5 }, "back");
            A.style.borderColor = t > 2.4 ? "var(--leaf)" : "var(--line)";
            E.type(B.querySelector(".v"), t, 3.2, "https://admin.booking.com/ical/9921734.ics", 32, t < 4.7);
            E.enter(B.querySelector(".ok"), t, 4.7, 0.4, { s: 0.5 }, "back");
            E.enter(fa, t, 0.8, 0.4, { y: 20 }, "back");
            E.enter(fb, t, 3.1, 0.4, { y: 20 }, "back");
            E.enter(hb, t, 0.6, 0.6, { s: 0.4 }, "back");
            E.set(l1, { o: E.p(t, 2.4, 2.7) });
            E.set(l2, { o: E.p(t, 4.7, 5.0) });
            l1.style.strokeDashoffset = String(-t * 40);
            l2.style.strokeDashoffset = String(-t * 40);
            E.set(hb, { o: E.p(t, 0.6, 0.9), s: 1 + 0.06 * (E.p(t, 2.5, 2.65) - E.p(t, 2.65, 2.9) + E.p(t, 4.8, 4.95) - E.p(t, 4.95, 5.2)) });
            B.style.borderColor = t > 4.7 ? "var(--leaf)" : "var(--line)";
          };
        },
      },
      {
        name: "calendar",
        min: 9,
        vo: "Bookings arrive on their own, in one calendar for all your listings, colour-coded by where they came from.",
        build(S) {
          const hl = S.add(E.headline("Every booking,\n*one calendar*", { size: 46, top: 70 }));
          const g = grid(S, { top: 250, rows: ["Cedar Cottage", "Pine View 2BHK", "Studio 7", "Hill Room"] });
          const bars = [
            [0, 0, 3, "Arjun Nair", "airbnb"], [1, 1, 3, "James Clarke", "booking"], [2, 0, 2, "Sana K.", "direct"],
            [3, 2, 4, "Meera Iyer", "airbnb"], [0, 4, 4, "Kabir Sethi", "direct"], [1, 5, 3, "Riya Mehta", "airbnb"], [2, 3, 3, "Tom W.", "booking"], [3, 7, 2, "Neha", "booking"],
          ].map((b, i) => ({ el: g.bar(...b), at: 0.9 + i * 0.42, row: b[0] }));
          const lg = legend(S, 640);
          const fine = S.add(`<div class="abs center-x fineprint" style="top:680px;width:480px;text-align:center">Real app, demo bookings.</div>`);
          bars.forEach((b) => S.sfx("drop", b.at + 0.2, { gain: 0.45 }));
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(g.el, t, 0.3, 0.6, { y: 30 });
            bars.forEach((b) => E.enter(b.el, t, b.at, 0.45, { x: 120, s: 0.6 }, "back"));
            E.enter(lg, t, 1.0, 0.5, { y: 10 });
            E.enter(fine, t, 1.2, 0.5, {});
          };
        },
      },
      {
        name: "direct",
        min: 6.5,
        vo: "Took a booking on the phone? Add it in seconds, and it sits in the same calendar.",
        build(S) {
          const hl = S.add(E.headline("Direct bookings\n*right alongside*", { size: 44, top: 70 }));
          const sheet = S.add(`<div class="card abs" style="left:56px;top:240px;width:428px;padding:20px">
              <div class="serif" style="font-size:24px">New booking</div>
              ${[["GUEST", "Kabir Sethi"], ["DATES", "18 Dec → 20 Dec · 2 nights"], ["LISTING", "Hill Room"], ["AMOUNT", "₹7,400"]].map(([k, v], i) => `<div style="margin-top:12px"><div style="font:600 10px/1 Poppins;color:var(--muted);letter-spacing:0.06em">${k}</div><div class="fv fv${i}" style="margin-top:5px;border:1.5px solid var(--line);border-radius:10px;padding:10px 12px;font:500 15px/1.2 Poppins;min-height:40px">${v}</div></div>`).join("")}
              <div style="display:flex;gap:8px;margin-top:12px"><span class="pill" style="background:var(--teal);color:#fff;font-size:12px">Direct</span><span class="pill" style="background:#fff;border:1px solid var(--line);font-size:12px">Advance paid</span></div>
              <div class="save btn" style="width:100%;margin-top:16px">Save booking</div></div>`);
          const fvs = [...sheet.querySelectorAll(".fv")];
          const save = sheet.querySelector(".save");
          const mini = S.add(`<div class="card abs" style="left:56px;top:700px;width:428px;height:96px;display:flex;align-items:center;padding:0 14px;gap:10px">
              <div style="font:500 12px/1.2 Poppins;width:80px">Hill Room</div>
              ${Array.from({ length: 6 }, (_, i) => `<div style="flex:1;height:60px;border-left:1px solid #f1ebe1;font:600 9px/1 Poppins;color:var(--muted);text-align:center;padding-top:4px">${16 + i}</div>`).join("")}</div>`);
          const cell = (428 - 28 - 80 - 60) / 6 + 10;
          const bar = S.add(`<div class="abs" style="left:${104 + 2 * cell}px;top:26px;width:${2 * cell + 16}px;height:40px;border-radius:9px;background:var(--teal);color:#fff;font:600 12px/40px Poppins;padding:0 10px;white-space:nowrap">Kabir Sethi</div>`, mini);
          const tap = E.tapEls(S.el);
          fvs.forEach((f, i) => S.sfx("tick", 0.8 + i * 0.35, { gain: 0.25 }));
          S.sfx("tap", 2.6, { gain: 0.6 });
          S.sfx("drop", 3.0, { gain: 0.6 });
          S.sfx("success", 3.2, { gain: 0.45 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(sheet, t, 0.3, 0.6, { y: 40 });
            fvs.forEach((f, i) => E.set(f, { o: E.p(t, 0.8 + i * 0.35, 1.0 + i * 0.35) }));
            const c = E.center(save);
            E.tapAnim(tap.finger, tap.ripple, t, 2.6, c.x, c.y);
            E.enter(mini, t, 2.0, 0.5, { y: 30 });
            E.enter(bar, t, 3.0, 0.5, { y: -300, s: 0.7 }, "out");
          };
        },
      },
      {
        name: "caretaker",
        min: 8.5,
        vo: "Your caretaker sees today's check-ins and cleaning list on their own phone. Guest IDs and money stay private.",
        build(S) {
          const hl = S.add(E.headline("Your caretaker\n*knows the day*", { size: 44, top: 60 }));
          const inner = `<div style="padding:40px 14px 10px;background:var(--sand);height:100%">
              <div style="font:400 11px/1 Poppins;color:var(--muted)">Thursday, 13 December</div>
              <div class="serif" style="font-size:24px;margin-top:4px">Hi Ramesh</div>
              ${[["login", "Check-in 2 pm", "Pine View 2BHK · 2 guests", "#1f5f5b"], ["logout", "Checkout 11 am", "Cedar Cottage", "#c4552d"], ["sparkles", "Clean Cedar Cottage", "Before 1 pm · fresh linen", "#e9a23b"]].map(([ic, a, b, c], i) => `<div class="job job${i}" style="margin-top:10px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px;display:flex;align-items:center;gap:9px">
                  <div style="width:32px;height:32px;border-radius:10px;background:var(--mist);display:grid;place-items:center;flex:none">${E.ico(ic, 17, c)}</div>
                  <div style="flex:1"><div style="font:600 12px/1.2 Poppins">${a}</div><div style="font:400 10px/1.2 Poppins;color:var(--muted)">${b}</div></div>
                  ${i === 2 ? `<div class="cb" style="width:22px;height:22px;border-radius:7px;border:2px solid var(--teal);display:grid;place-items:center"><span class="tk" style="opacity:0">${E.ico("check", 14, "#1f5f5b", 3.5)}</span></div>` : ""}</div>`).join("")}
              ${[["Guest IDs"], ["Money"]].map(([a], i) => `<div class="lk lk${i}" style="margin-top:10px;border:1.5px dashed #cdbfa9;border-radius:14px;padding:10px;display:flex;align-items:center;gap:9px;color:var(--muted);font:500 12px/1 Poppins">${E.ico("lock", 16, "#6c7679")}${a} · hidden for Ramesh</div>`).join("")}
            </div>`;
          const ph = S.add(E.phone({ inner, top: 220, left: 36, demo: false }));
          const jobs = [...ph.querySelectorAll(".job")], lks = [...ph.querySelectorAll(".lk")];
          const cb = ph.querySelector(".cb"), tk = ph.querySelector(".tk");
          const tag = S.add(`<div class="chip" style="left:318px;top:300px;font-size:14px;white-space:normal;width:196px;line-height:1.3">${E.ico("users", 16, "#1f5f5b")}Ramesh · Caretaker</div>`);
          const tag2 = S.add(`<div class="chip" style="left:318px;top:600px;font-size:14px;white-space:normal;width:196px;line-height:1.3">${E.ico("shield", 16, "#1f5f5b")}You choose what they see</div>`);
          const tap = E.tapEls(S.el);
          jobs.forEach((_, i) => S.sfx("pop", 1.0 + i * 0.4, { gain: 0.4 }));
          S.sfx("tap", 3.0, { gain: 0.6 });
          S.sfx("tick", 3.05, { gain: 0.5 });
          lks.forEach((_, i) => S.sfx("thud", 4.4 + i * 0.5, { gain: 0.3 }));
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(ph, t, 0.2, 0.8, { y: 240 }, "out5");
            E.enter(tag, t, 0.8, 0.5, { x: -30 }, "back");
            jobs.forEach((j, i) => E.enter(j, t, 1.0 + i * 0.4, 0.4, { x: 30 }));
            const c = E.center(cb);
            E.tapAnim(tap.finger, tap.ripple, t, 3.0, c.x, c.y);
            tk.style.opacity = t >= 3.0 ? 1 : 0;
            cb.style.background = t >= 3.0 ? "var(--mist)" : "transparent";
            lks.forEach((l, i) => E.enter(l, t, 4.4 + i * 0.5, 0.4, { y: 10 }));
            E.enter(tag2, t, 5.0, 0.5, { x: 30 }, "back");
          };
        },
      },
      {
        name: "notify",
        min: 7,
        vo: "New bookings and today's check-ins show up as notifications, not inbox clutter.",
        build(S) {
          const hl = S.add(E.headline("Notifications,\nnot *inbox clutter*", { size: 44, top: 70 }));
          const ns = [
            ["New booking · Airbnb", "Cedar Cottage · 21 Dec → 23 Dec", "2m ago"],
            ["Arriving today", "Riya Mehta · Pine View 2BHK · 2 pm", "8:00 am"],
            ["New guest details", "James Clarke sent their details and ID", "9:41 am"],
            ["Task due today", "Deep clean · Studio 7", "10:00 am"],
          ].map(([a, b, w], i) => S.add(E.notif({ title: a, body: b, when: w, top: 260 + i * 100, left: 40, width: 460 })));
          ns.forEach((_, i) => S.sfx("ding", 0.6 + i * 0.75, { gain: 0.55 - i * 0.05 }));
          return (t) => {
            E.words(hl, t, 0.1);
            ns.forEach((n, i) => E.enter(n, t, 0.6 + i * 0.75, 0.5, { y: -40, s: 0.92 }, "back"));
          };
        },
      },
      {
        name: "end",
        min: 8,
        tr: "wipe",
        wipeAt: "50% 90%",
        vo: "Every booking, in one calendar. Try HostBook free.",
        build(S) { return E.endCard(S, { headline: "Airbnb, Booking.com\nand direct. *One calendar.*" }); },
      },
    ],
  });
})();
