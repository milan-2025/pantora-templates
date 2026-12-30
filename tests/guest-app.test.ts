import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import {
  cleanSettings, effectivePlan, featuresOn, makeKey, readKey, letterFor, istTime, cameraOpen,
  bingoBoard, cleanMarks, bingoLines, stayOf, sideOf, DEFAULT_BINGO, DEFAULT_LETTER,
  FREE_SQUARE, SCREEN, badgesOf, cleanQuiz, emptyStats, freeCell, fullCard, guessValue, guessWinners, readStamp, scoreOf, stampCode, swapCandidates, swapWait,
  weddingOver, winLines,
} from "@/lib/guestApp/core";
import { GAME_PACKS, PACK_SQUARES } from "@/lib/guestApp/packs";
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

describe("bingo boards: sizes, free square and swaps", () => {
  it("keeps the old 3×3 boards exactly as they were", () => {
    expect(bingoBoard(DEFAULT_BINGO, "sharma:haldi", 3, false, {})).toEqual(bingoBoard(DEFAULT_BINGO, "sharma:haldi"));
  });
  it("fills 4×4 and 5×5 boards from the packs when the couple's list is short", () => {
    expect(bingoBoard(["Uncle dances"], "x", 4)).toHaveLength(16);
    const five = bingoBoard(["Uncle dances"], "x", 5);
    expect(five).toHaveLength(25);
    expect(new Set(five).size).toBe(25);
  });
  it("puts a free square in the middle of odd boards only", () => {
    expect(freeCell(3, true)).toBe(4);
    expect(freeCell(5, true)).toBe(12);
    expect(freeCell(4, true)).toBe(-1);
    expect(freeCell(3, false)).toBe(-1);
    expect(bingoBoard(DEFAULT_BINGO, "x", 5, true)[12]).toBe(FREE_SQUARE);
  });
  it("a swap changes only that square, to one not on the board, the same way every time", () => {
    const a = bingoBoard(DEFAULT_BINGO, "g:f");
    const b = bingoBoard(DEFAULT_BINGO, "g:f", 3, false, { 2: 1 });
    expect(b.filter((x, i) => x !== a[i])).toHaveLength(1);
    expect(b[2]).not.toBe(a[2]);
    expect(a).not.toContain(b[2]);
    expect(bingoBoard(DEFAULT_BINGO, "g:f", 3, false, { 2: 1 })).toEqual(b);
    const c = bingoBoard(DEFAULT_BINGO, "g:f", 3, false, { 2: 2 });
    expect(c[2]).not.toBe(b[2]);
    expect(new Set(c).size).toBe(9);
  });
  it("never swaps the free square, and ignores junk", () => {
    const a = bingoBoard(DEFAULT_BINGO, "g", 3, true);
    expect(bingoBoard(DEFAULT_BINGO, "g", 3, true, { 4: 3, 99: 1, x: 2 } as never)).toEqual(a);
  });
  it("always has squares to swap in", () => {
    const board = bingoBoard(DEFAULT_BINGO, "g");
    expect(swapCandidates(DEFAULT_BINGO, board).length).toBeGreaterThan(10);
    expect(swapCandidates(DEFAULT_BINGO, board).some((x) => board.includes(x))).toBe(false);
  });
  it("waits the cooldown between swaps", () => {
    const now = 1_000_000_000;
    expect(swapWait(undefined, 5, now)).toBe(0);
    expect(swapWait(now - 60_000, 5, now)).toBe(4 * 60_000);
    expect(swapWait(now - 5 * 60_000, 5, now)).toBe(0);
    expect(swapWait(now - 10_000, 0, now)).toBe(0);
  });
  it("counts lines and full cards on every size", () => {
    expect(winLines(4)).toHaveLength(10);
    expect(winLines(5)).toHaveLength(12);
    expect(bingoLines([0, 1, 2, 3], 4)).toBe(1);
    expect(bingoLines([0, 6, 18, 24], 5, 12)).toBe(1); // a diagonal through the free middle
    expect(bingoLines([0, 4, 8], 3, 4)).toBe(1);
    expect(fullCard([0, 1, 2, 3, 5, 6, 7, 8], 3, 4)).toBe(true);
    expect(fullCard([0, 1, 2, 3, 5, 6, 7], 3, 4)).toBe(false);
  });
  it("sorts marks as numbers on big boards", () => {
    expect(cleanMarks([10, 2, 24, 25], 25)).toEqual([2, 10, 24]);
  });
});

describe("game settings", () => {
  it("defaults: 3×3, 5-minute swaps, songs on, blessings after the wedding", () => {
    const s = cleanSettings({});
    expect(s).toMatchObject({ bingoSize: 3, bingoFree: false, swapMins: 5, songs: true, joota: false, blessings: "after", recap: false, quiz: [], hunt: [] });
  });
  it("cleans games the couple typed", () => {
    const s = cleanSettings({ bingoSize: 7, swapMins: 0, bingoFn: { haldi: ["A", "A", ""], x: [] }, prompts: { haldi: "Best dance" }, hunt: ["Mehndi corner", ""], blessings: "now" });
    expect(s.bingoSize).toBe(3);
    expect(s.swapMins).toBe(0);
    expect(s.bingoFn).toEqual({ haldi: ["A"] });
    expect(s.prompts).toEqual({ haldi: "Best dance" });
    expect(s.hunt).toEqual(["Mehndi corner"]);
    expect(s.blessings).toBe("now");
    expect(cleanSettings({ swapMins: 500 }).swapMins).toBe(5);
  });
  it("keeps quiz questions with at least two answers and a right one", () => {
    expect(cleanQuiz([{ q: "Where?", o: ["Goa", "Delhi"], a: 1 }, { q: "Solo", o: ["x"] }, { q: "", o: ["a", "b"] }, { q: "Bad index", o: ["a", "b"], a: 9 }])).toEqual([
      { q: "Where?", o: ["Goa", "Delhi"], a: 1 },
      { q: "Bad index", o: ["a", "b"], a: 0 },
    ]);
  });
});

describe("points, badges and predictions", () => {
  it("adds up points, counting a blessing once and songs up to 3", () => {
    const s = { ...emptyStats(), marks: 4, lines: 1, quiz: 2, photos: 3, blessed: 2, songs: 5 };
    expect(scoreOf(s)).toBe(4 + 5 + 6 + 3 + 2 + 3);
  });
  it("gives badges, best first", () => {
    const b = badgesOf({ ...emptyStats(), lines: 1, full: 1, photos: 6, quiz: 4 }, { quiz: 5, hunt: 0 });
    expect(b.map((x) => x.id)).toEqual(["full", "expert", "paparazzi", "bingo"]);
    expect(badgesOf(emptyStats(), { quiz: 0, hunt: 0 })).toEqual([]);
  });
  it("reads guesses as numbers or times", () => {
    expect(guessValue("7:45 pm")).toBe(19 * 60 + 45);
    expect(guessValue("12:10 am")).toBe(10);
    expect(guessValue("9pm")).toBe(21 * 60);
    expect(guessValue("1,200")).toBe(1200);
    expect(guessValue("soon")).toBeNaN();
    expect(guessValue("")).toBeNaN();
  });
  it("the closest guesses win, ties included", () => {
    expect(guessWinners([{ by: "a", v: 10 }, { by: "b", v: 14 }, { by: "c", v: 6 }], 10)).toEqual(["a"]);
    expect(guessWinners([{ by: "b", v: 14 }, { by: "c", v: 6 }], 10)).toEqual(["b", "c"]);
    expect(guessWinners([], 10)).toEqual([]);
  });
});

describe("scavenger hunt, venue screen and recap", () => {
  it("stamp codes only open their own app's stamps", () => {
    const code = stampCode("s3cret", "app1", 2);
    expect(readStamp("s3cret", "app1", code, 3)).toBe(2);
    expect(readStamp("s3cret", "app1", code, 2)).toBe(-1);
    expect(readStamp("s3cret", "app2", code, 3)).toBe(-1);
    expect(readStamp("s3cret", "app1", "2.AAAAAAAA", 3)).toBe(-1);
  });
  it("the screen has its own key", () => {
    expect(readKey("s3cret", "app1", makeKey("s3cret", "app1", SCREEN))).toBe(SCREEN);
    expect(readKey("s3cret", "app2", makeKey("s3cret", "app1", SCREEN))).toBeNull();
  });
  it("the wedding is over 6 hours after the last function starts", () => {
    const last = new Date("2027-01-10T13:00:00Z").getTime(); // 18:30 India time
    expect(weddingOver(["2027-01-09T10:00", "2027-01-10T18:30"], last + 5 * 3600_000)).toBe(false);
    expect(weddingOver(["2027-01-09T10:00", "2027-01-10T18:30"], last + 7 * 3600_000)).toBe(true);
    expect(weddingOver([], Date.now())).toBe(false);
  });
  it("every pack has enough squares for a full board", () => {
    for (const p of GAME_PACKS) expect(p.bingo.length).toBeGreaterThanOrEqual(9);
    expect(PACK_SQUARES.length).toBeGreaterThan(40);
  });
});

describe("the countdown on the guest's home page", () => {
  // The page's own code (public/guest-app/app.js), run for a family invited to a roka in November and the wedding in February.
  const js = readFileSync("public/guest-app/app.js", "utf8");
  const from = js.indexOf("function countdown()"), body = js.slice(from, js.indexOf("\n  }\n", from) + 4);
  const line = (name: string) => new RegExp(`^  function ${name}\\(.*$`, "m").exec(js)![0];
  const at = (now: string, events: { d: string; n?: string }[], date = "2027-02-14T20:00") =>
    new Function("D", "Date", "esc", "t", `${line("parts")}\n${line("istMs")}\n${body}\nreturn countdown();`)(
      { events, date }, { now: () => new Date(now).getTime(), UTC: Date.UTC }, String, String,
    ) as string;
  const events = [{ d: "2026-11-15T11:00", n: "Roka" }, { d: "2027-02-14T20:00", n: "Wedding" }];

  it("counts to the next function once an earlier one is over", () => {
    expect(at("2026-11-13T05:30:00Z", events)).toContain("<b>2</b><span>days to go");
    expect(at("2026-12-30T14:30:00Z", events)).toContain("<b>46</b><span>days to go");
  });
  it("names the function when it isn't on the wedding date shown above", () => {
    expect(at("2026-11-13T05:30:00Z", events)).toContain("Next up: Roka");
    expect(at("2026-12-30T14:30:00Z", events)).not.toContain("Next up");
  });
  it("says today only on a function's own day in India, and nothing after the last one", () => {
    expect(at("2026-11-15T12:00:00Z", events)).toContain("Today is the day!");
    expect(at("2026-11-15T19:00:00Z", events)).toContain("days to go"); // already 16 November in India
    expect(at("2027-02-20T12:00:00Z", events)).toBe("");
  });
  it("uses the wedding date when the family has no dated function", () => {
    expect(at("2027-02-12T14:30:00Z", [])).toContain("<b>2</b><span>days to go");
  });
});
