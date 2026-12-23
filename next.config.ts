import type { NextConfig } from "next";
import { withPayload } from "@payloadcms/next/withPayload";
import { LEGACY_REDIRECTS } from "./lib/siteLinks";
import { safeFilename } from "./lib/chunkNames";
import { CSP_REPORT_ONLY, PERMISSIONS_POLICY } from "./lib/securityHeaders";
// @ts-expect-error temporary probe, plain .mjs
import { hostingEnvReport } from "./scripts/hosting-env-report.mjs";
hostingEnvReport("next.config");

/** Sent with every response. Pages that must never be framed add X-Frame-Options: DENY below (later rules win). */
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The planner shows the invite editor and photo gallery from this site in frames, so same-site framing stays allowed.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Microphone (voice notes in the planner and workout) and camera only for this site, never for embedded pages.
  { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
  { key: "Reporting-Endpoints", value: 'csp="/api/csp-report"' },
  { key: "Content-Security-Policy-Report-Only", value: CSP_REPORT_ONLY },
];

/**
 * The site's own Cloudinary account. The image optimizer only fetches from it, so nobody can make the server load
 * and process images from an account they control. Read from CLOUDINARY_URL (cloudinary://key:secret@<cloud>) or
 * CLOUDINARY_CLOUD_NAME; the fallback is the live account, for builds that don't see those variables.
 */
const cloudinaryCloud =
  /@([a-z0-9_-]+)\/?$/i.exec(process.env.CLOUDINARY_URL ?? "")?.[1] || process.env.CLOUDINARY_CLOUD_NAME || "blyg9ch6";

const nextConfig: NextConfig = {
  experimental: { cpus: 2, globalNotFound: true },
  poweredByHeader: false,
  // Pages refresh every few minutes. Without this, the CDN may keep serving a page for up to a year after it goes
  // stale, and an old page points at script files that the next deploy has deleted ("This page couldn't load").
  expireTime: 3600,
  // Reads its own data files from its folder, which bundling breaks.
  serverExternalPackages: ["fontkit"],
  // PDF invites are drawn on the server from these files.
  outputFileTracingIncludes: { "/pdf/**": ["./public/pdf-invites/{art,scene,fonts}/**/*.{jpg,ttf}"], "/api/pdf-invites/**": ["./public/pdf-invites/{art,scene,fonts}/**/*.{jpg,ttf}"], "/api/planner/**": ["./public/pdf-invites/fonts/*.ttf"], "/api/photos/**": ["./public/pdf-invites/fonts/*.ttf"] },
  // Browser script files get names without brackets or parentheses (see lib/chunkNames.ts).
  webpack(config, { isServer, dev }) {
    if (!isServer && !dev && config.output) {
      if (typeof config.output.filename === "string") config.output.filename = safeFilename(config.output.filename);
      if (typeof config.output.chunkFilename === "string") config.output.chunkFilename = safeFilename(config.output.chunkFilename);
    }
    return config;
  },
  // Old or mistyped addresses that are still shared in ads, chats and bookmarks.
  async redirects() {
    return LEGACY_REDIRECTS.map((r) => ({ ...r, permanent: true }));
  },
  // LeadFlow CRM lives at /CRM (static screens in public/CRM, server code in app/api/crm).
  // Rewrite paths match regardless of letter case, so /crm also opens the CRM app; the CRM sales page has its own address.
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/CRM", destination: "/CRM/index.html" },
        // Online wedding planner (static app in public/planner, server code in app/api/planner).
        { source: "/planner", destination: "/planner/index.html" },
        { source: "/planner/signup", destination: "/planner/index.html" },
        { source: "/planner/login", destination: "/planner/index.html" },
        // Workout app (static app in public/workout, server code in app/api/workout).
        { source: "/workout", destination: "/workout/index.html" },
        { source: "/workout/signup", destination: "/workout/index.html" },
        { source: "/workout/login", destination: "/workout/index.html" },
        { source: "/crm-software", destination: "/crm-software.html" },
        { source: "/real-estate-crm", destination: "/real-estate-crm.html" },
        { source: "/CRM/api.php", destination: "/api/crm" },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
  // Security headers everywhere; Stays: keep private screens and share links out of search engines, and stop other sites framing them.
  async headers() {
    const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      { source: "/stay/s/:token*", headers: noindex },
      { source: "/stays/admin", headers: [...noindex, { key: "X-Frame-Options", value: "DENY" }] },
      { source: "/stays/host", headers: [...noindex, { key: "X-Frame-Options", value: "DENY" }] },
      { source: "/api/stays/:path*", headers: noindex },
      { source: "/stays/admin-sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/stays/admin" }] },
      // Wedding planner: offline worker for /planner, and run sheets shared by link stay out of search engines.
      // Self-hosted font files (public/fonts): a new version gets a new file name, so they can be cached for a year.
      { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Text reader for ID photos (public/ocr/<version>): fixed files, fetched once per phone.
      { source: "/ocr/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Invite theme artwork (public/invite-themes): large images guests load on every open; a week is safe to cache.
      { source: "/invite-themes/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      // PDF invite artwork and lettering (public/pdf-invites): the same week.
      { source: "/pdf-invites/:dir(art|scene|thumb|lp|fonts)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
      { source: "/planner-sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: "/planner/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/planner" }] },
      { source: "/workout-sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      { source: "/hostbook-sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
      // LeadFlow CRM screens and files: always check with the server, so the CDN doesn't keep serving an old page after a deploy.
      { source: "/CRM/:path*", headers: [{ key: "Cache-Control", value: "no-cache" }, ...noindex] },
      { source: "/CRM", headers: noindex },
      { source: "/planner/share/:token*", headers: [...noindex, { key: "X-Frame-Options", value: "DENY" }] },
    ];
  },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "res.cloudinary.com", pathname: `/${cloudinaryCloud}/**` }],
  },
};

export default withPayload(nextConfig, { devBundleServerPackages: false });
