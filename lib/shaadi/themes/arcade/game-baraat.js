/*
 * Baraat: drive the decorated car to the wedding. A road seen from above, three lanes: tap left or right to change lane.
 * Cows and autos are in no hurry to move. An arch starts each event, and boxes with a piece of the date roll into
 * your lane. At the venue the baraat dances until the door opens.
 */
const CAR = { GAME_V: 1.55, REEL_V: 1.95, LANE: 35, ROAD: 57 };

/** The road: y is the distance driven, lane is -1, 0 or 1. */
function carRoad(D, mode, base, seed = 11) {
  const reel = mode === "reel", v = reel ? CAR.REEL_V : CAR.GAME_V, n = D.stops.length;
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const L = reel ? Math.round(Math.max(3.7, Math.min(4.9, 18.5 / n)) * STEP * v) : Math.round(Math.max(840, Math.min(1380, 5300 / n)));
  const things = [], marks = [], add = (t, y, o = {}) => things.push({ t, y, ...o });
  let lane = 0;
  const other = () => (lane ? 0 : rnd() < 0.5 ? -1 : 1);
  const coins = (y, m, l = lane) => {
    for (let i = 0; i < m; i++) add("coin", y + i * 19, { x: l * CAR.LANE, h: 0 });
  };
  /** Something in the way, and flowers in the lane that is free. */
  const block = (y) => {
    const to = other(), kind = ["cow", "auto", "cow", "hole"][Math.floor(rnd() * 4)];
    add(kind, y, { x: lane * CAR.LANE });
    // now and then the far lane is blocked too
    const third = [-1, 0, 1].find((q) => q !== lane && q !== to);
    if (!reel && rnd() < 0.45) add(rnd() < 0.5 ? "auto" : "cow", y + 18, { x: third * CAR.LANE });
    lane = to;
    marks.push({ y: y - 92, lane });
    coins(y - 16, reel ? 3 : 4);
  };
  const levels = D.stops.map((e, i) => {
    const y0 = base + i * L, end = y0 + L, mine = piecesFor(D, i);
    add("gate", y0, { i });
    const giftsFrom = end - (reel ? 110 : 170) - (mine.length - 1) * (reel ? 80 : 130);
    for (let y = y0 + 40, k = i; y < end - 30; y += 58 + Math.floor(rnd() * 26), k++) {
      const side = k % 2 ? 1 : -1;
      add("side", y, { side, k: Math.floor(rnd() * 100), who: rnd() < (reel ? 0.5 : 0.36) });
      if (rnd() < 0.6) add("side", y + 20, { side: -side, k: Math.floor(rnd() * 100), who: false });
    }
    let y = y0 + (reel ? 150 : 170);
    while (giftsFrom - y > (reel ? 70 : 110)) {
      block(y);
      y += reel ? 150 : 178;
    }
    mine.forEach((k, q) => add("gift", giftsFrom + q * (reel ? 80 : 130), { x: (q % 2 ? -1 : 1) * CAR.LANE * (lane ? 0 : 1), piece: k }));
    if (!mine.length) add("gift", giftsFrom, { x: 0, coins: 5 });
    return { y: y0, i };
  });
  // milestones count down to the wedding
  const door = base + n * L + (reel ? 150 : 210), stones = reel ? 5 : 8;
  for (let i = 0; i < stones; i++) add("stone", base - 60 + ((door - base) * i) / stones, { side: i % 2 ? 1 : -1, km: stones - i });
  things.sort((a, b) => a.y - b.y);
  return { levels, things, marks, door, v };
}

const ARCADE = {
  id: "baraat",
  css: { bg: "#3a2b4a", red: "#c2410c", deep: "#7a2a12", teal: "#1d5f8a", gold: "#ffc93c" },
  look: { groom: { turban: "#ee6a1c", coat: "#f7ead0", stole: "#a3163f" }, bride: { skirt: "#8b1d74", top: "#c42a86", veil: "#e0338c" } },
  title: [["#ff8a1f", "#e5327a", "#ffc93c", "#24a0b8"], ["#24a0b8", "#ffc93c", "#e5327a", "#ff8a1f"]],
  // A brass-band tune: quick, bright, with a heavy dhol.
  tune: {
    bpm: 156,
    lead: "79 79 76 79 81 . 79 .|76 76 74 76 79 . 76 .|74 . 76 79 81 79 76 74|76 . . . 72 . 74 .|79 79 76 79 81 . 84 .|83 . 81 79 81 . 79 .|76 79 76 74 72 . 74 .|72 . . 72 72 . - -|84 . 84 83 81 . 81 79|83 . 83 81 79 . 79 76|81 . 81 79 76 . 74 76|79 . . . . . 79 81|84 83 81 79 81 79 76 74|76 74 72 74 76 . 79 .|81 79 76 74 72 . 74 .|72 . 79 . 84 . - -".replace(/\|/g, " ").split(" "),
    bass: "48 48 55 48 48 53 55 48 53 52 50 55 53 48 55 48".split(" ").map(Number),
    voice: { lead: "sawtooth", second: "square", vol: 0.05, beat: 1.15, drums: "DktDDktk" },
  },
  text: {
    play: { en: "Drive the baraat", hi: "बारात चलाएँ" },
    pick: { en: "Who is driving?", hi: "गाड़ी कौन चलाएगा?" },
    tellMsg: { en: "I drove the baraat to the wedding of @ with # coins of shagun!", hi: "मैं @ की शादी में बारात लेकर # सिक्के शगुन के साथ पहुँच गया!" },
    level: { en: "Stop", hi: "पड़ाव" },
    final: { en: "Destination", hi: "मंज़िल" },
    bonus: { en: "Next stop", hi: "अगला पड़ाव" },
    closing: { en: "The road is long, the dhol is loud, and there's a seat for you. See you at the wedding!", hi: "ढोल बज रहे हैं और आपकी सीट पक्की है। शादी में मिलते हैं!" },
  },
  play: carPlay,
  draw: carDraw,
  over: carOver,
  band: true,
  tile(A) {
    const p = new A.Px(48, 64);
    p.rect(0, 0, 48, 64, "#4a3a5c");
    for (let i = 0; i < 90; i++) p.set((i * 29) % 48, (i * 47) % 64, i % 3 ? "#443455" : "#554468");
    return p.canvas();
  },
  finale: { roof: 100, draw: carFinale, big: 48 },
  scene: carScene,
};

function carPlay(S, K) {
  const v = K.reel ? CAR.REEL_V : CAR.GAME_V, p = S.p;
  let mark = 0, way = 1;
  Object.assign(S, { road: null, beats: 0, danceAt: 0 });
  Object.assign(p, { y: 0, lane: 0, tilt: 0 });
  S.camX = -90;
  function drive() {
    const R = S.road;
    if (K.auto) while (mark < R.marks.length && p.y >= R.marks[mark].y) p.lane = R.marks[mark++].lane;
    p.y += v;
    const dx = p.lane * CAR.LANE - p.x;
    p.x += Math.abs(dx) < 2.6 ? dx : Math.sign(dx) * 2.6;
    p.tilt = Math.abs(dx) < 3 ? 0 : Math.sign(dx);
    for (const t of R.things) {
      if (t.y > p.y + 190) break;
      const dy = t.y - p.y;
      if (dy < -60) continue;
      if (t.t === "auto" && !t.hit && dy < 170) t.y += 0.2; // autos roll along too
      const side = Math.abs((t.x || 0) - p.x), near = Math.abs(dy) < 26;
      if (t.t === "coin" && !t.got && Math.abs(dy) < 24 && side < 20) {
        t.got = true;
        K.coin(p.x, t.y + 10);
      } else if (t.t === "gift" && !t.open) {
        // it rolls into your lane: nobody drives past a piece of the date
        if (dy < 95) t.x += Math.max(-2.8, Math.min(2.8, p.x - t.x));
        if (dy < 34) {
          t.open = S.n;
          K.bits(t.x, t.y + 10, 20, PETALS, { s: 3.6, up: 1 });
          if (t.piece != null) K.reveal(t.piece, t.x, t.y + 64);
          else {
            S.coins += t.coins;
            K.say("+" + t.coins, t.x, t.y + 34);
            K.sfx("reveal");
          }
        }
      } else if ((t.t === "cow" || t.t === "auto" || t.t === "hole") && !t.hit && near && side < 23 && !p.hurt) {
        t.hit = S.n;
        if (t.t !== "hole") K.sfx("horn");
        K.oops(p.x, p.y + 30);
      } else if (t.t === "gate" && !t.past && dy <= 0) {
        t.past = true;
        K.level(t.i, 0, t.y + 70);
      }
    }
    if (p.y >= R.door - 78) {
      p.y = R.door - 78;
      p.tilt = 0;
      K.sfx("drums");
      K.arrive();
    }
  }
  /** Each tap is a beat of the dhol, and everybody jumps. */
  function dance() {
    if (S.ask <= 0 || S.t < (S.nextBeat || 0)) return;
    S.nextBeat = S.t + 7;
    S.ask = Math.max(0, S.ask - 1 / 8);
    S.danceAt = S.n;
    K.sfx("dhol");
    K.bits((K.rnd() - 0.5) * 120, p.y + 90, 8, PETALS, { s: 3, up: 1 });
    if (S.ask <= 0) {
      S.paidAt = S.t;
      K.sfx("cheer");
      K.bits(0, S.road.door + 50, 30, PETALS, { s: 4, up: 1 });
    }
  }
  function door() {
    const t = S.t;
    p.x += Math.max(-1.6, Math.min(1.6, -p.x));
    if (S.ask > 0) {
      if (K.auto ? t > 50 && t % 10 === 0 : t > STEP * 14 && t % 12 === 0) dance();
      return;
    }
    const a = t - S.paidAt, was = S.open;
    S.open = Math.min(1, Math.max(0, (a - 22) / 26));
    if (!was && S.open) K.sfx("door");
    S.meet = Math.max(0, a - 46);
    if (S.meet === 14) K.sfx("love");
    if (S.meet > 6 && S.meet % 11 === 0) K.heartUp(0, S.road.door + 60);
    if (S.meet > (K.auto ? 124 : 150)) K.finish();
  }
  return {
    start() {
      p.x = 0;
      S.road = carRoad(K.D, S.mode, p.y + 270);
    },
    tap(dir) {
      if (S.phase === "door") return S.t > 30 && dance();
      // the space bar has no side: it goes back and forth across the lanes
      if (!dir) {
        if (Math.abs(p.lane + way) > 1) way = -way;
        dir = way;
      }
      const to = Math.max(-1, Math.min(1, p.lane + dir));
      if (to === p.lane) return;
      p.lane = to;
      p.moves++;
      K.sfx("jump");
    },
    step() {
      if (S.phase === "title") p.y += v;
      else if (S.phase === "run") drive();
      else door();
      S.camY = p.y;
    },
  };
}

/* ------------------------------ pictures ------------------------------ */
/** The car from behind and above, with the driver's turban or veil. 48 × 66. */
const carBack = (A, hero, look) =>
  A.memo("car" + hero, () => {
    const p = new A.Px(48, 66), R = "#c92442", R2 = "#8d1433", R3 = "#f0566a", C = "#fff0cf", G = A.GOLD;
    for (const x of [2, 39]) p.part((q) => q.rect(x, 14, 7, 13, "#2b2030").rect(x, 44, 7, 14, "#2b2030").rect(x + 1, 46, 2, 10, "#5a4a62"));
    p.part((q) => {
      q.poly([[13, 3], [35, 3], [41, 10], [42, 56], [37, 63], [11, 63], [6, 56], [7, 10]], R);
      q.poly([[34, 4], [41, 10], [42, 56], [37, 62], [35, 62], [36, 12]], R2, [R]).line(9, 11, 8, 55, 2, R3, [R]);
      q.rect(18, 4, 12, 20, C, [R]).rect(23, 4, 2, 20, G);
      q.rect(6, 41, 36, 2, C, [R, R2, R3]);
    });
    // windscreen and seats
    p.part((q) => q.poly([[10, 22], [38, 22], [36, 28], [12, 28]], "#8ad0e8").line(14, 27, 20, 23, 1.6, "#e2f6fb", ["#8ad0e8"]));
    p.part((q) => q.rect(10, 29, 28, 18, "#5a1a2c").rect(11, 40, 12, 7, "#8a3a2a").rect(25, 40, 12, 7, "#8a3a2a"));
    // the driver's head from behind
    p.part((q) => {
      q.poly([[14, 40], [34, 40], [36, 48], [12, 48]], hero === "groom" ? look.groom.coat : look.bride.top);
    });
    if (hero === "groom") {
      const T = look.groom.turban;
      p.part((q) => q.curve([30, 32, 38, 40, 34, 50], 5, T));
      p.part((q) => {
        q.ell(24, 32, 11, 9, T).ell(26, 35, 10, 7, A.dark(T), [T]).ell(23, 31, 9.6, 7.6, T, [A.dark(T)]);
        for (let i = 0; i < 4; i++) q.curve([13 + i * 6, 38, 20 + i * 5, 30, 30 + i * 3, 25], 1.2, i % 2 ? G : A.lite(T), [T, A.dark(T)]);
      });
      p.part((q) => q.poly([[23, 24], [22, 15], [25, 11], [28, 15], [26, 24]], "#fff6df").ell(25, 24, 2.2, 2, G));
    } else {
      const V = look.bride.veil;
      p.part((q) => q.ell(24, 32, 11, 10, V).poly([[13, 32], [35, 32], [38, 49], [10, 49]], V).poly([[28, 30], [35, 32], [38, 49], [30, 49]], A.dark(V), [V]).rect(8, 46, 32, 2, G, [V, A.dark(V)]).curve([15, 28, 24, 21, 33, 28], 1.4, A.lite(V), [V]));
    }
    // marigold strings on the boot, a heart and a number plate
    for (let i = 0; i < 9; i++) p.part((q) => q.ell(8 + i * 4, 49 + Math.sin((i / 8) * Math.PI) * 4, 2.3, 2.3, i % 2 ? "#ffc52e" : "#ff8a1f"), "#a8430f");
    p.rect(15, 57, 18, 6, A.OUT).rect(16, 58, 16, 4, "#fff6df");
    p.set(22, 58, "#e2264d").set(25, 58, "#e2264d").rect(21, 59, 6, 1, "#e2264d").rect(22, 60, 4, 1, "#e2264d").rect(23, 61, 2, 1, "#e2264d");
    p.rect(9, 58, 4, 3, "#ffd65c").rect(35, 58, 4, 3, "#ffd65c");
    return p.canvas();
  });
const carCow = (A) =>
  A.memo("cow", () => {
    const p = new A.Px(40, 34), W = "#fff6e8", W2 = "#d8c4b8";
    p.part((q) => q.ell(20, 21, 17, 11, W).ell(22, 25, 16, 8, W2, [W]).ell(18, 20, 16, 9, W, [W2]).ell(29, 17, 6, 4, "#b07a52", [W, W2]).ell(11, 24, 5, 3.4, "#b07a52", [W, W2]));
    p.part((q) => q.curve([11, 7, 6, 4, 8, 0], 2.6, "#e8c98a").curve([25, 7, 30, 4, 28, 0], 2.6, "#e8c98a"));
    p.part((q) => q.ell(6, 11, 4, 2, W2).ell(30, 11, 4, 2, W2));
    p.part((q) => q.ell(18, 13, 9, 8, W).ell(18, 18, 6.4, 4.4, "#f3b7a6").rect(15, 18, 1, 2, A.OUT).rect(20, 18, 1, 2, A.OUT).rect(12, 10, 2, 3, A.OUT).rect(22, 10, 2, 3, A.OUT).set(12, 10, "#fff").set(22, 10, "#fff").rect(17, 5, 2, 3, "#e2264d"));
    for (let i = 0; i < 7; i++) p.part((q) => q.ell(9 + i * 3, 22 + Math.sin((i / 6) * Math.PI) * 5, 2, 2, i % 2 ? "#ffc52e" : "#ff8a1f"), "#a8430f");
    return p.canvas();
  });
const carAuto = (A) =>
  A.memo("auto", () => {
    const p = new A.Px(36, 44), Y = "#f7c52e", G = "#1f7a4a";
    p.part((q) => q.rect(3, 32, 6, 10, "#2b2030").rect(27, 32, 6, 10, "#2b2030"));
    p.part((q) => q.poly([[6, 8], [10, 2], [26, 2], [30, 8], [32, 22], [4, 22]], Y).poly([[22, 2], [26, 2], [30, 8], [32, 22], [26, 22]], "#d99a18", [Y]).rect(8, 4, 12, 2, "#ffe58a", [Y]));
    p.part((q) => q.rect(4, 22, 28, 16, G).rect(27, 22, 5, 16, "#14552f").rect(4, 35, 28, 3, Y));
    p.part((q) => q.rect(9, 11, 18, 9, "#3a2a44").rect(11, 12, 6, 3, "#6a5a7a"));
    p.rect(6, 27, 4, 4, "#ff5a4a").rect(26, 27, 4, 4, "#ff5a4a").rect(12, 27, 12, 6, A.OUT).rect(13, 28, 10, 4, "#fff6df").rect(15, 30, 6, 1, A.OUT);
    return p.canvas();
  });
const carHole = (A) => A.memo("hole", () => new A.Px(32, 18).part((q) => q.ell(16, 9, 14, 7, "#2a2036").ell(17, 11, 10, 4, "#4a86a8").ell(14, 10, 4, 1.4, "#a8dcec")).canvas());
const carStone = (A, km) =>
  A.memo("stone" + km, () => {
    const p = new A.Px(26, 34);
    p.part((q) => q.rect(4, 12, 18, 20, "#fff6e8").ell(13, 12, 9, 9, "#ffc93c").rect(4, 12, 18, 2, "#d99a18").rect(18, 14, 4, 18, "#d8c8c0").rect(2, 30, 22, 3, "#b8a8a8"));
    const c = p.canvas(), w = A.text(km + "", { size: 8, color: A.OUT });
    c.getContext("2d").drawImage(w, Math.round(13 - w.width / 2), 15);
    return c;
  });
/** What stands beside the road in each world. 52 wide, feet at the bottom. */
const carSide = (A, k, n) =>
  A.memo(`side|${k}|${n % 3}`, () => {
    const p = new A.Px(52, 70), v = n % 3;
    const tree = (leaf, a, b) =>
      p.part((q) => q.rect(23, 48, 6, 20, "#8a5530").rect(27, 48, 2, 20, "#5f3820")).part((q) => {
        q.ell(26, 30, 20, 20, leaf).ell(30, 36, 17, 14, A.dark(leaf, 0.2), [leaf]).ell(23, 27, 16, 15, leaf, [A.dark(leaf, 0.2)]);
        for (const [x, y] of [[16, 24], [27, 18], [35, 28], [22, 36], [33, 40], [13, 34]]) q.ell(x, y, 3, 3, a).ell(x - 0.6, y - 0.6, 1.2, 1.2, b, [a]);
      });
    const palm = () =>
      p.part((q) => q.curve([24, 68, 30, 46, 27, 24], 5, "#a56a3c")).part((q) => {
        for (const [dx, dy, ex, ey] of [[-14, -12, -24, 6], [14, -12, 23, 6], [-16, 0, -20, 20], [16, 0, 20, 20], [-5, -18, -12, -14], [7, -18, 14, -14]]) q.curve([27, 24, 27 + dx, 24 + dy, 27 + ex, 24 + ey], 4.4, "#1f8a4c").curve([27, 23, 27 + dx, 23 + dy, 27 + ex, 23 + ey], 1.2, "#8fdc7a", ["#1f8a4c"]);
      });
    const lamp = (c) =>
      p.part((q) => q.rect(25, 20, 3, 48, "#4a2a5c").rect(20, 64, 13, 4, "#4a2a5c").rect(14, 18, 25, 3, "#4a2a5c")).part((q) => q.ell(14, 26, 5, 6, c).ell(38, 26, 5, 6, c).ell(13, 25, 2, 3, "#fff6cf", [c]).ell(37, 25, 2, 3, "#fff6cf", [c]));
    const house = (c) =>
      p.part((q) => q.rect(6, 28, 40, 40, c).rect(38, 28, 8, 40, A.dark(c)).rect(4, 24, 44, 5, A.lite(c, 0.5)).ell(26, 21, 12, 9, A.lite(c, 0.25)).rect(25, 5, 2, 8, A.GOLD)).part((q) => q.rect(20, 46, 13, 22, "#5a1648").ell(26.5, 46, 6.5, 6, "#5a1648").rect(10, 36, 6, 9, "#ffd06a").rect(37, 36, 6, 9, "#ffd06a"));
    if (k === "haldi") v === 0 ? house("#f0a35c") : tree("#3b9a4a", v === 1 ? "#ff8a1f" : "#ffc52e", "#fff1a8");
    else if (k === "mehendi") v ? palm() : tree("#2a8a58", "#f3569a", "#ffd0e4");
    else if (k === "sangeet") v ? lamp(v === 1 ? "#ff9ad0" : "#8ae0f0") : house("#7a3ab8");
    else if (k === "party") v ? lamp("#ffd87a") : tree("#1b6a62", "#ffb0d0", "#fff");
    else if (k === "sacred") v === 0 ? house("#e07a4a") : tree("#5a8f3a", "#ff8a1f", "#ffd65c");
    else v ? lamp("#ffd06a") : tree("#6a7a2e", "#ffc52e", "#fff1a8");
    return p.canvas();
  });
/** The road, repeating every 48 px, with the land on both sides. */
const carTile = (A, k) =>
  A.memo("road" + k, () => {
    const p = new A.Px(180, 48), land = { haldi: ["#e8b84a", "#f7d477"], mehendi: ["#58b368", "#8ad67e"], sangeet: ["#3a1a72", "#5a2fa0"], party: ["#164a60", "#2a6a80"], sacred: ["#d98a52", "#f0b070"], wedding: ["#8a2c55", "#b0446a"] }[k], tar = k === "sangeet" || k === "party" ? "#2c2348" : k === "wedding" ? "#4a2f50" : "#5f5468";
    p.rect(0, 0, 180, 48, land[0]);
    for (let i = 0; i < 60; i++) {
      const x = (i * 53) % 180, y = (i * 31) % 48;
      p.rect(x, y, i % 4 ? 2 : 1, 1, land[1]);
      if (i % 9 === 0) p.set(x + 4, y + 2, k === "haldi" ? "#ff8a1f" : "#ffe27a");
    }
    const a = 90 - CAR.ROAD, w = CAR.ROAD * 2;
    p.rect(a - 5, 0, w + 10, 48, A.OUT).rect(a - 4, 0, w + 8, 48, "#fff0d0");
    for (let y = 0; y < 48; y += 16) p.rect(a - 4, y, 4, 8, "#e2264d").rect(a + w, y, 4, 8, "#e2264d");
    p.rect(a, 0, w, 48, tar);
    for (let i = 0; i < 46; i++) p.set(a + ((i * 37) % w), (i * 23) % 48, i % 2 ? A.lite(tar, 0.1) : A.dark(tar, 0.2));
    for (const x of [90 - 18, 90 + 17]) p.rect(x, 8, 2, 20, A.lite(tar, 0.65));
    return p.canvas();
  });
/** The arch over the road, with the event's name. */
const carGate = (A, name, colour) =>
  A.memo(`rgate|${name}|${colour}`, () => {
    const p = new A.Px(180, 132), c = colour, c2 = A.dark(c, 0.32), c3 = A.lite(c, 0.4);
    for (const x of [14, 154])
      p.part((q) => {
        q.rect(x, 40, 12, 86, c).rect(x, 40, 3, 86, c3).rect(x + 9, 40, 3, 86, c2);
        for (let y = 50; y < 120; y += 13) q.ell(x + 6, y, 3, 3, "#fff1c4").ell(x + 6, y, 1.4, 1.4, "#ff9b1f");
        q.rect(x - 4, 124, 20, 7, c2).rect(x - 3, 36, 18, 5, A.GOLD);
      });
    p.part((q) => {
      q.poly([[6, 38], [6, 24], [46, 20], [70, 12], [90, 4], [110, 12], [134, 20], [174, 24], [174, 38]], c).poly([[134, 20], [174, 24], [174, 38], [130, 38]], c2, [c]);
      for (let x = 6; x < 172; x += 12) q.ell(x + 6, 39, 6, 5, c);
      q.rect(6, 34, 168, 2, A.GOLD).curve([8, 25, 60, 22, 88, 6], 2, c3, [c]);
    });
    for (let i = 0; i < 27; i++) p.part((q) => q.ell(28 + i * 4.8, 48 + Math.abs(Math.sin((i / 26) * Math.PI * 3)) * 9, 2.4, 2.4, i % 2 ? "#ffc52e" : "#ff8a1f"), "#a8430f");
    const cv = p.canvas(), g = cv.getContext("2d"), w = signWords(A, name, 120), bw = Math.max(64, w.width + 14);
    g.drawImage(A.box(bw, 20, "#6d1035"), Math.round(90 - bw / 2), 16);
    g.drawImage(w, Math.round(90 - w.width / 2), 20);
    return cv;
  });

function carDraw(P) {
  const { A, S, W, H, gy, X, F, put, flip, sx, sy } = P, p = S.p;
  P.marigold(world, sx(p.x), gy - 20);

  function world(k) {
    const R = S.road, tile = carTile(A, k), off = X(S.camY) % 48, night = k === "sangeet" || k === "party";
    for (let y = gy + off - Math.ceil((gy + off) / 48) * 48 - 48; y < H; y += 48) put(tile, 0, y);
    if (!R) {
      // before the first arch the land is already dressed for it
      for (let i = Math.floor((S.camY - H) / 62); i < (S.camY + gy + 90) / 62; i++) {
        const y = sy(i * 62);
        if (y > -10 && y < H + 74) put(carSide(A, k, Math.abs(i * 7) % 3), i % 2 ? -14 : 142, y - 70);
      }
      return car();
    }
    const list = R.things.filter((t) => t.y > S.camY - 130 && t.y < S.camY + gy + 150 && !(t.y > R.door - 40 && t.t === "side"));
    const arrived = R.door - S.camY < gy + 40;
    if (arrived) venue();
    // far things first, so nearer ones stand in front; the car takes its turn
    let done = S.phase === "door";
    for (let i = list.length - 1; i >= 0; i--) {
      const t = list[i];
      if (!done && t.y < S.camY - 4) car(), (done = true);
      thing(t, k);
    }
    if (!done) car();
    if (night) lamps();
    if (S.phase === "door") party();
  }
  function lamps() {
    // headlights
    const g = P.g, x = sx(p.x);
    g.fillStyle = "#ffe9a8";
    g.globalAlpha = 0.2;
    for (let y = 0; y < 60; y += 2) g.fillRect(X(x - 12 - y * 0.22), gy - 72 - y, X(24 + y * 0.44), 1);
    g.globalAlpha = 1;
  }
  function thing(t, k) {
    const x = sx(t.x || 0), y = sy(t.y);
    if (t.t === "coin") !t.got && put(A.coin(Math.floor(F / 8) % 4), x - 6, y - 16);
    else if (t.t === "gate") put(carGate(A, ...P.gateLook(t.i)), 0, y - 128);
    else if (t.t === "stone") put(carStone(A, t.km), t.side < 0 ? 4 : 150, y - 33);
    else if (t.t === "gift") {
      if (!t.open) put(A.gift(0, t.piece == null ? 1 : 0), x - 14, y - 34 - Math.abs(Math.sin(F / 14)) * 3);
    } else if (t.t === "cow") put(carCow(A), x - 20, y - 32 - (t.hit && F - t.hit < 20 ? 3 : 0));
    else if (t.t === "auto") put(carAuto(A), x - 18, y - 42);
    else if (t.t === "hole") put(carHole(A), x - 16, y - 18);
    else if (t.who) {
      const b = Math.floor(F / 14 + t.k) % 2, c = A.person(t.k % 2 ? "friend" : "sister", b ? "sway" : "sway2", true, { i: t.k }), at = t.side < 0 ? -12 : 140;
      (t.side < 0 ? put : flip)(c, at, y - 74 - b * 2);
    } else put(carSide(A, k, t.k), t.side < 0 ? -14 : 142, y - 70);
  }
  function car() {
    if (p.hurt && F % 8 < 3) return;
    const c = carBack(A, S.hero, ARCADE.look), x = sx(p.x), jig = Math.floor(F / 5) % 2;
    P.g.fillStyle = "rgba(43,15,34,.35)";
    P.g.fillRect(X(x - 20), gy - 5, 42, 5);
    put(c, x - 24 + p.tilt, gy - 66 - (S.phase === "door" ? 0 : jig));
  }
  function venue() {
    const y = sy(S.road.door);
    // the forecourt, then the house
    P.g.fillStyle = "#e8b06a";
    P.g.fillRect(0, X(y) - 4, W, 70);
    P.g.fillStyle = "#c98a4a";
    for (let i = 0; i < 6; i++) P.g.fillRect(0, X(y) + 8 + i * 10, W, 1);
    if (y > 20) {
      const h = Math.max(190, X(y));
      put(A.palace(h), -60, y - h);
      put(A.door(S.open), 52, y - 108);
    }
    // a red carpet to the car
    P.g.fillStyle = "#b3123f";
    P.g.fillRect(70, X(y), 40, 66);
    P.g.fillStyle = "#f7c545";
    P.g.fillRect(68, X(y), 2, 66);
    P.g.fillRect(110, X(y), 2, 66);
  }
  function party() {
    const y = sy(S.road.door), won = S.ask <= 0, hop = Math.max(0, 1 - (F - S.danceAt) / 14) * 10;
    if (S.meet > 0) {
      const k = Math.min(1, S.meet / 40), mate = S.hero === "groom" ? "bride" : "groom";
      put(A.person(mate, k < 1 ? "w" + (Math.floor(F / 8) % 4) : "cheer", S.meet > 46), 64 + (k < 1 ? 0 : 1), y - 74 + 24 * k);
    }
    [[8, 0, "friend"], [146, 0, "sister"], [-14, 40, "sister"], [142, 44, "friend"], [30, 64, "friend"], [112, 66, "sister"]].forEach(([x, dy, kind], i) => {
      const b = Math.floor(F / 12 + i) % 2, c = A.person(kind, hop > 2 || won ? (b ? "cheer" : "sway") : b ? "sway" : "stand", true, { i });
      (x > 70 ? flip : put)(c, Math.min(x, 134), y - 70 + dy - hop - (won ? b * 3 : 0));
      if (i === 4) put(A.bouncer("dhol", hop > 3 ? 1 : 0), 8, y + 34);
    });
    // out of the car, on the carpet
    car();
    if (won) put(A.person(S.hero, S.meet > 46 ? "cheer" : "stand", true), 34, y - 74 + 26);
  }
}
function carOver(P) {
  const { S, gy, D } = P;
  if (S.phase === "run") {
    if (!S.p.moves && S.t > 20 && S.t < STEP * 12) P.hint("\u003C TAP SIDES \u003E", gy - 96);
    return;
  }
  const t = S.t;
  if (S.ask > 0 || t - S.paidAt < 20) P.bar("DANCE, BARAATI!", 1 - S.ask, t, "#ff9b1f");
  if (S.ask > 0 && t > 30) P.hint("TAP TO DANCE", gy - 6);
  if (S.meet > 24) P.nameTag(S.hero === "groom" ? D.bride : D.groom, 90, P.sy(S.road.door) - 72);
  const end = (S.mode === "game" ? 150 : 124) - S.meet;
  if (end < 34) P.heartWipe(end / 34, true, [90, P.sy(S.road.door) - 10]);
}

/** The car from the side, with the couple standing in it. 132 × 50. */
const carSideOn = (A, words) =>
  A.memo("sidecar" + words, () => {
    const p = new A.Px(134, 54), R = "#c92442", R2 = "#8d1433", C = "#fff0cf", G = A.GOLD;
    p.part((q) => {
      q.poly([[3, 20], [10, 13], [40, 12], [92, 12], [98, 15], [126, 18], [131, 26], [130, 38], [4, 38]], R).poly([[3, 29], [131, 29], [130, 38], [4, 38]], R2, [R]);
      q.rect(6, 25, 122, 2, C, [R, R2]).rect(6, 27, 122, 1, G, [R, R2]);
      q.poly([[92, 12], [98, 15], [126, 18], [124, 20], [92, 17]], A.lite(R), [R]);
      q.line(66, 14, 66, 36, 1, R2, [R]).rect(70, 21, 5, 1, G);
    });
    p.part((q) => q.poly([[90, 13], [98, 0], [101, 1], [96, 14]], "#8ad0e8"));
    p.part((q) => q.ell(128, 24, 3, 4, "#ffe9a8")).part((q) => q.rect(122, 36, 11, 4, G).rect(1, 36, 11, 4, G));
    for (const x of [26, 106]) p.part((q) => q.ell(x, 41, 11, 11, "#2b2030").ell(x, 41, 7, 7, C).ell(x, 41, 3, 3, G));
    for (let i = 0; i < 20; i++) p.part((q) => q.ell(10 + i * 4.2, 15 + Math.abs(Math.sin((i / 19) * Math.PI * 4)) * 5, 2.2, 2.2, i % 2 ? "#ffc52e" : "#ff8a1f"), "#a8430f");
    return p.canvas();
  });
function carFinale(P, m) {
  const { A, W, H, gy, F, put, flip, strip, D } = P;
  put(A.sky("wedding", W, H, gy), 0, 0);
  strip(A.far("wedding"), F * 0.12, gy - 150);
  strip(A.mid("wedding"), F * 0.5, gy - 130);
  strip(A.near("wedding"), F * 1.2, gy - 33);
  P.g.fillStyle = A.OUT;
  P.g.fillRect(0, gy, W, H - gy);
  P.g.fillStyle = "#4a2f50";
  P.g.fillRect(0, gy + 1, W, H - gy);
  P.g.fillStyle = "#fff0d0";
  P.g.fillRect(0, gy + 1, W, 2);
  for (let x = -((F * 1.2) % 40); x < W; x += 40) P.g.fillRect(X0(x), gy + 9, 22, 2);
  const jig = Math.floor(F / 6) % 2, up = 17 + jig + m.jump * 0.4;
  put(A.person("groom", m.pose, m.joy, { mala: true }), 38, gy - 74 - up);
  flip(A.person("bride", m.pose, m.joy, { mala: true }), 78, gy - 74 - up);
  if (m.heart) put(A.heart(10), 78, gy - 62);
  put(carSideOn(A, ""), 23, gy - 48 - jig);
  // cans tied to the back
  for (let i = 0; i < 3; i++) put(A.coin(1), 2 + i * 8 - (jig ? 1 : 0), gy - 14 + ((i + jig) % 2) * 3);
  // the town, on a sign beside the road
  if (D.town) P.plate(D.town.toUpperCase(), W / 2, gy - 27, "#0b6d66", 96);
}
const X0 = Math.round;
function carScene(A, e, n, W, H) {
  const cv = A.layer(W, H), g = cv.getContext("2d"), gy = H - 16, k = e.place, put = (c, x, y) => g.drawImage(c, Math.round(x), Math.round(y));
  put(A.sky(k, W, H, gy), 0, 0);
  for (const x of [-30, 210]) put(A.far(k), x - n * 17, gy - 132);
  for (const x of [-20, 180]) put(A.mid(k), x - n * 13, gy - 118);
  if (k === "sangeet" || k === "party") put(A.flag(n % 3, 300), -20, 2);
  put(A.near(k), 0, gy - 33);
  put(A.near(k), 160, gy - 33);
  g.fillStyle = A.OUT;
  g.fillRect(0, gy, W, H);
  g.fillStyle = "#5f5468";
  g.fillRect(0, gy + 1, W, H);
  g.fillStyle = "#fff0d0";
  for (let x = 6; x < W; x += 34) g.fillRect(x, gy + 8, 18, 2);
  // the car drives on from event to event
  const x = 6 + (n % 4) * 9;
  put(A.person("groom", n % 2 ? "cheer" : "sway2", true), x + 14, gy - 90);
  put(A.person("bride", n % 2 ? "sway" : "cheer", true), x + 46, gy - 90);
  put(carSideOn(A, ""), x, gy - 47);
  if (n % 2) put(carCow(A), 138, gy - 30);
  else put(A.person(n % 4 ? "sister" : "friend", "sway2", true, { i: n }), 130, gy - 73);
  return cv;
}
