import { describe, it, expect } from "vitest";
import { DEFAULT_SPLIT, shareA, splitCosts } from "../lib/tools/weddingSplit";
import { DEFAULT_SHAGUN, auspicious, suggestShagun } from "../lib/tools/shagun";
import { ALL_TASKS, STAGES, addDays, countdownWords, daysBetween, plan } from "../lib/tools/weddingChecklist";
import { DEFAULT_CATERING, cateringPlan } from "../lib/tools/catering";
import { DEFAULT_BAR, barPlan, drinksPerDrinker } from "../lib/tools/bar";
import { DEFAULT_SAVINGS, emi, savingsPlan } from "../lib/tools/savings";
import { STAGES as HUB_STAGES, WEDDING_APPS, WEDDING_TOOLS, toolExamples } from "../lib/tools/weddingHub";
import { FREE_TOOLS, SITEMAP_LANDING_PAGES, categoryByKey } from "../lib/siteLinks";

describe("wedding cost splitter", () => {
  it("each side's parts add up to every line and the total", () => {
    const r = splitCosts(DEFAULT_SPLIT);
    expect(r.total).toBe(21_50_000);
    for (const l of r.rows) expect(l.a + l.b).toBe(l.amount);
    expect(r.owes.a + r.owes.b).toBe(r.total);
    expect(r.paid.a + r.paid.b + r.unpaid).toBe(r.total);
    // Half each: the bride's side owes half the shared costs plus the mehendi.
    expect(r.owes.a).toBe(15_50_000 / 2 + 90_000);
  });
  it("settles up on what has been paid: whoever paid more than their part gets the difference", () => {
    const r = splitCosts(DEFAULT_SPLIT);
    // Side A paid venue, decor and mehendi (₹11.4 lakh) but its part of the paid lines is ₹7.05 lakh.
    expect(r.settle).toEqual({ from: "b", to: "a", amount: 4_35_000 });
    const even = splitCosts({ ...DEFAULT_SPLIT, lines: [{ id: "x", label: "Venue", amount: 1000, payer: "a", paidBy: "a" }] });
    expect(even.settle).toBeNull();
    const nothingPaid = splitCosts({ ...DEFAULT_SPLIT, lines: DEFAULT_SPLIT.lines.map((l) => ({ ...l, paidBy: "none" as const })) });
    expect(nothingPaid.settle).toBeNull();
    expect(nothingPaid.unpaid).toBe(nothingPaid.total);
  });
  it("split rules: half, by guests (empty lists fall back to half), and a custom ratio", () => {
    expect(shareA({ rule: "equal", guests: { a: 1, b: 9 }, customA: 10 })).toBe(0.5);
    expect(shareA({ rule: "guests", guests: { a: 300, b: 100 }, customA: 50 })).toBe(0.75);
    expect(shareA({ rule: "guests", guests: { a: 0, b: 0 }, customA: 50 })).toBe(0.5);
    expect(shareA({ rule: "custom", guests: { a: 0, b: 0 }, customA: 60 })).toBe(0.6);
    expect(shareA({ rule: "custom", guests: { a: 0, b: 0 }, customA: 140 })).toBe(1);
  });
});

describe("shagun calculator", () => {
  it("always suggests amounts that end in 1, low ≤ suggested ≤ high", () => {
    for (const relation of ["immediate", "relative", "close-friend", "friend", "colleague", "acquaintance"] as const)
      for (const party of ["alone", "couple", "family", "big-family"] as const)
        for (const grandeur of ["simple", "mid", "grand", "luxury"] as const)
          for (const attending of ["yes", "no"] as const) {
            const r = suggestShagun({ relation, party, grandeur, attending });
            for (const n of [r.low, r.suggested, r.high]) expect(n % 10).toBe(1);
            expect(r.low).toBeLessThanOrEqual(r.suggested);
            expect(r.high).toBeGreaterThanOrEqual(r.suggested);
          }
  });
  it("matches what the FAQ says", () => {
    const friend = suggestShagun(DEFAULT_SHAGUN);
    expect([friend.low, friend.suggested, friend.high]).toEqual([2_101, 2_501, 3_101]);
    expect(suggestShagun({ relation: "colleague", party: "alone", grandeur: "mid", attending: "yes" }).suggested).toBe(1_101);
    expect(suggestShagun({ relation: "colleague", party: "family", grandeur: "mid", attending: "yes" }).suggested).toBe(5_101);
    expect(suggestShagun({ relation: "immediate", party: "family", grandeur: "mid", attending: "yes" }).suggested).toBeGreaterThanOrEqual(11_001);
  });
  it("closer relations and grander weddings never suggest less", () => {
    const base = { party: "couple", grandeur: "mid", attending: "yes" } as const;
    expect(suggestShagun({ ...base, relation: "immediate" }).suggested).toBeGreaterThan(suggestShagun({ ...base, relation: "friend" }).suggested);
    expect(suggestShagun({ ...DEFAULT_SHAGUN, grandeur: "luxury" }).suggested).toBeGreaterThanOrEqual(suggestShagun(DEFAULT_SHAGUN).suggested);
    expect(suggestShagun({ ...DEFAULT_SHAGUN, attending: "no" }).suggested).toBeLessThanOrEqual(suggestShagun(DEFAULT_SHAGUN).suggested);
  });
  it("makes any amount shagun-ready", () => {
    expect(auspicious(4_000)).toBe(4_001);
    expect(auspicious(1_100)).toBe(1_101);
    expect(auspicious(2_149)).toBe(2_101);
    expect(auspicious(11_000)).toBe(11_001);
    expect(auspicious(5_101)).toBe(5_101);
    expect(auspicious(0)).toBe(101);
  });
});

describe("wedding checklist", () => {
  it("counts days and words", () => {
    expect(daysBetween("2026-12-05", "2027-02-14")).toBe(71);
    expect(addDays("2026-12-05", 71)).toBe("2027-02-14");
    expect(countdownWords(0)).toBe("Today!");
    expect(countdownWords(12)).toBe("12 days");
    expect(countdownWords(70)).toBe("10 weeks");
    expect(countdownWords(270)).toBe("9 months");
    expect(countdownWords(430)).toBe("1 year, 2 months");
  });
  it("puts each stage in the right state", () => {
    const st = (days: number) => Object.fromEntries(plan(days).map((s) => [s.key, s.state]));
    expect(st(400)).toMatchObject({ "12m": "next", "9m": "later", after: "after" });
    expect(st(365)).toMatchObject({ "12m": "now", "9m": "next" });
    expect(st(200)).toMatchObject({ "12m": "late", "9m": "late", "6m": "now", "3m": "next", "1w": "later" });
    expect(st(3)).toMatchObject({ "2w": "late", "1w": "now", after: "after" });
    expect(st(0)).toMatchObject({ "1w": "now" });
    expect(st(-2)).toMatchObject({ "1w": "late", after: "now" });
    // Exactly one stage is "now" before the wedding, inside the first year.
    for (const d of [365, 300, 299, 120, 56, 28, 7, 1, 0]) expect(plan(d).filter((s) => s.state === "now")).toHaveLength(1);
  });
  it("task ids are unique", () => {
    expect(new Set(ALL_TASKS.map((t) => t.id)).size).toBe(ALL_TASKS.length);
    expect(STAGES.map((s) => s.from)).toEqual([...STAGES.map((s) => s.from)].sort((a, b) => b - a));
  });
});

describe("catering calculator", () => {
  it("matches the FAQ: 400 invited at 80% with 5% extra is 336 plates", () => {
    const r = cateringPlan(DEFAULT_CATERING);
    expect(r.expected).toBe(320);
    expect(r.plates).toBe(336);
    expect(r.cost).toBe(336 * 1_400);
    expect(r.bufferCost).toBe(16 * 1_400);
    // 300 adults → about 36 kg of rice
    const rice = cateringPlan({ ...DEFAULT_CATERING, invited: 300, turnout: 100, buffer: 0, kids: 0 }).lines.find((l) => l.key === "rice")!;
    expect(rice.qty).toBe(36);
  });
  it("non-veg adds a line and lowers paneer; hi-tea is snacks only; summer means more drinks", () => {
    const veg = cateringPlan(DEFAULT_CATERING);
    const nv = cateringPlan({ ...DEFAULT_CATERING, nonVeg: 50 });
    expect(veg.lines.find((l) => l.key === "nonveg")).toBeUndefined();
    expect(nv.lines.find((l) => l.key === "nonveg")!.qty).toBeGreaterThan(0);
    expect(nv.lines.find((l) => l.key === "paneer")!.qty).toBeLessThan(veg.lines.find((l) => l.key === "paneer")!.qty);
    const tea = cateringPlan({ ...DEFAULT_CATERING, meal: "hi-tea" });
    expect(tea.lines.map((l) => l.key)).not.toContain("rice");
    const hot = cateringPlan({ ...DEFAULT_CATERING, season: "summer" });
    expect(hot.lines.find((l) => l.key === "water")!.qty).toBeGreaterThan(veg.lines.find((l) => l.key === "water")!.qty);
  });
});

describe("bar calculator", () => {
  it("matches the FAQ for 250 guests", () => {
    expect(drinksPerDrinker(4)).toBe(5);
    const r = barPlan(DEFAULT_BAR);
    expect(r.drinkers).toBe(113);
    expect(r.spiritBottles.map((s) => s.bottles)).toEqual([16, 7, 4]);
    expect([r.spirits, r.beer, r.wine]).toEqual([27, 85, 17]);
    expect(r.total).toBe(r.cost.spirits + r.cost.beer + r.cost.wine + r.cost.mixers);
  });
  it("nobody drinking means no alcohol, but still soft drinks and water", () => {
    const r = barPlan({ ...DEFAULT_BAR, drinkers: 0 });
    expect([r.spirits, r.beer, r.wine]).toEqual([0, 0, 0]);
    expect(r.soft).toBeGreaterThan(0);
    expect(r.water).toBeGreaterThan(0);
  });
});

describe("savings planner", () => {
  it("the monthly saving grows to exactly the gap", () => {
    const r = savingsPlan(DEFAULT_SAVINGS);
    const i = 7 / 1200;
    const fv = r.monthly * (((1 + i) ** 18 - 1) / i);
    expect(fv).toBeCloseTo(r.gap, 4);
    expect(r.split.a + r.split.b).toBeCloseTo(r.monthly, 6);
    expect(r.split.shareA).toBeCloseTo(80 / 140, 6);
    expect(r.loan.interest).toBeGreaterThan(0);
    expect(r.putIn + r.interestEarned).toBeCloseTo(r.gap, 6);
    expect(r.loan.total).toBeGreaterThan(r.putIn);
  });
  it("matches the FAQ: ₹5 lakh over three years at 13% costs about ₹1 lakh in interest", () => {
    const m = emi(5_00_000, 13, 36);
    expect(Math.round((m * 36 - 5_00_000) / 10_000)).toBe(11);
  });
  it("is covered when savings and family help reach the budget; no interest saves in equal parts", () => {
    expect(savingsPlan({ ...DEFAULT_SAVINGS, family: 20_00_000 }).covered).toBe(true);
    expect(savingsPlan({ ...DEFAULT_SAVINGS, saved: 0, family: 0, returnRate: 0, target: 12_00_000, months: 12 }).monthly).toBe(1_00_000);
  });
});

describe("the wedding tools hub (/wedding-tools)", () => {
  it("lists every wedding tool and app, and each tool has an example answer", () => {
    expect(WEDDING_TOOLS.length).toBe(10);
    expect(WEDDING_APPS.map((a) => a.key)).toEqual(expect.arrayContaining(["planner", "invites", "photos", "shaadi-pack"]));
    const ex = toolExamples();
    for (const t of WEDDING_TOOLS) expect(ex[t.key], t.key).toBeTruthy();
  });
  it("the step-by-step guide uses every tool and every app but the pack, and links only real ones", () => {
    const used = new Set(HUB_STAGES.flatMap((s) => s.items.map((i) => `${i.kind}:${i.key}`)));
    for (const t of WEDDING_TOOLS) expect(used.has(`tool:${t.key}`), t.key).toBe(true);
    for (const a of WEDDING_APPS.filter((x) => x.key !== "shaadi-pack")) expect(used.has(`app:${a.key}`), a.key).toBe(true);
    for (const id of used) {
      const [kind, key] = id.split(":");
      expect(kind === "tool" ? WEDDING_TOOLS.some((t) => t.key === key) : WEDDING_APPS.some((a) => a.key === key), id).toBe(true);
    }
  });
  it("the hub and every free tool are in the sitemap", () => {
    const urls = SITEMAP_LANDING_PAGES.map((p) => p.url);
    expect(urls).toContain(categoryByKey("weddings")!.hub!.url);
    for (const t of FREE_TOOLS) expect(urls, t.url).toContain(t.url);
    expect(new Set(FREE_TOOLS.map((t) => t.url)).size).toBe(FREE_TOOLS.length);
  });
});
