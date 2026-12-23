import { describe, expect, it } from "vitest";
import { DESCRIPTION_MAX, fitDescription, fitsBrandSuffix } from "@/lib/metaText";

describe("fitDescription", () => {
  it("leaves a description of the right length alone", () => {
    const s = "A".repeat(100);
    expect(fitDescription(s)).toBe(s);
  });

  it("cuts after a whole sentence when one fits", () => {
    const s = `${"First sentence is here and it goes on for a while to be long enough".padEnd(100, " x")}. Second sentence ${"y ".repeat(40)}end.`;
    const out = fitDescription(s);
    expect(out.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(out.endsWith(".")).toBe(true);
    expect(out).not.toContain("Second");
  });

  it("cuts at a word with an ellipsis when no sentence fits", () => {
    const out = fitDescription("word ".repeat(60));
    expect(out.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(out.endsWith("word…")).toBe(true);
  });

  it("adds the fallback after a very short description", () => {
    expect(fitDescription("Nice flat", "Book it directly with the host on WhatsApp.")).toBe("Nice flat. Book it directly with the host on WhatsApp.");
    expect(fitDescription("", "Book it on WhatsApp.")).toBe("Book it on WhatsApp.");
    expect(fitDescription(null)).toBe("");
  });
});

describe("fitsBrandSuffix", () => {
  it("allows the brand only when the whole title stays short", () => {
    expect(fitsBrandSuffix("Blog")).toBe(true);
    expect(fitsBrandSuffix("Shagun Calculator: how much to give at a wedding (free)")).toBe(false);
  });
});
