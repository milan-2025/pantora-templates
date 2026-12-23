import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { cleanState, coupleNames } from "@/lib/invites";
import { OCCASION_IDS, inviteTitle, isOccasion, occasion } from "@/lib/shaadi/occasions";
import { BESPOKE_THEMES } from "@/lib/shaadi/themes";
import { STUDIO_HTML } from "@/lib/shaadi/studioHtml";

const LANGS = ["hi", "gu", "mr", "ta", "te", "bn", "pa", "kn", "ml"];

/** The editor's own functions for the invite's words, run on their own. */
function studio(S: Record<string, unknown>) {
  const from = STUDIO_HTML.indexOf("var T={en:"), to = STUDIO_HTML.indexOf("var S={lang:");
  const occ = STUDIO_HTML.slice(STUDIO_HTML.indexOf("var OCC="), STUDIO_HTML.indexOf("var S0=JSON"));
  const langs = [...STUDIO_HTML.matchAll(/^T\.(?:gu|mr|ta|te|bn|pa|kn|ml)=\{.*$/gm)].map((m) => m[0]).join("\n");
  return new Function("S", `${STUDIO_HTML.slice(from, to)}\n${langs}\nfunction seg(s){return Array.from(s)}function cap(s){return s}\n${occ}\nreturn {TT:TT(),NM:NM(),INI:INI(),HTAG:HTAG(),OTTL:OTTL(),OCC:OCC}`)(S);
}

describe("invites for other functions", () => {
  it("builds the same list into the editor that the server uses", () => {
    expect(Object.keys(studio({ lang: "en", b: "A", g: "B" }).OCC)).toEqual(OCCASION_IDS);
  });
  it("keeps the function only when we know it, and leaves weddings as they were", () => {
    expect(cleanState({ b: "Priya", occ: "babyshower" })?.occ).toBe("babyshower");
    for (const occ of ["constructor", "", 3, "wedding"]) expect(cleanState({ b: "A", occ })).not.toHaveProperty("occ");
    expect(isOccasion("toString")).toBe(false);
    const st = { lang: "en", b: "Aanya", g: "Rohan" };
    expect(inviteTitle(st)).toBe("Aanya & Rohan are getting married");
    expect(studio(st)).toMatchObject({ NM: "Aanya & Rohan", INI: "AR", HTAG: "#AanyaWedsRohan", OTTL: inviteTitle(st), TT: { and: "weds" } });
  });
  it("copes with one name", () => {
    expect(coupleNames({ b: " Priya ", g: "" })).toBe("Priya");
    expect(inviteTitle({ b: "Priya", g: "", occ: "babyshower" })).toBe("Priya: Baby Shower Invitation");
    expect(studio({ lang: "en", b: "The Desai Family", g: "", occ: "housewarming" })).toMatchObject({ NM: "The Desai Family", INI: "D", HTAG: "" });
  });
  it("never mentions a wedding, bride or groom in another function's words, in any language", () => {
    const wedding = /wedding|weds|bride|groom|विवाह स|वर-वधू|वधू-वर|લગ્ન સ|વર-વધૂ|திருமண விழா|மணமக்க|వివాహ|వధూవర|বিবাহ অ|বর-কনে|ਵਿਆਹ ਸ|ਵਰ-ਵਧੂ|ವಿವಾಹ ಸ|ವಧೂವರ|വിവാഹ ച|വധൂവര/i;
    for (const id of OCCASION_IDS) for (const lang of ["en", ...LANGS]) {
      const { TT, OTTL } = studio({ lang, b: "A", g: "B", occ: id });
      if (id !== "anniversary") for (const k of ["inv", "ms", "wi", "sv", "and"]) expect(TT[k], `${id} ${lang} ${k}`).not.toMatch(wedding);
      if (lang !== "en") { expect(TT.inv).toContain(occasion(id).n[lang as "hi"]); expect(TT.inv).not.toContain("{f}"); }
      expect(OTTL).toBe(inviteTitle({ b: "A", g: "B", occ: id }));
    }
  });
  it("leaves out the themes that are written as a wedding page of their own", () => {
    const list = JSON.parse(/var OCNO=(\[[^\]]*\])/.exec(STUDIO_HTML)![1]);
    expect(list.sort()).toEqual(Object.keys(BESPOKE_THEMES).sort());
  });
  it("has a sample, a cover picture and a landing page link for every function", () => {
    const page = readFileSync("app/(frontend)/function-invites/page.tsx", "utf8");
    for (const id of OCCASION_IDS) {
      const o = occasion(id);
      expect(o.s.b && o.s.ev[0].n && o.s.story).toBeTruthy();
      if (o.who === "one") expect(o.s.g).toBe("");
      expect(page).toContain(`id: "${id}"`);
      expect(readFileSync(`public/shaadi/occasions/${id}.webp`).length).toBeGreaterThan(5000);
    }
  });
});
