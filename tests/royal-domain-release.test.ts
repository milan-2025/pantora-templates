import { describe, expect, it, vi } from "vitest";
import type { Payload } from "payload";
import { isDomainLine, planRoyalDomainRelease, withoutDomainLines } from "../lib/content/royalDomainRelease";
import { DEFAULT_PLANS } from "../lib/invitePlanDefaults";
import { STUDIO_HTML } from "../lib/shaadi/studioHtml";

const LIVE = [
  { planId: "basic", name: "Basic", price: 499, features: [{ id: "a", text: "Your own wedding link" }] },
  { planId: "royal", name: "Royal", price: 2999, features: [{ id: "b", text: "Everything in Premium" }, { id: "c", text: "Your own .in domain, set up for you" }, { id: "d", text: "One free redesign by our team" }] },
];

describe("Royal invite plan without the .in domain", () => {
  it("is gone from the defaults and the invite editor", () => {
    expect(JSON.stringify(DEFAULT_PLANS)).not.toMatch(/domain/i);
    expect(STUDIO_HTML).not.toMatch(/\.in domain|custom domain|S\.dom/i);
  });

  it("spots domain lines only", () => {
    expect(isDomainLine("Your own .in domain, set up for you")).toBe(true);
    expect(isDomainLine("Your own wedding link")).toBe(false);
  });

  it("removes the line and keeps every other line, price and id", () => {
    const out = withoutDomainLines(LIVE)!;
    expect(out[1].features.map((f: { id: string }) => f.id)).toEqual(["b", "d"]);
    expect(out[1].price).toBe(2999);
    expect(out[0]).toEqual(LIVE[0]);
    expect(withoutDomainLines(out)).toBeNull();
  });

  it("updates the invite plans once and lists couples who typed a domain, without changing them", async () => {
    const updateGlobal = vi.fn(async () => ({}));
    const find = vi.fn(() => ({ project: () => ({ toArray: async () => [{ slug: "a-weds-b", plan: "royal", paymentStatus: "paid", state: { dom: "aandb.in" } }] }) }));
    const payload = {
      findGlobal: async () => ({ plans: LIVE }),
      updateGlobal,
      db: { connection: { db: { collection: () => ({ find }) } } },
    } as unknown as Payload;
    const plan = await planRoyalDomainRelease(payload);
    expect(plan.changes).toHaveLength(1);
    expect(plan.notes[0]).toContain("a-weds-b");
    const res = await plan.apply();
    expect(res.failed).toEqual([]);
    expect(updateGlobal).toHaveBeenCalledTimes(1);
    const data = (updateGlobal.mock.calls[0] as unknown as [{ data: { plans: { features: { text: string }[] }[] } }])[0].data;
    expect(JSON.stringify(data.plans)).not.toMatch(/domain/i);
  });
});
