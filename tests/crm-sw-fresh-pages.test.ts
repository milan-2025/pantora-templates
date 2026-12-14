import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** Runs LeadFlow's offline worker with a server that records every address it is asked for. */
function worker(pages: Record<string, string>) {
  const on: Record<string, (e: unknown) => void> = {};
  const shell = new Map<string, string>();
  const asked: { url: string; cache?: string }[] = [];
  const server = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? new URL(input, "https://example.com").toString() : input instanceof URL ? input.toString() : input.url;
    asked.push({ url, cache: init?.cache });
    const body = pages[new URL(url).pathname];
    return body === undefined ? new Response("missing", { status: 404 }) : new Response(body, { status: 200, headers: { "content-type": "text/html" } });
  };
  const self = {
    addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; },
    location: new URL("https://example.com/CRM/sw.js"),
    navigator: { onLine: true },
    clients: { claim: () => null, matchAll: async () => [] },
    registration: {},
    skipWaiting: () => null,
  };
  const key = (k: string | Request) => (typeof k === "string" ? new URL(k, "https://example.com").toString() : k.url);
  const caches = {
    open: async () => ({
      match: async (k: string | Request) => (shell.has(key(k)) ? new Response(shell.get(key(k))) : undefined),
      put: async (k: string | Request, r: Response) => { shell.set(key(k), await r.text()); },
    }),
    keys: async () => [],
    delete: async () => true,
  };
  new Function("self", "caches", "fetch", "indexedDB", "clients", readFileSync("public/CRM/sw.js", "utf8"))(self, caches, server, {}, self.clients);
  const go = (path: string, mode = "navigate") => {
    let p: Promise<Response> | undefined;
    const request = { url: "https://example.com" + path, method: "GET", mode } as unknown as Request;
    on.fetch({ request, respondWith: (x: Promise<Response>) => { p = x; } });
    return p!;
  };
  const install = async () => { let p: Promise<unknown> | undefined; on.install({ waitUntil: (x: Promise<unknown>) => { p = x; } }); await p; };
  return { go, install, asked, shell };
}

const FILES = ["index.html", "properties.html", "partners.html", "reports.html", "visits.html", "admin.html", "login.html", "signup.html", "meta-sheet-guide.html", "shim.js", "offline.js", "re.css", "manifest.json", "icon-192.png", "icon-512.png"];
const site = (tag: string) => Object.fromEntries(FILES.map((f) => ["/CRM/" + f, tag + " " + f]));

describe("LeadFlow always gets the newest screens", () => {
  it("opens a CRM screen from a one-off address, so no cached old copy is shown", async () => {
    const w = worker(site("new"));
    const res = await w.go("/CRM/index.html");
    expect(await res.text()).toBe("new index.html");
    expect(w.asked).toHaveLength(1);
    expect(w.asked[0].url).toMatch(/^https:\/\/example\.com\/CRM\/index\.html\?fresh=\d+$/);
    expect(w.asked[0].cache).toBe("no-store");
    await new Promise((r) => setTimeout(r, 0)); // the saved copy is written in the background
    expect(w.shell.get("https://example.com/CRM/index.html")).toBe("new index.html");
  });

  it("refreshes CRM files in the background from a one-off address", async () => {
    const w = worker(site("new"));
    const res = await w.go("/CRM/shim.js", "no-cors");
    expect(await res.text()).toBe("new shim.js");
    expect(w.asked[0].url).toMatch(/\/CRM\/shim\.js\?fresh=\d+$/);
    await new Promise((r) => setTimeout(r, 0));
    expect(w.shell.get("https://example.com/CRM/shim.js")).toBe("new shim.js");
  });

  it("saves every screen fresh when a new version installs", async () => {
    const w = worker(site("new"));
    await w.install();
    expect(w.asked).toHaveLength(FILES.length);
    for (const a of w.asked) expect(a.url).toMatch(/\?fresh=\d+$/);
    expect(w.shell.get("https://example.com/CRM/login.html")).toBe("new login.html");
  });
});
