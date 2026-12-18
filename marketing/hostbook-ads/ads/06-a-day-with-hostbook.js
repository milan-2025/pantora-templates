/* Ad 6 · "A day with HostBook" — morning to night with templates, caretaker, check-in, repeat tasks. */
(() => {
  /** the time-of-day badge each scene opens with */
  const clock = (S, time, icon, dark) => {
    const el = S.add(`<div class="abs" style="left:36px;top:56px;display:flex;align-items:center;gap:10px;padding:10px 16px 10px 12px;border-radius:999px;background:${dark ? "rgba(255,255,255,0.1)" : "#fff"};border:1px solid ${dark ? "rgba(255,255,255,0.2)" : "var(--line)"};box-shadow:0 10px 24px -16px rgba(0,0,0,0.4)">
        <div style="width:36px;height:36px;border-radius:50%;background:${dark ? "#2a3a48" : "#fdf0d8"};display:grid;place-items:center">${E.ico(icon, 20, dark ? "#f3e3b5" : "#e9a23b")}</div>
        <div class="serif" style="font-size:28px;color:${dark ? "#fff" : "var(--ink)"}">${time}</div></div>`);
    S.sfx("tick", 0.15, { gain: 0.35 });
    return (t) => E.enter(el, t, 0.05, 0.5, { x: -40 }, "back");
  };
  /** a WhatsApp template card */
  const tpl = (S, { top, name, to, body }) => S.add(`<div class="card abs" style="left:36px;top:${top}px;width:468px;padding:18px">
      <div style="display:flex;justify-content:space-between;align-items:center"><div style="display:flex;gap:10px;align-items:center"><div style="width:38px;height:38px;border-radius:12px;background:var(--mist);display:grid;place-items:center">${E.ico("message", 20, "#1f5f5b")}</div><div><div style="font:600 15px/1.2 Poppins">${name}</div><div style="font:400 11.5px/1.2 Poppins;color:var(--muted)">To ${to}</div></div></div><span class="tag">Template</span></div>
      <div class="body" style="margin-top:14px;background:var(--wa-out);border-radius:12px;padding:12px 14px;font:400 13.5px/1.45 Poppins;color:#111b21;min-height:60px;white-space:pre-line"></div>
      <div class="send btn" style="margin-top:14px;width:100%;background:var(--wa);font-size:15px;padding:12px">${E.ico("send", 17, "#fff")} Send on WhatsApp</div></div>`);

  E.ad({
    id: "06-a-day-with-hostbook",
    title: "HostBook: run your stays, not your paperwork",
    voice: "af_bella",
    music: { bpm: 112, key: 67, mood: "bright" },
    scenes: [
      {
        name: "8am",
        min: 7,
        vo: "Eight a.m. Before your first cup of tea, HostBook already knows your day. Two check-ins. Two checkouts.",
        build(S) {
          const c = clock(S, "8:00 am", "sun");
          const hl = S.add(E.headline("Your day,\n*already planned*", { size: 44, top: 130 }));
          const ph = S.add(E.phone({ src: E.shot("today"), top: 270, width: 250, left: 145 }));
          E.goodMorning(ph);
          const a = S.add(`<div class="chip" style="left:18px;top:420px">${E.ico("login", 18, "#1f5f5b")}2 check-ins</div>`);
          const b = S.add(`<div class="chip" style="left:360px;top:500px">${E.ico("logout", 18, "#c4552d")}2 checkouts</div>`);
          const sun = S.add(`<div class="abs" style="left:430px;top:28px;width:84px;height:84px;border-radius:50%;background:radial-gradient(circle,#ffe7a8,#f3b54a 60%,rgba(243,181,74,0) 72%)"></div>`);
          S.sfx("sparkle", 0.2, { gain: 0.35 });
          S.sfx("pop", 3.9, { gain: 0.5 });
          S.sfx("pop", 4.7, { gain: 0.5 });
          return (t) => {
            c(t);
            E.set(sun, { o: E.p(t, 0, 1), y: 50 * (1 - E.p(t, 0, 2.5)) });
            E.words(hl, t, 0.4);
            E.enter(ph, t, 0.5, 0.8, { y: 260 }, "out5");
            E.enter(a, t, 3.9, 0.45, { x: -30, s: 0.8 }, "back");
            E.enter(b, t, 4.7, 0.45, { x: 30, s: 0.8 }, "back");
          };
        },
      },
      {
        name: "10am",
        min: 7.5,
        vo: "Ten a.m. Send tonight's guest their check-in details from a ready template, already filled in from the booking.",
        build(S) {
          const c = clock(S, "10:00 am", "sun");
          const hl = S.add(E.headline("Templates that\n*fill themselves in*", { size: 42, top: 130 }));
          const card = tpl(S, { top: 290, name: "Check-in details", to: "Kabir Sethi · Pine View 2BHK" });
          const body = card.querySelector(".body"), send = card.querySelector(".send");
          const text = "Hi Kabir, welcome! Check-in at Pine View 2BHK is from 2 pm.\nAddress: Pine View, Chotta Shimla\nWi-Fi: PineView_5G / snowfall26\nPlease fill your guest details here: pandoratemplates.com/hostbook/c/P2W8T";
          const fills = S.add(`<div class="abs center-x" style="top:700px;width:470px;display:flex;flex-wrap:wrap;justify-content:center;gap:8px">${["{guest}", "{listing}", "{checkinTime}", "{wifi}", "{checkinLink}"].map((f) => `<span class="pill f" style="background:#fff;border:1px solid var(--line);font:500 12px/1 Poppins;color:var(--teal)">${f}</span>`).join("")}</div>`);
          const fs = [...fills.querySelectorAll(".f")];
          const tap = E.tapEls(S.el);
          S.sfx("type", 1.0, { dur: 2.2, gain: 0.28 });
          fs.forEach((_, i) => S.sfx("tick", 1.2 + i * 0.4, { gain: 0.2 }));
          S.sfx("tap", 4.4, { gain: 0.6 });
          S.sfx("send", 4.5, { gain: 0.6 });
          return (t) => {
            c(t);
            E.words(hl, t, 0.3);
            E.enter(card, t, 0.5, 0.6, { y: 40 });
            E.type(body, t, 1.0, text, 85, false);
            fs.forEach((f, i) => E.enter(f, t, 1.2 + i * 0.4, 0.4, { y: 14, s: 0.8 }, "back"));
            const p = E.center(send);
            E.tapAnim(tap.finger, tap.ripple, t, 4.4, p.x, p.y);
            send.innerHTML = t >= 4.5 ? `${E.ico("check", 17, "#fff", 3)} Sent` : `${E.ico("send", 17, "#fff")} Send on WhatsApp`;
          };
        },
      },
      {
        name: "1130am",
        min: 7,
        vo: "Eleven thirty. Ramesh, your caretaker, ticks off the cleaning list from his own phone.",
        build(S) {
          const c = clock(S, "11:30 am", "sun");
          const hl = S.add(E.headline("Cleaning,\n*ticked off*", { size: 46, top: 130 }));
          const items = ["Clean Studio 7", "Fresh linen · Pine View 2BHK", "Restock toiletries", "Check the geyser"];
          const inner = `<div style="padding:40px 14px 10px;background:var(--sand);height:100%">
              <div style="font:400 11px/1 Poppins;color:var(--muted)">Ramesh · Caretaker</div>
              <div class="serif" style="font-size:22px;margin:4px 0 8px">Cleaning list</div>
              ${items.map((x, i) => `<div class="it it${i}" style="margin-top:8px;background:#fff;border:1px solid var(--line);border-radius:14px;padding:11px 10px;display:flex;align-items:center;gap:10px;font:500 12px/1.25 Poppins">
                <div class="cb" style="width:22px;height:22px;border-radius:7px;border:2px solid var(--teal);display:grid;place-items:center;flex:none"><span class="tk" style="opacity:0">${E.ico("check", 14, "#fff", 3.5)}</span></div><span class="tx">${x}</span></div>`).join("")}
              <div class="all" style="margin-top:14px;text-align:center;font:600 12px/1 Poppins;color:var(--leaf);opacity:0">All done · 11:52 am</div></div>`;
          const ph = S.add(E.phone({ inner, top: 280, demo: false }));
          const its = [...ph.querySelectorAll(".it")], all = ph.querySelector(".all");
          const tap = E.tapEls(S.el);
          const at = [1.6, 2.4, 3.2, 4.0];
          at.forEach((a) => { S.sfx("tap", a, { gain: 0.5 }); S.sfx("tick", a + 0.05, { gain: 0.35 }); });
          S.sfx("success", 4.5, { gain: 0.45 });
          return (t) => {
            c(t);
            E.words(hl, t, 0.3);
            E.enter(ph, t, 0.4, 0.8, { y: 240 }, "out5");
            its.forEach((it, i) => {
              const cb = it.querySelector(".cb"), tk = it.querySelector(".tk"), tx = it.querySelector(".tx");
              const on = t >= at[i];
              cb.style.background = on ? "var(--teal)" : "transparent";
              tk.style.opacity = on ? 1 : 0;
              tx.style.color = on ? "var(--muted)" : "var(--ink)";
              tx.style.textDecoration = on ? "line-through" : "none";
              E.set(cb, { s: on ? 1 + 0.25 * (1 - E.p(t, at[i], at[i] + 0.25)) : 1 });
            });
            const cur = at.findIndex((a) => t < a + 0.3);
            if (cur >= 0) {
              const p = E.center(its[cur].querySelector(".cb"));
              const prev = cur > 0 ? E.center(its[cur - 1].querySelector(".cb")) : { x: p.x + 60, y: p.y + 140 };
              E.tapAnim(tap.finger, tap.ripple, t, at[cur], p.x, p.y, prev);
            } else E.set(tap.finger, { o: 0 });
            E.set(all, { o: E.p(t, 4.5, 4.8) });
          };
        },
      },
      {
        name: "2pm",
        min: 6.5,
        vo: "Two p.m. Tonight's guest has already sent their details and ID. No chasing.",
        build(S) {
          const c = clock(S, "2:00 pm", "sun");
          const n = S.add(E.notif({ title: "New guest details", body: "Kabir Sethi sent their details and ID", top: 150, left: 36, width: 468 }));
          const card = S.add(`<div class="card abs" style="left:36px;top:280px;width:468px;padding:22px">
              <div style="display:flex;gap:14px;align-items:center"><div style="width:58px;height:58px;border-radius:50%;background:var(--mist);display:grid;place-items:center;font:600 22px/1 Poppins;color:var(--teal)">K</div>
              <div><div style="font:600 20px/1.2 Poppins">Kabir Sethi <span class="tag" style="margin-left:4px">Returning guest</span></div><div style="font:400 13px/1.3 Poppins;color:var(--muted)">98100 00004 · Chandigarh</div></div></div>
              ${[["idcard", "Voter ID", "Checked"], ["camera", "ID photos", "Front and back"], ["file", "House rules", "Accepted"], ["users", "Guests", "2 adults"]].map(([ic, a, b], i) => `<div class="row row${i}" style="display:flex;align-items:center;gap:12px;margin-top:14px;padding-top:14px;border-top:1px solid var(--line)"><div style="width:36px;height:36px;border-radius:10px;background:var(--mist);display:grid;place-items:center">${E.ico(ic, 18, "#1f5f5b")}</div><div style="flex:1;font:500 15px/1.2 Poppins">${a}</div><div style="display:flex;gap:6px;align-items:center;font:500 13px/1 Poppins;color:var(--leaf)">${b}${E.ico("check", 16, "#2e8b57", 3)}</div></div>`).join("")}</div>`);
          const rows = [...card.querySelectorAll(".row")];
          const hl = S.add(E.headline("No *chasing* guests", { size: 44, top: 730 }));
          S.sfx("ding", 0.7, { gain: 0.8 });
          rows.forEach((_, i) => S.sfx("tick", 1.9 + i * 0.35, { gain: 0.3 }));
          return (t) => {
            c(t);
            E.enter(n, t, 0.7, 0.5, { y: -40, s: 0.95 }, "back");
            E.enter(card, t, 1.3, 0.6, { y: 40 });
            rows.forEach((r, i) => E.enter(r, t, 1.9 + i * 0.35, 0.4, { x: 20 }));
            E.words(hl, t, 3.4);
          };
        },
      },
      {
        name: "5pm",
        min: 7,
        vo: "Five p.m. The AC service at Cedar Cottage is due today. It comes back every three months, so you never forget.",
        build(S) {
          const c = clock(S, "5:00 pm", "sun");
          const hl = S.add(E.headline("Reminders that\n*come back*", { size: 46, top: 130 }));
          const task = S.add(`<div class="card abs" style="left:36px;top:300px;width:468px;padding:20px;display:flex;gap:14px;align-items:center;border:2px solid var(--sun)">
              <div style="width:56px;height:56px;border-radius:16px;background:#fdf0d8;display:grid;place-items:center">${E.ico("wrench", 28, "#e9a23b")}</div>
              <div style="flex:1"><div style="font:600 19px/1.2 Poppins">AC service</div><div style="display:flex;gap:10px;align-items:center;font:400 13px/1.3 Poppins;color:var(--muted);margin-top:4px">Cedar Cottage <span style="display:flex;gap:4px;align-items:center">${E.ico("repeat", 13, "#6c7679")}Every 3 months</span></div></div>
              <span class="pill" style="background:var(--rust);color:#fff;font-size:12px">Due today</span></div>`);
          const nexts = ["Mar 2027", "Jun 2027", "Sep 2027", "Dec 2027"].map((m, i) => S.add(`<div class="abs" style="left:${36 + i * 120}px;top:440px;width:108px;padding:12px 0;border-radius:14px;background:#fff;border:1px dashed #cdbfa9;text-align:center;font:500 13px/1.3 Poppins;color:var(--muted)">${E.ico("calendar", 16, "#1f5f5b").replace('style="display:block', 'style="display:block;margin:0 auto 4px')}${m}</div>`));
          const others = [["Pay electricity bill", "Every month"], ["Pest control", "Every 3 months"], ["Water tank cleaning", "Every 6 months"]].map(([a, b], i) => S.add(`<div class="abs" style="left:36px;top:${560 + i * 64}px;width:468px;height:54px;border-radius:14px;background:rgba(255,255,255,0.75);border:1px solid var(--line);display:flex;align-items:center;gap:12px;padding:0 16px;font:500 14px/1 Poppins">${E.ico("repeat", 18, "#1f5f5b")}<span style="flex:1">${a}</span><span style="color:var(--muted);font-size:12px">${b}</span></div>`));
          S.sfx("ding", 0.9, { gain: 0.6 });
          nexts.forEach((_, i) => S.sfx("pop", 2.2 + i * 0.3, { gain: 0.35 }));
          others.forEach((_, i) => S.sfx("tick", 4.0 + i * 0.3, { gain: 0.25 }));
          return (t) => {
            c(t);
            E.words(hl, t, 0.3);
            E.enter(task, t, 0.9, 0.5, { y: 30, s: 0.95 }, "back");
            E.set(task, { o: E.p(t, 0.9, 1.2), s: 1 + Math.max(0, Math.sin((t - 1.4) * 5)) * 0.015 * (t > 1.4 ? 1 : 0) });
            nexts.forEach((n, i) => E.enter(n, t, 2.2 + i * 0.3, 0.45, { y: 20, s: 0.8 }, "back"));
            others.forEach((o, i) => E.enter(o, t, 4.0 + i * 0.3, 0.45, { x: 30 }));
          };
        },
      },
      {
        name: "7pm",
        min: 7,
        bg: "linear-gradient(180deg,#f7d9b0 0%,#f3c4a4 100%)",
        tr: "wipe",
        vo: "Seven p.m. A review request for this morning's guest. A checkout reminder for tomorrow's. Two taps.",
        build(S) {
          const c = clock(S, "7:00 pm", "sun");
          const hl = S.add(E.headline("Two taps,\n*two happy guests*", { size: 44, top: 130 }));
          const r = tpl(S, { top: 280, name: "Review request", to: "James Clarke · checked out today" });
          const k = tpl(S, { top: 560, name: "Checkout reminder", to: "Riya Mehta · leaving tomorrow" });
          const rb = r.querySelector(".body"), kb = k.querySelector(".body");
          rb.textContent = "Hi James, thank you for staying at Studio 7, Old Town! If you enjoyed it, a review would mean a lot to us.";
          kb.textContent = "Hi Riya, hope you enjoyed your stay! A gentle reminder that checkout is at 11 am tomorrow. Safe travels!";
          const rs = r.querySelector(".send"), ks = k.querySelector(".send");
          const tap = E.tapEls(S.el);
          S.sfx("tap", 2.2, { gain: 0.6 });
          S.sfx("send", 2.3, { gain: 0.55 });
          S.sfx("tap", 3.6, { gain: 0.6 });
          S.sfx("send", 3.7, { gain: 0.55 });
          return (t) => {
            c(t);
            E.words(hl, t, 0.3);
            E.enter(r, t, 0.6, 0.5, { y: 40 });
            E.enter(k, t, 1.0, 0.5, { y: 40 });
            const a = E.center(rs), b = E.center(ks);
            E.tapAnim(tap.finger, tap.ripple, t, 2.2, a.x, a.y);
            if (t > 2.5) E.tapAnim(tap.finger, tap.ripple, t, 3.6, b.x, b.y, a);
            rs.innerHTML = t >= 2.3 ? `${E.ico("check", 17, "#fff", 3)} Sent` : `${E.ico("send", 17, "#fff")} Send on WhatsApp`;
            ks.innerHTML = t >= 3.7 ? `${E.ico("check", 17, "#fff", 3)} Sent` : `${E.ico("send", 17, "#fff")} Send on WhatsApp`;
          };
        },
      },
      {
        name: "10pm",
        min: 6.5,
        tr: "wipe",
        bg: "radial-gradient(circle at 50% 20%, #23384a 0%, #121c26 75%)",
        vo: "By ten, the day is done, and every rupee is counted.",
        build(S) {
          const c = clock(S, "10:00 pm", "moon", true);
          const stars = Array.from({ length: 22 }, (_, i) => S.add(`<div class="abs" style="left:${(i * 211) % 520 + 10}px;top:${i % 2 ? (i * 97) % 110 + 120 : (i * 97) % 160 + 730}px;width:3px;height:3px;border-radius:50%;background:#fff"></div>`));
          const card = S.add(`<div class="abs" style="left:46px;top:260px;width:448px;padding:26px;border-radius:26px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.15);color:#fff">
              <div class="kicker" style="color:#f3e3b5">Today, done</div>
              ${[["login", "Checked in", "2"], ["logout", "Checked out", "2"], ["check", "Tasks done", "5"], ["message", "Messages sent", "3"]].map(([ic, a, b], i) => `<div class="row" style="display:flex;align-items:center;gap:14px;margin-top:16px;font:500 18px/1 Poppins">${E.ico(ic, 22, "#9fd3c7")}<span style="flex:1;color:rgba(255,255,255,0.85)">${a}</span><span class="serif" style="font-size:28px">${b}</span></div>`).join("")}
              <div style="height:1px;background:rgba(255,255,255,0.15);margin:20px 0 14px"></div>
              <div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font:500 16px/1 Poppins;color:rgba(255,255,255,0.85)">Earned today</span><span class="serif num" style="font-size:44px;color:#7fe0a8">₹0</span></div></div>`);
          const rows = [...card.querySelectorAll(".row")], num = card.querySelector(".num");
          rows.forEach((_, i) => S.sfx("pop", 0.9 + i * 0.3, { gain: 0.35 }));
          S.sfx("count", 2.3, { dur: 1.2, gain: 0.35 });
          S.sfx("cash", 3.5, { gain: 0.55 });
          return (t) => {
            c(t);
            stars.forEach((s, i) => E.set(s, { o: 0.2 + 0.5 * Math.abs(Math.sin(t * 1.1 + i)) }));
            E.enter(card, t, 0.4, 0.7, { y: 40 });
            rows.forEach((r, i) => E.enter(r, t, 0.9 + i * 0.3, 0.4, { x: 20 }));
            E.count(num, t, 2.3, 3.5, 0, 14910);
          };
        },
      },
      {
        name: "end",
        min: 7,
        tr: "wipe",
        wipeAt: "50% 90%",
        vo: "Run your stays, not your paperwork. Try HostBook free.",
        build(S) { return E.endCard(S, { headline: "Run your stays,\nnot your *paperwork.*" }); },
      },
    ],
  });
})();
