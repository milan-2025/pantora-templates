import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

// The planner app is plain browser JS: load Quick add's reader into a sandbox.
const src = readFileSync("planner-app/family.js", "utf8").split("/* ---------- parents mode")[0];
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(src + ";this.quickParse=quickParse;", ctx);
const quickParse = ctx.quickParse as (kind: string, text: string) => Record<string, unknown>;

describe("planner quick add: reading what was typed or said", () => {
  it("guest: a name and a number, in any order", () => {
    expect(quickParse("guest", "Sharma uncle 98290 12345")).toEqual({ name: "Sharma uncle", phone: "9829012345" });
    expect(quickParse("guest", "+91 98290-12345, Meena aunty")).toEqual({ name: "Meena aunty", phone: "+919829012345" });
    expect(quickParse("guest", "शर्मा जी")).toEqual({ name: "शर्मा जी", phone: "" });
  });
  it("guest: +N is how many come with them, and never part of the number", () => {
    expect(quickParse("guest", "Sharma uncle 98290 12345 +4")).toEqual({ name: "Sharma uncle", phone: "9829012345", plus: 4 });
    expect(quickParse("guest", "Sharma uncle +2, +91 98290 12345")).toEqual({ name: "Sharma uncle", phone: "+919829012345", plus: 2 });
  });
  it("payment: payee and amount, with thousand and lakh in English or Hindi", () => {
    expect(quickParse("payment", "Caterer advance 50 thousand")).toEqual({ payee: "Caterer", amount: 50000 });
    expect(quickParse("payment", "हलवाई को 50 हज़ार")).toEqual({ payee: "हलवाई", amount: 50000 });
    expect(quickParse("payment", "Pay the DJ ₹25,000")).toEqual({ payee: "the DJ", amount: 25000 });
    expect(quickParse("payment", "tent house 1.5 lakh")).toEqual({ payee: "tent house", amount: 150000 });
    expect(quickParse("payment", "पंडित जी 11000 रुपये")).toEqual({ payee: "पंडित जी", amount: 11000 });
    expect(quickParse("payment", "Photographer")).toEqual({ payee: "Photographer", amount: "" });
  });
  it("task: the words as they are", () => {
    expect(quickParse("task", "  Book the mehndi artist, ")).toEqual({ task: "Book the mehndi artist" });
  });
});
