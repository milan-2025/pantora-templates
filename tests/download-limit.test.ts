import { afterEach, describe, expect, it, vi } from "vitest";
import { claimDownload, downloadLimit } from "@/lib/cms/downloadLimit";

/** A tiny stand-in for the Mongo model: applies the filter and $inc the way findOneAndUpdate would. */
function fakeModel(doc: { _id: string; downloadCount?: number | null }) {
  return {
    async findOneAndUpdate(filter: any, update: any) {
      await new Promise((r) => setTimeout(r, Math.random() * 3));
      const n = doc.downloadCount;
      const ok = filter._id === doc._id && filter.$or.some((c: any) => (c.downloadCount === null ? n == null : n != null && n < c.downloadCount.$lt));
      if (!ok) return null;
      doc.downloadCount = (n ?? 0) + update.$inc.downloadCount;
      return { ...doc };
    },
  };
}

describe("download link limit", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("allows 30 downloads per order by default, or DOWNLOAD_LIMIT_PER_ORDER", () => {
    expect(downloadLimit()).toBe(30);
    vi.stubEnv("DOWNLOAD_LIMIT_PER_ORDER", "5");
    expect(downloadLimit()).toBe(5);
    vi.stubEnv("DOWNLOAD_LIMIT_PER_ORDER", "nonsense");
    expect(downloadLimit()).toBe(30);
  });
  it("stops at the limit, even with many clicks at once, and counts old orders from zero", async () => {
    vi.stubEnv("DOWNLOAD_LIMIT_PER_ORDER", "4");
    const doc = { _id: "o1", downloadCount: null as number | null };
    const payload = { db: { collections: { orders: fakeModel(doc) } } } as never;
    const results = await Promise.all(Array.from({ length: 20 }, () => claimDownload(payload, { id: "o1" })));
    expect(results.filter(Boolean)).toHaveLength(4);
    expect(doc.downloadCount).toBe(4);
    // the admin sets "Downloads used" back to 0
    doc.downloadCount = 0;
    expect(await claimDownload(payload, { id: "o1" })).toBe(true);
  });
});
