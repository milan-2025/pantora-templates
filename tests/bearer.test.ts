import { describe, expect, it } from "vitest";
import { bearerMatches } from "@/lib/bearer";

const req = (auth?: string) => new Request("http://x/api/cron", { headers: auth ? { authorization: auth } : {} });

describe("bearerMatches", () => {
  it("accepts only the exact bearer secret", () => {
    expect(bearerMatches(req("Bearer s3cret-value"), "s3cret-value")).toBe(true);
    expect(bearerMatches(req("Bearer s3cret-valuE"), "s3cret-value")).toBe(false);
    expect(bearerMatches(req("Bearer s3cret"), "s3cret-value")).toBe(false);
    expect(bearerMatches(req("s3cret-value"), "s3cret-value")).toBe(false);
    expect(bearerMatches(req(), "s3cret-value")).toBe(false);
  });
  it("an unset secret never matches, even an empty bearer", () => {
    expect(bearerMatches(req("Bearer "), "")).toBe(false);
    expect(bearerMatches(req("Bearer undefined"), undefined)).toBe(false);
  });
});
