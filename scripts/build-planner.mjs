// Builds the online wedding planner (served at /planner) from planner-app/ into public/planner/index.html.
// Run `npm run build-planner` after editing anything in planner-app/.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";

const src = (f) => readFileSync(new URL(`../planner-app/${f}`, import.meta.url), "utf8");
const seed = src("seed.json").trim();
// Order matters: later files use what earlier ones define.
const js = ["core.js", "io.js", "grid.js", "ui.js", "i18n.js", "cloud.js", "explainer.js", "landing.js", "views1.js", "contacts.js", "bulk.js", "daytools.js", "profiles.js", "invite.js", "apps.js", "pdfinvite.js", "guestapp.js", "tour.js", "views2.js", "notify.js", "qol.js", "pick.js", "money.js", "family.js", "party.js", "wedday.js", "traditions.js", "seating.js", "sangeet.js", "guestids.js", "autowa.js", "pro.js"]
  .map((f) => `/* ===== ${f} ===== */\n${f === "core.js" ? src(f).replace("/*SEED*/null", () => seed) : src(f)}`)
  .join("\n")
  // Start only once every file has run, so a page added by a later file can be opened straight from its address.
  + "\nboot();\n";
// The Hindi dictionary is its own file (public/planner/hi.js), loaded only by people who switch to Hindi. Its
// address carries a hash of its content, so phones fetch the new one after each change.
const hindi = src("hindi.js");
new Function(hindi); // a syntax slip fails the build, not the app
const hiVersion = createHash("sha256").update(hindi).digest("hex").slice(0, 12);
const shell = src("shell.html");
// The landing page's main version, written into the page itself (landing.js's lpMarkup), so search engines and the
// first paint see the real page. landing.js keeps it when the visitor is signed out and asked for that version.
const brand = /<div class="brand">([\s\S]*?)\n {4}<\/div>/.exec(shell)[1];
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const landing = vm.runInNewContext(`${src("landing.js")}\n;lpMarkup(BRAND, "main", "")`, {
  BRAND: brand,
  esc,
  store: { get: () => null, set: () => {} },
  location: { search: "", pathname: "/planner", hash: "" },
  URLSearchParams,
  window: {},
});
const html = shell
  .replace('<div id="lp"><!--LANDING--></div>', () => `<div id="lp" data-pre="main">${landing}</div>`)
  .replace("/*CSS*/", () => src("style.css") + "\n" + src("landing.css") + "\n" + src("explainer.css"))
  .replace("/*APP*/", () => js.replace("/*HIV*/", hiVersion));
mkdirSync(new URL("../public/planner/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/planner/index.html", import.meta.url), html);
writeFileSync(new URL("../public/planner/hi.js", import.meta.url), hindi);
// The offline worker's version follows the page, so phones pick up each new build.
const version = createHash("sha256").update(html).digest("hex").slice(0, 12);
// Served from the site root (/planner-sw.js) so it may control /planner itself: a worker under /planner/ can only
// control /planner/..., and Hostinger doesn't send the Service-Worker-Allowed header that would lift that limit.
const sw = src("sw.js").replace("/*VERSION*/", version);
writeFileSync(new URL("../public/planner-sw.js", import.meta.url), sw);
writeFileSync(new URL("../public/planner/sw.js", import.meta.url), sw);
console.log(`Wrote public/planner/index.html (${Math.round(html.length / 1024)} KB), hi.js (${Math.round(hindi.length / 1024)} KB, ${hiVersion}) and sw.js (${version})`);
