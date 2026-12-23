import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { fakePayload } from "./plannerFakePayload";
import { deleteAt, familiesStaying, idSettings, idType, pdfName, seal, unseal } from "@/lib/guestIds/core";
import { canEditSection, sectionAccess } from "@/lib/planner/core";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));

type Doc = Record<string, any>;
const day = (s: string) => Date.parse(`${s}T00:00:00Z`);
let dir = "", ids: typeof import("@/lib/guestIds/server"), planners: typeof import("@/lib/planner/server"), photo = "", api: Record<"GET" | "POST", (r: Request, c: { params: Promise<Record<string, string>> }) => Promise<Response>>;
const files = () => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith("f.bin"));

beforeAll(async () => {
  dir = mkdtempSync(path.join(tmpdir(), "ids-"));
  process.env.PHOTOS_LOCAL_DIR = dir;
  ids = await import("@/lib/guestIds/server");
  planners = await import("@/lib/planner/server");
  api = await import("@/app/api/planner/planners/[id]/ids/route");
  const buf = await sharp({ create: { width: 600, height: 380, channels: 3, background: "#ccd" } }).jpeg().withExif({ IFD0: { Make: "SecretCam" } }).toBuffer();
  photo = `data:image/jpeg;base64,${buf.toString("base64")}`;
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));
beforeEach(() => { for (const k of Object.keys(fakePayload.db)) delete fakePayload.db[k]; for (const f of readdirSync(dir)) rmSync(path.join(dir, f), { recursive: true }); });

const state = (extra: Doc = {}): Doc => ({
  settings: { bride: "A", groom: "B", date: "2027-02-21" }, functions: [{ id: "f", name: "Reception", date: "2027-02-22" }],
  guests: [{ id: "g1", name: "Raj", group: "Sharma", stay: "Yes", plus: 2, phone: "98" }, { id: "g2", name: "Tiny", group: "Sharma", stay: "Yes", age: "Infant" }, { id: "g3", name: "No", group: "Rao", stay: "Yes", rsvp: "Declined" }, { id: "g4", name: "Local", group: "Jain" }],
  roomAlloc: [{ id: "r", group: "Sharma", hotelType: "Taj - Deluxe", out: "2027-02-24" }], ...extra,
});
const planner = async (extra: Doc = {}) => (await planners.createPlanner(fakePayload, "couple@x.in", state(extra) as never)) as Doc;
const add = (p: Doc, over: Doc = {}, who = { by: "sharma", family: "Sharma" }) => ids.addId(fakePayload, p, { name: "Raj Sharma", type: "passport", image: photo, consent: true, ...over }, who);

describe("guest IDs: the rules", () => {
  it("encrypts: the file opens only with the right planner and record, and not if it was changed", () => {
    const plain = Buffer.from("a photo of a passport"), f = seal("s", "p1", "ref1", plain);
    expect(f.includes(plain)).toBe(false);
    expect(unseal("s", "p1", "ref1", f)?.equals(plain)).toBe(true);
    const bad = Buffer.from(f); bad[bad.length - 1] ^= 1;
    for (const x of [unseal("s", "p2", "ref1", f), unseal("s", "p1", "ref2", f), unseal("t", "p1", "ref1", f), unseal("s", "p1", "ref1", bad), unseal("s", "p1", "ref1", Buffer.alloc(3))]) expect(x).toBeNull();
    expect(seal("s", "p1", "ref1", plain).equals(f)).toBe(false);
  });
  it("deletes some days after the last function or check-out, follows a new date, and never keeps for ever", () => {
    const at = day("2027-01-10");
    expect(deleteAt(state(), at)).toBe(day("2027-02-25") + 7 * 864e5);
    expect(deleteAt(state({ guestIds: { days: 3 } }), at)).toBe(day("2027-02-25") + 3 * 864e5);
    expect(deleteAt({ settings: {} }, at)).toBe(at + 67 * 864e5);
    expect(deleteAt({ settings: { date: "2035-01-01" } }, at)).toBe(at + 400 * 864e5);
    expect(deleteAt(state(), day("2027-03-20"))).toBe(day("2027-03-20") + 7 * 864e5); // added late
  });
  it("lists families staying, with adults and children but not infants or people who said no", () => {
    expect(familiesStaying(state())).toEqual([{ family: "Sharma", people: 3, hotel: "Taj", phone: "98" }]);
  });
  it("is off until the couple turns it on; odd values fall back", () => {
    expect(idSettings(undefined)).toEqual({ on: false, days: 7, note: "" });
    expect(idSettings({ on: "yes", days: 900 })).toMatchObject({ on: false, days: 7 });
    expect([idType("aadhaar"), idType("toString"), idType(3)]).toEqual(["aadhaar", null, null]);
    expect(pdfName("A & B", "Taj / Agra")).toBe("Guest IDs Taj Agra A and B.pdf");
  });
  it("only the owner sees them, until the owner ticks someone", () => {
    const p = { ownerEmail: "o@x.in", collaborators: [{ email: "e@x.in", role: "editor" }, { email: "t@x.in", role: "viewer", ids: "yes" }] };
    expect([canEditSection(p, "o@x.in", "ids"), canEditSection(p, "e@x.in", "ids"), canEditSection(p, "t@x.in", "ids"), canEditSection(p, "support:1", "ids")]).toEqual([true, false, true, false]);
    expect(sectionAccess({ role: "editor" }, "photos")).toBe(true); // the other pages keep their own defaults
  });
});

describe("guest IDs: storing and opening", () => {
  it("keeps an encrypted copy without camera data, and gives the picture back", async () => {
    const p = await planner(), r = await add(p);
    expect(files()).toHaveLength(1);
    const raw = readFileSync(path.join(dir, files()[0]));
    expect(raw.subarray(0, 60).includes(Buffer.from([0xff, 0xd8, 0xff]))).toBe(false);
    const jpg = await ids.idImage(fakePayload, p, r.id);
    expect(jpg.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
    expect(jpg.includes(Buffer.from("SecretCam"))).toBe(false);
    expect(fakePayload.db["guest-ids"][0]).toMatchObject({ family: "Sharma", by: "sharma" });
  });
  it("asks for a name, a type, consent and a real picture", async () => {
    const p = await planner();
    await expect(add(p, { consent: false })).rejects.toThrow(/agree/);
    await expect(add(p, { name: " " })).rejects.toThrow(/name/);
    await expect(add(p, { type: "x" })).rejects.toThrow(/which ID/);
    await expect(add(p, { image: "data:image/svg+xml;base64,PHN2Zz4=" })).rejects.toThrow(/photo/);
    await expect(add(p, { image: "data:image/png;base64,AAAA" })).rejects.toThrow(/couldn't be read/);
    expect(files()).toHaveLength(0);
  });
  it("another planner can't open or delete them, and a guest removes only their own", async () => {
    const p = await planner(), r = await add(p), other = { id: "other" };
    await expect(ids.idImage(fakePayload, other, r.id)).rejects.toThrow(/isn't here/);
    await expect(ids.removeId(fakePayload, other, r.id)).rejects.toThrow(/isn't here/);
    await expect(ids.removeId(fakePayload, p, r.id, "someone-else")).rejects.toThrow(/Only the family/);
    await ids.removeId(fakePayload, p, r.id, "sharma");
    expect([files().length, fakePayload.db["guest-ids"].length]).toEqual([0, 0]);
  });
  it("makes one PDF per hotel: a list, then a page for each ID", async () => {
    const p = await planner();
    await add(p); await add(p, { name: "रिया शर्मा" }); await add(p, { name: "Local" }, { by: "planner", family: "Jain" });
    const { PDFDocument } = await import("pdf-lib");
    const taj = await ids.idsPdf(fakePayload, p, "Taj");
    if (process.env.KEEP_PDF) (await import("node:fs")).writeFileSync(process.env.KEEP_PDF, taj);
    expect((await PDFDocument.load(taj)).getPageCount()).toBe(3);
    expect((await PDFDocument.load(await ids.idsPdf(fakePayload, p, ""))).getPageCount()).toBe(4);
    await expect(ids.idsPdf(fakePayload, p, "Oberoi")).rejects.toThrow(/No IDs for Oberoi/);
  });
  it("the daily job deletes when the time is up, and when the planner is gone", async () => {
    const p = await planner(); await add(p);
    expect(await ids.idsCron(fakePayload, day("2027-02-28"))).toBe(0);
    expect(await ids.idsCron(fakePayload, day("2027-03-05"))).toBe(1);
    expect(files()).toHaveLength(0);
    await add(p); fakePayload.db.planners = [];
    expect(await ids.idsCron(fakePayload, day("2027-01-01"))).toBe(1);
    expect(files()).toHaveLength(0);
  });
});

describe("guest IDs: the planner's address", () => {
  const call = async (p: Doc, email: string, body?: Doc, q = "") => {
    const { makeToken } = await import("@/lib/planner/core");
    const token = makeToken(process.env.PAYLOAD_SECRET || "dev-secret-change-me", email, 1e6);
    return api[body ? "POST" : "GET"](new Request(`http://x/api${q}`, { method: body ? "POST" : "GET", headers: { authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined }), { params: Promise.resolve({ id: String(p.id) }) });
  };
  it("refuses editors, support and admins; serves the couple privately", async () => {
    const p = await planner(); await planners.addCollaborator(fakePayload, p, "editor@x.in", "editor");
    const r = await add(p);
    for (const who of ["editor@x.in", `support:${p.id}`, `admin:${p.id}`]) expect((await call(p, who)).status, who).toBe(403);
    const page = await (await call(p, "couple@x.in")).json();
    expect(page.ids).toMatchObject([{ family: "Sharma", name: "Raj Sharma", label: "Passport", byGuest: true }]);
    expect(JSON.stringify(page)).not.toContain(fakePayload.db["guest-ids"][0].ref);
    const img = await call(p, "couple@x.in", undefined, `?img=${r.id}`);
    expect([img.status, img.headers.get("content-type"), img.headers.get("cache-control")]).toEqual([200, "image/jpeg", "private, no-store"]);
    const fresh = fakePayload.db.planners[0];
    await planners.setCollaboratorAccess(fakePayload, fresh, "editor@x.in", { ids: true });
    expect((await call(p, "editor@x.in")).status).toBe(200);
  });
});
