/** Reading Content-Security-Policy breach reports (app/api/csp-report). */
type Violation = { directive: string; blocked: string; page: string; sample: string };

const str = (v: unknown, n = 300) => String(v ?? "").slice(0, n);
/** Only the origin of a page or blocked address: paths and query strings can carry tokens. */
const where = (v: unknown) => {
  const s = str(v, 2000);
  if (!/^https?:/i.test(s)) return s.slice(0, 40); // "inline", "eval", "data", ...
  try { return new URL(s).origin; } catch { return "?"; }
};
const pagePath = (v: unknown) => { try { return new URL(str(v, 2000)).pathname.slice(0, 120); } catch { return "?"; } };

/** Both report formats: the old {"csp-report": {...}} and the Reporting API's [{type, body}]. */
export function violations(body: unknown): Violation[] {
  const list: Record<string, unknown>[] = [];
  if (Array.isArray(body)) {
    for (const r of body.slice(0, 20)) if (r && typeof r === "object" && (r as { type?: unknown }).type === "csp-violation") list.push(((r as { body?: unknown }).body ?? {}) as Record<string, unknown>);
  } else if (body && typeof body === "object" && "csp-report" in body) {
    list.push(((body as Record<string, unknown>)["csp-report"] ?? {}) as Record<string, unknown>);
  }
  return list.map((r) => ({
    directive: str(r.effectiveDirective ?? r["effective-directive"] ?? r["violated-directive"], 60),
    blocked: where(r.blockedURL ?? r["blocked-uri"]),
    page: pagePath(r.documentURL ?? r["document-uri"]),
    sample: str(r.sample ?? r["script-sample"], 60),
  }));
}
