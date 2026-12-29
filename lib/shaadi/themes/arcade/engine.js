/*
 * The arcade themes, part 2 of 3: what every game shares.
 * A theme is one game file (game-<name>.js) that sets ARCADE: its colours, clothes, tune, words, last picture (finale)
 * and the game itself, play(S, K), with its drawing, draw(P). The build puts art.js, this file, one game and page.html
 * together (scripts/build-studio.mjs).
 *
 * The reel is the game playing itself: khelSim({ mode: "reel" }) follows the marks the level builder leaves, on a fixed
 * 60-steps-a-second clock, so every reel of an invite comes out the same.
 * khelSim has no drawing in it (tests run it without a browser); khelDraw paints it.
 *
 * Places in a game are (x, h): S.camX and S.camY are what the screen's left edge and ground line show.
 */
const PETALS = ["#ffc52e", "#ff8a1f", "#ff6fa8", "#fff1c4"];
const STEP = 60;
/** Which events (by index) hold which pieces of the date: spread over the road, never two games of nothing. */
const piecesFor = (D, i) => D.pieces.map((p, k) => k).filter((k) => Math.floor((k * D.stops.length) / D.pieces.length) === i);

/**
 * One run through the invite.
 * o: { mode: "game" | "reel" | "title" | "final", hero: "groom" | "bride", D, on(name, data), auto }
 * D: { bride, groom, town, pieces: ["20", "FEB", "2028"], stops: [{ name, place, day, time, venue, colour }], pages: [...] }
 */
function khelSim(o) {
  const { D, mode = "game", hero = "groom" } = o, auto = mode === "reel" || !!o.auto, on = o.on || (() => {});
  const S = {
    D, mode, hero, n: 0, phase: mode === "final" ? "final" : "title", t: 0, p: { x: 0, h: 0, hurt: 0, moves: 0 }, held: false,
    coins: 0, total: 0, found: D.pieces.map(() => false), foundAt: D.pieces.map(() => -999),
    level: -1, place: D.stops[0].place, prev: null, wipe: 0, panel: null, panelAt: 0, camX: 0, camY: 0,
    bits: [], pops: [], ask: 1, open: 0, meet: 0, done: false, sounds: [], shake: 0,
  };
  let r = 99;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const K = {
    D, auto, reel: mode === "reel", rnd, on,
    sfx(name) {
      S.sounds.push({ t: S.n / STEP, name });
      on("sfx", name);
    },
    bits(x, h, m, colours, o2 = {}) {
      for (let i = 0; i < m; i++) S.bits.push({ x, h, vx: (rnd() - 0.5) * (o2.s || 3), vh: rnd() * (o2.s || 3) + (o2.up || 0.4), life: 26 + rnd() * 26, c: colours[i % colours.length], z: rnd() < 0.4 ? 2 : 1, scr: !!o2.scr, g: o2.g === undefined ? 0.09 : o2.g });
    },
    heartUp(x, h) {
      S.bits.push({ x: x + (rnd() - 0.5) * 30, h, vx: (rnd() - 0.5) * 0.5, vh: 0.7, life: 50, c: "heart", z: 1, g: 0 });
    },
    coin(x, h, m = 1) {
      S.coins += m;
      K.sfx("coin");
      K.bits(x, h, 4, ["#ffe27a", "#fff6cf"], { s: 1.6 });
    },
    say(text, x, h) {
      S.pops.push({ n: S.n, text, x, h, slot: -1 });
    },
    /** A piece of the date comes out and flies to its place at the top. */
    reveal(k, x, h) {
      S.found[k] = true;
      S.foundAt[k] = S.n;
      S.pops.push({ n: S.n, text: D.pieces[k], x, h, slot: k });
      K.sfx("reveal");
      on("piece", k);
    },
    oops(x, h) {
      const lost = Math.min(3, S.coins);
      S.p.hurt = 80;
      S.coins -= lost;
      S.shake = 10;
      K.sfx("oops");
      K.bits(x, h, lost * 3, ["#ffd65c", "#f7c545"], { s: 3.6, up: 1 });
    },
    /** Event i begins: its card slides in and its world opens. */
    level(i, x, h) {
      S.level = i;
      S.panel = D.stops[i];
      S.panelAt = S.n;
      K.sfx("gate");
      on("level", i);
      K.bits(x, h, 20, PETALS, { s: 3, up: 0.2 });
      if (S.place !== D.stops[i].place) {
        S.prev = S.place;
        S.place = D.stops[i].place;
        S.wipe = 1;
      }
    },
    /** The road is done: what happens at the end of it. */
    arrive() {
      S.phase = "door";
      S.t = 0;
      on("door");
    },
    finish() {
      S.phase = "final";
      S.t = 0;
      S.bits = [];
      S.pops = [];
      S.found = S.found.map(() => true);
      K.sfx("win");
      on("final");
    },
  };
  const G = ARCADE.play(S, K);

  S.start = () => {
    if (S.phase !== "title" || mode === "title") return;
    S.phase = "run";
    S.t = 0;
    G.start();
    K.sfx("start");
  };
  /** A tap, or a key. dir: -1 on the left, 1 on the right, 0 when it has no side. */
  S.tap = (dir = 0) => (S.phase === "title" ? S.start() : S.phase !== "final" && G.tap(dir));

  function final() {
    const t = S.t;
    if (t === 24 || t === 46 || t === 70) K.sfx("drop");
    if (t > 80 && t % 54 === 0 && S.bits.length < 260) {
      const x = 24 + rnd() * 132, h = 150 + rnd() * 56, c = [["#ffd65c", "#fff6cf"], ["#ff6fb0", "#ffd0e6"], ["#3ad6c4", "#d6fff8"], ["#ff9b1f", "#ffe08a"]][Math.floor(rnd() * 4)];
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2, s = 0.9 + (i % 3) * 0.45;
        S.bits.push({ x, h, vx: Math.cos(a) * s, vh: Math.sin(a) * s + 0.4, life: 34 + (i % 5) * 5, c: c[i % 2], z: i % 4 ? 1 : 2, scr: true, g: 0.03 });
      }
      if (t < 60 * 30) K.sfx("boom");
    }
    if (t > 40 && t % 7 === 0) S.bits.push({ x: rnd() * 180, h: 250, vx: (rnd() - 0.5) * 0.4, vh: -0.55 - rnd() * 0.4, life: 300, c: PETALS[Math.floor(rnd() * 4)], z: 2, scr: true, g: 0 });
    if (t === (auto && mode === "reel" ? 390 : 200)) {
      S.done = true;
      on("done");
    }
  }

  S.step = () => {
    S.n++;
    S.t++;
    if (S.shake) S.shake--;
    if (S.p.hurt) S.p.hurt--;
    if (S.wipe && ++S.wipe > 46) {
      S.wipe = 0;
      S.prev = null;
    }
    if (S.phase === "final") final();
    else {
      G.step();
      if (S.phase === "title" && mode === "reel" && S.t === 128) S.start();
    }
    for (const b of S.bits) {
      b.x += b.vx;
      b.h += b.vh;
      b.vh -= b.g;
      b.life--;
    }
    if (S.bits.length) S.bits = S.bits.filter((b) => b.life > 0);
    S.pops = S.pops.filter((q) => S.n - q.n < 90);
  };
  return S;
}

/** Steps in the whole reel, by playing it through once. */
function khelReelLength(D) {
  const S = khelSim({ D, mode: "reel" });
  while (!S.done && S.n < STEP * 90) S.step();
  return { steps: S.n, sounds: S.sounds, sim: S };
}

/* ------------------------------ drawing ------------------------------ */
/** Paints a run on a 180-wide canvas of any height. o.mark: words across an unpaid preview's reel. */
function khelDraw(A, S, g, H, o = {}) {
  const W = 180, gy = Math.round(H * (o.ground || (S.phase === "final" ? 0.74 : 0.715))), D = S.D, X = Math.round, F = S.n;
  const put = (c, x, y) => P.g.drawImage(c, X(x), X(y));
  const flip = (c, x, y) => {
    P.g.save();
    P.g.translate(X(x) + c.width, X(y));
    P.g.scale(-1, 1);
    P.g.drawImage(c, 0, 0);
    P.g.restore();
  };
  const strip = (c, off, y) => {
    for (let x = -(((X(off) % c.width) + c.width) % c.width); x < W; x += c.width) P.g.drawImage(c, x, y);
  };
  const center = (c, y, cx = W / 2) => put(c, cx - c.width / 2, y);
  const sx = (x) => x - X(S.camX), sy = (h) => gy - h + X(S.camY);
  const P = { A, S, g, W, H, gy, D, X, F, o, put, flip, strip, center, sx, sy, bubble, hud, sheet, heartWipe, marigold, clouds, beams, nameTag, plate, bar, hint, gateLook };
  g.imageSmoothingEnabled = false;
  if (S.phase === "final") return final();
  ARCADE.draw(P);
  over();

  /** The next place opens inside a marigold, from (cx, cy). */
  function marigold(world, cx, cy) {
    if (!S.wipe) return world(S.place);
    world(S.prev);
    const t = S.wipe / 46, R = 8 + Math.pow(t, 1.6) * 330;
    const top = A.memo("cvA" + H, () => A.layer(W, H)), tg = top.getContext("2d"), ring = A.memo("cvB" + H, () => A.layer(W, H)), rg = ring.getContext("2d");
    const im = rg.createImageData(W, H), d = new Uint32Array(im.data.buffer), cut = rg.createImageData(W, H), e = new Uint32Array(cut.data.buffer);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const dx = x - cx, dy = y - cy, q = Math.sqrt(dx * dx + dy * dy);
        if (q > R + 40) continue;
        const k = q - R - Math.abs(Math.sin(Math.atan2(dy, dx) * 6 + t * 2)) * (6 + R * 0.06), i = y * W + x;
        if (k < 0) e[i] = 0xffffffff;
        else if (k < 5) d[i] = 0xffa8f0ff;
        else if (k < 11) d[i] = 0xff2ec5ff;
        else if (k < 18) d[i] = 0xff1f8aff;
        else if (k < 20) d[i] = 0xff220f2b;
      }
    rg.putImageData(cut, 0, 0);
    P.g = tg;
    tg.imageSmoothingEnabled = false;
    tg.globalCompositeOperation = "source-over";
    world(S.place);
    tg.globalCompositeOperation = "destination-in";
    tg.drawImage(ring, 0, 0);
    tg.globalCompositeOperation = "source-over";
    P.g = g;
    g.drawImage(top, 0, 0);
    rg.putImageData(im, 0, 0);
    g.drawImage(ring, 0, 0);
  }
  function clouds(k, off, y0 = gy * 0.24, n = 3) {
    const c = A.cloud(k === "sacred" ? "#fff1d8" : k === "wedding" ? "#ffb3a0" : k === "sangeet" ? "#5a2aa0" : k === "party" ? "#2a6a8c" : "#ffffff");
    for (let i = 0; i < n; i++) put(c, ((((i * 97 - off - F * 0.04) % 260) + 260) % 260) - 50, y0 + i * 27);
  }
  function beams(k) {
    const cs = k === "sangeet" ? ["#ff6fd0", "#ffe27a", "#6fd6ff"] : ["#ffe27a", "#8af0e0"];
    cs.forEach((c, i) => {
      const x0 = 20 + i * 66, a = Math.sin(F / 60 + i * 2) * 60;
      P.g.fillStyle = c;
      P.g.globalAlpha = 0.34;
      for (let y = 30; y < gy; y += 3) {
        const q = (y - 30) / gy, c0 = x0 + a * q, w = 3 + q * 17;
        for (let x = X(c0 - w); x < c0 + w; x += 3) P.g.fillRect(x - (x % 3), y, 1, 1);
      }
      P.g.globalAlpha = 1;
    });
  }
  /** The colour and words of an event's sign. */
  function gateLook(i) {
    const e = D.stops[i];
    return [e.name, e.colour || A.PLACES[e.place].gate];
  }
  function over() {
    for (const b of S.bits) {
      const x = X(b.scr ? b.x : sx(b.x)), y = X(b.scr ? gy - b.h : sy(b.h));
      if (b.c === "heart") put(A.heart(8), x - 5, y);
      else (P.g.fillStyle = b.c), P.g.fillRect(x, y, b.z, b.z);
    }
    if (S.phase === "title") {
      if (!o.quiet) title(0);
      return marked();
    }
    if (S.mode === "reel" && S.phase === "run" && S.t < 80) title(S.t);
    hud();
    if (!(S.phase === "door" && S.meet > 60)) panel();
    if (ARCADE.over) ARCADE.over(P);
    for (const q of S.pops) {
      const a = F - q.n;
      if (q.slot < 0) {
        const w = A.text(q.text, { size: 8, color: "#ffe27a", line: A.OUT });
        if (a < 46) put(w, Math.max(2, Math.min(W - w.width - 2, sx(q.x) - w.width / 2)), sy(q.h) - a * 0.5);
        continue;
      }
      // the piece rises out of its box, then flies up to its place
      const w = A.text(q.text, { size: 16, color: "#ffe9a8", line: "#a31b3d" }), k = Math.max(0, Math.min(1, (a - 46) / 22)), s = slot(q.slot);
      if (a === 0 || q.y === undefined) q.y = sy(q.h);
      const x0 = Math.max(4, Math.min(W - w.width - 4, sx(q.x) - w.width / 2)), y0 = Math.max(slot(0).y + 20, q.y - Math.min(a, 16) * 1.2);
      if (k >= 1) continue;
      const e = k * k, z = 1 - e * 0.5;
      P.g.drawImage(w, X(x0 + (s.x + 1 - x0) * e), X(y0 + (s.y + 1 - y0) * e), X(w.width * z), X(w.height * z));
    }
    marked();
  }
  /** Blinking words that tell the guest what to do. */
  function hint(str, y, cx = W / 2) {
    if (S.mode !== "game" || F % 42 > 30) return;
    const w = A.text(str, { size: 8, color: "#ffe27a", line: A.OUT });
    put(w, Math.max(2, Math.min(W - w.width - 2, cx - w.width / 2)), y);
  }
  /** A bar to empty or fill, under the date. */
  function bar(label, k, t, colour = "#f0384a") {
    const y = 44 - Math.max(0, 14 - t) * 5, w = 148, x = (W - w) / 2;
    put(A.box(w, 28), x, y);
    center(A.text(label, { size: 8, color: F % 30 < 15 ? "#ffd0a8" : "#fff6df" }), y + 4);
    P.g.fillStyle = "#5c1534";
    P.g.fillRect(x + 6, y + 18, w - 12, 5);
    P.g.fillStyle = colour;
    P.g.fillRect(x + 6, y + 18, X((w - 12) * k), 5);
    P.g.fillStyle = "#ffd0c0";
    P.g.fillRect(x + 6, y + 18, X((w - 12) * k), 1);
  }
  function nameTag(name, x, y) {
    plate((name || "").toUpperCase() || "PLAYER 2", x, y, "#6d1035", 120);
  }
  /** Words on a small sign, centred on x. Hindi letters are taller, so their sign is too. */
  function plate(words, x, y, colour, max = 110) {
    const w = A.text(A.clipText(words, "ps", 8, max), { size: 8, color: "#fff6df" }), tall = w.height > 15;
    put(A.box(w.width + 8, tall ? 24 : 18, colour), x - w.width / 2 - 4, y - (tall ? 4 : 0));
    put(w, x - w.width / 2, y + (tall ? -2 : 3));
  }
  function bubble(x, y, str) {
    const w = A.text(str, { font: "sm", size: 16, color: "#b3123f" }), bw = w.width + 8, bh = 22;
    put(A.box(bw, bh, "#ffffff", "#ffffff"), x - bw / 2, y - bh);
    P.g.fillStyle = A.OUT;
    P.g.fillRect(X(x) - 3, X(y) - 1, 7, 2);
    P.g.fillStyle = "#fff";
    P.g.fillRect(X(x) - 2, X(y) - 2, 5, 3);
    P.g.fillRect(X(x) - 1, X(y) + 1, 3, 2);
    put(w, x - w.width / 2, y - bh + 2);
  }
  function slotW(i) {
    return Math.max(2, D.pieces[i].length) * 8 + 8;
  }
  function slot(i) {
    let x = W - 6;
    for (let k = D.pieces.length - 1; k >= i; k--) x -= slotW(k) + (k === i ? 0 : 3);
    return { x, y: o.top || 20 };
  }
  function hud() {
    const y = o.top || 20;
    if (ARCADE.band) {
      // a busy picture behind the count and the date
      P.g.fillStyle = "rgba(43,15,34,.5)";
      P.g.fillRect(0, 0, W, y + 20);
    }
    put(A.coin(Math.floor(F / 9) % 4), 5, y);
    put(A.text(String(S.coins).padStart(3, "0"), { size: 8, color: "#fff6df", line: A.OUT }), 19, y + 2);
    D.pieces.forEach((q, i) => {
      const s = slot(i), got = S.found[i], a = F - S.foundAt[i], hot = got && a > 66 && a < 96;
      const w = slotW(i);
      put(A.box(w, 16, hot ? "#d99a25" : "#2b0f22"), s.x, s.y);
      if (got && a > 66) put(A.text(q, { size: 8, color: hot ? "#fff6df" : "#ffe27a" }), s.x + 2, s.y + 2);
      else if (F % 70 < 56) put(A.text("?".repeat(Math.max(2, q.length)), { size: 8, color: "#8a4a72" }), s.x + 2, s.y + 2);
    });
  }
  function panel() {
    if (S.panel) sheet(S.panel, Math.min(1, (F - S.panelAt - 10) / 16));
  }
  function sheet(e, k) {
    if (k <= 0) return;
    const bare = !e.day && !e.time && !e.venue, w = 168, h = bare ? 28 : 60, y = gy + 14 + (1 - k) * (1 - k) * (H - gy), edge = e.colour || A.PLACES[e.place].gate, ink = "#3a1226";
    // Hindi letters hang lower than the pixel letters, so their lines move up a little
    const center = (c, q) => put(c, (W - c.width) / 2, q - (c.height > 15 ? 5 : 0));
    put(A.paper(w, h, edge), 6, y);
    const nm = A.text(A.clipText(e.name.toUpperCase(), "ps", 8, w - 16), { size: 8, color: A.dark(edge, 0.35) });
    center(nm, y + 6);
    const when = [e.day, e.time].filter(Boolean).join(" \u00b7 "), place = A.wrapText(e.venue, "sm", 8, w - 18, 2);
    if (when) center(A.text(A.clipText(when, "sm", 8, w - 16), { font: "sm", size: 8, color: "#b3123f" }), y + 19);
    place.forEach((l, i) => center(A.text(l, { font: "sm", size: 8, color: ink }), y + 31 + i * 10 + (place.length < 2 ? 4 : 0)));
  }
  function title(t) {
    const top = o.titleTop || 24, rows = [["SAVE", ARCADE.title[0], 0, 46], ["THE", ["#fff0d0"], 42, 26], ["DATE", ARCADE.title[1], 60, 46]];
    let k = 0;
    for (const [w, cs, y, size] of rows) {
      const L = A.fatWord(w, size, cs);
      for (const q of L.parts) {
        const b = t ? 0 : Math.round(Math.sin(F / 13 + k) * 1.5), a = Math.max(0, t - k * 2.2);
        const yy = top + y + b - (a < 9 ? a * 0.9 : 8 - (a - 9) * 0.9 - (a - 9) ** 2 * 0.16);
        if (yy < H) put(q.c, W / 2 - L.width / 2 + q.x + (k % 2 ? a : -a) * 0.5, yy);
        k++;
      }
    }
  }
  function marked() {
    if (!o.mark) return;
    const w = A.text(o.mark, { size: 8, color: "#ffffff", line: "#3b1f4a" });
    P.g.globalAlpha = 0.62;
    for (let i = 0; i < 4; i++) center(w, X(H * (0.2 + i * 0.2)), W / 2 + (i % 2 ? 26 : -26));
    P.g.globalAlpha = 1;
  }
  function heartWipe(k, shut, at) {
    k = Math.max(0, Math.min(1, k));
    const c = A.memo("cvB" + H, () => A.layer(W, H)), q = c.getContext("2d"), im = q.createImageData(W, H), d = new Uint32Array(im.data.buffer), s = Math.max(0.1, k * k * H * 0.95 - 4), [cx, cy] = shut && at ? at : [W / 2, gy - 38];
    const inside = (x, y, z) => {
      const a = (x - cx) / z, b = (cy - y) / z;
      return (a * a + b * b - 1) ** 3 - a * a * b * b * b <= 0;
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inside(x, y, s)) d[y * W + x] = k > 0.02 && inside(x, y, s + 4) ? 0xff45c5f7 : 0xff3a14a5;
    q.putImageData(im, 0, 0);
    P.g.drawImage(c, 0, 0);
  }
  function final() {
    const t = S.t, still = !!o.still, T = still ? 999 : t;
    const fin = ARCADE.finale || MANDAP, roof = gy - fin.roof;
    // how the couple stand: they hop in, then clap and hold out their hands by turns
    const beat = Math.floor(F / 26) % 4, joy = T > 60 && beat < 2, hopping = T > 26 && T < 56;
    const jump = hopping ? Math.max(0, Math.sin(((T - 26) / 30) * Math.PI)) * 26 : joy ? Math.abs(Math.sin((F / 26) * Math.PI)) * 3 : 0;
    fin.draw(P, { T, joy, jump, beat, pose: joy ? "cheer" : hopping ? "jump" : "offer", heart: !joy && T > 60 });
    // names, one letter at a time, in the room above the roof
    const top = o.top || 14, room = roof - top;
    const dt = D.dateText ? A.fitWord(D.dateText, Math.min(166, (fin.width || 158) + 8), 25, ["#fff0d0"]) : null;
    let names = [], hs = 0;
    for (let big = fin.big || 50; big >= 16; big -= 2) {
      names = [D.bride, D.groom].filter(Boolean).map((n) => A.fitWord(n.toUpperCase(), fin.width || 158, big, [fin.gold || "#f7c545"]));
      hs = names.reduce((q, n) => q + n.height - 8, 0) + (dt ? dt.height - 7 : 0) + 12;
      if (hs <= room) break;
      if (big <= 26 && names.length > 1) {
        // little room: both names on one line
        names = [A.fitWord(`${D.bride} & ${D.groom}`.toUpperCase(), Math.min(166, (fin.width || 158) + 8), big + 6, [fin.gold || "#f7c545"])];
        hs = names[0].height - 8 + (dt ? dt.height - 7 : 0) + 12;
        if (hs <= room) break;
      }
    }
    let y = top + Math.max(0, (room - hs) / 2), k = 0;
    if (T > 14) center(A.text(D.over || "SAVE THE DATE", { size: 8, color: "#fff6df", line: A.OUT }), y);
    y += 11;
    names.forEach((n, i) => {
      const x0 = (W - n.width) / 2;
      for (const q of n.parts) {
        const a = T - 30 - k * 4;
        if (a > 0) put(q.c, x0 + q.x, y - (a < 12 ? (12 - a) * 5 : a < 18 ? -Math.sin(((a - 12) / 6) * Math.PI) * 3 : 0) + (a > 40 && !still ? Math.round(Math.sin(F / 20 + k * 0.7)) : 0));
        k++;
      }
      y += n.height - 8;
      if (i === 0 && names.length > 1 && names[1].width < 146 && T > 84) put(A.heart(14), Math.max(2, Math.min(W - 18, (W - names[1].width) / 2 - 15)), y + names[1].height / 2 - 9 + (F % 40 < 8 ? -1 : 0));
    });
    if (dt && T > 76) dt.parts.forEach((q) => put(q.c, (W - dt.width) / 2 + q.x, y + 1 + Math.max(0, 84 - T)));
    for (const b of S.bits) {
      P.g.fillStyle = b.c;
      P.g.fillRect(X(b.x), X(gy - b.h), b.z, b.z);
    }
    const pages = D.pages;
    if (!o.bare && pages.length && T > 96) {
      const q = Math.floor((T - 96) / 150) % pages.length;
      sheet(pages[q], Math.min(1, (T - 96) / 16));
    }
    if (!still && t < 30 && S.mode !== "final") heartWipe(t / 30, false);
    marked();
  }
}
/** An event's name for a one-line sign: the wide letters, or the narrow ones when it is long. */
function signWords(A, name, max) {
  const s = String(name).toUpperCase(), w = A.text(s, { size: 8, color: "#fff6df" });
  return w.width <= max ? w : A.text(A.clipText(s, "sm", 8, max), { font: "sm", size: 8, color: "#fff6df" });
}
/** The couple facing each other on the ground line, for a last picture. */
function khelCouple(P, m, x1 = 40, x2 = 88, up = 0) {
  const { A, gy } = P, who = (k) => A.person(k, m.pose, m.joy, { mala: true });
  P.put(who("groom"), x1, gy - 74 - m.jump - up);
  P.flip(who("bride"), x2, gy - 74 - m.jump - up);
  if (m.heart) P.put(A.heart(10), (x1 + x2 + 52) / 2 - 6, gy - 44 - up - (m.beat === 3 ? 2 : 0));
}
const MANDAP = {
  roof: 114,
  draw(P, m) {
    const { A, W, H, gy, D } = P;
    P.put(A.mandap(W, H, gy), 0, 0);
    P.strip(A.ground("wedding", H - gy), 0, gy);
    khelCouple(P, m);
    P.put(A.mandapFront(W, H, gy, D.town), 0, 0);
  },
};
function khelScene(A, e, n, W, H) {
  if (ARCADE.scene) return ARCADE.scene(A, e, n, W, H);
  const cv = A.layer(W, H), g = cv.getContext("2d"), gy = H - 18, k = e.place;
  const put = (c, x, y) => g.drawImage(c, Math.round(x), Math.round(y)), who = (kind, pose, x, o = {}, up = 0) => put(A.person(kind, pose, o.happy !== false, o), x, gy - 74 - up);
  put(A.sky(k, W, H, gy), 0, 0);
  put(A.far(k), -30 - n * 17, gy - 132);
  put(A.far(k), 210 - n * 17, gy - 132);
  put(A.mid(k), -20 - n * 13, gy - 118);
  put(A.mid(k), 180 - n * 13, gy - 118);
  if (k === "sangeet" || k === "party") put(A.flag(n % 3, 300), -20, 2);
  put(A.near(k), 0, gy - 33);
  put(A.near(k), 160, gy - 33);
  for (let x = 0; x < W; x += 48) put(A.ground(k, H - gy), x, gy);
  if (k === "mehendi") {
    for (let x = 0; x < W; x += 48) put(A.water(H - gy, 0), x, gy);
    put(A.lotus(), 8, gy - 8);
    put(A.lotus(), 146, gy - 7);
    who("groom", "stand", 42, {}, 4);
    who("bride", "cheer", 70, {}, 4);
    put(A.boat(), 38, gy - 47);
  } else if (k === "wedding") {
    who("groom", "cheer", 40, { mala: true }, 28);
    put(A.mare(1), 26, gy - 72);
    who("bride", "stand", 122, { mala: true });
  } else if (k === "sangeet") {
    put(A.speaker(), 4, gy - 82);
    who("sister", "sway", 34, { i: 1 });
    who("groom", "jump", 64, {}, 12);
    put(A.bouncer("dhol", 0), 70, gy - 24);
    who("bride", "sway2", 104);
    who("friend", "sway", 132, { i: 1 });
  } else if (k === "haldi") {
    put(A.bouncer("urli", 0), 14, gy - 32);
    who("groom", "stand", 48);
    who("bride", "cheer", 84);
    who("sister", "sway2", 122, { i: 0 });
  } else {
    who("groom", "offer", 46);
    put(A.heart(12), 88, gy - 58);
    g.save();
    g.translate(142, gy - 74);
    g.scale(-1, 1);
    g.drawImage(A.person("bride", "offer", true), 0, 0);
    g.restore();
  }
  return cv;
}

/* ------------------------------ sound ------------------------------ */
function khelSound(ctx, out) {
  const noiseBuf = (() => {
    const b = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate), d = b.getChannelData(0);
    let r = 1;
    for (let i = 0; i < d.length; i++) d[i] = ((r = (r * 16807) % 2147483647) / 2147483647) * 2 - 1;
    return b;
  })();
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function tone(type, f0, f1, t, len, vol, dest = out) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, len * 0.55));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + len + 0.02);
    return o;
  }
  function hiss(t, len, vol, f, q = 1, dest = out) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    b.type = "bandpass";
    b.frequency.value = f;
    b.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(g).connect(dest);
    s.start(t);
    s.stop(t + len);
  }
  const FX = {
    coin: (t) => (tone("square", 988, 988, t, 0.06, 0.09), tone("square", 1319, 1319, t + 0.06, 0.16, 0.09)),
    jump: (t) => tone("square", 280, 620, t, 0.15, 0.08),
    dhol: (t) => (tone("sine", 190, 60, t, 0.24, 0.6), hiss(t, 0.08, 0.25, 900)),
    stomp: (t) => (tone("square", 420, 90, t, 0.13, 0.12), hiss(t, 0.09, 0.2, 500)),
    oops: (t) => (tone("sawtooth", 330, 160, t, 0.2, 0.09), tone("sawtooth", 250, 110, t + 0.13, 0.25, 0.09)),
    splash: (t) => hiss(t, 0.35, 0.35, 1600, 0.6),
    neigh: (t) => (tone("sawtooth", 900, 1300, t, 0.1, 0.05), tone("sawtooth", 1250, 520, t + 0.1, 0.3, 0.05)),
    gate: (t) => [74, 78, 81].forEach((m, i) => tone("triangle", hz(m), hz(m), t + i * 0.06, 0.22, 0.16)),
    reveal: (t) => [74, 78, 81, 86, 90].forEach((m, i) => tone("square", hz(m), hz(m), t + i * 0.07, 0.17, 0.09)),
    start: (t) => [69, 74, 78, 81].forEach((m, i) => tone("square", hz(m), hz(m), t + i * 0.08, 0.16, 0.09)),
    drums: (t) => [0, 0.14, 0.28, 0.35, 0.42, 0.56].forEach((d, i) => FX.dhol(t + d + (i % 2) * 0.01)),
    cheer: (t) => (hiss(t, 0.4, 0.25, 1300, 0.4), [78, 81, 86].forEach((m, i) => tone("square", hz(m), hz(m), t + i * 0.09, 0.2, 0.08))),
    door: (t) => (tone("sawtooth", 90, 130, t, 0.4, 0.09), hiss(t, 0.38, 0.12, 300)),
    love: (t) => [81, 85, 88, 93].forEach((m, i) => tone("triangle", hz(m), hz(m), t + i * 0.12, 0.4, 0.15)),
    win: (t) => [74, 74, 74, 78, 81, 86].forEach((m, i) => tone("square", hz(m), hz(m), t + [0, 0.1, 0.2, 0.32, 0.44, 0.58][i], i === 5 ? 0.6 : 0.12, 0.1)),
    flap: (t) => hiss(t, 0.09, 0.22, 900, 0.8),
    horn: (t) => (tone("sawtooth", 392, 392, t, 0.1, 0.06), tone("sawtooth", 494, 494, t + 0.12, 0.16, 0.06)),
    place: (t) => (tone("sine", 130, 48, t, 0.2, 0.6), hiss(t, 0.1, 0.2, 420)),
    perfect: (t) => [81, 86, 93].forEach((m, i) => tone("triangle", hz(m), hz(m), t + i * 0.06, 0.2, 0.15)),
    drop: (t) => tone("triangle", 330, 660, t, 0.12, 0.16),
    boom: (t) => (hiss(t, 0.38, 0.14, 700, 0.5), tone("sine", 110, 45, t, 0.25, 0.14)),
  };
  // how this theme's tune is played
  const V = { lead: "square", second: "sawtooth", vol: 0.055, beat: 1, drums: "D.tDtkDt", ...ARCADE.tune.voice };
  const eighth = 60 / ARCADE.tune.bpm / 2, N = ARCADE.tune.lead.length;
  /** One eighth note of the song. */
  function beat(i, t, dest = out) {
    const L = ARCADE.tune.lead, k = i % N, m = L[k], bar = Math.floor(k / 8), s = k % 8;
    if (m !== "." && m !== "-") {
      let len = 1;
      while (L[(k + len) % N] === "." && len < 8) len++;
      const f = hz(+m), d = eighth * len * 0.92;
      // a small slide into the note, like a shehnai
      tone(V.lead, f * 0.97, f, t, d, V.vol, dest);
      if (V.second) tone(V.second, f * 1.004, f * 1.004, t, d, V.vol * 0.47, dest);
    }
    const b = ARCADE.tune.bass[bar], d = V.drums;
    if (s === 0 || s === 3 || s === 6) tone("triangle", hz(b - 12), hz(b - 12), t, eighth * 1.6, 0.2, dest);
    if (s % 2) tone("triangle", hz(b + (s === 5 ? 7 : 12)), hz(b + (s === 5 ? 7 : 12)), t, eighth * 0.7, 0.07, dest);
    // one letter an eighth: D a deep stroke, t a high one, k a light one
    if (d[s] === "D") tone("sine", 150, 52, t, 0.17, 0.42 * V.beat, dest);
    if (d[s] === "t") hiss(t, 0.06, 0.2 * V.beat, 1900, 2, dest);
    if (d[s] === "k") hiss(t, 0.04, 0.12 * V.beat, 3200, 2, dest);
    hiss(t, 0.03, 0.05 * V.beat, 7000, 1, dest);
  }
  return { play: (name, t = ctx.currentTime) => FX[name] && FX[name](t), beat, eighth };
}
/** The reel's soundtrack: the couple's own song (its decoded audio) or the theme's tune, with the sounds of the run. */
async function khelReelAudio(sounds, seconds, { music = true, fx = true, song = null, rate = 48000 } = {}) {
  const ctx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, Math.ceil(seconds * rate), rate);
  const all = ctx.createGain(), mus = ctx.createGain(), eff = ctx.createGain();
  all.gain.setValueAtTime(0.6, 0);
  all.gain.setValueAtTime(0.6, Math.max(0, seconds - 1.6));
  all.gain.linearRampToValueAtTime(0.0001, seconds);
  mus.gain.value = 0.85;
  eff.gain.value = song ? 0.6 : 0.8;
  mus.connect(all);
  eff.connect(all);
  all.connect(ctx.destination);
  if (music && song) {
    const s = ctx.createBufferSource();
    s.buffer = song;
    s.loop = true;
    s.connect(mus);
    s.start(0);
  } else if (music) {
    const m = khelSound(ctx, mus);
    for (let i = 0, t = 0.05; t < seconds; i++, t += m.eighth) m.beat(i, t);
  }
  if (fx) {
    const e = khelSound(ctx, eff);
    for (const s of sounds) if (s.t < seconds) e.play(s.name, s.t + 0.02);
  }
  return ctx.startRendering();
}
