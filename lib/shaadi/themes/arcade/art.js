/*
 * The arcade themes (Khel, Baraat, Udaan, Haveli), part 1 of 3: the pixel art. Every character, building and letter is drawn here by code on a small pixel
 * grid (no image files), so names, colours and event signs can change with the invite.
 * Put into each theme's page by scripts/build-studio.mjs. Plain browser JavaScript: no imports.
 * look: the couple's clothes in this theme, { groom: { turban, coat, stole }, bride: { skirt, top, veil } }.
 */
function khelArt(makeCanvas, look) {
  "use strict";
  look = look || {};
  const OUT = "#2b0f22"; // the dark plum line round everything

  /* ------------------------------ colours ------------------------------ */
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const U = new Map();
  const u32 = (h) => {
    let v = U.get(h);
    if (v === undefined) {
      const [r, g, b] = rgb(h);
      v = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
      U.set(h, v);
    }
    return v;
  };
  const mix = (a, b, t) => {
    const x = rgb(a), y = rgb(b);
    return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
  };
  const dark = (c, t = 0.28) => mix(c, "#3a0f3a", t);
  const lite = (c, t = 0.35) => mix(c, "#fff6d8", t);
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

  /* ------------------------------ a small pixel grid ------------------------------ */
  // `on`: paint only over these colours (how shading stays inside a shape).
  class Px {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.d = new Uint32Array(w * h);
    }
    set(x, y, c, on) {
      x = Math.floor(x);
      y = Math.floor(y);
      const i = y * this.w + x;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h || (on && !on.some((o) => u32(o) === this.d[i]))) return this;
      this.d[i] = c ? u32(c) : 0;
      return this;
    }
    rect(x, y, w, h, c, on) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, on);
      return this;
    }
    ell(cx, cy, rx, ry, c, on) {
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
          const a = (x + 0.5 - cx) / rx, b = (y + 0.5 - cy) / ry;
          if (a * a + b * b <= 1) this.set(x, y, c, on);
        }
      return this;
    }
    poly(p, c, on) {
      let y0 = 1e9, y1 = -1e9;
      for (const q of p) {
        y0 = Math.min(y0, q[1]);
        y1 = Math.max(y1, q[1]);
      }
      for (let y = Math.floor(y0); y <= y1; y++) {
        const yy = y + 0.5, xs = [];
        for (let i = 0; i < p.length; i++) {
          const a = p[i], b = p[(i + 1) % p.length];
          if (a[1] <= yy !== b[1] <= yy) xs.push(a[0] + ((yy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
        xs.sort((a, b) => a - b);
        for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] - 0.5); x + 0.5 <= xs[i + 1]; x++) this.set(x, y, c, on);
      }
      return this;
    }
    line(x0, y0, x1, y1, t, c, on) {
      const r = t / 2, dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1;
      for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.max(y0, y1) + r; y++)
        for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r; x++) {
          const px = x + 0.5, py = y + 0.5;
          const k = Math.max(0, Math.min(1, ((px - x0) * dx + (py - y0) * dy) / L));
          const ex = px - x0 - k * dx, ey = py - y0 - k * dy;
          if (ex * ex + ey * ey <= r * r) this.set(x, y, c, on);
        }
      return this;
    }
    curve(pts, t, c, on) {
      // quadratic: [x0,y0, cx,cy, x1,y1]
      const [a, b, m, n, e, f] = pts;
      let px = a, py = b;
      for (let i = 1; i <= 14; i++) {
        const k = i / 14, q = 1 - k;
        const x = q * q * a + 2 * q * k * m + k * k * e, y = q * q * b + 2 * q * k * n + k * k * f;
        this.line(px, py, x, y, t, c, on);
        px = x;
        py = y;
      }
      return this;
    }
    outline(c = OUT) {
      const s = this.d.slice(), v = u32(c), { w, h } = this;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x;
          if (s[i]) continue;
          if ((x && s[i - 1]) || (x < w - 1 && s[i + 1]) || (y && s[i - w]) || (y < h - 1 && s[i + w])) this.d[i] = v;
        }
      return this;
    }
    put(src, ox = 0, oy = 0, flip = false) {
      for (let y = 0; y < src.h; y++)
        for (let x = 0; x < src.w; x++) {
          const v = src.d[y * src.w + (flip ? src.w - 1 - x : x)];
          const X = x + ox, Y = y + oy;
          if (v && X >= 0 && Y >= 0 && X < this.w && Y < this.h) this.d[Y * this.w + X] = v;
        }
      return this;
    }
    /** One part of a figure, with its own dark line, laid over what is already there. */
    part(fn, line = OUT) {
      const p = new Px(this.w, this.h);
      fn(p);
      if (line) p.outline(line);
      return this.put(p);
    }
    canvas() {
      const c = makeCanvas(this.w, this.h), g = c.getContext("2d"), im = g.createImageData(this.w, this.h);
      new Uint32Array(im.data.buffer).set(this.d);
      g.putImageData(im, 0, 0);
      return c;
    }
  }

  const cache = new Map();
  const memo = (key, make) => {
    let v = cache.get(key);
    if (!v) cache.set(key, (v = make()));
    return v;
  };

  /* ------------------------------ people ------------------------------ */
  // 52 × 78, feet on row 74, facing right.
  const SKIN = "#e9a873", SKIN2 = "#cf8553", HAIR = "#35131f", GOLD = "#f7c545", GOLD2 = "#c9861f";
  const LEGS = {
    stand: [[-4, 0], [4, 0]],
    w0: [[-7, 0], [6, 0]],
    w1: [[-3, -2], [2, 0]],
    w2: [[5, 0], [-6, 0]],
    w3: [[2, 0], [-3, -2]],
    jump: [[-8, -4], [6, -1]],
  };
  // arm angles in degrees, 0 = forward, 90 = down: [back arm, front arm]
  const ARMS = { stand: [112, 78], w0: [60, 125], w1: [80, 105], w2: [120, 55], w3: [100, 80], jump: [150, -48], cheer: [-134, -46], offer: [105, 8], sway: [-138, 30], sway2: [150, -42] };

  function eyes(p, happy, x1 = 25, x2 = 33, y = 31) {
    const E = "#2a0f1c";
    if (happy)
      for (const x of [x1, x2]) {
        p.rect(x - 1, y + 2, 1, 1, E).rect(x, y + 1, 2, 1, E).rect(x + 2, y + 2, 1, 1, E);
      }
    else
      for (const x of [x1, x2]) {
        p.rect(x, y, 2, 4, E);
        p.set(x, y, "#ffffff");
      }
  }
  const hand = (x, y, a, len) => [x + Math.cos((a * Math.PI) / 180) * len, y + Math.sin((a * Math.PI) / 180) * len];
  function arm(p, sx, sy, a, sleeve, cuff, skin = SKIN, len = 11) {
    if (a < 0) {
      // raised: beside the head, not across the face
      sx += sx > 26 ? 3 : -3;
      sy -= 1;
      len = 15;
    }
    p.part((q) => {
      const [hx, hy] = hand(sx, sy, a, len), [mx, my] = hand(sx, sy, a, len - 3);
      q.line(sx, sy, mx, my, 5, sleeve);
      q.line(sx + 0.8, sy + 1.6, mx + 0.6, my + 1.4, 2, dark(sleeve, 0.18), [sleeve]);
      q.line(...hand(sx, sy, a, len - 3.4), ...hand(sx, sy, a, len - 2.6), 4.6, cuff);
      q.ell(hx, hy, 2.6, 2.6, skin);
    });
  }

  /** A man: the groom (turban, sherwani, stole) or a friend (kurta, waistcoat). */
  function man(o) {
    const { pose = "stand", happy = false, turban = "#e5327a", coat = "#fff0cd", stole = "#0f8f72", groom = true, mala = false } = o;
    const p = new Px(52, 78), legs = LEGS[pose] || LEGS.stand, arms = ARMS[pose] || ARMS.stand;
    const bob = pose === "w1" || pose === "w3" ? -1 : 0, B = bob;
    // turban tail, streaming behind
    if (groom)
      p.part((q) => {
        const t = pose === "jump" ? [16, 24, 4, 26, 3, 38] : [16, 24, 8, 30, 9, 46];
        q.curve(t.map((v, i) => (i % 2 ? v + B : v)), 6, turban);
        q.curve(t.map((v, i) => (i % 2 ? v + B + 1 : v + 1.5)), 2, dark(turban), [turban]);
        q.rect(t[4] - 3, t[5] + B, 7, 2, GOLD, [turban]);
      });
    arm(p, 20, 47 + B, arms[0], dark(coat, 0.1), GOLD);
    if (arms[1] < 0) arm(p, 32, 47 + B, arms[1], coat, GOLD);
    // legs and curled shoes
    legs.forEach(([dx, dy], i) => {
      const x = 26 + dx, y = 71 + dy;
      p.part((q) => {
        q.line(25 + (i ? 3 : -3), 62 + B, x, y - 2, 5, groom ? "#f6d79c" : "#efe7dc");
        q.poly([[x - 4, y + 2], [x - 4, y - 1], [x + 3, y - 1], [x + 7, y - 3], [x + 7, y + 1], [x + 5, y + 2]], groom ? "#c92f3c" : "#7a4a2a");
        q.rect(x - 4, y + 1, 9, 1, GOLD2, [groom ? "#c92f3c" : "#7a4a2a"]);
      });
    });
    // coat
    p.part((q) => {
      const hem = 64 + B, f = pose === "jump" ? 2 : 0;
      q.poly([[19, 42 + B], [34, 42 + B], [37 + f, hem], [14 - f, hem]], coat);
      q.poly([[31, 42 + B], [34, 42 + B], [38 + f, hem], [32, hem]], dark(coat, 0.16), [coat]);
      q.line(18, 52 + B, 17, hem, 1.2, dark(coat, 0.12), [coat]);
      q.rect(12, hem - 3, 30, 2, GOLD, [coat, dark(coat, 0.16)]);
      q.rect(27, 43 + B, 1, 17, GOLD2, [coat]);
      for (let y = 45; y < 60; y += 4) q.set(28, y + B, GOLD, [coat, dark(coat, 0.16)]);
      if (!groom) {
        // waistcoat
        q.poly([[18, 41 + B], [25, 41 + B], [27, 56 + B], [17, 57 + B]], stole, [coat]);
        q.poly([[30, 41 + B], [35, 41 + B], [37, 57 + B], [28, 56 + B]], dark(stole, 0.2), [coat, dark(coat, 0.16)]);
      }
    });
    if (groom)
      p.part((q) => {
        q.poly([[17, 42 + B], [22, 41 + B], [23, 61 + B], [16, 62 + B]], stole);
        q.poly([[20, 42 + B], [22, 41 + B], [23, 61 + B], [21, 61 + B]], dark(stole), [stole]);
        q.rect(15, 58 + B, 9, 1, GOLD, [stole, dark(stole)]);
        q.rect(15, 60 + B, 9, 2, GOLD, [stole, dark(stole)]);
      });
    if (mala) garland(p, 27, 42 + B, 8, 13);
    // head
    p.part((q) => {
      q.ell(15.5, 34 + B, 2.6, 3, SKIN);
      q.ell(27, 32 + B, 12, 10.5, SKIN);
      q.ell(24, 29 + B, 13, 11, SKIN, [SKIN]);
      for (let y = 34; y < 44; y++) for (let x = 14; x < 42; x++) if ((x - 25) ** 2 / 150 + (y - 30) ** 2 / 118 > 1) q.set(x, y + B, SKIN2, [SKIN]);
      q.rect(16, 27 + B, 3, 8, HAIR, [SKIN, SKIN2]);
      eyes(q, happy, 25, 33, (groom ? 30 : 31) + B);
      q.rect(21, 36 + B, 3, 2, "#ee8f7c", [SKIN, SKIN2]).rect(36, 36 + B, 2, 2, "#e07f6c", [SKIN, SKIN2]);
      if (groom) {
        // a proud curled moustache
        q.rect(26, 37 + B, 9, 1, HAIR).rect(25, 38 + B, 5, 1, HAIR).rect(31, 38 + B, 5, 1, HAIR);
        for (const [x, y] of [[24, 37], [23, 36], [36, 37], [37, 36]]) q.set(x, y + B, HAIR);
      }
      q.rect(28, 40 + B, 5, 1, "#7a1f2b", [SKIN, SKIN2]);
      if (happy || pose === "jump") q.rect(29, 40 + B, 3, 1, "#fff4e4");
    });
    if (groom)
      p.part((q) => {
        // plume behind the brooch
        q.poly([[34, 18 + B], [32, 9 + B], [35, 2 + B], [39, 1 + B], [41, 5 + B], [39, 11 + B]], "#fff6df");
        q.line(35, 17 + B, 38, 4 + B, 1.2, "#e6c98c", ["#fff6df"]);
        q.ell(39, 4 + B, 1.6, 2.2, "#1aa587", ["#fff6df", "#e6c98c"]);
      }).part((q) => {
        const T2 = dark(turban, 0.3), T3 = lite(turban, 0.3);
        q.ell(26, 20 + B, 15, 9.5, turban);
        q.poly([[12, 21 + B], [40, 19 + B], [41, 26 + B], [14, 28 + B]], turban);
        q.ell(30, 23.5 + B, 15, 9, T2, [turban]);
        q.ell(27, 19.5 + B, 14.5, 8.2, turban, [T2]);
        // leheriya: slanting folds with gold
        for (let k = -2; k < 5; k++) q.curve([10 + k * 7, 29 + B, 16 + k * 7, 18 + B, 24 + k * 7, 10 + B], 1.3, k % 2 ? T3 : GOLD, [turban, T2]);
        q.poly([[12, 25 + B], [40, 22 + B], [41, 25 + B], [14, 28.5 + B]], T2, [turban, T3, GOLD]);
        q.line(13, 27 + B, 41, 24 + B, 1.1, GOLD, [T2, turban]);
      }).part((q) => {
        q.ell(35, 18 + B, 3.4, 3.4, GOLD).ell(35, 18 + B, 1.7, 1.7, "#e2264d");
        q.set(34, 17 + B, "#ffd9e2");
      });
    else
      p.part((q) => {
        q.ell(26, 22.5 + B, 12.8, 5.6, HAIR);
        q.poly([[14, 23 + B], [18, 23 + B], [18, 32 + B], [15, 32 + B]], HAIR);
        q.poly([[22, 24 + B], [39, 21 + B], [38, 28 + B], [32, 26 + B]], HAIR);
        q.curve([18, 21 + B, 26, 17 + B, 34, 21 + B], 1.4, "#6b3040", [HAIR]);
      });
    if (arms[1] >= 0) arm(p, 32, 47 + B, arms[1], coat, GOLD);
    return p;
  }

  function garland(p, cx, y, rx, len) {
    p.part((q) => {
      for (let i = 0; i <= 14; i++) {
        const a = (i / 14) * Math.PI;
        q.ell(cx - Math.cos(a) * rx, y + Math.sin(a) * len, 1.7, 1.7, i % 3 === 1 ? "#fff1d0" : i % 2 ? "#ff9b1f" : "#ffbf2e");
      }
    });
  }

  /** A woman: the bride (veil, jewels) or a sister (lehenga, braid with flowers). */
  function woman(o) {
    const { pose = "stand", happy = false, skirt = "#b3123f", top = "#d81e52", drape = "#f0b429", bride = true, mala = false, spin = 0, veil = "#e2264d" } = o;
    const p = new Px(52, 78), arms = ARMS[pose] || ARMS.stand;
    const B = pose === "w1" || pose === "w3" ? -1 : 0, air = pose === "jump" ? 3 : 0;
    if (bride)
      // the veil falls behind her
      p.part((q) => {
        q.poly([[14, 24 + B], [26, 17 + B], [38, 24 + B], [34, 50 + B], [15 - air, 63 + B], [6 - air, 60 + B], [11, 40 + B]], veil);
        q.poly([[14, 34 + B], [18, 34 + B], [14 - air, 63 + B], [9 - air, 62 + B]], dark(veil), [veil]);
        q.line(6 - air, 60 + B, 15 - air, 63 + B, 2.4, GOLD, [veil, dark(veil)]);
        q.line(12, 38 + B, 6 - air, 60 + B, 1.4, GOLD, [veil, dark(veil)]);
      });
    else
      p.part((q) => {
        const sw = spin ? -3 : 0;
        q.curve([16, 32 + B, 9 + sw, 42 + B, 12 + sw, 56 + B], 5, HAIR);
        for (let i = 0; i < 4; i++) q.rect(10 + (sw * i) / 4, 39 + i * 4 + B, 5, 1, "#6b3040", [HAIR]);
        q.ell(12 + sw, 57 + B, 2.6, 2.2, "#ff9b1f");
      });
    arm(p, 20, 48 + B, arms[0], dark(top, 0.2), bride ? GOLD : drape);
    if (arms[1] < 0) arm(p, 32, 48 + B, arms[1], top, bride ? GOLD : drape);
    // feet
    p.part((q) => {
      const l = pose === "w0" ? 3 : pose === "w2" ? -3 : 0;
      q.ell(21 - l, 72, 3.6, 2, SKIN).ell(32 + l, 72, 3.6, 2, SKIN);
    });
    // skirt
    p.part((q) => {
      const w = pose === "jump" ? 3 : spin ? 2 : 0, hem = 71 + B - (pose === "jump" ? 1 : 0);
      q.poly([[21, 53 + B], [32, 53 + B], [40 + w, hem - 2], [38 + w, hem], [14 - w, hem], [12 - w, hem - 2]], skirt);
      const s2 = dark(skirt, 0.3), s3 = lite(skirt, 0.18);
      for (let i = -2; i <= 3; i++) q.line(26.5 + i * 1.6, 55 + B, 26.5 + i * (5 + w * 0.6), hem, 1, i % 2 ? s2 : s3, [skirt]);
      q.poly([[31, 53 + B], [33, 53 + B], [42 + w, hem], [36 + w, hem]], s2, [skirt, s3]);
      q.rect(6, hem - 6, 44, 1, drape, [skirt, s2, s3]);
      q.rect(6, hem - 3, 44, 2, GOLD, [skirt, s2, s3]);
      if (bride) for (let x = 13; x < 42; x += 4) q.set(x, hem - 9 - (x % 8 ? 0 : 3), GOLD, [skirt, s2, s3]);
    });
    // blouse and drape
    p.part((q) => {
      q.poly([[20, 43 + B], [33, 43 + B], [32, 50 + B], [21, 50 + B]], top);
      q.poly([[30, 43 + B], [33, 43 + B], [32, 50 + B], [30, 50 + B]], dark(top), [top]);
      q.rect(21, 50 + B, 12, 3, SKIN);
      q.rect(20, 52 + B, 14, 2, GOLD);
      if (!bride) q.poly([[19, 43 + B], [23, 42 + B], [34, 54 + B], [30, 56 + B]], drape);
      else q.rect(24, 43 + B, 6, 2, GOLD).set(27, 45 + B, "#1aa587");
    });
    if (mala) garland(p, 27, 43 + B, 8, 12);
    // head
    p.part((q) => {
      q.ell(27, 32 + B, 11.8, 10.6, SKIN);
      for (let y = 34; y < 45; y++) for (let x = 14; x < 42; x++) if ((x - 25) ** 2 / 146 + (y - 30) ** 2 / 118 > 1) q.set(x, y + B, SKIN2, [SKIN]);
      eyes(q, happy, 24, 32, 31 + B);
      if (!happy) q.set(23, 31 + B, "#2a0f1c").set(34, 31 + B, "#2a0f1c");
      q.rect(20, 37 + B, 3, 2, "#f08a86", [SKIN, SKIN2]).rect(35, 37 + B, 3, 2, "#e87d7a", [SKIN, SKIN2]);
      q.rect(27, 39 + B, 4, 1, "#a3183a");
      if (happy) q.rect(28, 40 + B, 2, 1, "#a3183a");
      q.set(29, 27 + B, "#d3103f");
      q.set(29, 28 + B, "#d3103f");
    });
    p.part((q) => {
      // parted hair
      q.poly([[15, 32 + B], [15, 25 + B], [20, 20 + B], [28, 19 + B], [35, 21 + B], [39, 26 + B], [39, 31 + B], [35, 26 + B], [29, 24 + B], [22, 27 + B], [18, 33 + B]], HAIR);
      q.curve([18, 25 + B, 22, 21 + B, 27, 21 + B], 1.2, "#6b3040", [HAIR]);
      if (!bride) {
        q.ell(17, 30 + B, 2.8, 2.8, "#ff9b1f").ell(17, 30 + B, 1.2, 1.2, "#ffe27a");
        q.ell(20, 20 + B, 5, 3.6, HAIR);
      }
    });
    if (bride) {
      p.part((q) => {
        // veil over the hair, gold edge
        q.poly([[12, 38 + B], [11, 27 + B], [16, 18 + B], [27, 14 + B], [36, 17 + B], [41, 25 + B], [40, 28 + B], [35, 22 + B], [27, 20 + B], [19, 24 + B], [16, 31 + B], [16, 40 + B]], veil);
        q.curve([16, 39 + B, 16, 22 + B, 28, 20 + B], 1.6, GOLD, [veil]);
        q.curve([28, 20 + B, 36, 20 + B, 40, 28 + B], 1.6, GOLD, [veil]);
        q.curve([14, 26 + B, 18, 17 + B, 28, 16 + B], 1.4, lite(veil, 0.25), [veil]);
        for (const [x, y] of [[14, 31], [17, 21], [23, 17], [33, 17], [38, 21]]) q.set(x, y + B, GOLD, [veil, lite(veil, 0.25)]);
      });
      p.rect(29, 21 + B, 1, 4, GOLD).rect(28, 25 + B, 3, 2, GOLD).set(29, 26 + B, "#e2264d"); // maang tikka
      p.set(33, 37 + B, GOLD); // nath
      p.set(34, 38 + B, GOLD);
      p.rect(17, 36 + B, 2, 3, GOLD);
    }
    if (arms[1] >= 0) arm(p, 32, 48 + B, arms[1], top, bride ? GOLD : drape);
    return p;
  }

  const SISTERS = [
    { skirt: "#0f8f86", top: "#e2682a", drape: "#ffc93c" },
    { skirt: "#d42a86", top: "#6a35b8", drape: "#ffd65c" },
    { skirt: "#e06a1c", top: "#1f8d58", drape: "#f7356b" },
    { skirt: "#2c55c9", top: "#d8265c", drape: "#ffd23c" },
  ];
  const FRIENDS = [
    { coat: "#fbe9c8", stole: "#24508f" },
    { coat: "#cfe9e2", stole: "#8b1e4e" },
    { coat: "#ffe0d6", stole: "#1c6e56" },
    { coat: "#e9dcff", stole: "#a34a12" },
  ];
  function person(kind, pose, happy, opt = {}) {
    return memo(`p|${kind}|${pose}|${happy ? 1 : 0}|${opt.mala ? 1 : 0}|${opt.i || 0}`, () => {
      const o = { pose, happy, mala: opt.mala, spin: pose === "sway2" };
      const p =
        kind === "groom" ? man({ ...look.groom, ...o, groom: true })
        : kind === "bride" ? woman({ ...look.bride, ...o, bride: true })
        : kind === "friend" ? man({ ...o, groom: false, ...FRIENDS[(opt.i || 0) % 4] })
        : woman({ ...o, bride: false, ...SISTERS[(opt.i || 0) % 4] });
      return p.canvas();
    });
  }

  /* ------------------------------ things along the way ------------------------------ */
  const coin = (f) =>
    memo("coin" + f, () => {
      const p = new Px(13, 15), rx = [5.4, 3.8, 1.4, 3.8][f];
      p.ell(6.5, 7.5, rx, 6.2, GOLD);
      p.ell(6.5 + (f === 2 ? 0.4 : 1), 8, rx, 6, GOLD2, [GOLD]).ell(6, 7, rx - 0.6, 5.4, "#ffd95e", [GOLD, GOLD2]);
      if (f !== 2) p.rect(6, 4, 1, 7, GOLD2, ["#ffd95e"]).rect(5 - (f ? 0 : 1), 7, f ? 3 : 5, 1, GOLD2, ["#ffd95e"]);
      if (!f) p.set(3, 5, "#fff6cf").set(4, 4, "#fff6cf");
      return p.outline().canvas();
    });

  /** A gift box hung on a marigold string: tap and jump to open it. */
  const gift = (open, heart) =>
    memo(`gift${open}${heart}`, () => {
      const p = new Px(28, 28), c = open ? "#b98452" : heart ? "#e5327a" : "#e23b4e";
      p.part((q) => {
        q.rect(2, 7, 24, 19, c);
        q.rect(2, 7, 24, 2, lite(c, 0.4)).rect(23, 9, 3, 17, dark(c)).rect(2, 23, 24, 3, dark(c));
        const r = open ? "#8a5c36" : GOLD;
        q.rect(12, 7, 4, 19, r).rect(2, 14, 24, 4, r);
        q.rect(15, 7, 1, 19, open ? "#74482a" : GOLD2).rect(2, 17, 24, 1, open ? "#74482a" : GOLD2);
        if (!open) for (const [x, y] of [[6, 11], [20, 11], [6, 21], [20, 21]]) q.set(x, y, "#ffd9a8").set(x + 1, y, "#ffd9a8");
      });
      if (!open)
        p.part((q) => {
          q.ell(9.5, 4.5, 4, 2.8, GOLD).ell(18.5, 4.5, 4, 2.8, GOLD).ell(9.5, 5, 1.6, 1, GOLD2).ell(18.5, 5, 1.6, 1, GOLD2).ell(14, 5.5, 2, 2, "#ffe08a");
        });
      if (heart && !open) p.put(heartPx(9), 9, 11);
      return p.canvas();
    });
  function heartPx(s, c = "#ff3f5f") {
    const p = new Px(s + 2, s + 2), r = s / 4;
    p.ell(1 + r, 1 + r, r, r, c).ell(1 + 3 * r, 1 + r, r, r, c).poly([[1, 1 + r], [1 + s, 1 + r], [1 + s / 2, 1 + s]], c);
    p.set(1 + r * 0.7, 1 + r * 0.7, "#ffd6dd");
    if (s > 10) p.ell(1 + r * 0.9, 1 + r * 0.9, r * 0.35, r * 0.35, "#ffd6dd");
    return p.outline();
  }
  const heart = (s, c) => memo(`heart${s}${c || ""}`, () => heartPx(s, c).canvas());

  /** The evil eye: a grumpy little nazar-battu. Jump on it and it goes away. */
  const nazar = (f, flat) =>
    memo(`nazar${f}${flat ? 1 : 0}`, () => {
      const p = new Px(26, 26);
      if (flat) return p.part((q) => q.ell(13, 23, 10, 2.4, "#3a2a55").rect(8, 22, 3, 1, "#fff").rect(15, 22, 3, 1, "#fff")).canvas();
      const y = f ? 0 : 1;
      p.part((q) => q.poly([[5, 9 + y], [2, 2 + y], [9, 6 + y]], "#f3e2b8").poly([[21, 9 + y], [24, 2 + y], [17, 6 + y]], "#f3e2b8"));
      p.part((q) => {
        q.ell(8, 23, 3.4, 2, "#e23b4e").ell(18, 23, 3.4, 2, "#e23b4e");
      });
      p.part((q) => {
        q.ell(13, 13 + y, 10, 9, "#45306b").ell(15, 15 + y, 10, 9, "#2f1f4f", ["#45306b"]).ell(12, 12 + y, 9.4, 8.4, "#45306b", ["#2f1f4f"]);
        q.ell(8.5, 11 + y, 3, 3, "#fff").ell(17.5, 11 + y, 3, 3, "#fff").rect(9, 11 + y, 2, 2, OUT).rect(16, 11 + y, 2, 2, OUT);
        q.line(5, 7 + y, 11, 9.5 + y, 1.6, "#ff5a4a").line(21, 7 + y, 15, 9.5 + y, 1.6, "#ff5a4a");
        q.rect(8, 16 + y, 10, 2, "#fff").rect(10, 16 + y, 1, 2, OUT).rect(13, 16 + y, 1, 2, OUT).rect(16, 16 + y, 1, 2, OUT).rect(12, 18 + y, 3, 3, "#ff4d5e");
      });
      return p.canvas();
    });

  /** Bouncy things: a dhol, an urli of marigolds, or a temple drum, by the look of the event. */
  const bouncer = (kind, press) =>
    memo(`bounce${kind}${press}`, () => {
      const p = new Px(44, 34), d = press ? 3 : 0;
      if (kind === "urli") {
        p.part((q) => {
          for (let i = 0; i < 7; i++) q.ell(9 + i * 4.4, 11 + d + (i % 2), 3.6, 3.4, i % 2 ? "#ff9b1f" : "#ffc52e");
        });
        p.part((q) => {
          q.poly([[3, 13 + d], [41, 13 + d], [36, 28], [28, 32], [16, 32], [8, 28]], "#d9922b").poly([[30, 13], [41, 13 + d], [36, 28], [28, 32], [24, 32]], "#a8641b", ["#d9922b"]);
          q.rect(1, 12 + d, 42, 4, "#f7c545").rect(1, 15 + d, 42, 1, "#c9861f");
          for (let x = 9; x < 36; x += 5) q.poly([[x, 24], [x + 2.5, 20], [x + 5, 24], [x + 2.5, 27]], "#fbe08a", ["#d9922b", "#a8641b"]);
        });
      } else {
        const c = kind === "drum" ? "#b5541c" : "#d8264a";
        p.part((q) => {
          q.rect(3, 9 + d, 38, 22 - d, c).rect(32, 9 + d, 9, 22 - d, dark(c));
          for (let i = 0; i < 5; i++) q.line(4 + i * 8, 12 + d, 8 + i * 8, 28, 1.3, "#ffe08a", [c, dark(c)]).line(8 + i * 8, 28, 12 + i * 8, 12 + d, 1.3, "#ffe08a", [c, dark(c)]);
          q.rect(3, 28, 38, 4, GOLD).rect(3, 31, 38, 1, GOLD2).rect(3, 11 + d, 38, 3, GOLD);
        });
        p.part((q) => {
          q.ell(22, 9 + d, 20, 5, "#fff3dc").ell(22, 9.6 + d, 9, 2.2, OUT);
        });
      }
      return p.canvas();
    });

  /** A swan boat to cross the lotus pond. The rider stands behind the hull; its water line is 14 px from the bottom. */
  const boat = () =>
    memo("boat", () => {
      const p = new Px(100, 62), W = "#fff4e6", W2 = "#d9c6d6";
      p.part((q) => q.curve([4, 34, -2, 18, 14, 12], 6, W).curve([10, 34, 6, 24, 20, 20], 5, W2)); // tail feathers
      p.part((q) => {
        q.curve([80, 40, 104, 24, 88, 10], 8, W).curve([83, 40, 106, 25, 90, 12], 2.4, W2, [W]);
        q.ell(85, 9, 6.5, 6, W);
      });
      p.part((q) => q.poly([[89, 6], [99, 11], [89, 13]], "#ff8a1f")).rect(86, 7, 2, 3, OUT);
      p.part((q) => q.poly([[80, 4], [82, -1], [85, 2], [88, -1], [90, 4]], GOLD));
      p.part((q) => {
        q.poly([[2, 32], [14, 38], [78, 38], [92, 30], [92, 44], [80, 58], [18, 58], [6, 46]], W).poly([[4, 47], [92, 47], [80, 58], [18, 58]], W2, [W]);
        q.rect(8, 37, 76, 3, "#e5327a", [W]).rect(8, 40, 76, 1, GOLD, [W]);
        for (let i = 0; i < 3; i++) q.curve([24 + i * 18, 42, 32 + i * 18, 54, 42 + i * 18, 43], 1.4, W2, [W]);
      });
      for (let i = 0; i < 15; i++) p.part((q) => q.ell(14 + i * 4.6, 39 + Math.abs(Math.sin((i / 14) * Math.PI * 3)) * 4, 2.2, 2.2, i % 2 ? "#ffc52e" : "#ff8a1f"), "#b04a12");
      return p.canvas();
    });

  /** The ghodi: a white mare dressed for the baraat. Two canter frames. */
  const mare = (f) =>
    memo("mare" + f, () => {
      const p = new Px(92, 74), W = "#fff4e6", W2 = "#dcc3bd", R = "#d8264a";
      const L = f ? [[20, -7, -3], [30, 3, 0], [54, -4, 0], [62, 8, -4]] : [[20, 4, 0], [30, -5, -4], [54, 7, -3], [62, -3, 0]];
      p.part((q) => q.curve([15, 36, 3, 34, f ? 1 : 4, 58], 6, "#e8c9a2").curve([15, 37, 6, 38, f ? 4 : 7, 56], 2, "#c79a6d", ["#e8c9a2"]));
      L.forEach(([x, dx, dy], i) =>
        p.part((q) => {
          q.line(x, 48, x + dx, 68 + dy, 5.6, i % 2 ? W : W2).rect(x + dx - 3, 67 + dy, 7, 4, "#6b3a4a").rect(x + dx - 3, 63 + dy, 7, 2, GOLD);
        }),
      );
      p.part((q) => {
        q.ell(40, 42, 28, 12, W).ell(44, 47, 28, 11, W2, [W]).ell(38, 40, 27, 11, W, [W2]);
        q.poly([[54, 40], [64, 18], [74, 16], [73, 34], [66, 48]], W).line(72, 30, 68, 46, 3, W2, [W]);
      });
      p.part((q) => {
        // head
        q.poly([[62, 18], [68, 8], [76, 9], [88, 23], [87, 29], [80, 30], [72, 25]], W).poly([[72, 25], [80, 30], [87, 29], [88, 25], [78, 24]], W2, [W]);
        q.poly([[66, 10], [68, 3], [72, 9]], W).rect(76, 14, 2, 4, OUT).set(76, 14, "#ffffff");
        q.line(74, 10, 80, 28, 1.6, R).line(80, 17, 86, 22, 1.4, R).set(85, 25, OUT);
      });
      p.part((q) => {
        for (let i = 0; i < 6; i++) q.ell(64 - i * 2.4, 11 + i * 5, 3.4, 3.4, i % 2 ? "#ff9b1f" : "#ffc52e");
      });
      p.part((q) => q.poly([[70, 7], [69, -2], [75, 0], [74, 8]], R).ell(73, 3, 1.6, 1.6, GOLD));
      p.part((q) => {
        // saddle cloth
        q.poly([[26, 30], [52, 30], [55, 52], [23, 52]], R).poly([[46, 30], [52, 30], [55, 52], [48, 52]], dark(R), [R]);
        q.rect(22, 47, 36, 2, GOLD, [R, dark(R)]).rect(22, 50, 36, 2, GOLD, [R, dark(R)]);
        for (let x = 27; x < 54; x += 6) q.poly([[x, 41], [x + 2.5, 37], [x + 5, 41], [x + 2.5, 45]], "#ffd65c", [R, dark(R)]);
        for (let x = 24; x < 56; x += 4) q.ell(x + 1, 53.5, 1.5, 1.8, GOLD);
      });
      return p.canvas();
    });

  const speaker = () =>
    memo("speaker", () => {
      const p = new Px(42, 82);
      for (const y of [1, 41])
        p.part((q) => {
          q.rect(1, y, 40, 39, "#30164f").rect(1, y, 40, 2, "#6a3aa5").rect(37, y, 4, 39, "#1e0b36");
          q.ell(20, y + 20, 15, 15, "#54288c").ell(20, y + 20, 12, 12, "#1e0b36").ell(20, y + 20, 5, 5, "#ff4fa0").ell(18.5, y + 18.5, 1.6, 1.6, "#ffd0e6");
        });
      return p.canvas();
    });

  /** The arch each event starts at, with its name on the board. Drawn in two halves so people walk through it. */
  const gate = (name, colour) =>
    memo(`gate|${name}|${colour}`, () => {
      const lines = signLines(name), words = lines.map((l) => text(l, { font: "ps", size: 8, color: "#fff6df" }));
      const boardW = Math.min(118, Math.max(56, ...words.map((w) => w.width + 14)));
      const W = 126, H = 178, back = new Px(W, H), front = new Px(W, H), c = colour, c2 = dark(c, 0.32), c3 = lite(c, 0.4);
      const pillar = (P, x) =>
        P.part((q) => {
          q.rect(x, 58, 12, 112, c).rect(x, 58, 3, 112, c3).rect(x + 9, 58, 3, 112, c2);
          for (let y = 66; y < 164; y += 14) q.ell(x + 6, y, 3, 3, "#fff1c4").ell(x + 6, y, 1.4, 1.4, "#ff9b1f");
          q.rect(x - 3, 164, 18, 6, c2).rect(x - 5, 170, 22, 7, c).rect(x - 5, 170, 22, 2, c3).rect(x - 3, 54, 18, 5, GOLD).rect(x - 3, 58, 18, 1, GOLD2);
        });
      pillar(back, 14);
      pillar(front, 100);
      back.part((q) => {
        // cusped roof
        q.poly([[6, 54], [6, 40], [20, 36], [36, 26], [52, 21], [63, 12], [74, 21], [90, 26], [106, 36], [120, 40], [120, 54]], c);
        q.poly([[90, 26], [106, 36], [120, 40], [120, 54], [100, 54]], c2, [c]);
        q.curve([8, 41, 40, 34, 62, 14], 2, c3, [c]);
        for (let x = 6; x < 120; x += 12) q.ell(x + 6, 55, 6, 5.5, c);
        q.rect(6, 50, 114, 2, GOLD);
      });
      back.part((q) => {
        q.ell(63, 9, 6, 6, GOLD).rect(62, 0, 2, 5, GOLD).ell(65, 11, 5, 5, GOLD2, [GOLD]).ell(62, 8, 5, 5, GOLD, [GOLD2]);
        q.ell(12, 36, 4, 4, GOLD).ell(114, 36, 4, 4, GOLD);
      });
      // marigold strings hanging inside
      for (const [x, n] of [[34, 5], [43, 3], [83, 3], [92, 5]])
        back.part((q) => {
          for (let i = 0; i < n; i++) q.ell(x, 64 + i * 5, 2.4, 2.4, i % 2 ? "#ffc52e" : "#ff8a1f");
        });
      const cv = (P) => P.canvas();
      const bc = cv(back), fc = cv(front), g = bc.getContext("2d");
      const bh = lines.length > 1 ? 28 : 18, b = new Px(boardW + 2, bh + 2);
      b.rect(1, 1, boardW, bh, GOLD).rect(3, 3, boardW - 4, bh - 4, "#6d1035").rect(1, bh, boardW, 1, GOLD2).outline();
      const bx = Math.round(63 - boardW / 2) - 1, by = lines.length > 1 ? 23 : 29;
      g.drawImage(b.canvas(), bx, by);
      words.forEach((w, i) => g.drawImage(w, Math.round(63 - w.width / 2), by + 6 + i * 11));
      return { back: bc, front: fc, w: W, h: H };
    });
  function signLines(name) {
    const up = String(name || "").trim().toUpperCase(), max = 13;
    if (up.length <= 11) return [up];
    const out = [""];
    for (const w of up.split(/\s+/)) {
      const cur = out[out.length - 1];
      if (cur && (cur + " " + w).length > max) out.push(w);
      else out[out.length - 1] = cur ? cur + " " + w : w;
    }
    return out.slice(0, 2).map((l, i) => (l.length > max || (i === 1 && out.length > 2) ? l.slice(0, max - 1) + "." : l));
  }

  /* ------------------------------ letters ------------------------------ */
  const LATIN = /^[\x20-\x7e\u00a0-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u20b9]*$/;
  const FONTS = { ps: '"Khel PS"', ba: '"Khel Baloo"' };
  // The small 5 × 7 letters (five columns each, top bit first), for dates and places. From space to "~", then the rupee sign.
  const SMALL =
    "0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43 007F414141 0204081020 004141417F 0402010204 4040404040 0003070800 2054547840 7F28444438 3844444428 384444287F 3854545418 00087E0902 18A4A49C78 7F08040478 00447D4000 2040403D00 7F10284400 00417F4000 7C04780478 7C08040478 3844444438 FC18242418 18242418FC 7C08040408 4854545424 04043F4424 3C4040207C 1C2040201C 3C4030403C 4428102844 4C9090907C 4464544C44 0008364100 0000770000 0041360800 0201020402 0D1D2D4705".split(" ");
  const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2013\u2014]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u00b7\u2022]/g, "\u0001");
  function small(str, k) {
    // each letter's columns, without its blank sides
    const cols = [];
    for (const ch of str) {
      if (ch === "\u0001") cols.push(8, 0);
      else if (ch === " ") cols.push(0, 0, 0);
      else {
        const hex = SMALL[ch === "\u20b9" ? 95 : ch.charCodeAt(0) - 32] || SMALL[31];
        let c = [0, 2, 4, 6, 8].map((i) => parseInt(hex.slice(i, i + 2), 16));
        while (c.length > 1 && !c[0]) c.shift();
        while (c.length > 1 && !c[c.length - 1]) c.pop();
        cols.push(...c, 0);
      }
    }
    const p = new Px(cols.length * k + 4, 8 * k + 4);
    return { p, paint: (color) => cols.forEach((v, x) => { for (let b = 0; b < 8; b++) if ((v >> b) & 1) p.rect(2 + x * k, 2 + b * k, k, k, color); }) };
  }
  /** Text as hard-edged pixels ("sm": the small letters, size 8 or 16). Hindi and other scripts use a rounder face, a little larger, so they stay readable. */
  function text(str, { font = "ps", size = 8, color = "#fff6df", line = "", shadow = "" } = {}) {
    str = String(str);
    return memo(`t|${str}|${font}|${size}|${color}|${line}|${shadow}`, () => {
      if (font === "sm" && /^[\x01\x20-\x7e\u20b9]*$/.test(plain(str))) {
        const t = small(plain(str), Math.max(1, Math.floor(size / 8)));
        t.paint(color);
        if (line) t.p.outline(line);
        return t.p.canvas();
      }
      const latin = LATIN.test(str);
      let fs = size, face = (FONTS[font] || FONTS.ps) + ', "Khel Baloo", sans-serif', w8 = "400";
      if (!latin) {
        fs = Math.round(size * 1.6);
        face = '"Khel Baloo", "Noto Sans Devanagari", sans-serif';
        w8 = "700";
      }
      const css = `${w8} ${fs}px ${face}`;
      const m = makeCanvas(4, 4).getContext("2d");
      m.font = css;
      const w = Math.max(1, Math.ceil(m.measureText(str).width)), pad = 2, h = Math.ceil(fs * (latin ? 1.1 : 1.5)) + pad * 2;
      const c = makeCanvas(w + pad * 2, h), g = c.getContext("2d", { willReadFrequently: true });
      g.font = css;
      g.textBaseline = "alphabetic";
      g.fillStyle = "#fff";
      g.fillText(str, pad, pad + Math.round(fs * (latin ? (font === "ps" ? 1 : 0.85) : 1.02)));
      const im = g.getImageData(0, 0, c.width, c.height), p = new Px(c.width, c.height);
      for (let i = 0; i < p.d.length; i++) if (im.data[i * 4 + 3] > (latin ? 110 : 96)) p.d[i] = u32(color);
      if (shadow) {
        const s = p.d.slice(), v = u32(shadow);
        for (let i = 0; i < s.length - c.width - 1; i++) if (s[i] && !s[i + c.width] && !p.d[i + c.width]) p.d[i + c.width] = v;
      }
      if (line) p.outline(line);
      return p.canvas();
    });
  }
  const clipText = (str, font, size, maxW) => {
    let s = String(str || "");
    if (text(s, { font, size }).width <= maxW) return s;
    while (s.length > 1 && text(s + "..", { font, size }).width > maxW) s = s.slice(0, -1);
    return s.trim() + "..";
  };
  /** Up to `max` lines that fit the width. */
  function wrapText(str, font, size, maxW, max) {
    const out = [""];
    for (const w of String(str || "").split(/\s+/).filter(Boolean)) {
      const cur = out[out.length - 1], next = cur ? cur + " " + w : w;
      if (cur && text(next, { font, size }).width > maxW) {
        if (out.length === max) {
          out[max - 1] = clipText(next, font, size, maxW);
          return out;
        }
        out.push(w);
      } else out[out.length - 1] = next;
    }
    return out.map((l) => clipText(l, font, size, maxW)).filter(Boolean);
  }

  /** Fat arcade letters with a bevel, a dithered two-tone face and a deep edge. */
  function fat(str, size, c) {
    return memo(`f|${str}|${size}|${c}`, () => {
      const css = `800 ${size}px "Khel Baloo", "Noto Sans Devanagari", sans-serif`, latin = LATIN.test(str);
      const m = makeCanvas(4, 4).getContext("2d");
      m.font = css;
      const pad = 6, w = Math.ceil(m.measureText(str).width) + pad * 2, up = Math.ceil(size * (latin ? 0.74 : 1.05)), dn = Math.ceil(size * (latin ? 0.06 : 0.42));
      const h = up + dn + pad * 2, cv = makeCanvas(w, h), g = cv.getContext("2d", { willReadFrequently: true });
      g.font = css;
      g.lineJoin = "round";
      g.fillStyle = g.strokeStyle = "#fff";
      g.lineWidth = latin ? (size < 26 ? 0.4 : size / 13) : size / 24;
      g.strokeText(str, pad, pad + up - 1);
      g.fillText(str, pad, pad + up - 1);
      const im = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && im[(y * w + x) * 4 + 3] > 120;
      const deep = Math.max(2, Math.round(size / 11)), p = new Px(w, h + deep + 2);
      const c2 = dark(c, 0.16), c3 = dark(c, 0.5), hi = lite(c, 0.62), mid = pad + up * 0.6;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (on(x, y)) {
            for (let k = 1; k <= deep; k++) if (!on(x, y + k)) p.d[(y + k) * w + x] = u32(c3);
          }
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (on(x, y)) {
            const t = (y - mid) / 7 + 0.5, edge = !on(x, y - 1) || !on(x - 1, y);
            p.d[y * w + x] = u32(edge && y < mid + 4 ? hi : t > BAYER[(y & 3) * 4 + (x & 3)] ? c2 : c);
          }
      return p.outline().canvas();
    });
  }
  /** Letters of a word laid out one by one ({c, x} each), so they can drop in. Other scripts stay whole. */
  function fatWord(str, size, colours) {
    const parts = LATIN.test(str) ? [...str] : [str];
    let x = 0;
    const out = [];
    parts.forEach((ch, i) => {
      if (ch === " ") {
        x += Math.round(size * 0.3);
        return;
      }
      const c = fat(ch, size, colours[i % colours.length]);
      out.push({ c, x });
      x += c.width - (size < 26 ? 11 : 10);
    });
    return { parts: out, width: x + 10, height: out.length ? Math.max(...out.map((o) => o.c.height)) : 0 };
  }
  function fitWord(str, maxW, maxSize, colours, minSize = 14) {
    let s = maxSize;
    while (s > minSize && fatWord(str, s, colours).width > maxW) s -= 2;
    return fatWord(str, s, colours);
  }

  /* ------------------------------ places ------------------------------ */
  // sky from top to horizon, far shapes, ground: [face, light, dark, trim, trim light]
  const PLACES = {
    haldi: { sky: ["#3d9fe6", "#6cc3f2", "#a9e0f6", "#fff2c2"], far: "#8fcdea", hill: "#f5b325", ground: ["#c8623a", "#e58a55", "#9a3f2c", "#ffce3a", "#fff0a0"], gate: "#f4a81d", bounce: "urli" },
    mehendi: { sky: ["#138a86", "#3cb39a", "#8dd8a6", "#eef7bf"], far: "#6cc59a", hill: "#3fa56f", ground: ["#7d4f2c", "#a16b3d", "#57331f", "#5cbf3f", "#b4ea6b"], gate: "#1f9d55", bounce: "drum" },
    sangeet: { sky: ["#190a48", "#3b1482", "#7c22a2", "#ee4f93"], far: "#4a1c93", hill: "#5b2aa8", ground: ["#33156a", "#51279a", "#200a49", "#ff4fa0", "#ffd65c"], gate: "#d92b8a", bounce: "dhol" },
    party: { sky: ["#081a3c", "#10406a", "#1f7a8c", "#ffc28a"], far: "#1d5a7c", hill: "#17486a", ground: ["#16435e", "#2a6a86", "#0b2a42", "#f7c545", "#fff0b0"], gate: "#1c9aa8", bounce: "dhol" },
    sacred: { sky: ["#f0775a", "#f9a268", "#fdcb8c", "#fff3d2"], far: "#eba06f", hill: "#d97b55", ground: ["#a65238", "#cf7a4f", "#7a3230", "#ff9b1f", "#ffe08a"], gate: "#ea6a1f", bounce: "drum" },
    wedding: { sky: ["#4d1a5e", "#a22f6c", "#ec6a62", "#ffc474"], far: "#b04a72", hill: "#8f2f5f", ground: ["#a52a3f", "#d1504f", "#741a3a", "#f7c545", "#fff0b0"], gate: "#cf2140", bounce: "dhol" },
  };
  const placeOf = (name, i = 0) => {
    const n = String(name || "").toLowerCase();
    if (/haldi|pithi|mayra|chaak|bhaat|हल्दी|पीठी/.test(n)) return "haldi";
    if (/mehe?n?di|mehndi|henna|मेहंदी|मेहँदी/.test(n)) return "mehendi";
    if (/sangeet|garba|dandiya|dj|dance|jaago|संगीत|गरबा/.test(n)) return "sangeet";
    if (/reception|cocktail|engage|ring|sagai|party|dinner|after|bachelor|रिसेप्शन|सगाई/.test(n)) return "party";
    if (/wedding|vivah|phera|phere|shaadi|lagna|nikah|anand karaj|muhurt|baraat|varmala|jaimala|शादी|विवाह|फेरे/.test(n)) return "wedding";
    if (/puja|pooja|ganesh|tilak|roka|katha|havan|kirtan|mata|path|पूजा|गणेश|तिलक/.test(n)) return "sacred";
    return ["haldi", "mehendi", "sangeet", "party", "sacred"][i % 5];
  };

  const sky = (k, W, H, ground) =>
    memo(`sky|${k}|${W}|${H}|${ground}`, () => {
      const p = new Px(W, H), c = PLACES[k].sky, n = c.length;
      for (let y = 0; y < H; y++) {
        const v = Math.min(0.9999, Math.max(0, y / ground)) * n - 0.5, i = Math.floor(v), f = v - i;
        for (let x = 0; x < W; x++) {
          const a = Math.max(0, Math.min(n - 1, i)), b = Math.max(0, Math.min(n - 1, i + 1));
          p.d[y * W + x] = u32((f - 0.5) * 3.2 + 0.5 > BAYER[(y & 3) * 4 + (x & 3)] ? c[b] : c[a]);
        }
      }
      if (k === "haldi") p.ell(W - 40, 70, 13, 13, "#fff6cf").ell(W - 40, 70, 10, 10, "#ffe27a");
      if (k === "sacred") p.ell(W / 2, ground - 74, 30, 30, "#fff3c4").ell(W / 2, ground - 74, 25, 25, "#ffe08a");
      if (k === "wedding") p.ell(W - 50, ground - 96, 21, 21, "#ffe2a0").ell(W - 50, ground - 96, 17, 17, "#fff1c4");
      if (k === "sangeet" || k === "party" || k === "wedding") {
        let r = 7;
        for (let i = 0; i < 46; i++) {
          r = (r * 73 + 41) % 9973;
          const x = r % W, y = (r * 7) % Math.round(ground * (k === "wedding" ? 0.35 : 0.6));
          p.set(x, y, i % 5 ? "#e7c6ff" : "#fff6cf");
        }
      }
      if (k === "party") p.ell(38, 62, 12, 12, "#fff3cf").ell(43, 58, 11, 11, c[0]);
      return p.canvas();
    });

  function dome(q, x, y, r, c, c2) {
    // onion dome sitting on y
    q.ell(x, y - r * 0.55, r, r * 0.8, c).poly([[x - r * 0.75, y - r], [x + r * 0.75, y - r], [x, y - r * 1.9]], c);
    q.ell(x + r * 0.35, y - r * 0.45, r * 0.8, r * 0.7, c2, [c]).ell(x - r * 0.2, y - r * 0.62, r * 0.85, r * 0.75, c, [c2]);
    q.rect(x - 0.5, y - r * 1.9 - 5, 1, 6, c);
  }
  /** Far shapes: a palace skyline, temple towers or henna hills. Repeats every 240 px. */
  const far = (k) =>
    memo("far|" + k, () => {
      const p = new Px(240, 150), P = PLACES[k], c = P.far, c2 = dark(c, 0.14), lit = k === "sangeet" || k === "party" ? "#ffd06a" : k === "wedding" ? "#ffc27a" : dark(c, 0.2);
      if (k === "mehendi") {
        for (const [x, r] of [[40, 62], [130, 78], [214, 54], [-26, 54]]) {
          p.ell(x, 150, r * 0.95, r * 1.25, c).ell(x, 150, r * 0.95 - 2, r * 1.25 - 2, lite(c, 0.16), [c]);
          // a henna swirl on the hillside
          let a = 0;
          for (let i = 0; i < 90; i++) {
            const rr = 15 - i * 0.15;
            p.ell(x + Math.cos(a) * rr, 150 - r * 0.72 + Math.sin(a) * rr, 0.9, 0.9, lite(c, 0.4));
            a += 0.21;
          }
          for (let i = 0; i < 9; i++) p.ell(x + Math.cos(i * 0.7) * 21, 150 - r * 0.72 + Math.sin(i * 0.7) * 21, 1.3, 1.3, lite(c, 0.4));
        }
        return p.canvas();
      }
      if (k === "sacred") {
        for (const [x, h, w] of [[34, 92, 22], [84, 122, 28], [132, 84, 20], [196, 108, 25]]) {
          const y = 150 - h;
          for (let j = 0; j < h; j++) {
            const t = j / h, half = w * Math.pow(t, 0.62) * (j % 12 < 2 ? 1.06 : 1);
            p.rect(x - half, y + j, half * 2, 1, c).rect(x + half * 0.35, y + j, half * 0.65, 1, c2);
            if (j % 12 === 0) p.rect(x - half, y + j, half * 2, 1, lite(c, 0.3));
          }
          p.ell(x, y, 4, 2.6, c).rect(x - 0.5, y - 12, 1, 12, c).poly([[x, y - 14], [x + 12, y - 11], [x, y - 7]], "#ff7a1f");
        }
        return p.canvas();
      }
      const B = [[8, 34, 74], [44, 46, 100], [92, 30, 62], [124, 56, 116], [182, 30, 72], [212, 26, 54]];
      for (const [x, w, h] of B) {
        const y = 150 - h;
        p.rect(x, y, w, h, c).rect(x + w - 6, y, 6, h, c2).rect(x - 2, y, w + 4, 3, lite(c, 0.2));
        dome(p, x + w / 2, y, w * 0.32, lite(c, 0.08), c2);
        for (let yy = y + 12; yy < 140; yy += 17)
          for (let xx = x + 6; xx < x + w - 7; xx += 11) if ((xx * 7 + yy * 3) % 5) p.rect(xx, yy + 2, 4, 6, lit).rect(xx + 1, yy, 2, 2, lit);
      }
      return p.canvas();
    });

  /** Nearer shapes, repeating every 200 px. */
  const mid = (k) =>
    memo("mid|" + k, () => {
      const p = new Px(200, 130), P = PLACES[k], c = P.hill;
      if (k === "haldi") {
        for (const [x, r] of [[30, 50], [104, 62], [176, 46], [-24, 46], [230, 50]])
          p.part((q) => {
            q.ell(x, 130, r * 0.92, r, c).ell(x + 6, 134, r * 0.9, r, dark(c, 0.12), [c]).ell(x - 1, 131, r * 0.88, r - 2, c, [dark(c, 0.12)]);
            for (let s = 10; s < r; s += 9)
              for (let a = 0.15; a < 3.1; a += 4.6 / s) {
                const X = x - Math.cos(a) * s * 0.92, Y = 130 - Math.sin(a) * s;
                q.rect(X, Y, 2, 1, "#ffe27a", [c, dark(c, 0.12)]);
              }
          }, dark(c, 0.35));
      } else if (k === "mehendi") {
        for (const [x, h] of [[34, 92], [92, 74], [156, 100]])
          p.part((q) => {
            q.curve([x, 130, x + 5, 130 - h / 2, x + 2, 130 - h], 5, "#a56a3c");
            for (let y = 130 - h + 6; y < 128; y += 6) q.rect(x - 3, y, 12, 1, "#7a4526", ["#a56a3c"]);
          }).part((q) => {
            const X = x + 2, Y = 130 - h;
            for (const [dx, dy, ex, ey] of [[-14, -12, -26, 4], [14, -12, 26, 4], [-16, 0, -22, 18], [16, 0, 22, 18], [-6, -18, -14, -14], [8, -18, 16, -14]]) q.curve([X, Y, X + dx, Y + dy, X + ex, Y + ey], 4.4, "#1f8a4c").curve([X, Y - 1, X + dx, Y + dy - 1, X + ex, Y + ey - 1], 1.2, "#8fdc7a", ["#1f8a4c"]);
            q.ell(X - 2, Y + 3, 2.4, 2.4, "#c9803a").ell(X + 3, Y + 3, 2.4, 2.4, "#c9803a");
          });
      } else if (k === "sacred") {
        // ghat steps with diyas
        for (let i = 0; i < 4; i++) {
          p.rect(0, 130 - (i + 1) * 9, 200, 9, mix(c, "#ffe0a8", i * 0.12)).rect(0, 130 - (i + 1) * 9, 200, 1, lite(c, 0.5));
        }
        for (let i = 0; i < 8; i++) {
          const x = 12 + i * 25, y = 130 - ((i % 4) + 1) * 9;
          p.ell(x, y - 1, 4, 2, "#8a3b2c").rect(x - 1, y - 6, 2, 3, "#ffd65c").set(x, y - 7, "#fff6cf");
        }
      } else if (k === "wedding") {
        for (const x of [8, 108]) {
          p.part((q) => {
            // a line of cusped arches
            q.rect(x, 46, 84, 84, c).rect(x, 46, 84, 3, lite(c, 0.3)).rect(x - 3, 40, 90, 6, "#f3a35e").rect(x - 3, 44, 90, 2, GOLD2);
          }, null);
          for (const ax of [x + 22, x + 62]) {
            const inn = "#5a1648";
            p.rect(ax - 13, 86, 26, 44, inn, [c]).ell(ax, 84, 13, 11, inn, [c]).poly([[ax - 6, 76], [ax + 6, 76], [ax, 66]], inn, [c]);
            for (let i = 0; i < 9; i++) p.ell(ax - 14 + i * 3.5, 76 + Math.sin((i / 8) * Math.PI) * 10, 1.7, 1.7, i % 2 ? "#ffc52e" : "#ff8a1f");
            p.rect(ax - 0.5, 96, 1, 6, GOLD).ell(ax, 105, 3.4, 4, "#ffd06a").ell(ax, 105, 1.6, 2.2, "#fff6cf");
          }
        }
      } else {
        // night: rows of glowing balconies
        for (const x of [0, 70, 140]) {
          const h = x === 70 ? 78 : 60;
          p.rect(x + 6, 130 - h, 46, h, c).rect(x + 4, 130 - h, 50, 4, lite(c, 0.25)).rect(x + 46, 134 - h, 6, h, dark(c, 0.2));
          for (let y = 130 - h + 10; y < 122; y += 20) for (let i = 0; i < 3; i++) p.rect(x + 11 + i * 12, y + 3, 7, 9, "#ffd06a").rect(x + 12 + i * 12, y + 1, 5, 2, "#ffd06a").rect(x + 9 + i * 12, y + 12, 11, 1, "#ffeab0");
        }
      }
      return p.canvas();
    });

  /** Flowers and lamps standing right behind the path, repeating every 160 px. */
  const near = (k) =>
    memo("near|" + k, () => {
      const p = new Px(160, 34);
      const bush = (x, leaf, a, b) =>
        p.part((q) => {
          q.ell(x, 30, 17, 10, leaf).ell(x - 9, 32, 9, 7, leaf).ell(x + 9, 32, 9, 7, leaf).ell(x + 3, 33, 15, 8, dark(leaf, 0.2), [leaf]);
        }).part((q) => {
          for (const [dx, dy, r] of [[-9, 0, 3.6], [-1, -4, 4], [8, -1, 3.6], [-4, 4, 3.2], [5, 5, 3.2]]) q.ell(x + dx, 27 + dy, r, r, a).ell(x + dx - 0.6, 26.4 + dy, r * 0.45, r * 0.45, b, [a]);
        });
      const lamp = (x) =>
        p.part((q) => q.rect(x - 1, 14, 3, 19, GOLD2).ell(x + 0.5, 32, 6, 2, GOLD).ell(x + 0.5, 13, 6, 2.6, GOLD)).part((q) => q.poly([[x - 2, 11], [x + 0.5, 2], [x + 3, 11]], "#ff9b1f").rect(x, 6, 1, 5, "#fff3b0"), null);
      if (k === "haldi") bush(28, "#2f9a4c", "#ff8a1f", "#ffd65c"), bush(104, "#2f9a4c", "#ffc52e", "#fff1a8");
      if (k === "mehendi") bush(34, "#1b7a47", "#f3569a", "#ffd0e4"), bush(112, "#1b7a47", "#ffffff", "#ffe27a");
      if (k === "sangeet") lamp(30), lamp(110);
      if (k === "party") bush(40, "#14655c", "#ff9ec2", "#fff"), lamp(120);
      if (k === "sacred") lamp(24), bush(96, "#4b8a3a", "#ff8a1f", "#ffd65c");
      if (k === "wedding") bush(30, "#5a7a2e", "#ff8a1f", "#ffd65c"), lamp(86), bush(134, "#5a7a2e", "#ffc52e", "#fff1a8");
      return p.canvas();
    });

  const cloud = (c = "#ffffff") =>
    memo("cloud" + c, () => {
      const p = new Px(46, 20);
      p.ell(12, 13, 10, 6, c).ell(22, 9, 10, 8, c).ell(33, 12, 11, 6.5, c).rect(8, 14, 30, 5, c);
      p.rect(4, 16, 38, 3, mix(c, "#7fb6e0", 0.35), [c]).ell(20, 8, 7, 5, lite(c, 0.6), [c]);
      return p.canvas();
    });

  /** Ground, repeating every 48 px: carved sandstone under a cloth trim. */
  const ground = (k, h) =>
    memo(`ground|${k}|${h}`, () => {
      const [c, l, d, t, tl] = PLACES[k].ground, p = new Px(48, h);
      p.rect(0, 0, 48, h, d);
      for (let y = 9, r = 0; y < h; y += 16, r++)
        for (let x = r % 2 ? -12 : 0; x < 48; x += 24) {
          p.rect(x + 1, y, 22, 14, c).rect(x + 1, y, 22, 1, l).rect(x + 1, y, 1, 14, l).rect(x + 1, y + 13, 22, 1, mix(c, d, 0.5));
          // a carved tulip on every other stone
          if ((x / 12 + r) % 2 === 0 || r % 2) {
            const m = mix(c, d, 0.55);
            p.rect(x + 11, y + 6, 2, 5, m).poly([[x + 8, y + 7], [x + 8, y + 3], [x + 10, y + 5], [x + 12, y + 2], [x + 14, y + 5], [x + 16, y + 3], [x + 16, y + 7], [x + 12, y + 9]], m);
          }
        }
      for (let x = 0; x < 48; x += 8) p.ell(x + 4, 7, 4, 4.4, t);
      p.rect(0, 0, 48, 7, t).rect(0, 1, 48, 2, tl).rect(0, 0, 48, 1, OUT);
      if (k === "sangeet") ["#ff4fa0", "#ffd65c", "#3ad6c4", "#8a5bff"].forEach((v, i) => p.rect(i * 12, 1, 12, 6, v).rect(i * 12, 1, 12, 1, lite(v, 0.5)).rect(i * 12 + 11, 1, 1, 6, OUT));
      for (let x = 2; x < 48; x += 8) p.set(x + 2, 8, tl);
      return p.canvas();
    });
  const water = (h, f) =>
    memo(`water${h}|${f}`, () => {
      const p = new Px(48, h);
      for (let y = 0; y < h; y++) p.rect(0, y, 48, 1, y < 3 ? "#9be8ee" : y < 20 ? "#2c9cc4" : y < 44 ? "#1f7bb0" : "#165b92");
      for (let i = 0; i < 16; i++) {
        const y = 7 + ((i * 11) % Math.max(8, h - 10)), x = (i * 17 + (f ? 4 : 0)) % 48;
        p.rect(x, y, 7, 1, "#7fd6e6").rect((x + 9) % 48, y + 1, 3, 1, "#7fd6e6");
      }
      return p.canvas();
    });
  const lotus = () =>
    memo("lotus", () => {
      const p = new Px(34, 18);
      p.part((q) => q.ell(17, 14, 15, 3, "#2f9a4c").rect(6, 13, 12, 1, "#8fdc7a", ["#2f9a4c"]));
      p.part((q) => {
        q.poly([[5, 6], [12, 13], [17, 13]], "#f3569a").poly([[29, 6], [22, 13], [17, 13]], "#f3569a").poly([[10, 3], [17, 13], [13, 13]], "#ff86b8").poly([[24, 3], [17, 13], [21, 13]], "#ff86b8").poly([[17, 0], [21, 8], [17, 13], [13, 8]], "#ffc2dc");
      });
      return p.canvas();
    });
  const flag = (x0, W) =>
    memo(`flag${x0}|${W}`, () => {
      // fairy lights and paper bunting over the night scenes
      const p = new Px(W, 30), cs = ["#ffd65c", "#3ad6c4", "#ff6fb0", "#8ad0ff"];
      for (let x = 0; x < W; x++) p.set(x, 4 + Math.round(Math.sin(((x % 60) / 60) * Math.PI) * 14), "#1a0a33");
      for (let x = 0, i = 0; x < W; x += 12, i++) {
        const y = 4 + Math.round(Math.sin(((x % 60) / 60) * Math.PI) * 14);
        p.rect(x, y + 1, 3, 3, (i + x0) % 3 ? cs[i % 4] : dark(cs[i % 4], 0.5)).set(x + 1, y + 1, "#ffffff");
      }
      return p.canvas();
    });

  /** The bride's home, at the end of the road: 260 wide, the door in the middle. */
  const palace = (H) =>
    memo("palace" + H, () => {
      const p = new Px(300, H), top = H - 190, c = "#f0a07e", c2 = "#d67860", c3 = "#ffd0a8", cream = "#fff0d6";
      p.rect(0, top + 34, 300, H, c).rect(0, top + 30, 300, 5, cream).rect(0, top + 35, 300, 2, GOLD2);
      for (const x of [34, 266]) p.part((q) => dome(q, x, top + 30, 21, cream, "#e6c3a4")).part((q) => q.rect(x - 24, top + 28, 48, 3, GOLD));
      // middle block
      p.part((q) => {
        q.rect(76, top + 14, 148, H, c).rect(76, top + 14, 148, 4, cream).rect(76, top + 18, 148, 2, GOLD2).rect(216, top + 20, 8, H, c2).rect(76, top + 20, 4, H, c3);
        for (let i = 0; i < 6; i++) q.rect(90 + i * 21, top + 26, 14, 14, "#7a2350").ell(97 + i * 21, top + 26, 7, 5, "#7a2350").rect(92 + i * 21, top + 28, 10, 12, "#ffcf74").ell(97 + i * 21, top + 28, 5, 4, "#ffcf74");
        q.rect(76, top + 46, 148, 3, cream).rect(76, top + 49, 148, 1, GOLD2);
      });
      p.part((q) => dome(q, 150, top + 14, 27, cream, "#e6c3a4")).part((q) => q.rect(119, top + 11, 62, 4, GOLD));
      // jharokha windows
      for (const x of [16, 46, 238, 268])
        for (const y of [top + 62, top + 118])
          p.part((q) => {
            q.rect(x - 2, y, 22, 40, cream).ell(x + 9, y, 11, 8, cream);
          }, "#8a3a4a").part((q) => {
            q.rect(x + 1, y + 2, 16, 30, "#7a2350").ell(x + 9, y + 3, 8, 7, "#7a2350");
            for (let i = 0; i < 4; i++) q.rect(x + 2 + i * 4, y + 24, 2, 8, "#ffcf74");
          }, null);
      // door frame
      p.part((q) => {
        q.rect(102, H - 104, 96, 104, cream).ell(150, H - 104, 48, 20, cream).poly([[126, H - 118], [174, H - 118], [150, H - 134]], cream);
      }, "#8a3a4a");
      for (let i = 0; i < 25; i++) {
        const a = (i / 24) * Math.PI;
        p.part((q) => q.ell(150 - Math.cos(a) * 50, H - 104 - Math.sin(a) * 26, 3, 3, i % 2 ? "#ffc52e" : "#ff8a1f"), "#b04a12");
      }
      for (const x of [96, 204]) for (let i = 0; i < 9; i++) p.part((q) => q.ell(x, H - 100 + i * 6, 2.6, 2.6, i % 2 ? "#ffc52e" : "#ff8a1f"), "#b04a12");
      return p.canvas();
    });
  /** The doorway: `open` 0 closed to 1 open, with light behind. 76 wide. */
  const door = (open) =>
    memo("door" + open, () => {
      const W = 76, H = 108, inn = (x, y) => (x - 38) ** 2 / 38 ** 2 + (y - 22) ** 2 / 22 ** 2 <= 1 || y >= 22, p = new Px(W, H);
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          if (!inn(x + 0.5, y + 0.5)) continue;
          const a = Math.atan2(y - 70, x - 38), ray = Math.floor((a + Math.PI) * 5.1) % 2;
          p.set(x, y, ray ? "#fff6cf" : "#ffdc7a");
          const leaf = 38 * (1 - open);
          if (x < leaf || x >= W - leaf) {
            const edge = x < leaf ? leaf - x : x - (W - leaf) + 1, stud = (x + (x < 38 ? 0 : 3)) % 9 === 4 && y % 12 === 6;
            p.set(x, y, edge <= 2 ? "#0b5a5e" : stud ? "#ffd65c" : y % 12 === 0 ? "#0f7378" : "#159097");
          }
        }
      return p.canvas();
    });

  /** The last picture: a mandap at night, room for names above. */
  const mandap = (W, H, gy) =>
    memo(`mandap${W}|${H}|${gy}`, () => {
      const p = new Px(W, H), n = 4, c = ["#170a3e", "#2d1160", "#571a78", "#a32c79"];
      for (let y = 0; y < H; y++) {
        const v = Math.min(0.999, y / gy) * n - 0.5, i = Math.floor(v), f = v - i;
        for (let x = 0; x < W; x++) p.d[y * W + x] = u32(c[Math.max(0, Math.min(3, (f - 0.5) * 3.2 + 0.5 > BAYER[(y & 3) * 4 + (x & 3)] ? i + 1 : i))]);
      }
      let r = 11;
      for (let i = 0; i < 70; i++) {
        r = (r * 73 + 41) % 9973;
        p.set(r % W, (r * 7) % (gy - 90), i % 4 ? "#d9b8ff" : "#fff6cf");
      }
      // skyline
      const s = "#3b1257", s2 = "#ffbf62";
      for (const [x, w, h] of [[-6, 30, 74], [18, 22, 52], [W - 40, 24, 56], [W - 20, 30, 78]]) {
        p.rect(x, gy - h, w, h, s);
        dome(p, x + w / 2, gy - h, w * 0.36, s, "#2b0c45");
        for (let y = gy - h + 10; y < gy - 8; y += 14) for (let i = x + 5; i < x + w - 5; i += 9) p.rect(i, y, 4, 6, s2, [s]);
      }
      p.ell(W / 2, gy - 34, 52, 50, "#c43a72").ell(W / 2, gy - 32, 44, 44, "#e8606a").ell(W / 2, gy - 30, 34, 36, "#ff9a70");
      return p.canvas();
    });
  const mandapFront = (W, H, gy, town) =>
    memo(`mandapF${W}|${H}|${gy}|${town}`, () => {
      const p = new Px(W, H), y = gy - 114, L = 8, R = W - 8;
      for (const x of [L + 8, R - 18])
        p.part((q) => q.rect(x, y + 16, 10, 98, "#cf2140").rect(x, y + 16, 3, 98, "#f0566a").rect(x + 7, y + 16, 3, 98, "#8f1436").rect(x - 3, gy - 7, 16, 7, GOLD)).part((q) => {
          for (let i = 0; i < 16; i++) q.ell(x + 5 + Math.sin(i * 0.9) * 3.4, y + 26 + i * 5.1, 2.8, 2.8, i % 3 ? (i % 2 ? "#ffc52e" : "#ff8a1f") : "#fff3dc");
        });
      p.part((q) => {
        q.poly([[L + 10, y], [R - 10, y], [R, y + 22], [L, y + 22]], "#d8264a").poly([[L + 3, y + 15], [R - 3, y + 15], [R, y + 22], [L, y + 22]], "#a5183f", ["#d8264a"]);
        q.rect(L + 8, y - 1, W - 32, 3, GOLD);
        for (let x = L; x < R - 6; x += 12) q.ell(x + 7, y + 24, 6.6, 6, (x / 12) % 2 ? "#ffc52e" : "#ff9b1f");
        q.rect(L, y + 20, R - L, 3, GOLD);
      });
      for (let x = L + 28; x < R - 26; x += 14) p.part((q) => {
        const n = Math.abs(x - W / 2) > 40 ? 4 : 2;
        for (let i = 0; i < n; i++) q.ell(x, y + 34 + i * 5, 2, 2, i % 2 ? "#ffc52e" : "#ff8a1f");
      });
      const cv = p.canvas();
      if (town) {
        const t = String(town).toUpperCase();
        let w = text(t, { font: "ps", size: 16, color: "#ffe9a8", line: OUT });
        if (w.width > W - 44) w = text(clipText(t, "ps", 8, W - 40), { font: "ps", size: 8, color: "#ffe9a8", line: OUT });
        cv.getContext("2d").drawImage(w, Math.round((W - w.width) / 2), y + 10 - Math.round(w.height / 2) + 1);
      }
      return cv;
    });
  const box = (w, h, face = "#2b0f22", edge = GOLD) => memo(`box${w}|${h}|${face}|${edge}`, () => new Px(w, h).rect(0, 0, w, h, OUT).rect(1, 1, w - 2, h - 2, edge).rect(2, 2, w - 4, h - 4, face).canvas());
  /** The card under the path that tells the event's date, time and place. */
  const paper = (w, h, edge) =>
    memo(`paper${w}|${h}|${edge}`, () => {
      const p = new Px(w, h);
      p.rect(2, 0, w - 4, h, OUT).rect(0, 2, w, h - 4, OUT).rect(2, 1, w - 4, h - 2, "#fff3d6").rect(1, 2, w - 2, h - 4, "#fff3d6").rect(1, h - 4, w - 2, 2, "#ecd2a0").rect(2, h - 2, w - 4, 1, "#ecd2a0");
      p.rect(4, 3, w - 8, 1, edge).rect(4, h - 6, w - 8, 1, edge).rect(3, 4, 1, h - 10, edge).rect(w - 4, 4, 1, h - 10, edge);
      for (const [x, y] of [[4, 4], [w - 7, 4], [4, h - 9], [w - 7, h - 9]]) p.rect(x, y, 3, 3, GOLD).set(x + 1, y + 1, "#e2264d");
      return p.canvas();
    });

  return { layer: makeCanvas, OUT, GOLD, PLACES, Px, memo, clear: () => cache.clear(), person, coin, gift, heart, nazar, bouncer, boat, mare, speaker, gate, text, clipText, wrapText, fat, fatWord, fitWord, sky, far, mid, near, cloud, ground, water, lotus, flag, palace, door, mandap, mandapFront, box, paper, placeOf, dark, lite, mix };
}
