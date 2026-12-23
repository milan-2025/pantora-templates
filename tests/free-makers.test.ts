import { describe, it, expect } from "vitest";
import { DEFAULT_HASHTAG, HASHTAG_STYLES, blend, makeHashtags, tagWord, topPicks } from "../lib/tools/hashtags";
import { DEFAULT_MSG, MSG_KINDS, MSG_LANGS, MSG_TONES, msgDate, msgTime, writeMessage } from "../lib/tools/inviteMessage";
import { cleanBiodata, emptyBiodata, filled, relabel, wrap } from "../lib/tools/biodata";

describe("wedding hashtags", () => {
  it("are single words, unique, and cover every style when all details are given", () => {
    const list = makeHashtags({ a: "riya sharma", b: "Kabir", surname: "de souza", year: "2027", city: "New Delhi" });
    expect(list.length).toBeGreaterThan(30);
    for (const h of list) expect(h.tag).toMatch(/^#[\p{L}\p{M}\p{N}]+$/u);
    expect(new Set(list.map((h) => h.tag.toLowerCase())).size).toBe(list.length);
    for (const s of HASHTAG_STYLES) expect(list.some((h) => h.style === s.key), s.key).toBe(true);
    expect(list.map((h) => h.tag)).toEqual(expect.arrayContaining(["#RiyaWedsKabir", "#TheDeSouzaWedding", "#ShaadiInNewDelhi", "#RiyaWedsKabir2027"]));
  });
  it("needs both names; keeps Hindi names whole; ignores a half-typed year", () => {
    expect(makeHashtags({ ...DEFAULT_HASHTAG, b: " " })).toEqual([]);
    expect(tagWord("रिया शर्मा")).toBe("रिया");
    expect(makeHashtags({ ...DEFAULT_HASHTAG, a: "रिया", b: "कबीर" })[0].tag).toBe("#रियाWedsकबीर");
    expect(makeHashtags({ ...DEFAULT_HASHTAG, year: "20" }).some((h) => /20/.test(h.tag))).toBe(false);
  });
  it("blends are new words, never one of the names", () => {
    expect(blend("Riya", "Kabir")).toBe("Ribir");
    for (const [a, b] of [["Riya", "Kabir"], ["Ananya", "Arjun"], ["Simran", "Harpreet"], ["Om", "Isha"], ["Priya", "Priya"]]) {
      const x = blend(a, b);
      expect([a.toLowerCase(), b.toLowerCase()]).not.toContain(x.toLowerCase());
    }
    expect(topPicks(makeHashtags(DEFAULT_HASHTAG))).toHaveLength(3);
  });
});

describe("invitation messages", () => {
  it("every function, language and tone gives a complete message with nothing left to fill in", () => {
    for (const k of MSG_KINDS) for (const l of MSG_LANGS) for (const t of MSG_TONES) {
      const m = writeMessage({ ...DEFAULT_MSG, kind: k.key, lang: l.key, tone: t.key });
      expect(m, `${k.key} ${l.key} ${t.key}`).not.toMatch(/[{}]|undefined|\n{3}/);
      if (k.key !== "housewarming") expect(m).toContain("Riya");
    }
  });
  it("writes the date and time in the message's language", () => {
    expect(msgDate("2027-02-14", "en")).toBe("Sunday, 14 February 2027");
    expect(msgDate("2027-02-14", "hi")).toBe("रविवार, 14 फ़रवरी 2027");
    expect(msgDate("2027-02-31", "en")).toBe("");
    expect([msgTime("19:30", "en"), msgTime("00:00", "en"), msgTime("19:30", "hi"), msgTime("09:00", "hi")]).toEqual(["7:30 pm", "12 am", "शाम 7:30 बजे", "सुबह 9 बजे"]);
  });
  it("keeps what people type, dollar signs included, and asks for a reply only when there's no link", () => {
    const m = writeMessage({ ...DEFAULT_MSG, guest: "A$& B", venue: "$1 Lawn", hosts: "The Rao family", tone: "formal" });
    expect(m).toContain("Namaste A$& B");
    expect(m).toContain("📍 $1 Lawn");
    expect(m).toContain("the Rao family".replace("the", "The"));
    expect(m).toMatch(/Please reply/);
    expect(writeMessage({ ...DEFAULT_MSG, link: "https://x.in/i/a" })).not.toMatch(/Please reply/);
  });
});

describe("biodata", () => {
  it("shows only filled lines, and changes only the headings nobody renamed", () => {
    const b = emptyBiodata();
    b.sections[0].fields[0].value = "12 May 1998";
    b.sections[0].fields[1].label = "Birth time (approx)";
    expect(filled(b)).toHaveLength(1);
    const hi = relabel(b, "hi");
    expect(hi.sections[0].fields[0]).toMatchObject({ label: "जन्म तिथि", value: "12 May 1998" });
    expect(hi.sections[0].fields[1].label).toBe("Birth time (approx)");
    expect(relabel(hi, "en")).toEqual(b);
  });
  it("a broken saved copy still opens", () => {
    for (const x of [null, 5, "x", { sections: 3 }, { sections: [{ key: "personal", fields: [null, { label: 4 }] }], design: "nope", lang: "zz" }]) {
      const b = cleanBiodata(x);
      expect(b.sections.map((s) => s.key)).toEqual(["personal", "work", "family", "contact"]);
      expect(b.design).toBe("marigold");
    }
  });
  it("wraps long text and cuts a word that can't fit", () => {
    const m = (s: string) => s.length;
    expect(wrap("one two three", 7, m)).toEqual(["one two", "three"]);
    expect(wrap("abcdefghij", 4, m)).toEqual(["abcd", "efgh", "ij"]);
    expect(wrap("", 4, m)).toEqual([]);
  });
});
