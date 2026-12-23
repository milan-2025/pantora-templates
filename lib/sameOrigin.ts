/** Requests that change data must come from this site (blocks cross-site form posts). Missing Origin is allowed (non-browser clients). */
export function sameOrigin(req: Request) {
  const o = req.headers.get("origin");
  if (!o) return true;
  try {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    return new URL(o).host === host;
  } catch {
    return false;
  }
}

/**
 * A data-changing call from a browser page of this site: POST, a JSON body type (a cross-site page can only send
 * that after a CORS preflight, which this site never allows) and, when the browser sends one, this site's Origin.
 */
export const sameSiteJsonPost = (req: Request) =>
  req.method === "POST" && /^application\/json\b/i.test(req.headers.get("content-type") || "") && sameOrigin(req);
