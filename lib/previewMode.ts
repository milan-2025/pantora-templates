/**
 * Import this first wherever the app starts (payload.config.ts, next.config.ts). In a Hostinger pull request
 * preview it swaps the live settings for preview ones before anything reads them: its own database, no content
 * packs, demo payments, and no email, storage or messaging keys. On the live site it does nothing.
 * See lib/previewTarget.mjs for how a preview is recognised.
 */
import { DEPLOY_TARGET } from "./generated/deployTarget";
import { applyPreviewEnv } from "./previewTarget.mjs";

export const IS_PREVIEW: boolean = DEPLOY_TARGET.preview;

const g = globalThis as { __pandoraPreviewApplied?: boolean };
if (IS_PREVIEW && !g.__pandoraPreviewApplied) {
  g.__pandoraPreviewApplied = true;
  applyPreviewEnv(process.env);
}
