import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
import { fakePayload } from "./plannerFakePayload";
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));
import { sendWithBrevo } from "@/lib/brevo";
import {
  eventsFrom, familiesOf, inviteGuestsFrom, matchFamily, replyOps, seedState, importGuestOps, familyLinks,
} from "@/lib/invitePlannerCore";
import { cleanState, guestSlugs, publicView } from "@/lib/invites";
import { checkConnectPlanner, connectPlannerNow } from "@/collections/Invites";

const fns = [
  { id: "f1", name: "Mehendi", date: "2027-02-12", time: "16:00", venue: "Bagh, Jaipur", active: "Yes" },
  { id: "f2", name: "Sangeet", date: "2027-02-13", time: "19:00", venue: "Lawn", active: "Yes" },
  { id: "f3", name: "Wedding", date: "2027-02-14", time: "20:00", venue: "Palace", active: "Yes" },
  { id: "f4", name: "Haldi", date: "2027-02-12", active: "No" },
];
const guests = [
  { id: "g1", name: "Ramesh Sharma", group: "Sharma family", phone: "98765 43210", cat: "Relative", fn: { Mehendi: "Y", Wedding: "Y" } },
  { id: "g2", name: "Sunita Sharma", group: "Sharma family", phone: "", cat: "Relative", fn: { Wedding: "Y" } },
  { id: "g3", name: "Priya", group: "", phone: "+44 7700 900123", cat: "Friend", fn: { Sangeet: "Y", Wedding: "Y" } },
  { id: "g4", name: "", group: "" },
];
const PS = { settings: { bride: "Aanya", groom: "Rohan", date: "2027-02-14", city: "Jaipur" }, functions: fns, guests };

describe("planner → invite rules", () => {
  it("groups guests into families with a phone and the functions they're invited to", () => {
    const f = familiesOf(PS);
    expect(f.map((x) => [x.k, x.p, x.fnIds])).toEqual([
      ["Sharma family", "919876543210", ["f1", "f3"]],
      ["Priya", "447700900123", ["f2", "f3"]],
    ]);
    const { gu, grp } = inviteGuestsFrom(PS, [{ n: "Sharma family", p: "", g: "", k: "Sharma family", s: 123 }]);
    expect(gu[0]).toMatchObject({ n: "Sharma family", k: "Sharma family", e: ["f1", "f3"], en: ["mehendi", "wedding"], s: 123 });
    expect(gu[1].s).toBeUndefined();
    expect(grp).toEqual(["Relative", "Friend"]);
  });

  it("turns functions into events and keeps the couple's own touches", () => {
    const first = eventsFrom(PS, []);
    expect(first.ev.map((e) => [e.n, e.d, e.v, e.pk])).toEqual([
      ["Mehendi", "2027-02-12T16:00", "Bagh, Jaipur", "f1"],
      ["Sangeet", "2027-02-13T19:00", "Lawn", "f2"],
      ["Wedding", "2027-02-14T20:00", "Palace", "f3"],
    ]);
    const mine = [...first.ev.map((e) => ({ ...e, x: "Wear green", ic: "mehendi" })), { n: "After party", d: "2027-02-15T22:00", v: "Club" }];
    const moved = { ...PS, functions: [{ ...fns[0], date: "2027-02-11" }, { ...fns[1], venue: "Terrace" }, fns[3]] };
    const next = eventsFrom(moved, mine);
    expect(next.ev.map((e) => [e.n, e.d, e.v, e.x])).toEqual([
      ["Mehendi", "2027-02-11T16:00", "Bagh, Jaipur", "Wear green"],
      ["Sangeet", "2027-02-13T19:00", "Terrace", "Wear green"],
      ["After party", "2027-02-15T22:00", "Club", undefined],
    ]);
    expect(next.changes).toEqual(["Removed Wedding", "Mehendi: date 11 Feb", "Sangeet: venue"]);
    expect(eventsFrom(moved, next.ev).changes).toEqual([]);
  });

  it("seeds a new invite with names, the wedding date and time, events and families", () => {
    const st = seedState(PS);
    expect(st).toMatchObject({ b: "Aanya", g: "Rohan", date: "2027-02-14T20:00" });
    expect((st.ev as unknown[]).length).toBe(3);
    expect((st.gu as unknown[]).length).toBe(2);
  });

  it("a family's personal link shows only its functions", () => {
    const st = seedState(PS);
    const sl = guestSlugs(st.gu as { n: string }[]);
    expect(sl).toEqual(["sharma-family", "priya"]);
    expect((publicView(st, "sharma-family").state.ev as { n: string }[]).map((e) => e.n)).toEqual(["Mehendi", "Wedding"]);
    expect((publicView(st, "priya").state.ev as { n: string }[]).map((e) => e.n)).toEqual(["Sangeet", "Wedding"]);
    expect((publicView(st, null).state.ev as unknown[]).length).toBe(3); // the general link: everything open to all
    // Events published before the planner connected (no planner id) match by name.
    const old = { ...st, ev: (st.ev as object[]).map((e) => ({ ...e, pk: undefined })) };
    expect((publicView(old, "priya").state.ev as { n: string }[]).map((e) => e.n)).toEqual(["Sangeet", "Wedding"]);
    expect(familyLinks(st.gu as never, "https://x/i/a")).toEqual({ "Sharma family": "https://x/i/a/sharma-family", Priya: "https://x/i/a/priya" });
  });

  it("a family ticked only for a switched-off function sees no functions; one with no ticks sees the general invite", () => {
    const ps = {
      ...PS,
      guests: [...guests, { id: "g5", name: "Amit", group: "", phone: "98100 00000", cat: "Relative", fn: { Haldi: "Y" } }, { id: "g6", name: "Neha", group: "", cat: "Friend" }],
    };
    const st = seedState(ps);
    const gu = st.gu as { n: string; e?: string[] }[];
    expect(gu.find((g) => g.n === "Amit")!.e).toEqual([]);
    expect(gu.find((g) => g.n === "Neha")!.e).toBeUndefined();
    expect(cleanState(st)!.gu).toEqual(st.gu); // the empty list survives saving
    expect(publicView(st, "amit").state.ev).toEqual([]);
    expect(publicView(st, "amit").state.gst).toBe("Amit");
    expect((publicView(st, "neha").state.ev as unknown[]).length).toBe(3);
    expect((publicView(st, "priya").state.ev as { n: string }[]).map((e) => e.n)).toEqual(["Sangeet", "Wedding"]);
  });
});

describe("invite RSVPs → planner rules", () => {
  const gu = inviteGuestsFrom(PS).gu;
  it("finds the family from the personal link or an exact name", () => {
    expect(matchFamily(PS, gu, { name: "Whoever", guests: 2, events: "", guest: "sharma-family" })).toBe("Sharma family");
    expect(matchFamily(PS, gu, { name: "sunita sharma", guests: 1, events: "" })).toBe("Sharma family");
    expect(matchFamily(PS, gu, { name: "Priya", guests: 1, events: "" })).toBe("Priya");
    expect(matchFamily(PS, gu, { name: "Mystery uncle", guests: 1, events: "" })).toBeNull();
  });
  it("marks each function coming / not coming for the whole family and keeps the blessing", () => {
    const r = replyOps(PS, "Sharma family", { name: "Ramesh", guests: 3, events: "Wedding", meal: "Vegetarian", message: "Bless you both" })!;
    expect(r.ops.map((o) => [o.id, o.r.fn, o.r.rsvp, o.r.diet])).toEqual([
      ["g1", { Mehendi: "N", Wedding: "C" }, "Confirmed", "Vegetarian"],
      ["g2", { Wedding: "C" }, "Confirmed", "Vegetarian"],
    ]);
    expect(r.ops[0].r.ir).toMatchObject({ n: 3, ev: ["Wedding"], msg: "Bless you both", listed: 2 });
    expect(r.check).toEqual({ said: 3, listed: 2 });
    const no = replyOps(PS, "Priya", { name: "Priya", guests: 1, events: "" })!;
    expect(no.ops[0].r).toMatchObject({ rsvp: "Declined", fn: { Sangeet: "N", Wedding: "N" } });
  });
  it("imports an invite's own guests that the planner doesn't have", () => {
    let n = 0;
    const ops = importGuestOps(PS, [{ n: "Priya", p: "", g: "" }, { n: "Verma family", p: "919999999999", g: "Friends", s: 5 }], [{ n: "Sangeet", a: ["Friends"] }, { n: "Mehendi", a: ["Family"] }], () => "n" + ++n);
    expect(ops).toHaveLength(1);
    expect(ops[0].r).toMatchObject({ name: "Verma family", phone: "+919999999999", invited: "Yes", fn: { Sangeet: "Y" } });
  });
});

describe("planner ↔ invite through the server", () => {
  let server: typeof import("@/lib/planner/server");
  let ip: typeof import("@/lib/invitePlanner");
  const clean = () => { for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k]; };
  beforeEach(async () => {
    clean();
    vi.mocked(sendWithBrevo).mockClear();
    server = await import("@/lib/planner/server");
    ip = await import("@/lib/invitePlanner");
  });
  const invite = (id: string) => fakePayload.db.invites.find((d: { id: string }) => d.id === id);
  const planner = (id: string) => fakePayload.db.planners.find((d: { id: string }) => d.id === id);

  it("creates the invite from the planner and keeps it in step as the planner changes", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    const inv = await ip.createInviteFor(fakePayload, p);
    expect(planner(p.id).invite).toBe(inv.id);
    expect(inv).toMatchObject({ names: "Aanya & Rohan", contactEmail: "o@x.in", planner: p.id });
    expect(inv.slug).toMatch(/^aanya-rohan-[0-9a-f]{4}$/);

    await ip.createInviteFor(fakePayload, planner(p.id)); // no second invite
    expect(fakePayload.db.invites).toHaveLength(1);

    // A new family and a moved function, saved by a family member
    await server.savePlanner(fakePayload, p.id, "mom@x.in", "editor", [
      { c: "guests", id: "g9", r: { id: "g9", name: "Verma ji", group: "Verma family", phone: "9811111111", fn: { Sangeet: "Y" } } },
      { c: "functions", id: "f2", r: { ...fns[1], date: "2027-02-10" } },
    ]);
    const st = invite(inv.id).state;
    expect(st.gu.map((g: { n: string }) => g.n)).toEqual(["Sharma family", "Priya", "Verma family"]);
    expect(st.ev.find((e: { pk: string }) => e.pk === "f2").d).toBe("2027-02-10T19:00");
    expect(invite(inv.id).plannerNote).toBe("Sangeet: date 10 Feb");
    // Editing something unrelated (budget) doesn't touch the invite
    const at = invite(inv.id).updatedAt;
    await server.savePlanner(fakePayload, p.id, "o@x.in", "owner", [{ k: "totalBudget", v: 100 }]);
    expect(invite(inv.id).updatedAt).toBe(at);
  });

  it("marks a family as sent in the guest list when it is sent from the PDF maker or the invite editor", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    const inv = await ip.createInviteFor(fakePayload, p);
    const pdf = await import("@/app/api/pdf-invites/[slug]/route"), studio = await import("@/app/api/shaadi/invites/[slug]/route");
    const ctx = { params: Promise.resolve({ slug: inv.slug as string }) };
    const req = (method: string, body: unknown) => new Request("http://localhost/x", { method, headers: { "x-edit-token": inv.editToken, "x-edit-session": "s1" }, body: JSON.stringify(body) });
    const sent = () => planner(p.id).state.guests.map((g: { invited?: string }) => g.invited === "Yes");
    const marks = () => invite(inv.id).state.gu.map((g: { s?: number }) => Boolean(g.s));
    expect(sent()).toEqual([false, false, false, false]);

    expect((await pdf.POST(req("POST", { sent: ["sharma-family"], on: true }), ctx)).status).toBe(200);
    expect([sent(), marks()]).toEqual([[true, true, false, false], [true, false]]);
    expect(fakePayload.db["planner-history"].at(-1).summary).toBe("Invite sent to Sharma family");

    // An invite editor opened before that doesn't know about it: its next save marks Priya and undoes nothing.
    const old = { ...invite(inv.id).state, gu: invite(inv.id).state.gu.map((g: { n: string; s?: number }) => ({ ...g, s: g.n === "Priya" ? 1 : undefined })) };
    expect((await studio.PUT(req("PUT", { state: old }), ctx)).status).toBe(200);
    expect([sent(), marks()]).toEqual([[true, true, true, false], [true, true]]);
    const rev = planner(p.id).rev;
    await studio.PUT(req("PUT", { state: old }), ctx); // nothing new: the planner isn't saved again
    expect(planner(p.id).rev).toBe(rev);

    await pdf.POST(req("POST", { sent: ["sharma-family"], on: false }), ctx);
    expect([sent(), marks()]).toEqual([[false, false, true, false], [false, true]]);
  });

  it("says how long the invite in the bundle lasts, from the admin setting", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS), was = fakePayload.globals["invite-plans"];
    fakePayload.globals["invite-plans"] = { validityMonths: 6 };
    expect((await ip.inviteSummary(fakePayload, p)).bundle.months).toBe(6);
    fakePayload.globals["invite-plans"] = was;
    const { STUDIO_HTML } = (await import("@/lib/shaadi/studioHtml")) as Record<string, string>;
    expect(STUDIO_HTML).not.toMatch(/12 months/i);
  });

  it("puts RSVPs into the guest list, and unmatched ones on the review list", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    const inv = await ip.createInviteFor(fakePayload, p);
    await ip.syncInvite(fakePayload, planner(p.id));
    const r1 = await fakePayload.create({ collection: "invite-rsvps", data: { invite: inv.id, name: "Ramesh", guests: 2, events: "Mehendi, Wedding", guest: "sharma-family", message: "Blessings!" } });
    expect(await ip.routeReply(fakePayload, invite(inv.id), r1)).toBe("applied");
    const pg = planner(p.id).state.guests;
    expect(pg.find((g: { id: string }) => g.id === "g2")).toMatchObject({ rsvp: "Confirmed", fn: { Wedding: "C" } });
    // A reply is not a sent invite: "Sent?" is left as the couple marked it.
    expect(pg.find((g: { id: string }) => g.id === "g2").invited).toBeUndefined();
    expect(pg.find((g: { id: string }) => g.id === "g1").ir).toMatchObject({ n: 2, msg: "Blessings!" });
    expect(fakePayload.db["planner-history"].at(-1)).toMatchObject({ by: "Wedding invite", summary: "RSVP from your invite: Sharma family (2 coming)" });
    expect(fakePayload.db["invite-rsvps"][0]).toMatchObject({ plannerStatus: "applied", plannerFamily: "Sharma family" });

    const r2 = await fakePayload.create({ collection: "invite-rsvps", data: { invite: inv.id, name: "Mystery uncle", guests: 4, events: "Wedding", side: "groom" } });
    expect(await ip.routeReply(fakePayload, invite(inv.id), r2)).toBe("review");
    const sum = await ip.inviteSummary(fakePayload, planner(p.id));
    expect(sum).toMatchObject({ linked: true, replies: 2, live: false, premium: false, links: {} });
    expect((sum as { review: { name: string }[] }).review.map((x) => x.name)).toEqual(["Mystery uncle"]);

    await ip.reviewReply(fakePayload, planner(p.id), "o@x.in", "owner", r2.id, "add");
    const added = planner(p.id).state.guests.at(-1);
    expect(added).toMatchObject({ name: "Mystery uncle", group: "Mystery uncle", side: "Groom", rsvp: "Confirmed", fn: { Wedding: "C" } });
    expect(invite(inv.id).state.gu.map((g: { n: string }) => g.n)).toContain("Mystery uncle"); // and onto the invite
    await expect(ip.reviewReply(fakePayload, planner(p.id), "o@x.in", "owner", r2.id, "match", "Nobody")).rejects.toThrow(/Pick a family/);
  });

  it("connects an invite made on its own: imports its guests and old replies, then the planner leads", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    const own = await fakePayload.create({ collection: "invites", data: { slug: "anu-rohan", editToken: "a".repeat(32), state: { b: "Anu", g: "Rohan", ev: [{ n: "Wedding", d: "2027-02-14T19:00", v: "Hall" }], gu: [{ n: "Kapoor family", p: "919800000000", g: "Family", s: 9 }], grp: ["Family"] } } });
    await fakePayload.create({ collection: "invite-rsvps", data: { invite: own.id, name: "Kapoor ji", guests: 3, events: "Wedding", guest: "kapoor-family" } });
    await expect(ip.connectInvite(fakePayload, planner(p.id), "o@x.in", "owner", "anu-rohan", "b".repeat(32))).rejects.toThrow(/doesn't match/);
    const res = await ip.connectInvite(fakePayload, planner(p.id), "o@x.in", "owner", "anu-rohan", "a".repeat(32));
    expect((res as { imported: number }).imported).toBe(1);
    const kapoor = planner(p.id).state.guests.find((g: { name: string }) => g.name === "Kapoor family");
    expect(kapoor).toMatchObject({ rsvp: "Confirmed", fn: { Wedding: "C" }, invited: "Yes" });
    const st = invite(own.id).state;
    expect(st.gu.map((g: { n: string; s?: number }) => [g.n, g.s])).toEqual([["Sharma family", undefined], ["Priya", undefined], ["Kapoor family", 9]]);
    expect(st.ev.map((e: { n: string; pk?: string }) => [e.n, e.pk])).toEqual([["Mehendi", "f1"], ["Sangeet", "f2"], ["Wedding", "f3"]]);
    expect(invite(own.id).b ?? st.b).toBe("Aanya");
    expect(ip.parseEditLink("https://pandoratemplates.com/i/anu-rohan/edit#k=abc123")).toEqual({ slug: "anu-rohan", token: "abc123" });
  });

  it("bundle payment makes the planner Family and the invite Premium", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    const fam = (await server.getPlans(fakePayload)).find((x) => x.planId === "family")!;
    await fakePayload.update({ collection: "planners", id: p.id, data: { orderId: "ord_1", orderPlan: fam.id, orderAmount: 2999, orderBundle: true } });
    await server.markPlannerPaid(fakePayload, "ord_1", "pay_1");
    expect(planner(p.id)).toMatchObject({ status: "paid", plan: fam.id });
    const inv = invite(planner(p.id).invite);
    expect(inv).toMatchObject({ paymentStatus: "paid", plan: "premium", contactEmail: "o@x.in" });
    expect(inv.published).toBeTruthy();
    const sum = await ip.inviteSummary(fakePayload, planner(p.id));
    expect(sum).toMatchObject({ premium: true, links: { Priya: expect.stringMatching(/\/i\/aanya-rohan-\w+\/priya$/) } });
  });

  it("Shaadi pack payment: planner Family, invite Premium and a paid photo gallery; an existing gallery is upgraded", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    const fam = (await server.getPlans(fakePayload)).find((x) => x.planId === "family")!;
    const before = await ip.inviteSummary(fakePayload, planner(p.id));
    expect(before).toMatchObject({ pack: { on: true, price: 4499, photoPlan: "premium" }, photos: null });
    // A free gallery the couple made earlier with the same email
    await fakePayload.create({ collection: "photo-galleries", data: { slug: "aanya-rohan-1a", names: "Aanya & Rohan", contactEmail: "o@x.in", plan: "free", paymentStatus: "unpaid", state: "active", editToken: "e".repeat(32), expiresAt: new Date().toISOString() } });
    await fakePayload.update({ collection: "planners", id: p.id, data: { orderId: "ord_p", orderPlan: fam.id, orderAmount: 4999, orderBundle: true, orderPack: true } });
    await server.markPlannerPaid(fakePayload, "ord_p", "pay_p");
    expect(planner(p.id)).toMatchObject({ status: "paid", plan: fam.id, photoGallery: "aanya-rohan-1a" });
    expect(invite(planner(p.id).invite)).toMatchObject({ paymentStatus: "paid", plan: "premium", manualNote: "Shaadi pack" });
    const g = fakePayload.db["photo-galleries"].find((x: { slug: string }) => x.slug === "aanya-rohan-1a");
    expect(g).toMatchObject({ plan: "premium", paymentStatus: "paid", manualNote: "Shaadi pack", inviteSlug: invite(planner(p.id).invite).slug });
    expect(new Date(g.expiresAt).getTime()).toBeGreaterThan(Date.now() + 700 * 864e5); // Premium: 2 years
    expect(fakePayload.db["photo-galleries"]).toHaveLength(1);
    const after = await ip.inviteSummary(fakePayload, planner(p.id));
    expect(after).toMatchObject({ pack: { on: false }, photos: { url: expect.stringMatching(/\/p\/aanya-rohan-1a$/) } });
    // Paying again (webhook + verify) changes nothing
    await server.markPlannerPaid(fakePayload, "ord_p", "pay_p");
    expect(fakePayload.db["photo-galleries"]).toHaveLength(1);
  });

  it.each([["Planner + Invite bundle", {}], ["Shaadi pack", { orderPack: true }]])("%s includes the invite website and the PDF invites", async (_name, order) => {
    const { loadGuestPdf, makePdf } = await import("@/lib/pdfInvite/server");
    const p = await server.createPlanner(fakePayload, "both@x.in", PS);
    const slug = String((await ip.createInviteFor(fakePayload, p)).slug);
    expect(await loadGuestPdf(fakePayload, slug)).toBeNull(); // not before paying
    const fam = (await server.getPlans(fakePayload)).find((x) => x.planId === "family")!;
    await fakePayload.update({ collection: "planners", id: p.id, data: { orderId: "ord_both", orderPlan: fam.id, orderAmount: 2499, orderBundle: true, ...order } });
    await server.markPlannerPaid(fakePayload, "ord_both");
    // The website, with a link per family…
    expect(await ip.inviteSummary(fakePayload, planner(p.id))).toMatchObject({ live: true, premium: true, links: { Priya: expect.stringMatching(/\/priya$/) } });
    // …and the PDF, for everyone and per family, without designing anything first.
    expect((await makePdf((await loadGuestPdf(fakePayload, slug))!))!.bytes.length).toBeGreaterThan(1000);
    const priya = (await loadGuestPdf(fakePayload, slug, "priya"))!;
    expect(priya.events.map((e) => e.n)).toEqual(["Sangeet", "Wedding"]);
    expect((await makePdf(priya))!.bytes.length).toBeGreaterThan(1000);
    // The payment email offers both.
    const mail = vi.mocked(sendWithBrevo).mock.calls.map((c) => c[0]).find((m) => /plan is active/.test(m.subject))!;
    expect(String(mail.html)).toContain(`/i/${slug}`);
    expect(String(mail.html)).toContain("/planner#pdfinvite");
  });

  it("Shaadi pack makes a new gallery when the couple has none", async () => {
    const p = await server.createPlanner(fakePayload, "new@x.in", PS);
    const fam = (await server.getPlans(fakePayload)).find((x) => x.planId === "family")!;
    await fakePayload.update({ collection: "planners", id: p.id, data: { orderId: "ord_q", orderPlan: fam.id, orderAmount: 4999, orderBundle: true, orderPack: true } });
    await server.markPlannerPaid(fakePayload, "ord_q");
    const slug = planner(p.id).photoGallery;
    const g = fakePayload.db["photo-galleries"].find((x: { slug: string }) => x.slug === slug);
    expect(g).toMatchObject({ contactEmail: "new@x.in", plan: "premium", paymentStatus: "paid", source: "shaadi-pack" });
    expect(g.editToken).toMatch(/^[0-9a-f]{32}$/);
    const mails = vi.mocked(sendWithBrevo).mock.calls.map((c) => String(c[0].html));
    expect(mails.some((h) => h.includes(`/p/${slug}/manage#k=${g.editToken}`))).toBe(true);
  });

  it("sends each cross-sell email once, two days after the purchase", async () => {
    const days = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
    await fakePayload.create({ collection: "invites", data: { slug: "a-b", editToken: "t1", names: "A & B", paymentStatus: "paid", paidAt: days(3), contactEmail: "c@x.in", state: {} } });
    await fakePayload.create({ collection: "invites", data: { slug: "c-d", editToken: "t2", paymentStatus: "paid", paidAt: days(1), contactEmail: "d@x.in", state: {} } });
    await fakePayload.create({ collection: "planners", data: { ownerEmail: "p@x.in", status: "paid", paidAt: days(4), state: {} } });
    expect(await ip.sendCrossSells(fakePayload)).toEqual({ invites: 1, planners: 1 });
    expect(vi.mocked(sendWithBrevo).mock.calls.map((c) => c[0].to[0].email)).toEqual(["c@x.in", "p@x.in"]);
    expect(String(vi.mocked(sendWithBrevo).mock.calls[0][0].html)).toContain("/planner/signup?utm_source=invite-email#ik=a-b.t1");
    expect(await ip.sendCrossSells(fakePayload)).toEqual({ invites: 0, planners: 0 });
  });

  it("an open invite editor can't overwrite the planner's guests or newer function changes", async () => {
    const p = await server.createPlanner(fakePayload, "o@x.in", PS);
    const inv = await ip.createInviteFor(fakePayload, p);
    await ip.syncInvite(fakePayload, planner(p.id));
    const psa = invite(inv.id).plannerSyncAt;
    const { PUT } = await import("@/app/api/shaadi/invites/[slug]/route");
    const put = (state: object, k: string | null) =>
      PUT(new Request("http://x/api/shaadi/invites/" + inv.slug, { method: "PUT", headers: { "x-edit-token": inv.editToken }, body: JSON.stringify({ state, psa: k }) }), { params: Promise.resolve({ slug: inv.slug }) });
    const mine = { ...invite(inv.id).state, th: "nikah", gu: [{ n: "Sharma family", k: "Sharma family", p: "", g: "", s: 77 }], ev: [{ n: "Only mine" }] };
    let r = await (await put(mine, psa)).json();
    expect(r.reload).toBeUndefined();
    let st = invite(inv.id).state;
    expect([st.th, st.ev[0].n, st.gu.length, st.gu[0].s]).toEqual(["nikah", "Only mine", 2, 77]);
    // The planner moves a function while the editor is open with an older copy
    await server.savePlanner(fakePayload, p.id, "o@x.in", "owner", [{ c: "functions", id: "f1", r: { ...fns[0], venue: "New lawn" } }]);
    r = await (await put({ ...mine, th: "story" }, psa)).json();
    expect(r.reload).toBe(true);
    st = invite(inv.id).state;
    expect(st.th).toBe("story");
    expect(st.ev.some((e: { v?: string }) => e.v === "New lawn")).toBe(true);
  });
});

describe("Connect to planner from /admin", () => {
  const before = checkConnectPlanner as unknown as (a: unknown) => Promise<Record<string, unknown>>;
  const after = connectPlannerNow as unknown as (a: unknown) => Promise<Record<string, unknown>>;
  const invite = (id: string) => fakePayload.db.invites.find((d: { id: string }) => d.id === id);
  const planner = (id: string) => fakePayload.db.planners.find((d: { id: string }) => d.id === id);
  it("checks the pick, then connects with the planner's own Connect logic and clears the pick", async () => {
    const server = await import("@/lib/planner/server");
    const p = await server.createPlanner(fakePayload, "admin-connect@x.in", PS);
    const own = await fakePayload.create({ collection: "invites", data: { slug: "chhatri-x", editToken: "c".repeat(32), state: { b: "Anu", g: "Rohan", th: "chhatri", ev: [{ n: "Wedding", d: "2027-02-14T19:00", v: "Hall" }], gu: [{ n: "Kapoor family", p: "919800000000", g: "Family" }], grp: ["Family"] } } });
    const req = { payload: fakePayload, user: { id: "admin" } };

    // A planner already connected to another invite is refused before anything is saved.
    const busy = await server.createPlanner(fakePayload, "busy-connect@x.in", PS);
    await fakePayload.update({ collection: "planners", id: busy.id, data: { invite: "other-invite" } });
    await expect(before({ data: { connectPlanner: busy.id }, originalDoc: own, req, operation: "update" })).rejects.toThrow(/another invite/);
    await expect(before({ data: { connectPlanner: p.id }, originalDoc: { ...own, planner: "x" }, req, operation: "update" })).rejects.toThrow(/already connected/);
    expect(await before({ data: { connectPlanner: p.id }, originalDoc: own, req, operation: "update" })).toEqual({ connectPlanner: p.id });

    await fakePayload.update({ collection: "invites", id: own.id, data: { connectPlanner: p.id } });
    // Hooks see the whole invite: a stored pick never acts on saves that aren't an admin's own (the couple's editor,
    // or the invite updates the connect itself makes), and never once the invite is connected.
    const full = { ...invite(own.id), planner: p.id };
    expect(await before({ data: full, originalDoc: invite(own.id), req: { payload: fakePayload }, operation: "update" })).toBe(full);
    expect(await after({ doc: invite(own.id), req: { payload: fakePayload }, operation: "update", context: {} })).toBe(invite(own.id));
    expect(planner(p.id).invite).toBeFalsy();
    const out = await after({ doc: invite(own.id), req, operation: "update", context: {} });
    expect(planner(p.id).invite).toBe(own.id);
    expect(invite(own.id).planner).toBe(p.id);
    expect(invite(own.id).connectPlanner).toBeNull();
    expect(out).toMatchObject({ id: own.id, planner: p.id });
    // The invite's guest went into the planner, and the planner's families and functions came into the invite.
    expect(planner(p.id).state.guests.map((g: { name: string }) => g.name)).toContain("Kapoor family");
    const st = invite(own.id).state;
    expect(st.th).toBe("chhatri");
    expect(st.gu.map((g: { n: string }) => g.n)).toEqual(["Sharma family", "Priya", "Kapoor family"]);
    expect(st.ev.map((e: { n: string; pk?: string }) => [e.n, e.pk])).toEqual([["Mehendi", "f1"], ["Sangeet", "f2"], ["Wedding", "f3"]]);
    // Changes in the planner's history show as the admin.
    const hist = await fakePayload.find({ collection: "planner-history", where: { planner: { equals: p.id } } }).catch(() => ({ docs: [] }));
    expect(hist.docs.every((h: { by?: string }) => !h.by || h.by === `admin:${p.id}` || h.by === "Wedding invite")).toBe(true);
  });
});

describe("an RSVP from the Chhatri page reaches the connected planner", () => {
  it("posts exactly what the page sends, through the RSVP route, into the family's rows", async () => {
    const server = await import("@/lib/planner/server");
    const ip = await import("@/lib/invitePlanner");
    const p = await server.createPlanner(fakePayload, "chhatri-rsvp@x.in", PS);
    const inv = await fakePayload.create({ collection: "invites", data: { slug: "chhatri-rsvp", editToken: "d".repeat(32), paymentStatus: "paid", plan: "premium", expiresAt: "2099-01-01T00:00:00.000Z", state: { b: "A", g: "R", th: "chhatri", ev: [], gu: [] } } });
    await ip.linkInvite(fakePayload, fakePayload.db.planners.find((d: { id: string }) => d.id === p.id), "chhatri-rsvp@x.in", "owner", fakePayload.db.invites.find((d: { id: string }) => d.id === inv.id));
    const { POST } = await import("@/app/api/shaadi/rsvp/[slug]/route");
    const send = (body: object) => POST(new Request("http://x/api/shaadi/rsvp/chhatri-rsvp", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "10.9.8.7" }, body: JSON.stringify(body) }), { params: Promise.resolve({ slug: "chhatri-rsvp" }) });
    const fam = (name: string) => fakePayload.db.planners.find((d: { id: string }) => d.id === p.id).state.guests.filter((g: { group?: string; name: string }) => (g.group || g.name) === name);

    // The page's body: name, guests, the functions it shows (as the planner names them), message, guest slug.
    expect((await send({ name: "Sharma family", guests: 3, events: "Mehendi, Wedding", message: "Blessings!", guest: "sharma-family" })).status).toBe(200);
    expect(fam("Sharma family").map((g: { rsvp: string; fn: object }) => [g.rsvp, g.fn])).toEqual([["Confirmed", { Mehendi: "C", Wedding: "C" }], ["Confirmed", { Mehendi: "C", Wedding: "C" }]]); // the whole family
    expect(fam("Sharma family")[0].ir).toMatchObject({ n: 3, ev: ["Mehendi", "Wedding"], msg: "Blessings!" });

    // Declining sends no functions.
    await send({ name: "Priya", guests: 1, events: "", message: "Declined with regret · Sorry!", guest: "priya" });
    expect(fam("Priya")[0]).toMatchObject({ rsvp: "Declined", fn: { Sangeet: "N", Wedding: "N" } });
    const rows = await fakePayload.find({ collection: "invite-rsvps", where: { invite: { equals: inv.id } } });
    expect(rows.docs.map((r: { plannerStatus?: string }) => r.plannerStatus)).toEqual(["applied", "applied"]);
  });
});
