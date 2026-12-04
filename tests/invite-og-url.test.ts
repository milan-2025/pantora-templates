import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { studioResponse } from "../lib/shaadi/page";

describe("invite link previews", () => {
  it("has no double slash when the site address ends in /", async () => {
    const old = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://pandoratemplates.com/";
    try {
      const html = await studioResponse("Ananya & Arjun", "/i/ananya-arjun", true).text();
      expect(html).toContain('<meta property="og:url" content="https://pandoratemplates.com/i/ananya-arjun">');
      expect(html).toContain('content="https://pandoratemplates.com/shaadi/og.jpg"');
      expect(html).not.toMatch(/\.com\/\//);
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = old;
    }
  });
});
