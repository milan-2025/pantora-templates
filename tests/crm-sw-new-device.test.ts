import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

/** A tiny stand-in for IndexedDB, enough for the CRM worker's outbox. */
function fakeIdb() {
  const stores: Record<string, Map<unknown, unknown>> = { outbox: new Map(), meta: new Map() };
  const later = (f: () => void) => setTimeout(f, 0);
  const db = {
    close: () => null,
    transaction: (name: string) => {
      const m = stores[name];
      const t: { oncomplete?: () => void; onerror?: () => void; objectStore: () => unknown } = {
        objectStore: () => {
          const req = (result: unknown) => { later(() => t.oncomplete?.()); return { result }; };
          return {
            getAll: () => req([...m.values()]),
            get: (k: unknown) => req(m.get(k)),
            put: (v: unknown, k: unknown) => req(m.set(k, v)),
            add: (v: unknown) => req(m.set(m.size + 1, v)),
            delete: (k: unknown) => req(m.delete(k)),
            clear: () => req(m.clear()),
          };
        },
      };
      return t;
    },
  };
  return { open: () => { const r: { result?: unknown; onsuccess?: () => void } = {}; later(() => { r.result = db; r.onsuccess?.(); }); return r; } };
}

/** Runs LeadFlow's offline worker on a fake device. `server` answers each fetch. */
function worker(server: () => Promise<Response>, saved?: unknown, online = true) {
  const on: Record<string, (e: unknown) => void> = {};
  const data = new Map<string, string>();
  const self = {
    addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; },
    location: new URL("https://example.com/CRM/sw.js"),
    navigator: { onLine: online },
    clients: { claim: () => null, matchAll: async () => [] },
    registration: {},
    skipWaiting: () => null,
  };
  const caches = {
    open: async () => ({
      match: async (k: string) => (data.has(k) ? new Response(data.get(k), { headers: { "content-type": "application/json" } }) : undefined),
      put: async (k: string, r: Response) => { data.set(k, await r.text()); },
    }),
    keys: async () => [],
  };
  if (saved !== undefined) data.set("https://example.com/CRM/api.php?r=leads", JSON.stringify(saved));
  new Function("self", "caches", "fetch", "indexedDB", "clients", readFileSync("public/CRM/sw.js", "utf8"))(self, caches, server, fakeIdb(), self.clients);
  const get = (r = "leads") => {
    let p: Promise<Response> | undefined;
    const request = new Request(`https://example.com/CRM/api.php?r=${r}`);
    on.fetch({ request, respondWith: (x: Promise<Response>) => { p = x; } });
    return p!;
  };
  return { get, data };
}
const ok = (body: unknown, ms = 0) => () => new Promise<Response>((res) => setTimeout(() => res(new Response(JSON.stringify(body), { status: 200 })), ms));

describe("LeadFlow on a new device", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("waits for a slow server instead of saying it's offline", async () => {
    vi.useFakeTimers();
    const w = worker(ok([{ id: "a", name: "Asha" }], 9000));
    const p = w.get();
    await vi.advanceTimersByTimeAsync(10_000);
    const res = await p;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ id: "a", name: "Asha" }]);
  });

  it("says the server couldn't be reached, not 'offline', when the internet is on", async () => {
    const w = worker(() => Promise.reject(new TypeError("Failed to fetch")));
    const res = await w.get();
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/Could not reach the LeadFlow server/);
  });

  it("still says offline when the device really is offline", async () => {
    const w = worker(() => Promise.reject(new TypeError("Failed to fetch")), undefined, false);
    expect((await (await w.get()).json()).error).toMatch(/You're offline/);
  });

  it("shows the saved copy when the server is slow, and refreshes it in the background", async () => {
    vi.useFakeTimers();
    const w = worker(ok([{ id: "new" }], 9000), [{ id: "old" }]);
    const p = w.get();
    await vi.advanceTimersByTimeAsync(6500);
    const res = await p;
    expect(res.headers.get("x-offline")).toBe("1");
    expect(await res.json()).toEqual([{ id: "old" }]);
    await vi.advanceTimersByTimeAsync(3000);
    expect(JSON.parse(w.data.get("https://example.com/CRM/api.php?r=leads")!)).toEqual([{ id: "new" }]);
  });
});

describe("LeadFlow on a new device when the server never answers", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("gives up after a minute with a clear message", async () => {
    vi.useFakeTimers();
    const w = worker(() => new Promise<Response>(() => {}));
    const p = w.get();
    await vi.advanceTimersByTimeAsync(61_000);
    expect((await (await p).json()).error).toMatch(/Could not reach the LeadFlow server/);
  });
});

describe("LeadFlow's repeated checks while the server is slow", () => {
  afterEach(() => { vi.useRealTimers(); });
  it("asks the server once and gives every check the same answer", async () => {
    vi.useFakeTimers();
    let calls = 0;
    const w = worker(() => { calls++; return ok([{ id: "a" }], 12_000)(); });
    const first = w.get();
    await vi.advanceTimersByTimeAsync(5000);
    const second = w.get();
    await vi.advanceTimersByTimeAsync(8000);
    expect(calls).toBe(1);
    expect(await (await first).json()).toEqual([{ id: "a" }]);
    expect(await (await second).json()).toEqual([{ id: "a" }]);
  });
});

describe("LeadFlow's lead screen while the list is on its way", () => {
  const html = readFileSync("public/CRM/index.html", "utf8");
  const render = html.slice(html.indexOf("function render(){"), html.indexOf("function render(){") + 400);
  it("shows a loading message, not an empty list, until the leads arrive", () => {
    expect(render).toMatch(/if\(!leadsOk\)\{\$\("#app"\)\.innerHTML=.*Loading your leads…/);
  });
  it("keeps a load error on screen when other data redraws the page", () => {
    expect(html).toContain("e=>{if(!leadsOk){leadsErr=e.message;render()}}");
    expect(render).toContain('"Could not load ("+esc(leadsErr)+")"');
  });
});
