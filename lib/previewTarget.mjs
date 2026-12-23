/**
 * Tells a Hostinger pull request preview apart from the live site, and points a preview at its own database.
 *
 * Hostinger builds previews with the live site's own environment variables, live DATABASE_URI included, so the
 * app has to tell the two apart itself. Neither the variables nor the folder differ; the branch does: Hostinger
 * builds the live site from main and a preview from the pull request's branch, in
 * <home>/domains/<site>/hbuilds/sources/<build>/repository, with .git/HEAD naming the branch.
 *
 * Anything uncertain counts as the live site (no Hostinger build folder, no readable branch, or main), so the live
 * site can never be switched to the preview database by mistake.
 */
import fs from "node:fs";
import path from "node:path";

export const LIVE_BRANCH = "main";
const HOSTINGER_BUILD_DIR = /[/\\]hbuilds[/\\]sources[/\\][^/\\]+[/\\]repository[/\\]?$/;

/** The branch Hostinger checked out in `dir`, or "" when it can't be read. */
export function branchAt(dir) {
  try {
    const head = fs.readFileSync(path.join(dir, ".git", "HEAD"), "utf8").trim();
    const m = /^ref:\s*refs\/heads\/(.+)$/.exec(head);
    return m ? m[1] : "";
  } catch {
    return "";
  }
}

/** Is a build running in `dir` (with that branch checked out) a Hostinger preview? */
export function isHostingerPreviewBuild(dir, branch) {
  return HOSTINGER_BUILD_DIR.test(dir) && branch !== "" && branch !== LIVE_BRANCH;
}

/**
 * The preview database's address: PREVIEW_DATABASE_URI when set, otherwise the live address with "-preview" added
 * to the database name (same MongoDB cluster and login, separate database). "" when it can't be worked out, which
 * stops the preview from starting rather than letting it reach the live database.
 */
export function previewDatabaseUri(env) {
  const own = (env.PREVIEW_DATABASE_URI || "").trim();
  const live = (env.DATABASE_URI || "").trim();
  if (own) return own === live ? "" : own;
  const m = /^(mongodb(?:\+srv)?:\/\/[^/?#]+)(?:\/([^?#]*))?(\?[^#]*)?$/.exec(live);
  if (!m) return "";
  const name = decodeURIComponent(m[2] || "") || "test";
  if (name.endsWith("-preview")) return "";
  return `${m[1]}/${encodeURIComponent(`${name}-preview`)}${m[3] || ""}`;
}

/** Live-only settings a preview must not use: payments, email, file and photo storage, messaging, CRM keys. */
const KEEP = new Set(["PAYLOAD_SECRET", "NEXT_PUBLIC_SITE_URL", "EMAIL_FROM_ADDRESS", "EMAIL_FROM_NAME", "CONTACT_TO_EMAIL", "TRUSTED_PROXY_COUNT", "ADMIN_ALLOWED_IPS", "DOWNLOAD_LIMIT_PER_ORDER", "NODE_ENV", "NODE_OPTIONS", "NEXT_RUNTIME", "NEXT_PHASE"]);
const LIVE_ONLY = /^(RAZORPAY_|BREVO_|CLOUDINARY_|PHOTOS_|BUNNY_|WA_|META_|CRM_|GOOGLE_|SHEET_|HOSTBOOK_|CRON_SECRET$|NEXT_PUBLIC_META_PIXEL_ID$|PAYMENT_PROVIDER$)|KEY|SECRET|TOKEN|PASSWORD/;

/** Switches `env` (normally process.env) to preview settings. Returns the names it removed. */
export function applyPreviewEnv(env) {
  if (env.PANDORA_PREVIEW === "1") return []; // already switched (a child process of the build)
  const db = previewDatabaseUri(env);
  const removed = [];
  for (const name of Object.keys(env)) {
    if (KEEP.has(name) || name === "DATABASE_URI" || name === "PREVIEW_DATABASE_URI") continue;
    if (LIVE_ONLY.test(name)) {
      delete env[name];
      removed.push(name);
    }
  }
  env.DATABASE_URI = db;
  delete env.PREVIEW_DATABASE_URI;
  env.AUTO_PUBLISH_CONTENT = "0";
  env.ALLOW_MOCK_PAYMENTS = "true";
  env.PANDORA_PREVIEW = "1";
  return removed;
}
