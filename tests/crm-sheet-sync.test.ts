/**
 * Meta lead form -> Google Sheet -> CRM: the row planner (which rows are new), and the real CRM API reading a
 * company's sheet through a stubbed Google Sheets API (connect, sync now, scheduled job, background sync).
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { makeFakeDb } from "./fakeMongo";
import { _resetTokenCache, headerKeys, isMetaRow, parseSheetUrl, planSync, rowSig } from "@/lib/crm/sheetSync";

const fake = makeFakeDb();
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => ({ db: { connection: { db: fake } } }) }));

const SA_EMAIL = "leadflow-reader@demo-project.iam.gserviceaccount.com";
const { privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
process.env.PAYLOAD_SECRET = "test-secret";
process.env.CRON_SECRET = "cron-secret-123";
process.env.GOOGLE_SERVICE_ACCOUNT_JSON = JSON.stringify({ client_email: SA_EMAIL, private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString().replace(/\n/g, "\\n") });

// ---------- the row planner ----------
const H = ["id", "created_time", "full_name", "phone_number", "email", "campaign_name"];
const lead = (i: number) => [`l:${1000 + i}`, `2026-12-0${(i % 9) + 1}T10:00:00+0000`, `Person ${i}`, `p:+9198765${String(i).padStart(5, "0")}`, `p${i}@mail.in`, "Diwali Offer"];
const sheet = (n: number) => [H, ...Array.from({ length: n }, (_, i) => lead(i + 1))];

describe("planSync", () => {
  it("first sync from the headings takes every row", () => {
    const v = sheet(3);
    const p = planSync(v, { row: 1, sig: rowSig(v[0]) });
    expect(p.rows.map((r) => r.n)).toEqual([2, 3, 4]);
    expect(p.next).toEqual({ row: 4, sig: rowSig(v[3]) });
    expect(p.rescan).toBe(false);
  });
  it("then only rows appended after the remembered one", () => {
    const v = sheet(5);
    const p = planSync(v, { row: 4, sig: rowSig(v[3]) });
    expect(p.rows.map((r) => r.n)).toEqual([5, 6]);
    expect(planSync(v, p.next).rows).toEqual([]);
  });
  it("finds its place again when rows are inserted above", () => {
    const v = sheet(4);
    const cur = { row: 5, sig: rowSig(v[4]) };
    const moved = [H, lead(90), lead(91), ...v.slice(1), lead(5)];
    const p = planSync(moved, cur);
    expect(p.rows.map((r) => r.cells[0])).toEqual(["l:1005"]);
    expect(p.rescan).toBe(false);
  });
  it("checks every row again when the remembered row is gone", () => {
    const v = sheet(4);
    const p = planSync([H, lead(2), lead(3)], { row: 5, sig: rowSig(v[4]) });
    expect(p.rescan).toBe(true);
    expect(p.rows.map((r) => r.n)).toEqual([2, 3]);
  });
  it("ignores blank rows at the bottom and skips blank rows in between", () => {
    const v = [...sheet(2), ["", ""], lead(3), [], ["  "]];
    const p = planSync(v, { row: 1, sig: rowSig(v[0]) });
    expect(p.rows.map((r) => r.n)).toEqual([2, 3, 5]);
    expect(p.next.row).toBe(5);
  });
  it("takes at most `max` rows per run and continues next time", () => {
    const v = sheet(7);
    const a = planSync(v, { row: 1, sig: rowSig(v[0]) }, 3);
    expect(a.rows).toHaveLength(3);
    expect(a.more).toBe(true);
    const b = planSync(v, a.next, 3);
    expect(b.rows.map((r) => r.n)).toEqual([5, 6, 7]);
    expect(planSync(v, b.next, 3).more).toBe(false);
  });
});

describe("sheet helpers", () => {
  it("reads a sheet link or id, keeping the tab", () => {
    expect(parseSheetUrl("https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789/edit#gid=42")).toEqual({ id: "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789", gid: "42" });
    expect(parseSheetUrl("1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789")).toEqual({ id: "1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789", gid: null });
    expect(parseSheetUrl("https://example.com/x")).toBeNull();
    expect(parseSheetUrl("")).toBeNull();
  });
  it("makes headings unique and drops empty ones", () => {
    expect(headerKeys([" Name ", "", "Phone", "name"])).toEqual(["Name", null, "Phone", "name 2"]);
  });
  it("recognises rows that came from a Meta lead form", () => {
    expect(isMetaRow({ id: "l:123", full_name: "A" })).toBe(true);
    expect(isMetaRow({ Name: "A", platform: "ig" })).toBe(true);
    expect(isMetaRow({ Name: "A", adset_name: "Retarget" })).toBe(true);
    expect(isMetaRow({ Name: "A", Phone: "98765 43210", Timestamp: "1/12/2026" })).toBe(false);
  });
});

// ---------- the CRM API against a stubbed Google Sheets API ----------
const SHEET_ID = "1MetaLeadsSheetIdForTestsOnly_abcdefghij";
const SHEET_ID2 = "1PushCoOwnLeadsSheetForTestsOnly_klmnopq";
let values: string[][] = [];
let googleDenied = false;
const realFetch = globalThis.fetch;
const reply = (j: unknown, status = 200) => new Response(JSON.stringify(j), { status, headers: { "content-type": "application/json" } });
function googleFetch(input: RequestInfo | URL): Promise<Response> {
  const u = String(input);
  if (u.startsWith("https://oauth2.googleapis.com/token")) return Promise.resolve(reply({ access_token: "ya29.test", expires_in: 3600 }));
  if ([SHEET_ID, SHEET_ID2].some((id) => u.startsWith(`https://sheets.googleapis.com/v4/spreadsheets/${id}`))) {
    if (googleDenied) return Promise.resolve(reply({ error: { code: 403, message: "The caller does not have permission" } }, 403));
    if (u.includes("/values/")) {
      expect(decodeURIComponent(u)).toContain("'Leads'");
      return Promise.resolve(reply({ values }));
    }
    return Promise.resolve(reply({ properties: { title: "Meta leads" }, sheets: [{ properties: { sheetId: 0, title: "Notes" } }, { properties: { sheetId: 77, title: "Leads" } }] }));
  }
  if (u.startsWith("https://sheets.googleapis.com/")) return Promise.resolve(reply({ error: { message: "not found" } }, 404));
  return realFetch(input);
}

let route: typeof import("../app/api/crm/route");
let ipN = 0;
async function call(r: string, opts: { body?: unknown; cookie?: string; query?: string; headers?: Record<string, string> } = {}) {
  const req = new NextRequest(`http://localhost/api/crm?r=${r}${opts.query || ""}`, {
    method: opts.body !== undefined ? "POST" : "GET",
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    headers: { ...(opts.body !== undefined ? { "content-type": "application/json" } : {}), "x-forwarded-for": `10.9.0.${++ipN}`, ...(opts.cookie ? { cookie: opts.cookie } : {}), ...(opts.headers || {}) },
  });
  const res = await (req.method === "POST" ? route.POST(req) : route.GET(req));
  return { status: res.status, json: (await res.json().catch(() => ({}))) as any, setCookie: res.headers.get("set-cookie") || "" };
}
let A = "", B = "";
const get = (ck: string, r: string) => call(r, { cookie: ck });
const post = (ck: string, r: string, body: unknown = {}) => call(r, { cookie: ck, body });
const URL_ = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/edit#gid=77`;
const URL2 = `https://docs.google.com/spreadsheets/d/${SHEET_ID2}/edit#gid=77`;

beforeAll(async () => {
  vi.stubGlobal("fetch", googleFetch);
  _resetTokenCache();
  route = await import("../app/api/crm/route");
  const s = async (company: string, email: string) => (await call("signup", { body: { company, name: "Owner " + company, email, password: "password123" } })).setCookie.split(";")[0];
  A = await s("Sheet Co", "owner@sheetco.in");
  B = await s("Push Co", "owner@pushco.in");
});
afterAll(() => vi.unstubAllGlobals());

describe("Google Sheet auto-sync API", () => {
  it("shows the email to share the sheet with", async () => {
    const r = await get(A, "sheet_status");
    expect(r.json).toMatchObject({ ready: true, email: SA_EMAIL, sheet: null });
  });
  it("says what to do when the sheet is not shared with the CRM", async () => {
    googleDenied = true;
    const r = await post(A, "sheet_connect", { url: URL_ });
    googleDenied = false;
    expect(r.status).toBe(400);
    expect(r.json.error).toContain(SA_EMAIL);
    expect((await post(A, "sheet_connect", { url: "not a link" })).status).toBe(400);
  });
  it("connects the tab from the link and brings in the rows already there", async () => {
    values = sheet(3);
    const r = await post(A, "sheet_connect", { url: URL_, mode: "all" });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ added: 3, skipped: 0, sheet: { title: "Meta leads", tab: "Leads", total: 3, ok: true } });
    expect(r.json.columns).toContain("phone_number");
    const leads = (await get(A, "leads")).json;
    expect(leads).toHaveLength(3);
    const l = leads.find((x: any) => x.name === "Person 1");
    expect(l).toMatchObject({ source: "Meta Lead Ads", campaign: "Diwali Offer", email: "p1@mail.in", phone: "+919876500001", status: "New" });
    expect(l.imp).toMatch(/^gs_/);
    // shows up in Import history, so it can be undone
    const h = (await call("settings", { cookie: A, query: "&k=imports" })).json;
    expect(h.list[0]).toMatchObject({ id: l.imp, file: "Google Sheet: Meta leads", n: 3 });
  });
  it("Sync now picks up only new rows and skips leads already in the CRM", async () => {
    values = [...sheet(3), lead(4), [...lead(1).slice(0, 3), "p:+919876500001", "other@mail.in", "Diwali Offer"]];
    const r = await post(A, "sheet_sync");
    expect(r.json).toMatchObject({ added: 1, skipped: 1 });
    expect((await get(A, "leads")).json).toHaveLength(4);
    expect((await post(A, "sheet_sync")).json).toMatchObject({ added: 0, skipped: 0 });
  });
  it("a lead deleted in the CRM does not come back from the sheet", async () => {
    const l = (await get(A, "leads")).json.find((x: any) => x.name === "Person 4");
    expect((await call("leads_delete", { cookie: A, body: {}, query: `&id=${l.id}` })).status).toBe(200);
    values = [...values, lead(5)];
    expect((await post(A, "sheet_sync")).json).toMatchObject({ added: 1 });
    const names = (await get(A, "leads")).json.map((x: any) => x.name);
    expect(names).not.toContain("Person 4");
    expect(names).toContain("Person 5");
  });
  it("'only new rows' starts after what is in the sheet now, for that company only", async () => {
    values = sheet(5);
    const r = await post(B, "sheet_connect", { url: URL2, mode: "new" });
    expect(r.json).toMatchObject({ added: 0, sheet: { row: 6 } });
    expect((await get(B, "leads")).json).toHaveLength(0);
    values = [...sheet(5), lead(6)];
    expect((await post(B, "sheet_sync")).json).toMatchObject({ added: 1 });
    expect((await get(B, "leads")).json.map((x: any) => x.name)).toEqual(["Person 6"]);
  });
  it("a sheet connected to one company can't be connected by another", async () => {
    const r = await post(A, "sheet_connect", { url: URL2, mode: "new" });
    expect(r.status).toBe(409);
    expect(r.json.error).toMatch(/already connected to another LeadFlow account/);
    expect((await get(A, "sheet_status")).json.sheet).toMatchObject({ id: SHEET_ID }); // A keeps its own connection
  });
  it("the scheduled job needs the cron secret and reads every connected sheet", async () => {
    expect((await call("sheet_cron")).status).toBe(401);
    expect((await call("sheet_cron", { headers: { authorization: "Bearer wrong" } })).status).toBe(401);
    values = [...sheet(6), lead(7)];
    const r = await call("sheet_cron", { headers: { authorization: "Bearer cron-secret-123" } });
    expect(r.status).toBe(200);
    // Sheet Co last saw Person 5, so it gets Person 6 and 7; Push Co last saw Person 6, so it gets Person 7.
    expect(r.json).toMatchObject({ companies: 2, added: 3, errors: 0 });
  });
  it("keeps syncing in the background while the CRM is open", async () => {
    const ws = fake.collection("crm_workspaces");
    for (const w of ws.docs) if (w.sheetSync) w.sheetSync.at = Date.now() - 10 * 60_000;
    values = [...sheet(7), lead(8)];
    await get(A, "leads");
    await vi.waitFor(async () => expect((await get(A, "leads")).json.map((x: any) => x.name)).toContain("Person 8"));
  });
  it("only admins can change it, and stopping keeps the leads", async () => {
    await post(A, "user_save", { name: "Agent S", email: "agent@sheetco.in", role: "agent", password: "password123" });
    const ag = (await call("login", { body: { email: "agent@sheetco.in", password: "password123" } })).setCookie.split(";")[0];
    expect((await post(ag, "sheet_sync")).status).toBe(403);
    expect((await get(ag, "sheet_status")).status).toBe(403);
    const n = (await get(A, "leads")).json.length;
    expect((await post(A, "sheet_disconnect")).json.sheet).toBeNull();
    expect((await get(A, "leads")).json).toHaveLength(n);
    expect((await post(A, "sheet_sync")).status).toBe(400);
  });
});

describe("Meta -> Sheet Apps Script", () => {
  it("the CRM page shows the same script as docs/crm/meta-to-sheet.gs", () => {
    const html = fs.readFileSync(path.join(__dirname, "../public/CRM/index.html"), "utf8");
    const gs = fs.readFileSync(path.join(__dirname, "../docs/crm/meta-to-sheet.gs"), "utf8");
    const m = html.match(/<script type="text\/plain" id="metaGs">\n([\s\S]*?)<\/script>/);
    expect(m?.[1]).toBe(gs);
  });
  it("the customer guide shows the same script and is cached for offline use", () => {
    const html = fs.readFileSync(path.join(__dirname, "../public/CRM/meta-sheet-guide.html"), "utf8");
    const gs = fs.readFileSync(path.join(__dirname, "../docs/crm/meta-to-sheet.gs"), "utf8");
    expect(html.match(/<script type="text\/plain" id="metaGs">\n([\s\S]*?)<\/script>/)?.[1]).toBe(gs);
    expect(fs.readFileSync(path.join(__dirname, "../public/CRM/sw.js"), "utf8")).toContain('"meta-sheet-guide.html"');
    expect(fs.readFileSync(path.join(__dirname, "../public/CRM/index.html"), "utf8")).toContain('href="meta-sheet-guide.html"');
  });
});
