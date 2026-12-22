import { describe, expect, it } from "vitest";
import {
  draftMessage, emptyFollowUp, type FollowUp, type Found, groupPeople, guestAppItem, hostbookItem, inviteItem, type Item, leadflowItem, photosItem, plannerItem,
  shopItems, tabOf, waNumber, wonItems, workoutItem,
} from "@/lib/followups/core";

const NOW = Date.parse("2026-12-22T10:00:00Z");
const at = (days: number) => new Date(NOW + days * 864e5).toISOString();
const base = { id: "1", createdAt: at(-20), updatedAt: at(-1) };

describe("waNumber", () => {
  it("adds India's code to local numbers and keeps foreign ones", () => {
    expect(waNumber("98765 43210")).toBe("919876543210");
    expect(waNumber("09876543210")).toBe("919876543210");
    expect(waNumber("+91 98765-43210")).toBe("919876543210");
    expect(waNumber("+1 (415) 555-0100")).toBe("14155550100");
    expect(waNumber("12345")).toBe("");
    expect(waNumber(null)).toBe("");
  });
});

describe("shop orders", () => {
  const products = new Map([["p1", { name: "Wedding sheet", slug: "wedding" }], ["p2", { name: "Workout sheet", slug: "workout" }]]);
  const order = (o: object) => ({ id: "o", product: "p1", email: "a@x.in", phone: "9876543210", customerName: "Asha", amount: 499, paymentStatus: "created", createdAt: at(-2), ...o });

  it("shows several unpaid attempts once, with the newest", () => {
    const r = shopItems([order({ id: "old", createdAt: at(-5) }), order({ id: "new", amount: 599 }), order({ id: "f", paymentStatus: "failed", createdAt: at(-9) })], products);
    expect(r).toHaveLength(1);
    expect(r[0].item).toMatchObject({ stage: "unpaid", amount: 599, admin: "/admin/collections/orders/new", link: "/checkout?product=wedding" });
  });
  it("never chases someone who bought it: same email, same phone with a corrected email, or as an add-on", () => {
    const stages = (orders: object[]) => shopItems(orders as never, products).map((f) => f.item!.stage);
    expect(stages([order({}), order({ paymentStatus: "paid", email: "A@x.in " })])).toEqual(["paid"]);
    expect(stages([order({ email: "typo@x.in" }), order({ paymentStatus: "paid", phone: "+91 98765 43210" })])).toEqual(["paid"]);
    expect(stages([order({}), order({ product: "p2", paymentStatus: "paid", addOns: [{ product: "p1" }] })])).toEqual(["paid"]);
  });
  it("leaves refunded buyers alone, but still lists another product they didn't finish buying", () => {
    expect(shopItems([order({}), order({ paymentStatus: "refunded" })], products)).toEqual([]);
    expect(shopItems([order({ product: "p2" }), order({ paymentStatus: "paid" })], products).map((f) => [f.item!.label, f.item!.stage]).sort()).toEqual([["Wedding sheet", "paid"], ["Workout sheet", "unpaid"]]);
  });
});

describe("apps", () => {
  it("planner: trial, ended trial, unfinished payment, paid, suspended", () => {
    const p = (o: object) => plannerItem({ ...base, status: "trial", expiresAt: at(5), ...o }, NOW);
    expect(p({})?.stage).toBe("trial");
    expect(p({ expiresAt: at(-1) })).toMatchObject({ stage: "trial-ended", at: at(-1) });
    expect(p({ orderId: "x", orderAmount: 1999, checkoutAt: at(-1) })).toMatchObject({ stage: "unpaid", amount: 1999, exact: true });
    expect(p({ orderId: "x", orderAmount: 1999 })).toMatchObject({ stage: "unpaid", exact: false });
    expect(p({ orderId: "x", orderPaid: true, status: "paid", paidAt: at(-1) })?.stage).toBe("paid");
    expect(p({ status: "suspended" })).toBeNull();
  });
  it("someone switched to paid by hand isn't chased for the online order they left behind", () => {
    expect(plannerItem({ ...base, status: "paid", orderId: "x", paidAt: at(-1), checkoutAt: at(-3) }, NOW)?.stage).toBe("paid");
    expect(plannerItem({ ...base, status: "paid", orderId: "x", paidAt: at(-1) }, NOW)?.stage).toBe("paid");
    expect(inviteItem({ ...base, paymentStatus: "paid", plan: "basic", orderPlan: "royal", orderId: "x", paidAt: at(-1) })?.stage).toBe("paid");
    expect(photosItem({ ...base, paymentStatus: "paid", orderId: "x", paidAt: at(-1), expiresAt: at(100) }, NOW)?.stage).toBe("paid");
    expect(hostbookItem({ ...base, plan: "pro", orderId: "x", order: { at: at(-3) }, expiresAt: at(100) }, { freePlans: new Set(["free"]), trialOn: true }, NOW)?.stage).toBe("paid");
  });
  it("a paid customer who started an upgrade later is listed", () => {
    expect(inviteItem({ ...base, paymentStatus: "paid", plan: "basic", orderPlan: "royal", orderId: "x", paidAt: at(-9), checkoutAt: at(-1) })).toMatchObject({ stage: "unpaid", detail: "royal plan, upgrade" });
  });
  it("invites: draft, unfinished payment, paid, refunded", () => {
    expect(inviteItem({ ...base, paymentStatus: "created" })?.stage).toBe("trial");
    expect(inviteItem({ ...base, paymentStatus: "created", orderId: "x", orderPlan: "premium", amount: 999 })).toMatchObject({ stage: "unpaid", amount: 999 });
    expect(inviteItem({ ...base, paymentStatus: "paid", plan: "premium", orderPlan: "premium", orderId: "x", paidAt: at(-1), checkoutAt: at(-0.99) })?.stage).toBe("paid");
    expect(inviteItem({ ...base, paymentStatus: "refunded" })).toBeNull();
  });
  it("guest app: only after a trial or a payment attempt", () => {
    expect(guestAppItem({ ...base, plan: "free", paymentStatus: "unpaid" }, NOW)).toBeNull();
    expect(guestAppItem({ ...base, plan: "royal", trialUsed: true, expiresAt: at(1) }, NOW)?.stage).toBe("trial");
    expect(guestAppItem({ ...base, plan: "royal", trialUsed: true, expiresAt: at(-1) }, NOW)?.stage).toBe("trial-ended");
    expect(guestAppItem({ ...base, paymentStatus: "given", trialUsed: true, expiresAt: at(-1) }, NOW)).toBeNull();
  });
  it("photos: free, ended, unfinished renewal, plan ended, deleted", () => {
    const g = (o: object) => photosItem({ ...base, paymentStatus: "unpaid", state: "active", ...o }, NOW);
    expect(g({})?.stage).toBe("trial");
    expect(g({ expiresAt: at(-1) })?.stage).toBe("trial-ended");
    expect(g({ paymentStatus: "paid", orderId: "a", lastPaidOrder: "a", expiresAt: at(-1) })?.stage).toBe("plan-ended");
    expect(g({ paymentStatus: "paid", orderId: "b", lastPaidOrder: "a", orderPlan: "renew", paidAt: at(-300), checkoutAt: at(-1) })).toMatchObject({ stage: "unpaid", detail: "renewal" });
    expect(g({ state: "purged" })).toBeNull();
  });
  it("workout: free days with bonus, unfinished payment, plan ended, on a friend's plan", () => {
    const o = { freeDays: 14, onFriendsPlan: false };
    expect(workoutItem({ ...base, freeStart: at(-15) }, null, o, NOW)?.stage).toBe("trial-ended");
    expect(workoutItem({ ...base, freeStart: at(-15), bonusDays: 7 }, null, o, NOW)?.stage).toBe("trial");
    expect(workoutItem({ ...base, orderId: "x", order: { amount: 799, at: at(-1) } }, null, o, NOW)).toMatchObject({ stage: "unpaid", amount: 799 });
    expect(workoutItem({ ...base, orderId: "done:x", order: { at: at(-1) } }, { ...base, status: "active", expiresAt: at(300), paidAt: at(-1) }, o, NOW)?.stage).toBe("paid");
    expect(workoutItem(null, { ...base, status: "active", expiresAt: at(-1) }, o, NOW)?.stage).toBe("plan-ended");
    expect(workoutItem(base, null, { ...o, onFriendsPlan: true }, NOW)).toBeNull();
  });
  it("hostbook: free, free ended, unfinished payment, ended plan, free Stays host", () => {
    const h = (o: object) => hostbookItem({ ...base, ...o }, { freePlans: new Set(["free"]), trialOn: true }, NOW);
    expect(h({ freeUntil: at(3) })?.stage).toBe("trial");
    expect(h({ plan: "free", freeUntil: at(-3) })?.stage).toBe("trial-ended");
    expect(h({ orderId: "x", order: { at: at(-1), amount: 1499 } })).toMatchObject({ stage: "unpaid", amount: 1499 });
    expect(h({ plan: "pro", expiresAt: at(-1), orderId: "x", lastPaidOrder: "x" })?.stage).toBe("plan-ended");
    expect(h({ staysHostId: "s", freeUntil: at(-3) })).toBeNull();
  });
  it("leadflow: trial, unfinished payment, ended plan, own workspace", () => {
    const w = (o: object) => leadflowItem({ _id: "w", plan: "trial", status: "active", createdAt: NOW - 5 * 864e5, trialEnds: NOW + 864e5, ...o }, NOW);
    expect(w({})?.stage).toBe("trial");
    expect(w({ trialEnds: NOW - 1 })?.stage).toBe("trial-ended");
    expect(w({ billing: { orderId: "x", amount: 1497, at: NOW - 864e5 } })).toMatchObject({ stage: "unpaid", amount: 1497 });
    expect(w({ plan: "starter", validUntil: NOW - 1, billing: { orderId: "x", at: NOW - 9e9 }, paidOrders: ["x"], payments: [{ at: NOW - 9e9 }] })?.stage).toBe("plan-ended");
    expect(w({ plan: "internal" })).toBeNull();
  });
});

const item = (o: Partial<Item>): Item => ({ product: "planner", label: "Wedding planner", stage: "trial", at: at(-3), exact: true, admin: "/a", link: "/planner", ...o });
const person = (items: Item[], followUp?: Partial<FollowUp>) => {
  const found: Found[] = items.map((i) => ({ email: "Asha@X.in", name: "Asha Rao", item: i }));
  return groupPeople(found, new Map(followUp ? [["asha@x.in", { ...emptyFollowUp(), ...followUp }]] : []), NOW)[0];
};

describe("people", () => {
  it("joins one person's products, most urgent first, and picks up their phone from any of them", () => {
    const [p, ...rest] = groupPeople([
      { email: "asha@x.in", name: "Asha", item: item({}) },
      { email: " ASHA@x.in", phone: "9876543210", item: item({ product: "photos", stage: "unpaid" }) },
      { email: "", phone: "", item: item({}) },
      { phone: "9000000001", item: item({}) },
    ], new Map(), NOW);
    expect(p).toMatchObject({ key: "asha@x.in", name: "Asha", phone: "919876543210" });
    expect(p.open.map((i) => i.stage)).toEqual(["unpaid", "trial"]);
    expect(rest.map((r) => r.key)).toEqual(["tel:919000000001"]);
  });
  it("waits half an hour before listing a payment that may still be going on", () => {
    expect(person([item({ stage: "unpaid", at: new Date(NOW - 5 * 60_000).toISOString() })])).toBeUndefined();
    expect(person([item({ stage: "unpaid", at: new Date(NOW - 40 * 60_000).toISOString() })])).toBeDefined();
  });
  it("moves people between the tabs", () => {
    const tab = (items: Item[], f?: Partial<FollowUp>) => tabOf(person(items, f), NOW);
    expect(tab([item({})])).toBe("todo");
    expect(tab([item({})], { status: "contacted", nextAt: at(2) })).toBe("waiting");
    expect(tab([item({})], { status: "contacted", nextAt: at(-1) })).toBe("todo");
    expect(tab([item({})], { status: "closed", closedAt: at(-1) })).toBe("closed");
    // Said no, then came back and started paying.
    expect(tab([item({ stage: "unpaid", at: at(-1) })], { status: "closed", closedAt: at(-2) })).toBe("todo");
    expect(tab([item({ stage: "unpaid", at: at(-3) })], { status: "closed", closedAt: at(-2) })).toBe("closed");
  });
  it("counts a sale as won only when it came after the first contact", () => {
    const paid = item({ stage: "paid", at: at(-1) });
    expect(tabOf(person([paid]), NOW)).toBeNull();
    expect(tabOf(person([paid], { status: "contacted", firstContactedAt: at(-4) }), NOW)).toBe("won");
    expect(wonItems(person([paid], { firstContactedAt: at(-0.5) }))).toEqual([]);
  });
});

describe("messages", () => {
  const site = "https://pandoratemplates.com";
  it("greets by first name, or both names of a couple", () => {
    expect(draftMessage("Asha Rao", item({}), site, "whatsapp", NOW).text).toMatch(/^Hi Asha,\n/);
    expect(draftMessage("Priya & Rahul", item({}), site, "whatsapp", NOW).text).toMatch(/^Hi Priya & Rahul,\n/);
    expect(draftMessage("", item({}), site, "whatsapp", NOW).text).toMatch(/^Hi,\n/);
  });
  it("keeps the private draft link out of WhatsApp", () => {
    const i = item({ product: "invite", label: "Wedding invite", stage: "unpaid", link: "/shaadi", emailLink: `${site}/i/a/edit#k=secret` });
    expect(draftMessage("A", i, site, "email", NOW).text).toContain("#k=secret");
    expect(draftMessage("A", i, site, "whatsapp", NOW).text).not.toContain("secret");
    expect(draftMessage("A", i, site, "whatsapp", NOW).text).toContain(`${site}/shaadi`);
  });
});
