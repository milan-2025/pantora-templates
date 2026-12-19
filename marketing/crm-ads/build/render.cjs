// Render an ad page to a silent MP4, one exact frame at a time.
// usage: node render.cjs <page.html> <timeline.json> <out.mp4> [--fps 30] [--stills 1.5,8,20 --dir shots/]
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const opt = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : d;
};
const [page_, tl_, out] = args;
const fps = +opt("--fps", 30);
const stills = opt("--stills", null);
const scale = +opt("--scale", 1);
const timeline = JSON.parse(fs.readFileSync(tl_, "utf8"));

(async () => {
  const browser = await chromium.launch({ args: ["--force-color-profile=srgb", "--disable-lcd-text"] });
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.addInitScript(`window.__RENDER=true;window.TIMELINE=${JSON.stringify(timeline)};`);
  await page.goto("file://" + path.resolve(page_));
  await page.evaluate(() => window.__ready);
  const shoot = async (t, type) => {
    await page.evaluate((t) => window.setTime(t), t);
    return page.screenshot({ type, quality: type === "jpeg" ? 93 : undefined, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
  };

  if (stills) {
    const dir = opt("--dir", ".");
    fs.mkdirSync(dir, { recursive: true });
    for (const s of stills.split(",")) {
      fs.writeFileSync(path.join(dir, `t${(+s).toFixed(2).padStart(6, "0")}.png`), await shoot(+s, "png"));
    }
    await browser.close();
    return;
  }

  const n = Math.round(timeline.total * fps);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-vf", "scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-tune", "animation",
    "-r", String(fps), "-movflags", "+faststart", out], { stdio: ["pipe", "inherit", "inherit"] });
  const t0 = Date.now();
  for (let f = 0; f < n; f++) {
    const buf = await shoot(f / fps, "jpeg");
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (f % (fps * 10) === 0) console.log(`${path.basename(page_)} ${f}/${n} frames, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on("close", (c) => (c ? j(new Error("ffmpeg " + c)) : r())));
  await browser.close();
  console.log(`${path.basename(page_)} done: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
