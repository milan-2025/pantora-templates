import { readFileSync } from "node:fs";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

// The planner app is plain browser JS; load the date helpers and the room / vehicle counting from core.js,
// and the pure part of the Hindi engine with the real dictionary, into sandboxes.
const core = readFileSync("planner-app/core.js", "utf8");
const helpers = core.slice(core.indexOf("const num ="), core.indexOf("const L = k =>"));
const ctx: Record<string, unknown> = {};
vm.createContext(ctx);
vm.runInContext(helpers.replace(/^const (\$|\$\$) = .*$/gm, "") + ";this.api={stayNights,tripDays,peakUse,roomsOn};", ctx);
type Row = Record<string, any>;
const api = ctx.api as {
  stayNights: (a: Row) => string[] | null;
  tripDays: (a: Row) => string[] | null;
  roomsOn: (h: Row, n: string) => number;
  peakUse: (rows: Row[], key: (r: Row) => string, amt: (r: Row) => number, days: (r: Row) => string[] | null) => { byKey: Record<string, { peak: number; day: string }>; peak: number; day: string };
};

describe("planner: rooms and vehicles across a multi-day wedding", () => {
  it("counts the nights from check-in up to the night before check-out", () => {
    expect(api.stayNights({ in: "2027-02-18", out: "2027-02-21" })).toEqual(["2027-02-18", "2027-02-19", "2027-02-20"]);
    expect(api.stayNights({ in: "2027-02-18" })).toBeNull();
    expect(api.stayNights({ in: "2027-02-21", out: "2027-02-18" })).toEqual([]);
  });

  it("counts a room on its busiest night, not once per family", () => {
    const rows = [
      { t: "Deluxe", rooms: 5, in: "2027-02-18", out: "2027-02-20" }, // nights 18, 19
      { t: "Deluxe", rooms: 4, in: "2027-02-20", out: "2027-02-22" }, // nights 20, 21: the same rooms again
      { t: "Deluxe", rooms: 2, in: "2027-02-19", out: "2027-02-21" }, // nights 19, 20
      { t: "Suite", rooms: 1 }, // no dates yet: counted on every night
    ];
    const u = api.peakUse(rows, r => r.t, r => r.rooms, api.stayNights);
    expect(u.byKey.Deluxe).toEqual({ peak: 7, day: "2027-02-19" });
    expect(u.byKey.Suite.peak).toBe(1);
    expect(u.peak).toBe(8);
  });

  it("uses a hotel's own count for a night when it gives a different number that night", () => {
    const h = { rooms: 10, byNight: { "2027-02-19": 4, "2027-02-20": "" } };
    expect(api.roomsOn(h, "2027-02-19")).toBe(4);
    expect(api.roomsOn(h, "2027-02-20")).toBe(10); // blank: the usual count
    expect(api.roomsOn(h, "2027-02-21")).toBe(10);
    expect(api.roomsOn({ rooms: 6 }, "2027-02-19")).toBe(6);
    expect(api.roomsOn(h, "")).toBe(10);
  });

  it("frees a vehicle between its pickup day and its drop day", () => {
    const rows = [
      { v: "Innova", n: 3, arrDate: "2027-02-18", depDate: "2027-02-23" },
      { v: "Innova", n: 2, arrDate: "2027-02-19" },
      { v: "Innova", n: 1, arrDate: "2027-02-18", depDate: "2027-02-18" },
    ];
    expect(api.tripDays(rows[2])).toEqual(["2027-02-18"]);
    expect(api.peakUse(rows, r => r.v, r => r.n, api.tripDays).byKey.Innova).toEqual({ peak: 4, day: "2027-02-18" });
  });
});

const i18n = readFileSync("planner-app/i18n.js", "utf8");
const engine = i18n.slice(i18n.indexOf("const HI = {}"), i18n.indexOf("function trNode"));
const hctx: Record<string, any> = { window: {} };
vm.createContext(hctx);
vm.runInContext(readFileSync("planner-app/hindi.js", "utf8"), hctx);
vm.runInContext(engine + ";Object.assign(HI, window.PP_HI);this.tr=trText;", hctx);
const trText = hctx.tr as (s: string) => string | null;
const tr = (s: string) => trText(s) ?? s; // null means "keep the English"

describe("planner: Hindi wording", () => {
  it("translates fixed text, numbers and names inside sentences", () => {
    expect(tr("Dashboard")).toBe("डैशबोर्ड");
    expect(tr("2 of 5 invites used")).toBe("5 में से 2 निमंत्रण इस्तेमाल हुए");
    expect(tr("Invite sent to mama@x.in")).toBe("mama@x.in को निमंत्रण भेजा");
    expect(tr("129 planning days from 3 Mar 2027")).toBe("3 मार्च 2027 से 129 दिन की तैयारी");
  });
  it("leaves text it does not know as it is", () => {
    expect(tr("Hotel Grand Regency - Deluxe Room")).toBe("Hotel Grand Regency - Deluxe Room");
  });
  it("has no empty translations", () => {
    for (const [k, v] of Object.entries(hctx.window.PP_HI as Record<string, string>)) expect(v, k).not.toBe("");
  });
});
