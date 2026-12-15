import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
import { fakePayload } from "./plannerFakePayload";
let adminUser: unknown = null;
const logs: string[] = [];
vi.mock("@/lib/cms/queries", () => ({
  getPayloadClient: async () =>
    Object.assign(Object.create(fakePayload), { auth: async () => ({ user: adminUser }), logger: { warn: (m: string) => logs.push(m), info: () => {}, error: () => {} } }),
}));
import * as server from "@/lib/planner/server";
import { canEditSection, hiddenFor } from "@/lib/planner/core";
import { disconnectPlanner } from "@/collections/Invites";

const subjectOfToken = (t: string) => Buffer.from(t.split(".")[0], "base64url").toString();
const bearer = (t: string) => new Request("http://x/api/planner/me", { headers: { authorization: `Bearer ${t}` } });

describe("admin edit pass for one customer planner", () => {
  it("has the owner's rights on that planner only, never another", async () => {
    const p = await server.createPlanner(fakePayload, "own@x.in", {});
    const other = await server.createPlanner(fakePayload, "else@x.in", {});
    const doc = await fakePayload.findByID({ collection: "planners", id: p.id });
    expect(server.roleFor(doc, `admin:${p.id}`)).toBe("owner");
    expect(server.roleFor(doc, `admin:${other.id}`)).toBeNull();
    expect(canEditSection({ ...doc, collaborators: [] }, `admin:${p.id}`, "invite")).toBe(true);
    expect(canEditSection({ ...doc, collaborators: [] }, `admin:${other.id}`, "invite")).toBe(false);
    expect(hiddenFor(doc, `admin:${p.id}`)).toEqual([]);
  });

  it("is opened only by a logged-in admin, and edits show as Pandora admin", async () => {
    const p = await server.createPlanner(fakePayload, "own2@x.in", {});
    const { GET } = await import("@/app/api/planner/admin-open/[id]/route");
    const open = (q = "") => GET(new Request(`http://x/api/planner/admin-open/${p.id}${q}`), { params: Promise.resolve({ id: String(p.id) }) });
    adminUser = null;
    expect((await open("?mode=edit")).status).toBe(401);
    adminUser = { id: "a1", email: "admin@pandoratemplates.com" };
    const view = (await open()).headers.get("location")!;
    expect(subjectOfToken(view.split("#support=")[1])).toBe(`support:${p.id}`);
    const edit = (await open("?mode=edit")).headers.get("location")!;
    const token = edit.split("#support=")[1];
    expect(subjectOfToken(token)).toBe(`admin:${p.id}`);
    expect(logs.at(-1)).toMatch(/admin edit pass opened by admin@pandoratemplates.com/);

    // The planner app sees one planner with the owner's role, and is never handed a longer login.
    const me = await (await import("@/app/api/planner/me/route")).GET(bearer(token), { params: Promise.resolve({}) } as never);
    const body = await me.json();
    expect(body).toMatchObject({ email: null, support: true, planners: [{ id: String(p.id), role: "owner" }] });
    expect(body.token).toBeUndefined();

    // It can change the planner like the owner, recorded as the admin pass.
    const { doc, role, subject } = await server.openPlanner(bearer(token), fakePayload as never, String(p.id));
    expect(role).toBe("owner");
    await server.savePlanner(fakePayload, String(doc.id), subject, role, [{ c: "guests", id: "g9", r: { id: "g9", name: "Gupta ji" } }]);
    const saved = await fakePayload.findByID({ collection: "planners", id: p.id });
    expect((saved.state.guests as { name: string }[]).map((g) => g.name)).toContain("Gupta ji");

    // But not the customer's account: no password change, no new planners.
    const pw = await (await import("@/app/api/planner/me/password/route")).POST(new Request("http://x", { method: "POST", headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ password: "new pass 12345" }) }), { params: Promise.resolve({}) } as never);
    expect(pw.status).toBe(401);
  });
});

describe("Disconnect from planner (admin)", () => {
  const hook = disconnectPlanner as unknown as (a: unknown) => Promise<Record<string, unknown>>;
  it("unlinks both sides and nothing else; a planner linked to another invite is left alone", async () => {
    const updates: { id: string; data: Record<string, unknown> }[] = [];
    const planner = { id: "pl1", invite: "inv1" };
    const payload = { findByID: async () => planner, update: async (a: { id: string; data: Record<string, unknown> }) => { updates.push(a); return a; } };
    const orig = { id: "inv1", planner: "pl1", plannerSyncAt: "2026-12-01", plannerNote: "x", state: { gu: [1, 2] } };
    const d = await hook({ data: { disconnectPlanner: true, names: "A & B" }, originalDoc: orig, req: { payload }, operation: "update" });
    expect(d).toMatchObject({ disconnectPlanner: false, planner: null, plannerSyncAt: null, plannerNote: null, names: "A & B" });
    expect(d.state).toBeUndefined();
    expect(updates).toEqual([expect.objectContaining({ id: "pl1", data: { invite: null } })]);

    updates.length = 0;
    planner.invite = "inv2";
    const d2 = await hook({ data: { disconnectPlanner: true }, originalDoc: orig, req: { payload }, operation: "update" });
    expect(d2.planner).toBeNull();
    expect(updates).toEqual([]);

    const untouched = await hook({ data: { names: "A & B" }, originalDoc: orig, req: { payload }, operation: "update" });
    expect(untouched).toEqual({ names: "A & B" });
  });
});
