import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { LEGAL_LINKS, legalLinksHtml } from "@/lib/siteLinks";
import { mergePlans } from "@/lib/photos/core";
import { landingHtml as photosLanding } from "@/lib/photos/pages/landing";
import { landingHtml as shaadiLanding } from "@/lib/shaadi/landing";
import { DEFAULT_PLANS } from "@/lib/invitePlanDefaults";

// Every app landing page takes a payment or a customer's details, so its footer links to the terms, privacy,
// refund and contact pages (payment providers check for them). The homepage and shop pages get them from the
// shared site footer; these pages each have their own footer.
const read = (f: string) => readFileSync(join(__dirname, "..", f), "utf8");
const footerOf = (html: string) => {
  const m = html.match(/<footer[\s\S]*?<\/footer>/g);
  return m ? m[m.length - 1] : "";
};
const expectAllLegal = (footer: string) => {
  expect(footer).not.toBe("");
  for (const l of LEGAL_LINKS) expect(footer).toContain(`href="${l.url}"`);
};

describe("legal links in app landing footers", () => {
  it("lists terms, privacy, refunds and contact", () => {
    expect(LEGAL_LINKS.map((l) => l.url)).toEqual(["/terms", "/privacy", "/refund", "/contact"]);
    expect(legalLinksHtml(" | ")).toBe('<a href="/terms">Terms</a> | <a href="/privacy">Privacy</a> | <a href="/refund">Refunds</a> | <a href="/contact">Contact</a>');
  });

  it("photo sharing (/photos)", () => {
    expectAllLegal(footerOf(photosLanding({ plans: mergePlans([]), banner: "", renewalPrice: 399, site: "https://example.com", source: "" })));
  });

  it("invite maker (/shaadi)", () => {
    const plans = DEFAULT_PLANS.map((d) => ({ id: d.planId, name: d.name, price: d.price, tagline: d.tagline, badge: d.badge, features: d.features.map((f) => f.text) }));
    expectAllLegal(footerOf(shaadiLanding({ plans, banner: "", months: 12, site: "https://example.com", qs: "" })));
  });

  it.each(["planner-app/landing.js", "workout-app/landing.js", "public/crm-software.html", "public/real-estate-crm.html"])("%s", (f) => {
    expectAllLegal(footerOf(read(f)));
  });

  it.each(["app/(hostbook)/hostbook/page.tsx", "components/stays/ui.tsx"])("%s renders LEGAL_LINKS in its footer", (f) => {
    expect(footerOf(read(f))).toContain("LEGAL_LINKS.map(");
  });
});
