// Films the real workout app for the how-to video, one frame at a time.
//
//   node marketing/workout-howto/capture.mjs [A] [B]
//
// The app runs on a fake clock: each frame moves its timers, requestAnimationFrame, Date and every CSS animation and
// transition forward by exactly 1/30 s, then takes a screenshot. So the footage is smooth and the same every time,
// however slow the machine. Taps are real touch events; the composer draws the finger.
//
// Clip A: a new account, from picking a challenge to finishing the first workout and ticking checkpoints.
// Clip B: the same app eleven days in (sample data from seed.mjs), touring Progress, Food, Together and Rewards.
// Writes out/frames/<clip>/00001.jpg… and out/frames/<clip>/marks.json (named moments, taps and the frame count).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { openApp, playwright } from "./harness.mjs";
import { day12State } from "./seed.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const FPS = 30, SCALE = 2;
const MORNING = "2026-12-14T07:40:00+05:30";

class Recorder {
  constructor(page, dir) { Object.assign(this, { page, dir, n: 0, ms: 0, marks: {}, taps: [] }); }
  /** Moves the app on by one frame and saves a screenshot of it. */
  async frame() {
    this.n++;
    // Whole milliseconds that add up to exactly 1/30 s per frame.
    this.ms += 1000 / FPS;
    const step = Math.round(this.ms);
    this.ms -= step;
    await this.page.clock.runFor(step);
    await this.page.evaluate(() => {
      // Pin every CSS animation and transition to the fake clock: note when each was first seen, then set its time.
      const now = performance.now(), seen = (window.__seen ||= new WeakMap());
      for (const a of document.getAnimations()) {
        if (!seen.has(a)) { seen.set(a, now - 1000 / 60); a.pause(); }
        const t = now - seen.get(a), end = a.effect?.getComputedTiming().endTime ?? Infinity;
        if (end !== Infinity && t >= end) a.finish(); else a.currentTime = t;
      }
    });
    await this.page.screenshot({ path: join(this.dir, `${String(this.n).padStart(5, "0")}.jpg`), type: "jpeg", quality: 90, caret: "initial" });
  }
  async hold(sec) { for (let i = 0, k = Math.round(sec * FPS); i < k; i++) await this.frame(); }
  mark(name) { this.marks[name] = this.n; }
  async box(sel) {
    const el = this.page.locator(sel).first();
    await el.waitFor({ state: "attached", timeout: 5000 });
    const b = await el.boundingBox();
    if (!b) throw new Error(`not visible: ${sel}`);
    return b;
  }
  /**
   * Scrolls smoothly so sel sits at `at` (0 = top of the screen, 1 = bottom). Whatever holds it scrolls: a sheet or
   * the page.
   */
  async reveal(sel, at = 0.4, sec = 0.7) {
    const b = await this.box(sel);
    await this.page.evaluate((sel) => {
      let el = document.querySelector(sel).parentElement;
      while (el && el !== document.body) {
        const o = getComputedStyle(el).overflowY;
        if ((o === "auto" || o === "scroll") && el.scrollHeight > el.clientHeight + 1) break;
        el = el.parentElement;
      }
      window.__sc = el && el !== document.body ? el : document.scrollingElement;
    }, sel);
    await this.scroll(b.y - 844 * at, sec);
  }
  /** Scrolls the page to y. */
  async scrollTo(y, sec) {
    await this.page.evaluate(() => { window.__sc = document.scrollingElement; });
    await this.scroll(y - (await this.page.evaluate(() => scrollY)), sec);
  }
  async scroll(dy, sec) {
    const [from, max] = await this.page.evaluate(() => [__sc.scrollTop, __sc.scrollHeight - __sc.clientHeight]);
    const y = Math.min(Math.max(0, from + dy), max);
    if (Math.abs(y - from) < 2) return;
    const k = Math.max(1, Math.round(sec * FPS));
    for (let i = 1; i <= k; i++) {
      const p = i / k, e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      await this.page.evaluate((v) => { __sc.style.scrollBehavior = "auto"; __sc.scrollTop = v; }, from + (y - from) * e);
      await this.frame();
    }
  }
  /** A finger tap on sel: the finger lands, the app gets the touch, then `after` seconds play out. */
  async tap(sel, after = 0.5) {
    const b = await this.box(sel), x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (y < 30 || y > 844 - 30) throw new Error(`tap target off screen (y ${Math.round(y)}): ${sel}`);
    this.taps.push({ f: this.n, x: Math.round(x), y: Math.round(y) });
    await this.hold(0.12);
    await this.page.touchscreen.tap(x, y);
    await this.hold(after);
  }
  async type(text, perKey = 0.11) {
    for (const ch of text) { await this.page.keyboard.type(ch); this.taps.push({ f: this.n, key: true }); await this.hold(perKey); }
  }
  save() { writeFileSync(join(this.dir, "marks.json"), JSON.stringify({ fps: FPS, scale: SCALE, frames: this.n, marks: this.marks, taps: this.taps }, null, 1)); }
}

async function clip(browser, name, opts, script) {
  const dir = join(here, "out", "frames", name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const { page, ctx } = await openApp(browser, { clock: MORNING, scale: SCALE, ...opts });
  await page.clock.runFor(1500); // let the app load its account and draw the first screen
  const r = new Recorder(page, dir);
  await script(r, page);
  r.save();
  await ctx.close();
  console.log(`clip ${name}: ${r.n} frames (${(r.n / FPS).toFixed(1)} s)`);
}

// ---------- Clip A: first day ----------
async function firstDay(r, page) {
  r.mark("wizard");
  await r.hold(1.4);
  await r.tap('.opt[data-p="home"]', 0.6);
  await r.reveal("#w-n", 0.82, 0.8);
  await r.tap("#w-n", 0.5);
  r.mark("length");
  await r.hold(0.5);
  await r.tap('#w-len button:has-text("30 days")', 0.9);
  await r.tap("#w-n", 0.5);
  r.mark("goals");
  await r.hold(0.4);
  await r.tap("#w-name", 0.3);
  await r.type("Priya");
  await r.hold(1.2);
  r.mark("start");
  await r.tap("#w-go", 2.4);

  r.mark("checkin");
  await r.hold(1.2);
  await r.tap('button:has-text("7 h")', 0.8);
  await r.tap('button:has-text("🙂")', 2.4);
  r.mark("toplay");
  await r.reveal('[data-act="play"]', 0.62, 0.8);
  await r.hold(1.3);
  await r.tap('[data-act="play"]', 0.2);

  r.mark("player");
  await r.hold(3.2);
  await r.tap("#pl-pp", 1.1);
  await r.tap("#pl-pp", 0.8);
  await r.tap("#pl-next", 0.9); // to the rest
  await r.tap("#pl-next", 2.0); // and on to the next move

  // The rest of the workout happens off camera, in a cut: 17 minutes pass, then the remaining moves are skipped.
  await page.clock.fastForward(17 * 60000);
  for (let i = 0; i < 80 && (await page.locator("#pl-x").count()); i++) {
    await page.evaluate(() => document.querySelector("#pl-next")?.click());
    await page.clock.runFor(400);
  }
  if (await page.locator("#pl-x").count()) throw new Error("the workout didn't finish");
  await page.evaluate(() => { window.__seen = new WeakMap(); });
  r.mark("done");
  await r.hold(2.6);
  await r.tap('[data-act="rpe"][data-v="ok"]', 1.3);

  r.mark("checkpoints");
  await r.reveal('[data-act="cp"][data-k="water"]', 0.42, 0.9);
  await r.hold(0.5);
  for (let i = 0; i < 3; i++) await r.tap('[data-act="cp"][data-k="water"]', 0.45);
  await r.hold(0.4);
  await r.tap('[data-act="cp"][data-k="steps"]', 0.8);
  await r.tap('#st-q button[data-v="8000"]', 0.6);
  await r.tap("#st-ok", 1.0);
  r.mark("quests");
  await r.reveal('[data-act="chest"]', 0.5, 0.8);
  await r.hold(2.6);
}

// ---------- Clip B: eleven days in ----------
async function dayTwelve(r) {
  r.mark("today");
  await r.hold(2.6);
  r.mark("progress");
  await r.tap('[data-r="progress"]', 1.4);
  await r.scrollTo(620, 1.6);
  await r.hold(1.2);
  r.mark("food");
  await r.tap('[data-r="food"]', 2.9);
  r.mark("together");
  await r.tap('[data-r="together"]', 3.0);
  r.mark("rewards");
  await r.tap('[data-r="rewards"]', 1.2);
  await r.scrollTo(700, 1.6);
  await r.hold(1.4);
}

const want = process.argv.slice(2);
const { chromium } = playwright();
const browser = await chromium.launch();
if (!want.length || want.includes("A")) await clip(browser, "A", {}, firstDay);
if (!want.length || want.includes("B")) {
  await clip(browser, "B", { state: day12State("2026-12-14"), me: { onTime: { completed: 10, logged: 11, streak: 11, best: 11 } } }, dayTwelve);
}
await browser.close();
