/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Opens every page in the live sitemap in a real (headless) phone browser and reports pages that show an
 * error screen, fail to load, or are missing one of their script/style files.
 *
 *   node scripts/check-live.cjs [https://pandoratemplates.com]
 *
 * Needs Playwright with Chromium (see .github/workflows/live-check.yml). Exits 1 when any page fails twice.
 */
const { chromium, devices } = require("playwright");

const SITE = (process.argv[2] || "https://pandoratemplates.com").replace(/\/$/, "");
const ERROR_TEXT = /This page couldn.t load|This page didn.t open properly|Application error|Internal Server Error/i;
const PARALLEL = 4;

async function pageList() {
  const res = await fetch(`${SITE}/sitemap.xml`);
  if (!res.ok) throw new Error(`sitemap.xml answered ${res.status}`);
  const urls = [...(await res.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  // Check the live host even if the sitemap names another, and always include the homepage.
  const paths = [...new Set(["/", ...urls.map((u) => new URL(u).pathname)])];
  return paths;
}

async function checkPage(browser, path) {
  const context = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await context.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(`script error: ${String(e.message || e).split("\n")[0].slice(0, 160)}`));
  page.on("response", (r) => {
    const u = r.url();
    if (r.status() >= 400 && u.startsWith(SITE) && u.includes("/_next/static/")) problems.push(`${r.status()} ${u.slice(SITE.length)}`);
  });
  try {
    const res = await page.goto(SITE + path, { waitUntil: "load", timeout: 45_000 });
    if (!res) problems.push("no response");
    else if (res.status() >= 400) problems.push(`page answered ${res.status()}`);
    await page.waitForTimeout(2000);
    const text = await page.evaluate(() => document.body?.innerText || "");
    if (ERROR_TEXT.test(text)) problems.push(`shows an error screen: "${text.match(ERROR_TEXT)[0]}"`);
  } catch (e) {
    problems.push(`did not load: ${String(e.message || e).split("\n")[0].slice(0, 160)}`);
  } finally {
    await context.close();
  }
  return problems;
}

(async () => {
  const paths = await pageList();
  console.log(`Checking ${paths.length} pages on ${SITE}`);
  const browser = await chromium.launch();
  const failed = [];
  const queue = [...paths];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let path = queue.shift(); path; path = queue.shift()) {
        let problems = await checkPage(browser, path);
        if (problems.length) problems = await checkPage(browser, path); // one retry for network blips
        console.log(`${problems.length ? "FAIL" : "ok  "} ${path}${problems.length ? "\n       " + problems.join("\n       ") : ""}`);
        if (problems.length) failed.push(path);
      }
    }),
  );
  await browser.close();
  if (failed.length) {
    console.log(`\n${failed.length} of ${paths.length} pages have problems: ${failed.join(", ")}`);
    process.exit(1);
  }
  console.log(`\nAll ${paths.length} pages opened without errors.`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
