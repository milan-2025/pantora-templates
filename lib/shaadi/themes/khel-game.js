/*
 * Khel, part 2 of 3: the game, the reel and their sound.
 * The reel is the same world played by itself: khelSim({ mode: "reel" }) jumps at the marks the level builder leaves,
 * on a fixed 60-steps-a-second clock, so every reel of an invite comes out the same.
 * khelSim has no drawing in it (tests run it without a browser); khelDraw paints it with the art from khel-art.js.
 */
const KHEL = { STEP: 60, G: 0.17, JUMP: 4.2, BOUNCE: 4.75, GAME_V: 1.22, REEL_V: 1.45, HEAD: 58, GIFT: 98 };

/** The road: an arch for each event, things to jump at, and the pieces of the date hidden in gift boxes. */
function khelRoad(D, mode, base, seed = 7) {
  const reel = mode === "reel", v = reel ? KHEL.REEL_V : KHEL.GAME_V;
  let r = seed;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const { stops } = D, n = stops.length, pieces = D.pieces;
  // px between arches
  const L = reel ? Math.round(Math.max(3.7, Math.min(4.9, 18.5 / n)) * KHEL.STEP * v) : Math.round(Math.max(660, Math.min(1080, 4200 / n)));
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
    const mine = pieces.map((p, k) => k).filter((k) => Math.floor((k * n) / pieces.length) === i);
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

/**
 * One run through the invite.
 * o: { mode: "game" | "reel" | "title" | "final", hero: "groom" | "bride", D, on(name, data), auto }
 * D: { bride, groom, town, pieces: ["12", "DEC", "2027"], stops: [{ name, place, day, time, venue, colour }], pages: [...] }
 */
function khelSim(o) {
  const { D, mode = "game", hero = "groom" } = o, auto = mode === "reel" || !!o.auto, on = o.on || (() => {});
  const v = mode === "reel" ? KHEL.REEL_V : KHEL.GAME_V;
  const S = {
    D, mode, hero, v, n: 0, phase: mode === "final" ? "final" : "title", t: 0,
    p: { x: 0, h: 0, vh: 0, air: false, wait: false, hurt: 0, jumps: 0 },
    coins: 0, total: 0, found: D.pieces.map(() => false), foundAt: D.pieces.map(() => -999),
    level: 0, place: D.stops[0].place, prev: null, wipe: 0, panel: null, panelAt: 0, cam: -58,
    road: null, bits: [], pops: [], tosses: [], ask: 1, squad: 0, open: 0, meet: 0, done: false, sounds: [], shake: 0,
  };
  let r = 99, mark = 0, want = false;
  const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const sfx = (name) => {
    S.sounds.push({ t: S.n / KHEL.STEP, name });
    on("sfx", name);
  };
  const bits = (x, h, m, colours, o2 = {}) => {
    for (let i = 0; i < m; i++) S.bits.push({ x, h, vx: (rnd() - 0.5) * (o2.s || 3), vh: rnd() * (o2.s || 3) + (o2.up || 0.4), life: 26 + rnd() * 26, c: colours[i % colours.length], z: rnd() < 0.4 ? 2 : 1, scr: !!o2.scr, g: o2.g === undefined ? 0.09 : o2.g });
  };
  const PETALS = ["#ffc52e", "#ff8a1f", "#ff6fa8", "#fff1c4"];

  S.start = () => {
    if (S.phase !== "title" || mode === "title") return;
    S.phase = "run";
    S.t = 0;
    S.road = khelRoad(D, mode, S.p.x + 200);
    S.total = S.road.things.reduce((a, t) => a + (t.t === "coin" ? 1 : t.coins || 0), 0);
    if (mode === "reel") S.coins = 0;
    sfx("start");
  };
  /** A tap, or the space bar. */
  S.tap = () => {
    if (S.phase === "title") return S.start();
    if (S.phase === "run") want = true;
    if (S.phase === "door" && S.t > 40) pay();
  };
  function pay() {
    if (S.ask <= 0 || S.t < (S.nextPay || 0)) return;
    S.nextPay = S.t + 6;
    S.ask = Math.max(0, S.ask - 1 / 8);
    S.coins = S.ask <= 0 ? 0 : Math.max(0, S.coins - Math.max(1, Math.ceil(S.payEach || 1)));
    S.tosses.push({ t: 0 });
    sfx("coin");
    if (S.ask <= 0) {
      S.paidAt = S.t;
      sfx("cheer");
      bits(S.road.door + 6, 60, 26, PETALS, { s: 4, up: 1 });
    }
  }
  function jump(v0) {
    S.p.vh = v0;
    S.p.air = true;
    S.p.jumps++;
  }
  const floorAt = (x) => {
    for (const t of S.road ? S.road.things : []) if (t.t === "ride" && x > t.x - (t.kind === "boat" ? 40 : 22) && x < t.x1 + (t.kind === "boat" ? 40 : 22)) return t;
    return null;
  };

  function run() {
    const p = S.p, R = S.road;
    // the autopilot jumps where the road says to
    if (auto) {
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
      sfx("jump");
      if (S.level >= 0) bits(p.x - 4, p.h + 2, 3, ["#ffffff", "#ffe9b8"], { s: 1.2 });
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
      sfx(ride.kind === "mare" ? "neigh" : "splash");
    }
    if (p.hurt) p.hurt--;

    for (const t of R.things) {
      if (t.x > p.x + 120) break;
      const dx = t.x - p.x;
      if (t.t === "coin" && !t.got && Math.abs(dx) < 15 && t.h > p.h - 4 && t.h < p.h + 68) {
        t.got = true;
        S.coins++;
        sfx("coin");
        bits(t.x, t.h, 4, ["#ffe27a", "#fff6cf"], { s: 1.6 });
      } else if (t.t === "gift" && !t.open && Math.abs(dx) < 17 && p.vh > 0 && p.h + KHEL.HEAD >= t.h && p.h + KHEL.HEAD < t.h + 14) {
        t.open = S.n;
        p.vh = -0.6;
        bits(t.x, t.h + 14, 18, PETALS, { s: 3.4, up: 1 });
        if (t.piece != null) {
          S.found[t.piece] = true;
          S.foundAt[t.piece] = S.n;
          S.pops.push({ n: S.n, text: D.pieces[t.piece], x: t.x, h: t.h + 40, slot: t.piece });
          sfx("reveal");
          on("piece", t.piece);
        } else {
          S.coins += t.coins;
          S.pops.push({ n: S.n, text: "+" + t.coins, x: t.x, h: t.h + 34, slot: -1 });
          sfx("reveal");
        }
      } else if (t.t === "bounce" && Math.abs(dx) < 17 && p.h < 24 && p.vh <= 0 && !(t.at && S.n - t.at < 20)) {
        t.at = S.n;
        p.h = Math.max(p.h, 16);
        jump(KHEL.BOUNCE);
        sfx("dhol");
      } else if (t.t === "nazar" && !t.flat && Math.abs(dx) < 17) {
        if (p.vh < 0 && p.h > 3) {
          t.flat = S.n;
          jump(2.9);
          S.coins += 2;
          sfx("stomp");
          bits(t.x, 10, 10, ["#8a6ad0", "#fff", "#ffd65c"], { s: 2.6 });
        } else if (!p.hurt && !p.air) {
          p.hurt = 80;
          t.flat = S.n;
          const lost = Math.min(3, S.coins);
          S.coins -= lost;
          S.shake = 10;
          sfx("oops");
          bits(p.x, 40, lost * 3, ["#ffd65c", "#f7c545"], { s: 3.6, up: 1 });
        }
      } else if (t.t === "gate" && !t.past && dx <= 0) {
        t.past = true;
        S.level = t.i;
        S.panel = D.stops[t.i];
        S.panelAt = S.n;
        sfx("gate");
        on("level", t.i);
        bits(t.x, 90, 20, PETALS, { s: 3, up: 0.2 });
        if (S.place !== D.stops[t.i].place) {
          S.prev = S.place;
          S.place = D.stops[t.i].place;
          S.wipe = 1;
        }
      }
    }
    if (p.x >= R.door - 66) {
      p.x = R.door - 66;
      if (!p.air) {
        S.phase = "door";
        S.t = 0;
        S.payEach = S.coins / 8;
        sfx("drums");
        on("door");
      }
    }
  }

  function door() {
    const t = S.t;
    if (auto && t > 62 && S.ask > 0 && t % 9 === 0) pay();
    // nobody is left standing at the door for ever
    if (!auto && t > 60 * 14 && S.ask > 0 && t % 12 === 0) pay();
    if (S.ask > 0) return;
    const a = t - S.paidAt;
    S.squad = Math.min(1, Math.max(0, (a - 22) / 34));
    const was = S.open;
    S.open = Math.min(1, Math.max(0, (a - 48) / 26));
    if (!was && S.open) sfx("door");
    S.meet = Math.max(0, a - 72);
    if (S.meet === 14) sfx("love");
    if (S.meet > 6 && S.meet % 11 === 0) S.bits.push({ x: S.road.door - 8 + (rnd() - 0.5) * 30, h: 66, vx: (rnd() - 0.5) * 0.5, vh: 0.7, life: 50, c: "heart", z: 1, g: 0 });
    if (S.meet > (auto ? 118 : 150)) {
      S.phase = "final";
      S.t = 0;
      S.bits = [];
      S.pops = [];
      S.found = S.found.map(() => true);
      sfx("win");
      on("final");
    }
  }

  function final() {
    const t = S.t;
    if (t === 24 || t === 46 || t === 70) sfx("drop");
    if (t > 80 && t % 54 === 0 && S.bits.length < 260) {
      const x = 24 + rnd() * 132, h = 150 + rnd() * 56, c = [["#ffd65c", "#fff6cf"], ["#ff6fb0", "#ffd0e6"], ["#3ad6c4", "#d6fff8"], ["#ff9b1f", "#ffe08a"]][Math.floor(rnd() * 4)];
      for (let i = 0; i < 34; i++) {
        const a = (i / 34) * Math.PI * 2, s = 0.9 + (i % 3) * 0.45;
        S.bits.push({ x, h, vx: Math.cos(a) * s, vh: Math.sin(a) * s + 0.4, life: 34 + (i % 5) * 5, c: c[i % 2], z: i % 4 ? 1 : 2, scr: true, g: 0.03 });
      }
      if (t < 60 * 30) sfx("boom");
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
    if (S.wipe) {
      S.wipe++;
      if (S.wipe > 46) {
        S.wipe = 0;
        S.prev = null;
      }
    }
    if (S.phase === "title") {
      S.p.x += v;
      S.p.moving = true;
      if (mode === "reel" && S.t === 128) S.start();
    } else if (S.phase === "run") run();
    else if (S.phase === "door") door();
    else final();
    for (const b of S.bits) {
      b.x += b.vx;
      b.h += b.vh;
      b.vh -= b.g;
      b.life--;
    }
    if (S.bits.length) S.bits = S.bits.filter((b) => b.life > 0);
    for (const c of S.tosses) c.t++;
    S.tosses = S.tosses.filter((c) => c.t < 26);
    S.pops = S.pops.filter((q) => S.n - q.n < 90);
    S.cam = S.p.x - 58;
    if (S.road) S.cam = Math.min(S.cam, S.road.door - 100);
  };
  return S;
}

/** Steps in the whole reel, by playing it through once. */
function khelReelLength(D) {
  const S = khelSim({ D, mode: "reel" });
  while (!S.done && S.n < 60 * 90) S.step();
  return { steps: S.n, sounds: S.sounds, sim: S };
}

/* ------------------------------ drawing ------------------------------ */
/** Paints a run on a 180-wide canvas of any height. `mark`: words across an unpaid preview's reel. */
function khelDraw(A, S, g, H, o = {}) {
  const W = 180, gy = Math.round(H * (o.ground || (S.phase === "final" ? 0.74 : 0.715))), D = S.D, X = Math.round, F = S.n;
  g.imageSmoothingEnabled = false;
  const put = (c, x, y) => g.drawImage(c, X(x), X(y));
  const strip = (c, off, y) => {
    for (let x = -(((X(off) % c.width) + c.width) % c.width); x < W; x += c.width) g.drawImage(c, x, y);
  };
  const center = (c, y, cx = W / 2) => put(c, cx - c.width / 2, y);

  if (S.phase === "final") return final();
  const cam = X(S.cam);
  if (S.wipe) {
    // the next place opens inside a marigold
    world(S.prev);
    const t = S.wipe / 46, R = 8 + Math.pow(t, 1.6) * 330, cx = S.p.x - cam, cy = gy - S.p.h - 30;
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
    const keep = g;
    g = tg;
    g.imageSmoothingEnabled = false;
    g.globalCompositeOperation = "source-over";
    world(S.place);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(ring, 0, 0);
    g.globalCompositeOperation = "source-over";
    g = keep;
    g.drawImage(top, 0, 0);
    rg.putImageData(im, 0, 0);
    g.drawImage(ring, 0, 0);
  } else world(S.place);
  over();

  function world(k) {
    const R = S.road, night = k === "sangeet" || k === "party";
    put(A.sky(k, W, H, gy), 0, 0);
    if (night) beams(k);
    if (k !== "sangeet" && k !== "party") {
      const c = A.cloud(k === "sacred" ? "#fff1d8" : k === "wedding" ? "#ffb3a0" : "#ffffff");
      for (let i = 0; i < 3; i++) put(c, ((((i * 97 - cam * 0.12 - F * 0.04) % 260) + 260) % 260) - 50, gy * 0.24 + i * 27);
    }
    strip(A.far(k), cam * 0.22, gy - 150);
    strip(A.mid(k), cam * 0.45, gy - 130);
    if (night) {
      put(A.flag(Math.floor(F / 22) % 3, 300), -(((cam * 0.6) % 60) + 60) % 60, 44);
      put(A.flag(Math.floor(F / 22 + 1) % 3, 300), -(((cam * 0.75 + 30) % 60) + 60) % 60, 62);
      for (let x = Math.floor(cam / 170) * 170; x < cam + W; x += 170) if (!R || x < R.door - 200) put(A.speaker(), x - cam + 20, gy - 82);
    }
    strip(A.near(k), cam, gy - 33);
    if (R && R.door - cam < W + 160) put(A.palace(gy), R.door - 150 - cam, 0), put(A.door(S.open), R.door - 38 - cam, gy - 108);
    if (R) for (const t of R.things) if (t.t === "gate" && t.x - cam < W + 70 && t.x - cam > -70) put(gateOf(t.i).back, t.x - 63 - cam, gy - 177);
    strip(A.ground(k, H - gy), cam, gy);
    if (!R) return people();
    for (const t of R.things) if (t.t === "ride" && t.kind === "boat" && t.x1 - cam > -90 && t.x - cam < W + 90) {
      const a = Math.max(-2, X(t.x - 44 - cam)), b = Math.min(W + 2, X(t.x1 + 44 - cam));
      if (b > a) {
        g.save();
        g.beginPath();
        g.rect(a, gy, b - a, H - gy);
        g.clip();
        strip(A.water(H - gy, Math.floor(F / 20) % 2), cam, gy);
        g.restore();
        g.fillStyle = A.OUT;
        g.fillRect(a - 1, gy, 1, H - gy);
        g.fillRect(b, gy, 1, H - gy);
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
    for (const t of R.things) if (t.t === "gate" && t.x - cam < W + 70 && t.x - cam > -70) put(gateOf(t.i).front, t.x - 63 - cam, gy - 177);
  }
  function gateOf(i) {
    const e = D.stops[i];
    return A.gate(e.name, e.colour || A.PLACES[e.place].gate);
  }
  function beams(k) {
    const cs = k === "sangeet" ? ["#ff6fd0", "#ffe27a", "#6fd6ff"] : ["#ffe27a", "#8af0e0"];
    cs.forEach((c, i) => {
      const x0 = 20 + i * 66, a = Math.sin(F / 60 + i * 2) * 60;
      g.fillStyle = c;
      g.globalAlpha = 0.34;
      for (let y = 30; y < gy; y += 3) {
        const q = (y - 30) / gy, c0 = x0 + a * q, w = 3 + q * 17;
        for (let x = X(c0 - w); x < c0 + w; x += 3) g.fillRect(x - (x % 3), y, 1, 1);
      }
      g.globalAlpha = 1;
    });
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
        if (moving && F % 6 < 3) (g.fillStyle = "#d6f6f8"), g.fillRect(X(bx - 54 - (F % 12)), gy + 2, 9, 1), g.fillRect(X(bx - 48 - (F % 9)), gy + 5, 5, 1);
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
        g.save();
        g.translate(X(xx) + 26, X(y));
        g.scale(-1, 1);
        g.drawImage(c, 0, 0);
        g.restore();
      } else put(c, xx - 26, y);
    });
    const paying = S.tosses.length > 0;
    put(A.person(S.hero, won && S.meet > 50 ? "cheer" : paying ? "offer" : "stand", won), S.p.x - cam - 26, gy - 74);
    for (const c of S.tosses) {
      const k = c.t / 26, x0 = S.p.x - cam + 14, x1 = dx - 22;
      put(A.coin(Math.floor(c.t / 4) % 4), x0 + (x1 - x0) * k - 6, gy - 34 - Math.sin(k * Math.PI) * 30);
    }
  }
  function over() {
    for (const b of S.bits) {
      const x = X(b.scr ? b.x : b.x - cam), y = X(gy - b.h);
      if (b.c === "heart") put(A.heart(8), x - 5, y);
      else (g.fillStyle = b.c), g.fillRect(x, y, b.z, b.z);
    }
    if (S.phase === "title") {
      if (!o.quiet) title(0);
      return marked();
    }
    if (S.mode === "reel" && S.phase === "run" && S.t < 80) title(S.t);
    hud();
    panel();
    if (S.phase === "door") {
      const t = S.t;
      if (S.ask > 0 || t - S.paidAt < 20) {
        const y = 44 - Math.max(0, 14 - t) * 5, w = 148, lab = A.text(S.hero === "groom" ? "SHAGUN, JIJU!" : "SHAGUN, BHABHI!", { size: 8, color: F % 30 < 15 ? "#ff8a9a" : "#fff6df" });
        put(A.box(w, 28), (W - w) / 2, y);
        center(lab, y + 4);
        g.fillStyle = "#5c1534";
        g.fillRect((W - w) / 2 + 6, y + 18, w - 12, 5);
        g.fillStyle = "#f0384a";
        g.fillRect((W - w) / 2 + 6, y + 18, X((w - 12) * S.ask), 5);
        g.fillStyle = "#ff9aa5";
        g.fillRect((W - w) / 2 + 6, y + 18, X((w - 12) * S.ask), 1);
      }
      if (S.ask > 0 && t > 26) bubble(S.road.door - cam - 8, gy - 82, "\u20b9" + "501!");
      if (S.ask > 0 && S.mode === "game" && t > 40 && F % 40 < 28) center(A.text("TAP TO GIVE", { size: 8, color: "#ffe27a", line: A.OUT }), gy - 126);
      if (S.meet > 24) {
        const w = A.text(A.clipText((S.hero === "groom" ? D.bride : D.groom).toUpperCase() || "PLAYER 2", "ps", 8, 120), { size: 8, color: "#fff6df" });
        put(A.box(w.width + 8, 18, "#6d1035"), S.road.door - cam - w.width / 2 - 4, gy - 98);
        put(w, S.road.door - cam - w.width / 2, gy - 95);
      }
      const end = (S.mode === "game" ? 150 : 118) - S.meet;
      if (end < 34) heartWipe(end / 34, true);
    }
    for (const q of S.pops) {
      const a = F - q.n;
      if (q.slot < 0) {
        if (a < 46) put(A.text(q.text, { size: 8, color: "#ffe27a", line: A.OUT }), q.x - cam - 12, gy - q.h - a * 0.5);
        continue;
      }
      // the piece rises out of the box, then flies up to its place
      const w = A.text(q.text, { size: 16, color: "#ffe9a8", line: "#a31b3d" }), k = Math.max(0, Math.min(1, (a - 46) / 22)), s = slot(q.slot), x0 = Math.max(4, Math.min(W - w.width - 4, q.x - cam - w.width / 2)), y0 = gy - q.h - Math.min(a, 16) * 1.2;
      if (k >= 1) continue;
      const e = k * k, z = 1 - e * 0.5;
      g.drawImage(w, X(x0 + (s.x + 1 - x0) * e), X(y0 + (s.y + 1 - y0) * e), X(w.width * z), X(w.height * z));
    }
    if (S.mode === "game" && S.phase === "run") {
      const p = S.p;
      if ((p.wait && F % 36 < 26) || (!p.jumps && S.t > 20 && F % 44 < 32)) center(A.text("TAP TO JUMP", { size: 8, color: "#ffe27a", line: A.OUT }), p.wait ? gy - 86 : S.panel ? gy - 96 : gy + 30, p.wait ? S.p.x - cam + 26 : W / 2);
    }
    marked();
  }
  function bubble(x, y, str) {
    const w = A.text(str, { font: "sm", size: 16, color: "#b3123f" }), bw = w.width + 8, bh = 22;
    put(A.box(bw, bh, "#ffffff", "#ffffff"), x - bw / 2, y - bh);
    g.fillStyle = A.OUT;
    g.fillRect(X(x) - 3, X(y) - 1, 7, 2);
    g.fillStyle = "#fff";
    g.fillRect(X(x) - 2, X(y) - 2, 5, 3);
    g.fillRect(X(x) - 1, X(y) + 1, 3, 2);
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
    const e = S.panel;
    if (!e || S.phase === "door" && S.meet > 60) return;
    sheet(e, Math.min(1, (F - S.panelAt - 10) / 16));
  }
  /** The event's card: name, date and time, place. */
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
    const top = o.titleTop || 24, rows = [["SAVE", ["#f0384a", "#ffb41f", "#22a94a", "#2f86ea"], 0, 46], ["THE", ["#fff0d0"], 42, 26], ["DATE", ["#e83f97", "#22a94a", "#ffb41f", "#f0384a"], 60, 46]];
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
    g.globalAlpha = 0.62;
    for (let i = 0; i < 4; i++) center(w, X(H * (0.2 + i * 0.2)), W / 2 + (i % 2 ? 26 : -26));
    g.globalAlpha = 1;
  }
  /** Closes to a heart on red (`shut`), or opens out of one. */
  function heartWipe(k, shut) {
    k = Math.max(0, Math.min(1, k));
    const c = A.memo("cvB" + H, () => A.layer(W, H)), q = c.getContext("2d"), im = q.createImageData(W, H), d = new Uint32Array(im.data.buffer), s = Math.max(0.1, k * k * H * 0.95 - 4), cx = shut ? S.road.door - cam - 18 : W / 2, cy = gy - 38;
    const inside = (x, y, z) => {
      const a = (x - cx) / z, b = (cy - y) / z;
      return (a * a + b * b - 1) ** 3 - a * a * b * b * b <= 0;
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!inside(x, y, s)) d[y * W + x] = k > 0.02 && inside(x, y, s + 4) ? 0xff45c5f7 : 0xff3a14a5;
    q.putImageData(im, 0, 0);
    g.drawImage(c, 0, 0);
  }

  function final() {
    const t = S.t, still = !!o.still, T = still ? 999 : t;
    put(A.mandap(W, H, gy), 0, 0);
    strip(A.ground("wedding", H - gy), 0, gy);
    const roof = gy - 114;
    // the couple, side by side
    const beat = Math.floor(F / 26) % 4, joy = T > 60 && beat < 2;
    const jump = T < 56 ? Math.max(0, Math.sin(((T - 26) / 30) * Math.PI)) * 26 * (T > 26 ? 1 : 0) : joy ? Math.abs(Math.sin((F / 26) * Math.PI)) * 3 : 0;
    const gp = A.person("groom", joy ? "cheer" : T < 56 && T > 26 ? "jump" : "offer", joy, { mala: true }), bp = A.person("bride", joy ? "cheer" : T < 56 && T > 26 ? "jump" : "offer", joy, { mala: true });
    put(gp, 40, gy - 74 - jump);
    g.save();
    g.translate(140, X(gy - 74 - jump));
    g.scale(-1, 1);
    g.drawImage(bp, 0, 0);
    g.restore();
    if (!joy && T > 60) put(A.heart(10), 84, gy - 44 - (beat === 3 ? 2 : 0));
    put(A.mandapFront(W, H, gy, D.town), 0, 0);
    // names, one letter at a time, in the room above the roof
    const top = o.top || 14, room = roof - top;
    const dt = D.dateText ? A.fitWord(D.dateText, 166, 25, ["#fff0d0"]) : null;
    let names = [], hs = 0;
    for (let big = 50; big >= 16; big -= 2) {
      names = [D.bride, D.groom].filter(Boolean).map((n) => A.fitWord(n.toUpperCase(), 158, big, ["#f7c545"]));
      hs = names.reduce((q, n) => q + n.height - 8, 0) + (dt ? dt.height - 7 : 0) + 12;
      if (hs <= room) break;
      if (big <= 26 && names.length > 1) {
        // little room: both names on one line
        names = [A.fitWord(`${D.bride} & ${D.groom}`.toUpperCase(), 166, big + 6, ["#f7c545"])];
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
      g.fillStyle = b.c;
      g.fillRect(X(b.x), X(gy - b.h), b.z, b.z);
    }
    const pages = D.pages;
    if (!o.bare && pages.length && T > 96) {
      const q = Math.floor((T - 96) / 150) % pages.length, a = (T - 96) % 150;
      sheet(pages[q], pages.length > 1 && T - 96 >= 150 ? 1 : Math.min(1, a / 16));
    }
    if (!still && t < 30 && S.mode !== "final") heartWipe(t / 30, false);
    marked();
  }
}

/** A small still scene for an event's card on the page. */
function khelScene(A, e, n, W, H) {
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
// An original tune in D major with a keherwa beat. One letter is an eighth note: midi numbers, "." holds, "-" rests.
const KHEL_TUNE = {
  bpm: 138,
  lead: ("74 . 76 78 81 . 83 81|78 . 81 78 76 . 74 .|76 . 78 81 83 . 86 83|81 . . 78 81 . . -|86 . 83 81 83 . 81 78|81 . 78 76 78 . 76 74|71 . 74 76 78 81 78 76|74 . . . 74 - 74 -|" +
    "79 . 79 81 83 . 81 79|78 . 78 79 81 . 78 .|76 . 76 78 79 . 78 76|74 . 76 78 81 . . -|84 . 83 81 83 . 81 79|81 . 78 76 78 . 74 .|71 74 76 78 76 . 73 .|74 . . 81 86 . - -").replace(/\|/g, " ").split(" "),
  bass: "50 50 55 57 50 50 45 50 55 50 52 50 48 50 45 50".split(" ").map(Number),
};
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
    drop: (t) => tone("triangle", 330, 660, t, 0.12, 0.16),
    boom: (t) => (hiss(t, 0.38, 0.14, 700, 0.5), tone("sine", 110, 45, t, 0.25, 0.14)),
  };
  const eighth = 60 / KHEL_TUNE.bpm / 2, N = KHEL_TUNE.lead.length;
  /** One eighth note of the song. */
  function beat(i, t, dest = out) {
    const L = KHEL_TUNE.lead, k = i % N, m = L[k], bar = Math.floor(k / 8), s = k % 8;
    if (m !== "." && m !== "-") {
      let len = 1;
      while (L[(k + len) % N] === "." && len < 8) len++;
      const f = hz(+m), d = eighth * len * 0.92;
      // a small slide into the note, like a shehnai
      tone("square", f * 0.97, f, t, d, 0.055, dest);
      tone("sawtooth", f * 1.004, f * 1.004, t, d, 0.026, dest);
    }
    const b = KHEL_TUNE.bass[bar];
    if (s === 0 || s === 3 || s === 6) tone("triangle", hz(b - 12), hz(b - 12), t, eighth * 1.6, 0.2, dest);
    if (s % 2) tone("triangle", hz(b + (s === 5 ? 7 : 12)), hz(b + (s === 5 ? 7 : 12)), t, eighth * 0.7, 0.07, dest);
    // dha ge na ti | na ka dhi na
    if (s === 0 || s === 3 || s === 6) tone("sine", 150, 52, t, 0.17, 0.42, dest);
    if (s === 2 || s === 4 || s === 7) hiss(t, 0.06, 0.2, 1900, 2, dest);
    if (s === 5) hiss(t, 0.04, 0.12, 3200, 2, dest);
    hiss(t, 0.03, 0.05, 7000, 1, dest);
  }
  return { play: (name, t = ctx.currentTime) => FX[name] && FX[name](t), beat, eighth };
}
/** The reel's soundtrack: the couple's own song (its decoded audio) or the tune above, with the sounds of the run. */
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
