import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => ({ invite: null as Record<string, unknown> | null }));
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => ({ find: async () => ({ docs: db.invite ? [db.invite] : [] }) }) }));

import { PDFArray, PDFDict, PDFDocument, PDFName, PDFString } from "pdf-lib";
import { previewCode, previewOk, previewState } from "../lib/invites";
import { calendarUrl, pdfUrl } from "../lib/pdfInvite/links";
import { pdfResponse } from "../lib/pdfInvite/response";
import { loadGuestPdf } from "../lib/pdfInvite/server";
import { inviteResponse } from "../lib/shaadi/invitePage";

const draft = {
  b: "Ananya", g: "Kabir", th: "floral", date: "2027-05-15T09:30", gu: [{ n: "Sharma Family", p: "+919800000000", g: "Family" }],
  ev: [{ n: "Mehendi", d: "2027-05-13T13:00", v: "Garden Lane", a: ["Family"] }, { n: "Reception", d: "2027-05-16T18:00", v: "Grand Hall" }],
};
const TOKEN = "a".repeat(32);
const make = (x = {}) => ({ id: 1, slug: "a-k", editToken: TOKEN, paymentStatus: "unpaid", state: draft, ...x });
const code = previewCode({ editToken: TOKEN });
const page = async (path: string) => (await inviteResponse(new Request(`https://x.test${path}`), "a-k")).text();
const paid = { paymentStatus: "paid", plan: "basic", expiresAt: "2099-01-01", published: draft };
beforeEach(() => { db.invite = make(); });

describe("the free preview link", () => {
  it("needs the invite's own code, which does not give away the edit key", () => {
    const i = make() as never;
    expect(code).toMatch(/^[0-9a-f]{16}$/);
    expect(TOKEN).not.toContain(code);
    expect(previewOk(i, code)).toBe(true);
    for (const bad of ["", null, undefined, "0".repeat(16), TOKEN, `${code}0`]) expect(previewOk(i, bad)).toBe(false);
    expect(previewOk(make({ editToken: null }) as never, "")).toBe(false);
  });
  it("ends with payment, also when the plan has run out", () => {
    expect(previewOk(make({ paymentStatus: "paid", expiresAt: "2020-01-01" }) as never, code)).toBe(false);
  });
  it("shows every event of the latest draft", () => {
    expect((previewState({ state: draft, published: { ev: [] } }).ev as { n: string; a?: string[] }[]).map((e) => [e.n, e.a])).toEqual([["Mehendi", undefined], ["Reception", undefined]]);
  });

  it("invite website: watermarked with the code, closed without it, clean once paid", async () => {
    const pv = await page(`/i/a-k?preview=${code}`);
    expect(pv).toContain('<div class="pt-preview">');
    expect(pv).toContain("<title>Preview: Ananya &amp; Kabir</title>");
    expect(pv).toContain('"preview":true');
    expect(pv).toContain("Mehendi");
    expect(pv).not.toContain("9800000000");
    const shut = await page("/i/a-k");
    expect(shut).not.toContain("var PUB0=");
    expect(shut).not.toContain("Garden Lane");
    db.invite = make(paid);
    const live = await page(`/i/a-k?preview=${code}`);
    expect(live).toContain("var PUB0=");
    expect(live).not.toContain('<div class="pt-preview">');
    expect(live).not.toContain('"preview":true');
  });
  it("marks themes that are pages of their own, and does not call them live", async () => {
    db.invite = make({ state: { ...draft, th: "chhatri" } });
    const pv = await page(`/i/a-k?preview=${code}`);
    expect(pv).toContain("window.__INVITE__=");
    expect(pv).toContain('<div class="pt-preview">');
    expect(pv).toContain('"live":false');
  });

  it("PDF: opens with the code, and its RSVP and calendar buttons stay in the preview", async () => {
    const payload = await (await import("@/lib/cms/queries")).getPayloadClient();
    expect(await loadGuestPdf(payload, "a-k", null, null)).toBeNull();
    expect(await loadGuestPdf(payload, "a-k", null, "0".repeat(16))).toBeNull();
    const get = (q: string) => pdfResponse(new Request(`https://x.test/pdf/a-k${q}`), "a-k", null);
    expect((await get("")).status).toBe(302);
    const r = await get(`?preview=${code}`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-disposition")).toContain("Preview");
    const doc = await PDFDocument.load(await r.arrayBuffer());
    expect(doc.getTitle()).toBe("Ananya & Kabir · Preview");
    const urls = doc.getPages().flatMap((p) => (p.node.lookup(PDFName.of("Annots"), PDFArray).asArray()
      .map((a) => ((doc.context.lookup(a, PDFDict).lookup(PDFName.of("A"), PDFDict).lookup(PDFName.of("URI"), PDFString)).asString()))));
    const ours = urls.filter((u) => !u.includes("google.com"));
    expect(ours.length).toBeGreaterThan(3);
    expect(ours.every((u) => u.endsWith(`preview=${code}`))).toBe(true);
    db.invite = make(paid);
    const live = await PDFDocument.load(await (await get(`?preview=${code}`)).arrayBuffer());
    expect(live.getTitle()).toBe("Ananya & Kabir · Wedding invitation");
  });
  it("normal links carry no code", () => {
    expect(pdfUrl("https://x.test", "a-k")).toBe("https://x.test/pdf/a-k");
    expect(calendarUrl("https://x.test", "a-k", null, draft.ev[1])).not.toContain("preview");
  });
});
