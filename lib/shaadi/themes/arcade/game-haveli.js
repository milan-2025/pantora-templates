/*
 * Haveli: build the family house, floor by floor. A floor swings on the rope; a tap lets it go. Each event has its
 * own floors, dressed for it, with the family at the windows, and the ones with a gift hold a piece of the date.
 * A floor that misses comes back for another try. When the dome is on, the couple step out on the roof.
 */
const BRICK = { W: 112, H: 52, G: 0.3, SWING: 50 };

/** The floors to build, from the ground up. */
function brickFloors(D, reel) {
  const n = D.stops.length, per = reel ? (n <= 1 ? 4 : n === 2 ? 3 : n <= 4 ? 2 : 1) : n <= 2 ? 5 : n <= 4 ? 4 : n <= 6 ? 3 : 2, out = [];
  D.stops.forEach((e, i) => {
    const mine = piecesFor(D, i), m = Math.max(per, mine.length);
    for (let k = 0; k < m; k++) {
      const q = k - (m - mine.length);
      out.push({ i, place: e.place, sign: k === 0, piece: q >= 0 ? mine[q] : null, v: k });
    }
  });
  out.push({ i: n - 1, place: D.stops[n - 1].place, dome: true, piece: null, v: 0 });
  return out;
}

const ARCADE = {
  id: "haveli",
  css: { bg: "#7a3a2c", red: "#b3261e", deep: "#5c2318", teal: "#1b5f8c", gold: "#f9bf3b" },
  look: { groom: { turban: "#c8322b", coat: "#fbe6c8", stole: "#2454b8" }, bride: { skirt: "#0f7f5f", top: "#13976f", veil: "#e2264d" } },
  title: [["#e2622a", "#f9bf3b", "#1f8f8a", "#c8322b"], ["#1f8f8a", "#c8322b", "#e2622a", "#f9bf3b"]],
  // A courtyard tune in a minor mood, plucked like a sarangi and ghungroo.
  tune: {
    bpm: 126,
    lead: "74 77 79 . 81 79 77 .|79 . 77 74 72 . 74 .|74 77 79 81 84 . 81 79|81 . . . . . 79 77|79 81 82 . 81 79 77 79|77 . 74 72 74 . 77 .|72 74 77 79 77 74 72 70|74 . . . 74 . - -|86 . 84 81 84 . 81 79|81 . 79 77 79 . . .|82 . 81 79 81 . 79 77|79 . 77 74 77 . . .|74 77 79 81 84 86 84 81|79 81 79 77 74 . 72 .|70 72 74 77 79 77 74 72|74 . 81 . 86 . - -".replace(/\|/g, " ").split(" "),
    bass: "50 48 50 57 55 50 48 50 50 53 55 48 50 55 46 50".split(" ").map(Number),
    voice: { lead: "sawtooth", second: "triangle", vol: 0.05, beat: 0.9, drums: "DkttDktk" },
  },
  text: {
    play: { en: "Build the haveli", hi: "हवेली बनाएँ" },
    pick: { en: "Whose side are you building for?", hi: "किसकी तरफ़ से बनाएँगे?" },
    score: { en: "The haveli is ready, with # coins of shagun!", hi: "हवेली तैयार है, साथ में # सिक्के शगुन!" },
    tellMsg: { en: "I built the wedding haveli for @ and earned # coins of shagun!", hi: "मैंने @ की शादी की हवेली बनाई और # सिक्के शगुन जीते!" },
    level: { en: "Floor", hi: "मंज़िल" },
    final: { en: "The grand floor", hi: "मुख्य मंज़िल" },
    bonus: { en: "One more floor", hi: "एक और मंज़िल" },
    closing: { en: "The lamps are lit and every window is waiting for you. Come home to our wedding!", hi: "दीये जल चुके हैं और हर झरोखा आपकी राह देख रहा है।" },
  },
  play: brickPlay,
  draw: brickDraw,
  over: brickOver,
  tile(A) {
    // the wall of the house, with small lamp niches
    const p = new A.Px(48, 64);
    p.rect(0, 0, 48, 64, "#7a3a2c");
    for (let i = 0; i < 70; i++) p.set((i * 29) % 48, (i * 41) % 64, i % 2 ? "#6f3327" : "#874536");
    for (const [x, y] of [[8, 8], [32, 40]]) p.rect(x, y + 4, 8, 9, "#5c2318").ell(x + 4, y + 4, 4, 4, "#5c2318").rect(x + 2, y + 10, 4, 2, "#a8431f").rect(x + 3, y + 6, 2, 4, "#f9bf3b").rect(x - 1, y + 13, 10, 1, "#995440");
    return p.canvas();
  },
  finale: { roof: 92, draw: brickFinale, big: 50 },
  scene: brickScene,
};

function brickPlay(S, K) {
  const p = S.p, list = brickFloors(K.D, K.reel);
  // up: floors in place ({ ...floor, x }); now: the one on the rope or falling
  Object.assign(S, { up: [], now: null, list, next: 0, streak: 0 });
  let angle = 0, count = 0, misses = 0;
  const top = () => S.up.length * BRICK.H;
  function hang() {
    const f = list[S.next];
    S.now = { ...f, x: 90, h: top() + 100, vh: 0, state: "swing", at: S.n, side: S.next % 2 ? 1 : -1 };
    angle = 0;
    count = 0;
    // an event starts with its first floor
    if (f.sign) K.level(f.i, 90, top() + 80);
  }
  function drop() {
    if (!S.now || S.now.state !== "swing" || S.n - S.now.at < 14) return;
    S.now.state = "fall";
    S.now.vh = 0;
    p.moves++;
    K.sfx("jump");
  }
  function land(f) {
    const under = S.up.length ? S.up[S.up.length - 1].x : 90, off = f.x - under;
    if (Math.abs(off) > 46) {
      // it slips off the side: the rope brings it back
      f.state = "miss";
      f.vh = 2.2;
      f.push = Math.sign(off);
      S.streak = 0;
      misses++; // and swings it a little less each time, so everybody gets there
      K.oops(f.x, top() + 10);
      return;
    }
    misses = 0;
    const perfect = Math.abs(off) < 7, h = top();
    // the masons straighten it a little, so the house never leans far
    f.x = Math.max(78, Math.min(102, under + (perfect ? 0 : off * 0.34)));
    f.h = h;
    f.landed = S.n;
    f.state = "up";
    S.up.push(f);
    S.now = null;
    S.next++;
    S.shake = 6;
    K.sfx("place");
    K.bits(f.x - 40, h + 3, 6, ["#fff1d8", "#e8c49a"], { s: 2 });
    K.bits(f.x + 40, h + 3, 6, ["#fff1d8", "#e8c49a"], { s: 2 });
    if (perfect) {
      S.streak++;
      S.coins += 5 + Math.min(5, S.streak);
      K.sfx("perfect");
      K.say("PERFECT!", 90, h + BRICK.H + 12);
      K.bits(f.x, h + 30, 14, PETALS, { s: 3.4, up: 1 });
    } else {
      S.streak = 0;
      S.coins += 3;
      K.say(Math.abs(off) < 20 ? "SHABASH!" : "+3", 90, h + BRICK.H + 12);
    }
    if (f.piece != null) K.reveal(f.piece, f.x, h + 40);
    if (S.next >= list.length) {
      K.sfx("cheer");
      K.arrive();
    }
  }
  function build() {
    if (!S.now) {
      if (++count > (K.reel ? 16 : 26)) hang();
      return;
    }
    const f = S.now;
    if (f.state === "swing") {
      angle += K.reel ? 0.062 : Math.min(0.05, 0.03 + S.next * 0.0012);
      f.x = 90 + Math.sin(angle) * BRICK.SWING * Math.pow(0.82, misses) * f.side;
      f.h += (top() + 72 - f.h) * 0.12;
      const age = S.n - f.at, off = f.x - (S.up.length ? S.up[S.up.length - 1].x : 90);
      // the autopilot lets go as the floor crosses the middle: dead centre, or a hair late
      const late = [0, 5, 1, 9, 2, 0, 7][S.next % 7];
      if (K.auto && age > (K.reel ? 34 : 60) && Math.abs(off) <= 3.4 + late) drop();
    } else if (f.state === "fall") {
      f.vh -= BRICK.G;
      f.h += f.vh;
      if (f.h <= top()) land(f);
    } else {
      f.vh -= BRICK.G;
      f.h += f.vh;
      f.x += f.push * 1.7;
      if (f.h < S.camY - 90 || f.h < top() - 150) hang();
    }
  }
  return {
    start() {
      S.p.x = 90;
      hang();
    },
    tap() {
      if (S.phase === "run") drop();
    },
    step() {
      if (S.phase === "title") p.x += 0.4;
      else if (S.phase === "run") build();
      else {
        const t = S.t, h = top();
        S.meet = Math.max(0, t - 40);
        if (t === 40) K.sfx("love");
        if (t > 44 && t % 11 === 0) K.heartUp(90, h + 30);
        if (t % 26 === 4 && t < 130) {
          K.sfx("boom");
          K.bits(40 + K.rnd() * 100, h + 60 + K.rnd() * 30, 24, ["#ffd65c", "#ff6fb0", "#8ae0f0", "#fff6cf"], { s: 4, g: 0.05 });
        }
        if (t === (K.auto ? 156 : 180)) K.finish();
      }
      const want = Math.max(0, top() - (S.phase === "door" ? 96 : 44));
      S.camY += (want - S.camY) * 0.06;
      // the scene behind turns slowly as the day goes on
      if (S.phase !== "title") p.x += 0.1;
    },
  };
}

/* ------------------------------ pictures ------------------------------ */
/** One floor of the house in an event's colours, with the family at its windows. 128 × 70: 8 px spare each side, 14 above. */
const brickFloor = (A, f, D) =>
  A.memo(`floor|${f.place}|${f.sign ? D.stops[f.i].name : ""}|${f.i}|${f.v}|${f.piece}|${f.open ? 1 : 0}`, () => {
    const e = D.stops[f.i], p = new A.Px(128, 70), X = 8, Y = 14, W = BRICK.W, H = BRICK.H, k = f.place, gate = e.colour || A.PLACES[k].gate;
    const wall = { haldi: "#f7c14e", mehendi: "#7cc47a", sangeet: "#a04ab8", party: "#3a8fa8", sacred: "#f0a06a", wedding: "#e8707a" }[k], w2 = A.dark(wall, 0.24), w3 = A.lite(wall, 0.5), night = k === "sangeet" || k === "party";
    p.part((q) => {
      q.rect(X, Y, W, H, wall).rect(X + W - 9, Y, 9, H, w2).rect(X, Y, 3, H, w3);
      if (k === "mehendi") for (let i = 0; i < 40; i++) q.set(X + 5 + ((i * 17) % (W - 16)), Y + 6 + ((i * 11) % (H - 10)), w3);
      else for (let y = Y + 10; y < Y + H; y += 9) for (let x = X + 4 + ((y / 9) % 2) * 6; x < X + W - 12; x += 13) q.rect(x, y, 6, 1, w2, [wall]);
      q.rect(X - 3, Y + H - 6, W + 6, 6, "#fff0d6").rect(X - 3, Y + H - 2, W + 6, 2, "#d9b98a");
    });
    p.part((q) => {
      q.rect(X - 6, Y - 2, W + 12, 6, gate).rect(X - 6, Y - 2, W + 12, 1, A.lite(gate, 0.5));
      for (let x = X - 6; x < X + W + 2; x += 8) q.ell(x + 4, Y + 4, 4, 4, gate);
    });
    // cusped windows with someone in each
    const spots = [20, 56, 92], cv0 = [];
    for (const cx of spots) {
      p.part((q) => q.rect(X + cx - 14, Y + 18, 28, 28, "#fff0d6").ell(X + cx, Y + 19, 14, 10, "#fff0d6"));
      const lit = night || k === "wedding" ? "#ffd883" : "#7a2f5c";
      p.rect(X + cx - 11, Y + 20, 22, 24, lit).ell(X + cx, Y + 20, 11, 8, lit);
      cv0.push(cx);
    }
    const cv = p.canvas(), g = cv.getContext("2d");
    cv0.forEach((cx, j) => {
      const kinds = ["sister", "friend", "sister", "friend"], who = kinds[(j + f.v + f.i) % 4], c = A.person(who, "stand", (j + f.v) % 2 === 0, { i: j + f.i + f.v });
      g.save();
      g.beginPath();
      g.rect(X + cx - 11, Y + 12, 22, 32);
      g.clip();
      if ((j + f.v) % 2) g.drawImage(c, X + cx - 27, Y - 7);
      else g.translate(X + cx + 27, Y - 7), g.scale(-1, 1), g.drawImage(c, 0, 0);
      g.restore();
    });
    // rails, marigolds and what the event brings
    const o = new A.Px(128, 70);
    for (const cx of cv0) o.part((q) => q.rect(X + cx - 15, Y + 40, 30, 7, A.lite(gate, 0.1)).rect(X + cx - 15, Y + 40, 30, 1, A.GOLD).rect(X + cx - 12, Y + 43, 24, 1, A.dark(gate, 0.3)));
    if (k === "sangeet" || k === "party") for (let i = 0; i < 14; i++) o.part((q) => q.rect(X + 2 + i * 8, Y + 10 + (i % 2) * 2, 3, 4, ["#ffd65c", "#ff6fb0", "#6fe0e0", "#fff6cf"][i % 4]));
    else for (let i = 0; i < 27; i++) o.part((q) => q.ell(X + 2 + i * 4.1, Y + 9 + Math.abs(Math.sin((i / 26) * Math.PI * 4)) * 6, 2.1, 2.1, k === "mehendi" ? (i % 2 ? "#ffffff" : "#ff86b8") : i % 2 ? "#ffc52e" : "#ff8a1f"), "#8f3f10");
    if (k === "sacred") for (const x of [38, 74]) o.part((q) => q.rect(X + x, Y + 14, 1, 9, A.GOLD).ell(X + x + 0.5, Y + 26, 4, 5, A.GOLD).rect(X + x, Y + 31, 1, 2, "#8a5a10"));
    if (k === "haldi") for (const x of [38, 74]) o.part((q) => q.ell(X + x, Y + 42, 6, 4, "#c9861f").rect(X + x - 6, Y + 38, 12, 2, A.GOLD).ell(X + x, Y + 37, 4, 2, "#ff9b1f"));
    if (k === "wedding") for (const x of [38, 74]) o.part((q) => q.rect(X + x - 1, Y + 30, 3, 14, A.GOLD).poly([[X + x - 2, Y + 29], [X + x + 0.5, Y + 20], [X + x + 3, Y + 29]], "#ff9b1f"));
    g.drawImage(o.canvas(), 0, 0);
    if (f.sign) {
      const w = signWords(A, e.name, 104), bw = Math.max(56, w.width + 10);
      g.drawImage(A.box(bw, 18, "#6d1035"), Math.round(64 - bw / 2), 1);
      g.drawImage(w, Math.round(64 - w.width / 2), 4);
    }
    if (f.piece != null) g.drawImage(A.gift(f.open ? 1 : 0, 0), 50, Y + 20);
    return cv;
  });
/** The dome that finishes it. 128 × 84, sits on its bottom edge. */
const brickDome = (A) =>
  A.memo("dome", () => {
    const p = new A.Px(128, 84), c = "#fff0d6", c2 = "#e0b894";
    p.part((q) => q.rect(6, 72, 116, 12, "#e8707a").rect(6, 72, 116, 2, "#ffd0c8").rect(6, 81, 116, 3, "#a83a4c"));
    for (const x of [20, 108]) {
      p.part((q) => q.rect(x - 10, 54, 3, 20, c).rect(x + 7, 54, 3, 20, c).rect(x - 12, 51, 24, 4, A.GOLD).ell(x, 49, 11, 9, c).ell(x + 3, 50, 8, 7, c2, [c]).ell(x - 1, 48, 9, 8, c, [c2]).rect(x - 0.5, 35, 1, 6, A.GOLD));
    }
    p.part((q) => q.rect(38, 58, 52, 16, "#f0a07e").rect(36, 55, 56, 4, A.GOLD));
    p.part((q) => {
      q.ell(64, 40, 24, 18, c).poly([[44, 32], [84, 32], [64, 10]], c).ell(71, 42, 17, 15, c2, [c]).ell(60, 38, 21, 17, c, [c2]).rect(63, 2, 2, 10, A.GOLD).ell(64, 8, 3, 3, A.GOLD);
    });
    for (let i = 0; i < 13; i++) p.part((q) => q.ell(40 + i * 4, 60 + Math.abs(Math.sin((i / 12) * Math.PI * 2)) * 5, 2.2, 2.2, i % 2 ? "#ffc52e" : "#ff8a1f"), "#8f3f10");
    return p.canvas();
  });

function brickDraw(P) {
  const { A, S, W, H, gy, X, F, put, flip, strip, sy } = P, p = S.p, D = S.D, cam = X(S.camY), jolt = S.shake ? ((S.shake % 2) * 2 - 1) : 0;
  P.marigold(world, 90, gy - 130);

  function world(k) {
    const night = k === "sangeet" || k === "party";
    put(A.sky(k, W, H, gy), 0, 0);
    if (night) P.beams(k);
    // the town sinks away as the house goes up
    strip(A.far(k), p.x * 0.3, gy - 150 + cam * 0.22);
    P.clouds(k, p.x * 0.8, gy * 0.16 + ((cam * 0.12) % 60), 4);
    if (cam < 260) strip(A.mid(k), p.x * 0.05, gy - 130 + cam * 0.6);
    if (night) put(A.flag(Math.floor(F / 22) % 3, 300), -40, 44);
    if (cam < H) {
      strip(A.near(k), 0, gy - 33 + cam);
      strip(A.ground(k, Math.max(8, H - gy)), 0, gy + cam);
      if (cam > 0) {
        P.g.fillStyle = A.PLACES[k].ground[2];
        P.g.fillRect(0, H - 0, W, 1);
      }
    }
    if (S.phase === "title") return plot();
    if (cam < 80) builders();
    house();
    rope();
  }
  function plot() {
    // before the first floor: the two of them, with the plan
    put(A.person("groom", Math.floor(F / 30) % 2 ? "offer" : "stand", true), 34, gy - 74);
    flip(A.person("bride", Math.floor(F / 30) % 2 ? "stand" : "cheer", true), 94, gy - 74);
    put(A.heart(12), 84, gy - 60 + Math.round(Math.sin(F / 12)));
  }
  function builders() {
    const b = Math.floor(F / 16) % 2;
    put(A.person("friend", b ? "sway" : "stand", true, { i: 1 }), -16, gy - 74 + cam);
    flip(A.person("sister", b ? "stand" : "sway", true, { i: 2 }), 144, gy - 74 + cam);
  }
  function house() {
    S.up.forEach((f, i) => {
      const y = sy(i * BRICK.H);
      if (y < -20 || y > H + 90) return;
      const squash = F - f.landed < 6 ? 1 : 0;
      if (f.dome) return roof(f, y);
      put(brickFloor(A, { ...f, open: f.piece != null }, D), f.x - 64 + (i === S.up.length - 1 ? jolt : 0), y - 66 + squash);
    });
  }
  function roof(f, y) {
    // the couple step out in front of the dome
    put(brickDome(A), f.x - 64, y - 84);
    if (S.phase !== "door" || S.t < 24) return;
    const k = Math.min(1, (S.t - 24) / 20), up = 60 * k, pose = S.t > 60 ? "cheer" : "stand", hop = S.t > 60 ? Math.abs(Math.sin(F / 8)) * 3 : 0;
    P.g.save();
    P.g.beginPath();
    P.g.rect(0, 0, W, X(y) - 11);
    P.g.clip();
    put(A.person("groom", pose, true, { mala: true }), 40, y - 24 - up + 8 - hop);
    flip(A.person("bride", pose, true, { mala: true }), 88, y - 24 - up + 8 - hop);
    P.g.restore();
  }
  function rope() {
    const f = S.now;
    if (!f) return;
    const y = sy(f.h), h = f.dome ? 84 : 66;
    if (f.state === "swing") {
      // a marigold rope from a pole above
      const x0 = 90, y0 = Math.min(y - 100, 0), x1 = f.x, y1 = y - h - 10;
      for (let i = 0, m = Math.ceil((y1 - y0) / 7); i <= m; i++) {
        const k = i / m, x = x0 + (x1 - x0) * k * k;
        P.g.fillStyle = i % 2 ? "#ffc52e" : "#ff8a1f";
        P.g.fillRect(X(x) - 2, X(y0 + (y1 - y0) * k), 4, 4);
        P.g.fillStyle = "#fff1a8";
        P.g.fillRect(X(x) - 1, X(y0 + (y1 - y0) * k), 1, 1);
      }
      P.g.fillStyle = A.OUT;
      for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) P.g.fillRect(X(x1 + s * i * 3.4), X(y1 + i * 0.9), 3, 1);
      P.g.fillStyle = A.GOLD;
      P.g.fillRect(X(x1) - 4, X(y1) - 3, 8, 5);
    }
    if (f.dome) put(brickDome(A), f.x - 64, y - 84);
    else put(brickFloor(A, f, D), f.x - 64, y - 66);
    // where it will land
    if (f.state === "swing" && S.mode === "game") {
      const g0 = sy(S.up.length * BRICK.H);
      P.g.fillStyle = Math.abs(f.x - (S.up.length ? S.up[S.up.length - 1].x : 90)) < 7 ? "#ffe27a" : "rgba(255,246,223,.55)";
      for (let q = y + 4; q < g0 - 4; q += 6) P.g.fillRect(X(f.x), X(q), 1, 3);
    }
  }
}
function brickOver(P) {
  const { S, gy, W } = P;
  if (S.phase === "run") {
    if (S.p.moves < 3 && S.t > 40 && S.now && S.now.state === "swing") P.hint("TAP TO DROP", gy - 6);
    return;
  }
  const end = (S.mode === "game" ? 180 : 156) - S.t;
  if (end < 34) P.heartWipe(end / 34, true, [W / 2, P.sy((S.up.length - 1) * BRICK.H) - 50]);
}

/** The couple on the roof of the finished house, at night. */
function brickFinale(P, m) {
  const { A, W, H, gy, F, put, D } = P;
  put(A.mandap(W, H, gy), 0, 0);
  // the front of the house below the roof line
  const front = A.memo(`front${H - gy}`, () => {
    const h = H - gy, p = new A.Px(W, h + 6), c = "#d9705c";
    p.rect(0, 0, W, h + 6, c).rect(0, 0, W, 1, A.OUT).rect(0, 1, W, 5, "#fff0d6").rect(0, 5, W, 1, "#d9b98a");
    for (let x = 0; x < W; x += 10) p.ell(x + 5, 8, 5, 5, "#c8322b").rect(x, 6, 10, 2, "#c8322b");
    for (let i = 0; i < 46; i++) p.ell(i * 4, 13 + Math.abs(Math.sin((i / 45) * Math.PI * 6)) * 6, 2.2, 2.2, i % 2 ? "#ffc52e" : "#ff8a1f");
    for (let y = 26; y < h; y += 44) for (let x = 6; x < W; x += 44) p.part((q) => q.rect(x, y + 8, 34, 30, "#fff0d6").ell(x + 17, y + 9, 17, 11, "#fff0d6")).part((q) => q.rect(x + 4, y + 10, 26, 28, "#ffd883").ell(x + 17, y + 10, 13, 8, "#ffd883"), null);
    return p.canvas();
  });
  // pavilions left and right, with lamps strung between them
  const chhatri = A.memo("chhatri2", () => {
    const p = new A.Px(46, 104), c = "#fff0d6", c2 = "#e0b894";
    p.part((q) => q.rect(6, 46, 5, 56, c).rect(35, 46, 5, 56, c2).rect(3, 98, 40, 6, A.GOLD));
    p.part((q) => q.rect(1, 40, 44, 6, "#c8322b").rect(1, 40, 44, 1, "#ff8a7a"));
    p.part((q) => q.ell(23, 30, 18, 13, c).poly([[8, 24], [38, 24], [23, 8]], c).ell(28, 31, 13, 11, c2, [c]).ell(20, 28, 16, 12, c, [c2]).rect(22, 1, 2, 9, A.GOLD));
    for (let i = 0; i < 9; i++) p.part((q) => q.ell(8 + i * 3.8, 49 + Math.sin((i / 8) * Math.PI) * 7, 2, 2, i % 2 ? "#ffc52e" : "#ff8a1f"), "#8f3f10");
    p.part((q) => q.rect(22, 47, 1, 14, A.GOLD).ell(22.5, 66, 5, 6, "#ffd06a").ell(21, 65, 2, 3, "#fff6cf"));
    return p.canvas();
  });
  put(chhatri, -10, gy - 103);
  P.flip(chhatri, 144, gy - 103);
  for (let i = 0; i <= 16; i++) {
    const x = 32 + i * 7.2, y = gy - 66 + Math.sin((i / 16) * Math.PI) * 16 - 24;
    P.g.fillStyle = A.OUT;
    P.g.fillRect(X1(x), X1(y) - 1, 4, 4);
    P.g.fillStyle = (i + Math.floor(F / 14)) % 3 ? ["#ffd65c", "#ff9ec2", "#8ae0f0"][i % 3] : "#fff6cf";
    P.g.fillRect(X1(x) + 1, X1(y), 2, 2);
  }
  put(front, 0, gy);
  khelCouple(P, m);
  if (D.town) P.plate(D.town.toUpperCase(), W / 2, gy - 6, "#1b5f8c", 120);
}
const X1 = Math.round;
function brickScene(A, e, n, W, H) {
  const cv = A.layer(W, H), g = cv.getContext("2d"), gy = H - 10, k = e.place, put = (c, x, y) => g.drawImage(c, Math.round(x), Math.round(y));
  put(A.sky(k, W, H, gy), 0, 0);
  for (const x of [-30, 210]) put(A.far(k), x - n * 17, gy - 128);
  for (let x = 0; x < W; x += 48) put(A.ground(k, 12), x, gy);
  put(A.near(k), 0, gy - 33);
  put(A.near(k), 160, gy - 33);
  const D = { stops: [{ ...e, name: "" }] }, f = { place: k, i: 0, sign: false, piece: null };
  put(brickFloor(A, { ...f, v: n + 1 }, D), 26, gy - 66 - BRICK.H + 14);
  put(brickFloor(A, { ...f, v: n }, D), 26, gy - 66);
  put(A.person(n % 2 ? "bride" : "groom", "sway2", true), -10, gy - 74);
  put(A.person(n % 2 ? "groom" : "bride", "cheer", true), 138, gy - 74);
  return cv;
}
