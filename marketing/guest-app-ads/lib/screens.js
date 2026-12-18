/* Guest-app screens for the phone mockups. Sample wedding: Riya & Arjun, Udaipur, Feb 2027.
 * Each function returns the HTML of one screen (.scr fills the phone screen). */
(function () {
  "use strict";
  const COUPLE = ["Riya", "Arjun"];
  const EVENTS = [
    { d: "12", m: "FEB", name: "Haldi", time: "Thu · 10:00 AM", venue: "Lakeview Palace · Courtyard" },
    { d: "12", m: "FEB", name: "Mehndi", time: "Thu · 4:00 PM", venue: "Poolside Lawn" },
    { d: "13", m: "FEB", name: "Sangeet", time: "Fri · 7:30 PM", venue: "Grand Ballroom" },
    { d: "14", m: "FEB", name: "Wedding", time: "Sat · 6:00 PM", venue: "Lakeview Palace Lawns" },
  ];
  const TABS = [["🏠", "Home"], ["📅", "Schedule"], ["📸", "Camera"], ["💬", "Chat"], ["🎲", "Games"]];

  const top = (dark = true) => `<div class="ga-top" ${dark ? "" : 'style="background:#fff;color:#2b1a16"'}><span>9:41</span><span>●●● ▮</span></div>`;
  const tabs = (on) => `<div class="ga-tabs">${TABS.map(([i, l]) => `<div class="${l === on ? "on" : ""}"><i>${i}</i>${l}</div>`).join("")}</div>`;
  const ev = (e, next) => `<div class="ga-card ev-card">${next ? '<span class="ga-next">Next up</span>' : ""}<div class="ga-ev"><div class="ga-when"><b>${e.d}</b><span>${e.m}</span></div><div style="flex:1"><h5>${e.name}</h5><p>${e.time}<br>${e.venue}</p></div></div>
    <div style="display:flex;gap:6px;margin-top:9px"><span class="ga-btn sm dir">📍 Directions</span><span class="ga-btn ghost sm cal">📅 Add to calendar</span></div></div>`;

  const S = {};
  S.home = ({ family = "Sharma family", hi = false, days = 58, ann = "Sangeet dress code: something sparkly ✨" } = {}) => `
    <div class="scr">${top()}
      <div class="ga-hero">
        <div class="ga-hello">${hi ? "नमस्ते, शर्मा परिवार 🙏" : `Hello, ${family} 🙏`}</div>
        <div class="ga-names">${COUPLE[0]} <em>&amp;</em> ${COUPLE[1]}</div>
        <div class="ga-date">${hi ? "शनि, 14 फ़र॰ 2027 · उदयपुर" : "Sat, 14 Feb 2027 · Udaipur"}</div>
        <div class="ga-cd"><div><b class="cd-d">${days}</b><span>${hi ? "दिन" : "days"}</span></div><div><b class="cd-h">06</b><span>${hi ? "घंटे" : "hours"}</span></div><div><b class="cd-m">14</b><span>${hi ? "मिनट" : "mins"}</span></div></div>
      </div>
      <div class="ga-body">
        <div class="ga-card ann"><h4>📣 ${hi ? "घोषणाएँ" : "Announcements"}</h4><div class="ga-mut">${ann}</div></div>
        <div class="ga-card"><span class="ga-next">${hi ? "अगला" : "Next up"}</span><div class="ga-ev"><div class="ga-when"><b>12</b><span>FEB</span></div><div><h5>${hi ? "हल्दी" : "Haldi"}</h5><p>Thu · 10:00 AM<br>Lakeview Palace · Courtyard</p></div></div></div>
        <div class="ga-btn gold" style="width:100%">💌 ${hi ? "अपना निमंत्रण खोलें" : "Open your invitation"}</div>
      </div>${tabs("Home")}</div>`;

  S.schedule = () => `<div class="scr">${top()}<div style="background:var(--m);color:#fff;padding:4px 16px 14px"><div style="font:700 26px/1 var(--serif)">Your functions</div><div style="font:500 10.5px/1.4 var(--sans);opacity:.8;margin-top:4px">Sharma family · 4 invitations</div></div>
    <div class="ga-body">${EVENTS.map((e, i) => ev(e, i === 0)).join("")}</div>${tabs("Schedule")}</div>`;

  S.rsvp = () => `<div class="scr">${top()}<div style="background:var(--m);color:#fff;padding:4px 16px 14px"><div style="font:700 26px/1 var(--serif)">Will you join us?</div><div style="font:500 10.5px/1.4 var(--sans);opacity:.8;margin-top:4px">Reply for the Sharma family</div></div>
    <div class="ga-body">
      <div class="ga-card"><h4>👪 How many of you?</h4><div style="display:flex;align-items:center;gap:14px;margin-top:4px"><span class="ga-btn ghost" style="width:34px;padding:0">−</span><b class="rsvp-n" style="font:700 30px/1 var(--serif);color:var(--m);width:30px;text-align:center">2</b><span class="ga-btn ghost plus" style="width:34px;padding:0">+</span><span class="ga-mut">guests</span></div></div>
      <div class="ga-card"><h4>🎉 Which functions?</h4><div class="ga-chips"><span class="ga-chip c1">Haldi</span><span class="ga-chip c2">Mehndi</span><span class="ga-chip c3">Sangeet</span><span class="ga-chip c4">Wedding</span></div></div>
      <div class="ga-card"><h4>💐 A blessing</h4><div class="ga-mut bless" style="min-height:34px;border:1.5px dashed #e6d3bf;border-radius:12px;padding:8px;color:#2b1a16">So happy for you both! See you in Udaipur ❤️</div></div>
      <div class="ga-btn send" style="width:100%;height:42px;font-size:13px">Send reply</div>
    </div>${tabs("Home")}</div>`;

  S.stay = () => `<div class="scr">${top()}<div style="background:var(--m);color:#fff;padding:4px 16px 14px"><div style="font:700 26px/1 var(--serif)">Your stay</div><div style="font:500 10.5px/1.4 var(--sans);opacity:.8;margin-top:4px">Sorted for the Sharma family</div></div>
    <div class="ga-body">
      <div class="ga-card st1"><h4>🏨 Hotel</h4><div class="ga-kv"><b>Hotel</b><span>Lakeview Palace</span><b>Room</b><span>214 · Lake view</span><b>Check-in</b><span>Thu 12 Feb, 12 PM</span><b>Check-out</b><span>Sun 15 Feb, 11 AM</span></div></div>
      <div class="ga-card st2"><h4>🚗 Pickup</h4><div class="ga-kv"><b>From</b><span>Udaipur Airport</span><b>Arrives</b><span>Thu, 11:40 AM · 6E 512</span><b>Driver</b><span>Ramesh · White Innova</span></div></div>
      <div class="ga-card st3"><h4>🛫 Departure</h4><div class="ga-kv"><b>Drop</b><span>Sun 15 Feb, 1:30 PM</span></div></div>
    </div>${tabs("Home")}</div>`;

  /* stylised "photos": gradient + emoji scene */
  const PH = [
    ["linear-gradient(160deg,#ffcf6b,#f28b3b)", "💃🏽", "🌼"], ["linear-gradient(160deg,#ff9bb3,#c2185b)", "👰🏽🤵🏽", "✨"],
    ["linear-gradient(160deg,#8fd3c8,#1f7a74)", "🥁", "🎶"], ["linear-gradient(160deg,#c9a0ff,#5b2a86)", "🕺🏽", "🪩"],
    ["linear-gradient(160deg,#ffe08a,#c99a3b)", "🤲🏽", "🌿"], ["linear-gradient(160deg,#ffb199,#e0675a)", "👵🏽", "💐"],
    ["linear-gradient(160deg,#a7c5ff,#3949ab)", "🎆", "✨"], ["linear-gradient(160deg,#ffd6a5,#ff7b54)", "🍬", "🍮"],
    ["linear-gradient(160deg,#b5ead7,#2e8b57)", "🤳🏽", "😄"], ["linear-gradient(160deg,#fbc2eb,#a6c1ee)", "👯‍♀️", "💖"],
    ["linear-gradient(160deg,#ffecd2,#fcb69f)", "🐎", "🎺"], ["linear-gradient(160deg,#f6d365,#fda085)", "💍", "🌸"],
  ];
  const photo = (i, big = false) => {
    const [bg, a, b] = PH[i % PH.length];
    return `<div class="photo" style="background:${bg}"><span class="pa" style="font-size:${big ? 64 : 34}px">${a}</span><span class="pb" style="font-size:${big ? 26 : 14}px">${b}</span></div>`;
  };
  S.photo = photo;

  S.camera = ({ fn = "Sangeet", shots = 10 } = {}) => `<div class="scr" style="background:#1a0b10;color:#fff">${top()}
    <div style="padding:6px 14px 0"><div class="ga-chips">${["Mehndi", "Sangeet", "Wedding"].map((x) => `<span class="ga-chip ${x === fn ? "on" : ""}" style="${x === fn ? "" : "background:transparent;color:#d8c2b8;border-color:#5a3a40"}">${x}</span>`).join("")}</div></div>
    <div class="viewfinder"><div class="vf-photo">${photo(3, true)}</div><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i><div class="flash"></div></div>
    <div style="text-align:center;margin-top:10px"><b class="shots-n" style="font:700 44px/1 var(--serif);color:var(--g2)">${shots}</b><div style="font:600 10px/1.4 var(--sans);letter-spacing:.14em;text-transform:uppercase;opacity:.75">shots left</div>
      <div class="dots">${Array.from({ length: 10 }, (_, i) => `<i class="d${i}"></i>`).join("")}</div>
      <div class="shutter"><span>📸</span></div></div>${tabs("Camera")}</div>`;

  S.gallery = (n = 12) => `<div class="scr">${top()}<div style="background:var(--m);color:#fff;padding:4px 16px 14px"><div style="font:700 26px/1 var(--serif)">Guest gallery</div><div style="font:500 10.5px/1.4 var(--sans);opacity:.8;margin-top:4px"><span class="gal-n">0</span> photos · approved by Riya &amp; Arjun</div></div>
    <div class="gal">${Array.from({ length: n }, (_, i) => `<div class="gi g${i}">${photo(i)}</div>`).join("")}</div>${tabs("Camera")}</div>`;

  S.chat = (room = "Everyone", msgs = []) => `<div class="scr" style="background:#f7efe4">${top()}
    <div style="background:var(--m);padding:4px 12px 12px"><div class="ga-chips">${["Everyone", "Bride's side", "Groom's side"].map((x) => `<span class="ga-chip room ${x === room ? "on" : ""}" style="padding:6px 8px;font-size:9.5px;${x === room ? "background:var(--g2);border-color:var(--g2);color:#3d0812" : "background:transparent;color:#fff;border-color:rgba(255,255,255,.4)"}">${x}</span>`).join("")}</div></div>
    <div class="msgs">${msgs.map((m, i) => `<div class="msg m${i} ${m.me ? "me" : ""}"><b style="color:${m.c || "#7a1424"}">${m.who}</b>${m.text}</div>`).join("")}</div>
    <div class="sendbar"><span class="inp">Type a message</span><span class="ga-btn sm">Send</span></div>${tabs("Chat")}</div>`;

  S.bingo = (items) => `<div class="scr">${top()}<div style="background:var(--m);color:#fff;padding:4px 16px 12px"><div style="font:700 26px/1 var(--serif)">Wedding bingo</div><div style="font:500 10px/1.4 var(--sans);opacity:.85;margin-top:3px">Tap a square when you've done it. Three in a row is a bingo!</div></div>
    <div class="board">${items.map((t, i) => `<div class="sq s${i}"><span>${t}</span></div>`).join("")}</div>
    <div class="ga-body" style="padding-top:0"><div class="ga-card lb"><h4>🏆 Leaderboard</h4>
      <div class="lbr r0"><span>🥇 Sharma family</span><b class="lb0">3 lines</b></div><div class="lbr r1"><span>🥈 Kapoor family</span><b class="lb1">2 lines</b></div><div class="lbr r2"><span>🥉 Mehta family</span><b class="lb2">1 line</b></div></div></div>${tabs("Games")}</div>`;

  S.letter = (family = "Sharma family") => `<div class="scr" style="background:#fbf3e4">${top()}
    <div class="letter-paper"><div class="lp-orn">❦</div><div class="lp-to">Dear ${family},</div><div class="lp-body">You held Riya when she was two days old, and you taught Arjun to ride a bike. This wedding wouldn't feel complete without you.<br><br>Your rooms are ready, your pickup is booked, and there's a seat saved for you at every function.</div><div class="lp-from">With love,<br><span>Riya &amp; Arjun</span></div></div>${tabs("Home")}</div>`;

  /** A messenger chat (the couple sends the family their link). */
  S.messenger = () => `<div class="scr" style="background:#efe7dc">
    <div style="height:54px;padding:22px 16px 0;display:flex;justify-content:space-between;font:600 11px/1 var(--sans);color:#fff;background:#0f5c4d"><span>9:41</span><span>●●● ▮</span></div>
    <div style="background:#0f5c4d;color:#fff;display:flex;align-items:center;gap:10px;padding:2px 14px 12px"><span style="font-size:16px">‹</span><div style="width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,#e8be68,#a11d33);display:grid;place-items:center;font:700 13px var(--serif)">R&amp;A</div><div><div style="font:600 13px/1.2 var(--sans)">Riya &amp; Arjun 💍</div><div style="font:500 10px/1.2 var(--sans);opacity:.75">online</div></div></div>
    <div style="padding:14px 12px">
      <div class="bub in b1">Namaste Sharma ji! 🙏 Our wedding is almost here.</div>
      <div class="bub in b2"><div class="lnk"><div class="lnk-img"><div class="ga-names" style="font-size:24px">Riya <em>&amp;</em> Arjun</div><div style="font:600 9px/1 var(--sans);letter-spacing:.2em;color:var(--g2)">WEDDING APP</div></div><div style="padding:8px 10px"><b style="font:600 11.5px/1.3 var(--sans);display:block">Your wedding app 💌</b><span style="font:500 10px/1.3 var(--sans);color:#6b7c76">pandoratemplates.com/w/riya-arjun/sharma</span></div></div>Everything for your family is in here ❤️</div>
    </div></div>`;

  window.SCR = S;
  window.EVENTS = EVENTS;
})();
