import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString } from "pdf-lib";
import { CARD_IDS, THEMES, THEME_IDS, artOf, cardFor, cleanEventPdf, cleanPdf, eventKey, familyPages, invitedTo, layoutPage, nothingTicked, ordinal, pagesOf, picturesOf, withTheme, wordsOf, wrap, type Measure, type PdfEvent } from "@/lib/pdfInvite/design";
import { FAITHS, FAITH_IDS, PLAIN_EVENTS, PLAIN_WORDS } from "@/lib/pdfInvite/faiths";
import { fileNameFor, keepPdf, mergeEdit } from "@/lib/pdfInvite/edit";
import { calendarEvent, directionsUrl, googleCalendarUrl, icsFor, linksFor, wantsIcs, zonedTime } from "@/lib/pdfInvite/links";
import { renderPdf } from "@/lib/pdfInvite/render";
import { sampleInvite } from "@/lib/pdfInvite/sample";
import { guestPdf, makePdf } from "@/lib/pdfInvite/server";
import { cleanState, publicView } from "@/lib/invites";
import { parseEditLink } from "@/lib/invitePlanner";

const SITE = "https://example.com";
const EV: PdfEvent[] = [
  { n: "Mehendi", d: "2026-09-18T13:00", v: "12 Maple Lane,\nRosewood", pk: "f1" },
  { n: "Haldi & Chooda", d: "2026-09-20T10:30", v: "12 Maple Lane", pk: "f2" },
  { n: "Anand Karaj", d: "2026-09-21T09:30", v: "Gurdwara Sahib :\n1 Lake Road", x: "Dress Code: Traditional", pk: "f3" },
  { n: "Hindu Ceremony", d: "2026-09-21T15:00", v: "The Glasshouse", pk: "f4" },
  { n: "Reception", d: "2026-09-23T18:00", v: "Grand Hall (North)", pk: "f5" },
];
const cfg = cleanPdf({ tz: "America/Toronto" });
const m: Measure = (t, _f, s) => t.length * s * 0.5;

/** Every link on every page of a PDF. */
async function linksIn(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((p) => (p.node.lookupMaybe(PDFName.of("Annots"), PDFArray)?.asArray() ?? []).map((r) => {
    const a = doc.context.lookup(r, PDFDict);
    return a.lookup(PDFName.of("A"), PDFDict).lookup(PDFName.of("URI"), PDFString).decodeText();
  }));
}

describe("which card an event gets", () => {
  it("goes by the event's name", () => {
    expect(["Mehndi", "Mehendi Night", "Haldi & Chooda", "Anand Karaj", "Hindu Ceremony", "Pheras", "Reception", "Sangeet"].map(cardFor)).toEqual(["mehendi", "mehendi", "haldi", "ceremony", "ceremony", "ceremony", "reception", "sangeet"]);
  });
  it("knows the other functions, and the names each faith uses", () => {
    const want = {
      engagement: ["Engagement", "Ring Ceremony", "Roka", "Kurmai (Ring Ceremony)", "Mangni"], sangeet: ["Sangeet & Jaggo", "Dholki", "Garba Night"], prayer: ["Ganesh Puja", "Akhand Path", "Milad"],
      welcome: ["Welcome Dinner", "Farewell Brunch", "Rukhsati"], haldi: ["Maiyan", "Mayoun", "Roce"], reception: ["Walima", "Cocktail Night", "Wedding Reception"], ceremony: ["Nikah", "Holy Matrimony", "Shubh Vivah"],
    };
    for (const [card, names] of Object.entries(want)) for (const n of names) expect(cardFor(n), n).toBe(card);
  });
  it("gives every added event a page of its own", () => {
    for (const names of [PLAIN_EVENTS, ...FAITH_IDS.map((f) => FAITHS[f].events)]) {
      const p = pagesOf(names.map((n) => ({ n })), { ...cfg, cover: { ...cfg.cover, on: false } });
      expect(p.map((x) => x.events[0].n)).toEqual(names);
      expect(new Set(p.map((x) => x.card)).size).toBeGreaterThanOrEqual(5);
    }
  });
  it("makes a cover, then a page per event; two ceremonies on one day share a card", () => {
    const p = pagesOf([...EV].reverse(), cfg);
    expect(p.map((x) => [x.card, x.events.map((e) => e.n)])).toEqual([
      ["cover", []], ["mehendi", ["Mehendi"]], ["haldi", ["Haldi & Chooda"]], ["ceremony", ["Anand Karaj", "Hindu Ceremony"]], ["reception", ["Reception"]],
    ]);
  });
  it("lets the couple split, join, swap and leave out cards", () => {
    const ev = EV.map((e) => ({ ...e }));
    ev[3].pdf = { join: false, card: "reception" };
    ev[1].pdf = { off: true };
    ev[4].pdf = { join: true };
    expect(pagesOf(ev, { ...cfg, cover: { ...cfg.cover, on: false } }).map((x) => [x.card, x.events.length])).toEqual([["mehendi", 1], ["ceremony", 1], ["reception", 2]]);
  });
});

describe("the layout", () => {
  const links = linksFor(SITE, "a-b");
  it("has all buttons, and leaves out the ones switched off", () => {
    const page = pagesOf(EV, cfg)[1];
    const labels = (c: typeof cfg) => layoutPage({ page, cfg: c, names: { b: "A", g: "B" }, links }, m).flatMap((p) => (p.t === "link" ? [p.label] : []));
    expect(labels(cfg)).toEqual(expect.arrayContaining(["Directions", "Add to calendar", "Tap to RSVP"]));
    expect(labels({ ...cfg, dir: false, cal: false, rsvp: false })).toEqual([]);
  });
  it("keeps very long text on the card", () => {
    const long: PdfEvent = { n: "Sangeet, Cocktail and Ring Ceremony Night with Family", d: "2026-09-20T19:00", v: "A very long venue name ".repeat(10), x: "Dress code words ".repeat(20) };
    for (const card of ["mehendi", "haldi", "ceremony", "reception"] as const) {
      const ys = layoutPage({ page: { card, events: [long] }, cfg, names: { b: "A", g: "B" }, links }, m).flatMap((p) => (p.t === "text" ? [p.y] : []));
      expect(Math.min(...ys)).toBeGreaterThan(80);
      expect(Math.max(...ys)).toBeLessThan(600);
    }
  });
  it("wraps evenly and never loses a word", () => {
    const t = "Dress Code: Colourful Punjabi attire in shades of green, pink and purple";
    const lines = wrap(t, 40, (s) => s.length);
    expect(lines).toHaveLength(2);
    expect(lines.join(" ")).toBe(t);
  });
  it("writes st, nd, rd and th", () => { expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 30].map((d) => d + ordinal(d))).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "30th"]); });
});

describe("the PDF file", () => {
  it("has working links for directions, calendar and RSVP on every event page, and no maker's mark", async () => {
    const bytes = await renderPdf({ pages: pagesOf(EV, cfg), cfg, names: { b: "Ananya", g: "Kabir" }, links: linksFor(SITE, "a-k", "sharma-family"), title: "Ananya & Kabir · Wedding invitation" });
    const per = await linksIn(bytes);
    expect(per).toHaveLength(5);
    expect(per[0]).toEqual([`${SITE}/rsvp/a-k/sharma-family`]);
    for (const l of per.slice(1)) {
      expect(l).toContain(`${SITE}/rsvp/a-k/sharma-family`);
      expect(l.some((u) => u.startsWith("https://www.google.com/maps/dir/?api=1&destination="))).toBe(true);
      expect(l.some((u) => u.startsWith(`${SITE}/api/pdf-invites/calendar?i=a-k&g=sharma-family&e=f`))).toBe(true);
    }
    expect(per[3].filter((u) => u.includes("calendar")).some((u) => u.includes("e=f3"))).toBe(true);
    expect(per[3].filter((u) => u.includes("calendar")).some((u) => u.includes("e=f4"))).toBe(true);
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    expect(`${doc.getProducer() ?? ""}${doc.getCreator() ?? ""}`).toBe("");
    expect(doc.getTitle()).toBe("Ananya & Kabir · Wedding invitation");
  });
  it("copes with Hindi, Punjabi and emoji, and with the linen background", async () => {
    const c = cleanPdf({ scene: true, dogs: true, hi: true });
    const bytes = await renderPdf({ pages: pagesOf([{ n: "मेहंदी की रात 💐", d: "2026-09-18", v: "ਗੁਰਦੁਆਰਾ ਸਾਹਿਬ" }, EV[4]], c), cfg: c, names: { b: "अनन्या", g: "Kabir" }, guest: "Sharma Family", links: linksFor(SITE, "a-k"), title: "x" });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(3);
    expect(doc.getPage(0).getSize()).toEqual({ width: 486, height: 648 });
  });
});

describe("themes", () => {
  const links = linksFor(SITE, "a-k");
  const luminance = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
  const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  it("keeps invites made before themes on the classic look", () => {
    expect(cleanPdf({ dogs: true }).theme).toBe("classic");
    expect(cleanPdf({ theme: "../../secret" }).theme).toBe("classic");
    expect(cleanPdf({ theme: "jaipur" }).theme).toBe("jaipur");
    expect(cleanState({ b: "A", g: "B", ev: [{ n: "Mehendi" }], pdf: { theme: "sindoor" } })!.pdf).toMatchObject({ theme: "sindoor" });
  });
  it("has the dogs only on the classic Reception card", () => {
    expect(artOf("reception", { theme: "classic", dogs: true })).toBe("reception-dogs");
    expect(artOf("reception", { theme: "palace", dogs: true })).toBe("palace/reception");
  });
  it.each(THEME_IDS)("%s has all its pictures and readable text", (theme) => {
    for (const card of ["cover", ...CARD_IDS] as const) {
      const files = [`thumb/${artOf(card, { theme, dogs: false })}.webp`];
      for (const scene of [false, true]) { const { back, art } = picturesOf(card, { theme, dogs: false, scene }); for (const f of [back, art]) if (f) files.push(`${f}.jpg`, `${f}.webp`); }
      for (const f of files) expect(existsSync(`public/pdf-invites/${f}`), f).toBe(true);
    }
    for (const card of ["cover", THEMES[theme].faith ? "ceremony" : "mehendi"]) expect(existsSync(`public/pdf-invites/lp/themes/${theme}-${card}.webp`)).toBe(true);
    if (theme === "classic") return; // its softer gold Haldi title came first, and is large
    const th = THEMES[theme];
    for (const c of [th.cover, ...CARD_IDS.map((id) => th.cards[id])]) {
      expect(contrast(c.small, th.paper)).toBeGreaterThan(4.5);
      expect(contrast(c.ink, th.paper)).toBeGreaterThan(3);
    }
  });
  it.each(THEME_IDS)("%s makes a PDF, and keeps very long text on the card", async (theme) => {
    const long: PdfEvent = { n: "Sangeet, Cocktail and Ring Ceremony Night with Family", d: "2026-09-20T19:00", v: "A very long venue name ".repeat(10), x: "Dress code words ".repeat(20) };
    for (const scene of [false, true]) {
      const c = cleanPdf({ theme, scene });
      for (const card of CARD_IDS) {
        const ys = layoutPage({ page: { card, events: [long] }, cfg: c, names: { b: "A", g: "B" }, links }, m).flatMap((p) => (p.t === "text" ? [p.y] : []));
        expect(Math.min(...ys)).toBeGreaterThan(80);
        expect(Math.max(...ys)).toBeLessThan(600);
      }
      const doc = await PDFDocument.load(await renderPdf({ pages: pagesOf(EV, c), cfg: c, names: { b: "Ananya", g: "Kabir" }, links, title: "x" }));
      expect(doc.getPageCount()).toBe(5);
    }
  });
});

describe("weddings of each faith", () => {
  const links = linksFor(SITE, "a-k");
  it("has two or three themes for each", () => {
    for (const f of FAITH_IDS) { const n = THEME_IDS.filter((t) => THEMES[t].faith === f).length; expect(n, f).toBeGreaterThanOrEqual(2); expect(n, f).toBeLessThanOrEqual(3); }
  });
  it("brings its own words, and keeps the ones the couple wrote", () => {
    const nikah = withTheme(cfg, "noor");
    expect(nikah).toMatchObject({ theme: "noor", cover: FAITHS.muslim.words });
    expect(withTheme(nikah, "chapel").cover).toMatchObject(FAITHS.christian.words);
    expect(withTheme(nikah, "palace").cover).toMatchObject(PLAIN_WORDS);
    const own = withTheme({ ...nikah, cover: { ...nikah.cover, quote: "Our own words", head: "" } }, "ganesha").cover;
    expect(own).toMatchObject({ quote: "Our own words", intro: wordsOf("ganesha").intro });
    expect(withTheme({ ...nikah, cover: { ...nikah.cover, head: "" } }, "zellige").cover.head).toBe("");
  });
  it("draws the symbol on the cover, and leaves it out when switched off", () => {
    const shapes = (theme: "noor" | "palace", mark: boolean) => { const c = withTheme(cfg, theme); return layoutPage({ page: { card: "cover", events: [] }, cfg: { ...c, cover: { ...c.cover, mark } }, names: { b: "A", g: "B" }, links }, m).filter((p) => p.t === "path").length; };
    expect(shapes("noor", true)).toBe(shapes("noor", false) + 1);
    expect(shapes("palace", true)).toBe(shapes("palace", false));
  });
  it.each(FAITH_IDS)("makes the %s example into a PDF", async (f) => {
    const theme = THEME_IDS.find((t) => THEMES[t].faith === f)!, st = sampleInvite(new Date("2026-12-22"), f), c = cleanPdf({ ...st.pdf, theme });
    expect(c.cover).toMatchObject(FAITHS[f].words);
    const pages = pagesOf(st.ev, c), doc = await PDFDocument.load(await renderPdf({ pages, cfg: c, names: st, links, title: "x" }));
    expect(doc.getPageCount()).toBe(pages.length);
  });
});

describe("directions and calendar", () => {
  it("prefers the couple's own Google Maps link, and ignores other sites", () => {
    expect(directionsUrl({ mp: "https://maps.app.goo.gl/abc", v: "X" })).toBe("https://maps.app.goo.gl/abc");
    expect(directionsUrl({ mp: "https://evil.example/maps", v: "Hall :\n1 Road,\nTown" })).toBe("https://www.google.com/maps/dir/?api=1&destination=Hall%2C%201%20Road%2C%20Town");
    expect(directionsUrl({ v: "" })).toBe("");
  });
  it("uses the wedding's own clock, summer and winter", () => {
    expect(zonedTime("2026-09-21T09:30", "America/Toronto")?.toISOString()).toBe("2026-09-21T13:30:00.000Z");
    expect(zonedTime("2026-12-21T09:30", "America/Toronto")?.toISOString()).toBe("2026-12-21T14:30:00.000Z");
    expect(zonedTime("2026-09-21T09:30", "Asia/Kolkata")?.toISOString()).toBe("2026-09-21T04:00:00.000Z");
  });
  it("makes a Google Calendar link and a valid calendar file", () => {
    const c = calendarEvent(EV[2], { couple: "Ananya & Kabir", tz: "America/Toronto", slug: "a-k", url: `${SITE}/rsvp/a-k` })!;
    expect(googleCalendarUrl(c)).toContain("dates=20260921T133000Z/20260921T163000Z");
    const ics = icsFor([c], new Date("2026-01-01T00:00:00Z"));
    expect(ics).toContain("DTSTART:20260921T133000Z\r\n");
    expect(ics).toContain("LOCATION:Gurdwara Sahib\\, 1 Lake Road\r\n");
    for (const l of ics.split("\r\n")) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    const day = calendarEvent({ n: "Pooja", d: "2026-09-30" }, { couple: "A & B", tz: "Asia/Kolkata", slug: "s", url: "" })!;
    expect([day.allDay, day.start, day.end]).toEqual([true, "20260930", "20261001"]);
  });
  it("gives Apple devices the file and everyone else Google Calendar", () => {
    expect(wantsIcs("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe(true);
    expect(wantsIcs("Mozilla/5.0 (Linux; Android 15; Pixel 9)")).toBe(false);
  });
});

describe("each family's PDF", () => {
  const state = { b: "Ananya", g: "Kabir", ev: EV, gu: [{ n: "Sharma Family", p: "", g: "", k: "Sharma", e: ["f1", "f5"], en: ["mehendi", "reception"] }, { n: "Rao Family", p: "", g: "", k: "Rao", e: [], en: [] }], pdf: { hi: true } };
  const invite = (plan: string) => ({ id: 1, slug: "a-k", paymentStatus: "paid", plan, state, published: state }) as never;
  it("has only the events they are invited to", () => {
    expect(guestPdf(invite("premium"), "sharma-family").events.map((e) => e.n)).toEqual(["Mehendi", "Reception"]);
    expect(guestPdf(invite("premium"), "rao-family").events).toEqual([]);
    expect(guestPdf(invite("premium")).events).toHaveLength(5);
  });
  it("isn't made for a family with no event in it, rather than a lone cover page", async () => {
    expect(await makePdf(guestPdf(invite("premium"), "rao-family"))).toBeNull();
    expect(familyPages([{ ...EV[0], pdf: { off: true } }], cfg)).toEqual([]);
    expect(familyPages([EV[0]], cfg)).toHaveLength(2);
    expect((await PDFDocument.load((await makePdf(guestPdf(invite("premium"), "sharma-family")))!.bytes)).getPageCount()).toBe(3);
  });
  it("tells a family with nothing ticked (every event) from one invited to nothing", () => {
    expect(nothingTicked({})).toBe(true);
    expect(nothingTicked({ e: [] })).toBe(false);
    expect(nothingTicked({ e: ["f1"] })).toBe(false);
    expect(EV.every((e) => invitedTo(e, { g: "" }))).toBe(true);
  });
  it("needs a plan with personal links; otherwise it is the general PDF", () => {
    const p = guestPdf(invite("basic"), "sharma-family");
    expect([p.guest, p.guestSlug, p.events.length]).toEqual([null, null, 5]);
  });
  it("ticks by name when there is no planner", () => {
    expect(invitedTo({ n: "Mehendi" }, { g: "", e: ["-"], en: ["mehendi"] })).toBe(true);
    expect(invitedTo({ n: "Reception" }, { g: "", e: ["-"], en: ["mehendi"] })).toBe(false);
  });
  it("never shows PDF settings (such as hidden cards) on the public invite", () => {
    const v = publicView({ ...state, ev: [{ ...EV[0], pdf: { off: true } }] } as never).state;
    expect(JSON.stringify(v)).not.toContain('"pdf"');
  });
});

describe("saving", () => {
  const saved = { b: "Ananya", g: "Kabir", fam: "kept", gu: [{ n: "Rao", p: "9", g: "", e: ["-"], en: ["haldi"] }], ev: [{ n: "Haldi", d: "2026-09-20T10:00", v: "Home", a: ["g1"] }] };
  it("changes only what the maker edits", () => {
    const out = mergeEdit(saved, { b: "Anu", ev: [{ ...saved.ev[0], n: "Haldi & Chooda" }], pdf: { dogs: true }, ren: [["Haldi", "Haldi & Chooda"]], gu: [] } as never, false);
    expect(out).toMatchObject({ b: "Anu", g: "Kabir", fam: "kept", pdf: { dogs: true }, ev: [{ n: "Haldi & Chooda", a: ["g1"] }] });
    expect(out.gu).toEqual([{ n: "Rao", p: "9", g: "", e: ["-"], en: ["haldi & chooda"] }]);
  });
  it("leaves names, dates and functions to a connected planner", () => {
    const st = { b: "A", g: "B", ev: [{ ...EV[0], d: "2026-09-19T13:00" }, EV[1]] };
    const out = mergeEdit(st, { b: "X", ev: [{ ...EV[0], n: "Hacked", pdf: { sub: "Lunch" }, x: "Green" }, { ...EV[4] }, { n: "Brunch", d: "2026-09-24T11:00" }] }, true);
    expect(out.b).toBe("A");
    expect(out.ev).toEqual([{ ...EV[0], d: "2026-09-19T13:00", x: "Green", pdf: { sub: "Lunch" } }, { n: "Brunch", d: "2026-09-24T11:00" }, EV[1]]);
  });
  it("isn't undone by the invite website's editor saving an older copy", () => {
    const now = { pdf: { dogs: true }, ev: [{ n: "Mehendi", pk: "f1", pdf: { card: "haldi" } }, { n: "Brunch" }] };
    const out = keepPdf(now, { pdf: { dogs: false }, ev: [{ n: "Mehendi", pk: "f1" }, { n: "Brunch", pdf: { off: true } }] });
    expect(out).toEqual({ pdf: { dogs: true }, ev: [{ n: "Mehendi", pk: "f1", pdf: { card: "haldi" } }, { n: "Brunch" }] });
  });
  it("cleans settings, and keeps them through cleanState", () => {
    expect(cleanEventPdf({ card: "nope", t: "x".repeat(500), off: "yes" })).toEqual({ t: "x".repeat(120) });
    expect(cleanPdf({ tz: "Mars/Base", by: 5 }).tz).toBe("Asia/Kolkata");
    const st = cleanState({ b: "A", g: "B", ev: [{ n: "Mehendi", pdf: { card: "haldi", bad: 1 } }], pdf: { dogs: true, junk: 1 } })!;
    expect(st.pdf).toEqual(cleanPdf({ dogs: true }));
    expect((st.ev as PdfEvent[])[0].pdf).toEqual({ card: "haldi" });
  });
  it("names files and events safely", () => {
    expect(fileNameFor("A/B & C", "Rao: Family")).toBe("A B & C - Rao Family.pdf");
    expect(eventKey({ n: "Haldi & Chooda" })).toBe("haldi-chooda");
    expect(parseEditLink("https://x.com/pdf-invites/edit/a-k#k=abc123")).toEqual({ slug: "a-k", token: "abc123" });
  });
});
