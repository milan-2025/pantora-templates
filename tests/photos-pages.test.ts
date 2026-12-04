import { existsSync } from "fs";
import { join } from "path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { SAMPLE_ALBUMS, SAMPLE_PHOTOS, sampleFull, sampleThumb } from "@/lib/photos/samples";
import { mergePlans } from "@/lib/photos/core";
import { landingHtml } from "@/lib/photos/pages/landing";
import { manageHtml } from "@/lib/photos/pages/manage";
import { GET as demoGET } from "@/app/photos/demo/route";

describe("photo gallery sample photos", () => {
  it("has both sizes of every sample photo on disk, in a known album", () => {
    const albums = new Set(SAMPLE_ALBUMS.map((a) => a.id));
    for (const p of SAMPLE_PHOTOS) {
      expect(albums.has(p.album), p.file).toBe(true);
      expect(existsSync(join(process.cwd(), "public", sampleFull(p))), sampleFull(p)).toBe(true);
      expect(existsSync(join(process.cwd(), "public", sampleThumb(p))), sampleThumb(p)).toBe(true);
    }
    expect(existsSync(join(process.cwd(), "public/photos/og.jpg"))).toBe(true);
  });

  it("shows real photos (not colour blocks) on the landing page, linking to the sample gallery", () => {
    const html = landingHtml({ plans: mergePlans([]), banner: "", renewalPrice: 399, site: "https://example.com", source: "" });
    expect(html).toContain('href="/photos/demo"');
    expect((html.match(/src="\/photos\/samples\/[a-z-]+-t\.webp"/g) ?? []).length).toBe(9);
    expect(html).toContain("https://example.com/photos/og.jpg");
  });

  it("serves /photos/demo without a database, with every sample photo", async () => {
    const res = demoGET(new Request("https://example.com/photos/demo"));
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("This is a sample gallery");
    for (const p of SAMPLE_PHOTOS) expect(html).toContain(sampleFull(p));
    expect(html).not.toContain("noindex");
  });
});

describe("couple dashboard", () => {
  it("keeps the 'Move to album' dropdown readable on the dark selection bar", () => {
    const html = manageHtml({ slug: "a-b", names: "A & B" });
    expect(html).toMatch(/\.selbar select\{[^}]*color:var\(--ink\)/);
    expect(html).toContain("select option{color:var(--ink);background:#fff}");
  });

  it("opens the preview on the thumbnail at full size, then swaps in the display copy", () => {
    const html = manageHtml({ slug: "a-b", names: "A & B" });
    expect(html).toContain('im.src=it.t||it.d');
    expect(html).toContain("full.onload=function(){if(pvId===id)im.src=it.d}");
    expect(html).toContain("max-height:var(--pvh)");
  });

  it("loads the QR code maker from this site, not a third-party CDN", () => {
    const html = manageHtml({ slug: "a-b", names: "A & B" });
    expect(html).toContain("/vendor/qrcode-generator-1.4.4.min.js");
    expect(html).not.toContain("cdnjs");
    expect(existsSync(join(process.cwd(), "public/vendor/qrcode-generator-1.4.4.min.js"))).toBe(true);
  });
});
