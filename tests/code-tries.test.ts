import { beforeEach, describe, expect, it } from "vitest";
import type { Payload } from "payload";
import { MAX_CODE_TRIES, claimCodeTry } from "@/lib/auth/codeTries";
import { resetRateLimits } from "@/lib/rateLimit";

/** A stand-in for the Mongo model: one row, updated the way MongoDB applies a conditional $inc (all at once). */
function fakeDb() {
  const row = { _id: "r1", attempts: 0 };
  const model = {
    async findOneAndUpdate(filter: { _id: string; attempts: { $lt: number } }) {
      await new Promise((r) => setTimeout(r, Math.random() * 5));
      if (filter._id !== row._id || !(row.attempts < filter.attempts.$lt)) return null;
      row.attempts += 1;
      return { ...row };
    },
  };
  return { row, payload: { db: { collections: { "planner-logins": model } } } as unknown as Payload };
}

describe("claimCodeTry", () => {
  beforeEach(resetRateLimits);

  it("allows only 5 tries on a code even when guesses arrive all at once", async () => {
    const { row, payload } = fakeDb();
    const results = await Promise.all(Array.from({ length: 50 }, () => claimCodeTry(payload, "planner-logins", { id: "r1", attempts: 0 }, "a@x.in")));
    expect(results.filter(Boolean)).toHaveLength(MAX_CODE_TRIES);
    expect(row.attempts).toBe(MAX_CODE_TRIES);
  });

  it("caps guesses per sign-in name across new codes", async () => {
    let allowed = 0;
    for (let code = 0; code < 6; code++) {
      const { payload } = fakeDb();
      for (let i = 0; i < MAX_CODE_TRIES; i++) if (await claimCodeTry(payload, "planner-logins", { id: "r1" }, "b@x.in")) allowed++;
    }
    expect(allowed).toBe(15);
  });
});
