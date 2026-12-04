import { describe, expect, it } from "vitest";
import { isChunkLoadError, RELOAD_GAP_MS, shouldAutoReload } from "@/lib/chunkReload";
import { safeChunkName, safeFilename } from "@/lib/chunkNames";

const memoryStore = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("isChunkLoadError", () => {
  it("spots webpack and browser script-download failures", () => {
    const e = new Error("Loading chunk 6600 failed.\n(error: https://x/_next/static/chunks/app/page.js)");
    e.name = "ChunkLoadError";
    expect(isChunkLoadError(e)).toBe(true);
    expect(isChunkLoadError(new Error("Loading CSS chunk 12 failed."))).toBe(true);
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://x/a.js"))).toBe(true);
  });
  it("ignores other errors", () => {
    expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError("ChunkLoadError")).toBe(false);
  });
});

describe("shouldAutoReload", () => {
  it("reloads a page once, then not again until the gap has passed", () => {
    const store = memoryStore();
    expect(shouldAutoReload("/contact", store, 1000)).toBe(true);
    expect(shouldAutoReload("/contact", store, 2000)).toBe(false);
    expect(shouldAutoReload("/refund", store, 2000)).toBe(true);
    expect(shouldAutoReload("/contact", store, 1000 + RELOAD_GAP_MS)).toBe(true);
  });
  it("never reloads when storage is unavailable or blocked", () => {
    expect(shouldAutoReload("/", null)).toBe(false);
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => {} };
    expect(shouldAutoReload("/", blocked)).toBe(false);
  });
});

describe("safe script file names", () => {
  it("drops brackets and parentheses from route names", () => {
    expect(safeChunkName("app/(frontend)/[slug]/page")).toBe("app/_frontend_/_slug_/page");
    expect(safeChunkName("app/(payload)/admin/[[...segments]]/page")).toBe("app/_payload_/admin/__...segments__/page");
    expect(safeChunkName("main-app")).toBe("main-app");
  });
  it("keeps webpack's template for ordinary chunks and fills the cleaned name for route chunks", () => {
    const f = safeFilename("static/chunks/[name]-[contenthash].js");
    expect(f({ chunk: { name: "main-app" } })).toBe("static/chunks/[name]-[contenthash].js");
    expect(f({ chunk: { name: null } })).toBe("static/chunks/[name]-[contenthash].js");
    expect(f({})).toBe("static/chunks/[name]-[contenthash].js");
    expect(f({ chunk: { name: "app/(frontend)/blog/[slug]/page" } })).toBe("static/chunks/app/_frontend_/blog/_slug_/page-[contenthash].js");
  });
});
