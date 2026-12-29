import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async () => ({ sent: true })) }));
import { fakePayload } from "./plannerFakePayload";
import { makeFakeDb } from "./fakeMongo";
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));
import { NextRequest } from "next/server";
import { MAX_CALENDARS, addDays, istDay, parseIcal } from "@/lib/hostbook/core";
import { busyRuns, calendarIcs, isAirbnbUrl, matchLinks, noteRead, ownRuns, sendable, toldSite, type OutLink } from "@/lib/hostbook/calendarOut";

const mongo = makeFakeDb();
Object.defineProperty(fakePayload.db, "connection", { value: { db: mongo }, enumerable: false });
process.env.PAYLOAD_SECRET = "test-secret";
process.env.CRON_SECRET = "cron-secret";
process.env.PAYMENT_PROVIDER = "mock";
process.env.NEXT_PUBLIC_SITE_URL = "https://pandoratemplates.com";

const AIR = "https://www.airbnb.co.in/calendar/ical/111.ics?s=a", BDC = "https://ical.booking.com/v1/export?t=1";
const T = "2027-03-01";

describe("calendar links: what goes out", () => {
  it("sends bookings and HostBook's own blocks, with check-out day free, and nothing about guests or money", () => {
    const b = [
      { start: "2027-03-10", end: "2027-03-13", status: "confirmed", guestName: "Riya Sharma", phone: "98765 43210", payout: 9000, notes: "late arrival" },
      { start: "2027-03-13", end: "2027-03-14", status: "blocked" },
      { start: "2027-03-20", end: "2027-03-22", status: "cancelled" },
      { start: "2027-02-01", end: "2027-03-01", status: "confirmed" },
      { start: "2027-04-01", end: "2027-04-03", status: "confirmed", deleted: true },
    ];
    const runs = busyRuns(b, "", T);
    expect(runs).toEqual([{ start: "2027-03-10", end: "2027-03-14" }]);
    const ics = calendarIcs("abcdefghijklmnopqrstuvwx", runs);
    expect(ics).toContain("DTSTART;VALUE=DATE:20270310\r\nDTEND;VALUE=DATE:20270314\r\n");
    expect(ics).not.toMatch(/Riya|98765|9000|late arrival/);
    expect(ics).not.toContain("abcdefghijkl");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(parseIcal(ics)).toHaveLength(1);
  });

  it("passes on Airbnb's bookings but not its 'Not available' dates, and never sends Booking.com its own closed dates", () => {
    const base = { start: "2027-03-10", end: "2027-03-12", icalUid: "x" };
    expect(sendable({ ...base, status: "confirmed", icalFeed: AIR, icalBlock: false }, "")).toBe(true);
    expect(sendable({ ...base, status: "blocked", icalFeed: AIR, icalBlock: true }, "")).toBe(false);
    expect(sendable({ ...base, status: "blocked", icalFeed: AIR }, "")).toBe(false); // saved before HostBook had links
    expect(sendable({ ...base, status: "confirmed", icalFeed: AIR, icalBlock: true }, "")).toBe(true); // the host made it a booking
    expect(sendable({ ...base, status: "blocked", icalFeed: BDC, icalBlock: true }, "")).toBe(true);
    expect(sendable({ ...base, status: "blocked", icalFeed: BDC, icalBlock: true }, BDC)).toBe(false);
    expect(sendable({ ...base, status: "confirmed", icalFeed: BDC, icalBlock: true }, BDC)).toBe(false);
    expect(isAirbnbUrl("https://www.airbnb.com/calendar/ical/1.ics")).toBe(true);
    expect(isAirbnbUrl("https://example.com/airbnb.ics")).toBe(false);
  });

  it("remembers what a site was told, for a while after it stops", () => {
    const h = 3600e3, t0 = 1e12;
    let k: OutLink = { token: "t", feed: BDC };
    expect(toldSite(k, "2027-03-10", t0)).toBe(false);
    k = { ...k, ...noteRead(k, [{ start: "2027-03-10", end: "2027-03-12" }], t0, T) };
    expect(toldSite(k, "2027-03-10", t0 + h)).toBe(true);
    expect(toldSite(k, "2027-03-12", t0 + h)).toBe(false);
    k = { ...k, ...noteRead(k, [], t0 + 2 * h, T) };
    k = { ...k, ...noteRead(k, [], t0 + 4 * h, T) };
    expect(toldSite(k, "2027-03-10", t0 + 7 * h)).toBe(true);
    expect(toldSite(k, "2027-03-10", t0 + 9 * h)).toBe(false);
    // A link no site has read for two days explains nothing.
    k = { ...k, ...noteRead(k, [{ start: "2027-03-10", end: "2027-03-12" }], t0, T) };
    expect(toldSite(k, "2027-03-10", t0 + 49 * h)).toBe(false);
    expect(ownRuns({ start: "2027-03-10", end: "2027-03-15" }, (d) => d === "2027-03-12")).toEqual([{ start: "2027-03-10", end: "2027-03-12" }, { start: "2027-03-13", end: "2027-03-15" }]);
  });

  it("keeps links already given out, and moves one when the site's calendar address changes", () => {
    let n = 0;
    const tok = () => `t${++n}`;
    const a = matchLinks([], [AIR, BDC], tok);
    expect(a).toEqual([{ token: "t1", feed: "" }, { token: "t2", feed: BDC }]);
    expect(matchLinks(a, [AIR, BDC], tok)).toEqual(a);
    const b = matchLinks(a, [BDC + "9"], tok);
    expect(b[1]).toEqual({ token: "t2", feed: BDC + "9" });
    expect(matchLinks(b, [BDC + "9", "https://www.agoda.com/ical/5"], tok)).toHaveLength(3);
  });
});

/* ---------- the whole circle: pretend booking sites that read our link, and are read by us ---------- */

/** A booking site: its own bookings and blocks, plus whatever closed dates it last read from us. Its calendar shows both, as the real ones can. */
class Site {
  booked: { start: string; end: string; code: string }[] = [];
  blocked: { start: string; end: string }[] = [];
  imported: { start: string; end: string }[] = [];
  link = "";
  constructor(public url: string, public kind: "airbnb" | "booking", public agent = "Calendar-Fetcher/1.0") {}
  async read() {
    const r = await openLink(this.link, { "user-agent": this.agent });
    expect(r.status).toBe(200);
    this.imported = parseIcal(r.text).map(({ start, end }) => ({ start, end }));
  }
  /** Can a guest book this night here? */
  free(day: string) { return ![...this.booked, ...this.blocked, ...this.imported].some((r) => r.start <= day && day < r.end); }
  ics() {
    const ev = (s: string, e: string, uid: string, sum: string, desc = "") => ["BEGIN:VEVENT", `DTSTART;VALUE=DATE:${s.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${e.replace(/-/g, "")}`, `UID:${uid}`, `SUMMARY:${sum}`, ...(desc ? [`DESCRIPTION:${desc}`] : []), "END:VEVENT"].join("\r\n");
    const out: string[] = [];
    if (this.kind === "airbnb") for (const b of this.booked) out.push(ev(b.start, b.end, `${b.code}@airbnb.com`, "Reserved", `Reservation URL: https://www.airbnb.com/hosting/reservations/details/${b.code}`));
    // Everything else that is closed, joined up night by night, so neighbours change each other's ids.
    const closed = [...this.blocked, ...this.imported, ...(this.kind === "booking" ? this.booked : [])];
    const nights = new Set<string>();
    for (const r of closed) for (let d = r.start; d < r.end; d = addDays(d, 1)) if (this.kind === "booking" || !this.booked.some((b) => b.start <= d && d < b.end)) nights.add(d);
    let s = "";
    for (const d of [...nights].sort()) {
      if (!nights.has(addDays(d, -1))) s = d;
      if (!nights.has(addDays(d, 1))) out.push(ev(s, addDays(d, 1), `${s}-${addDays(d, 1)}-${this.url.split(/\W/).pop()}@${this.kind}.com`, this.kind === "airbnb" ? "Airbnb (Not available)" : "CLOSED - Not available"));
    }
    return ["BEGIN:VCALENDAR", "VERSION:2.0", ...out, "END:VCALENDAR"].join("\r\n");
  }
}

let api: any, out: any, token = "", listing = "";
const today = istDay(), day = (n: number) => addDays(today, n);
const realFetch = globalThis.fetch;
let sites: Site[] = [];
const broken = new Map<string, () => Response>();
let ip = 1;

async function call(path: string, body?: unknown, method = body === undefined ? "GET" : "POST") {
  const req = new NextRequest(`http://localhost/api/hostbook/${path}`, { method, body: body === undefined ? undefined : JSON.stringify(body), headers: { "x-forwarded-for": `10.8.${Math.floor(ip / 250)}.${ip++ % 250}`, ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  const res = await api[method](req, { params: Promise.resolve({ path: path.split("/") }) });
  return { status: res.status as number, json: (await res.json()) as any };
}
async function openLink(url: string, headers: Record<string, string> = {}) {
  const res: Response = await out.GET(new NextRequest(url, { headers }), { params: Promise.resolve({ token: url.split("/").pop() }) });
  return { status: res.status, text: await res.text(), headers: res.headers };
}
const save = async (kind: string, data: unknown, id?: string) => { const r = await call("items", { kind, data, id }); expect(r.status).toBe(200); return r.json.item; };
const bookings = async () => ((await call("items")).json.items as any[]).filter((x) => x.kind === "booking" && x.listingId === listing && x.status !== "cancelled").map((x) => ({ id: x.id, start: x.start, end: x.end, status: x.status, guestName: x.guestName ?? "" })).sort((a, b) => a.start.localeCompare(b.start));
let clock = Date.now();
/** `hours` pass: HostBook reads every site each half hour (every 5 minutes for real), and the sites read HostBook every 3. */
let tick = 0;
async function pass(hours: number) {
  for (let i = 0; i < hours * 2; i++) {
    clock += 30 * 60_000; vi.setSystemTime(clock); tick++;
    for (const [n, s] of sites.entries()) if (s.link && tick % 6 === n % 6) await s.read();
    await syncAll();
  }
}
async function syncAll() {
  const { syncAccount } = await import("@/lib/hostbook/server");
  const acct = ((await fakePayload.find({ collection: "hostbook-accounts", where: { ownerEmail: { equals: "cal@example.com" } } } as any)) as any).docs[0];
  return syncAccount(fakePayload as any, acct);
}
/** Same flat, listed twice on Airbnb and once on Booking.com. */
async function setUp(connect = true) {
  const a = new Site(`https://www.airbnb.co.in/calendar/ical/${ip}1.ics?s=a`, "airbnb"), b = new Site(`https://www.airbnb.co.in/calendar/ical/${ip}2.ics?s=b`, "airbnb"), c = new Site(`https://ical.booking.com/v1/export?t=${ip}`, "booking");
  sites = [a, b, c];
  if (listing) await save("listing", { archived: true }, listing);
  listing = (await save("listing", { name: "3BHK", ical: [{ source: "Airbnb", url: a.url }, { source: "Airbnb", url: b.url }, { source: "Booking.com", url: c.url }] })).id;
  const l = (await call("calendar/links", { listingId: listing })).json;
  if (connect) { a.link = b.link = l.all.url; c.link = l.own[0].url; }
  return { a, b, c, l };
}
const stay = (from: number, to: number, code = "HMAAAA1111") => ({ start: day(from), end: day(to), code });

describe("calendar links: HostBook and the booking sites reading each other", () => {
  beforeAll(async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: clock });
    globalThis.fetch = (async (u: any) => { const s = sites.find((x) => x.url === String(u)); const bad = broken.get(String(u)); return bad ? bad() : s ? new Response(s.ics()) : new Response("", { status: 404 }); }) as typeof fetch;
    api = await import("../app/api/hostbook/[...path]/route");
    out = await import("../app/(hostbook)/hostbook/icalendar/[token]/route");
    const s = await call("auth/start", { email: "cal@example.com" });
    token = (await call("auth/verify", { email: "cal@example.com", code: s.json.devCode, signup: true, business: "Cal" })).json.token;
  });
  afterAll(() => { globalThis.fetch = realFetch; vi.useRealTimers(); });
  beforeEach(() => { broken.clear(); });

  it("a link for Airbnb and other sites, and one for Booking.com, that only the owner gets", async () => {
    const { l, c } = await setUp();
    expect(l.all.url).toMatch(/^https:\/\/pandoratemplates\.com\/hostbook\/icalendar\/[\w-]{24}\.ics$/);
    expect(l.own).toHaveLength(1);
    expect(l.own[0]).toMatchObject({ source: "Booking.com", readAt: null });
    const r = await openLink(l.all.url);
    expect(r.headers.get("content-type")).toContain("text/calendar");
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(parseIcal(r.text)).toEqual([]);
    const again = (await call("calendar/links", { listingId: listing })).json;
    expect(again.all.url).toBe(l.all.url);
    expect(again.all.readAt).toBe(clock);
    // Looking at the link in a browser isn't a site reading it.
    await openLink(c.link, { "sec-fetch-dest": "document" });
    expect((await call("calendar/links", { listingId: listing })).json.own[0].readAt).toBeNull();
    // The link's own memory is never sent to the app.
    expect((await call("items")).json.items.some((x: any) => x.links || x.kind === "calout")).toBe(false);
    const keep = token; token = "";
    expect((await call("calendar/links", { listingId: listing })).status).toBe(401);
    token = keep;
    expect((await openLink("https://pandoratemplates.com/hostbook/icalendar/not-a-real-token-at-all.ics")).status).toBe(404);
  });

  it("a booking made in HostBook closes the dates everywhere, stays one booking, and opens them again when cancelled", async () => {
    const { a, b, c } = await setUp();
    const x = await save("booking", { listingId: listing, start: day(10), end: day(13), guestName: "Riya", source: "Direct" });
    await pass(4);
    for (const s of [a, b, c]) { expect(s.free(day(10))).toBe(false); expect(s.free(day(12))).toBe(false); expect(s.free(day(13))).toBe(true); expect(s.free(day(9))).toBe(true); }
    await pass(24);
    expect(await bookings()).toEqual([{ id: x.id, start: day(10), end: day(13), status: "confirmed", guestName: "Riya" }]);
    await save("booking", { status: "cancelled" }, x.id);
    await pass(5);
    for (const s of [a, b, c]) expect(s.free(day(11))).toBe(true);
    await pass(24);
    expect(await bookings()).toEqual([]);
    for (const s of [a, b, c]) expect(s.free(day(11))).toBe(true);
  });

  it("blocked dates go out too, and open when the block is moved or removed", async () => {
    const { a, b, c } = await setUp();
    const x = await save("booking", { listingId: listing, start: day(20), end: day(22), status: "blocked", source: "Direct" });
    await pass(4);
    for (const s of [a, b, c]) expect(s.free(day(20))).toBe(false);
    await save("booking", { start: day(21), end: day(24) }, x.id);
    await pass(4);
    for (const s of [a, b, c]) { expect(s.free(day(20))).toBe(true); expect(s.free(day(23))).toBe(false); }
    await call("items", { id: x.id }, "DELETE");
    await pass(12);
    for (const s of [a, b, c]) expect(s.free(day(22))).toBe(true);
    expect(await bookings()).toEqual([]);
  });

  it("a booking on one Airbnb listing closes its sister listing and Booking.com, and a cancellation opens them", async () => {
    const { a, b, c } = await setUp();
    a.booked.push(stay(30, 33));
    await pass(4);
    expect(b.free(day(31))).toBe(false); expect(c.free(day(31))).toBe(false); expect(b.free(day(33))).toBe(true);
    await pass(24);
    expect(await bookings()).toMatchObject([{ start: day(30), end: day(33), status: "confirmed" }]);
    a.booked = [];
    await pass(5);
    for (const s of [a, b, c]) expect(s.free(day(31))).toBe(true);
    await pass(24);
    expect(await bookings()).toEqual([]);
  });

  it("a Booking.com booking closes both Airbnb listings, and its cancellation isn't held shut by our own link", async () => {
    const { a, b, c } = await setUp();
    c.booked.push(stay(40, 42));
    await pass(4);
    expect(a.free(day(40))).toBe(false); expect(b.free(day(41))).toBe(false); expect(a.free(day(42))).toBe(true);
    await pass(24);
    expect(await bookings()).toMatchObject([{ start: day(40), end: day(42), status: "blocked" }]);
    c.booked = [];
    await pass(5);
    for (const s of [a, b, c]) expect(s.free(day(40))).toBe(true);
    expect(await bookings()).toEqual([]);
  });

  it("neighbouring dates: Booking.com joins them into one closed stretch, HostBook keeps them apart, with the host's notes", async () => {
    const { a, c } = await setUp();
    c.booked.push(stay(53, 55));
    await pass(1);
    const [rec] = await bookings();
    await save("booking", { status: "confirmed", guestName: "Kabir", payout: 5000 }, rec.id);
    const x = await save("booking", { listingId: listing, start: day(50), end: day(53), guestName: "Direct guest", source: "Direct" });
    await pass(24);
    expect(await bookings()).toEqual([
      { id: x.id, start: day(50), end: day(53), status: "confirmed", guestName: "Direct guest" },
      { id: rec.id, start: day(53), end: day(55), status: "confirmed", guestName: "Kabir" },
    ]);
    await save("booking", { status: "cancelled" }, x.id);
    await pass(12);
    expect(await bookings()).toEqual([{ id: rec.id, start: day(53), end: day(55), status: "confirmed", guestName: "Kabir" }]);
    expect(a.free(day(51))).toBe(true); expect(c.free(day(51))).toBe(true); expect(a.free(day(54))).toBe(false);
    // Booking.com cancels: the booking the host filled in is cancelled here and the dates open.
    c.booked = [];
    await pass(5);
    expect(await bookings()).toEqual([]);
    expect(a.free(day(54))).toBe(true); expect(c.free(day(54))).toBe(true);
  });

  it("dates Airbnb closes by itself stay on that listing", async () => {
    const { a, b, c } = await setUp();
    a.blocked.push({ start: day(60), end: day(62) }, { start: day(300), end: day(700) });
    await pass(8);
    expect(b.free(day(60))).toBe(true); expect(c.free(day(400))).toBe(true);
    expect((await bookings()).map((x) => x.status)).toEqual(["blocked", "blocked"]);
  });

  it("dates still closed on a site after ours are gone are the site's own", async () => {
    const { a, c } = await setUp();
    const x = await save("booking", { listingId: listing, start: day(70), end: day(72), source: "Direct" });
    await pass(4);
    c.booked.push(stay(70, 72)); // booked there in the gap
    await save("booking", { status: "cancelled" }, x.id);
    await pass(14);
    expect(await bookings()).toMatchObject([{ start: day(70), end: day(72), status: "blocked" }]);
    await pass(4);
    expect(a.free(day(71))).toBe(false);
  });

  it("two sites with the same nights closed don't keep each other closed", async () => {
    const { a, c } = await setUp(false);
    const d = new Site("https://www.agoda.com/ical/7", "booking");
    sites.push(d);
    await save("listing", { ical: [{ source: "Airbnb", url: a.url }, { source: "Booking.com", url: c.url }, { source: "Agoda", url: d.url }] }, listing);
    c.booked.push(stay(80, 82)); d.blocked.push({ start: day(80), end: day(82) });
    await pass(1);
    const l = (await call("calendar/links", { listingId: listing })).json;
    a.link = l.all.url; c.link = l.own.find((x: any) => x.source === "Booking.com").url; d.link = l.own.find((x: any) => x.source === "Agoda").url;
    await pass(10);
    expect(a.free(day(80))).toBe(false);
    c.booked = []; d.blocked = [];
    await pass(30);
    for (const s of [a, c, d]) expect(s.free(day(80))).toBe(true);
    expect(await bookings()).toEqual([]);
  });

  it("without links in use, calendars come in exactly as before", async () => {
    const { a, c } = await setUp(false);
    a.booked.push(stay(90, 92)); a.blocked.push({ start: day(95), end: day(96) }); c.booked.push(stay(90, 92));
    await pass(1);
    expect((await bookings()).map((x) => [x.start, x.status])).toEqual([[day(90), "confirmed"], [day(90), "blocked"], [day(95), "blocked"]]);
  });

  it("reads up to 10 calendars for one flat: a booking on the last one closes the others, and an 11th is left out", async () => {
    expect(MAX_CALENDARS).toBe(10);
    const urls = [...Array.from({ length: 5 }, (_, i) => `https://www.airbnb.co.in/calendar/ical/70${i}.ics?s=x`), ...Array.from({ length: 6 }, (_, i) => `https://www.agoda.com/ical/80${i}`)];
    sites = urls.map((u, i) => new Site(u, i < 5 ? "airbnb" : "booking"));
    if (listing) await save("listing", { archived: true }, listing);
    listing = (await save("listing", { name: "Ten calendars", ical: urls.map((url, i) => ({ source: i < 5 ? "Airbnb" : "Agoda", url })) })).id;
    const l = (await call("calendar/links", { listingId: listing })).json;
    // One shared link for the Airbnb listings, one each for the 5 other calendars that are read, none for the 11th.
    expect(l.own).toHaveLength(5);
    for (const [i, s] of sites.slice(0, 10).entries()) s.link = i < 5 ? l.all.url : l.own[i - 5].url;
    sites[9].booked.push(stay(120, 122)); sites[10].booked.push(stay(130, 132));
    await pass(8);
    expect((await bookings()).map((x) => x.start)).toEqual([day(120)]);
    for (const s of sites.slice(0, 10)) expect(s.free(day(120))).toBe(false);
  });

  it("a site's error page is an error, not an empty calendar", async () => {
    const { a, b } = await setUp();
    a.booked.push(stay(100, 102));
    await pass(4);
    broken.set(a.url, () => new Response("<html>Please try again later</html>"));
    const r = await syncAll();
    expect(r.errors[0]).toContain("not a calendar link");
    await pass(4);
    expect(await bookings()).toHaveLength(1);
    expect(b.free(day(100))).toBe(false);
  });

  it("Booking.com's link pasted into Airbnb by mistake still closes Booking.com's bookings there", async () => {
    const { c, l } = await setUp();
    c.booked.push(stay(110, 112));
    await pass(1);
    expect(parseIcal((await openLink(l.own[0].url)).text)).toEqual([]);
    expect(parseIcal((await openLink(l.own[0].url, { "user-agent": "Airbnb/1.0" })).text)).toHaveLength(1);
  });

  it("new links stop the old ones, links can be turned off, and a HostBook link can't be pasted in as another site's", async () => {
    const { l } = await setUp();
    const n = (await call("calendar/links", { listingId: listing, action: "new" })).json;
    expect(n.all.url).not.toBe(l.all.url);
    expect((await openLink(l.all.url)).status).toBe(404);
    expect((await openLink(n.all.url)).status).toBe(200);
    expect((await call("calendar/links", { listingId: listing, action: "off" })).json).toMatchObject({ on: false, all: null, own: [] });
    expect((await openLink(n.all.url)).status).toBe(404);
    expect((await call("calendar/links", { listingId: listing })).json.on).toBe(false);
    expect((await call("calendar/links", { listingId: listing, action: "on" })).json.all.url).toMatch(/\.ics$/);
    const r = await call("items", { kind: "listing", id: listing, data: { ical: [{ source: "Other", url: n.all.url }] } });
    expect(r.status).toBe(400);
    expect(r.json.error).toContain("HostBook link");
  });
});
