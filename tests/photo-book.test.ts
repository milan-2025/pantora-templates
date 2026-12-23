import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakePayload } from "./plannerFakePayload";
vi.mock("server-only", () => ({}));
const mails: { subject: string }[] = [];
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: async (m: { subject: string }) => { mails.push(m); return { sent: true }; } }));
import { bookUnlocked, cleanBook } from "@/lib/photos/book";
import { orderBase, mergePlans } from "@/lib/photos/core";
import { manageView, markPhotosPaid, quote, saveBook } from "@/lib/photos/server";
import { manageHtml } from "@/lib/photos/pages/manage";

const PB = new Function(readFileSync("public/photos/book.js", "utf8") + ";return PhotoBook")() as any;
const albums = [{ id: "haldi", name: "Haldi" }, { id: "wed", name: "Wedding" }, { id: "empty", name: "Empty" }];
const items = Array.from({ length: 140 }, (_, i) => ({ i: "p" + i, k: "photo", s: i === 7 ? "hidden" : "ready", a: i < 20 ? "haldi" : "wed", w: i % 3 ? 2560 : 1707, h: i % 3 ? 1707 : 2560 }));
const book = (o = {}) => PB.auto({ size: "sq12", style: "ivory", pages: 30, albums, items, names: "Aanya & Rohan", cover: "p40", ...o });

describe("photo book pages", () => {
  it("makes an even number of pages near the length asked for, on every size", () => {
    for (const size of ["sq12", "sq8", "a4"]) for (const pages of [20, 30, 40, 60]) {
      const b = book({ size, pages });
      expect(b.pages.length % 2).toBe(0);
      expect(Math.abs(b.pages.length - pages)).toBeLessThanOrEqual(8);
      expect([b.pages[0].t, b.pages.at(-1).t]).toEqual(["cover", "end"]);
    }
  });
  it("uses each photo once, from every album that has photos, and never a hidden one", () => {
    const b = book(), used = b.pages.flatMap((p: any) => p.p.map((q: any) => q[0]));
    expect(new Set(used).size).toBe(used.length);
    expect(used).not.toContain("p7");
    expect(b.pages[0].p[0][0]).toBe("p40");
    expect(b.pages.filter((p: any) => p.t === "chapter").map((p: any) => p.c)).toEqual(["Haldi", "Wedding"]);
    expect(used.filter((i: string) => +i.slice(1) < 20).length).toBeGreaterThan(8);
  });
  it("copes with a handful of photos in one album", () => {
    for (const n of [6, 7, 11]) { const b = book({ items: items.slice(20, 20 + n), cover: "" }); expect(b.pages.length % 2).toBe(0); expect(b.pages.flatMap((p: any) => p.p).length).toBe(n); }
  });
  it("has a place on the page for every photo a layout takes, inside the paper with its bleed", () => {
    for (const [n, list] of Object.entries(PB.FOR) as [string, string[]][]) for (const l of list) for (const S of Object.values(PB.SIZES) as any[]) for (const cap of [false, true]) {
      const sl = PB.slots(l, S, +n, cap);
      expect(sl.length, `${l} with ${n}`).toBe(+n);
      for (const [x, y, w, h] of sl) { expect(x).toBeGreaterThanOrEqual(-PB.BLEED); expect(y).toBeGreaterThanOrEqual(-PB.BLEED); expect(x + w).toBeLessThanOrEqual(S.w + PB.BLEED + 0.01); expect(y + h).toBeLessThanOrEqual(S.h + PB.BLEED + 0.01); expect(Math.min(w, h)).toBeGreaterThan(20); }
      for (let a = 0; a < sl.length; a++) for (let b = a + 1; b < sl.length; b++) expect(sl[a][0] + sl[a][2] <= sl[b][0] + 0.01 || sl[b][0] + sl[b][2] <= sl[a][0] + 0.01 || sl[a][1] + sl[a][3] <= sl[b][1] + 0.01 || sl[b][1] + sl[b][3] <= sl[a][1] + 0.01, `${l} overlaps`).toBe(true);
    }
  });
  it("only warns about photos that would print soft", () => {
    expect(PB.sharpness({ w: 2560, h: 1707 }, [0, 0, 300, 200])).toBeGreaterThan(200);
    expect(PB.sharpness({ w: 900, h: 600 }, [0, 0, 300, 200])).toBeLessThan(130);
    expect(PB.sharpness({ w: 900, h: 600, o: "full.jpg" }, [0, 0, 300, 200])).toBe(999);
  });
  it("writes a PDF whose table points at every object, with trim marks inside the bleed", async () => {
    const jpg = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])]);
    const text = await PB.pdf([{ jpg, w: 10, h: 10 }, { jpg, w: 10, h: 10 }], { W: 310.8, H: 310.8, b: 3, title: "आन्या & Rohan" }).arrayBuffer().then((b: ArrayBuffer) => Buffer.from(b).toString("latin1"));
    const at = [...text.slice(text.indexOf("xref")).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
    expect(at).toHaveLength(9);
    at.forEach((o, i) => expect(text.slice(o, o + 8)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
    expect(text).toContain("/Count 2"); expect(text).toContain("/TrimBox[8.504 8.504");
  });
});

describe("saving and paying", () => {
  const plans = mergePlans(null);
  beforeEach(() => { for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k]; mails.length = 0; });
  it("keeps only what a book may hold", () => {
    expect(cleanBook(null)).toBeNull();
    expect(cleanBook({ pages: [] })).toBeNull();
    const b = cleanBook({ size: "poster", style: "wine", pages: [{ t: "photos", l: "duo", p: [["a1", 2, -1], ["<b>", 0, 0], "x"], c: "  Hello  there " }, { t: "script", l: "duo", p: [] }] });
    expect(b).toEqual({ size: "sq12", style: "wine", pages: [{ t: "photos", l: "duo", p: [["a1", 1, 0]], c: "Hello there" }] });
    expect(cleanBook(book())!.pages).toHaveLength(book().pages.length);
  });
  it("is included with paid Royal, and sold once on any other plan without changing the plan", async () => {
    expect(plans.filter((p) => p.book).map((p) => p.id)).toEqual(["royal"]);
    expect(bookUnlocked({ paymentStatus: "unpaid" }, { book: true })).toBe(false);
    expect(orderBase(plans, 399, { plan: "free", paymentStatus: "unpaid" }, "book", 850).base).toBe(850);
    const g = await fakePayload.create({ collection: "photo-galleries", data: { names: "A & B", slug: "a-b", plan: "basic", paymentStatus: "paid", expiresAt: "2030-01-01T00:00:00.000Z", contactEmail: "a@b.in", orderId: "o1", orderPlan: "book" } }) as any;
    expect((await quote(fakePayload as any, g, "book")).total).toBe(999);
    expect((await manageView(fakePayload as any, g)).book).toMatchObject({ unlocked: false, price: 999, included: ["Royal"] });
    await saveBook(fakePayload as any, g, book());
    expect(await markPhotosPaid(fakePayload as any, "o1", "pay1")).toEqual({ found: true, alreadyPaid: false });
    expect(await markPhotosPaid(fakePayload as any, "o1", "pay1")).toEqual({ found: true, alreadyPaid: true });
    const after = fakePayload.db["photo-galleries"][0];
    expect(after).toMatchObject({ plan: "basic", expiresAt: "2030-01-01T00:00:00.000Z", paymentStatus: "paid" });
    const v = await manageView(fakePayload as any, after);
    expect(v.book.unlocked).toBe(true); expect((v.book.saved as any).pages.length).toBeGreaterThan(20);
    expect(mails.map((m) => m.subject)).toEqual(["Your photo book is ready to download"]);
  });
  it("puts the tab in the dashboard with script that parses", () => {
    const html = manageHtml({ slug: "a-b", names: "A & B" });
    expect(html).toContain('data-tab="book"');
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) expect(() => new Function(m[1])).not.toThrow();
  });
});
