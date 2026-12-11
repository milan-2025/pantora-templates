import { defineConfig } from "vitest/config";
import path from "node:path";

const root = path.resolve(__dirname, "../../..");
// Runs demo-api.run.ts: the real HostBook API on an in-memory database, for recording the how-to video.
export default defineConfig({
  root,
  resolve: { alias: { "@": root, "server-only": path.join(root, "tests/stubs/server-only.ts") } },
  test: { environment: "node", include: ["marketing/hostbook-ads/howto/demo-api.run.ts"], testTimeout: 0, hookTimeout: 0 },
});
