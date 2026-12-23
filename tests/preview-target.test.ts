import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyPreviewEnv, branchAt, isHostingerPreviewBuild, previewDatabaseUri } from "../lib/previewTarget.mjs";
import { autoPublishEnabled } from "../lib/content/autoPublish";
import { DEPLOY_TARGET } from "../lib/generated/deployTarget";

const LIVE = "mongodb+srv://site:pa%40ss@cluster0.abc.mongodb.net/pandora?retryWrites=true&w=majority";
const BUILD_DIR = "/home/u1/domains/pandoratemplates.com/hbuilds/sources/01a2/repository";

describe("telling a preview from the live site", () => {
  it("is a preview only for a Hostinger build of a branch other than main", () => {
    expect(isHostingerPreviewBuild(BUILD_DIR, "claude/some-change")).toBe(true);
    expect(isHostingerPreviewBuild(BUILD_DIR, "main")).toBe(false);
    expect(isHostingerPreviewBuild(BUILD_DIR, "")).toBe(false); // branch unreadable: treat as live
    expect(isHostingerPreviewBuild("/home/runner/work/pantora-templates/pantora-templates", "feature")).toBe(false); // CI
    expect(isHostingerPreviewBuild("/Users/me/pantora-templates", "feature")).toBe(false); // local
  });

  it("reads the branch from .git/HEAD, and nothing from a detached checkout", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "head-"));
    fs.mkdirSync(path.join(dir, ".git"));
    fs.writeFileSync(path.join(dir, ".git", "HEAD"), "ref: refs/heads/claude/x-y\n");
    expect(branchAt(dir)).toBe("claude/x-y");
    fs.writeFileSync(path.join(dir, ".git", "HEAD"), "9aac877043ba8d1d03a4ca3d1582d45496f109c6\n");
    expect(branchAt(dir)).toBe("");
    expect(branchAt(path.join(dir, "missing"))).toBe("");
  });

  it("ships with the live site's setting committed", () => {
    expect(DEPLOY_TARGET.preview).toBe(false);
  });
});

describe("the preview database", () => {
  it("is the live database's name plus -preview, on the same cluster", () => {
    expect(previewDatabaseUri({ DATABASE_URI: LIVE })).toBe(
      "mongodb+srv://site:pa%40ss@cluster0.abc.mongodb.net/pandora-preview?retryWrites=true&w=majority",
    );
    expect(previewDatabaseUri({ DATABASE_URI: "mongodb://h1:27017,h2:27017/?replicaSet=rs" })).toBe("mongodb://h1:27017,h2:27017/test-preview?replicaSet=rs");
  });

  it("uses PREVIEW_DATABASE_URI when set, but never the live address", () => {
    expect(previewDatabaseUri({ DATABASE_URI: LIVE, PREVIEW_DATABASE_URI: "mongodb://other/db" })).toBe("mongodb://other/db");
    expect(previewDatabaseUri({ DATABASE_URI: LIVE, PREVIEW_DATABASE_URI: LIVE })).toBe("");
  });

  it("gives no address (so the preview stops) when it can't work one out", () => {
    expect(previewDatabaseUri({ DATABASE_URI: "" })).toBe("");
    expect(previewDatabaseUri({ DATABASE_URI: "not a mongo url" })).toBe("");
    expect(previewDatabaseUri({ DATABASE_URI: "mongodb+srv://a:b@c.net/pandora-preview" })).toBe("");
  });
});

describe("preview settings", () => {
  it("drops live payment, email, storage and CRM keys and switches content packs off", () => {
    const env: Record<string, string | undefined> = {
      DATABASE_URI: LIVE, PAYLOAD_SECRET: "keep", NEXT_PUBLIC_SITE_URL: "https://pandoratemplates.com", PATH: "/bin",
      AUTO_PUBLISH_CONTENT: "1", RAZORPAY_KEY_ID: "rzp_live", RAZORPAY_KEY_SECRET: "x", RAZORPAY_WEBHOOK_SECRET: "x",
      BREVO_API_KEY: "x", CLOUDINARY_URL: "x", PHOTOS_S3_SECRET: "x", PHOTOS_S3_BUCKET: "b", CRON_SECRET: "x",
      CRM_USERS: "x", GOOGLE_SERVICE_ACCOUNT_JSON: "{}", WA_TOKEN: "x", NEXT_PUBLIC_META_PIXEL_ID: "1",
    };
    applyPreviewEnv(env);
    expect(env.DATABASE_URI).toContain("/pandora-preview?");
    expect(env.PAYLOAD_SECRET).toBe("keep");
    expect(env.NEXT_PUBLIC_SITE_URL).toBe("https://pandoratemplates.com");
    expect(env.PATH).toBe("/bin");
    expect(env.ALLOW_MOCK_PAYMENTS).toBe("true");
    for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "BREVO_API_KEY", "CLOUDINARY_URL", "PHOTOS_S3_SECRET", "PHOTOS_S3_BUCKET", "CRON_SECRET", "CRM_USERS", "GOOGLE_SERVICE_ACCOUNT_JSON", "WA_TOKEN", "NEXT_PUBLIC_META_PIXEL_ID"]) {
      expect(env[k], k).toBeUndefined();
    }
    expect(autoPublishEnabled(env)).toBe(false);
  });

  it("does nothing the second time (a child process of the build)", () => {
    const env: Record<string, string | undefined> = { DATABASE_URI: LIVE };
    applyPreviewEnv(env);
    const first = env.DATABASE_URI;
    expect(applyPreviewEnv(env)).toEqual([]);
    expect(env.DATABASE_URI).toBe(first);
  });

  it("leaves content packs on for the live site", () => {
    expect(autoPublishEnabled({ AUTO_PUBLISH_CONTENT: "1" })).toBe(true);
  });
});
