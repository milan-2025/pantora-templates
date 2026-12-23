import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clientIp, rateLimit, resetRateLimits } from "@/lib/rateLimit";

const req = (xff?: string, realIp?: string) =>
  new Request("https://example.com/", { headers: { ...(xff ? { "x-forwarded-for": xff } : {}), ...(realIp ? { "x-real-ip": realIp } : {}) } });

describe("clientIp", () => {
  const before = process.env.TRUSTED_PROXY_COUNT;
  afterEach(() => {
    if (before === undefined) delete process.env.TRUSTED_PROXY_COUNT;
    else process.env.TRUSTED_PROXY_COUNT = before;
  });

  it("uses the first entry while TRUSTED_PROXY_COUNT is unset (the old behaviour)", () => {
    delete process.env.TRUSTED_PROXY_COUNT;
    expect(clientIp(req("1.1.1.1, 2.2.2.2"))).toBe("1.1.1.1");
    expect(clientIp(req(undefined, "3.3.3.3"))).toBe("3.3.3.3");
    expect(clientIp(req())).toBe("unknown");
  });

  it("ignores what the visitor wrote once the hosting's proxies are counted", () => {
    process.env.TRUSTED_PROXY_COUNT = "1";
    // A visitor sends a fake address; Hostinger appends the real one.
    expect(clientIp(req("203.0.113.77, 198.51.100.9"))).toBe("198.51.100.9");
    expect(clientIp(req("198.51.100.9"))).toBe("198.51.100.9");
    process.env.TRUSTED_PROXY_COUNT = "2";
    // Visitor fake, real visitor address, CDN edge.
    expect(clientIp(req("203.0.113.77, 198.51.100.9, 10.0.0.1"))).toBe("198.51.100.9");
    // Fewer entries than proxies: take the leftmost, never undefined.
    expect(clientIp(req("198.51.100.9"))).toBe("198.51.100.9");
  });

  it("treats junk settings as unset", () => {
    process.env.TRUSTED_PROXY_COUNT = "abc";
    expect(clientIp(req("1.1.1.1, 2.2.2.2"))).toBe("1.1.1.1");
  });
});

describe("rateLimit", () => {
  beforeEach(resetRateLimits);

  it("blocks after the limit within the window", () => {
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 60_000)).toBe(true);
    expect(rateLimit("k", 3, 60_000)).toBe(false);
  });

  it("is not reset by flooding it with other keys", () => {
    for (let i = 0; i < 3; i++) rateLimit("victim", 3, 60_000);
    expect(rateLimit("victim", 3, 60_000)).toBe(false);
    // 6,000 other keys used to wipe every counter at once (the old limit was 5,000).
    for (let i = 0; i < 6000; i++) rateLimit(`flood-${i}`, 3, 60_000);
    expect(rateLimit("victim", 3, 60_000)).toBe(false);
  });

  it("forgets counters whose window has passed before any live one", () => {
    expect(rateLimit("short", 1, 1)).toBe(true);
    const t = Date.now();
    while (Date.now() - t < 3) { /* let the 1 ms window pass */ }
    expect(rateLimit("short", 1, 1)).toBe(true);
  });
});
