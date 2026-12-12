import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

// The planner app is plain browser JS; load the phone helpers and the pure part of pick.js into a sandbox.
const phones = readFileSync("planner-app/contacts.js", "utf8").split("/** The phone number behind")[0];
const pick = readFileSync("planner-app/pick.js", "utf8").split("/* ---------- the bar")[0];
const ctx: Record<string, unknown> = { gk: (g: Row) => g.group || g.name || "(no name)" };
vm.createContext(ctx);
vm.runInContext(phones + pick + ";this.api={dupGroups,mergeGuests,snapRows,restoreRows,mergeInto,pkSet,pkCols};", ctx);
type Row = Record<string, any>;
const api = ctx.api as {
  dupGroups: (G: Row[]) => Row[][];
  mergeGuests: (rows: Row[]) => { keep: string; row: Row; drop: string[] };
  snapRows: (rows: Row[], ids: Set<string>) => { row: Row; idx: number }[];
  restoreRows: (rows: Row[], snaps: { row: Row; idx: number }[]) => void;
  mergeInto: (rows: Row[], groups: Row[][]) => { row: Row; idx: number }[];
  pkSet: (r: Row, c: Row, v: string) => void;
  pkCols: (cols: Row[]) => Row[];
};
const ids = (gs: Row[][]) => gs.map(g => g.map(r => r.id).sort().join(",")).sort();

describe("planner: duplicate guests", () => {
  const G: Row[] = [
    { id: "a", name: "Rakesh Gupta", group: "Gupta family", phone: "98100 00001", side: "Bride Side" },
    { id: "b", name: "rakesh  gupta", phone: "+91 98100 00001", city: "Agra", rsvp: "Confirmed", fn: { Sangeet: "Y" } },
    { id: "c", name: "Sunita", group: "Sharma family", phone: "98100 00002" },
    { id: "d", name: "Sunita Sharma", group: "Kapoor family", phone: "098100 00002", notes: "Vegetarian", fn: { Sangeet: "C" } },
    { id: "e", name: "Anil", group: "Sharma family", phone: "98100 00002" }, // same family sharing a number: not a duplicate
    { id: "f", name: "Meena", phone: "" },
  ];
  it("groups the same name, and one number shared by two families", () => {
    expect(ids(api.dupGroups(G))).toEqual(["a,b", "c,d"]);
  });
  it("keeps the first row entered and fills its empty fields from the others", () => {
    const m = api.mergeGuests([G[0], G[1]]);
    expect(m.keep).toBe("a");
    expect(m.drop).toEqual(["b"]);
    expect(m.row).toMatchObject({ id: "a", name: "Rakesh Gupta", group: "Gupta family", phone: "98100 00001", side: "Bride Side", city: "Agra", rsvp: "Confirmed", fn: { Sangeet: "Y" } });
    expect(m.row.notes).toBeUndefined(); // same name and same number add nothing to Notes
  });
  it("puts other names and numbers in Notes and keeps the strongest per-function answer", () => {
    const m = api.mergeGuests([G[2], { ...G[3], phone: "98100 00009" }]);
    expect(m.keep).toBe("c");
    expect(m.row).toMatchObject({ name: "Sunita", group: "Sharma family", phone: "98100 00002", fn: { Sangeet: "C" } });
    expect(m.row.notes).toBe("Also: Sunita Sharma · Also: Kapoor family · Also: 98100 00009 · Vegetarian");
  });
  it("an invite sent on either row counts as sent", () => {
    expect(api.mergeGuests([{ id: "x", name: "A", invited: "No", city: "Pune" }, { id: "y", name: "A", invited: "Yes" }]).row.invited).toBe("Yes");
  });
  it("merges in place and one undo puts every row back where it was", () => {
    const rows: Row[] = JSON.parse(JSON.stringify(G)), before = JSON.stringify(rows);
    const snaps = api.mergeInto(rows, api.dupGroups(rows));
    expect(rows.map(r => r.id)).toEqual(["a", "c", "e", "f"]);
    expect(rows[0].city).toBe("Agra");
    expect(api.dupGroups(rows)).toEqual([]);
    api.restoreRows(rows, snaps);
    expect(JSON.stringify(rows)).toBe(before);
  });
});

describe("planner: change many rows at once", () => {
  it("restores changed and deleted rows exactly", () => {
    const rows: Row[] = ["1", "2", "3", "4", "5"].map(id => ({ id, status: "Pending" }));
    const before = JSON.stringify(rows), snaps = api.snapRows(rows, new Set(["2", "4", "5"]));
    rows[1].status = "Done";
    rows.splice(3, 2);
    rows.push({ id: "6" }); // added afterwards: undo leaves it
    api.restoreRows(rows, snaps);
    expect(rows.map(r => r.id)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(JSON.stringify(rows.slice(0, 5))).toBe(before);
  });
  it("sets values the way each column stores them", () => {
    const r: Row = { id: "1", fn: { Haldi: "Y" } };
    api.pkSet(r, { k: "amount", t: "num" }, "2500");
    api.pkSet(r, { k: "Haldi", t: "fn" }, "C");
    api.pkSet(r, { k: "Mehendi", t: "fn" }, "N");
    api.pkSet(r, { k: "ok", t: "chk", on: "✓", off: "" }, "Yes");
    api.pkSet(r, { k: "who", t: "sel" }, "Mama ji");
    expect(r).toEqual({ id: "1", amount: 2500, fn: { Haldi: "C", Mehendi: "N" }, ok: "✓", who: "Mama ji" });
    api.pkSet(r, { k: "Haldi", t: "fn" }, "");
    expect(r.fn).toEqual({ Mehendi: "N" });
  });
  it("offers only columns a person types into", () => {
    const cols = [{ k: "a", t: "text" }, { k: "b", t: "calc" }, { k: "c", t: "html" }, { k: "d", t: "tel" }, { k: "e", t: "sel" }, { k: "f", t: "date", noBulk: 1 }, { k: "name", t: "text", sticky: true }];
    expect(api.pkCols(cols).map(c => c.k)).toEqual(["a", "e"]);
  });
});
