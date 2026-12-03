/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * LeadFlow CRM: read a Google Sheet on the server and work out which rows are new.
 *
 * The pipeline is: Meta Lead Ads form -> Google Sheet (Zapier/Make, or the free Apps Script in
 * docs/crm/META_TO_SHEET_TO_CRM.md) -> this module, which the CRM runs every few minutes
 * (cron, "Sync now", and while someone has the CRM open).
 *
 * Reading uses a Google service account (no extra npm packages): the company shares its sheet with the
 * service account's email as a Viewer, nothing is published and no secret key goes into the sheet.
 */
import crypto from "node:crypto";

// ---------- pure helpers (unit-tested) ----------

/** Accepts a full Google Sheets link or a bare spreadsheet id; keeps the tab (gid) when the link has one. */
export function parseSheetUrl(input: unknown): { id: string; gid: string | null } | null {
  const s = String(input ?? "").trim();
  if (!s) return null;
  const m = s.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/);
  const id = m ? m[1] : /^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : null;
  if (!id) return null;
  const g = s.match(/[#?&]gid=(\d+)/);
  return { id, gid: g ? g[1] : null };
}

const isBlank = (r: unknown[] | undefined) => !r || r.every((x) => String(x ?? "").trim() === "");

/** Fingerprint of one sheet row, so the CRM can tell whether rows above it were inserted, sorted or deleted. */
export const rowSig = (r: unknown[] | undefined) =>
  crypto.createHash("sha1").update(JSON.stringify((r || []).map((x) => String(x ?? "").trim()))).digest("base64url").slice(0, 16);

/** Heading row -> unique, trimmed keys (empty headings are dropped, repeats get " 2", " 3"). */
export function headerKeys(hdr: unknown[]): (string | null)[] {
  const seen = new Map<string, number>();
  return hdr.map((h) => {
    const k = String(h ?? "").trim();
    if (!k) return null;
    const n = (seen.get(k.toLowerCase()) || 0) + 1;
    seen.set(k.toLowerCase(), n);
    return n === 1 ? k : `${k} ${n}`;
  });
}

export function rowToObject(keys: (string | null)[], r: unknown[]): Record<string, string> {
  const o: Record<string, string> = {};
  keys.forEach((k, i) => { if (k) o[k] = String(r[i] ?? "").trim(); });
  return o;
}

export type Cursor = { row: number; sig: string };
export type Plan = {
  /** Rows to import now, with their 1-based sheet row numbers. */
  rows: { n: number; cells: string[] }[];
  /** Where the next run should continue from (last row looked at). */
  next: Cursor;
  /** True when the remembered row moved and could not be found: every row is checked again (duplicates are skipped by phone/email). */
  rescan: boolean;
  /** More new rows are waiting than one run takes. */
  more: boolean;
};

/**
 * Decides which rows of `values` (row 1 = headings) are new since `cur`.
 * `cur.row` is the 1-based number of the last row already handled; 1 means "only the headings so far".
 */
export function planSync(values: string[][], cur: Cursor, max = 500): Plan {
  let last = values.length;
  while (last > 1 && isBlank(values[last - 1])) last--;
  const at = (n: number) => values[n - 1];
  let from: number; // 1-based row to start importing at
  let rescan = false;
  if (cur.row >= 1 && cur.row <= last && rowSig(at(cur.row)) === cur.sig) from = cur.row + 1;
  else {
    // The remembered row moved (rows inserted/deleted/sorted above it): find it again, newest first.
    let found = 0;
    for (let n = last; n >= 1; n--) if (rowSig(at(n)) === cur.sig) { found = n; break; }
    if (found) from = found + 1;
    else { from = 2; rescan = last >= 2; }
  }
  const end = Math.min(last, from + max - 1);
  const rows: Plan["rows"] = [];
  for (let n = from; n <= end; n++) if (!isBlank(at(n))) rows.push({ n, cells: at(n).map((x) => String(x ?? "")) });
  const stop = Math.max(end, from - 1, 1);
  return { rows, next: { row: stop, sig: rowSig(at(stop)) }, rescan, more: end < last };
}

/** A sheet row that came from a Meta (Facebook / Instagram) lead form, so the lead can say so. */
export function isMetaRow(o: Record<string, string>): boolean {
  const keys = Object.keys(o).map((k) => k.toLowerCase());
  const v = (k: string) => (o[Object.keys(o).find((x) => x.toLowerCase() === k) || ""] || "").toLowerCase();
  if (["fb", "ig", "facebook", "instagram", "messenger"].includes(v("platform"))) return true;
  if (/^l:\d+/.test(v("id"))) return true; // Meta's own lead export
  if (/^p:\+?\d/.test(v("phone_number"))) return true;
  return keys.some((k) => ["adset_name", "ad set name", "form_name", "form_id", "leadgen_id", "ad_id", "adset_id"].includes(k));
}

// ---------- Google service account ----------

export class SheetError extends Error {}

type SA = { email: string; key: string };
function serviceAccount(env = process.env): SA | null {
  const raw = (env.GOOGLE_SERVICE_ACCOUNT_JSON || "").trim();
  if (raw) {
    for (const txt of [raw, Buffer.from(raw, "base64").toString("utf8")]) {
      try {
        const j = JSON.parse(txt);
        if (j.client_email && j.private_key) return { email: j.client_email, key: String(j.private_key).replace(/\\n/g, "\n") };
      } catch { /* try the next form */ }
    }
  }
  const email = (env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "").trim();
  const key = (env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n").trim();
  return email && key ? { email, key } : null;
}
/** The email a company must share its sheet with, or null when the server has no Google key yet. */
export const serviceEmail = () => serviceAccount()?.email || null;

let tok: { v: string; exp: number; email: string } | null = null;
async function accessToken(sa: SA): Promise<string> {
  if (tok && tok.email === sa.email && tok.exp > Date.now() + 60_000) return tok.v;
  const now = Math.floor(Date.now() / 1000);
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${b({ alg: "RS256", typ: "JWT" })}.${b({ iss: sa.email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  let sig: string;
  try { sig = crypto.createSign("RSA-SHA256").update(unsigned).sign(sa.key, "base64url"); } catch { throw new SheetError("The server's Google key is not valid. Check GOOGLE_SERVICE_ACCOUNT_JSON."); }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${sig}` }),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new SheetError("Google refused the server's key (" + (j.error_description || j.error || res.status) + ").");
  tok = { v: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000, email: sa.email };
  return tok.v;
}

async function gget(url: string, token: string, sa: SA) {
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` } });
  const j: any = await res.json().catch(() => ({}));
  if (res.ok) return j;
  if (res.status === 403) {
    if (/has not been used|is disabled|SERVICE_DISABLED/i.test(j.error?.message || "")) throw new SheetError("The Google Sheets API is switched off for the server's Google project. Turn it on in Google Cloud → APIs & Services.");
    throw new SheetError(`No access to this sheet. In Google Sheets press Share and add ${sa.email} as a Viewer.`);
  }
  if (res.status === 404) throw new SheetError("Sheet not found. Check the link.");
  throw new SheetError("Google Sheets error: " + (j.error?.message || res.status));
}

/** Reads one tab of a spreadsheet as text, exactly as shown in the sheet. */
export async function readSheet(id: string, gid: string | null): Promise<{ title: string; tab: string; values: string[][] }> {
  const sa = serviceAccount();
  if (!sa) throw new SheetError("Google Sheets reading is not set up on the server yet (GOOGLE_SERVICE_ACCOUNT_JSON).");
  const t = await accessToken(sa);
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}`;
  const meta = await gget(`${base}?fields=properties.title,sheets.properties(sheetId,title)`, t, sa);
  const tabs: any[] = (meta.sheets || []).map((s: any) => s.properties);
  const tab = (gid != null ? tabs.find((p) => String(p.sheetId) === String(gid)) : null) || tabs[0];
  if (!tab) throw new SheetError("This spreadsheet has no tabs.");
  const range = `'${String(tab.title).replace(/'/g, "''")}'`;
  const v = await gget(`${base}/values/${encodeURIComponent(range)}?majorDimension=ROWS&valueRenderOption=FORMATTED_VALUE`, t, sa);
  return { title: String(meta.properties?.title || "Google Sheet"), tab: String(tab.title), values: (v.values || []) as string[][] };
}

/** Tests only. */
export const _resetTokenCache = () => { tok = null; };
