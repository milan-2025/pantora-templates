/**
 * Records the how-to video's screens from the real HostBook app, step by step, with demo data.
 *
 * Needs three things running (see README, "How-to video"):
 *   1. the app:       npm run dev                                  (port 3000)
 *   2. the demo API:  npx vitest run --config marketing/hostbook-ads/howto/vitest.config.mts   (port 3999, in-memory data)
 *   3. this script opens the app as https://pandoratemplates.com (a local TLS hop on port 443) so links in it read like the real ones.
 *
 * node marketing/hostbook-ads/howto/capture.cjs   → howto/shots/<step>-<n>.jpg and howto/shots/manifest.js
 *
 * Each frame records where the next tap lands (CSS px on a 390×844 screen), so the video can show the tap.
 * "w" is how long a frame stays, relative to the others in its step; "cut" frames swap without a fade (typing).
 */
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), tls = require("tls"), net = require("net"), { execFileSync } = require("child_process");

const HERE = __dirname, OUT = path.join(HERE, "shots"), WORK = path.join(HERE, "..", "out", ".work");
const SITE = "https://pandoratemplates.com";
const W = 390, H = 844;

/* ---------- demo pieces ---------- */
// A plain specimen card for the guest's ID photo: clearly not a real document.
const ID_IMG = path.join(HERE, "demo-id.jpg");

/* ---------- local https://pandoratemplates.com → localhost:3000 ---------- */
function tlsHop() {
  fs.mkdirSync(WORK, { recursive: true });
  const key = path.join(WORK, "key.pem"), cert = path.join(WORK, "cert.pem");
  if (!fs.existsSync(cert)) execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", key, "-out", cert, "-days", "30", "-subj", "/CN=pandoratemplates.com"], { stdio: "ignore" });
  const server = tls.createServer({ key: fs.readFileSync(key), cert: fs.readFileSync(cert) }, (s) => {
    const up = net.connect(3000, "127.0.0.1"); s.pipe(up).pipe(s);
    s.on("error", () => up.destroy()); up.on("error", () => s.destroy());
  });
  return new Promise((ok, fail) => server.once("error", fail).listen(443, () => ok(server)));
}

(async () => {
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
  const hop = await tlsHop();
  const browser = await chromium.launch({ args: ["--host-resolver-rules=MAP pandoratemplates.com 127.0.0.1", "--ignore-certificate-errors", "--lang=en-GB"], env: { ...process.env, LANG: "en_GB.UTF-8" } }); // day-first dates in date fields
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, ignoreHTTPSErrors: true, locale: "en-IN", timezoneId: "Asia/Kolkata", hasTouch: false });

  // API calls go to the demo API (the real route code on an in-memory database).
  await ctx.route("**/api/hostbook/**", async (r) => {
    const req = r.request(), u = new URL(req.url());
    const res = await fetch("http://localhost:3999" + u.pathname + u.search, { method: req.method(), headers: req.headers(), body: req.method() === "GET" ? undefined : req.postDataBuffer() });
    const body = Buffer.from(await res.arrayBuffer());
    if (res.status >= 400) console.log("  api", req.method(), u.pathname, res.status, body.toString().slice(0, 160));
    await r.fulfill({ status: res.status, headers: Object.fromEntries(res.headers), body });
  });
  // Cloudinary stand-in: uploads are kept in memory and served back.
  const files = new Map();
  await ctx.route("https://api.cloudinary.com/**", async (r) => {
    const raw = r.request().postDataBuffer() ?? Buffer.alloc(0);
    const id = /name="public_id"\r\n\r\n([^\r]+)/.exec(raw.toString("latin1"))?.[1] || `site-${Date.now()}`;
    files.set(id, ID_IMG);
    await r.fulfill({ json: { public_id: id, format: "jpg", resource_type: "image", secure_url: `http://localhost:3999/files/${id}`, bytes: 90000, width: 1000, height: 630 } });
  });
  await ctx.route("http://localhost:3999/files/**", (r) => r.fulfill({ path: ID_IMG, contentType: "image/jpeg" }));

  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("  pageerror", e.message.slice(0, 160)));
  const wait = (ms) => p.waitForTimeout(ms);
  const api = (path, body) => p.evaluate(async ([path, body]) => {
    const r = await fetch("/api/hostbook/" + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: "Bearer " + localStorage.getItem("hb_token") }, body: body ? JSON.stringify(body) : undefined });
    return r.json();
  }, [path, body]);

  /* ---------- recording ---------- */
  const manifest = { screen: [W, H], steps: [] };
  let step = null;
  const begin = (id, phone = "host") => { step = { id, phone, frames: [] }; manifest.steps.push(step); console.log("step", id); };
  const hideDev = () => p.addStyleTag({ content: "nextjs-portal{display:none!important} *{caret-color:transparent!important}" }).catch(() => {});
  async function shoot(opts = {}) {
    await hideDev();
    const f = `${step.id}-${String(step.frames.length).padStart(2, "0")}.jpg`;
    await p.screenshot({ path: path.join(OUT, f), type: "jpeg", quality: 90 });
    step.frames.push({ f, w: opts.w ?? 1, ...(opts.cut ? { cut: true } : {}), ...(opts.zoom ? { zoom: opts.zoom } : {}) });
  }
  const lastFrame = () => step.frames[step.frames.length - 1];
  /** Marks the tap on the frame on screen now, then taps. */
  async function tap(loc, { settle = 700, shot = true, w, click = true } = {}) {
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    if (!b) throw new Error("nothing to tap");
    if (!lastFrame() || lastFrame().tap) await shoot({ w: 0.6 });
    lastFrame().tap = [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
    if (click) await loc.click();
    await wait(settle);
    if (shot) await shoot({ w });
  }
  const centre = async (loc) => { const b = await loc.boundingBox(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; };
  /** Taps a field, then types in a few bursts. "zoom" frames get a close-up of the field in the video. */
  async function typeIn(loc, text, { bursts = 3, w = 0.18 } = {}) {
    await tap(loc, { settle: 250, shot: false });
    const zoom = await centre(loc);
    const n = Math.ceil(text.length / bursts);
    for (let i = 0; i < text.length; i += n) { await loc.pressSequentially(text.slice(i, i + n)); await shoot({ w, cut: true, zoom }); }
    lastFrame().w = 0.5;
  }
  async function scrollBy(dy, { steps = 3, x = W / 2, y = H / 2 } = {}) {
    await p.mouse.move(x, y);
    for (let i = 0; i < steps; i++) { await p.mouse.wheel(0, dy / steps); await wait(160); await shoot({ w: 0.12, cut: true }); }
    lastFrame().w = 0.6; delete lastFrame().cut;
  }
  const goto = async (url, ms = 2500) => { await p.goto(SITE + url); await wait(ms); };
  const readAll = async () => { const all = await api("items"); const ids = (all.items ?? []).filter((i) => i.kind === "notice" && !i.read).map((i) => i.id); if (ids.length) await api("notices/read", { ids }); return all; };
  const nav = (r) => p.locator(`nav a[href="#${r}"]`).last();
  const more = async (label) => { await tap(nav("more"), { w: 0.8 }); await tap(p.getByRole("link", { name: label }).or(p.locator("main a, main button").filter({ hasText: label })).first(), { settle: 1200 }); };

  /* 1. Create your account */
  begin("01-account");
  await goto("/hostbook/app?signup=1");
  await shoot({ w: 0.8 });
  await typeIn(p.getByPlaceholder("e.g. Pine View Stays"), "Pine View Stays");
  await typeIn(p.getByPlaceholder("98765 43210"), "98100 00001", { bursts: 2 });
  await typeIn(p.getByPlaceholder("you@example.com"), "host@example.com", { bursts: 2 });
  await tap(p.getByText("Email me a code"), { settle: 1200, shot: false });
  // In development the code is filled in for you; a host types the one from their email.
  const code = p.locator('input[inputmode="numeric"], input[autocomplete="one-time-code"]').first();
  const value = await code.inputValue();
  await code.fill(""); await shoot({ w: 0.6 });
  const codeAt = await centre(code);
  for (const part of [value.slice(0, 3), value.slice(3)]) { await code.pressSequentially(part); await shoot({ w: 0.25, cut: true, zoom: codeAt }); }
  await tap(p.getByText("Create my HostBook"), { settle: 2500, shot: false });
  // Behind the scenes: the demo account moves to Pro so no screen shows a locked feature.
  await api("checkout", { plan: "pro" }); await api("checkout/verify", {}); await readAll();
  await p.reload(); await wait(2500);
  await shoot({ w: 1.6 });

  /* 2. Add your listing */
  begin("02-listing");
  await tap(p.getByText("Add my first listing"), { settle: 900 });
  await typeIn(p.getByPlaceholder("e.g. 2BHK Sector 20, Panchkula"), "Pine View 2BHK");
  const sheet = p.locator("div.fixed").filter({ hasText: "New listing" }).last();
  const price = sheet.locator("label, div").filter({ hasText: /^Price per night/ }).locator("input").first();
  await price.scrollIntoViewIfNeeded(); await wait(300); await shoot({ w: 0.5 });
  await typeIn(price, "3500", { bursts: 2 });
  await tap(p.getByRole("button", { name: "Guest info & running", exact: true }));
  const wifi = sheet.locator("label, div").filter({ hasText: /^Wi-Fi name/ }).locator("input").first();
  const wifiPass = sheet.locator("label, div").filter({ hasText: /^Wi-Fi password/ }).locator("input").first();
  await typeIn(wifi, "PineView", { bursts: 2 });
  await typeIn(wifiPass, "stay2026", { bursts: 2 });

  /* 3. Connect your Airbnb calendar */
  begin("03-calendar");
  await shoot({ w: 0.4 });
  await tap(p.getByRole("button", { name: "Calendar sync", exact: true }));
  await tap(p.getByText("Calendar link"));
  const link = p.getByPlaceholder("https://www.airbnb.co.in/calendar/ical/…");
  await tap(link, { settle: 200, shot: false });
  await link.fill("https://www.airbnb.co.in/calendar/ical/41598273.ics?s=8f2c"); await link.evaluate((el) => (el.scrollLeft = 0)); await wait(200);
  await shoot({ w: 1.2, zoom: await centre(link) });
  await tap(p.getByRole("button", { name: "Save", exact: true }), { settle: 2500, w: 0.9 });
  await readAll();
  await tap(nav("bookings"), { settle: 1200 });
  await tap(p.getByRole("button", { name: /Sync now/ }).first(), { settle: 3000, w: 2 });

  // Off camera: two earlier December stays with guests, and the payouts on the synced Airbnb bookings (demo numbers).
  {
    const all = await readAll();
    const listing = all.items.find((i) => i.kind === "listing");
    const day = (n) => { const d = new Date(Date.now() + 5.5 * 3600e3 + n * 864e5); return d.toISOString().slice(0, 10); };
    const past = [
      { name: "Arjun Nair", phone: "98470 11223", city: "Kochi", idNumber: "7301 5526 4809", start: -9, end: -6, payout: 10500 },
      { name: "Neha Gupta", phone: "98110 44556", city: "Delhi", idNumber: "5620 4418 7394", start: -5, end: -3, payout: 7000 },
    ];
    for (const g of past) {
      const guest = await api("items", { kind: "guest", data: { name: g.name, phone: g.phone, city: g.city, nationality: "Indian", idType: "Aadhaar", idNumber: g.idNumber } });
      await api("items", { kind: "booking", data: { listingId: listing.id, start: day(g.start), end: day(g.end), guestName: g.name, phone: g.phone, guestIds: [guest.item.id], source: "direct", status: "confirmed", payout: g.payout, adults: 2 } });
    }
    const synced = all.items.filter((i) => i.kind === "booking").sort((a, b) => a.start.localeCompare(b.start));
    for (const [i, b] of synced.entries()) {
      const r = await api("items", { kind: "booking", id: b.id, data: { ...b, payout: [10500, 10500, 7000][i] ?? 7000, ...(i === 0 ? { phone: "98100 22345" } : {}) } });
      if (!r.item) console.log("  booking update:", JSON.stringify(r).slice(0, 200));
    }
    await readAll();
  }

  /* 4. Send the check-in link */
  begin("04-send");
  await p.reload(); await wait(2500); await shoot({ w: 0.6 });
  const first = (await api("items")).items.filter((i) => i.kind === "booking" && i.checkinCode && i.start >= new Date().toISOString().slice(0, 10)).sort((a, b) => a.start.localeCompare(b.start))[0];
  await tap(p.locator("main").getByText(/→/).first(), { settle: 1500 });
  await scrollBy(330);
  await tap(p.getByRole("button", { name: "Send", exact: true }), { settle: 900, w: 1.2 });
  // Tapping it opens WhatsApp with the message ready; the video shows the tap and says so.
  await tap(p.getByText("Check-in link", { exact: true }).last(), { click: false, settle: 0, w: 1.4 });

  /* 5. The guest fills it in (guest's phone) */
  begin("05-guest", "guest");
  await goto(`/hostbook/c/${first.checkinCode}`, 3000);
  await shoot({ w: 0.8 });
  await typeIn(p.locator("input").first(), "Riya Mehta", { bursts: 2 });
  await typeIn(p.getByPlaceholder("98765 43210"), "98100 22345", { bursts: 2 });
  const idno = p.getByPlaceholder("1234 5678 9012");
  await idno.scrollIntoViewIfNeeded(); await wait(250); await shoot({ w: 0.4 });
  await typeIn(idno, "4821 7305 916", { bursts: 2 });
  await idno.pressSequentially("9"); await wait(300); await shoot({ w: 0.7, cut: true, zoom: await centre(idno) });
  const [chooser] = await Promise.all([p.waitForEvent("filechooser"), tap(p.getByText("ID front *"), { settle: 0, shot: false })]);
  await chooser.setFiles(ID_IMG); await wait(2200); await shoot({ w: 0.8 });
  await tap(p.getByText("I agree to the house rules"), { settle: 300 });
  await tap(p.getByText("Send my details"), { settle: 2500, w: 1.8 });

  /* 6. Guests and police register */
  begin("06-register");
  await goto("/hostbook/app#today", 2500); await shoot({ w: 1.2 });
  await readAll();
  await tap(nav("guests"), { settle: 1500, w: 1.2 });
  await more("Police & Form C");
  // The register opens on recent arrivals; the video shows the whole month.
  const dates = p.locator('main input[type="date"]');
  await dates.nth(0).fill("2026-12-01"); await dates.nth(1).fill("2026-12-31");
  await p.evaluate(() => document.activeElement?.blur()); await wait(600);
  await shoot({ w: 1.4 });
  await tap(p.getByRole("button", { name: /Print \/ PDF/ }).first(), { settle: 300, shot: false });
  await p.keyboard.press("Escape").catch(() => {});

  /* 7. Add your caretaker */
  begin("07-team");
  await goto("/hostbook/app#more", 1800); await shoot({ w: 0.5 });
  await tap(p.locator("main a, main button").filter({ hasText: "Team" }).first(), { settle: 1200 });
  await tap(p.getByText("Add person"), { settle: 900 });
  const tsheet = p.locator("div.fixed").filter({ hasText: "Add a team member" }).last();
  await typeIn(tsheet.locator('input[type="email"]'), "ramesh@example.com", { bursts: 2 });
  await typeIn(tsheet.locator('input').nth(1), "Ramesh", { bursts: 2 });
  await tap(tsheet.getByRole("button", { name: "Save", exact: true }), { settle: 1500, w: 1.6 });

  /* 8. Regular tasks */
  begin("08-tasks");
  await goto("/hostbook/app#tasks", 1800); await shoot({ w: 0.5 });
  await tap(p.getByText("Add a task"), { settle: 900 });
  await tap(p.getByRole("button", { name: "AC service", exact: true }), { settle: 400 });
  const every = p.locator('input[type="number"]').first();
  await tap(every, { settle: 200, shot: false }); await every.fill("3"); await shoot({ w: 0.6 });
  const who = p.locator("select").filter({ has: p.locator("option", { hasText: "Me (owner)" }) }).first();
  await tap(who, { settle: 200, shot: false });
  await who.selectOption({ label: await who.locator("option", { hasText: "Ramesh" }).first().innerText() }); await wait(200); await shoot({ w: 0.8 });
  await tap(p.getByRole("button", { name: "Save", exact: true }), { settle: 1500 });
  await tap(p.getByRole("button", { name: "All tasks", exact: true }), { settle: 900, w: 1.6 });

  /* 9. Expenses and profit */
  begin("09-money");
  await goto("/hostbook/app#today", 2200); await shoot({ w: 0.5 });
  await tap(p.getByRole("button", { name: /Expense/ }).first(), { settle: 900 });
  const esheet = p.locator("div.fixed").filter({ hasText: "Add expense" }).last();
  await typeIn(esheet.locator('input[type="number"]').first(), "850", { bursts: 2 });
  const cat = esheet.locator("select").first();
  await tap(cat, { settle: 150, shot: false }); await cat.selectOption({ label: "Maintenance & repairs" }); await wait(200); await shoot({ w: 0.6 });
  await typeIn(esheet.locator('input').nth(2), "Plumber", { bursts: 2 });
  await tap(esheet.getByRole("button", { name: "Save", exact: true }), { settle: 1500, shot: false });
  await readAll();
  await goto("/hostbook/app#money", 3500); await shoot({ w: 2.2 });

  /* 10. Your booking website */
  begin("10-website");
  await goto("/hostbook/app#more", 1800); await shoot({ w: 0.5 });
  await tap(p.locator("main a, main button").filter({ hasText: "Website" }).first(), { settle: 1200 });
  await typeIn(p.getByPlaceholder(/Family homestays/), "Hill-view homestays in Shimla", { bursts: 3 });
  await tap(p.locator("label").filter({ hasText: /^\s*Show\s*$/ }).first(), { settle: 500 });
  await tap(p.getByRole("button", { name: "Save and publish", exact: true }), { settle: 1800 });
  await p.evaluate(() => window.scrollTo(0, 0)); await wait(400); await shoot({ w: 1.8 });

  // A script, not JSON, so the video page can load it from disk (file://) without a server.
  fs.writeFileSync(path.join(OUT, "manifest.js"), `/* Written by capture.cjs. */\nwindow.SHOTS = ${JSON.stringify(manifest, null, 1)};\n`);
  console.log(`${manifest.steps.reduce((n, s) => n + s.frames.length, 0)} frames in ${manifest.steps.length} steps`);
  await browser.close(); hop.close();
})().catch((e) => { console.error(e); process.exit(1); });
