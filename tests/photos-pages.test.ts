import { existsSync } from "fs";
import { join } from "path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { SAMPLE_ALBUMS, SAMPLE_PHOTOS, sampleFull, sampleThumb } from "@/lib/photos/samples";
import { FACE_FEATURE, mergePlans, planFeatures } from "@/lib/photos/core";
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
    const mock = html.slice(html.indexOf('<div class="mock-grid">'), html.indexOf('<span class="mock-cta">'));
    expect((mock.match(/src="\/photos\/samples\/[a-z-]+-t\.webp"/g) ?? []).length).toBe(9);
    // the album tiles show every function of the sample gallery
    for (const a of SAMPLE_ALBUMS) expect(html).toContain(`class="tile t-${a.id}"`);
    expect(html).toContain("https://example.com/photos/og.jpg");
    // Royal's own renewal price is shown beside the general one.
    expect(html).toContain("₹399 a year (₹999 on Royal) keeps your gallery online");
  });

  it("shows face sorting on the landing page and on plan cards whose admin feature list leaves it out", () => {
    const plans = mergePlans([{ id: "premium", features: [{ text: "Up to 8,000 photos" }, { text: "Online for 2 years" }] }] as never);
    const html = landingHtml({ plans, banner: "", renewalPrice: 399, site: "https://example.com", source: "" });
    expect(html).toContain("Find anyone in your photos");
    expect(html).toContain("How does face sorting work?");
    const premium = html.slice(html.indexOf("<h3>Premium</h3>"), html.indexOf("<h3>Royal</h3>"));
    expect(premium).toMatch(new RegExp(`${FACE_FEATURE}</li><li>Online for 2 years`));
    const basic = html.slice(html.indexOf("<h3>Basic</h3>"), html.indexOf("<h3>Premium</h3>"));
    expect(basic).not.toContain(FACE_FEATURE);
    expect(planFeatures({ faces: true, features: ["Sort by face"] })).toEqual(["Sort by face"]);
    expect(planFeatures({ faces: true, features: ["A"] })).toEqual(["A", FACE_FEATURE]);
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
