import { describe, expect, it, vi } from "vitest";
import { POST } from "../app/api/csp-report/route";
import { violations } from "@/lib/cspReport";

describe("CSP report endpoint", () => {
  it("reads both report formats and keeps only origins (no paths or tokens)", () => {
    expect(violations({ "csp-report": { "violated-directive": "script-src-elem", "blocked-uri": "https://evil.example/x.js?t=secret", "document-uri": "https://site.in/planner?k=tok#a" } }))
      .toEqual([{ directive: "script-src-elem", blocked: "https://evil.example", page: "/planner", sample: "" }]);
    expect(violations([{ type: "csp-violation", body: { effectiveDirective: "script-src", blockedURL: "inline", documentURL: "https://site.in/", sample: "alert(1)" } }, { type: "deprecation", body: {} }]))
      .toEqual([{ directive: "script-src", blocked: "inline", page: "/", sample: "alert(1)" }]);
    expect(violations("junk")).toEqual([]);
  });
  it("logs each kind once and always answers 204", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const send = () => POST(new Request("http://x/api/csp-report", { method: "POST", headers: { "content-type": "application/csp-report", "x-forwarded-for": "10.7.7.7" }, body: JSON.stringify({ "csp-report": { "violated-directive": "img-src", "blocked-uri": "http://old.example/a.png", "document-uri": "https://site.in/" } }) }));
    expect((await send()).status).toBe(204);
    expect((await send()).status).toBe(204);
    expect(warn).toHaveBeenCalledTimes(1);
    expect((await POST(new Request("http://x/api/csp-report", { method: "POST", body: "not json" }))).status).toBe(204);
    warn.mockRestore();
  });
});
