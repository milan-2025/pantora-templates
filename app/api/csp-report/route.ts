import { violations } from "@/lib/cspReport";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

/** Browsers post Content-Security-Policy breaches here (next.config.ts, report-only for now); they go to the server log. */
export async function POST(req: Request) {
  if (!rateLimit(`csp-report:${clientIp(req)}`, 60, 3600_000)) return new Response(null, { status: 204 });
  const text = (await req.text().catch(() => "")).slice(0, 64_000);
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* not JSON: ignore */ }
  for (const v of violations(body)) {
    // Each kind of breach once an hour per server, so a busy page can't flood the log.
    if (!rateLimit(`csp-seen:${v.directive}:${v.blocked}`, 1, 3600_000)) continue;
    console.warn(`[csp] ${v.directive} would block ${v.blocked} on ${v.page}${v.sample ? ` (${v.sample})` : ""}`);
  }
  return new Response(null, { status: 204 });
}
