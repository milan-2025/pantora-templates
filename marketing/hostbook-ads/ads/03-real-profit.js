/* Ad 3 · "Real profit" — what each listing really earns. All numbers are demo numbers and add up. */
(() => {
  const IN = 84500;
  const COSTS = [
    ["Platform fees", 9300, "chart"],
    ["Cleaning", 6000, "sparkles"],
    ["Electricity bill", 4850, "alert"],
    ["Caretaker salary", 12000, "users"],
    ["AC repair", 3500, "wrench"],
  ];
  const OUT = COSTS.reduce((a, c) => a + c[1], 0); // 35,650
  const PROFIT = IN - OUT; // 48,850
  const LISTINGS = [
    ["Pine View 2BHK", 24600, 14, 3215],
    ["Cedar Cottage", 17150, 10, 2890],
    ["Studio 7, Old Town", 7100, 5, 2180],
  ];
  const inr = E.fmtINR;

  E.ad({
    id: "03-real-profit",
    title: "HostBook: finally see what each listing really earns",
    voice: "af_heart",
    music: { bpm: 104, key: 60, mood: "warm" },
    scenes: [
      {
        name: "payout",
        min: 6.5,
        vo: "Eighty-four thousand, five hundred rupees came in this month. Great month, right?",
        build(S) {
          const k = S.add(`<div class="abs center-x kicker" style="top:250px;width:400px;text-align:center">Came in this month</div>`);
          const num = S.add(`<div class="abs center-x serif" style="top:290px;width:520px;text-align:center;font-size:104px;color:var(--ink)">₹0</div>`);
          const srcs = S.add(`<div class="abs center-x" style="top:430px;width:480px;display:flex;justify-content:center;gap:10px">
              ${[["Airbnb", "var(--airbnb)"], ["Booking.com", "var(--booking)"], ["Direct", "var(--teal)"]].map(([n, c]) => `<span class="pill" style="background:#fff;border:1px solid var(--line)"><span style="width:9px;height:9px;border-radius:50%;background:${c}"></span>${n}</span>`).join("")}</div>`);
          const hl = S.add(E.headline("Great month,\n*right?*", { size: 54, top: 560 }));
          S.sfx("count", 0.5, { dur: 1.5, gain: 0.45 });
          S.sfx("cash", 2.0, { gain: 0.7 });
          return (t) => {
            E.enter(k, t, 0.2, 0.5, { y: 10 });
            E.enter(num, t, 0.3, 0.6, { s: 0.8 });
            E.count(num, t, 0.5, 2.0, 0, IN);
            E.set(num, { o: E.p(t, 0.3, 0.6), s: 1 + E.p(t, 2.0, 2.12) * 0.06 - E.p(t, 2.12, 2.5) * 0.06 });
            E.enter(srcs, t, 1.0, 0.5, { y: 14 });
            E.words(hl, t, 2.8, { stagger: 0.12 });
          };
        },
      },
      {
        name: "costs",
        min: 9,
        tr: "cut",
        whoosh: false,
        vo: "Then come platform fees. Cleaning. The electricity bill. Your caretaker's salary. And that AC repair.",
        build(S) {
          const k = S.add(`<div class="abs center-x kicker" style="top:120px;width:400px;text-align:center">Came in this month</div>`);
          const num = S.add(`<div class="abs center-x serif" style="top:150px;width:520px;text-align:center;font-size:84px;color:var(--ink)">${inr(IN)}</div>`);
          const chips = COSTS.map(([n, v, ic], i) => S.add(`<div class="card abs" style="left:60px;top:${310 + i * 92}px;width:420px;height:76px;display:flex;align-items:center;gap:14px;padding:0 18px">
              <div style="width:44px;height:44px;border-radius:14px;background:#fbe6dd;display:grid;place-items:center;flex:none">${E.ico(ic, 22, "#c4552d")}</div>
              <div style="flex:1;font:600 17px/1.2 Poppins">${n}</div>
              <div style="font:600 19px/1 Poppins;color:var(--rust)">−${inr(v)}</div></div>`));
          const at = [0.35, 1.45, 2.2, 3.15, 4.4];
          at.forEach((a) => { S.sfx("drop", a + 0.1, { gain: 0.55 }); S.sfx("count", a + 0.2, { dur: 0.4, gain: 0.25 }); });
          return (t, d) => {
            E.set(k, { o: 1 });
            let v = IN;
            COSTS.forEach(([, c], i) => { v -= c * E.p(t, at[i] + 0.2, at[i] + 0.6); });
            num.textContent = inr(v);
            num.style.color = t > at[0] + 0.2 ? "var(--rust)" : "var(--ink)";
            E.set(num, { x: t > at[0] && t < 5.2 ? Math.sin(t * 40) * 1.2 : 0 });
            chips.forEach((c, i) => E.enter(c, t, at[i], 0.45, { x: 300, r: 6 }, "back"));
          };
        },
      },
      {
        name: "unknown",
        min: 5,
        tr: "push",
        vo: "So what did you really make? Most hosts never know.",
        build(S) {
          const note = S.add(`<div class="paper abs" style="left:70px;top:200px;width:400px;height:420px;padding:26px 28px;background:#fffbe9;transform-origin:center">
              ${["84,500", "− 9,300 fees?", "− 6,000", "− elec ~5k??", "− salary", "− AC ...", "= ???"].map((l, i) => `<div class="handwriting line" style="font-size:${i === 6 ? 44 : 32}px;color:${i === 6 ? "var(--rust)" : "#3b3b8f"};line-height:1.25">${l}</div>`).join("")}
            </div>`);
          const lines = [...note.querySelectorAll(".line")];
          const scribble = S.add(`<svg class="abs" style="left:90px;top:230px" width="360" height="360" viewBox="0 0 360 360"><path d="M20 300 C 80 200, 120 340, 170 230 S 260 120, 300 250 S 340 330, 340 200" fill="none" stroke="#c4552d" stroke-width="5" stroke-linecap="round" stroke-dasharray="900" stroke-dashoffset="900"/></svg>`);
          const path = scribble.querySelector("path");
          const hl = S.add(E.headline("What did you\n*really* make?", { size: 50, top: 670 }));
          S.sfx("paper", 0.2, { gain: 0.5 });
          S.sfx("error", 2.4, { gain: 0.35 });
          return (t) => {
            E.enter(note, t, 0.1, 0.6, { y: 40, r: -4 });
            E.set(note, { o: E.p(t, 0.1, 0.4), r: -3 + Math.sin(t) * 0.5, y: 40 * (1 - E.p(t, 0.1, 0.7)) });
            lines.forEach((l, i) => E.set(l, { o: E.p(t, 0.3 + i * 0.25, 0.5 + i * 0.25) }));
            path.setAttribute("stroke-dashoffset", (900 * (1 - E.p(t, 2.1, 2.9, "inOut"))).toFixed(1));
            E.words(hl, t, 1.0);
          };
        },
      },
      {
        name: "money",
        min: 8,
        tr: "wipe",
        wipeAt: "50% 50%",
        bg: "var(--sand)",
        vo: "HostBook puts every payout, fee and expense in one place, and shows your real profit.",
        build(S) {
          const head = S.add(`<div class="abs" style="left:36px;top:70px;display:flex;align-items:center;gap:12px">${E.icon(44)}<div class="serif" style="font-size:40px">Money</div></div>`);
          const sub = S.add(`<div class="abs" style="left:36px;top:128px;font:400 15px/1.3 Poppins;color:var(--muted)">Income, expenses and profit for each listing · December</div>`);
          const cards = [
            ["Income", IN, `${29} nights booked`, "var(--ink)"],
            ["Expenses", OUT, "fees, cleaning, bills, salary", "var(--ink)"],
            ["Profit", PROFIT, `${Math.round((PROFIT / IN) * 100)}% margin`, "var(--leaf)"],
            ["Occupancy", 31, "29 of 93 nights", "var(--ink)"],
          ].map(([k, v, s, c], i) => {
            const el = S.add(`<div class="card stat abs" style="left:${i % 2 ? 278 : 36}px;top:${180 + Math.floor(i / 2) * 150}px;width:226px;height:134px;padding:18px">
                <div class="k" style="font-size:11px">${k}</div><div class="v" style="font-size:36px;color:${c}">0</div><div class="s" style="font-size:12px">${s}</div></div>`);
            return { el, v, num: el.querySelector(".v"), pct: k === "Occupancy" };
          });
          const big = cards[2].el;
          const ring = S.add(`<div class="abs" style="left:30px;top:324px;width:238px;height:146px;border-radius:20px;border:3px solid var(--sun)"></div>`);
          const bar = S.add(`<div class="card abs" style="left:36px;top:500px;width:468px;padding:18px 20px">
              <div style="font:600 15px/1 Poppins;margin-bottom:14px">Where the money goes</div>
              <div style="display:flex;height:22px;border-radius:11px;overflow:hidden">${COSTS.map(([, v], i) => `<div class="seg" style="width:${(v / OUT) * 100}%;background:${["#c4552d", "#e9a23b", "#1f5f5b", "#6b8f8a", "#3b1f4a"][i]}"></div>`).join("")}</div>
              <div style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:12px;font:400 11.5px/1.2 Poppins;color:var(--muted)">${COSTS.map(([n, v], i) => `<span style="display:flex;align-items:center;gap:5px"><span style="width:8px;height:8px;border-radius:2px;background:${["#c4552d", "#e9a23b", "#1f5f5b", "#6b8f8a", "#3b1f4a"][i]}"></span>${n} ${inr(v)}</span>`).join("")}</div></div>`);
          const segs = [...bar.querySelectorAll(".seg")];
          const demo = S.add(`<div class="abs demo-tag" style="right:36px;top:84px">Demo data</div>`);
          const hl = S.add(E.headline("Your *real* profit,\nnot a guess", { size: 46, top: 700 }));
          S.sfx("count", 0.8, { dur: 1.2, gain: 0.4 });
          S.sfx("cash", 2.1, { gain: 0.6 });
          return (t) => {
            E.enter(head, t, 0.1, 0.5, { y: 14 });
            E.words(hl, t, 2.6);
            E.enter(sub, t, 0.25, 0.5, { y: 10 });
            E.enter(demo, t, 0.4, 0.5, {});
            cards.forEach((c, i) => {
              E.enter(c.el, t, 0.4 + i * 0.12, 0.5, { y: 30, s: 0.95 }, "back");
              if (c.pct) c.num.textContent = Math.round(E.lerp(0, c.v, E.p(t, 0.8, 2.0))) + "%";
              else E.count(c.num, t, 0.8, 2.0, 0, c.v);
            });
            E.set(big, { o: 1, s: 1 + E.p(t, 2.1, 2.25) * 0.05 - E.p(t, 2.25, 2.6) * 0.05 });
            E.set(ring, { o: E.win(t, 2.1, null, 0.3) * (0.6 + 0.4 * Math.sin(t * 5)) });
            E.enter(bar, t, 1.2, 0.6, { y: 30 });
            let acc = 0;
            segs.forEach((s, i) => { s.style.transform = `scaleX(${E.p(t, 1.5 + i * 0.15, 1.9 + i * 0.15).toFixed(3)})`; s.style.transformOrigin = "left"; acc++; });
          };
        },
      },
      {
        name: "listings",
        min: 7.5,
        vo: "Compare every listing side by side, with occupancy and your average nightly rate. Now you know which one needs work.",
        build(S) {
          const hl = S.add(E.headline("Every listing,\n*side by side*", { size: 46, top: 64 }));
          const max = LISTINGS[0][1];
          const rows = LISTINGS.map(([n, p, nights, rate], i) => {
            const el = S.add(`<div class="card abs" style="left:36px;top:${240 + i * 168}px;width:468px;height:148px;padding:18px 20px">
                <div style="display:flex;justify-content:space-between;align-items:baseline"><div style="font:600 18px/1.2 Poppins">${n}</div><div class="serif val" style="font-size:30px;color:${i === 2 ? "var(--rust)" : "var(--leaf)"}">₹0</div></div>
                <div style="margin-top:14px;height:16px;border-radius:8px;background:#efe8dc;overflow:hidden"><div class="b" style="height:100%;width:${(p / max) * 100}%;border-radius:8px;background:${i === 2 ? "var(--rust)" : "var(--teal)"};transform-origin:left"></div></div>
                <div style="display:flex;gap:18px;margin-top:14px;font:400 13px/1 Poppins;color:var(--muted)"><span>Occupancy <b style="color:var(--ink)">${Math.round((nights / 31) * 100)}%</b></span><span>Avg night <b style="color:var(--ink)">${inr(rate)}</b></span></div></div>`);
            return { el, p, val: el.querySelector(".val"), b: el.querySelector(".b") };
          });
          const flag = S.add(`<div class="abs" style="left:330px;top:${240 + 2 * 168 - 16}px"><span class="pill" style="background:var(--rust);color:#fff;font-size:12px">${E.ico("alert", 14, "#fff")} Needs work</span></div>`);
          rows.forEach((_, i) => S.sfx("pop", 0.5 + i * 0.5, { gain: 0.45 }));
          S.sfx("error", 5.2, { gain: 0.3 });
          return (t) => {
            E.words(hl, t, 0.1);
            rows.forEach((r, i) => {
              const a = 0.5 + i * 0.5;
              E.enter(r.el, t, a, 0.5, { x: 60 });
              r.b.style.transform = `scaleX(${E.p(t, a + 0.3, a + 1.3, "inOut").toFixed(3)})`;
              E.count(r.val, t, a + 0.3, a + 1.3, 0, r.p);
            });
            E.enter(flag, t, 5.2, 0.5, { s: 0.3, r: -10 }, "back");
          };
        },
      },
      {
        name: "statement",
        min: 8,
        vo: "Get a bank-style statement, and send an Excel export straight to your CA.",
        build(S) {
          const hl = S.add(E.headline("A statement your\n*CA will like*", { size: 44, top: 64 }));
          const rows = [
            ["1 Dec", "Airbnb payout · Arjun Nair", 15600, 15600],
            ["2 Dec", "Cleaning · Cedar Cottage", -1500, 14100],
            ["4 Dec", "Direct · Riya Mehta", 10150, 24250],
            ["4 Dec", "Booking.com · James Clarke", 4760, 29010],
            ["5 Dec", "Electricity bill", -4850, 24160],
            ["6 Dec", "AC repair · Studio 7", -3500, 20660],
            ["7 Dec", "Caretaker salary", -12000, 8660],
          ];
          const st = S.add(`<div class="card abs" style="left:36px;top:220px;width:468px;padding:16px 18px;overflow:hidden">
              <div style="display:grid;grid-template-columns:52px 1fr 80px 74px;font:600 10px/1 Poppins;color:var(--muted);letter-spacing:0.06em;padding-bottom:10px;border-bottom:1.5px solid var(--ink)"><span>DATE</span><span>DETAILS</span><span style="text-align:right">AMOUNT</span><span style="text-align:right">BALANCE</span></div>
              ${rows.map(([d, n, a, b]) => `<div class="r" style="display:grid;grid-template-columns:52px 1fr 80px 74px;font:400 12.5px/1.2 Poppins;padding:11px 0;border-bottom:1px solid var(--line)"><span style="color:var(--muted)">${d}</span><span>${n}</span><span style="text-align:right;font-weight:600;color:${a > 0 ? "var(--leaf)" : "var(--rust)"}">${a > 0 ? "+" : "−"}${inr(Math.abs(a))}</span><span style="text-align:right">${inr(b)}</span></div>`).join("")}
            </div>`);
          const rs = [...st.querySelectorAll(".r")];
          const btn = S.add(`<div class="abs" style="left:300px;top:640px"><span class="btn" style="background:var(--mist);color:var(--teal);font-size:15px;padding:12px 18px">${E.ico("download", 18, "#1f5f5b")} Excel</span></div>`);
          const file = S.add(`<div class="chip" style="left:60px;top:740px">${E.ico("file", 20, "#2e8b57")}HostBook-December-2026.xlsx</div>`);
          const ca = S.add(`<div class="abs" style="left:400px;top:724px;width:72px;height:72px;border-radius:50%;background:var(--plum);color:#fff;display:grid;place-items:center;font:600 20px/1 Poppins">CA</div>`);
          const tap = E.tapEls(S.el);
          rs.forEach((_, i) => S.sfx("tick", 0.6 + i * 0.18, { gain: 0.18 }));
          S.sfx("tap", 2.7, { gain: 0.6 });
          S.sfx("send", 3.5, { gain: 0.6 });
          S.sfx("success", 4.3, { gain: 0.5 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(st, t, 0.3, 0.6, { y: 30 });
            rs.forEach((r, i) => E.enter(r, t, 0.6 + i * 0.18, 0.35, { x: 20 }));
            E.enter(btn, t, 1.8, 0.5, { y: 20 }, "back");
            const c = E.center(btn.firstElementChild);
            E.tapAnim(tap.finger, tap.ripple, t, 2.7, c.x, c.y);
            E.enter(file, t, 2.9, 0.5, { y: -30, s: 0.6 }, "back");
            E.enter(ca, t, 3.0, 0.5, { s: 0.3 }, "back");
            const k = E.p(t, 3.5, 4.2, "inOut");
            if (t > 3.5) E.set(file, { o: 1 - E.p(t, 4.0, 4.25), x: 300 * k, y: -40 * Math.sin(Math.PI * k), s: 1 - 0.6 * k });
            E.set(ca, { o: E.p(t, 3.0, 3.3), s: 1 + E.p(t, 4.2, 4.35) * 0.15 - E.p(t, 4.35, 4.7) * 0.15 });
          };
        },
      },
      {
        name: "expense",
        min: 6.5,
        vo: "Spent something? Add it in seconds, right from your phone.",
        build(S) {
          const hl = S.add(E.headline("Add an expense\nin *seconds*", { size: 46, top: 64 }));
          const ph = S.add(E.phone({ src: E.shot("today"), top: 220 }));
          const scr = ph.querySelector(".screen");
          const dim = E.html(`<div style="position:absolute;inset:0;background:rgba(15,30,30,0.45)"></div>`);
          const sheet = E.html(`<div style="position:absolute;left:0;right:0;bottom:0;height:62%;background:#fff;border-radius:22px 22px 0 0;padding:16px 14px">
              <div style="width:40px;height:4px;border-radius:2px;background:#ddd;margin:0 auto 12px"></div>
              <div class="serif" style="font-size:20px">New expense</div>
              <div style="font:600 8px/1 Poppins;color:var(--muted);margin-top:12px;letter-spacing:0.06em">AMOUNT</div>
              <div class="amt serif" style="font-size:30px;margin-top:4px;border-bottom:1.5px solid var(--teal);padding-bottom:4px;min-height:42px"></div>
              <div style="font:600 8px/1 Poppins;color:var(--muted);margin-top:12px;letter-spacing:0.06em">WHAT FOR</div>
              <div class="what" style="font:500 13px/1.2 Poppins;margin-top:6px;border:1px solid var(--line);border-radius:10px;padding:8px;min-height:32px"></div>
              <div style="display:flex;gap:6px;margin-top:10px">${["Cedar Cottage", "Repairs"].map((c) => `<span class="tag" style="font-size:10px;padding:5px 8px">${c}</span>`).join("")}</div>
              <div class="save btn" style="width:100%;margin-top:14px;font-size:13px;padding:10px">Save</div></div>`);
          scr.append(dim, sheet);
          const amt = sheet.querySelector(".amt"), what = sheet.querySelector(".what"), save = sheet.querySelector(".save");
          const toast = S.add(`<div class="abs center-x" style="top:810px;width:360px;text-align:center"><span class="pill" style="background:var(--ink);color:#fff;font-size:14px;padding:11px 16px">${E.ico("check", 16, "#5fd18a", 3)} Expense added · Cedar Cottage</span></div>`);
          const tap = E.tapEls(S.el);
          S.sfx("tap", 1.2, { gain: 0.6 });
          S.sfx("swoosh", 1.25, { gain: 0.3, dur: 0.35 });
          S.sfx("type", 1.8, { dur: 0.5, gain: 0.4 });
          S.sfx("type", 2.6, { dur: 0.7, gain: 0.4 });
          S.sfx("tap", 3.8, { gain: 0.6 });
          S.sfx("success", 4.0, { gain: 0.5 });
          return (t) => {
            E.words(hl, t, 0.1);
            E.enter(ph, t, 0.2, 0.7, { y: 200 }, "out5");
            // "+ Expense" button on the Today screen sits at about 28%,19% of the phone screen
            const bx = 139 + 9 + 244 * 0.18, by = 220 + 9 + 528 * 0.19;
            E.tapAnim(tap.finger, tap.ripple, t, 1.2, bx, by);
            E.set(dim, { o: E.p(t, 1.25, 1.5) * (1 - E.p(t, 4.0, 4.3)) });
            const k = E.p(t, 1.25, 1.6, "out") * (1 - E.p(t, 4.0, 4.35, "in"));
            E.set(sheet, { y: 340 * (1 - k) });
            E.type(amt, t, 1.8, "₹800", 8, t < 3.8);
            E.type(what, t, 2.6, "Plumber, kitchen tap", 26, t < 3.8);
            if (t > 2.0) { const c = E.center(save); E.tapAnim(tap.finger, tap.ripple, t, 3.8, c.x, c.y, { x: bx, y: by }); }
            E.enter(toast, t, 4.1, 0.5, { y: 20, s: 0.9 }, "back");
          };
        },
      },
      {
        name: "end",
        min: 8,
        tr: "wipe",
        wipeAt: "50% 90%",
        vo: "Know what every listing really earns. Try HostBook free.",
        build(S) { return E.endCard(S, { headline: "Finally see what each\nlisting *really earns.*" }); },
      },
    ],
  });
})();
