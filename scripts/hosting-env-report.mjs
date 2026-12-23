// TEMPORARY probe (do not merge): prints which folder and which environment variable NAMES a Hostinger build or
// server sees, so a preview can be told apart from the live site. Values are printed only for names that are not
// set in the site's own .env and do not look secret.
import fs from "node:fs";

export function hostingEnvReport(where) {
  const site = new Set(["GOOGLE_SERVICE_ACCOUNT_JSON","RAZORPAY_WEBHOOK_SECRET","PAYLOAD_SECRET","CRON_SECRET","PHOTOS_PUBLIC_URL","PHOTOS_S3_SECRET","PHOTOS_S3_KEY_ID","PHOTOS_S3_BUCKET","PHOTOS_S3_REGION","PHOTOS_S3_ENDPOINT","AUTO_PUBLISH_CONTENT","CRM_SUPERADMINS","CRM_USERS","NEXT_PUBLIC_SITE_URL","RAZORPAY_KEY_SECRET","RAZORPAY_KEY_ID","BREVO_API_KEY","DATABASE_URI","CLOUDINARY_URL"]);
  const secretish = /KEY|SECRET|TOKEN|PASS|PWD|AUTH|CRED|COOKIE|SESSION|JSON|URI|DSN|PRIVATE/i;
  let real = "";
  try { real = fs.realpathSync(process.cwd()); } catch { /* ignore */ }
  const names = Object.keys(process.env).sort();
  const shown = names
    .filter((n) => !site.has(n) && !secretish.test(n))
    .map((n) => `${n}=${String(process.env[n]).slice(0, 160)}`);
  console.log(`[env-probe ${where}] cwd=${process.cwd()} real=${real} argv=${process.argv.slice(1, 3).join(" ")}`);
  console.log(`[env-probe ${where}] names=${names.join(",")}`);
  console.log(`[env-probe ${where}] values: ${shown.join(" | ")}`);
}

if (import.meta.url === `file://${process.argv[1]}`) hostingEnvReport("build-script");
