import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CSP_REPORT_ONLY, PERMISSIONS_POLICY } from "@/lib/securityHeaders";

const htaccess = readFileSync(new URL("../public/.htaccess", import.meta.url), "utf8");
const header = (name: string) => new RegExp(`Header always set ${name} "(.*)"$`, "m").exec(htaccess)?.[1];

describe("security headers", () => {
  it("public/.htaccess sends the same policies as the Next app", () => {
    expect(header("Content-Security-Policy-Report-Only")).toBe(CSP_REPORT_ONLY);
    expect(header("Permissions-Policy")).toBe(PERMISSIONS_POLICY);
    expect(htaccess).toMatch(/<IfModule mod_headers\.c>/);
  });
  it("the CSP never blocks yet, reports to our endpoint, and keeps the basics strict", () => {
    expect(CSP_REPORT_ONLY).toContain("report-uri /api/csp-report");
    for (const d of ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'"]) expect(CSP_REPORT_ONLY).toContain(d);
    expect(CSP_REPORT_ONLY).not.toMatch(/[\n"]/);
  });
});
