import { readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { escapeHtml } from "@/lib/escapeHtml";

describe("escapeHtml", () => {
  it("escapes everything that can break out of text or a quoted attribute", () => {
    expect(escapeHtml(`<img src=x onerror="a('b')">&\``)).toBe("&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;&#96;");
    expect(escapeHtml(null)).toBe("");
    expect(escapeHtml(undefined)).toBe("");
    expect(escapeHtml(42)).toBe("42");
  });
  it("is the only copy in the server code (no hand-written escape helpers)", () => {
    const files = execSync(`grep -rlE "replace\\(/\\[&<>" app lib components --include=*.ts --include=*.tsx || true`, { encoding: "utf8" }).split("\n").filter(Boolean);
    // Generated page bundles and browser-side script strings carry their own tiny copy; they run in the visitor's browser.
    const allowed = new Set(["lib/escapeHtml.ts", "lib/shaadi/studioHtml.ts", "lib/shaadi/themes/chhatriHtml.ts", "lib/shaadi/themes/jalrangHtml.ts", "lib/shaadi/themes/roshniHtml.ts", "lib/shaadi/themes/safarHtml.ts", "lib/photos/pages/shared.ts"]);
    expect(files.filter((f) => !allowed.has(f))).toEqual([]);
    expect(readFileSync("lib/photos/pages/shared.ts", "utf8")).toMatch(/import \{ escapeHtml as esc \} from "@\/lib\/escapeHtml"/);
  });
});
