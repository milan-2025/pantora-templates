/* Ad 2 · "Guest register" — IDs, police register and Form C, without the paper. */
E.ad({
  id: "02-guest-register",
  title: "HostBook: guest IDs, police register and Form C. Sorted.",
  voice: "af_bella",
  music: { bpm: 92, key: 57, mood: "night" },
  scenes: [
    {
      name: "night",
      min: 6,
      bg: "radial-gradient(circle at 50% 30%, #23384a 0%, #121c26 70%)",
      vo: "Eleven forty at night. Your guest is at the door, and you still don't have their ID.",
      build(S) {
        const stars = Array.from({ length: 26 }, (_, i) => S.add(`<div class="abs" style="left:${(i * 197) % 520 + 10}px;top:${(i * 131) % 420 + 20}px;width:${2 + (i % 3)}px;height:${2 + (i % 3)}px;border-radius:50%;background:#fff"></div>`));
        const moon = S.add(`<div class="abs" style="left:400px;top:70px;color:#f3e3b5">${E.ico("moon", 64, "#f3e3b5", 1.6)}</div>`);
        const clock = S.add(`<div class="abs center-x serif" style="top:200px;width:480px;text-align:center;font-size:120px;color:#fff;letter-spacing:0.02em">11:40<span style="font-size:52px;color:var(--sun)"> pm</span></div>`);
        const hl = S.add(E.headline("Your guest is at the door.\nTheir *ID?* Not yet.", { size: 36, color: "#fff", top: 390 }));
        const door = S.add(`<div class="abs center-x" style="top:520px;width:220px;height:330px;border-radius:110px 110px 8px 8px;background:linear-gradient(180deg,#6b4a32,#4a3222);box-shadow:inset 0 0 0 10px #3a281b, 0 0 80px rgba(233,162,59,0.25)">
            <div style="position:absolute;right:30px;top:170px;width:16px;height:16px;border-radius:50%;background:var(--sun)"></div>
            <div style="position:absolute;left:50%;top:60px;width:90px;height:90px;margin-left:-45px;border-radius:50%;background:radial-gradient(circle,#ffd98a,#e9a23b 60%,#8a5a20)"></div></div>`);
        const ring = S.add(`<div class="abs center-x" style="top:470px;width:160px;text-align:center;font:600 14px/1 Poppins;color:var(--sun);letter-spacing:0.2em">DING DONG</div>`);
        S.sfx("clock", 0.0, { dur: 1.6, gain: 0.5 });
        S.sfx("doorbell", 1.9, { gain: 0.7 });
        return (t) => {
          stars.forEach((s, i) => E.set(s, { o: 0.25 + 0.5 * Math.abs(Math.sin(t * 1.3 + i)) }));
          E.enter(moon, t, 0.1, 1, { y: -20 });
          E.enter(clock, t, 0.2, 0.7, { s: 1.2, blur: 8 });
          E.words(hl, t, 1.0);
          E.enter(door, t, 1.2, 0.8, { y: 80 });
          const shake = t > 1.9 && t < 2.8 ? Math.sin(t * 60) * 2 : 0;
          E.set(ring, { o: E.win(t, 1.9, 3.0, 0.1, 0.4), x: shake, s: 1 + E.p(t, 1.9, 2.1) * 0.1 });
        };
      },
    },
    {
      name: "old-way",
      min: 6.5,
      bg: "#121c26",
      tr: "push",
      vo: "Blurry photos on WhatsApp. A handwritten register. And Form C for a foreign guest? Not anymore.",
      build(S) {
        const items = [
          ["camera", "Blurry ID photos on WhatsApp"],
          ["book", "A handwritten police register"],
          ["plane", "Form C for a foreign guest"],
        ].map(([ic, txt], i) => S.add(`<div class="abs" style="left:40px;top:${190 + i * 140}px;width:460px;height:110px;border-radius:22px;background:#1d2b38;border:1px solid #2d3e4d;display:flex;align-items:center;gap:18px;padding:0 24px;color:#e8eef0;font:500 20px/1.3 Poppins">
            <div style="width:56px;height:56px;border-radius:16px;background:#2a3a48;display:grid;place-items:center;flex:none">${E.ico(ic, 28, "#9fb3bf")}</div><div style="flex:1">${txt}</div>
            <div class="x" style="width:40px;height:40px;border-radius:50%;background:var(--rust);display:grid;place-items:center;flex:none">${E.ico("x", 22, "#fff", 3)}</div>
            <div class="strike" style="position:absolute;left:100px;right:80px;top:54px;height:3px;background:var(--rust);transform-origin:left"></div></div>`));
        const stamp = S.add(`<div class="abs center-x serif" style="top:640px;width:400px;text-align:center;font-size:64px;color:var(--sun)">Not anymore.</div>`);
        const at = [0.3, 1.6, 2.9];
        at.forEach((a) => { S.sfx("thud", a + 0.6, { gain: 0.45 }); });
        S.sfx("impact", 4.6, { gain: 0.7 });
        return (t, d) => {
          items.forEach((el, i) => {
            E.enter(el, t, at[i], 0.5, { x: -60 });
            E.enter(el.querySelector(".x"), t, at[i] + 0.6, 0.4, { s: 0.2 }, "back");
            el.querySelector(".strike").style.transform = `scaleX(${E.p(t, at[i] + 0.6, at[i] + 0.9).toFixed(3)})`;
            if (t > 4.4) E.set(el, { o: 1 - E.p(t, 4.4, 4.8) * 0.6, s: 1 - E.p(t, 4.4, 4.8) * 0.04 });
          });
          E.enter(stamp, t, 4.6, 0.45, { s: 2.2, r: -8, blur: 6 }, "out5");
        };
      },
    },
    {
      name: "link",
      min: 6,
      tr: "wipe",
      wipeAt: "50% 70%",
      bg: "var(--sand)",
      vo: "With HostBook, you send a check-in link on WhatsApp, before they arrive.",
      build(S) {
        const hl = S.add(E.headline("Send a *check-in link*\nbefore they arrive", { size: 40, top: 64 }));
        const chat = S.add(`<div class="chat" style="left:110px;top:210px;width:320px;height:560px;border-radius:30px;box-shadow:0 30px 60px -24px rgba(0,0,0,0.45)">
            <div class="top"><div class="av">A</div><div>Arjun Nair<small>last seen today</small></div></div>
            <div class="msgs">
              <div class="bubble" style="font-size:13px">Hi, we land at 11 pm, is late check-in ok?<span class="meta">6:02 pm</span></div>
              <div class="bubble out b1" style="font-size:13px">Of course Arjun! To save time at the door, please fill in your details and ID here:<br><span class="link">pandoratemplates.com/hostbook/c/K4M9X</span><span class="meta">6:05 pm</span></div>
              <div class="bubble b2" style="font-size:13px">Will do it in the cab</div>
            </div></div>`);
        const b1 = chat.querySelector(".b1"), b2 = chat.querySelector(".b2");
        const chip = S.add(`<div class="chip" style="left:300px;top:740px">${E.ico("link", 18, "#1f5f5b")}Check-in link</div>`);
        S.sfx("send", 1.5, { gain: 0.6 });
        S.sfx("pop", 3.4, { gain: 0.5 });
        return (t) => {
          E.words(hl, t, 0.2);
          E.enter(chat, t, 0.3, 0.7, { y: 60 });
          E.enter(chip, t, 0.9, 0.5, { s: 0.6 }, "back");
          // the link chip flies into the message
          const k = E.p(t, 1.2, 1.55, "inOut");
          if (t > 1.2) E.set(chip, { o: 1 - E.p(t, 1.45, 1.6), x: -60 * k, y: -340 * k, s: 1 - 0.3 * k });
          E.enter(b1, t, 1.5, 0.4, { y: 16, s: 0.95 });
          E.enter(b2, t, 3.4, 0.4, { y: 16, s: 0.95 });
        };
      },
    },
    {
      name: "form",
      min: 8,
      vo: "Guests fill in their details, upload their ID, and accept your house rules. Aadhaar numbers are checked as they're typed.",
      build(S) {
        const hl = S.add(E.headline("Guests do the *typing*", { size: 40, top: 60 }));
        const form = S.add(`<div class="card abs" style="left:50px;top:150px;width:440px;padding:24px;box-shadow:0 30px 60px -24px rgba(15,47,45,0.4)">
            <div style="display:flex;align-items:center;gap:10px">${E.icon(30)}<div class="serif" style="font-size:26px">Guest check-in</div></div>
            <div style="font:400 12px/1.3 Poppins;color:var(--muted);margin:4px 0 14px">Pine View 2BHK · 4 Dec → 7 Dec</div>
            <div style="font:600 10px/1 Poppins;color:var(--muted);letter-spacing:0.06em">FULL NAME (AS ON ID)</div>
            <div class="f-name" style="margin-top:6px;border:1.5px solid var(--line);border-radius:12px;padding:11px 12px;font:500 16px/1.2 Poppins;min-height:44px"></div>
            <div style="display:flex;gap:10px;margin-top:14px">
              <div style="flex:0 0 130px"><div style="font:600 10px/1 Poppins;color:var(--muted);letter-spacing:0.06em">ID TYPE</div>
                <div class="f-type" style="margin-top:6px;border:1.5px solid var(--line);border-radius:12px;padding:11px 12px;font:500 16px/1.2 Poppins">Aadhaar</div></div>
              <div style="flex:1"><div style="font:600 10px/1 Poppins;color:var(--muted);letter-spacing:0.06em">ID NUMBER</div>
                <div class="f-id" style="margin-top:6px;border:1.5px solid var(--line);border-radius:12px;padding:11px 12px;font:500 16px/1.2 Poppins;min-height:44px;letter-spacing:0.05em;display:flex;justify-content:space-between;align-items:center"><span class="v"></span><span class="ok" style="opacity:0">${E.ico("check", 20, "#2e8b57", 3)}</span></div></div>
            </div>
            <div class="err" style="height:22px;margin-top:6px;font:500 12px/22px Poppins;color:var(--rust)"></div>
            <div style="display:flex;gap:10px;margin-top:4px">
              ${["Front", "Back"].map((s, i) => `<div class="ph ph${i}" style="flex:1;height:98px;border-radius:12px;border:1.5px dashed #cdbfa9;display:grid;place-items:center;position:relative;overflow:hidden;font:500 12px/1 Poppins;color:var(--muted)"><span>${E.ico("upload", 20, "#6c7679")}</span>
                <div class="img" style="position:absolute;inset:0;background:linear-gradient(135deg,#dfe7e4,#c6d3cf);display:flex;gap:8px;padding:14px;opacity:0"><div style="width:44px;height:56px;border-radius:6px;background:#9fb1ac"></div><div style="flex:1"><div style="height:8px;border-radius:4px;background:#9fb1ac;margin:4px 0 8px"></div><div style="height:6px;width:70%;border-radius:3px;background:#b2c2bd;margin-bottom:6px"></div><div style="height:6px;width:85%;border-radius:3px;background:#b2c2bd"></div></div><div style="position:absolute;left:8px;bottom:6px;font:600 10px/1 Poppins;color:#476660">${s}</div></div></div>`).join("")}
            </div>
            <div style="display:flex;align-items:center;gap:10px;margin-top:14px;font:500 14px/1.3 Poppins"><div class="box" style="width:24px;height:24px;border-radius:7px;border:2px solid var(--teal);display:grid;place-items:center;flex:none"><span class="tick" style="opacity:0">${E.ico("check", 16, "#1f5f5b", 3.5)}</span></div>I agree to the house rules</div>
            <div class="send btn" style="margin-top:16px;width:100%;font-size:16px">Send my details</div>
          </div>`);
        const q = (s) => form.querySelector(s);
        const fName = q(".f-name"), fId = q(".f-id .v"), idBox = q(".f-id"), ok = q(".ok"), err = q(".err"), box = q(".box"), tick = q(".tick"), send = q(".send");
        const phs = [q(".ph0 .img"), q(".ph1 .img")];
        const done = S.add(`<div class="abs center-x" style="top:820px;width:440px;text-align:center"><span class="pill" style="background:var(--mist);color:var(--teal);font-size:15px;padding:10px 16px">${E.ico("check", 18, "#2e8b57", 3)} Thank you! Your details are with your host.</span></div>`);
        const tap = E.tapEls(S.el);
        S.sfx("type", 0.9, { dur: 1.0, gain: 0.4 });
        S.sfx("type", 2.2, { dur: 1.0, gain: 0.4 });
        S.sfx("error", 3.25, { gain: 0.35 });
        S.sfx("type", 3.8, { dur: 0.3, gain: 0.4 });
        S.sfx("tick", 4.2, { gain: 0.6 });
        S.sfx("pop", 4.9, { gain: 0.5 });
        S.sfx("pop", 5.4, { gain: 0.5 });
        S.sfx("tap", 6.2, { gain: 0.6 });
        S.sfx("tap", 6.9, { gain: 0.6 });
        S.sfx("success", 7.1, { gain: 0.55 });
        return (t) => {
          E.words(hl, t, 0.1);
          E.enter(form, t, 0.2, 0.7, { y: 50 });
          E.type(fName, t, 0.9, "Arjun Nair", 10);
          // 10 digits, then the check complains, then the last two arrive
          const first = "4821 7730 61";
          if (t < 3.8) E.type(fId, t, 2.2, first, 9, t < 3.2);
          else E.type(fId, t, 3.8, first + "95", 40);
          if (t >= 3.8 && t < 3.86) fId.textContent = first;
          const bad = t >= 3.25 && t < 3.95;
          err.textContent = bad ? "Aadhaar has 12 digits. Please check the number." : "";
          idBox.style.borderColor = bad ? "var(--rust)" : t >= 4.2 ? "var(--leaf)" : "var(--line)";
          E.set(idBox, { x: bad ? Math.sin((t - 3.25) * 70) * 3 * (1 - E.p(t, 3.25, 3.6)) : 0 });
          E.enter(ok, t, 4.2, 0.35, { s: 0.2 }, "back");
          phs.forEach((p, i) => E.enter(p, t, 4.9 + i * 0.5, 0.4, { s: 1.15 }));
          const cb = E.center(box), sb = E.center(send);
          E.tapAnim(tap.finger, tap.ripple, t, 6.2, cb.x, cb.y, { x: cb.x + 90, y: cb.y + 150 });
          tick.style.opacity = t >= 6.2 ? 1 : 0;
          box.style.background = t >= 6.2 ? "var(--mist)" : "transparent";
          if (t > 6.3) E.tapAnim(tap.finger, tap.ripple, t, 6.9, sb.x, sb.y, cb);
          E.set(send, { s: 1 - E.p(t, 6.85, 6.92) * 0.05 + E.p(t, 6.92, 7.1) * 0.05 });
          E.enter(done, t, 7.1, 0.5, { y: 20, s: 0.9 }, "back");
        };
      },
    },
    {
      name: "notif",
      min: 5.5,
      tr: "zoom",
      vo: "The moment they're done, the details land in your guest register.",
      build(S) {
        const hl = S.add(E.headline("Straight into your\n*guest register*", { size: 42, top: 64 }));
        const ph = S.add(E.phone({ src: E.shot("guests"), top: 230 }));
        const n = S.add(E.notif({ title: "New guest details", body: "Arjun Nair sent their details and ID", top: 250, left: 40, width: 460 }));
        const glow = S.add(`<div class="abs" style="left:148px;top:532px;width:244px;height:46px;border-radius:12px;border:3px solid var(--sun);box-shadow:0 0 0 6px rgba(233,162,59,0.25)"></div>`);
        S.sfx("ding", 0.9, { gain: 0.8 });
        return (t) => {
          E.words(hl, t, 0.1);
          E.enter(ph, t, 0.2, 0.8, { y: 260 }, "out5");
          E.enter(n, t, 0.9, 0.5, { y: -40, s: 0.95 }, "back", { at: 3.2, y: -30 });
          E.set(glow, { o: E.win(t, 2.6, null, 0.3) * (0.7 + 0.3 * Math.sin(t * 6)), s: 1 + 0.02 * Math.sin(t * 6) });
        };
      },
    },
    {
      name: "private",
      min: 6.5,
      vo: "ID photos stay private. They open only through short-lived links, and they're deleted on time, automatically.",
      build(S) {
        const shield = S.add(`<div class="abs center-x" style="top:110px;width:200px;height:200px;border-radius:60px;background:var(--teal);display:grid;place-items:center;box-shadow:0 30px 60px -20px rgba(31,95,91,0.6)">${E.ico("lock", 96, "#f6f1e9", 1.8)}</div>`);
        const hl = S.add(E.headline("Private by *default*", { size: 44, top: 350 }));
        const rows = [
          ["eyeoff", "Never public", "ID photos are never shown on any page"],
          ["link", "Short-lived links", "Only for you and the staff you allow"],
          ["trash", "Deleted on time", "Removed after your plan's keep period"],
        ].map(([ic, a, b], i) => S.add(`<div class="card abs" style="left:40px;top:${450 + i * 112}px;width:460px;height:96px;display:flex;align-items:center;gap:16px;padding:0 20px">
            <div style="width:52px;height:52px;border-radius:16px;background:var(--mist);display:grid;place-items:center;flex:none">${E.ico(ic, 26, "#1f5f5b")}</div>
            <div><div style="font:600 18px/1.2 Poppins">${a}</div><div style="font:400 13px/1.35 Poppins;color:var(--muted);margin-top:3px">${b}</div></div></div>`));
        const at = [1.4, 2.7, 4.6];
        at.forEach((a) => S.sfx("pop", a, { gain: 0.5 }));
        S.sfx("impact", 0.25, { gain: 0.45 });
        return (t) => {
          E.enter(shield, t, 0.2, 0.8, { s: 0.3, r: -15 }, "back");
          E.words(hl, t, 0.7);
          rows.forEach((r, i) => E.enter(r, t, at[i], 0.5, { x: 50 }, "back"));
        };
      },
    },
    {
      name: "print",
      min: 6,
      vo: "Need the police register? Print it for any dates, in one tap.",
      build(S) {
        const hl = S.add(E.headline("The police register,\n*in one tap*", { size: 42, top: 64 }));
        const chip = S.add(`<div class="chip" style="left:60px;top:210px">${E.ico("calendar", 18, "#1f5f5b")}1 Dec → 7 Dec</div>`);
        const btn = S.add(`<div class="abs" style="left:290px;top:206px"><span class="btn" style="font-size:15px;padding:13px 20px">${E.ico("printer", 18, "#fff")} Print register</span></div>`);
        const printer = S.add(`<div class="abs center-x" style="top:300px;width:420px;height:90px;border-radius:22px;background:#2d3a3f;box-shadow:0 20px 40px -16px rgba(0,0,0,0.5);z-index:3"><div style="position:absolute;left:40px;right:40px;bottom:16px;height:10px;border-radius:5px;background:#111a1d"></div><div style="position:absolute;right:26px;top:22px;width:10px;height:10px;border-radius:50%;background:#5fd18a"></div></div>`);
        const clip = S.add(`<div class="abs center-x" style="top:372px;width:380px;height:520px;overflow:hidden;z-index:2"></div>`);
        const rowsData = [["Riya Mehta", "Delhi", "Aadhaar ••6195", "4 Dec", "7 Dec"], ["James Clarke", "London, UK", "Passport ••4417", "4 Dec", "6 Dec"], ["Arjun Nair", "Kochi", "DL ••0921", "1 Dec", "4 Dec"], ["Sana Kapoor", "Mumbai", "Aadhaar ••2283", "5 Dec", "7 Dec"], ["Kabir Sethi", "Chandigarh", "Voter ID ••771", "5 Dec", "8 Dec"]];
        const sheet = E.html(`<div class="paper" style="position:absolute;left:0;top:0;width:380px;height:500px;padding:22px 20px;background:#fff">
            <div class="serif" style="font-size:22px">Guest register</div>
            <div style="font:400 11px/1.4 Poppins;color:var(--muted)">Pine View Stays · 1 Dec – 7 Dec 2026</div>
            <div style="display:grid;grid-template-columns:1.3fr 1fr 1.3fr 0.6fr 0.6fr;gap:4px;margin-top:14px;font:600 9px/1 Poppins;color:var(--muted);letter-spacing:0.05em;border-bottom:1.5px solid var(--ink);padding-bottom:6px"><span>NAME</span><span>FROM</span><span>ID</span><span>IN</span><span>OUT</span></div>
            ${rowsData.map((r) => `<div style="display:grid;grid-template-columns:1.3fr 1fr 1.3fr 0.6fr 0.6fr;gap:4px;font:500 10.5px/1.25 Poppins;padding:11px 0;border-bottom:1px solid var(--line)">${r.map((c) => `<span>${c}</span>`).join("")}</div>`).join("")}
            <div style="margin-top:16px;display:flex;justify-content:space-between;font:400 10px/1.4 Poppins;color:var(--muted)"><span>Signature: ____________</span><span>Page 1 of 1</span></div></div>`);
        clip.appendChild(sheet);
        const tap = E.tapEls(S.el);
        S.sfx("tap", 1.3, { gain: 0.6 });
        S.sfx("print", 1.5, { dur: 2.2, gain: 0.6 });
        S.sfx("paper", 3.6, { gain: 0.6 });
        return (t) => {
          E.words(hl, t, 0.1);
          E.enter(chip, t, 0.3, 0.5, { y: 20 }, "back");
          E.enter(btn, t, 0.45, 0.5, { y: 20 }, "back");
          E.enter(printer, t, 0.4, 0.6, { y: 40 });
          const c = E.center(btn.firstElementChild);
          E.tapAnim(tap.finger, tap.ripple, t, 1.3, c.x, c.y);
          const k = E.p(t, 1.5, 3.7, "lin");
          sheet.style.transform = `translateY(${(-500 + 510 * k).toFixed(1)}px)`;
          E.set(printer, { y: Math.sin(t * 50) * (t > 1.5 && t < 3.7 ? 0.8 : 0) });
        };
      },
    },
    {
      name: "formc",
      min: 6.5,
      vo: "Foreign guests? Form C details are ready to copy, with a twenty-four hour reminder.",
      build(S) {
        const hl = S.add(E.headline("Foreign guests?\n*Form C,* ready", { size: 44, top: 64 }));
        const pass = S.add(`<div class="abs" style="left:46px;top:240px;width:200px;height:270px;border-radius:16px;background:linear-gradient(160deg,#2b3d6b,#1b2a4f);color:#e7d9a8;padding:22px;box-shadow:0 24px 40px -18px rgba(0,0,0,0.5)">
            <div style="font:600 12px/1.3 Poppins;letter-spacing:0.25em;text-align:center">PASSPORT</div>
            <div style="margin:36px auto 0;width:80px;height:80px;border-radius:50%;border:2px solid #e7d9a8;display:grid;place-items:center">${E.ico("globe", 44, "#e7d9a8", 1.4)}</div>
            <div style="margin-top:36px;font:500 13px/1.4 Poppins;text-align:center;color:#fff">James Clarke<br><span style="opacity:0.7;font-size:11px">British</span></div></div>`);
        const list = S.add(`<div class="card abs" style="left:226px;top:270px;width:280px;padding:16px 16px 10px">
            <div style="font:600 14px/1.2 Poppins;margin-bottom:8px">Form C details</div>
            ${[["Passport no.", "5341 74417"], ["Visa type", "e-Tourist"], ["Arrived in India", "2 Dec 2026"], ["Arriving from", "London"], ["Going next to", "Jaipur"]].map(([k, v], i) => `<div class="fr fr${i}" style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid var(--line);font:400 12px/1.2 Poppins"><span style="color:var(--muted)">${k}</span><span style="display:flex;gap:8px;align-items:center;font-weight:600">${v}<span class="tag">Copy</span></span></div>`).join("")}
          </div>`);
        const frs = [...list.querySelectorAll(".fr")];
        const rem = S.add(`<div class="abs center-x" style="top:640px;width:460px;"><div class="notif" style="position:relative;width:460px">${E.icon(34)}<div><b>Form C due in 24 hours</b><span>Submit James Clarke's Form C by 5 Dec, 11:00 am</span></div><i>reminder</i></div></div>`);
        frs.forEach((_, i) => S.sfx("tick", 1.2 + i * 0.3, { gain: 0.3 }));
        S.sfx("ding", 3.6, { gain: 0.8 });
        return (t) => {
          E.words(hl, t, 0.1);
          E.enter(pass, t, 0.3, 0.7, { x: -80, r: -10 }, "back");
          E.enter(list, t, 0.8, 0.6, { x: 60 });
          frs.forEach((f, i) => E.enter(f, t, 1.2 + i * 0.3, 0.4, { x: 20 }));
          E.enter(rem, t, 3.6, 0.6, { y: 50, s: 0.95 }, "back");
        };
      },
    },
    {
      name: "end",
      min: 7,
      tr: "wipe",
      wipeAt: "50% 90%",
      vo: "Guest IDs, the police register, and Form C. Sorted. Try HostBook free.",
      build(S) { return E.endCard(S, { headline: "Guest IDs, police register\nand *Form C.* Sorted." }); },
    },
  ],
});
