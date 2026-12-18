/* Render an ad page to video frames (Playwright + ffmpeg).
 *
 *   node tools/render.cjs <ad-id>                 -> build/<ad>/video.mp4 (1080x1920, 30fps, no audio) + build/<ad>/meta.json
 *   node tools/render.cjs <ad-id> --stills 3,12.5  -> build/<ad>/still-3.png ... (540x960, for checking)
 *   node tools/render.cjs <ad-id> --meta           -> only build/<ad>/meta.json (sound cues, VO times, music)
 */
const { chromium } = require("playwright");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

(async () => {
  const [id, ...rest] = process.argv.slice(2);
  if (!id) throw new Error("usage: render.cjs <ad-id> [--stills t,t] [--meta]");
  const stillsArg = rest.includes("--stills") ? rest[rest.indexOf("--stills") + 1] : null;
  const metaOnly = rest.includes("--meta");
  const out = path.join(ROOT, "build", id);
  fs.mkdirSync(out, { recursive: true });

  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: stillsArg || metaOnly ? 1 : 2 });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("[page error]", e.message));
  page.on("console", (m) => m.type() === "error" && console.error("[console]", m.text()));
  await page.goto("file://" + path.join(ROOT, "ads", id + ".html") + "?render=1");
  await page.evaluate(async () => { await document.fonts.ready; await new Promise((r) => setTimeout(r, 300)); });
  const meta = await page.evaluate(() => window.__AD__);
  fs.writeFileSync(path.join(out, "meta.json"), JSON.stringify(meta, null, 1));
  if (metaOnly) return browser.close();

  if (stillsArg) {
    for (const t of stillsArg.split(",").map(Number)) {
      await page.evaluate((t) => window.seek(t), t);
      await page.screenshot({ path: path.join(out, `still-${t}.png`) });
    }
    console.log("stills written to", out);
    return browser.close();
  }

  const fps = meta.fps, n = Math.round(meta.dur * fps);
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "19", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.join(out, "video.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => window.seek(t), i / fps);
    const buf = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % 150 === 0) console.log(`${id}: frame ${i}/${n} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  await browser.close();
  console.log(`${id}: video done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
})().catch((e) => { console.error(e); process.exit(1); });
