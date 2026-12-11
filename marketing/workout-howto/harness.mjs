// Opens the real workout app (public/workout, built by `npm run build-workout`) in Playwright with a demo account.
// No server is needed: page files are read from public/ and /api/workout/* is answered here, so the app sees a signed-in
// person on the Pro plan. Used by capture.mjs to film the how-to video.
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import { readFileSync, existsSync, statSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pub = join(here, "..", "..", "public");
export const ORIGIN = "http://localhost:4173";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".json": "application/json" };

export function playwright() {
  const require = createRequire(import.meta.url);
  try { return require("playwright"); } catch { return require(join(execSync("npm root -g").toString().trim(), "playwright")); }
}

const iso = (d) => d.toISOString();
const day = 864e5;

/** What GET /api/workout/me returns for the demo person: Priya, owner of a Pro plan with room for 7. */
export function demoMe(over = {}) {
  const now = Date.now();
  return {
    email: "priya@example.com", name: "Priya", phone: "", rev: 0,
    access: { kind: "owner", status: "active", isPaid: true, canLog: true, plan: { id: "pro", planId: "pro", name: "Pro", price: 1499 }, expiresAt: iso(new Date(now + 330 * day)), daysLeft: 330, photosPerWeek: 7, seats: 7, ownerEmail: "priya@example.com", members: [] },
    plans: [],
    onTime: { completed: 0, logged: 0, streak: 0, best: 0 },
    gifts: [], milestones: [
      { key: "d7", title: "7-day streak", kind: "streak", days: 7, reward: "freeze", amount: 1, note: "A streak freeze" },
      { key: "d30", title: "30 days done", kind: "days", days: 30, reward: "days", amount: 30, note: "A free month" },
    ],
    bonus: { freezes: 1, days: 0, seats: 0 },
    moneyBack: null, referral: null, groups: [],
    buddy: { on: true, status: "none", since: null, name: "", streak: 0 },
    limits: { groupMax: 20, groupsPerPerson: 5, waAfterDays: 7, freeDays: 14 },
    offerText: "", whatsapp: null, vapid: "", refCodeUsed: "", family: false, hasPassword: false,
    ...over,
  };
}

/**
 * A new page with the app at /workout. opts.state is the saved state the server holds (default: a brand-new account),
 * opts.signedIn false shows the landing page and sign-in, opts.me overrides fields of the demo account,
 * opts.clock a date the app runs at (frozen until page.clock moves it), opts.scale the device pixel ratio,
 * opts.api(path, method, body) may answer any call itself (return undefined to fall through).
 */
export async function openApp(browser, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: opts.scale || 3, isMobile: true, hasTouch: true,
    locale: "en-IN", timezoneId: "Asia/Kolkata", serviceWorkers: "block", colorScheme: "light",
  });
  let rev = 0, state = opts.state || {};
  const me = demoMe(opts.me);
  const calls = [];
  await ctx.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request(), url = new URL(req.url());
    if (url.pathname.startsWith("/api/workout/")) {
      const path = url.pathname.slice("/api/workout/".length), m = req.method();
      const body = req.postDataJSON?.() ?? null;
      calls.push(`${m} ${path}`);
      const own = opts.api && (await opts.api(path, m, body));
      const reply = own !== undefined ? own
        : path === "me" ? { ...me, rev }
        // The app keeps its own copy and only takes the server's when it is newer, so saves need not be applied here.
        : path.startsWith("state") && m === "GET" ? (Number(url.searchParams.get("since")) >= rev ? { rev } : { rev, state })
        : path === "state" && m === "PUT" ? (rev++, { rev, gifts: [] })
        : path.startsWith("inbox") ? { items: [] }
        : path === "auth/start" ? { ok: true, email: body?.email }
        : path === "auth/verify" ? { token: "demo-token", email: body?.email, isNew: true }
        : path === "plans" ? { plans: [], reviews: [], freeDays: 14, milestones: [], groupMax: 20 }
        : {};
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(reply) });
    }
    let p = url.pathname;
    // The "leave a review" prompt would pop up over the filming once the demo streak passes 7 days.
    if (p === "/pt-review.js") return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    if (p === "/workout" || p === "/workout/" || p.startsWith("/workout/") && !extname(p)) p = "/workout/index.html";
    const f = join(pub, decodeURIComponent(p));
    if (existsSync(f) && statSync(f).isFile()) return route.fulfill({ status: 200, contentType: TYPES[extname(f)] || "application/octet-stream", body: readFileSync(f) });
    return route.fulfill({ status: 404, body: "" });
  });
  // Anything outside the app (analytics, fonts CDNs) is dropped so filming is offline and deterministic.
  await ctx.route((u) => !u.href.startsWith(ORIGIN), (r) => r.abort());
  if (opts.signedIn !== false) {
    await ctx.addInitScript(() => { localStorage.setItem("wk_token", "demo-token"); localStorage.setItem("wk_email", "priya@example.com"); });
  }
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.warn("  page error:", e.message));
  // opts.clock is the moment the app thinks it is. The clock is frozen there until the caller moves it
  // (page.clock.runFor), so timers, requestAnimationFrame and Date all follow filming time, not wall time.
  if (opts.clock) await page.clock.install({ time: new Date(opts.clock) });
  await page.goto(`${ORIGIN}/workout`);
  await page.evaluate(() => document.fonts.ready);
  return { page, ctx, calls };
}
