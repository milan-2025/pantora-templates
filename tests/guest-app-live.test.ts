import { describe, expect, it, vi } from "vitest";
import type { Payload } from "payload";
vi.mock("server-only", () => ({}));
process.env.PAYLOAD_SECRET = "test-secret";

import { guestAppQuote, inTurn, paidPlan, saveBingo } from "@/lib/guestApp/server";
import { cleanSettings } from "@/lib/guestApp/core";
import { DEFAULT_GUEST_APP_CONFIG as cfg } from "@/lib/guestApp/plans";
import { planGuestAppLiveRelease } from "@/lib/content/guestAppLiveRelease";
import { DEFAULT_PLANS } from "@/lib/invitePlanDefaults";
import { STUDIO_HTML } from "@/lib/shaadi/studioHtml";

const soon = new Date(Date.now() + 86_400_000).toISOString(), past = new Date(Date.now() - 1000).toISOString();

describe("opening the guest app to everyone", () => {
  it("turns the notice off and selling on once, and leaves names and prices alone", async () => {
    let doc: Record<string, unknown> = { devOn: true, salesOn: false, plans: [{ planId: "classic", price: 1999 }] };
    const updateGlobal = vi.fn(async ({ data }: { data: Record<string, unknown> }) => (doc = { ...doc, ...data }));
    const payload = { findGlobal: async () => doc, updateGlobal } as unknown as Payload;
    const plan = await planGuestAppLiveRelease(payload);
    expect(plan.changes).toHaveLength(2);
    expect((await plan.apply()).failed).toEqual([]);
    expect(updateGlobal.mock.calls[0][0].data).toEqual({ devOn: false, salesOn: true });
    expect(doc.plans).toEqual([{ planId: "classic", price: 1999 }]);
    expect((await planGuestAppLiveRelease(payload)).changes).toEqual([]);
  });
});

describe("buying a guest app plan", () => {
  it("charges the full price on Free, on the trial and after a plan has ended", () => {
    for (const app of [{ plan: "free" }, { plan: "royal", paymentStatus: "unpaid", expiresAt: soon }, { plan: "royal", paymentStatus: "paid", expiresAt: past }]) {
      expect(paidPlan(cfg, app)).toBeNull();
      expect(guestAppQuote(cfg, app, "royal").total).toBe(3999);
    }
  });
  it("charges only the difference to move up, and never sells the same or a lower plan", () => {
    const classic = { plan: "classic", paymentStatus: "paid", expiresAt: soon }, royal = { plan: "royal", paymentStatus: "given", expiresAt: soon };
    expect(guestAppQuote(cfg, classic, "royal").total).toBe(2000);
    expect(() => guestAppQuote(cfg, classic, "classic")).toThrow(/already have/);
    expect(() => guestAppQuote(cfg, royal, "classic")).toThrow(/already have/);
    expect(() => guestAppQuote(cfg, { plan: "free" }, "custom")).toThrow(/pick a plan/);
  });
});

describe("several taps or phones at the same moment", () => {
  it("runs one after another, and one failure doesn't stop the next", async () => {
    const seen: string[] = [];
    const slow = (n: string, ms: number, bad = false) => () => new Promise<string>((res, rej) => setTimeout(() => { seen.push(n); if (bad) rej(new Error(n)); else res(n); }, ms));
    const all = await Promise.allSettled([inTurn("k", slow("a", 15)), inTurn("k", slow("b", 5, true)), inTurn("k", slow("c", 0)), inTurn("other", slow("x", 1))]);
    expect(all.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled", "fulfilled"]);
    expect(seen.filter((x) => x !== "x")).toEqual(["a", "b", "c"]);
  });

  it("keeps every bingo square on one card", async () => {
    const docs: Record<string, unknown>[] = [];
    const wait = () => new Promise((r) => setTimeout(r, 2));
    const payload = {
      find: async () => { await wait(); return { docs: docs.slice(0, 1) }; },
      create: async ({ data }: { data: Record<string, unknown> }) => { await wait(); const d = { ...data, id: "1" }; docs.push(d); return d; },
      update: async ({ data }: { data: Record<string, unknown> }) => { await wait(); return Object.assign(docs[0], data); },
    } as unknown as Payload;
    const ctx = { app: { id: "app" }, who: "sharma", name: "Sharma", side: "", features: ["games"], settings: cleanSettings({}), events: [{ id: "f", n: "Sangeet", d: "", v: "", x: "", mp: "", ic: "" }] } as never;
    const res = await Promise.all([0, 1, 2, 5].map((cell) => inTurn("app:sharma", () => saveBingo(payload, ctx, { fn: "f", cell, on: true }))));
    expect(docs).toHaveLength(1);
    expect((docs[0].data as { marks: number[] }).marks).toEqual([0, 1, 2, 5]);
    expect(res.map((r) => r.newLine)).toEqual([false, false, true, false]);
    expect((await saveBingo(payload, ctx, { fn: "f", cell: 5, on: false })).marks).toEqual([0, 1, 2]);
  });
});

describe("invites are offered in Hindi and English only", () => {
  const list = /<select id="lang">(.*?)<\/select>/.exec(STUDIO_HTML)![1];
  it("in the editor and the plans", () => {
    expect([...list.matchAll(/value="(\w+)"/g)].map((m) => m[1])).toEqual(["en", "hi"]);
    expect(JSON.stringify(DEFAULT_PLANS)).toContain("Hindi and English");
    expect(STUDIO_HTML).not.toMatch(/10 Indian languages/);
  });
  it("while an invite saved earlier in another language keeps it", () => {
    expect(STUDIO_HTML).toMatch(/LGO=\{"gu":/);
    expect(STUDIO_HTML).toMatch(/^T\.ta=\{/m);
  });
});
