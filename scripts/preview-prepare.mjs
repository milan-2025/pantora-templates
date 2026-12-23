// Runs before `next build` (package.json "build"). Records whether this build is the live site or a Hostinger pull
// request preview, and gives a preview's own database its starting content. See lib/previewTarget.mjs.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { applyPreviewEnv, branchAt, isHostingerPreviewBuild } from "../lib/previewTarget.mjs";

const dir = process.cwd();
const branch = branchAt(dir);
const preview = isHostingerPreviewBuild(dir, branch);

const file = path.join(dir, "lib", "generated", "deployTarget.ts");
const text =
  "// Written by scripts/preview-prepare.mjs at the start of every build. Keep the committed copy as the live site's.\n" +
  `export const DEPLOY_TARGET = { preview: ${preview}, branch: ${JSON.stringify(preview ? branch : "")} } as const;\n`;
if (fs.readFileSync(file, "utf8") !== text) fs.writeFileSync(file, text);

if (!preview) {
  console.log("Build for the live site (or a local/CI build): settings unchanged.");
} else {
  const env = { ...process.env };
  applyPreviewEnv(env);
  if (!env.DATABASE_URI) {
    console.error("Preview build: no preview database address could be worked out, so the build stops here rather than use the live database.");
    process.exit(1);
  }
  console.log(`Preview build of branch "${branch}": using the preview database, demo payments, no email or storage keys.`);
  // Starting content for the preview database (safe to repeat: it updates by slug).
  const seed = spawnSync("npm", ["run", "seed"], { stdio: "inherit", env });
  if (seed.status !== 0) {
    console.error("Preview build: filling the preview database failed, so the build stops here.");
    process.exit(seed.status || 1);
  }
}
