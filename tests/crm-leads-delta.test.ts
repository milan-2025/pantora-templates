/**
 * The open CRM asks every 5 seconds for only the leads that changed (r=leads&since=…), instead of the whole list.
 * Tests the real API handler against an in-memory database.
 */
import { beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { makeFakeDb } from "./fakeMongo";

const fake = makeFakeDb();
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => ({ db: { connection: { db: fake } } }) }));
process.env.PAYLOAD_SECRET = "test-secret";

let route: typeof import("../app/api/crm/route");
let ipN = 0;
async function call(r: string, opts: { body?: unknown; cookie?: string; query?: string } = {}) {
  const req = new NextRequest(`http://localhost/api/crm?r=${r}${opts.query || ""}`, {
    method: opts.body !== undefined ? "POST" : "GET",
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    headers: { ...(opts.body !== undefined ? { "content-type": "application/json" } : {}), "x-forwarded-for": `10.1.0.${++ipN}`, ...(opts.cookie ? { cookie: opts.cookie } : {}) },
  });
  const res = await (req.method === "POST" ? route.POST(req) : route.GET(req));
  return { status: res.status, json: (await res.json().catch(() => ({}))) as any, at: Number(res.headers.get("x-at") || 0), setCookie: res.headers.get("set-cookie") || "" };
}
const leadsDoc = (name: string) => fake.collection("crm_leads").docs.find((d: any) => d.data.name === name)!;
let admin = "", agent = "";
const get = (cookie: string, query = "") => call("leads", { cookie, query });
const post = (cookie: string, r: string, body: unknown, query = "") => call(r, { cookie, body, query });

beforeAll(async () => {
  route = await import("../app/api/crm/route");
  const s = await call("signup", { body: { company: "Delta Co", name: "Owner", email: "owner@delta-co.in", password: "password123" } });
  admin = s.setCookie.split(";")[0];
  await post(admin, "user_save", { name: "Agent One", email: "agent@delta-co.in", role: "agent", password: "password123" });
  agent = (await call("login", { body: { email: "agent@delta-co.in", password: "password123" } })).setCookie.split(";")[0];
  for (const name of ["Old One", "Old Two", "Agent's Lead"]) await post(admin, "leads_add", { name, phone: "9" + Math.floor(1e8 + Math.random() * 9e8), owner: name === "Agent's Lead" ? "Agent One" : "Owner" });
  // Pretend these were last changed an hour ago.
  for (const d of fake.collection("crm_leads").docs) d.mod = Date.now() - 3600_000;
});

describe("only the leads that changed", () => {
  it("the whole list still comes as a plain list, with the time it is current to", async () => {
    const r = await get(admin);
    expect(Array.isArray(r.json)).toBe(true);
    expect(r.json.map((l: any) => l.name).sort()).toEqual(["Agent's Lead", "Old One", "Old Two"]);
    expect(r.at).toBeGreaterThan(Date.now() - 5000);
  });

  it("with nothing changed, sends no leads", async () => {
    const r = await get(admin, "&since=" + Date.now());
    expect(r.json).toMatchObject({ rows: [], gone: [] });
    expect(r.json.at).toBeGreaterThan(0);
  });

  it("sends a new lead, an edited lead and the id of a deleted lead, and nothing else", async () => {
    const since = Date.now();
    await post(admin, "leads_add", { name: "Fresh", phone: "9123456789" });
    await post(admin, "leads_update", { status: "Contacted" }, "&id=" + leadsDoc("Old One")._id);
    const goneId = leadsDoc("Old Two")._id;
    await post(admin, "leads_delete", {}, "&id=" + goneId);
    const r = await get(admin, "&since=" + since);
    expect(r.json.rows.map((l: any) => l.name).sort()).toEqual(["Fresh", "Old One"]);
    expect(r.json.rows.find((l: any) => l.name === "Old One").status).toBe("Contacted");
    expect(r.json.gone).toEqual([goneId]);
  });

  it("changes made by other parts of the CRM count too (renaming a team member updates their leads)", async () => {
    const d = leadsDoc("Agent's Lead");
    for (const x of fake.collection("crm_leads").docs) x.mod = Date.now() - 3600_000;
    const since = Date.now() - 60_000;
    expect((await get(admin, "&since=" + since)).json.rows).toEqual([]);
    const u = fake.collection("crm_users").docs.find((x: any) => x.name === "Agent One")!;
    expect((await post(admin, "user_save", { id: u._id, name: "Agent Uno", email: "agent@delta-co.in", role: "agent" })).status).toBe(200);
    const rows = (await get(admin, "&since=" + since)).json.rows;
    expect(rows.map((l: any) => l.id)).toEqual([d._id]);
    expect(rows[0].owner).toBe("Agent Uno");
    await post(admin, "user_save", { id: u._id, name: "Agent One", email: "agent@delta-co.in", role: "agent" });
  });

  it("an agent only gets their own leads, and is told to drop a lead handed to someone else", async () => {
    const id = leadsDoc("Agent's Lead")._id;
    const since = Date.now();
    await post(admin, "leads_update", { owner: "Owner" }, "&id=" + id);
    const r = await get(agent, "&since=" + since);
    expect(r.json.rows).toEqual([]);
    expect(r.json.gone).toContain(id);
    // An admin's change to someone else's lead never reaches the agent as a row.
    await post(admin, "leads_update", { status: "Won" }, "&id=" + leadsDoc("Fresh")._id);
    expect((await get(agent, "&since=" + since)).json.rows.map((l: any) => l.name)).not.toContain("Fresh");
  });

  it("a device that hasn't asked for over a day gets the whole list again", async () => {
    const r = await get(admin, "&since=" + (Date.now() - 2 * 86400_000));
    expect(Array.isArray(r.json)).toBe(true);
    expect(r.at).toBeGreaterThan(0);
  });

  it("every lead written through the API is stamped with when it changed", async () => {
    await post(admin, "leads_add", { name: "Stamped", phone: "9000000001" });
    expect(leadsDoc("Stamped").mod).toBeGreaterThan(Date.now() - 5000);
  });
});
