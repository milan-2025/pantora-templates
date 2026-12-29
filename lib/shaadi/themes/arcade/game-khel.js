/*
 * Khel: walk to the wedding. One tap jumps; each arch starts an event's level, and the boxes with a piece of the date
 * wait until they are opened. A swan boat, a mare for the baraat, and shagun to pay at the door.
 */
const KHEL = { G: 0.17, JUMP: 4.2, BOUNCE: 4.75, GAME_V: 1.22, REEL_V: 1.45, HEAD: 58, GIFT: 98 };

function khelRoad(D, mode, base, seed = 7) {
  const reel = mode === "reel", v = reel ? KHEL.REEL_V : KHEL.GAME_V;
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const { stops } = D, n = stops.length;
  // px between arches
  const L = reel ? Math.round(Math.max(3.7, Math.min(4.9, 18.5 / n)) * STEP * v) : Math.round(Math.max(660, Math.min(1080, 4200 / n)));
  const things = [], marks = [], add = (t, x, o = {}) => things.push({ t, x, ...o });
  const jumpAt = (x) => marks.push(x);
  /** Coins along the path a jump will take. */
  const arc = (x, v0, h0, m, every = 0.2) => {
    const T = (2 * v0) / KHEL.G;
    for (let i = 0; i < m; i++) {
      const t = T * (every + ((1 - 2 * every) * i) / Math.max(1, m - 1));
      add("coin", x + v * t, { h: h0 + 34 + v0 * t - (KHEL.G * t * t) / 2 });
    }
  };
  const nazar = (x) => {
    add("nazar", x);
    const half = (v * 2 * KHEL.JUMP) / KHEL.G - 6;
    jumpAt(x - half);
  };
  const bounce = (x, m = 5) => {
    add("bounce", x);
    arc(x - 8, KHEL.BOUNCE, 8, m);
  };
  const row = (x, m, h = 30) => {
    for (let i = 0; i < m; i++) add("coin", x + i * 18, { h });
  };
  const hop = (x, m = 3, h0 = 0) => {
    jumpAt(x);
    arc(x, KHEL.JUMP, h0, m);
  };
  const gift = (x, o) => {
    add("gift", x, { h: KHEL.GIFT, ...o });
    jumpAt(x - 12 * v);
  };
  const levels = stops.map((e, i) => {
    const gx = base + i * L, place = e.place, end = gx + L;
    const mine = piecesFor(D, i);
    const ride = place === "mehendi" ? "boat" : place === "wedding" ? "mare" : "";
    // boxes with a piece of the date come last, right before the next arch
    const giftsFrom = end - (reel ? 118 : 150) - (mine.length - 1) * (reel ? 74 : 110);
    let x = gx + (reel ? 88 : 110);
    add("gate", gx, { i });
    if (ride && giftsFrom - x > 190) {
      const x0 = x + 50, x1 = Math.min(giftsFrom - (reel ? 86 : 130), x0 + (reel ? 210 : 470)), deck = ride === "mare" ? 27 : 7;
      add("ride", x0, { x1, kind: ride, deck });
      for (let q = x0 + 24; q < x1 - 70; q += reel ? 100 : 118) hop(q, 3, deck);
      x = x1 + 80;
    }
    if (place === "sangeet" || place === "party") for (let q = gx + 100, k = 0; q < end - 90; q += 92 + (k % 3) * 13, k++) add("dancer", q, { i: k });
    if (reel) {
      if (!ride) {
        const room = giftsFrom - x;
        if (room > 150) nazar(x + 62), bounce(x + 128);
        else if (room > 40) bounce(x + 8, 3);
      }
    } else {
      let last = "";
      while (giftsFrom - x > 210) {
        const pick = ["nazar", "bounce", "hop", "row", "pair", "box"].filter((k) => k !== last && !(k === "pair" && i === 0))[Math.floor(rnd() * (i === 0 ? 4 : 5))];
        last = pick;
        if (pick === "nazar") nazar(x + 80), (x += 150);
        else if (pick === "bounce") bounce(x + 50, 6), (x += 175);
        else if (pick === "hop") hop(x + 40, 4), (x += 140);
        else if (pick === "row") row(x + 20, 5), (x += 130);
        else if (pick === "pair") nazar(x + 80), nazar(x + 190), (x += 260);
        else gift(x + 60, { coins: 5 }), (x += 150);
      }
    }
    mine.forEach((k, q) => gift(giftsFrom + q * (reel ? 74 : 110), { piece: k, must: true }));
    if (!mine.length) gift(giftsFrom, { coins: 5, heart: true });
    return { x: gx, place, i };
  });
  const door = base + n * L + (reel ? 120 : 200);
  marks.sort((a, b) => a - b);
  things.sort((a, b) => a.x - b.x);
  return { levels, things, marks, door, L, v };
}

const ARCADE = {
  id: "khel",
  css: { bg: "#741a3a" },
  title: [["#f0384a", "#ffb41f", "#22a94a", "#2f86ea"], ["#e83f97", "#22a94a", "#ffb41f", "#f0384a"]],
  // An original tune in D major with a keherwa beat. One mark is an eighth note: midi numbers, "." holds, "-" rests.
  tune: {
    bpm: 138,
    lead: ("74 . 76 78 81 . 83 81|78 . 81 78 76 . 74 .|76 . 78 81 83 . 86 83|81 . . 78 81 . . -|86 . 83 81 83 . 81 78|81 . 78 76 78 . 76 74|71 . 74 76 78 81 78 76|74 . . . 74 - 74 -|" +
      "79 . 79 81 83 . 81 79|78 . 78 79 81 . 78 .|76 . 76 78 79 . 78 76|74 . 76 78 81 . . -|84 . 83 81 83 . 81 79|81 . 78 76 78 . 74 .|71 74 76 78 76 . 73 .|74 . . 81 86 . - -").replace(/\|/g, " ").split(" "),
    bass: "50 50 55 57 50 50 45 50 55 50 52 50 48 50 45 50".split(" ").map(Number),
  },
  play: khelPlay,
  draw: khelWorld,
  over: khelOver,
};

function khelPlay(S, K) {
  const v = K.reel ? KHEL.REEL_V : KHEL.GAME_V;
  let mark = 0, want = false;
  Object.assign(S, { v, road: null, tosses: [], squad: 0 });
  Object.assign(S.p, { vh: 0, air: false, wait: false, moving: true });
  function pay() {
    if (S.ask <= 0 || S.t < (S.nextPay || 0)) return;
    S.nextPay = S.t + 6;
    S.ask = Math.max(0, S.ask - 1 / 8);
    S.coins = S.ask <= 0 ? 0 : Math.max(0, S.coins - Math.max(1, Math.ceil(S.payEach || 1)));
    S.tosses.push({ t: 0 });
    K.sfx("coin");
    if (S.ask <= 0) {
      S.paidAt = S.t;
      K.sfx("cheer");
      K.bits(S.road.door + 6, 60, 26, PETALS, { s: 4, up: 1 });
    }
  }
  function jump(v0) {
    S.p.vh = v0;
    S.p.air = true;
    S.p.moves++;
  }
  const floorAt = (x) => {
    for (const t of S.road ? S.road.things : []) if (t.t === "ride" && x > t.x - (t.kind === "boat" ? 40 : 22) && x < t.x1 + (t.kind === "boat" ? 40 : 22)) return t;
    return null;
  };

  function run() {
    const p = S.p, R = S.road;
    // the autopilot jumps where the road says to
    if (K.auto) {
      while (mark < R.marks.length && p.x >= R.marks[mark]) {
        if (!p.air || p.h - (p.floor || 0) < 2) {
          want = true;
          mark++;
        } else if (p.x > R.marks[mark] + 26) mark++;
        else break;
      }
      if (p.wait && S.n % 40 === 0) want = true;
    }
    const ride = floorAt(p.x), floor = ride ? ride.deck : 0;
    p.ride = ride;
    p.floor = floor;
    if (want && !p.air) {
      jump(KHEL.JUMP);
      K.sfx("jump");
      if (S.level >= 0) K.bits(p.x - 4, p.h + 2, 3, ["#ffffff", "#ffe9b8"], { s: 1.2 });
    }
    // a tap just before landing still counts
    if (want && p.air && !(p.vh < 0 && p.h - floor < 10)) want = false;
    else if (!p.air) want = false;
    // stand under a box until it is opened
    const must = R.things.find((t) => t.t === "gift" && t.must && !t.open);
    p.wait = false;
    let nx = p.x + v;
    if (must && nx >= must.x) {
      nx = must.x;
      p.wait = !p.air;
    }
    p.x = nx;
    p.moving = !p.wait;
    if (p.air) {
      p.vh -= KHEL.G;
      p.h += p.vh;
      if (p.h <= floor && p.vh < 0) {
        p.h = floor;
        p.vh = 0;
        p.air = false;
      }
    } else if (p.h > floor) p.air = true;
    else if (p.h < floor) {
      // step up on to the boat or the mare
      jump(ride.kind === "mare" ? 3.9 : 2.6);
      p.h += 1;
      K.sfx(ride.kind === "mare" ? "neigh" : "splash");
    }

    for (const t of R.things) {
      if (t.x > p.x + 120) break;
      const dx = t.x - p.x;
      if (t.t === "coin" && !t.got && Math.abs(dx) < 15 && t.h > p.h - 4 && t.h < p.h + 68) {
        t.got = true;
        K.coin(t.x, t.h);
      } else if (t.t === "gift" && !t.open && Math.abs(dx) < 17 && p.vh > 0 && p.h + KHEL.HEAD >= t.h && p.h + KHEL.HEAD < t.h + 14) {
        t.open = S.n;
        p.vh = -0.6;
        K.bits(t.x, t.h + 14, 18, PETALS, { s: 3.4, up: 1 });
        if (t.piece != null) K.reveal(t.piece, t.x, t.h + 40);
        else {
          S.coins += t.coins;
          K.say("+" + t.coins, t.x, t.h + 34);
          K.sfx("reveal");
        }
      } else if (t.t === "bounce" && Math.abs(dx) < 17 && p.h < 24 && p.vh <= 0 && !(t.at && S.n - t.at < 20)) {
        t.at = S.n;
        p.h = Math.max(p.h, 16);
        jump(KHEL.BOUNCE);
        K.sfx("dhol");
      } else if (t.t === "nazar" && !t.flat && Math.abs(dx) < 17) {
        if (p.vh < 0 && p.h > 3) {
          t.flat = S.n;
          jump(2.9);
          S.coins += 2;
          K.sfx("stomp");
          K.bits(t.x, 10, 10, ["#8a6ad0", "#fff", "#ffd65c"], { s: 2.6 });
        } else if (!p.hurt && !p.air) {
          t.flat = S.n;
          K.oops(p.x, 40);
        }
      } else if (t.t === "gate" && !t.past && dx <= 0) {
        t.past = true;
        K.level(t.i, t.x, 90);
      }
    }
    if (p.x >= R.door - 66) {
      p.x = R.door - 66;
      if (!p.air) {
        S.payEach = S.coins / 8;
        K.sfx("drums");
        K.arrive();
      }
    }
  }
  function door() {
    const t = S.t;
    if (K.auto && t > 62 && S.ask > 0 && t % 9 === 0) pay();
    // nobody is left standing at the door for ever
    if (!K.auto && t > 60 * 14 && S.ask > 0 && t % 12 === 0) pay();
    if (S.ask > 0) return;
    const a = t - S.paidAt;
    S.squad = Math.min(1, Math.max(0, (a - 22) / 34));
    const was = S.open;
    S.open = Math.min(1, Math.max(0, (a - 48) / 26));
    if (!was && S.open) K.sfx("door");
    S.meet = Math.max(0, a - 72);
    if (S.meet === 14) K.sfx("love");
    if (S.meet > 6 && S.meet % 11 === 0) K.heartUp(S.road.door - 8, 66);
    if (S.meet > (K.auto ? 118 : 150)) K.finish();
  }
  return {
    start() {
      S.road = khelRoad(K.D, S.mode, S.p.x + 200);
      S.total = S.road.things.reduce((a, t) => a + (t.t === "coin" ? 1 : t.coins || 0), 0);
    },
    tap() {
      if (S.phase === "run") want = true;
      else if (S.t > 40) pay();
    },
    step() {
      if (S.phase === "title") S.p.x += v;
      else if (S.phase === "run") run();
      else door();
      for (const c of S.tosses) c.t++;
      S.tosses = S.tosses.filter((c) => c.t < 26);
      S.camX = S.p.x - 58;
      if (S.road) S.camX = Math.min(S.camX, S.road.door - 100);
    },
  };
}

function khelWorld(P) {
  const { A, S, W, H, gy, X, F, put, flip, strip } = P, cam = X(S.camX);
  P.marigold(world, S.p.x - cam, gy - S.p.h - 30);

  function world(k) {
    const R = S.road, night = k === "sangeet" || k === "party";
    put(A.sky(k, W, H, gy), 0, 0);
    if (night) P.beams(k);
    if (!night) P.clouds(k, cam * 0.12);
    strip(A.far(k), cam * 0.22, gy - 150);
    strip(A.mid(k), cam * 0.45, gy - 130);
    if (night) {
      put(A.flag(Math.floor(F / 22) % 3, 300), -(((cam * 0.6) % 60) + 60) % 60, 44);
      put(A.flag(Math.floor(F / 22 + 1) % 3, 300), -(((cam * 0.75 + 30) % 60) + 60) % 60, 62);
      for (let x = Math.floor(cam / 170) * 170; x < cam + W; x += 170) if (!R || x < R.door - 200) put(A.speaker(), x - cam + 20, gy - 82);
    }
    strip(A.near(k), cam, gy - 33);
    if (R && R.door - cam < W + 160) put(A.palace(gy), R.door - 150 - cam, 0), put(A.door(S.open), R.door - 38 - cam, gy - 108);
    if (R) for (const t of R.things) if (t.t === "gate" && t.x - cam < W + 70 && t.x - cam > -70) put(A.gate(...P.gateLook(t.i)).back, t.x - 63 - cam, gy - 177);
    strip(A.ground(k, H - gy), cam, gy);
    if (!R) return people();
    for (const t of R.things) if (t.t === "ride" && t.kind === "boat" && t.x1 - cam > -90 && t.x - cam < W + 90) {
      const a = Math.max(-2, X(t.x - 44 - cam)), b = Math.min(W + 2, X(t.x1 + 44 - cam));
      if (b > a) {
        P.g.save();
        P.g.beginPath();
        P.g.rect(a, gy, b - a, H - gy);
        P.g.clip();
        strip(A.water(H - gy, Math.floor(F / 20) % 2), cam, gy);
        P.g.restore();
        P.g.fillStyle = A.OUT;
        P.g.fillRect(a - 1, gy, 1, H - gy);
        P.g.fillRect(b, gy, 1, H - gy);
        for (let x = Math.floor((t.x - 30) / 41) * 41; x < t.x1 + 30; x += 41) if (x - 17 > t.x - 44 && x + 17 < t.x1 + 44) put(A.lotus(), x - cam - 17, gy - 6 + (((F >> 5) + x) % 2));
      }
    }
    for (const t of R.things) {
      const x = t.x - cam;
      if (t.t === "dancer" && x > -30 && x < W + 30) {
        const b = Math.floor(F / 15 + t.i) % 2;
        put(A.person(t.i % 3 === 2 ? "friend" : "sister", b ? "sway" : "sway2", true, { i: t.i }), x - 26, gy - 74 - b * 2);
      }
      if (x < -60 || x > W + 60) continue;
      if (t.t === "nazar") {
        if (!t.flat) put(A.nazar(Math.floor(F / 14) % 2), x - 13, gy - 25 - Math.abs(Math.sin(F / 12)) * 3);
        else if (F - t.flat < 26) put(A.nazar(0, true), x - 13, gy - 25);
      }
      if (t.t === "bounce") put(A.bouncer(A.PLACES[k].bounce, t.at && F - t.at < 9 ? 1 : 0), x - 22, gy - 32);
      if (t.t === "gift") {
        const b = t.open && F - t.open < 12 ? -Math.sin(((F - t.open) / 12) * Math.PI) * 7 : t.open ? 0 : Math.round(Math.sin(F / 16) * 1.4);
        put(A.gift(t.open ? 1 : 0, t.heart ? 1 : 0), x - 14, gy - t.h - 27 + b);
      }
      if (t.t === "coin" && !t.got) put(A.coin(Math.floor(F / 8) % 4), x - 6, gy - t.h - 7);
    }
    people();
    for (const t of R.things) if (t.t === "gate" && t.x - cam < W + 70 && t.x - cam > -70) put(A.gate(...P.gateLook(t.i)).front, t.x - 63 - cam, gy - 177);
  }
  function people() {
    const p = S.p, x = p.x - cam, R = S.road;
    if (S.phase === "door") return atDoor();
    for (const t of R ? R.things : []) if (t.t === "ride") {
      const bx = Math.max(t.x, Math.min(t.x1, p.x)) - cam, moving = p.x > t.x && p.x < t.x1, own = p.ride === t;
      if (bx < -80 || bx > W + 80) continue;
      if (t.kind === "boat") {
        if (own) hero(x, p);
        put(A.boat(), bx - 46, gy - 47 + (Math.floor(F / 24) % 2));
        if (moving && F % 6 < 3) (P.g.fillStyle = "#d6f6f8"), P.g.fillRect(X(bx - 54 - (F % 12)), gy + 2, 9, 1), P.g.fillRect(X(bx - 48 - (F % 9)), gy + 5, 5, 1);
      } else {
        const f = moving ? Math.floor(F / 9) % 2 : 0;
        if (own) hero(x - 4, p, f);
        put(A.mare(f), bx - 44, gy - 72 - f);
      }
      if (own) return;
    }
    hero(x, p);
  }
  function hero(x, p, lift = 0) {
    if (p.hurt && F % 8 < 3) return;
    const walk = "w" + (Math.floor((F * S.v) / 9) % 4), pose = p.air ? "jump" : p.ride ? "stand" : p.moving ? walk : "stand";
    put(A.person(S.hero, pose, !!p.ride && !p.air), x - 26, gy - 74 - p.h - lift);
  }
  function atDoor() {
    const dx = S.road.door - cam, kinds = S.hero === "groom" ? "sister" : "friend", mate = S.hero === "groom" ? "bride" : "groom", won = S.ask <= 0;
    if (S.meet > 0) {
      const k = Math.min(1, S.meet / 30), y = gy - 74;
      put(A.person(mate, k < 1 ? "w" + (Math.floor(F / 8) % 4) : S.meet > 50 ? "cheer" : "stand", S.meet > 50), dx - 26 + 6 - k * 10, y - (1 - k) * 4);
    }
    [[-12, -1], [14, 1], [38, 1]].forEach(([x, s], i) => {
      const b = Math.floor(F / 11 + i) % 2, pose = won ? (b ? "sway" : "cheer") : i === 0 ? "offer" : b ? "sway2" : "stand", c = A.person(kinds, pose, won, { i }), xx = dx + x + s * S.squad * (s < 0 ? 78 : 54), y = gy - 74 - (won ? b * 4 : 0);
      if (s > 0 || !won) {
        // they face the hero
        flip(c, xx - 26, y);
      } else put(c, xx - 26, y);
    });
    const paying = S.tosses.length > 0;
    put(A.person(S.hero, won && S.meet > 50 ? "cheer" : paying ? "offer" : "stand", won), S.p.x - cam - 26, gy - 74);
    for (const c of S.tosses) {
      const k = c.t / 26, x0 = S.p.x - cam + 14, x1 = dx - 22;
      put(A.coin(Math.floor(c.t / 4) % 4), x0 + (x1 - x0) * k - 6, gy - 34 - Math.sin(k * Math.PI) * 30);
    }
  }
}
function khelOver(P) {
  const { A, S, W, gy, D } = P, p = S.p;
  if (S.phase === "run") {
    if (p.wait) P.hint("TAP TO JUMP", gy - 86, P.sx(p.x) + 26);
    else if (!p.moves && S.t > 20) P.hint("TAP TO JUMP", S.panel ? gy - 96 : gy + 30);
    return;
  }
  const t = S.t, door = P.sx(S.road.door);
  if (S.ask > 0 || t - S.paidAt < 20) P.bar(S.hero === "groom" ? "SHAGUN, JIJU!" : "SHAGUN, BHABHI!", S.ask, t);
  if (S.ask > 0 && t > 26) P.bubble(door - 8, gy - 82, "\u20b9501!");
  if (S.ask > 0 && t > 40) P.hint("TAP TO GIVE", gy - 126);
  if (S.meet > 24) P.nameTag(S.hero === "groom" ? D.bride : D.groom, door, gy - 98);
  const end = (S.mode === "game" ? 150 : 118) - S.meet;
  if (end < 34) P.heartWipe(end / 34, true, [door - 18, gy - 38]);
}
