import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";
import { fileKeyOk, fileLink, mayWrite, startFile } from "@/lib/planner/files";

// The planner app is plain browser JS: load the pure part of money.js into a sandbox.
const money = readFileSync("planner-app/money.js", "utf8").split("/* ---------- the \"What's due when\"")[0].split("/* ---------- the “What")[0];
const src = money.split("/* ---------- the ")[0];
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(src + ";this.api={sideTotals,dueWeeks};", ctx);
type Row = Record<string, any>;
const api = ctx.api as {
  sideTotals: (p: Row[]) => { rows: Row[]; split: Row[]; shared: number };
  dueWeeks: (p: Row[], dd: (p: Row) => number | null, days?: number) => { over: Row; weeks: Row[]; later: number; undated: number };
};

describe("planner: totals by family", () => {
  it("adds paid and still-to-pay amounts per family and splits shared costs half-half", () => {
    const t = api.sideTotals([
      { by: "Bride Family", amount: 100000, status: "Paid" },
      { by: "Bride Family", amount: 50000, status: "Pending" },
      { by: "Groom Family", amount: 80000, status: "Paid" },
      { by: "Shared", amount: 30000, status: "Paid" },
      { by: "Shared", amount: 10001, status: "Pending" },
      { by: "", amount: 5000, status: "Paid" },
      { by: "Mama ji", amount: 0, status: "Paid" },
    ]);
    expect(t.rows).toEqual([
      { w: "Bride Family", paid: 100000, due: 50000 },
      { w: "Groom Family", paid: 80000, due: 0 },
      { w: "Shared", paid: 30000, due: 10001 },
      { w: "Not specified", paid: 5000, due: 0 },
    ]);
    expect(t.split).toEqual([{ w: "Bride Family", paid: 115000, due: 55001 }, { w: "Groom Family", paid: 95000, due: 5001 }]);
    expect(t.shared).toBe(40001);
  });
});

describe("planner: what's due when", () => {
  it("puts unpaid payments in weeks from today, with overdue, later and undated apart", () => {
    const pays = [
      { id: "a", amount: 1000, dd: -3 },
      { id: "b", amount: 2000, dd: 0 },
      { id: "c", amount: 3000, dd: 6 },
      { id: "d", amount: 4000, dd: 7 },
      { id: "e", amount: 5000, dd: 59 },
      { id: "f", amount: 6000, dd: 60 },
      { id: "g", amount: 7000, dd: null },
      { id: "h", amount: 8000, dd: 1, status: "Paid" },
    ];
    const w = api.dueWeeks(pays, (p) => p.dd);
    expect(w.over.total).toBe(1000);
    expect(w.weeks).toHaveLength(9);
    expect(w.weeks[0]).toMatchObject({ from: 0, to: 6, total: 5000 });
    expect(w.weeks[0].items.map((p: Row) => p.id)).toEqual(["b", "c"]);
    expect(w.weeks[1].total).toBe(4000);
    expect(w.weeks[8]).toMatchObject({ from: 56, to: 59, total: 5000 });
    expect(w.later).toBe(6000);
    expect(w.undated).toBe(1);
  });
});

describe("planner: receipts and contracts", () => {
  const id = "6650a1b2c3d4e5f6a7b8c9d0";
  it("hands out upload links only for photos and PDFs up to 10 MB", () => {
    const s = startFile(id, 123456, "image/jpeg");
    expect(s.key).toMatch(new RegExp(`^r/${id}/[a-z0-9]{24}/f\\.jpg$`));
    expect(fileKeyOk(id, s.key)).toBe(true);
    expect(s.url).toContain(s.key);
    expect(startFile(id, 10, "application/pdf").key.endsWith("/f.pdf")).toBe(true);
    expect(() => startFile(id, 10, "text/html")).toThrow(/photos and PDF/);
    expect(() => startFile(id, 11 * 1024 * 1024, "image/jpeg")).toThrow(/10 MB/);
    expect(() => startFile(id, 0, "image/jpeg")).toThrow();
  });
  it("only opens files of the same planner", () => {
    const k = startFile(id, 1, "image/jpeg").key;
    expect(fileLink(id, k).url).toContain(k);
    expect(() => fileLink("6650a1b2c3d4e5f6a7b8c9d1", k)).toThrow(/not found/);
    expect(fileKeyOk(id, `r/${id}/../../g/x/f.jpg`)).toBe(false);
    expect(fileKeyOk(id, `g/${id}/abcdefghijklmnopqrstuvwx/f.jpg`)).toBe(false);
  });
  it("only owners and editors of a live planner may add or remove files", () => {
    expect(mayWrite({ status: "active" }, "editor")).toBe(true);
    expect(mayWrite({ status: "active" }, "viewer")).toBe(false);
    expect(mayWrite({ status: "trial", expiresAt: new Date(Date.now() + 864e5).toISOString() }, "owner")).toBe(true);
    expect(mayWrite({ status: "paid", expiresAt: new Date(Date.now() - 864e5).toISOString() }, "owner")).toBe(false);
    expect(mayWrite({ status: "suspended" }, "owner")).toBe(false);
  });
});
