/* Photo book: lays out an album from the gallery's photos, lets the couple change it, and makes the print-ready PDF.
   Everything here runs in the couple's browser. Loaded by the dashboard (lib/photos/pages/manage.ts) when its Photo book
   tab opens; the rules the server checks are in lib/photos/book.ts. All page measures are millimetres. */
var PhotoBook = (function () {
  "use strict";
  var BLEED = 3, DPI = 300;
  var SIZES = {
    sq12: { w: 304.8, h: 304.8, n: "12 × 12 in square" },
    sq8: { w: 203.2, h: 203.2, n: "8 × 8 in square" },
    a4: { w: 297, h: 210, n: "A4, sideways" },
  };
  var STYLES = {
    ivory: { n: "Ivory", bg: "#fbf6ec", ink: "#4a2330", acc: "#b08a3c" },
    white: { n: "White", bg: "#ffffff", ink: "#2b2b2b", acc: "#8a8a8a" },
    wine: { n: "Wine", bg: "#3a0f1c", ink: "#f6e7c2", acc: "#d9b25a" },
  };
  var NAMES = { full: "Whole page", frame: "With a border", duo: "Side by side", stack: "One above the other", left: "Big on the left", right: "Big on the right", trio: "Big on top", row3: "Three in a row", quad: "Four", six: "Six", cover: "Photo above the names", coverfull: "Names on the photo" };
  var FOR = { 1: ["frame", "full"], 2: ["duo", "stack"], 3: ["left", "right", "trio", "row3"], 4: ["quad"], 5: ["six"], 6: ["six"] };

  /** The photo places on a page: [x, y, w, h] from the page's trimmed corner. A place on the edge runs into the bleed. */
  function slots(layout, S, n, cap) {
    var W = S.w, H = S.h, B = BLEED, m = Math.min(W, H) * 0.065, g = m * 0.35, bot = cap ? m * 1.75 : m;
    var x = m, y = m, w = W - 2 * m, h = H - m - bot, hw = (w - g) / 2, hh = (h - g) / 2, t = (w - 2 * g) / 3;
    switch (layout) {
      case "full": return [[-B, -B, W + 2 * B, H + 2 * B]];
      case "coverfull": return [[-B, -B, W + 2 * B, H + 2 * B]];
      case "cover": return [[-B, -B, W + 2 * B, H * 0.7 + B]];
      case "chapter": return n ? [[W * 0.5, -B, W * 0.5 + B, H + 2 * B]] : [];
      case "end": return n ? [[W * 0.5 - H * 0.2, H * 0.14, H * 0.4, H * 0.4]] : [];
      case "frame": return [[x, y, w, h]];
      case "duo": return [[x, y, hw, h], [x + hw + g, y, hw, h]];
      case "stack": return [[x, y, w, hh], [x, y + hh + g, w, hh]];
      case "left": return [[-B, -B, W * 0.6 + B, H + 2 * B], [W * 0.6 + g, y, W * 0.4 - g - m, hh], [W * 0.6 + g, y + hh + g, W * 0.4 - g - m, hh]];
      case "right": return [[W * 0.4, -B, W * 0.6 + B, H + 2 * B], [x, y, W * 0.4 - g - m, hh], [x, y + hh + g, W * 0.4 - g - m, hh]];
      case "trio": return [[-B, -B, W + 2 * B, H * 0.58 + B], [x, H * 0.58 + g, hw, H * 0.42 - g - bot], [x + hw + g, H * 0.58 + g, hw, H * 0.42 - g - bot]];
      case "row3": return [0, 1, 2].map(function (i) { return [x + i * (t + g), y, t, h]; });
      case "quad": return [0, 1, 2, 3].map(function (i) { return [x + (i % 2) * (hw + g), y + (i > 1 ? hh + g : 0), hw, hh]; });
      case "six":
        // Five photos: three on top, two wider ones below.
        return [0, 1, 2, 3, 4, 5].slice(0, n === 5 ? 3 : 6).map(function (i) { return [x + (i % 3) * (t + g), y + (i > 2 ? hh + g : 0), t, hh]; })
          .concat(n === 5 ? [[x, y + hh + g, hw, hh], [x + hw + g, y + hh + g, hw, hh]] : []);
    }
    return [];
  }

  var ratio = function (it) { return it && it.w && it.h ? it.w / it.h : 1.5; };
  /** How much of a photo is lost when it fills a place (0 = none). */
  function loss(r, slot) { var s = slot[2] / slot[3]; return 1 - Math.min(r / s, s / r); }

  /** The layout that cuts the least off these photos, and the order that suits it (the first place is the big one). */
  function best(items, S, cap, only) {
    var top = null;
    (only || FOR[items.length] || []).forEach(function (l) {
      var tries = [items];
      if (/^(left|right|trio)$/.test(l)) tries = items.map(function (it, i) { return [it].concat(items.filter(function (_, k) { return k !== i; })); });
      tries.forEach(function (list, i) {
        var sl = slots(l, S, list.length, cap);
        // A single photo in a border keeps its own shape, so nothing is cut; a whole page is nicer when it nearly fits.
        var c = l === "frame" ? 0.16 : sl.reduce(function (a, s, k) { return a + loss(ratio(list[k]), s); }, 0) / sl.length;
        c += i * 0.012;
        if (!top || c < top.c - 1e-9) top = { c: c, l: l, items: list };
      });
    });
    return top;
  }

  /** Spreads n picks evenly over a list, so a function's photos come from its whole length. */
  function spread(list, n) {
    if (n >= list.length) return list.slice();
    var out = [];
    for (var i = 0; i < n; i++) out.push(list[Math.floor(((i + 0.5) * list.length) / n)]);
    return out;
  }
  /** Which photos of each album go in: every album gets some, bigger ones more. Returns [{a, items}]. */
  function choose(albums, items, total) {
    var by = albums.map(function (a) { return { a: a, all: items.filter(function (it) { return it.a === a.id; }) }; }).filter(function (x) { return x.all.length; });
    var sum = by.reduce(function (s, x) { return s + Math.sqrt(x.all.length); }, 0);
    by.forEach(function (x) { x.n = Math.min(x.all.length, Math.max(1, Math.round((total * Math.sqrt(x.all.length)) / sum))); });
    // Small albums may leave places over: give them to the albums that still have photos.
    var left = total - by.reduce(function (s, x) { return s + x.n; }, 0);
    while (left > 0 && by.some(function (x) { return x.n < x.all.length; })) by.forEach(function (x) { if (left > 0 && x.n < x.all.length) { x.n++; left--; } });
    return by.map(function (x) {
      var sharp = x.all.filter(function (it) { return Math.max(it.w || 0, it.h || 0) >= 1400; });
      return { a: x.a, items: spread(sharp.length >= x.n ? sharp : x.all, x.n) };
    });
  }

  var RHYTHM = [1, 3, 2, 4, 1, 2, 3, 2];
  var put = function (it) { return [it.i, 0.5, ratio(it) < 0.95 ? 0.36 : 0.5]; }; // faces sit in the upper part of upright photos
  /** A whole book from the gallery: cover, a chapter for each album, photo pages, and a closing page. */
  function auto(o) {
    var S = SIZES[o.size], ok = o.items.filter(function (it) { return it.k === "photo" && it.s === "ready"; });
    // The cover photo isn't used again inside.
    var cov = ok.find(function (it) { return it.i === o.cover; }) || ok[0], pages = [];
    var picked = choose(o.albums, ok.filter(function (it) { return it !== cov; }), Math.max(4, Math.round((o.pages - 2) * 2)));
    pages.push({ t: "cover", l: "cover", p: cov ? [put(cov)] : [], c: o.names, s: o.date || "" });
    var beat = 0;
    picked.forEach(function (x) {
      var list = x.items.slice();
      if (picked.length > 1 && list.length > 2) {
        // The chapter's half page is tall: an upright photo suits it.
        var k = list.findIndex(function (it) { return ratio(it) < 0.95; }), first = list.splice(k < 0 ? 0 : k, 1)[0];
        pages.push({ t: "chapter", l: "chapter", p: [put(first)], c: x.a.name });
      }
      while (list.length) {
        var n = Math.min(RHYTHM[beat++ % RHYTHM.length], list.length);
        if (list.length - n === 1 && n < 4) n++;
        var b = best(list.splice(0, n), S, false);
        pages.push({ t: "photos", l: b.l, p: b.items.map(put) });
      }
    });
    pages.push({ t: "end", l: "end", p: [], c: "With love", s: o.names });
    return { size: o.size, style: o.style, pages: even(pages, S, ok) };
  }
  /** Printed sheets have two sides, so the number of pages must be even: one busy page becomes two. */
  function even(pages, S, items) {
    if (pages.length % 2 === 0) return pages;
    var by = index(items);
    for (var i = pages.length - 1; i > 0; i--) if (pages[i].t === "photos" && pages[i].p.length > 1) {
      var ph = pages[i].p, cut = Math.ceil(ph.length / 2);
      var mk = function (p) { return { t: "photos", l: best(p.map(function (q) { return by[q[0]]; }), S, false, FOR[p.length]).l, p: p }; };
      pages.splice(i, 1, mk(ph.slice(0, cut)), mk(ph.slice(cut)));
      return pages;
    }
    pages.splice(pages.length - 1, 0, { t: "chapter", l: "chapter", p: [], c: "" });
    return pages;
  }
  function index(items) { var o = {}; items.forEach(function (it) { o[it.i] = it; }); return o; }

  /** The part of a photo (in its own pixels) that shows in a place, centred on (fx, fy). */
  function crop(iw, ih, sw, sh, fx, fy) {
    var k = Math.min(iw / sw, ih / sh), w = sw * k, h = sh * k;
    return [(iw - w) * fx, (ih - h) * fy, w, h];
  }
  /** Where a photo really lands: a single photo with a border keeps its shape inside the border. */
  function place(page, slot, it) {
    if (page.l !== "frame" || !it) return slot;
    var r = ratio(it), w = Math.min(slot[2], slot[3] * r), h = w / r;
    return [slot[0] + (slot[2] - w) / 2, slot[1] + (slot[3] - h) / 2, w, h];
  }

  var SERIF = '"Cormorant Garamond","Noto Serif Devanagari",Mukta,Georgia,serif';
  /** Writes centred text that shrinks to fit; long text goes on two lines. Returns the height used. */
  function write(x, text, cx, y, size, max, color, font) {
    if (!text) return 0;
    var set = function (s) { x.font = font + " " + s + "px " + SERIF; };
    x.fillStyle = color; x.textAlign = "center"; x.textBaseline = "alphabetic"; set(size);
    var lines = [text];
    if (x.measureText(text).width > max && text.indexOf(" ") > 0) {
      var words = text.split(" "), bestK = 1, wide = Infinity;
      for (var k = 1; k < words.length; k++) { var w = Math.max(x.measureText(words.slice(0, k).join(" ")).width, x.measureText(words.slice(k).join(" ")).width); if (w < wide) { wide = w; bestK = k; } }
      lines = [words.slice(0, bestK).join(" "), words.slice(bestK).join(" ")];
    }
    var widest = Math.max.apply(null, lines.map(function (l) { return x.measureText(l).width; }));
    if (widest > max) { size *= max / widest; set(size); }
    lines.forEach(function (l, i) { x.fillText(l, cx, y + i * size * 1.08); });
    return lines.length * size * 1.08;
  }

  /** Draws a page. draw(photo, i) paints one photo into its place and may be asynchronous; o.k = pixels per mm; o.b = the bleed shown. */
  function paint(x, page, book, by, o, draw) {
    var S = SIZES[book.size], st = STYLES[book.style], k = o.k, W = S.w * k, H = S.h * k;
    x.save(); x.translate(o.b * k, o.b * k);
    x.fillStyle = st.bg; x.fillRect(-BLEED * k, -BLEED * k, W + 2 * BLEED * k, H + 2 * BLEED * k);
    var ps = page.p.filter(function (p) { return by[p[0]]; }), sl = slots(page.l, S, ps.length, !!page.c && page.t === "photos");
    var chain = Promise.resolve();
    ps.slice(0, sl.length).forEach(function (p, i) {
      var r = place(page, sl[i], by[p[0]]).map(function (v) { return v * k; });
      var one = function () { return draw(p, r, i); };
      if (o.wait) chain = chain.then(one); else one();
    });
    var words = function () {
      var m = Math.min(W, H), line = function (y, w) { x.fillStyle = st.acc; x.fillRect(W / 2 - w / 2, y, w, Math.max(1, 0.35 * k)); };
      if (page.l === "cover") {
        var y = H * 0.7 + m * 0.12, used = write(x, page.c, W / 2, y, m * 0.085, W * 0.86, st.ink, "600");
        if (page.s) { line(y + used - m * 0.045, m * 0.14); write(x, page.s, W / 2, y + used + m * 0.012, m * 0.034, W * 0.8, st.ink, "500"); }
      } else if (page.l === "coverfull") {
        var g = x.createLinearGradient(0, H * 0.5, 0, H + BLEED * k); g.addColorStop(0, "rgba(20,8,12,0)"); g.addColorStop(1, "rgba(20,8,12,.78)");
        x.fillStyle = g; x.fillRect(-BLEED * k, H * 0.5, W + 2 * BLEED * k, H * 0.5 + BLEED * k);
        var u = write(x, page.c, W / 2, H * 0.84, m * 0.095, W * 0.88, "#fff", "600"); write(x, page.s, W / 2, H * 0.84 + u - m * 0.03, m * 0.036, W * 0.8, "#fff", "500");
      } else if (page.l === "chapter") {
        var cx = ps.length ? W * 0.25 : W / 2; write(x, page.c, cx, H * 0.5, m * 0.085, (ps.length ? W * 0.5 : W) * 0.8, st.ink, "600");
        x.fillStyle = st.acc; if (page.c) x.fillRect(cx - m * 0.05, H * 0.5 + m * 0.11, m * 0.1, Math.max(1, 0.35 * k));
        write(x, page.s, cx, H * 0.5 + m * 0.17, m * 0.032, (ps.length ? W * 0.5 : W) * 0.78, st.ink, "500");
      } else if (page.l === "end") {
        var ey = ps.length ? H * 0.68 : H * 0.48, eu = write(x, page.c, W / 2, ey, m * 0.075, W * 0.8, st.ink, "italic 500");
        write(x, page.s, W / 2, ey + eu, m * 0.036, W * 0.8, st.ink, "500");
      } else if (page.c && page.l !== "full") {
        // With a big photo down one side, the words sit under the small ones, not across it.
        var side = page.l === "left" ? 0.8 : page.l === "right" ? 0.2 : 0;
        write(x, page.c, side ? W * side : W / 2, H - m * (side ? 0.065 : 0.047), m * (side ? 0.026 : 0.03), W * (side ? 0.32 : 0.86), st.ink, "500");
      }
      else if (page.c) {
        var fg = x.createLinearGradient(0, H * 0.84, 0, H + BLEED * k); fg.addColorStop(0, "rgba(20,8,12,0)"); fg.addColorStop(1, "rgba(20,8,12,.7)");
        x.fillStyle = fg; x.fillRect(-BLEED * k, H * 0.84, W + 2 * BLEED * k, H * 0.16 + BLEED * k); write(x, page.c, W / 2, H - m * 0.045, m * 0.032, W * 0.86, "#fff", "500");
      }
      x.restore();
    };
    if (o.wait) return chain.then(words);
    words(); return null;
  }

  /** Dots per inch a photo would print at in its place, from the copy we have. Full-size originals are always enough. */
  function sharpness(it, slot) { if (!it || it.o || !it.w) return 999; return Math.round(Math.min(it.w / slot[2], it.h / slot[3]) * 25.4); }
  function softOnes(book, by) {
    var S = SIZES[book.size], n = 0;
    book.pages.forEach(function (pg) { var ps = pg.p.filter(function (p) { return by[p[0]]; }), sl = slots(pg.l, S, ps.length, !!pg.c); ps.forEach(function (p, i) { if (sl[i] && sharpness(by[p[0]], place(pg, sl[i], by[p[0]])) < 130) n++; }); });
    return n;
  }

  /** Puts finished JPEG pages into one PDF. pages: [{jpg: Blob, w, h}] in pixels. o: {W, H} page size in mm with bleed, b: the bleed. */
  function pdf(pages, o) {
    var parts = [], off = [], len = 0, pt = function (mm) { return Math.round((mm * 72 / 25.4) * 1000) / 1000; };
    var add = function (x) { parts.push(x); len += typeof x === "string" ? x.length : x.size; };
    var obj = function (n, body) { off[n] = len; add(n + " 0 obj\n" + body + "\nendobj\n"); };
    var W = pt(o.W), H = pt(o.H), b = pt(o.b), n = pages.length;
    var hex = "FEFF" + Array.prototype.map.call(String(o.title || "Photo book"), function (c) { return c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0"); }).join("");
    add("%PDF-1.4\n");
    obj(1, "<</Type/Catalog/Pages 2 0 R>>");
    obj(2, "<</Type/Pages/Count " + n + "/Kids[" + pages.map(function (_, i) { return 4 + i * 3 + " 0 R"; }).join(" ") + "]>>");
    obj(3, "<</Title<" + hex + ">/Creator(Pandora Templates)/Producer(Pandora Templates)>>");
    pages.forEach(function (p, i) {
      var a = 4 + i * 3, c = "q " + W + " 0 0 " + H + " 0 0 cm /I Do Q";
      obj(a, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 " + W + " " + H + "]/BleedBox[0 0 " + W + " " + H + "]/TrimBox[" + b + " " + b + " " + pt(o.W - o.b) + " " + pt(o.H - o.b) + "]/Resources<</XObject<</I " + (a + 2) + " 0 R>>>>/Contents " + (a + 1) + " 0 R>>");
      obj(a + 1, "<</Length " + c.length + ">>\nstream\n" + c + "\nendstream");
      off[a + 2] = len;
      add(a + 2 + " 0 obj\n<</Type/XObject/Subtype/Image/Width " + p.w + "/Height " + p.h + "/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length " + p.jpg.size + ">>\nstream\n");
      add(p.jpg); add("\nendstream\nendobj\n");
    });
    var start = len, count = 4 + n * 3;
    add("xref\n0 " + count + "\n0000000000 65535 f \n");
    for (var i = 1; i < count; i++) add(String(off[i]).padStart(10, "0") + " 00000 n \n");
    add("trailer\n<</Size " + count + "/Root 1 0 R/Info 3 0 R>>\nstartxref\n" + start + "\n%%EOF\n");
    return new Blob(parts, { type: "application/pdf" });
  }

  /** Makes the print file, one page and one photo at a time so phones don't run out of memory. o: {bleed, title, get(it) → image, onPage(i, n), stopped()} */
  function make(book, by, o) {
    var S = SIZES[book.size], b = o.bleed ? BLEED : 0, k = (o.dpi || DPI) / 25.4, w = Math.round((S.w + 2 * b) * k), h = Math.round((S.h + 2 * b) * k), out = [], failed = 0, total = book.pages.reduce(function (a, p) { return a + p.p.length; }, 0);
    var c = document.createElement("canvas"); c.width = w; c.height = h; var x = c.getContext("2d"); x.imageSmoothingQuality = "high";
    var step = function (i) {
      if (o.stopped && o.stopped()) return Promise.reject(new Error("Stopped"));
      if (i >= book.pages.length) { c.width = c.height = 1; if (failed && failed >= total) throw new Error("Couldn't load your photos. Check your connection and try again."); return { blob: pdf(out, { W: S.w + 2 * b, H: S.h + 2 * b, b: b, title: o.title }), failed: failed }; }
      if (o.onPage) o.onPage(i, book.pages.length);
      return paint(x, book.pages[i], book, by, { k: k, b: b, wait: true }, function (p, r) {
        return o.get(by[p[0]], r).then(function (im) {
          var q = crop(im.width, im.height, r[2], r[3], p[1], p[2]); x.drawImage(im, q[0], q[1], q[2], q[3], r[0], r[1], r[2], r[3]); if (im.close) im.close();
        }, function () { failed++; x.fillStyle = "#8883"; x.fillRect(r[0], r[1], r[2], r[3]); });
      }).then(function () { return new Promise(function (res, rej) { c.toBlob(function (j) { j ? res(j) : rej(new Error("This device ran out of memory. Try on a computer.")); }, "image/jpeg", 0.92); }); })
        .then(function (j) { out.push({ jpg: j, w: w, h: h }); return step(i + 1); });
    };
    return step(0);
  }

  return { BLEED: BLEED, SIZES: SIZES, STYLES: STYLES, NAMES: NAMES, FOR: FOR, slots: slots, best: best, auto: auto, even: even, choose: choose, crop: crop, place: place, paint: paint, softOnes: softOnes, sharpness: sharpness, pdf: pdf, make: make, index: index, put: put };
})();
