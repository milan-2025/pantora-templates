import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * The planner's scripts are joined into one page, so two files declaring the same name (const x in both)
 * stop the whole app from starting. Parsing the built page catches that and any other syntax slip.
 */
describe("built planner app", () => {
  const html = readFileSync("public/planner/index.html", "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

  it("has its inline scripts", () => {
    expect(scripts.length).toBeGreaterThan(0);
  });

  it("parses, with no name declared twice", () => {
    for (const s of scripts) expect(() => new Function(s)).not.toThrow();
  });

  it("starts only after every page is added, so a page can be opened straight from its address", () => {
    const js = scripts.join("\n");
    const start = js.lastIndexOf("\nboot();");
    expect(js.match(/^boot\(\);$/gm)).toHaveLength(1);
    for (const v of ["ids", "seating", "sangeet", "autowa"]) {
      const at = js.indexOf(`VIEWS.${v} = `);
      expect(at).toBeGreaterThan(0);
      expect(at).toBeLessThan(start);
    }
  });

  it("has an offline worker that parses", () => {
    for (const f of ["public/planner-sw.js", "public/planner/sw.js"]) expect(() => new Function(readFileSync(f, "utf8"))).not.toThrow();
  });
});
