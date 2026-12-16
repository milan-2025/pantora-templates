import { describe, it, expect } from "vitest";
import {
  cleanSettings, effectivePlan, featuresOn, makeKey, readKey, letterFor, istTime, cameraOpen,
  bingoBoard, cleanMarks, bingoLines, stayOf, sideOf, DEFAULT_BINGO, DEFAULT_LETTER,
} from "@/lib/guestApp/core";
import { DEFAULT_GUEST_APP_CONFIG, cleanGuestAppConfig, guestAppPlanOf } from "@/lib/guestApp/plans";
import { guestAppHtml, guestAppMessageHtml } from "@/lib/guestApp/page";

const cfg = DEFAULT_GUEST_APP_CONFIG;

describe("guest app plans", () => {
  it("ships with sales off and four plans", () => {
    expect(cfg.salesOn).toBe(false);
    expect(cfg.plans.map((p) => p.planId)).toEqual(["free", "classic", "royal", "custom"]);
  });
  it("cleans admin config and falls back to defaults", () => {
    const c = cleanGuestAppConfig({ salesOn: true, plans: [{ planId: "classic", price: 1999, families: 80 }] });
    expect(c.salesOn).toBe(true);
    expect(guestAppPlanOf(c, "classic").price).toBe(1999);
    expect(guestAppPlanOf(c, "nope").planId).toBe(c.plans[0].planId);
    expect(cleanGuestAppConfig(null).plans.length).toBe(4);
  });
});

describe("guest app settings & features", () => {
  it("defaults", () => {
    const s = cleanSettings(undefined);
    expect(s).toMatchObject({ on: true, shots: 10, review: false, camAlways: false, joins: true, letter: DEFAULT_LETTER });
    expect(s.bingo).toEqual(DEFAULT_BINGO);
  });
  it("clamps shots and ignores switching off base parts", () => {
    expect(cleanSettings({ shots: 99 }).shots).toBe(10);
    expect(cleanSettings({ shots: 5 }).shots).toBe(5);
    expect(cleanSettings({ off: ["schedule", "chat", "chat", "bogus"] }).off).toEqual(["chat"]);
  });
  it("free gets base parts only; royal gets everything", () => {
    const s = cleanSettings({});
    expect(featuresOn(cfg, { plan: "free" }, s)).toEqual(["schedule", "rsvp", "news"]);
    expect(featuresOn(cfg, { plan: "royal" }, s)).toContain("camera");
    expect(featuresOn(cfg, { plan: "royal" }, s)).toContain("games");
  });
  it("gallery goes with the camera; expired plan falls back to free", () => {
    const s = cleanSettings({ off: ["camera"] });
    expect(featuresOn(cfg, { plan: "royal" }, s)).not.toContain("gallery");
    const past = new Date(Date.now() - 1000).toISOString();
    expect(effectivePlan(cfg, { plan: "royal", expiresAt: past }).planId).toBe("free");
  });
});

describe("personal keys", () => {
  it("round-trips and rejects tampering or another app", () => {
    const k = makeKey("s3cret", "app1", "sharma-family");
    expect(readKey("s3cret", "app1", k)).toBe("sharma-family");
    expect(readKey("s3cret", "app2", k)).toBeNull();
    expect(readKey("other", "app1", k)).toBeNull();
    expect(readKey("s3cret", "app1", k.replace("sharma", "verma"))).toBeNull();
    expect(readKey("s3cret", "app1", "garbage")).toBeNull();
    expect(readKey("s3cret", "app1", makeKey("s3cret", "app1", "_abc123"))).toBe("_abc123");
  });
});

describe("letter & camera window", () => {
  it("fills the letter", () => {
    expect(letterFor("Dear {name}, love {couple}", "Sharma ji", "A & B")).toBe("Dear Sharma ji, love A & B");
    expect(letterFor("Dear {name}", "", "")).toBe("Dear family");
  });
  it("reads India time", () => {
    expect(new Date(istTime("2027-01-10T18:30")).toISOString()).toBe("2027-01-10T13:00:00.000Z");
    expect(istTime("soon")).toBeNaN();
  });
  it("opens 3 hours before and closes 6 AM next day", () => {
    const d = "2027-01-10T18:30";
    const at = (iso: string) => new Date(iso).getTime();
    expect(cameraOpen(d, at("2027-01-10T09:59:00Z"))).toBe(false);
    expect(cameraOpen(d, at("2027-01-10T10:00:00Z"))).toBe(true);
    expect(cameraOpen(d, at("2027-01-11T00:29:00Z"))).toBe(true);
    expect(cameraOpen(d, at("2027-01-11T00:30:00Z"))).toBe(false);
    expect(cameraOpen("", Date.now())).toBe(false);
  });
});

describe("bingo", () => {
  it("gives the same 9 squares for the same guest, different for others", () => {
    const a = bingoBoard(DEFAULT_BINGO, "sharma:haldi");
    expect(a).toHaveLength(9);
    expect(bingoBoard(DEFAULT_BINGO, "sharma:haldi")).toEqual(a);
    expect(bingoBoard(DEFAULT_BINGO, "verma:haldi")).not.toEqual(a);
  });
  it("pads a short list", () => {
    const b = bingoBoard(["Uncle dances"], "x");
    expect(b).toHaveLength(9);
    expect(b).toContain("Uncle dances");
  });
  it("counts lines", () => {
    expect(cleanMarks([0, "4", 8, 8, 12, -1, 1.5])).toEqual([0, 4, 8]);
    expect(bingoLines([0, 4, 8])).toBe(1);
    expect(bingoLines([0, 1, 2, 4, 6, 8])).toBe(3);
    expect(bingoLines([])).toBe(0);
  });
});

describe("stay from the planner", () => {
  const ps = {
    roomAlloc: [
      { group: "Sharma", hotelType: "Taj - Deluxe", rooms: 2, in: "2027-01-09", out: "2027-01-11" },
      { group: "Verma", hotelType: "ITC - Suite", rooms: 1 },
    ],
    transAlloc: [{ group: "Sharma", vehicle: "Innova", arrDate: "2027-01-09", arrTime: "10:00", arrFrom: "Airport", depDate: "2027-01-11", depTime: "14:00", depTo: "Station" }],
    guests: [{ group: "Sharma", side: "Bride's", room: "204" }, { group: "Verma", side: "groom" }],
  };
  it("builds the family's stay card", () => {
    expect(stayOf(ps, "Sharma")).toEqual({
      hotel: "Taj", room: "Deluxe", rooms: 2, in: "2027-01-09", out: "2027-01-11", roomNos: ["204"],
      pickup: { vehicle: "Innova", date: "2027-01-09", time: "10:00", from: "Airport" },
      drop: { date: "2027-01-11", time: "14:00", to: "Station" },
    });
    expect(stayOf(ps, "Nobody")).toBeNull();
    expect(stayOf(null, "Sharma")).toBeNull();
  });
  it("finds the side", () => {
    expect(sideOf(ps, "Sharma")).toBe("bride");
    expect(sideOf(ps, "Verma")).toBe("groom");
    expect(sideOf(ps, "Nobody")).toBe("");
  });
});

describe("page shell", () => {
  it("escapes data so it can't break out of the script tag", () => {
    const html = guestAppHtml({ title: "A & B <3", description: "x" }, { couple: "</script><script>alert(1)</script>" });
    expect(html).not.toContain("</script><script>alert(1)");
    expect(html).toContain("/guest-app/app.js");
  });
  it("message page escapes text", () => {
    const html = guestAppMessageHtml("<b>Hi</b>", "x", "/w/a");
    expect(html).not.toContain("<b>Hi</b>");
  });
});

describe("under development notice", () => {
  it("is on by default and switchable from the admin", () => {
    expect(cleanGuestAppConfig(null).devNotice).toMatch(/Under development/);
    expect(cleanGuestAppConfig({ devOn: true, devText: "Testing, please ignore" }).devNotice).toBe("Testing, please ignore");
    expect(cleanGuestAppConfig({ devOn: false, devText: "x" }).devNotice).toBe("");
  });
  it("shows on the app page and message pages only when on", () => {
    expect(guestAppHtml({ title: "t", description: "d", devNotice: "Under <dev>" }, {})).toContain('<div class="dev" role="status">🚧 Under &lt;dev&gt;</div>');
    expect(guestAppHtml({ title: "t", description: "d" }, {})).not.toContain('class="dev"');
    expect(guestAppMessageHtml("t", "m", undefined, "Testing")).toContain("🚧 Testing");
    expect(guestAppMessageHtml("t", "m")).not.toContain('class="dev"');
  });
});
