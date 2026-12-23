import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const create = vi.fn();
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => ({ create }) }));
const bearer = (req: Request) => (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
vi.mock("@/lib/planner/server", () => ({ subjectOf: async (req: Request) => ({ "tok-mom": "mom@x.in", "tok-support": "support:12" })[bearer(req)] ?? null }));
vi.mock("@/lib/workout/server", () => ({ emailOf: async (req: Request) => (bearer(req) === "wk-ok" ? "fit@x.in" : null) }));
vi.mock("@/lib/hostbook/server", () => ({ emailOf: async () => null }));
vi.mock("@/lib/invites", () => ({ authorize: async (req: Request, _p: unknown, slug: string) => (slug === "asha" && req.headers.get("x-edit-token") === "inv-key" ? { contactEmail: "asha@x.in" } : null) }));
vi.mock("@/lib/photos/server", () => ({ authorize: async () => { throw new Error("bad key"); } }));

let ip = 0;
const post = async (body: Record<string, unknown>, headers: Record<string, string> = {}) => {
  const { POST } = await import("../app/api/reviews/route");
  const res = await POST(new Request("http://x/api/reviews", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.8.0.${++ip}`, ...headers }, body: JSON.stringify(body) }));
  return { status: res.status, json: await res.json() };
};
const review = (product: string, extra: Record<string, unknown> = {}) => ({ product, rating: 5, quote: "It saved our wedding planning!", name: "Mom", consent: true, ...extra });

describe("in-app reviews need the app's sign-in", () => {
  beforeEach(() => create.mockClear());
  it("refuses anyone without proof, and never trusts a typed email", async () => {
    expect((await post(review("planner", { email: "someone@else.in" }))).status).toBe(401);
    expect((await post(review("planner"), { authorization: "Bearer forged" })).status).toBe(401);
    expect((await post(review("planner"), { authorization: "Bearer tok-support" })).status).toBe(401); // support view isn't a customer
    expect((await post(review("photos"), { "x-review-slug": "g1", "x-edit-token": "nope" })).status).toBe(401);
    expect((await post(review("crm"))).status).toBe(401); // the CRM's widget posts to the CRM API instead
    expect(create).not.toHaveBeenCalled();
  });
  it("saves the signed-in account's email, unticked", async () => {
    expect((await post(review("planner", { email: "typed@else.in" }), { authorization: "Bearer tok-mom" })).status).toBe(200);
    expect(create.mock.calls[0][0].data).toMatchObject({ product: "planner", email: "mom@x.in", show: false, source: "app" });
    expect((await post(review("workout"), { authorization: "Bearer wk-ok" })).status).toBe(200);
    expect((await post(review("invites"), { "x-review-slug": "asha", "x-edit-token": "inv-key" })).status).toBe(200);
    expect(create.mock.calls.map((c) => c[0].data.email)).toEqual(["mom@x.in", "fit@x.in", "asha@x.in"]);
  });
  it("one account can't flood the queue", async () => {
    const codes = [];
    for (let i = 0; i < 5; i++) codes.push((await post(review("workout"), { authorization: "Bearer wk-ok" })).status);
    expect(codes.filter((c) => c === 200).length).toBeLessThanOrEqual(3);
  });
});
