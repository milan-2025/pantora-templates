/**
 * The guest app's HTML pages. The page itself is small: the family's data goes in inline (window.__APP__) and
 * public/guest-app/app.js draws it. Kept free of server-only imports so tests can render it.
 */
import { scriptJson } from "@/lib/shaadi/themes";

/** Bump when public/guest-app/app.js or app.css change, so phones fetch the new files. */
// Bump when public/guest-app/app.js or app.css changes, so phones and the site cache fetch the new files.
export const ASSET_VERSION = "5";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export type PageHead = { title: string; description: string; manifest?: string; devNotice?: string };

export function guestAppHtml(head: PageHead, data: Record<string, unknown>) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(head.title)}</title><meta name="robots" content="noindex,nofollow"><meta name="description" content="${esc(head.description)}">
<meta property="og:title" content="${esc(head.title)}"><meta property="og:description" content="${esc(head.description)}"><meta property="og:type" content="website">
<meta name="theme-color" content="#7a1424"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Wedding"><link rel="apple-touch-icon" href="/guest-app/apple-touch-icon.png"><link rel="icon" href="/guest-app/icon-192.png">
${head.manifest ? `<link rel="manifest" href="${esc(head.manifest)}">` : ""}
<link rel="stylesheet" href="/guest-app/app.css?v=${ASSET_VERSION}">
<script>window.__APP__=${scriptJson({ ...data, devNotice: head.devNotice || "" })};</script>
<script src="/guest-app/app.js?v=${ASSET_VERSION}" defer></script>
</head><body>${devBar(head.devNotice)}<div class="wrap"><p style="text-align:center;padding:40px 0;color:#7b6a60">Opening the wedding app…</p></div></body></html>`;
}

const devBar = (notice?: string) => (notice ? `<div class="dev" role="status">🚧 ${esc(notice)}</div>` : "");

/** A plain page for "this link doesn't work" and "not open yet", with a way to ask to join. */
export function guestAppMessageHtml(title: string, message: string, joinHref?: string, devNotice?: string) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#7a1424">
<link rel="stylesheet" href="/guest-app/app.css?v=${ASSET_VERSION}"></head><body class="join">${devBar(devNotice)}<div class="wrap">
<div class="card" style="margin-top:40px;text-align:center"><h2>${esc(title)}</h2><p>${esc(message)}</p>${joinHref ? `<a class="btn" href="${esc(joinHref)}">Ask to join</a>` : ""}</div></div></body></html>`;
}

export const htmlResponse = (html: string, status = 200) =>
  new Response(html, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "content-security-policy": "frame-ancestors 'self'" },
  });
