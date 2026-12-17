import { afterEach, describe, expect, it, vi } from "vitest";
import { appSecret } from "@/lib/appSecret";

describe("appSecret: no silent fallback on the live site", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("uses PAYLOAD_SECRET when it is set", () => {
    vi.stubEnv("PAYLOAD_SECRET", "a-real-secret-value");
    vi.stubEnv("NODE_ENV", "production");
    expect(appSecret()).toBe("a-real-secret-value");
  });
  it("stops the live server when it is missing", () => {
    vi.stubEnv("PAYLOAD_SECRET", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PHASE", "");
    expect(() => appSecret()).toThrow(/PAYLOAD_SECRET is not set/);
  });
  it("lets local development, tests and next build run without it", () => {
    vi.stubEnv("PAYLOAD_SECRET", "");
    vi.stubEnv("NODE_ENV", "development");
    expect(appSecret()).toBe("dev-secret-change-me");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PHASE", "phase-production-build");
    expect(appSecret()).toBe("dev-secret-change-me");
  });
});
