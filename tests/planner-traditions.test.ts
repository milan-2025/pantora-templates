import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

// Starter plans by tradition (planner-app/traditions.js): the data and traditionRows, in a sandbox.
const src = readFileSync("planner-app/traditions.js", "utf8").split("/** A fresh plan for a tradition")[0];
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(src + ";this.TRADITIONS=TRADITIONS;this.TW=TW;this.traditionRows=traditionRows;", ctx);
type Row = Record<string, string | number>;
const TRADITIONS = ctx.TRADITIONS as Record<string, { label: string; fns?: unknown[] }>;
const TW = ctx.TW as Record<string, string>;
const traditionRows = ctx.traditionRows as (k: string, tasks: Row[]) => { functions: Row[]; rituals: Row[]; tasks: Row[]; perFn: Record<string, { meal: string; cost: number }>; milni: boolean } | null;

const seed = JSON.parse(readFileSync("planner-app/seed.json", "utf8"));
const team = (seed.lists["Family Members & Team"] as string[]).map((s) => s.replace(/Ananya/g, "Bride").replace(/Arjun/g, "Groom"));
const sampleTasks = (seed.tasks as Row[]).map((t) => ({ ...t, who: String(t.who ?? "").replace(/Ananya/g, "Bride").replace(/Arjun/g, "Groom") }));

describe("starter plans by tradition", () => {
  it("offers the five traditions and the planner's usual North Indian plan", () => {
    expect(Object.keys(TRADITIONS)).toEqual(["north", "punjabi", "marwari", "gujarati", "bengali", "south"]);
    expect(traditionRows("north", sampleTasks)).toBeNull(); // the sample as it is
  });
  for (const k of ["punjabi", "marwari", "gujarati", "bengali", "south"]) {
    it(`${k}: functions, rituals and tasks that fit together and fit the planner's lists`, () => {
      const r = traditionRows(k, sampleTasks)!;
      const names = r.functions.map((f) => f.name);
      expect(new Set(names).size).toBe(names.length);
      expect(names.length).toBeGreaterThanOrEqual(8);
      expect(names.length).toBeLessThanOrEqual(seed.functions.length + 1); // about the sample's size, for every plan
      for (const x of r.rituals) expect(names).toContain(x.fn);
      expect(r.rituals.length).toBeLessThanOrEqual(seed.rituals.length);
      for (const n of names) expect(seed.lists["Meal Type"]).toContain(r.perFn[n].meal);
      for (const t of r.tasks) {
        expect(seed.lists["Task Category"]).toContain(t.cat);
        expect(seed.lists.Priority).toContain(t.priority);
        if (t.who) expect(team).toContain(t.who);
      }
      for (const x of r.rituals) if (x.who) expect(team).toContain(x.who);
      for (const f of r.functions) expect(String(f.time)).toMatch(/^\d\d:\d\d$/);
      // Tasks every wedding needs are kept; ones about functions this tradition doesn't have are left out.
      const txt = r.tasks.map((t) => String(t.task).toLowerCase());
      expect(txt.some((t) => t.includes("book transport"))).toBe(true);
      expect(txt.some((t) => t.includes("makeup artist"))).toBe(true);
      expect(txt.some((t) => t.includes("cocktail"))).toBe(false);
      expect(r.tasks.length).toBeGreaterThan(80);
    });
  }
  it("milni only where the tradition has it; Bengali and South Indian plans have no sangeet tasks", () => {
    expect(traditionRows("punjabi", [])!.milni).toBe(true);
    expect(traditionRows("gujarati", [])!.milni).toBe(false);
    expect(traditionRows("bengali", sampleTasks)!.tasks.some((t) => /sangeet/i.test(String(t.task)))).toBe(false);
    expect(traditionRows("south", sampleTasks)!.functions.map((f) => f.name)).toContain("Muhurtham");
    expect(Object.values(TW)).toEqual(team);
  });
});
