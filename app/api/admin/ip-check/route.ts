import { getPayloadClient } from "@/lib/cms/queries";
import { clientIp, forwardedChain, trustedProxyCount } from "@/lib/rateLimit";

/**
 * Admin-only check for TRUSTED_PROXY_COUNT, the setting that tells the rate limits which X-Forwarded-For entry is
 * the visitor's real address. Open https://<site>/api/admin/ip-check while logged in to /admin, from a normal
 * connection (no VPN), and compare the entries with your own public address.
 */
export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function GET(req: Request) {
  const payload = await getPayloadClient();
  const { user } = await payload.auth({ headers: req.headers });
  if (!user) return new Response("Please log in to /admin first, then open this page again.", { status: 401 });

  const chain = forwardedChain(req);
  const rows = chain
    .map((ip, i) => `<tr><td>${i + 1}</td><td><code>${esc(ip)}</code></td><td>${chain.length - i}</td></tr>`)
    .join("");
  const other = ["x-real-ip", "forwarded", "cf-connecting-ip", "true-client-ip", "x-client-ip"]
    .map((h) => [h, req.headers.get(h)] as const)
    .filter(([, v]) => v)
    .map(([h, v]) => `<li><code>${esc(h)}</code>: <code>${esc(String(v))}</code></li>`)
    .join("");
  const now = trustedProxyCount();

  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Visitor address check</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:760px;margin:30px auto;padding:0 18px;color:#2a2a2a}h1{color:#3B1F4A}table{border-collapse:collapse}td,th{border-bottom:1px solid #ddd;padding:6px 12px;text-align:left}code{background:#f4f4f4;padding:1px 4px;border-radius:3px}a{color:#3B1F4A}</style>
<h1>Visitor address check</h1>
<p>Your request reached the app with this <code>X-Forwarded-For</code> chain (left is what the visitor sent, right is what our hosting added):</p>
${chain.length ? `<table><tr><th>#</th><th>Address</th><th>TRUSTED_PROXY_COUNT that picks it</th></tr>${rows}</table>` : "<p><b>No X-Forwarded-For header.</b></p>"}
${other ? `<p>Other address headers:</p><ul>${other}</ul>` : ""}
<p>Find your own public address in the table (search "what is my IP" on this device, with any VPN off).
Set <code>TRUSTED_PROXY_COUNT</code> in Hostinger → Node.js → Environment variables to the number in the last column of that row, then redeploy.</p>
<p>Now: <code>TRUSTED_PROXY_COUNT=${now || "not set"}</code>, so the rate limits see you as <code>${esc(clientIp(req))}</code>.</p>
<p><a href="/admin">← Back to admin</a></p>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}
