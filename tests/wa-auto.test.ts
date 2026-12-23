import { createHmac } from "node:crypto";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakePayload } from "./plannerFakePayload";
import {
  DEFAULT_PACKS, TEMPLATES, cleanWaConfig, fillTemplate, hookSigned, notReady, readHook, readRsvp, rsvpPayload, sendBody, sendingHours, targets, templateForApproval, waOpen, waParam, waPhone, type WaKind,
} from "@/lib/waAuto/core";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));

type Doc = Record<string, any>;
const SECRET = "wa-secret", KINDS = Object.keys(TEMPLATES) as WaKind[];
const state = (): Doc => ({
  settings: { bride: "Riya", groom: "Kabir", date: "2027-02-14", city: "Chandigarh" }, functions: [{ id: "f", name: "Wedding", date: "2027-02-14" }],
  guests: [
    { id: "g1", name: "Raj", group: "Sharma", phone: "98765 43210", side: "Bride Side", invited: "No", rsvp: "Pending", fn: { Wedding: "Y", Haldi: "" } },
    { id: "g2", name: "Sunita", group: "Sharma", phone: "+91 9876543210", side: "Bride Side", invited: "No", rsvp: "Pending", fn: { Wedding: "Y" } },
    { id: "g3", name: "Dev", group: "", phone: "09812345678", side: "Groom Side", invited: "Yes", rsvp: "Pending", fn: { Wedding: "Y" } },
    { id: "g4", name: "No number", group: "", phone: "12", invited: "No", rsvp: "Pending" },
    { id: "g5", name: "Said no", group: "", phone: "9811111111", invited: "Yes", rsvp: "Declined" },
  ],
  roomAlloc: [{ id: "r", group: "Sharma", hotelType: "Taj - Deluxe", in: "2027-02-13", out: "2027-02-15" }], transAlloc: [{ id: "t", group: "Sharma", arrFrom: "Airport", arrDate: "2027-02-13", arrTime: "10:30" }],
});
const linkOf = (f: string) => `https://x.in/i/${f.toLowerCase()}`;

describe("automatic WhatsApp: the rules", () => {
  it("is coming soon until the admin says otherwise", () => {
    const c = cleanWaConfig(null);
    expect(c).toEqual({ mode: "soon", testers: [], packs: DEFAULT_PACKS });
    expect(waOpen(c, "a@x.in")).toBe(false);
    const t = cleanWaConfig({ mode: "test", testers: "Me@X.in\nyou@x.in" });
    expect([waOpen(t, "me@x.in"), waOpen(t, "other@x.in"), waOpen(cleanWaConfig({ mode: "on" }), "other@x.in")]).toEqual([true, false, true]);
    expect(cleanWaConfig({ mode: "hack", packs: [{ credits: 0, price: 5 }] })).toMatchObject({ mode: "soon", packs: DEFAULT_PACKS });
  });
  it("messages keep Meta's rules: numbered in order, not at the ends, short buttons, every sample filled", () => {
    for (const k of KINDS) for (const l of ["en", "hi"] as const) {
      const t = TEMPLATES[k], b = t.body[l], ns = [...b.matchAll(/\{\{(\d+)\}\}/g)].map((m) => +m[1]);
      expect(ns, k).toEqual(t.params.map((_, i) => i + 1));
      expect(b).not.toMatch(/^\{\{|\}\}$/); expect(b.length).toBeLessThan(1024);
      expect(t.sample).toHaveLength(t.params.length);
      for (const x of t.buttons?.[l] ?? []) { expect([...x].length).toBeLessThanOrEqual(25); expect(x).toMatch(/^[\p{L}\p{M}\p{N} ]+$/u); }
      expect(fillTemplate(k, l, t.sample)).not.toMatch(/\{\{/);
      expect(templateForApproval(k, l).name).toMatch(/^[a-z0-9_]+$/);
    }
  });
  it("reads Indian and foreign numbers, and refuses ones that can't be right", () => {
    const cases: [string, string][] = [["98765 43210", "919876543210"], ["098765-43210", "919876543210"], ["+91 98765 43210", "919876543210"], ["919876543210", "919876543210"], ["+44 7911 123456", "447911123456"], ["0044 7911 123456", "447911123456"], ["12345", ""], ["1234567890", ""], ["+91 12345", ""], ["", ""]];
    for (const [a, b] of cases) expect(waPhone(a), a).toBe(b);
  });
  it("sends one message per number, to the right people", () => {
    const inv = targets(state(), "invite", { linkOf });
    expect(inv).toEqual([{ phone: "919876543210", name: "Sharma", guests: ["g1", "g2"], params: ["Sharma", "Riya & Kabir", "Sunday, 14 February 2027", "Chandigarh", "https://x.in/i/sharma"] }]);
    expect(targets(state(), "remind", { linkOf }).map((t) => t.guests)).toEqual([["g3"]]);
    const s = state(); s.guests[2].remAt = "2027-01-09";
    expect(targets(s, "remind", { linkOf, now: Date.parse("2027-01-10") })).toEqual([]);
    expect(targets(s, "remind", { linkOf, now: Date.parse("2027-01-13") })).toHaveLength(1);
    expect(targets(state(), "stay", { linkOf })[0].params).toEqual(["Sharma", "Riya & Kabir", "Taj, Deluxe", "13 Feb 2027", "15 Feb 2027", "Airport, 13 Feb 2027, 10:30 am"]);
    expect(targets(state(), "invite", { linkOf, side: "Groom Side" })).toEqual([]);
    expect(waParam("a\n\nb     c\t")).toBe("a b c"); expect(waParam("  ")).toBe("-");
  });
  it("says what is missing", () => {
    expect(notReady(state(), "invite", { link: false })).toMatch(/Publish/);
    expect(notReady({ settings: {} }, "thanks", { link: true })).toMatch(/names/);
    expect(notReady(state(), "update", { link: true, text: " " })).toMatch(/Write/);
    expect(notReady(state(), "invite", { link: true })).toBe("");
  });
  it("button replies are signed: changing yes to no, or the message, breaks them", () => {
    const y = rsvpPayload(SECRET, "abc", true);
    expect(readRsvp(SECRET, y)).toEqual({ send: "abc", yes: true });
    for (const bad of [y.replace(".y.", ".n."), y.replace("abc", "abd"), "", "r1.abc.y", null]) expect(readRsvp(SECRET, bad)).toBeNull();
    expect(readRsvp("other", y)).toBeNull();
    const body = JSON.stringify(sendBody({ to: "91", kind: "invite", lang: "en", params: ["a"], sendId: "abc", secret: SECRET }));
    expect(body).toContain(y);
  });
  it("knows a real call from Meta, and picks out only what it needs", () => {
    const raw = "{}", ok = `sha256=${createHmac("sha256", "app").update(raw).digest("hex")}`;
    expect([hookSigned("app", raw, ok), hookSigned("app", "{ }", ok), hookSigned("app", raw, null)]).toEqual([true, false, false]);
    const wrap = (value: Doc) => ({ entry: [{ changes: [{ value }] }] });
    expect(readHook(SECRET, wrap({ metadata: { phone_number_id: "other" }, messages: [{ from: "91", type: "text", text: { body: "stop" } }] }), "mine")).toEqual([]);
    expect(readHook(SECRET, wrap({ messages: [{ from: "91", type: "text", text: { body: "Stop." } }, { from: "91", type: "text", text: { body: "don't stop the music" } }, { from: "92", type: "button", button: { payload: "junk" } }], statuses: [{ id: "w1", status: "read" }, { id: "w2", status: "odd" }] }))).toEqual([{ t: "status", id: "w1", status: "read", error: "" }, { t: "stop", from: "91" }]);
    for (const junk of [null, {}, { entry: 5 }, { entry: [null] }, { entry: [{ changes: [{}] }] }]) expect(readHook(SECRET, junk)).toEqual([]);
  });
  it("sends only in the day, India time", () => {
    expect([sendingHours(Date.parse("2027-01-01T03:29:00Z")), sendingHours(Date.parse("2027-01-01T03:30:00Z")), sendingHours(Date.parse("2027-01-01T14:30:00Z"))]).toEqual([false, true, false]);
  });
});

describe("automatic WhatsApp: sending", () => {
  const NOON = Date.parse("2027-01-10T06:30:00Z");
  let wa: typeof import("@/lib/waAuto/server"), planners: typeof import("@/lib/planner/server"), hook: typeof import("@/app/api/wa/webhook/route"), calls: Doc[] = [], reply: (b: Doc) => Response;
  beforeAll(async () => {
    process.env.PAYLOAD_SECRET = SECRET;
    Object.assign(process.env, { WA_TOKEN: "t", WA_PHONE_ID: "555", WA_APP_SECRET: "app", WA_VERIFY_TOKEN: "v" });
    wa = await import("@/lib/waAuto/server"); planners = await import("@/lib/planner/server"); hook = await import("@/app/api/wa/webhook/route");
  });
  beforeEach(() => {
    for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k];
    fakePayload.globals["wa-settings"] = { mode: "on" }; calls = [];
    reply = (b) => Response.json({ messages: [{ id: `wamid.${b.to}` }] });
    vi.stubGlobal("fetch", vi.fn(async (_u: string, o: Doc) => { const b = JSON.parse(o.body); calls.push(b); return reply(b); }));
  });
  const doc = () => fakePayload.db.planners[0] as Doc;
  const setup = async (credits = 10) => { await planners.createPlanner(fakePayload, "couple@x.in", state() as never); Object.assign(doc(), { waCredits: credits, status: "paid" }); return doc(); };
  const send = (over: Doc = {}) => wa.waSend(fakePayload, doc(), "couple@x.in", "owner", { kind: "remind", known: true, ...over });
  const post = (value: Doc, secret = "app") => { const raw = JSON.stringify({ entry: [{ changes: [{ value }] }] }); return hook.POST(new Request("http://x/api/wa/webhook", { method: "POST", body: raw, headers: { "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(raw).digest("hex")}` } })); };
  const flush = async (now = NOON) => { await wa.runWaQueue(fakePayload, { now: NOON }); return wa.runWaQueue(fakePayload, { now }); };

  it("sends nothing and shows only the preview while it is coming soon", async () => {
    await setup(); fakePayload.globals["wa-settings"] = {};
    const page = await wa.waPage(fakePayload, doc()) as Doc;
    expect([page.open, page.asked, page.credits]).toEqual([false, false, undefined]);
    await expect(send()).rejects.toThrow(/coming soon/);
    await wa.waInterest(fakePayload, doc());
    expect((await wa.waPage(fakePayload, doc()) as Doc).asked).toBe(true);
    await flush(); expect(calls).toEqual([]);
  });
  it("takes a credit, sends, and marks the Guest List", async () => {
    await setup(); await send(); await flush();
    expect(doc().waCredits).toBe(9);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ to: "919812345678", template: { name: "pandora_wedding_reminder_1", language: { code: "en" } } });
    expect(fakePayload.db["wa-sends"][0]).toMatchObject({ status: "sent", waId: "wamid.919812345678" });
    expect(doc().state.guests[2].remAt).toMatch(/^\d{4}-/);
    await expect(send()).rejects.toThrow(/nobody/); // not twice
  });
  it("needs credits, consent and a published invite", async () => {
    await setup(0);
    await expect(send()).rejects.toThrow(/need 1 credits/);
    await expect(send({ known: false })).rejects.toThrow(/confirm/);
    await expect(send({ kind: "invite" })).rejects.toThrow(/Publish/);
    expect(fakePayload.db["wa-sends"] ?? []).toEqual([]);
  });
  it("a tap on Yes fills in the Guest List; a forwarded message can't answer for them", async () => {
    await setup(); await send(); await flush(); calls = [];
    const id = String(fakePayload.db["wa-sends"][0].id), button = { payload: rsvpPayload(SECRET, id, true) };
    await post({ messages: [{ from: "447000000000", type: "button", button }] });
    expect(doc().state.guests[2].rsvp).toBe("Pending");
    expect((await post({ messages: [{ from: "919812345678", type: "button", button }] })).status).toBe(200);
    expect(doc().state.guests[2]).toMatchObject({ rsvp: "Confirmed", fn: { Wedding: "C" } });
    expect(fakePayload.db["wa-sends"][0].answer).toBe("yes");
    expect(calls[0].text.body).toMatch(/told the family/);
  });
  it("refuses calls that Meta didn't sign, and answers its address check", async () => {
    await setup();
    expect((await post({ messages: [{ from: "91", type: "text", text: { body: "stop" } }] }, "wrong")).status).toBe(401);
    expect(fakePayload.db["wa-optouts"] ?? []).toEqual([]);
    const ask = (t: string) => hook.GET(new Request(`http://x/api/wa/webhook?hub.mode=subscribe&hub.verify_token=${t}&hub.challenge=42`));
    expect(await (await ask("v")).text()).toBe("42"); expect((await ask("no")).status).toBe(403);
  });
  it("STOP ends messages from every wedding; START brings them back", async () => {
    await setup(); const say = (body: string) => post({ messages: [{ from: "919812345678", type: "text", text: { body } }] });
    await say("STOP"); await say("stop");
    expect(fakePayload.db["wa-optouts"]).toHaveLength(1);
    await expect(send()).rejects.toThrow(/nobody/);
    await say("start"); await send(); expect(doc().waCredits).toBe(9);
  });
  it("gives the credit back once when a message fails, and never undoes a delivery", async () => {
    await setup(); reply = () => Response.json({ error: { code: 131026, message: "Undeliverable" } }, { status: 400 });
    await send(); await flush();
    expect([fakePayload.db["wa-sends"][0].status, doc().waCredits]).toEqual(["failed", 10]);
    reply = (b) => Response.json({ messages: [{ id: `ok.${b.to}` }] });
    doc().state.guests[2].remAt = ""; await send(); await flush(); expect(doc().waCredits).toBe(9);
    const st = (status: string) => post({ statuses: [{ id: "ok.919812345678", status, errors: [{ title: "x" }] }] });
    await st("delivered"); await st("sent"); await st("failed");
    expect([fakePayload.db["wa-sends"][1].status, doc().waCredits]).toEqual(["delivered", 9]);
  });
  it("waits when Meta says slow down, at night, and stops what is waiting when asked", async () => {
    await setup(); reply = () => Response.json({ error: { code: 130429 } }, { status: 429 });
    await send(); await flush();
    expect(fakePayload.db["wa-sends"][0].status).toBe("queued");
    const n = calls.length; await wa.runWaQueue(fakePayload, { now: Date.parse("2027-01-10T18:30:00Z") }); expect(calls.length).toBe(n);
    expect(await wa.waCancel(fakePayload, doc())).toEqual({ ok: true, cancelled: 1 });
    expect(doc().waCredits).toBe(10);
  });
  it("two people pressing Send together can't spend the same credit", async () => {
    await setup(1); const s = doc(); s.state.guests[4].rsvp = "Pending"; // two people to remind now
    const [a, b] = await Promise.allSettled([send({ guests: ["g3"] }), send({ guests: ["g5"] })]);
    expect([a.status, b.status].sort()).toEqual(["fulfilled", "rejected"]);
    expect(doc().waCredits).toBe(0);
  });
  it("adds bought credits once, however often the payment is confirmed", async () => {
    await setup(5); Object.assign(doc(), { waOrderId: "o1", waOrderCredits: 500 });
    expect(await wa.markWaPaid(fakePayload, "o1", "p")).toEqual({ found: true, alreadyPaid: false });
    expect(await wa.markWaPaid(fakePayload, "o1", "p")).toEqual({ found: true, alreadyPaid: true });
    expect(await wa.markWaPaid(fakePayload, "nope")).toEqual({ found: false });
    expect(doc().waCredits).toBe(505);
  });
});
