// Builds the workout app (served at /workout) from workout-app/ into public/workout/index.html and public/workout-sw.js.
// Run `npm run build-workout` after editing anything in workout-app/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const src = (f) => readFileSync(new URL(`../workout-app/${f}`, import.meta.url), "utf8");
// The orange square is a CSS gradient, not an SVG <linearGradient>: the mark appears more than once on a page,
// and a gradient id inside a hidden copy (the app before sign-in) leaves every other copy blank.
const LOGO = `<svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true" style="background:linear-gradient(135deg,#FF8A3D,#FF3D5A);border-radius:11px"><path d="M21.5 7.5c1.2 5.4-6.5 7.6-6.5 15.2a6.8 6.8 0 0 0 13.6 0c0-3.4-2-5.6-2-5.6.1 2.3-1 3.6-2.3 3.6 1.2-5.6-1-10.2-2.8-13.2z" fill="#fff"/></svg>`;
// Order matters: later files use what earlier ones define.
const files = ["programs.js", "foods.js", "core.js", "cloud.js", "today.js", "player.js", "progress.js", "food.js", "social.js", "rewards.js", "me.js", "extras.js", "landing.js", "main.js"];
const js = `const LOGO = ${JSON.stringify(LOGO)};\n` + files.map((f) => `/* ===== ${f} ===== */\n${src(f)}`).join("\n");
// The landing page's main version, written into the page itself, so search engines and the first paint see the real
// page. landing.js keeps it when the visitor is signed out and asked for that version (?v=... builds its own).
const landing = vm.runInNewContext(`${src("programs.js")}\n${src("core.js")}\n${src("landing.js")}\n;landingHtml()`, {
  LOGO,
  location: { search: "", pathname: "/workout", hash: "" },
  sessionStorage: { getItem: () => null },
  localStorage: { getItem: () => null, setItem: () => {} },
  URLSearchParams,
  window: {},
  navigator: {},
  document: { documentElement: { dataset: {}, classList: { add() {}, contains: () => false } }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  addEventListener() {},
  setTimeout() {},
  console,
});
const html = src("shell.html")
  .replace('<div id="lp"></div>', () => `<div id="lp" data-pre="main">${landing}</div>`)
  // The shared Pandora fonts and colours (public/brand/pandora.css) come first; landing.css uses them before sign-in only.
  .replace("/*CSS*/", () => readFileSync(new URL("../public/brand/pandora.css", import.meta.url), "utf8") + "\n" + src("style.css") + "\n" + src("landing.css"))
  .replace("/*LOGO*/", () => LOGO)
  .replace("/*APP*/", () => js);
mkdirSync(new URL("../public/workout/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/workout/index.html", import.meta.url), html);
// The worker's version follows the page, so phones pick up each new build. Served from the site root (/workout-sw.js)
// so it may control /workout itself (Hostinger doesn't send the Service-Worker-Allowed header).
const version = createHash("sha256").update(html).digest("hex").slice(0, 12);
writeFileSync(new URL("../public/workout-sw.js", import.meta.url), src("sw.js").replace("/*VERSION*/", version));
console.log(`Wrote public/workout/index.html (${Math.round(html.length / 1024)} KB) and workout-sw.js (${version})`);
