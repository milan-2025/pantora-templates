/** The app side of "only the leads that changed": the page's 5-second refresh (shim.js) and the offline worker (sw.js). */
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";

function fakeIdb(outbox: unknown[] = []) {
  const stores: Record<string, Map<unknown, unknown>> = { outbox: new Map(outbox.map((v, i) => [i + 1, v])), meta: new Map() };
  const db = {
    close: () => null,
    transaction: (name: string) => {
      const m = stores[name];
      const t: { oncomplete?: () => void; onerror?: () => void; objectStore: () => unknown } = {
        objectStore: () => {
          const req = (result: unknown) => { setTimeout(() => t.oncomplete?.(), 0); return { result }; };
          return { getAll: () => req([...m.values()]), get: (k: unknown) => req(m.get(k)), put: (v: unknown, k: unknown) => req(m.set(k, v)), add: (v: unknown) => req(m.set(m.size + 1, v)), delete: (k: unknown) => req(m.delete(k)), clear: () => req(m.clear()) };
        },
      };
      return t;
    },
  };
  return { open: () => { const r: { result?: unknown; onsuccess?: () => void } = {}; setTimeout(() => { r.result = db; r.onsuccess?.(); }, 0); return r; } };
}

const LEADS = "https://example.com/CRM/api.php?r=leads";
/** LeadFlow's offline worker on a fake device; the cache keeps headers, like a browser's. */
function worker(server: (req: Request) => Promise<Response>, saved?: unknown[], outbox: unknown[] = []) {
  const on: Record<string, (e: unknown) => void> = {};
  const data = new Map<string, { body: string; headers: [string, string][] }>();
  const self = { addEventListener: (t: string, f: (e: unknown) => void) => { on[t] = f; }, location: new URL("https://example.com/CRM/sw.js"), navigator: { onLine: true }, clients: { claim: () => null, matchAll: async () => [] }, registration: {}, skipWaiting: () => null };
  const caches = {
    open: async () => ({
      match: async (k: string) => { const d = data.get(k); return d ? new Response(d.body, { headers: d.headers }) : undefined; },
      put: async (k: string, r: Response) => { data.set(k, { body: await r.text(), headers: [...r.headers.entries()] }); },
    }),
    keys: async () => [],
  };
  if (saved) data.set(LEADS, { body: JSON.stringify(saved), headers: [["content-type", "application/json"], ["x-at", "1000"]] });
  new Function("self", "caches", "fetch", "indexedDB", "clients", readFileSync("public/CRM/sw.js", "utf8"))(self, caches, server, fakeIdb(outbox), self.clients);
  const get = (q: string) => { let p: Promise<Response> | undefined; on.fetch({ request: new Request(LEADS + q), respondWith: (x: Promise<Response>) => { p = x; } }); return p!; };
  const savedList = () => JSON.parse(data.get(LEADS)!.body);
  return { get, savedList, data };
}
const answer = (body: unknown, headers: Record<string, string> = {}) => async () => new Response(JSON.stringify(body), { status: 200, headers });

describe("offline worker", () => {
  it("passes on only what changed, and folds it into the lead list saved on this device", async () => {
    const w = worker(answer({ at: 5000, rows: [{ id: "b", name: "Bina (edited)", created: 2 }, { id: "c", name: "Chand", created: 3 }], gone: ["a"] }),
      [{ id: "a", name: "Asha", created: 1 }, { id: "b", name: "Bina", created: 2 }]);
    const res = await w.get("&since=1000");
    expect((await res.json()).rows).toHaveLength(2);
    expect(w.savedList()).toEqual([{ id: "c", name: "Chand", created: 3 }, { id: "b", name: "Bina (edited)", created: 2 }]);
    expect(new Map(w.data.get(LEADS)!.headers).get("x-at")).toBe("5000");
    // The answers themselves are not saved one by one.
    expect(w.data.size).toBe(1);
  });

  it("with no connection, answers with the saved list so the page keeps working offline", async () => {
    const w = worker(() => Promise.reject(new TypeError("Failed to fetch")), [{ id: "a", name: "Asha" }]);
    const res = await w.get("&since=1000");
    expect(res.status).toBe(200);
    expect(res.headers.get("x-offline")).toBe("1");
    expect(await res.json()).toEqual([{ id: "a", name: "Asha" }]);
  });

  it("while offline changes are still waiting to be sent, answers with the saved list that already shows them", async () => {
    const server = vi.fn(() => Promise.reject(new TypeError("Failed to fetch")));
    const w = worker(server, [{ id: "tmp_1", name: "Added offline" }], [{ url: LEADS.replace("r=leads", "r=leads_add"), body: "{}", tmp: "tmp_1", at: 1 }]);
    const res = await w.get("&since=1000");
    expect(await res.json()).toEqual([{ id: "tmp_1", name: "Added offline" }]);
  });
});

describe("the page's 5-second refresh", () => {
  afterEach(() => { vi.useRealTimers(); });
  function page(server: (url: string) => Response) {
    const calls: string[] = [];
    const win = { addEventListener: () => null, dispatchEvent: () => null };
    const fetch = async (url: string) => { calls.push(url); return server(url); };
    const makeDb = new Function("fetch", "window", "location", "alert", readFileSync("public/CRM/shim.js", "utf8") + "\nreturn makeDb;")(fetch, win, {}, () => null);
    const seen: string[][] = [];
    makeDb().collection("leads").onSnapshot((s: { docs: { id: string; data: () => { name: string } }[] }) => seen.push(s.docs.map((d) => d.data().name)), () => null);
    return { calls, seen };
  }
  const res = (body: unknown, at?: number) => new Response(JSON.stringify(body), { headers: at ? { "x-at": String(at) } : {} });

  it("gets the whole list once, then only what changed", async () => {
    vi.useFakeTimers();
    let n = 0;
    const p = page((url) => {
      n++;
      if (!url.includes("since")) return res([{ id: "a", name: "Asha", created: 1 }, { id: "b", name: "Bina", created: 2 }], 1000);
      if (n === 2) return res({ at: 6000, rows: [{ id: "c", name: "Chand", created: 3 }], gone: ["a"] });
      return res({ at: 11000, rows: [], gone: [] });
    });
    await vi.advanceTimersByTimeAsync(11_000);
    expect(p.calls[0]).toBe("api.php?r=leads");
    expect(p.calls[1]).toBe("api.php?r=leads&since=1000");
    expect(p.calls[2]).toBe("api.php?r=leads&since=6000");
    expect(p.seen).toEqual([["Bina", "Asha"], ["Chand", "Bina"]]); // the screen only redraws when something changed
  });

  it("fetches the whole list again every 5 minutes as a safety net", async () => {
    vi.useFakeTimers();
    const p = page((url) => (url.includes("since") ? res({ at: Date.now(), rows: [], gone: [] }) : res([{ id: "a", name: "Asha" }], Date.now())));
    await vi.advanceTimersByTimeAsync(306_000);
    expect(p.calls.filter((u) => !u.includes("since")).length).toBe(2);
    expect(p.calls.length).toBeGreaterThan(55);
  });
});
