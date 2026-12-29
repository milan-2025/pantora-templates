/*
 * Udaan: a parrot carries the love letter over the rooftops. Each tap is a flap of the wings (or hold to rise).
 * A balloon with an event's name starts each event; boxes with a piece of the date hang from small balloons and
 * drift to the parrot. Fly through the marigold rings, mind the kites, and deliver the letter at the window.
 */
const FLY = { G: 0.085, FLAP: 2.05, GAME_V: 1.35, REEL_V: 1.65, LOW: 22, TOP: 158 };

function flyRoad(D, mode, base, seed = 5) {
  const reel = mode === "reel", v = reel ? FLY.REEL_V : FLY.GAME_V, n = D.stops.length;
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const L = reel ? Math.round(Math.max(3.7, Math.min(4.9, 18.5 / n)) * STEP * v) : Math.round(Math.max(740, Math.min(1200, 4700 / n)));
  const things = [], path = [{ x: base - 200, h: 95 }], add = (t, x, o = {}) => things.push({ t, x, ...o }), via = (x, h) => path.push({ x, h });
  let h = 95;
  /** Coins on a gentle wave from here to the next height. */
  const wave = (x, to, m, gap = 20) => {
    for (let i = 0; i < m; i++) {
      const k = i / Math.max(1, m - 1), e = k * k * (3 - 2 * k);
      add("coin", x + i * gap, { h: h + (to - h) * e });
      via(x + i * gap, h + (to - h) * e);
    }
    h = to;
  };
  const level = (e, i) => {
    const gx = base + i * L, end = gx + L, mine = piecesFor(D, i), giftsFrom = end - (reel ? 100 : 150) - (mine.length - 1) * (reel ? 70 : 120);
    add("gate", gx, { i });
    via(gx, h);
    let x = gx + (reel ? 95 : 110), k = i;
    while (giftsFrom - x > (reel ? 76 : 120)) {
      const to = Math.round(FLY.LOW + 24 + rnd() * (FLY.TOP - FLY.LOW - 44));
      if (k % 2 === 0) {
        // a kite where the parrot is, so it has to move
        add("kite", x + 60, { h, c: Math.floor(rnd() * 4), from: rnd() * 6 });
        const away = h > 88 ? h - 48 : h + 48;
        via(x - 16, h);
        h = away;
        via(x + 44, h);
        via(x + 78, h);
        if (!reel) for (let q = 0; q < 3; q++) add("coin", x + 36 + q * 16, { h });
        x += reel ? 96 : 130;
      } else {
        wave(x, to, reel ? 3 : 5);
        add("ring", x + (reel ? 70 : 120), { h });
        via(x + (reel ? 70 : 120), h);
        x += reel ? 96 : 170;
      }
      k++;
    }
    mine.forEach((q, j) => {
      add("gift", giftsFrom + j * (reel ? 70 : 120), { h: 70 + ((j * 47 + i * 31) % 70), piece: q });
    });
    if (!mine.length) add("gift", giftsFrom, { h: 100, coins: 5 });
    return { x: gx, i };
  };
  const levels = D.stops.map(level), door = base + n * L + (reel ? 150 : 200);
  things.sort((a, b) => a.x - b.x);
  via(door, 90);
  return { levels, things, path, door, v };
}

const ARCADE = {
  id: "udaan",
  css: { bg: "#1b4b6e", red: "#c02a5a", deep: "#12405c", teal: "#0f6f7f", gold: "#ffd04a" },
  look: { groom: { turban: "#1c8fb4", coat: "#fdf3e0", stole: "#e5327a" }, bride: { skirt: "#d2491c", top: "#e5327a", veil: "#f08a24" } },
  title: [["#1c9ac0", "#ff6f91", "#ffc93c", "#2fb07a"], ["#ff8a3c", "#2fb07a", "#1c9ac0", "#ff6f91"]],
  // A light tune for flute and strings, with only a soft beat.
  tune: {
    bpm: 112,
    lead: "76 . 79 81 83 . 81 79|81 . . 76 79 . . .|74 . 76 79 81 . 79 76|79 . . . . . 76 79|81 . 83 86 88 . 86 83|86 . . 81 83 . . .|79 . 81 83 81 79 76 74|76 . . . . . - -|72 . 76 79 84 . 83 79|81 . . 79 76 . . .|74 . 78 81 86 . 83 81|83 . . . . . 79 81|83 . 81 79 76 . 79 81|79 . 76 74 71 . 74 .|72 74 76 79 81 . 79 76|79 . . . 67 . - -".replace(/\|/g, " ").split(" "),
    bass: "52 48 50 55 52 50 48 52 48 52 50 55 52 47 48 55".split(" ").map(Number),
    voice: { lead: "triangle", second: "sine", vol: 0.13, beat: 0.55, drums: "D.k.D.kk" },
  },
  text: {
    play: { en: "Fly the letter", hi: "चिट्ठी पहुँचाएँ" },
    pick: { en: "Whose letter will you carry?", hi: "किसकी चिट्ठी ले जाएँगे?" },
    score: { en: "Letter delivered, with # coins of shagun!", hi: "चिट्ठी पहुँची, साथ में # सिक्के शगुन!" },
    tellMsg: { en: "I flew the love letter to the wedding of @ with # coins of shagun!", hi: "मैंने @ की शादी की चिट्ठी # सिक्के शगुन के साथ पहुँचाई!" },
    level: { en: "Letter", hi: "पत्र" },
    final: { en: "The big day", hi: "शुभ दिन" },
    bonus: { en: "And then", hi: "और फिर" },
    closing: { en: "Our letter has reached you. Now we're waiting for you to come!", hi: "हमारी चिट्ठी आप तक पहुँच गई। अब आपका इंतज़ार है!" },
  },
  play: flyPlay,
  draw: flyDraw,
  over: flyOver,
  tile(A) {
    // evening sky with a few stars
    const p = new A.Px(48, 64);
    p.rect(0, 0, 48, 64, "#1b4b6e");
    for (let i = 0; i < 26; i++) p.set((i * 31) % 48, (i * 43) % 64, i % 4 ? "#28628a" : "#7fb6cf");
    return p.canvas();
  },
  finale: { roof: 88, draw: flyFinale, width: 132, gold: "#ffd65c", big: 44 },
  scene: flyScene,
};

function flyPlay(S, K) {
  const v = K.reel ? FLY.REEL_V : FLY.GAME_V, p = S.p;
  let at = 0;
  Object.assign(S, { road: null });
  Object.assign(p, { h: 95, vh: 0, flap: -99 });
  const flap = (f = FLY.FLAP) => {
    p.vh = f;
    p.flap = S.n;
    K.sfx("flap");
  };
  /** Where the autopilot wants to be at x. */
  const goal = (x) => {
    const w = S.road.path;
    while (at + 1 < w.length && w[at + 1].x <= x) at++;
    const a = w[at], b = w[Math.min(at + 1, w.length - 1)];
    return b.x > a.x ? a.h + ((b.h - a.h) * (x - a.x)) / (b.x - a.x) : a.h;
  };
  function glide(want) {
    if (want != null) {
      // follows the path as a bird would: a flap when it sinks below it
      if (p.h < want - 4 && p.vh < 0.5) flap(Math.min(FLY.FLAP, 1.1 + (want - p.h) * 0.05));
    } else if (S.held && p.vh < 1.5 && S.n - p.flap > 9) p.vh += 0.16;
    p.vh = Math.max(-2, p.vh - FLY.G);
    p.h += p.vh;
    if (p.h > FLY.TOP) (p.h = FLY.TOP), (p.vh = Math.min(0, p.vh));
    if (p.h < FLY.LOW) {
      // it lands on a roof for a moment and hops up again
      p.h = FLY.LOW;
      p.vh = 1.5;
      p.flap = S.n;
    }
  }
  function fly() {
    const R = S.road;
    p.x += v;
    // the first moments before a guest taps are flown for them
    glide(K.auto ? goal(p.x + 14) : !p.moves && S.t < STEP * 5 ? 95 : null);
    for (const t of R.things) {
      if (t.x > p.x + 150) break;
      const dx = t.x - p.x;
      if (dx < -40) continue;
      const th = (t.h || 0) + (t.t === "kite" ? Math.sin(S.n / 26 + t.from) * 7 : 0), dh = th - p.h;
      if (t.t === "coin" && !t.got && Math.abs(dx) < 17 && Math.abs(dh) < 18) {
        t.got = true;
        K.coin(t.x, t.h);
      } else if (t.t === "ring" && !t.got && Math.abs(dx) < 5) {
        if (Math.abs(dh) < 25) {
          t.got = S.n;
          S.coins += 3;
          K.sfx("perfect");
          K.say("+3", t.x, t.h + 34);
          K.bits(t.x, t.h, 16, PETALS, { s: 3, up: 0.6 });
        }
      } else if (t.t === "kite" && !t.cut && Math.abs(dx) < 17 && Math.abs(dh) < 19 && !p.hurt) {
        t.cut = S.n;
        p.vh = 1.4;
        K.oops(p.x, p.h);
      } else if (t.t === "gift" && !t.open) {
        // the wind brings it to the parrot
        if (dx < 95) t.h += Math.max(-2.6, Math.min(2.6, p.h - t.h));
        if (dx < 18) {
          t.open = S.n;
          K.bits(t.x, t.h, 20, PETALS, { s: 3.4, up: 1 });
          if (t.piece != null) K.reveal(t.piece, t.x, t.h + 22);
          else {
            S.coins += t.coins;
            K.say("+" + t.coins, t.x, t.h + 26);
            K.sfx("reveal");
          }
        }
      } else if (t.t === "gate" && !t.past && dx <= 0) {
        t.past = true;
        K.level(t.i, t.x, 110);
      }
    }
    if (p.x >= R.door - 104) {
      S.fromX = p.x;
      S.fromH = p.h;
      K.arrive();
    }
  }
  function deliver() {
    const t = S.t, k = Math.min(1, t / 60), e = k * k * (3 - 2 * k);
    p.x = S.fromX + (S.road.door - 32 - S.fromX) * e;
    p.h = S.fromH + (62 - S.fromH) * e + Math.sin(k * Math.PI) * 16;
    if (t < 58 && t % 14 === 0) (p.flap = S.n), K.sfx("flap");
    if (t === 66) K.sfx("door");
    S.open = Math.min(1, Math.max(0, (t - 62) / 20));
    if (t === 96) K.sfx("love"), K.bits(S.road.door, 90, 24, PETALS, { s: 3.4, up: 1 });
    S.meet = Math.max(0, t - 90);
    if (S.meet > 6 && S.meet % 9 === 0) K.heartUp(S.road.door + 4, 96);
    if (t === (K.auto ? 214 : 250)) K.finish();
  }
  return {
    start() {
      S.road = flyRoad(K.D, S.mode, p.x + 210);
    },
    tap() {
      if (S.phase !== "run") return;
      p.moves++;
      flap();
    },
    step() {
      if (S.phase === "title") {
        p.x += v;
        glide(95 + Math.sin(S.n / 40) * 6);
      } else if (S.phase === "run") fly();
      else deliver();
      S.camX = p.x - 52;
      if (S.road) S.camX = Math.min(S.camX, S.road.door - 126);
    },
  };
}

/* ------------------------------ pictures ------------------------------ */
/** The parrot with the letter, facing right. f: 0 wings up, 1 level, 2 down, 3 folded. 50 × 44. */
const flyBird = (A, f) =>
  A.memo("bird" + f, () => {
    const p = new A.Px(50, 46), G = "#3fbf52", G2 = "#1f8a45", G3 = "#a8ee7a";
    p.part((q) => q.poly([[2, 24], [4, 20], [18, 19], [20, 24], [8, 27]], G2).line(4, 23, 16, 21, 1.4, "#2c9ac0", [G2]));
    if (f === 0) p.part((q) => q.poly([[18, 18], [12, 3], [18, 1], [28, 16]], G2).line(15, 4, 21, 16, 1.6, "#2c9ac0", [G2])); // far wing
    p.part((q) => {
      q.ell(24, 21, 11, 7, G).ell(24, 24, 10, 5, G3, [G]).ell(34, 14, 7.4, 7, G);
      q.line(27, 17, 33, 21, 2, "#e5327a", [G, G3]); // its ring
    });
    p.part((q) => q.poly([[39, 10], [46, 13], [44, 18], [40, 17]], "#ef4a3a").line(41, 17, 44, 17, 1.4, "#a8241c", ["#ef4a3a"]));
    p.rect(35, 11, 3, 3, "#fff").rect(36, 11, 2, 3, A.OUT).set(36, 11, "#fff");
    p.part((q) => {
      if (f === 0) q.poly([[16, 20], [6, 6], [12, 2], [22, 6], [29, 19]], G).line(11, 5, 23, 17, 2, G3, [G]).line(8, 7, 18, 19, 1.6, G2, [G]);
      else if (f === 1) q.poly([[16, 17], [5, 13], [6, 19], [16, 25], [28, 21]], G).line(8, 15, 24, 20, 1.8, G3, [G]);
      else if (f === 2) q.poly([[16, 18], [9, 32], [15, 34], [24, 29], [29, 20]], G).line(13, 31, 25, 21, 2, G3, [G]);
      else q.poly([[14, 17], [12, 22], [22, 26], [30, 20], [24, 16]], G2).line(15, 20, 26, 20, 1.6, G3, [G2]);
    });
    // the letter, tied with a thread
    p.rect(29, 27, 1, 5, "#fff6df").rect(33, 26, 1, 6, "#fff6df");
    p.part((q) => q.rect(22, 32, 18, 12, "#fff6df").line(22, 32, 31, 39, 1, "#d9b98a", ["#fff6df"]).line(40, 32, 31, 39, 1, "#d9b98a", ["#fff6df"]).rect(22, 42, 18, 2, "#ecd2a0", ["#fff6df"]));
    p.ell(30, 38, 1.7, 1.7, "#e2264d").ell(32.6, 38, 1.7, 1.7, "#e2264d").poly([[28.6, 38.4], [34.2, 38.4], [31.4, 42]], "#e2264d");
    return p.canvas();
  });
const flyKite = (A, i) =>
  A.memo("kite" + i, () => {
    const [a, b] = [["#e2264d", "#ffd65c"], ["#2c7fd0", "#ff9ec2"], ["#f28a1c", "#3a8f4a"], ["#8a3fc0", "#8ae0d0"]][i], p = new A.Px(34, 46);
    p.part((q) => q.poly([[17, 1], [32, 16], [17, 31], [2, 16]], a).poly([[17, 1], [32, 16], [17, 16]], b, [a]).poly([[2, 16], [17, 16], [17, 31]], A.dark(b, 0.12), [a]).rect(16, 2, 1, 28, "#fff6df").curve([4, 17, 17, 6, 30, 17], 1, "#fff6df"));
    p.part((q) => q.poly([[17, 31], [23, 41], [11, 41]], b));
    return p.canvas();
  });
/** A balloon. With words, the board of an event hangs under it. */
const flyBalloon = (A, colour, name) =>
  A.memo(`balloon|${colour}|${name}`, () => {
    const W = 132, p = new A.Px(W, 128), c = colour, c2 = A.dark(c, 0.3), c3 = A.lite(c, 0.45), x = W / 2;
    p.part((q) => {
      q.ell(x, 38, 34, 36, c).poly([[x - 28, 56], [x + 28, 56], [x + 9, 84], [x - 9, 84]], c);
      q.ell(x, 38, 21, 36, c3, [c]).poly([[x - 17, 56], [x + 17, 56], [x + 6, 84], [x - 6, 84]], c3, [c]).ell(x, 38, 8, 36, c, [c3]).rect(x - 5, 56, 10, 28, c, [c3]);
      for (let y = 0; y < 86; y++) for (let i = x + 12; i < x + 36; i++) if ((i - x + 8) ** 2 / 1500 + (y - 34) ** 2 / 1500 > 0.92) q.set(i, y, c2, [c, c3]);
      q.rect(x - 35, 44, 70, 2, A.GOLD, [c, c2, c3]);
      for (let i = -4; i < 5; i++) q.ell(x + i * 7, 47 + Math.abs(i % 2) * 2, 2.6, 3, A.GOLD, [c, c2, c3]);
    });
    p.line(x - 8, 85, x - 22, 102, 1, A.OUT).line(x + 8, 85, x + 22, 102, 1, A.OUT);
    const cv = p.canvas(), g = cv.getContext("2d"), w = signWords(A, name, 116), bw = Math.max(58, w.width + 14);
    g.drawImage(A.box(bw, 20, "#6d1035"), Math.round(x - bw / 2), 100);
    g.drawImage(w, Math.round(x - w.width / 2), 104);
    return cv;
  });
const flyRing = (A, front) =>
  A.memo("ring" + front, () => {
    const p = new A.Px(34, 66);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2, x = 17 + Math.cos(a) * 11, y = 33 + Math.sin(a) * 28;
      if (Math.cos(a) > -0.05 === !!front) p.part((q) => q.ell(x, y, 3.8, 3.8, i % 3 === 0 ? "#fff3dc" : i % 2 ? "#ffc52e" : "#ff8a1f").ell(x - 0.6, y - 0.6, 1.4, 1.4, "#fff6cf"), "#a8430f");
    }
    return p.canvas();
  });
/** Rooftops, repeating every 240 px: parapets, chhatris, a water tank, washing on a line. h: how far they reach down. */
const flyRoofs = (A, k, h) =>
  A.memo(`roofs|${k}|${h}`, () => {
    const p = new A.Px(240, 60 + h), night = k === "sangeet" || k === "party", [c, l, d] = A.PLACES[k].ground, lit = night || k === "wedding" ? "#ffd06a" : A.dark(c, 0.4);
    const face = (x, w, top, col) => {
      p.part((q) => q.rect(x, top, w, 60 + h - top, col).rect(x + w - 7, top, 7, 60 + h, A.dark(col, 0.2)).rect(x - 2, top, w + 4, 4, A.lite(col, 0.45)));
      for (let i = x + 1; i < x + w - 3; i += 7) p.part((q) => q.ell(i + 3, top - 1, 2.6, 3.4, A.lite(col, 0.3)));
      for (let y = top + 14; y < 60 + h; y += 26) for (let i = x + 9; i < x + w - 14; i += 20) p.rect(i, y + 3, 9, 13, A.lite(col, 0.4)).ell(i + 4.5, y + 3, 4.5, 4, A.lite(col, 0.4)).rect(i + 2, y + 4, 5, 10, lit).ell(i + 4.5, y + 4, 2.6, 2.4, lit);
    };
    face(0, 74, 44, c);
    face(78, 62, 54, A.mix(c, l, 0.45));
    face(144, 92, 47, A.mix(c, d, 0.25));
    // a chhatri on the first roof
    p.part((q) => q.rect(16, 22, 3, 22, l).rect(38, 22, 3, 22, l).rect(12, 19, 33, 4, A.lite(l, 0.4)).ell(28.5, 17, 13, 9, l).rect(12, 23, 33, 1, A.GOLD).rect(28, 3, 1, 6, A.GOLD));
    // tank and washing
    p.part((q) => q.rect(204, 26, 22, 20, "#3a3a4e").rect(202, 24, 26, 4, "#55556e").rect(206, 30, 3, 14, "#55556e"));
    p.line(86, 42, 132, 42, 1, A.OUT).rect(86, 40, 1, 14, A.OUT).rect(132, 40, 1, 14, A.OUT);
    for (const [x, col] of [[90, "#e5327a"], [101, "#ffc93c"], [112, "#2fa0a8"], [122, "#ff8a3c"]]) p.part((q) => q.rect(x, 43, 8, 9, col).rect(x + 5, 43, 3, 9, A.dark(col, 0.2)));
    return p.canvas();
  });
/** The window at the end of the flight: a carved balcony on a tall house. 120 wide. */
const flyWindow = (A, H, gy, open) =>
  A.memo(`win|${H}|${gy}|${open}`, () => {
    const p = new A.Px(130, H), c = "#f0a07e", cream = "#fff0d6", y = gy - 118;
    p.part((q) => q.rect(14, 0, 116, H, c).rect(14, 0, 4, H, "#ffd0a8").rect(14, y - 34, 116, 5, cream).rect(14, y - 29, 116, 2, A.GOLD).rect(14, gy - 2, 116, 4, cream));
    for (const wy of [y - 86, gy + 22]) for (const wx of [34, 88]) p.part((q) => q.rect(wx, wy, 26, 34, cream).ell(wx + 13, wy, 13, 9, cream), "#8a3a4a").part((q) => q.rect(wx + 4, wy + 2, 18, 28, "#7a2350").ell(wx + 13, wy + 3, 9, 7, "#7a2350").rect(wx + 5, wy + 20, 3, 10, "#ffcf74").rect(wx + 11, wy + 20, 3, 10, "#ffcf74").rect(wx + 17, wy + 20, 3, 10, "#ffcf74"), null);
    p.part((q) => q.rect(24, y, 76, 86, cream).ell(62, y, 40, 17, cream).poly([[42, y - 12], [82, y - 12], [62, y - 28]], cream).rect(60, y - 34, 3, 8, A.GOLD), "#8a3a4a");
    // the opening and its shutters
    for (let yy = y + 4; yy < y + 84; yy++)
      for (let x = 34; x < 90; x++) {
        const a = (x + 0.5 - 62) / 28, b = (yy + 0.5 - (y + 22)) / 18;
        if (yy < y + 22 && a * a + b * b > 1) continue;
        const ray = Math.floor((Math.atan2(yy - (y + 60), x - 62) + Math.PI) * 5.1) % 2, leaf = 28 * (1 - open * 0.86);
        p.set(x, yy, x - 34 < leaf || 89 - x < leaf ? ((x - 34) % 7 === 3 || yy % 14 === 0 ? "#0f7378" : "#159097") : ray ? "#fff6cf" : "#ffdc7a");
      }
    for (let i = 0; i < 21; i++) {
      const a = (i / 20) * Math.PI;
      p.part((q) => q.ell(62 - Math.cos(a) * 41, y + 2 - Math.sin(a) * 20, 2.6, 2.6, i % 2 ? "#ffc52e" : "#ff8a1f"), "#a8430f");
    }
    return p.canvas();
  });
const flyRail = (A) =>
  A.memo("rail", () => {
    const p = new A.Px(110, 40);
    p.part((q) => {
      q.rect(2, 4, 106, 5, "#fff0d6").rect(2, 9, 106, 1, A.GOLD).rect(4, 24, 102, 5, "#fff0d6").poly([[14, 29], [96, 29], [84, 39], [26, 39]], "#d67860");
      for (let x = 6; x < 104; x += 9) q.rect(x, 10, 6, 14, "#f0a07e").rect(x + 2, 13, 2, 8, "#7a2350");
    });
    for (let i = 0; i < 24; i++) p.part((q) => q.ell(5 + i * 4.4, 8 + Math.abs(Math.sin((i / 23) * Math.PI * 4)) * 8, 2.3, 2.3, i % 2 ? "#ffc52e" : "#ff8a1f"), "#a8430f");
    return p.canvas();
  });
/** Folk on the roofs, flying kites of their own. */
function flyFolk(P, k, cam) {
  const { A, F, gy, put, flip, W } = P;
  for (let i = Math.floor(cam / 150) - 1; i * 150 < cam + W + 60; i++) {
    const x = i * 150 + 118 - cam, a = Math.abs(i);
    if (x < -50 || x > W + 10) continue;
    (a % 2 ? put : flip)(A.person(a % 3 === 1 ? "friend" : "sister", Math.floor(F / 22 + a) % 2 ? "sway" : "sway2", true, { i: a }), x, gy - 78 + 10);
  }
}

function flyDraw(P) {
  const { A, S, W, H, gy, X, F, put, strip, sx } = P, p = S.p, cam = X(S.camX);
  P.marigold(world, sx(p.x), gy - p.h);

  function world(k) {
    const R = S.road, night = k === "sangeet" || k === "party";
    put(A.sky(k, W, H, gy), 0, 0);
    if (night) P.beams(k);
    strip(A.far(k), cam * 0.2, gy - 128);
    P.clouds(k, cam * 0.35, gy * 0.2, 4);
    for (const t of R ? R.things : []) if (t.t === "gate" && t.x - cam < W + 80 && t.x - cam > -80) {
      const [name, c] = P.gateLook(t.i);
      put(flyBalloon(A, c, name), t.x - 66 - cam, gy - 186 + Math.sin(F / 30) * 3);
    }
    flyFolk(P, k, cam);
    const roofs = flyRoofs(A, k, H - gy + 14), end = R ? R.door - 40 - cam : W;
    if (end > 0) {
      P.g.save();
      P.g.beginPath();
      P.g.rect(0, 0, Math.min(W, X(end)), H);
      P.g.clip();
      strip(roofs, cam, gy - 46);
      P.g.restore();
    }
    if (R && R.door - cam < W + 90) window_();
    for (const t of R ? R.things : []) {
      const x = t.x - cam;
      if (x < -50 || x > W + 50) continue;
      if (t.t === "coin") !t.got && put(A.coin(Math.floor(F / 8) % 4), x - 6, gy - t.h - 7);
      else if (t.t === "ring") put(flyRing(A, 0), x - 17, gy - t.h - 33);
      else if (t.t === "kite") {
        const y = gy - t.h - Math.sin(F / 26 + t.from) * 7 + (t.cut ? (F - t.cut) * 1.6 : 0);
        P.g.fillStyle = "#fff6df";
        if (!t.cut) for (let i = 0; i < 40; i++) P.g.fillRect(X(x + i * 1.1), X(y + 6 + i * 2 + Math.sin(i / 8) * 3), 1, 1);
        put(flyKite(A, t.c), x - 17, y - 18);
      } else if (t.t === "gift" && !t.open) {
        const y = gy - t.h + Math.sin(F / 20) * 2;
        put(A.heart(16, "#ff5f7f"), x - 9, y - 50);
        P.g.fillStyle = "#fff6df";
        P.g.fillRect(X(x), X(y - 33), 1, 20);
        put(A.gift(0, t.piece == null ? 1 : 0), x - 14, y - 15);
      }
    }
    bird();
    for (const t of R ? R.things : []) if (t.t === "ring" && t.x - cam > -40 && t.x - cam < W + 40) put(flyRing(A, 1), t.x - cam - 17, gy - t.h - 33);
  }
  function bird() {
    if (p.hurt && F % 8 < 3) return;
    if (S.phase === "door" && S.meet > 0) return;
    const a = F - p.flap, f = a < 5 ? 0 : a < 9 ? 2 : a < 13 ? 1 : p.vh < -0.6 ? 1 : Math.floor(F / 7) % 2 ? 1 : 0;
    put(flyBird(A, f), sx(p.x) - 28, gy - p.h - 24);
  }
  function window_() {
    const x = S.road.door - 62 - cam, mate = S.hero === "groom" ? "bride" : "groom";
    put(flyWindow(A, H, gy, S.open), x, 0);
    if (S.open > 0.3) {
      // the one the letter is for, behind the rail
      put(A.person(mate, S.meet > 20 ? "cheer" : "offer", S.meet > 6), x + 36, gy - 74 - 28 + (S.meet > 20 ? -Math.abs(Math.sin(F / 9)) * 3 : 0));
    }
    put(flyRail(A), x + 7, gy - 58);
    if (S.meet > 0) {
      put(flyBird(A, 3), x - 6, gy - 86);
      const y = gy - 152 - Math.min(12, S.meet);
      if (S.meet > 12) {
        // what the letter says
        put(A.box(64, 26, "#fff6df", "#fff6df"), x + 2, y);
        put(A.heart(12), x + 8, y + 6);
        put(A.text("YES!", { size: 8, color: "#b3123f" }), x + 23, y + 6);
      }
    }
  }
}
function flyOver(P) {
  const { S, gy, D } = P;
  if (S.phase === "run") {
    if (S.p.moves < 3 && S.t > 20 && S.t < STEP * 14) P.hint("TAP TO FLAP", gy - 26);
    return;
  }
  if (S.meet > 30) P.nameTag(S.hero === "groom" ? D.bride : D.groom, 122, gy - 24);
  const end = (S.mode === "game" ? 250 : 214) - S.t;
  if (end < 34) P.heartWipe(end / 34, true, [P.sx(S.road.door) + 2, gy - 62]);
}

/** The couple in a great balloon over the roofs, with their names on it. */
function flyFinale(P, m) {
  const { A, W, H, gy, F, put, flip, strip, D } = P, bob = Math.round(Math.sin(F / 34) * 2);
  put(A.sky("party", W, H, gy), 0, 0);
  strip(A.far("party"), F * 0.15, gy - 118);
  P.clouds("party", F * 0.5, gy * 0.12, 3);
  strip(flyRoofs(A, "party", H - gy + 40), F * 0.6, gy - 24);
  const env = A.memo(`env${gy}`, () => {
    const h = gy - 72, p = new A.Px(184, h + 6), a = "#c2255c", b = "#8f1748", cy = h * 0.47;
    p.part((q) => {
      q.ell(92, cy, 88, cy - 1, a).poly([[14, cy + cy * 0.45], [170, cy + cy * 0.45], [118, h], [66, h]], a);
      for (const [r, c] of [[60, b], [30, a]]) q.ell(92, cy, r, cy - 1, c, [a, b]).poly([[92 - r * 0.9, cy * 1.45], [92 + r * 0.9, cy * 1.45], [92 + r * 0.32, h], [92 - r * 0.32, h]], c, [a, b]);
      for (let i = 0; i < 24; i++) q.ell(8 + i * 7.4, cy * 1.86 + Math.sin(((i % 4) / 3) * Math.PI) * 4, 3, 3, i % 2 ? "#ffc52e" : "#ff8a1f", [a, b]);
      q.curve([14, cy * 0.7, 30, 12, 84, 5], 3, "#e8608a", [a, b]);
    });
    return p.canvas();
  });
  put(env, -2, 2 + bob);
  P.g.fillStyle = "#fff0d0";
  for (const x of [66, 114]) for (let y = gy - 70; y < gy - 22; y++) P.g.fillRect(x + (x < 90 ? -1 : 1) * Math.round((y - gy + 70) / 12), y + bob, 1, 1);
  put(A.person("groom", m.pose, m.joy, { mala: true }), 42, gy - 80 + bob - m.jump * 0.3);
  flip(A.person("bride", m.pose, m.joy, { mala: true }), 86, gy - 80 + bob - m.jump * 0.3);
  if (m.heart) put(A.heart(10), 84, gy - 52 + bob);
  const basket = A.memo("basket", () => {
    const p = new A.Px(104, 38);
    p.part((q) => {
      q.poly([[4, 5], [100, 5], [92, 35], [12, 35]], "#b86a2c").poly([[70, 5], [100, 5], [92, 35], [68, 35]], "#8f4c1e", ["#b86a2c"]);
      for (let y = 9; y < 34; y += 5) for (let x = 6 + (y % 2) * 4; x < 98; x += 8) q.rect(x, y, 5, 1, "#e0a058", ["#b86a2c", "#8f4c1e"]);
      q.rect(2, 2, 100, 5, "#f7c545").rect(2, 6, 100, 1, "#c9861f");
    });
    for (let i = 0; i < 23; i++) p.part((q) => q.ell(6 + i * 4.2, 9 + Math.abs(Math.sin((i / 22) * Math.PI * 4)) * 7, 2.3, 2.3, i % 2 ? "#ffc52e" : "#ff8a1f"), "#a8430f");
    return p.canvas();
  });
  put(basket, 38, gy - 28 + bob);
  if (D.town) P.plate(D.town.toUpperCase(), 90, gy - 12 + bob, "#0b6d66", 80);
  // the parrots come along
  const f = Math.floor(F / 7) % 4;
  put(flyBird(A, f === 3 ? 1 : f), -8, gy - 62 + Math.sin(F / 20) * 5);
  flip(flyBird(A, (f + 1) % 3), 140, gy - 74 + Math.sin(F / 23 + 2) * 5);
}
function flyScene(A, e, n, W, H) {
  const cv = A.layer(W, H), g = cv.getContext("2d"), gy = H - 6, k = e.place, put = (c, x, y) => g.drawImage(c, Math.round(x), Math.round(y));
  put(A.sky(k, W, H, gy), 0, 0);
  for (const x of [-30, 210]) put(A.far(k), x - n * 17, gy - 118);
  if (k === "sangeet" || k === "party") put(A.flag(n % 3, 300), -20, 2);
  const roofs = flyRoofs(A, k, 40);
  put(roofs, -((n * 60) % 240), gy - 36);
  put(roofs, 240 - ((n * 60) % 240), gy - 36);
  const who = [["bride", "groom"], ["sister", "bride"], ["groom", "friend"], ["groom", "bride"]][n % 4];
  put(A.person(who[0], "sway2", true, { i: n }), 84, gy - 98);
  put(A.person(who[1], "cheer", true, { i: n + 1 }), 124, gy - 98);
  g.drawImage(roofs, 84, 46, 96, 54, 84, gy - 34, 96, 54);
  put(flyBird(A, n % 3), 22, 24 + (n % 2) * 12);
  put(flyKite(A, n % 4), 64 - (n % 2) * 58, 4 + (n % 2) * 4);
  return cv;
}
