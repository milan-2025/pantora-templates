import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakePayload } from "./plannerFakePayload";
vi.mock("server-only", () => ({}));
const mails: { to: { email: string }[]; subject: string; html: string }[] = [];
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: async (m: never) => { mails.push(m); return { sent: true }; } }));
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));
let order = 0;
vi.mock("@/lib/payments", () => ({ getPaymentProvider: () => ({ createOrder: async () => ({ orderId: "pro_" + ++order, provider: "mock" }), verify: async () => ({ ok: true, paymentId: "pay_1" }) }) }));
process.env.PAYLOAD_SECRET = "test-secret";
import { addWedding, brandOf, handOver, markProPaid, proCheckout, proView, saveBusiness, setDone, setTeam, startStudio, studioFor, studioLogo } from "@/lib/planner/pro";
import { DEFAULT_PRO, cleanBusiness, proAccess, proConfig, proRole, readLogo, weddingCard } from "@/lib/planner/proCore";
import { createPlanner, listMine, meta, openPlanner, roleFor, sharedRunSheet, setShareLink } from "@/lib/planner/server";
import { effectiveStatus, makeToken } from "@/lib/planner/core";
import { plannerItem, proItem } from "@/lib/followups/core";
import { runSheetPage } from "@/lib/planner/sharePage";
import { GET, POST } from "@/app/api/planner/pro/route";
import { POST as checkout } from "@/app/api/planner/planners/[id]/checkout/route";

const P = fakePayload as any, ME = "riya@saffron.in", AMIT = "amit@saffron.in", BRIDE = "ananya@example.com";
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const couple = (bride: string, groom = "Arjun", date = "") => ({ state: { settings: { bride, groom, date } } });
const mine = async (e = ME) => (await studioFor(P, e))!;
const start = async () => { await startStudio(P, ME, { name: "Saffron Weddings", phone: "98765 43210" }); return mine(); };
const paid = async (plan = "studio") => { const { studio, role } = await mine(); const o = await proCheckout(P, studio, role, plan); await markProPaid(P, o.orderId, "pay_1"); return mine(); };
const planner = (id: string) => fakePayload.db.planners.find((d: any) => d.id === id) as any;

beforeEach(() => { for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k]; P.globals = {}; mails.length = 0; });

describe("rules", () => {
  it("lets the admin change prices and limits, and keeps the rest", () => {
    const c = proConfig({ trialDays: 7, plans: [{ planId: "solo", price: 7999, weddings: 5, on: false }, { planId: "studio", price: 0 }] });
    expect(c.trialDays).toBe(7);
    expect(c.plans[0]).toMatchObject({ price: 7999, weddings: 5, team: 1, on: false });
    expect(c.plans[1].price).toBe(DEFAULT_PRO.plans[1].price);
  });
  it("knows a trial, a plan, an ended one and a paused one", () => {
    const soon = new Date(Date.now() + 5 * 864e5).toISOString(), gone = new Date(Date.now() - 1).toISOString();
    expect(proAccess({ status: "trial", expiresAt: soon }, DEFAULT_PRO)).toMatchObject({ status: "trial", live: true, weddings: 2, daysLeft: 5 });
    expect(proAccess({ status: "paid", plan: "agency", expiresAt: soon }, DEFAULT_PRO)).toMatchObject({ status: "active", weddings: 80 });
    expect(proAccess({ status: "paid", plan: "agency", expiresAt: gone }, DEFAULT_PRO)).toMatchObject({ status: "ended", live: false });
    expect(proAccess({ status: "suspended", expiresAt: soon }, DEFAULT_PRO).live).toBe(false);
    expect(proRole({ ownerEmail: ME, team: [{ email: AMIT }] }, "support:1")).toBeNull();
  });
  it("cleans the business details and only takes real, small pictures", () => {
    expect(cleanBusiness({ name: "  A  B ", phone: "+91 98<b>", website: "saffron.in/x", color: "red" })).toEqual({ name: "A B", phone: "+91 98", website: "https://saffron.in/x", color: "" });
    expect(cleanBusiness({ name: "A", website: "javascript:alert(1)" }).website).toBe("");
    expect(cleanBusiness({ name: "A", website: 'https://x.in/"onload=' }).website).toBe("");
    expect(readLogo(PNG)?.type).toBe("image/png");
    expect(readLogo("data:image/svg+xml;base64,PHN2Zz4=")).toBeNull();
    expect(readLogo(PNG.replace("image/png", "image/jpeg"))).toBeNull();
    expect(readLogo("data:image/png;base64," + "A".repeat(130_000))).toBeNull();
  });
  it("sums up a wedding: replies, what's late and what's due this week", () => {
    const c = weddingCard({
      settings: { date: "2027-01-20", start: "2026-01-01", city: "Jaipur" },
      guests: [{ name: "A", group: "F", rsvp: "Confirmed", invited: "Yes" }, { name: "B", rsvp: "Pending", invited: "Yes" }, { name: "C", rsvp: "Declined", invited: "Yes" }, { name: "D", rsvp: "Pending", invited: "No" }, {}],
      tasks: [{ task: "Book band", status: "To do", daysBefore: 12 }, { task: "Old", status: "Done", daysBefore: 40 }, { task: "Late one", status: "To do", daysBefore: 13 }, { task: "Far", status: "To do", daysBefore: 1 }],
      payments: [{ payee: "Hall", amount: "1,50,000", due: "2027-01-12", status: "Pending" }, { payee: "DJ", amount: 20000, due: "2027-01-01", status: "Pending" }, { payee: "Paid", amount: 5, due: "2027-01-10", status: "Paid" }],
      functions: [{ name: "Haldi", active: "Yes", date: "2027-01-18" }, { name: "Roka", active: "Yes", date: "2026-11-01" }],
    } as never, "2027-01-08");
    expect(c).toMatchObject({ daysTo: 12, guests: 4, yes: 1, waiting: 1, late: 1, week: 1, dueWeek: 150000, dueLate: 20000, next: { name: "Haldi", left: 10 } });
    expect(c.todo.map((t) => t.text)).toEqual(["DJ", "Late one", "Book band", "Hall"]);
    expect(weddingCard(null, "2027-01-08")).toMatchObject({ daysTo: null, guests: 0, todo: [] });
  });
});

describe("running weddings", () => {
  it("opens weddings up to the plan's number, each a full planner that ends with the studio's plan", async () => {
    const { studio } = await start();
    const a = await addWedding(P, studio, ME, { ...couple("Ananya"), email: BRIDE });
    await addWedding(P, studio, ME, couple("Meera"));
    await expect(addWedding(P, studio, ME, couple("Third"))).rejects.toThrow(/room for 2/);
    await expect(addWedding(P, studio, ME, { state: {} })).rejects.toThrow(/names|room/);
    const d = planner(a.id);
    expect(d).toMatchObject({ ownerEmail: ME, names: "Ananya & Arjun", expiresAt: studio.expiresAt });
    expect(roleFor(d, BRIDE)).toBe("editor");
    const m = await meta(P, d, "editor", BRIDE);
    expect(m).toMatchObject({ canWrite: true, status: "active", studio: { name: "Saffron Weddings", phone: "98765 43210" } });
    expect(Object.values(m.limits).every((x) => x == null)).toBe(true);
    expect(mails[0].html).toContain("Saffron Weddings added you"); expect(mails[0].html).not.toContain(ME);
    // The studio's own plan is what is paid for, not each wedding.
    const res = await checkout(new Request("http://x/", { method: "POST", headers: { authorization: "Bearer " + makeToken("test-secret", ME, 1e9), "content-type": "application/json" }, body: JSON.stringify({ plan: "x" }) }), { params: Promise.resolve({ id: a.id }) } as never);
    expect(res.status).toBe(400);
  });
  it("still lets the wedding planner have one planner of their own", async () => {
    const { studio } = await start(); await addWedding(P, studio, ME, couple("Ananya"));
    await createPlanner(P, ME, { settings: { bride: "Riya" } } as never);
    await expect(createPlanner(P, ME, {} as never)).rejects.toThrow(/already have/);
    expect((await listMine(P, ME)).filter((x) => "studio" in x)).toHaveLength(1);
  });
  it("frees a place when a wedding is done, which then can only be read", async () => {
    const { studio } = await start(); const a = await addWedding(P, studio, ME, couple("A")); await addWedding(P, studio, ME, couple("B"));
    await setDone(P, studio, a.id, true);
    expect(effectiveStatus(planner(a.id))).toBe("expired");
    await addWedding(P, studio, ME, couple("C"));
    await expect(setDone(P, studio, a.id, false)).rejects.toThrow(/room/);
    const paidUp = (await paid()).studio;
    expect(effectiveStatus(planner(a.id))).toBe("expired"); // paying doesn't reopen done weddings
    await setDone(P, paidUp, a.id, false);
    expect(planner(a.id).expiresAt).toBe(paidUp.expiresAt);
  });
  it("gives the team every wedding, and takes it back", async () => {
    let { studio, role } = await start(); const a = await addWedding(P, studio, ME, { ...couple("A"), email: BRIDE });
    await setTeam(P, studio, role, AMIT, true);
    ({ studio, role } = await mine());
    await expect(setTeam(P, studio, role, "third@saffron.in", true)).rejects.toThrow(/room for 1/);
    const b = await addWedding(P, studio, AMIT, couple("B"));
    for (const id of [a.id, b.id]) expect(roleFor(planner(id), AMIT)).toBe("editor");
    const t = await mine(AMIT);
    expect(t.role).toBe("team");
    await expect(setTeam(P, t.studio, t.role, BRIDE, true)).rejects.toThrow(/Only the owner/);
    await expect(proCheckout(P, t.studio, t.role, "solo")).rejects.toThrow(/Only the owner/);
    const v = await proView(P, AMIT);
    expect(v.studio).toMatchObject({ role: "team", team: [] });
    expect((v as any).weddings.find((w: any) => w.id === a.id).shared).toEqual([BRIDE]);
    await setTeam(P, studio, role, AMIT, false);
    for (const id of [a.id, b.id]) expect(roleFor(planner(id), AMIT)).toBeNull();
    expect(roleFor(planner(a.id), BRIDE)).toBe("editor");
    expect(await studioFor(P, AMIT)).toBeNull();
  });
  it("hands a wedding over for good: theirs, off the list, without the photo IDs", async () => {
    const { studio, role } = await start(); const a = await addWedding(P, studio, ME, { ...couple("A"), email: BRIDE });
    planner(a.id).collaborators[0].ids = "yes";
    await handOver(P, studio, role, a.id, BRIDE);
    const d = planner(a.id);
    expect(d.ownerEmail).toBe(BRIDE); expect(d.studio).toBeNull();
    expect(roleFor(d, ME)).toBe("editor");
    expect((await meta(P, d, "editor", ME)).sections.ids).toBe(false);
    expect((await proView(P, ME) as any).weddings).toEqual([]);
    await expect(setDone(P, studio, a.id, true)).rejects.toThrow(/isn't on your list/);
    expect(mails.at(-1)!.to[0].email).toBe(BRIDE);
  });
  it("can't touch weddings that aren't the studio's", async () => {
    const { studio, role } = await start(); const other = await createPlanner(P, "someone@else.in", { settings: { bride: "Z" } } as never);
    for (const f of [() => setDone(P, studio, other.id, true), () => handOver(P, studio, role, other.id, ME.replace("riya", "x"))]) await expect(f()).rejects.toThrow(/isn't on your list/);
  });
});

describe("paying and branding", () => {
  it("extends every open wedding once, and adds to the time left on an early renewal", async () => {
    const { studio } = await start(); const a = await addWedding(P, studio, ME, couple("A"));
    const one = (await paid()).studio;
    expect(one).toMatchObject({ plan: "studio", status: "paid" });
    expect(planner(a.id).expiresAt).toBe(one.expiresAt);
    expect(await markProPaid(P, one.orderId)).toMatchObject({ alreadyPaid: true });
    const two = (await paid()).studio;
    expect(Math.round((Date.parse(two.expiresAt) - Date.parse(one.expiresAt)) / 864e5)).toBe(365);
    expect(await markProPaid(P, "nope")).toEqual({ found: false });
  });
  it("won't sell a plan too small for the weddings open now", async () => {
    await start(); const { studio, role } = await paid(); for (let i = 0; i < 9; i++) await addWedding(P, studio, ME, couple("B" + i));
    await expect(proCheckout(P, studio, role, "solo")).rejects.toThrow(/9 open weddings/);
  });
  it("shows the studio's logo and name on the planner and the run sheet", async () => {
    let { studio, role } = await start(); const a = await addWedding(P, studio, ME, couple("Ananya"));
    await saveBusiness(P, studio, role, { name: "Saffron <b>", phone: "9876543210", logo: PNG });
    ({ studio, role } = await mine());
    const b = (await brandOf(P, planner(a.id)))!;
    expect(b.logo).toMatch(/^\/api\/planner\/pro\/logo\//);
    expect((await studioLogo(P, String(studio.id)))?.type).toBe("image/png");
    expect(await studioLogo(P, "../x")).toBeNull();
    planner(a.id).state.features = { sharelink: true };
    const { shareToken } = await setShareLink(P, planner(a.id), "owner", true);
    const html = runSheetPage(await sharedRunSheet(P, shareToken!)).html;
    expect(html).toContain("Saffron &lt;b&gt;"); expect(html).toContain('href="tel:+919876543210"');
    await saveBusiness(P, studio, role, { name: "Saffron", logo: "" });
    expect((await brandOf(P, planner(a.id)))!.logo).toBe("");
  });
});

describe("Follow-ups in the admin", () => {
  it("lists the business once, not each of its weddings as a sale", async () => {
    const { studio, role } = await start(); const a = await addWedding(P, studio, ME, couple("A"));
    expect(plannerItem(planner(a.id))).toBeNull();
    expect(proItem(studio)).toMatchObject({ stage: "trial", label: "Planner Pro" });
    await proCheckout(P, studio, role, "solo");
    expect(proItem((await mine()).studio)).toMatchObject({ stage: "unpaid", detail: "solo plan", amount: 9999, exact: true });
    const done = (await paid()).studio;
    expect(proItem(done)?.stage).toBe("paid");
    expect(proItem(done, Date.parse(done.expiresAt) + 1)?.stage).toBe("plan-ended");
  });
});

describe("the API", () => {
  const call = (as: string | null, body?: unknown) => (body ? POST : GET)(new Request("http://x/api/planner/pro", { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(as ? { authorization: "Bearer " + makeToken("test-secret", as, 1e9) } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }), {} as never);
  it("needs a real sign-in and an account of your own", async () => {
    expect((await call(null)).status).toBe(401);
    expect((await call("support:1")).status).toBe(401);
    expect(await (await call(ME)).json()).toMatchObject({ studio: null, trialDays: 21 });
    expect((await call(ME, { op: "wedding", ...couple("A") })).status).toBe(403);
    expect((await call(ME, { op: "start", name: "Saffron" })).status).toBe(200);
    expect((await call(ME, { op: "start", name: "Again" })).status).toBe(409);
    const made = await (await call(ME, { op: "wedding", ...couple("A") })).json();
    const { role } = await openPlanner(new Request("http://x/", { headers: { authorization: "Bearer " + makeToken("test-secret", ME, 1e9) } }), P, made.id);
    expect(role).toBe("owner");
    expect((await call(ME, { op: "nonsense" })).status).toBe(400);
    fakePayload.db["planner-studios"][0].status = "suspended";
    expect((await call(ME, { op: "wedding", ...couple("B") })).status).toBe(403);
    await call(ME); expect(effectiveStatus(planner(made.id))).toBe("suspended");
  });
});
