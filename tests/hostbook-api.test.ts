import { describe, it, expect, vi, beforeAll } from "vitest";
vi.mock("server-only", () => ({}));
const sent: { to: string; subject: string }[] = [];
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: vi.fn(async (m: any) => { sent.push({ to: m.to[0].email, subject: m.subject }); return { sent: true }; }) }));
const destroyed: string[] = [];
vi.mock("cloudinary", () => ({
  v2: {
    config: () => ({ cloud_name: "c", api_key: "k", api_secret: "s" }),
    utils: { api_sign_request: () => "sig", private_download_url: (id: string, f: string, o: any) => `https://api.cloudinary.com/dl/${id}?exp=${o.expires_at}&f=${f}&rt=${o.resource_type}&dl=${o.attachment ? 1 : 0}` },
    url: (id: string) => `https://res/${id}`,
    uploader: { destroy: async (id: string) => { destroyed.push(id); return {}; } },
  },
}));
import { fakePayload } from "./plannerFakePayload";
import { makeFakeDb } from "./fakeMongo";
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => fakePayload }));
import { NextRequest } from "next/server";
import { addDays, istDay } from "@/lib/hostbook/core";

const mongo = makeFakeDb();
Object.defineProperty(fakePayload.db, "connection", { value: { db: mongo }, enumerable: false });
process.env.PAYLOAD_SECRET = "test-secret";
process.env.CRON_SECRET = "cron-secret";
process.env.PAYMENT_PROVIDER = "mock";

let route: any;
let ip = 1;
async function call(path: string, opts: { method?: string; body?: unknown; token?: string; acct?: string; headers?: Record<string, string> } = {}) {
  const method = opts.method ?? (opts.body !== undefined ? "POST" : "GET");
  const req = new NextRequest(`http://localhost/api/hostbook/${path}`, {
    method, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    headers: { "x-forwarded-for": `10.9.${Math.floor(ip / 250)}.${ip++ % 250}`, ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...(opts.acct ? { "x-hb-account": opts.acct } : {}), ...opts.headers },
  });
  const [p, q] = path.split("?");
  void q;
  const res = await route[method](req, { params: Promise.resolve({ path: p.split("/") }) });
  return { status: res.status as number, json: (await res.json()) as any };
}
async function signIn(email: string, signup = true) {
  const s = await call("auth/start", { body: { email } });
  expect(s.status).toBe(200);
  const v = await call("auth/verify", { body: { email, code: s.json.devCode, signup, business: "Pine View Stays" } });
  expect(v.status).toBe(200);
  return v.json.token as string;
}
const as = (token: string, acct?: string) => ({
  get: (p: string) => call(p, { token, acct }),
  post: (p: string, body: unknown) => call(p, { token, acct, body }),
  del: (p: string, body: unknown) => call(p, { token, acct, body, method: "DELETE" }),
  save: async (kind: string, data: unknown, id?: string) => call("items", { token, acct, body: { kind, data, id } }),
});

let owner: string;
const today = istDay();

beforeAll(async () => {
  route = await import("../app/api/hostbook/[...path]/route");
  owner = await signIn("host@example.com");
});

describe("HostBook API", () => {
  it("creates the starting plans and a free account", async () => {
    const plans = await call("plans");
    expect(plans.json.plans.map((p: any) => p.planId)).toEqual(["free", "starter", "pro", "business"]);
    const me = await as(owner).get("me");
    expect(me.status).toBe(200);
    expect(me.json.access.plan.planId).toBe("free");
    expect(me.json.account.business).toBe("Pine View Stays");
    expect(me.json.role).toBe("owner");
  });

  it("rejects wrong codes and unsigned requests", async () => {
    await call("auth/start", { body: { email: "x@example.com" } });
    expect((await call("auth/verify", { body: { email: "x@example.com", code: "000000" } })).status).toBe(401);
    expect((await call("me")).status).toBe(401);
  });

  let listing: string, booking: any;
  it("enforces the listing limit of the plan", async () => {
    const a = as(owner);
    const l = await a.save("listing", { name: "Pine View 2BHK", rules: "No smoking", address: "Sector 20, Panchkula", wifiName: "PineView", wifiPass: "secret", checklist: ["Sheets"] });
    expect(l.status).toBe(200);
    listing = l.json.item.id;
    expect(l.json.item.checklist).toBeUndefined(); // cleaning checklists aren't on Free
    const second = await a.save("listing", { name: "Studio" });
    expect(second.status).toBe(402);
    expect(second.json.reason).toBe("listings");
  });

  it("adds bookings with a check-in link, and blocks locked features", async () => {
    const a = as(owner);
    const bad = await a.save("booking", { listingId: listing, start: today, end: today });
    expect(bad.status).toBe(400);
    const b = await a.save("booking", { listingId: listing, start: today, end: addDays(today, 3), guestName: "Riya", payout: 9000, source: "Airbnb", deposit: 2000 });
    expect(b.status).toBe(200);
    booking = b.json.item;
    expect(booking.checkinCode).toMatch(/^[\w-]{8,}$/);
    expect(booking.deposit).toBeUndefined(); // deposits are a Pro feature
    const inv = await a.save("inventory", { name: "Towels", qty: 4 });
    expect(inv.status).toBe(402);
    expect(inv.json.feature).toBe("inventory");
  });

  it("guest check-in: details, ID photos, house rules, host email", async () => {
    const code = booking.checkinCode;
    const v = await call(`checkin/${code}`);
    expect(v.status).toBe(200);
    expect(v.json.listing.rules).toBe("No smoking");
    expect(v.json.listing.address).toBeUndefined(); // only after details are in
    const sig = await call(`checkin/${code}/sign`, { body: {} });
    expect(sig.json.publicId).toMatch(/^hostbook-ids\/\w+\/ci-/);
    expect(sig.json.fields.type).toBe("authenticated");
    const noAgree = await call(`checkin/${code}/submit`, { body: { guests: [{ name: "Riya Mehta" }] } });
    expect(noAgree.status).toBe(400);
    const forged = "hostbook-ids/other/ci-x-y";
    const two = { agree: true, guests: [{ name: "Riya Mehta", phone: "98765 43210", idType: "Aadhaar", idNumber: "2341 2341 2346", nationality: "Indian", photos: [{ publicId: sig.json.publicId, side: "front" }, { publicId: forged, side: "back" }] }, { name: "John Smith", nationality: "British", passport: "X1234567" }] };
    // By default every guest must give an ID, so guest 2 can't be sent without one.
    expect(v.json.idGuests).toBe(0);
    const needId = await call(`checkin/${code}/submit`, { body: two });
    expect(needId.status).toBe(400);
    expect(needId.json.error).toMatch(/^Guest 2: ID number is needed/);
    // Set on this booking only (booking screen), then back to the default from Settings.
    expect((await as(owner).save("booking", { idGuests: "1" }, booking.id)).status).toBe(200);
    expect((await call(`checkin/${code}`)).json.idGuests).toBe(1);
    await as(owner).save("booking", { idGuests: "" }, booking.id);
    expect((await call(`checkin/${code}`)).json.idGuests).toBe(0);
    // The host only needs the main guest's ID; the rest become optional.
    await as(owner).post("account", { checkinIdGuests: 1 });
    expect((await as(owner).get("me")).json.account.checkinIdGuests).toBe(1);
    expect((await call(`checkin/${code}`)).json.idGuests).toBe(1);
    const done = await call(`checkin/${code}/submit`, { body: two });
    expect(done.status).toBe(200);
    expect(done.json.status).toBe("submitted");
    expect(done.json.listing.address).toBe("Sector 20, Panchkula");
    // No email: a notification in the app instead.
    expect(sent.some((m) => /details/i.test(m.subject))).toBe(false);
    const items = (await as(owner).get("items")).json.items;
    const guests = items.filter((x: any) => x.kind === "guest");
    expect(guests).toHaveLength(2);
    const riya = guests.find((g: any) => g.name === "Riya Mehta");
    expect(riya.idPhotos).toHaveLength(1); // the forged photo id was dropped
    expect(riya.idMasked).toBe("•••• 2346");
    const notices = items.filter((x: any) => x.kind === "notice");
    expect(notices[0]).toMatchObject({ title: "Riya Mehta +1 sent their details", read: false, link: `booking/${booking.id}` });
    const b = items.find((x: any) => x.id === booking.id);
    expect(b.guestIds).toHaveLength(2);
    // No Form C task: Form C isn't on Free.
    expect(items.some((x: any) => x.kind === "task")).toBe(false);
  });

  it("returning guest (same phone) is updated, not added twice", async () => {
    const b2 = await as(owner).save("booking", { listingId: listing, start: addDays(today, 10), end: addDays(today, 12) });
    await call(`checkin/${b2.json.item.checkinCode}/submit`, { body: { agree: true, guests: [{ name: "Riya Mehta", phone: "+91 9876543210", city: "Delhi" }] } });
    const guests = (await as(owner).get("items")).json.items.filter((x: any) => x.kind === "guest");
    expect(guests).toHaveLength(2);
    expect(guests.find((g: any) => g.name === "Riya Mehta").city).toBe("Delhi");
  });

  it("ID photo links expire and only owners/allowed staff get them", async () => {
    const riya = (await as(owner).get("items")).json.items.find((x: any) => x.kind === "guest" && x.name === "Riya Mehta");
    const l = await as(owner).post("ids/links", { guestId: riya.id });
    expect(l.status).toBe(200);
    expect(l.json.photos[0].url).toMatch(/exp=\d+/);
  });

  it("regular tasks move to the next date when ticked off", async () => {
    const a = as(owner);
    const t = await a.save("task", { title: "AC service", every: 3, unit: "month", due: "2026-01-15", listingId: listing });
    expect(t.status).toBe(200);
    const d = await a.post("tasks/done", { id: t.json.item.id });
    expect(d.status).toBe(200);
    // Done late: skips past dates and stays on the 15th.
    expect(d.json.task.due > today).toBe(true);
    expect(d.json.task.due.endsWith("-15")).toBe(true);
    expect(d.json.run.status).toBe("done");
  });

  let staffAcct: string;
  it("staff see only what they're allowed", async () => {
    const a = as(owner);
    const tooMany = await a.post("account", { staff: [{ email: "a@x.com", perms: ["tasks"] }, { email: "b@x.com", perms: ["tasks"] }] });
    expect(tooMany.status).toBe(402);
    const ok = await a.post("account", { staff: [{ email: "care@example.com", name: "Ramesh", perms: ["bookings", "tasks", "expenses"] }] });
    expect(ok.status).toBe(200);
    expect(sent.some((m) => m.to === "care@example.com")).toBe(true);
    const staff = await signIn("care@example.com", false);
    const me = await as(staff).get("me");
    expect(me.json.role).toBe("staff");
    staffAcct = me.json.account.id;
    const items = (await as(staff).get("items")).json.items;
    expect(items.some((x: any) => x.kind === "guest")).toBe(false);
    expect(items.find((x: any) => x.kind === "booking").payout).toBeUndefined();
    const e = await as(staff).save("expense", { date: today, amount: 300, category: "Laundry", listingId: listing });
    expect(e.status).toBe(200);
    expect((await as(staff).save("listing", { name: "Hack" })).status).toBe(403);
    expect((await as(staff).post("ids/links", { guestId: "x" })).status).toBe(403);
    expect((await as(staff).post("checkout", { plan: "pro", quoteOnly: true })).status).toBe(403);
  });

  it("upgrades through checkout and unlocks features at once", async () => {
    const a = as(owner);
    const q = await a.post("checkout", { plan: "pro", extra: 1, quoteOnly: true });
    expect(q.json).toMatchObject({ total: 2499 + 299, kind: "new" });
    const o = await a.post("checkout", { plan: "pro", extra: 1 });
    expect(o.json.provider).toBe("mock");
    const v = await a.post("checkout/verify", {});
    expect(v.status).toBe(200);
    const me = await a.get("me");
    expect(me.json.access.plan.planId).toBe("pro");
    expect(me.json.access.listingLimit).toBe(9);
    expect((await a.save("inventory", { name: "Towels", qty: 1, min: 2, listingId: listing })).status).toBe(200);
    expect((await a.save("listing", { name: "Studio" })).status).toBe(200);
    const down = await a.post("checkout", { plan: "starter", quoteOnly: true });
    expect(down.status).toBe(400);
    const up = await a.post("checkout", { plan: "business", quoteOnly: true });
    expect(up.json).toMatchObject({ kind: "upgrade", total: 5999 - 2499 });
  });

  it("admin plan changes apply straight away", async () => {
    const pro = fakePayload.db["hostbook-plans"].find((p: any) => p.planId === "pro");
    pro.features = pro.features.filter((f: string) => f !== "inventory");
    const { clearCaches } = await import("@/lib/hostbook/server");
    clearCaches();
    const r = await as(owner).save("inventory", { name: "Soap", qty: 1 });
    expect(r.status).toBe(402);
    // Data is kept: the earlier stock item is still there.
    expect((await as(owner).get("items")).json.items.some((x: any) => x.kind === "inventory")).toBe(true);
    pro.features.push("inventory");
    clearCaches();
  });

  it("daily job: repeating expenses, cleaning lists, morning email, expired IDs deleted", async () => {
    const a = as(owner);
    await a.save("recurring", { category: "Rent / EMI", amount: 15000, day: 1, listingId: listing });
    // Make the Riya ID photo expire.
    const g = mongo.collection("hb_items") as any;
    const riya = g.docs.find((d: any) => d.kind === "guest" && d.name === "Riya Mehta");
    riya.idPhotos[0].deleteAt = Date.now() - 1000;
    const checkout = await a.save("booking", { listingId: listing, start: addDays(today, -2), end: today, guestName: "Out today" });
    expect(checkout.status).toBe(200);
    expect((await call("cron", { headers: { authorization: "Bearer wrong" } })).status).toBe(401);
    const r = await call("cron?daily=1", { headers: { authorization: "Bearer cron-secret" } });
    expect(r.status).toBe(200);
    expect(r.json.idsDeleted).toBe(1);
    expect(destroyed.some((id) => id.startsWith("hostbook-ids/"))).toBe(true);
    expect(r.json.expenses).toBe(1);
    expect(r.json.checklists).toBe(1);
    // The day's summary is a notification; email only when the owner turns it on.
    expect(r.json.digests).toBe(0);
    expect(r.json.notices).toBeGreaterThanOrEqual(1);
    const items = (await a.get("items")).json.items;
    expect(items.find((x: any) => x.id === riya._id).idPhotos).toHaveLength(0);
    expect(items.find((x: any) => x.id === riya._id).idNumber).toBe("2341 2341 2346");
    // Second run the same day doesn't add the rent again.
    const again = await call("cron", { headers: { authorization: "Bearer cron-secret" } });
    expect(again.json.expenses).toBe(0);
  });

  it("checks ID numbers, phones and required fields on the check-in form", async () => {
    const b = (await as(owner).save("booking", { listingId: (await as(owner).get("items")).json.items.find((x: any) => x.kind === "listing").id, start: addDays(today, 20), end: addDays(today, 22) })).json.item;
    const send = (g: any) => call(`checkin/${b.checkinCode}/submit`, { body: { agree: true, guests: [g] } });
    const v = await call(`checkin/${b.checkinCode}`);
    expect(v.json.required).toEqual(["phone", "id", "idFront"]);
    let r = await send({ name: "Amit", phone: "98111 22233", idType: "Aadhaar", idNumber: "1234 5678" });
    expect(r.status).toBe(400);
    expect(r.json.error).toMatch(/12 digits/);
    expect(r.json.errors[0].idNumber).toMatch(/12 digits/);
    r = await send({ name: "Amit", phone: "98111 22233", idType: "Aadhaar", idNumber: "1234 5678 9012" });
    expect(r.json.error).toMatch(/valid Aadhaar/);
    r = await send({ name: "Amit", phone: "12345", idType: "PAN", idNumber: "ABCDE1234F" });
    expect(r.json.errors[0].phone).toMatch(/10-digit/);
    r = await send({ name: "Amit", phone: "98111 22233", idType: "PAN", idNumber: "abcde1234f" });
    expect(r.json.errors[0].idFront).toMatch(/front/);
    // The host relaxes the form: no ID photo needed.
    await as(owner).post("account", { checkinRequired: ["phone", "id"] });
    r = await send({ name: "Amit", phone: "+91 98111 22233", idType: "PAN", idNumber: "abcde1234f" });
    expect(r.status).toBe(200);
    const g = (await as(owner).get("items")).json.items.find((x: any) => x.kind === "guest" && x.name === "Amit");
    expect(g).toMatchObject({ idNumber: "ABCDE1234F", phone: "98111 22233" });
    await as(owner).post("account", { checkinRequired: ["phone", "id", "idFront"] });
  });

  it("host asks the guest to fix details; the guest sees them filled in and sends again", async () => {
    const a = as(owner);
    const b = (await a.get("items")).json.items.find((x: any) => x.id === booking.id);
    expect(b.checkinStatus).toBe("submitted");
    const ask = await a.post("checkin/request", { bookingId: b.id, fields: ["idBack", "address"], note: "Please add the back of your Aadhaar" });
    expect(ask.status).toBe(200);
    expect(ask.json.item.checkinStatus).toBe("changes");
    const v = await call(`checkin/${b.checkinCode}`);
    expect(v.json).toMatchObject({ status: "changes", canEdit: true, changeRequest: { fields: ["idBack", "address"], note: "Please add the back of your Aadhaar" } });
    const main = v.json.guests[0];
    expect(main).toMatchObject({ name: "Riya Mehta", idMasked: "•••• 2346", hasId: true });
    expect(main.idNumber).toBeUndefined(); // never sent back in full
    // The earlier front photo was deleted on schedule, so the form asks for it again.
    const sig = await call(`checkin/${b.checkinCode}/sign`, { body: {} });
    const send = (photos: any[]) => call(`checkin/${b.checkinCode}/submit`, { body: { agree: true, guests: v.json.guests.map((g: any, i: number) => ({ ...g, idNumber: "", address: i === 0 ? "12 Mall Road, Shimla" : g.address, photos: i === 0 ? photos : [] })) } });
    const missing = await send([{ publicId: sig.json.publicId, side: "back" }]);
    expect(missing.json.errors[0].idFront).toMatch(/front/);
    const sig2 = await call(`checkin/${b.checkinCode}/sign`, { body: {} });
    // Sends again without retyping the ID: the saved one is kept.
    const r = await send([{ publicId: sig.json.publicId, side: "back" }, { publicId: sig2.json.publicId, side: "front" }]);
    expect(r.json.error).toBeUndefined();
    expect(r.json.status).toBe("submitted");
    const items = (await a.get("items")).json.items;
    const riya = items.find((x: any) => x.kind === "guest" && x.name === "Riya Mehta");
    expect(riya).toMatchObject({ address: "12 Mall Road, Shimla", idNumber: "2341 2341 2346" });
    expect(items.filter((x: any) => x.kind === "guest" && x.name === "Riya Mehta")).toHaveLength(1);
    expect(items.some((x: any) => x.kind === "notice" && /updated their details/.test(x.title))).toBe(true);
    // Approved: the link is closed for edits until the host asks again.
    await a.save("booking", { checkinStatus: "approved" }, b.id);
    expect((await call(`checkin/${b.checkinCode}/submit`, { body: { agree: true, guests: v.json.guests } })).status).toBe(409);
    expect((await call(`checkin/${b.checkinCode}`)).json.canEdit).toBe(false);
  });

  it("host's guest editor uses the same checks", async () => {
    const bad = await as(owner).save("guest", { name: "X", idType: "Voter ID", idNumber: "AB12" });
    expect(bad.status).toBe(400);
    expect(bad.json.field).toBe("idNumber");
    const ok = await as(owner).save("guest", { name: "X", idType: "Voter ID", idNumber: "abc 1234567", email: "X@Mail.com" });
    expect(ok.json.item).toMatchObject({ idNumber: "ABC1234567", email: "x@mail.com" });
  });

  it("notifications: marked read per person, can't be written through the API", async () => {
    const a = as(owner);
    expect((await a.save("notice", { title: "fake" })).status).toBe(400);
    const before = (await a.get("items")).json.items.filter((x: any) => x.kind === "notice" && !x.read);
    expect(before.length).toBeGreaterThan(0);
    await a.post("notices/read", {});
    const after = (await a.get("items")).json.items.filter((x: any) => x.kind === "notice" && !x.read);
    expect(after).toHaveLength(0);
    expect((await call("push/key")).json.publicKey).toMatch(/^[\w-]{80,}$/);
    expect((await a.post("push/subscribe", { sub: { endpoint: "https://evil.example.com/x" } })).status).toBe(400);
    expect((await a.post("push/subscribe", { sub: { endpoint: "https://fcm.googleapis.com/fcm/send/abc" } })).json.on).toBe(true);
  });

  it("staff removed from a team lose access", async () => {
    await as(owner).post("account", { staff: [] });
    const staff = await signIn("care@example.com", false);
    const r = await call("items", { token: staff, acct: staffAcct });
    expect(r.status).toBe(403);
  });

  it("deleting a guest removes their ID photos too", async () => {
    const items = (await as(owner).get("items")).json.items;
    const john = items.find((x: any) => x.kind === "guest" && x.name === "John Smith");
    const r = await as(owner).del("items", { id: john.id });
    expect(r.status).toBe(200);
    const after = await as(owner).get(`items?since=1`);
    expect(after.json.items.find((x: any) => x.id === john.id)?.deleted).toBe(true);
    expect((await as(owner).del("items", { id: items.find((x: any) => x.kind === "listing").id })).status).toBe(400);
  });
});

describe("HostBook booking website", () => {
  let host: string, other: string, listingId = "";
  beforeAll(async () => {
    host = await signIn("site-host@example.com");
    other = await signIn("site-other@example.com");
    const l = await as(host).save("listing", { name: "Sea View 2BHK", city: "Goa", address: "Flat 4, Lane 9", wifiPass: "secret", onSite: true, price: 3500, maxGuests: 4, photos: ["https://res.cloudinary.com/c/image/upload/v1/hostbook-site/x/p1.jpg"] });
    listingId = l.json.item.id;
    await as(host).save("booking", { listingId, start: addDays(today, 5), end: addDays(today, 7), guestName: "Secret Guest", phone: "9123456780" });
  });

  it("is off until the host publishes it", async () => {
    const { getPublicSite } = await import("@/lib/hostbook/server");
    expect(await getPublicSite(fakePayload as any, "sea-breeze")).toBeNull();
    const draft = await as(host).post("site", { slug: "Sea Breeze", site: { on: false, title: "Sea Breeze", whatsapp: "98765 43210" } });
    expect(draft.status).toBe(200);
    expect(draft.json.account).toMatchObject({ siteSlug: "sea-breeze", site: { on: false, whatsapp: "919876543210" } });
    expect(await getPublicSite(fakePayload as any, "sea-breeze")).toBeNull();
  });

  it("needs a WhatsApp number to go live, and an address nobody else has", async () => {
    expect((await as(host).post("site", { slug: "sea-breeze", site: { on: true, title: "Sea Breeze" } })).status).toBe(400);
    expect((await as(host).post("site", { slug: "sea-breeze", site: { on: true, title: "Sea Breeze", whatsapp: "9876543210" } })).status).toBe(200);
    expect((await as(other).post("site", { slug: "sea breeze", site: { on: true, whatsapp: "9876543211" } })).status).toBe(409);
    expect((await as(other).post("site", { slug: "admin", site: { on: true, whatsapp: "9876543211" } })).status).toBe(400);
  });

  it("shows only public details and booked dates", async () => {
    const { getPublicSite } = await import("@/lib/hostbook/server");
    const s = (await getPublicSite(fakePayload as any, "sea-breeze"))!;
    expect(s.site).toMatchObject({ on: true, title: "Sea Breeze", whatsapp: "919876543210" });
    expect(s.listings).toHaveLength(1);
    expect(s.listings[0]).toMatchObject({ id: listingId, name: "Sea View 2BHK", price: 3500 });
    expect(s.listings[0].busy).toEqual([addDays(today, 5), addDays(today, 6)]);
    const text = JSON.stringify(s);
    for (const hidden of ["Flat 4", "secret", "Secret Guest", "9123456780", "site-host@example.com"]) expect(text).not.toContain(hidden);
    expect(s.branded).toBe(false); // free plan: "Made with HostBook" shows
  });

  it("hides a listing the host takes off the site", async () => {
    const { getPublicSite } = await import("@/lib/hostbook/server");
    await as(host).save("listing", { onSite: false }, listingId);
    expect((await getPublicSite(fakePayload as any, "sea-breeze"))!.listings).toHaveLength(0);
    await as(host).save("listing", { onSite: true }, listingId);
  });

  it("tells the host about a guest's enquiry", async () => {
    const r = await call("site/enquiry", { body: { slug: "sea-breeze", listingId, start: addDays(today, 10), end: addDays(today, 12), guests: 2, name: "Riya" } });
    expect(r.status).toBe(200);
    const items = (await as(host).get("items?since=0")).json.items as any[];
    const n = items.find((i) => i.kind === "notice" && /Website enquiry/.test(i.title));
    expect(n.text).toContain("Riya");
    expect((await call("site/enquiry", { body: { slug: "sea-breeze", listingId: "nope" } })).status).toBe(404);
    expect((await call("site/enquiry", { body: { slug: "no-such-site", listingId } })).status).toBe(404);
  });

  it("lets only the owner change the website", async () => {
    expect((await call("site", { body: { slug: "x-y-z", site: {} } })).status).toBe(401);
  });
  it("keeps videos to paid plans, and the exact map pin private unless the host shows it", async () => {
    const video = "https://res.cloudinary.com/c/video/upload/v1/hostbook-site/x/v_1.mp4";
    // Free plan: no video upload, and videos sent with a save are dropped.
    expect((await as(host).post("site/sign", { type: "video" })).status).toBe(402);
    const photoSig = await as(host).post("site/sign", {});
    expect(photoSig.json.url).toContain("/image/upload");
    await as(host).save("listing", { videos: [video], geo: { lat: 15.49012, lng: 73.82781 }, mapMode: "approx", highlights: ["Sea view"], beds: 3 }, listingId);
    const { getPublicSite } = await import("@/lib/hostbook/server");
    let l = (await getPublicSite(fakePayload as any, "sea-breeze"))!.listings[0];
    expect(l.videos).toEqual([]);
    expect(l).toMatchObject({ highlights: ["Sea view"], beds: 3 });
    expect(l.map).toMatchObject({ exact: false });
    expect(JSON.stringify(l)).not.toContain("15.49012");
    expect(Math.abs(l.map!.lat - 15.49012) + Math.abs(l.map!.lng - 73.82781)).toBeGreaterThan(0.001);
    await as(host).save("listing", { mapMode: "exact" }, listingId);
    l = (await getPublicSite(fakePayload as any, "sea-breeze"))!.listings[0];
    expect(l.map).toEqual({ lat: 15.49012, lng: 73.82781, exact: true });
    await as(host).save("listing", { mapMode: "off" }, listingId);
    expect((await getPublicSite(fakePayload as any, "sea-breeze"))!.listings[0].map).toBeNull();
  });

  it("turns videos on for paid plans already in admin, once", async () => {
    const plans = fakePayload.db["hostbook-plans"] as any[];
    expect(plans.filter((p) => !p.isFree).every((p) => p.features.includes("videos"))).toBe(true);
    expect(plans.find((p) => p.isFree).features).not.toContain("videos");
    // An admin unticks it: it stays off.
    const starter = plans.find((p) => p.planId === "starter");
    starter.features = starter.features.filter((f: string) => f !== "videos");
    const { clearCaches, getPlans } = await import("@/lib/hostbook/server");
    clearCaches();
    await getPlans(fakePayload as any);
    expect(starter.features).not.toContain("videos");
    // Plans made before videos existed (like the live ones) get it ticked on the first run.
    const pro = plans.find((p) => p.planId === "pro");
    pro.features = pro.features.filter((f: string) => f !== "videos");
    await fakePayload.updateGlobal({ slug: "hostbook-settings", data: { featuresGranted: "" } });
    clearCaches();
    await getPlans(fakePayload as any);
    expect(plans.find((p) => p.planId === "pro").features).toContain("videos");
    expect(plans.find((p) => p.planId === "starter").features).toContain("videos");
    expect(plans.find((p) => p.isFree).features).not.toContain("videos");
    clearCaches();
  });
});


describe("HostBook free plan time limit", () => {
  const acctOf = (email: string) => fakePayload.db["hostbook-accounts"].find((a: any) => a.ownerEmail === email);

  it("gives new hosts 30 free days, shown in the app and on the plans list", async () => {
    const t = await signIn("trial@example.com");
    const me = await as(t).get("me");
    expect(me.json.access.locked).toBe(false);
    expect(me.json.freeTrialDays).toBe(30);
    const left = (Date.parse(me.json.access.trialEndsAt) - Date.now()) / 864e5;
    expect(left).toBeGreaterThan(29.9);
    expect(left).toBeLessThanOrEqual(30);
    const plans = await call("plans");
    expect(plans.json.freeTrialDays).toBe(30);
    expect(plans.json.plans.find((p: any) => p.isFree).trialDays).toBe(30);
  });

  it("starts the free days for older accounts the first time they open the app", async () => {
    const t = await signIn("older@example.com");
    const a = acctOf("older@example.com");
    delete a.freeUntil;
    const me = await as(t).get("me");
    expect(me.json.access.locked).toBe(false);
    expect(me.json.access.trialEndsAt).toBeTruthy();
    expect(acctOf("older@example.com").freeUntil).toBeTruthy();
  });

  it("locks the app when the free days are over, until a plan is bought", async () => {
    const t = await signIn("ended@example.com");
    const a = as(t);
    expect((await a.save("listing", { name: "Hill Cottage" })).status).toBe(200);
    acctOf("ended@example.com").freeUntil = new Date(Date.now() - 864e5).toISOString();

    const me = await a.get("me");
    expect(me.json.access.locked).toBe(true);
    expect(me.json.access.features).toEqual([]);
    // Data is still there to read, but nothing can be changed.
    expect((await a.get("items")).json.items.some((x: any) => x.kind === "listing")).toBe(true);
    const blocked = await a.save("booking", { start: today, end: addDays(today, 2), guestName: "Late" });
    expect(blocked.status).toBe(402);
    expect(blocked.json.reason).toBe("trial");
    expect((await a.post("account", { business: "New name" })).status).toBe(402);

    // Buying a plan still works and opens everything again.
    expect((await a.post("checkout", { plan: "starter", quoteOnly: true })).json.kind).toBe("new");
    await a.post("checkout", { plan: "starter" });
    expect((await a.post("checkout/verify", {})).status).toBe(200);
    const after = await a.get("me");
    expect(after.json.access.locked).toBe(false);
    expect(after.json.access.trialEndsAt).toBeNull();
    expect((await a.save("listing", { name: "Lake View" })).status).toBe(200);
  });

  it("reminds the host a few days before the free plan ends", async () => {
    await signIn("remind@example.com");
    acctOf("remind@example.com").freeUntil = new Date(Date.now() + 3 * 864e5 - 60_000).toISOString();
    sent.length = 0;
    await call("cron?daily=1", { headers: { authorization: "Bearer cron-secret" } });
    expect(sent.filter((m) => m.to === "remind@example.com").map((m) => m.subject)).toContain("Your free HostBook ends in 3 days");
    sent.length = 0;
    await call("cron?daily=1", { headers: { authorization: "Bearer cron-secret" } });
    expect(sent.some((m) => m.to === "remind@example.com")).toBe(false);
  });

  it("never ends when the admin sets the free days to 0", async () => {
    const t = await signIn("forever@example.com");
    acctOf("forever@example.com").freeUntil = new Date(Date.now() - 864e5).toISOString();
    await fakePayload.updateGlobal({ slug: "hostbook-settings", data: { freeTrialDays: 0 } });
    const { clearCaches } = await import("@/lib/hostbook/server");
    clearCaches();
    const me = await as(t).get("me");
    expect(me.json.access.locked).toBe(false);
    expect(me.json.access.trialEndsAt).toBeNull();
    await fakePayload.updateGlobal({ slug: "hostbook-settings", data: { freeTrialDays: 30 } });
    clearCaches();
  });
});

describe("HostBook instant notices", () => {
  it("tells the team at once when someone else adds or cancels a booking", async () => {
    const own = await signIn("team-owner@example.com");
    const o = as(own);
    const l = (await o.save("listing", { name: "Garden Room" })).json.item.id;
    // Working alone: no notice about your own booking.
    await o.save("booking", { listingId: l, start: addDays(today, 5), end: addDays(today, 7), guestName: "Solo" });
    expect((await o.get("items")).json.items.some((x: any) => x.kind === "notice" && /Solo/.test(x.title))).toBe(false);

    await o.post("account", { staff: [{ email: "desk@example.com", name: "Asha", perms: ["bookings"] }] });
    const desk = as(await signIn("desk@example.com", false));
    const b = (await desk.save("booking", { listingId: l, start: addDays(today, 10), end: addDays(today, 12), guestName: "Kabir" })).json.item;
    const forOwner = (await o.get("items")).json.items.find((x: any) => x.kind === "notice" && x.title === "New booking: Kabir");
    expect(forOwner).toMatchObject({ read: false, link: `booking/${b.id}` });
    expect(forOwner.text).toContain("Added by Asha");
    // The person who added it already knows.
    expect((await desk.get("items")).json.items.find((x: any) => x.kind === "notice" && x.title === "New booking: Kabir").read).toBe(true);

    // Tax held back is money: staff without money access neither see it nor change it.
    await o.save("booking", { payout: 2900, taxHeld: 3 }, b.id);
    await desk.save("booking", { taxHeld: 99, phone: "9876543210" }, b.id);
    const seen = (r: any) => r.json.items.find((x: any) => x.id === b.id);
    expect(seen(await desk.get("items"))).toMatchObject({ phone: "98765 43210" });
    expect(seen(await desk.get("items")).taxHeld).toBeUndefined();
    expect(seen(await o.get("items"))).toMatchObject({ taxHeld: 3, payout: 2900, phone: "98765 43210" });

    await o.save("booking", { status: "cancelled" }, b.id);
    const cancelled = (await desk.get("items")).json.items.find((x: any) => x.kind === "notice" && x.title === "Booking cancelled: Kabir");
    expect(cancelled).toMatchObject({ read: false });
  });

  it("doesn't run two calendar syncs at the same time", async () => {
    const auth = { headers: { authorization: "Bearer cron-secret" } };
    const [a, b] = await Promise.all([call("cron", auth), call("cron", auth)]);
    expect([a.json.busy, b.json.busy].filter(Boolean)).toHaveLength(1);
  });
});

describe("HostBook calendar sync status and catch-up", () => {
  const ics = (start: string, end: string) =>
    ["BEGIN:VCALENDAR", "BEGIN:VEVENT", `DTSTART;VALUE=DATE:${start.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${end.replace(/-/g, "")}`, "UID:sync-test-1@airbnb.com", "SUMMARY:Reserved", "END:VEVENT", "END:VCALENDAR"].join("\r\n");

  it("shows when calendars last synced, and catches up when the app opens", async () => {
    const realFetch = globalThis.fetch;
    let fetched = 0;
    globalThis.fetch = (async (u: any, o: any) => {
      if (String(u).startsWith("https://www.airbnb.co.in/calendar/ical/")) { fetched++; return new Response(ics(addDays(today, 20), addDays(today, 23)), { status: 200 }); }
      return realFetch(u, o);
    }) as typeof fetch;
    try {
      const h = as(await signIn("sync-host@example.com"));
      const before = await h.get("me");
      expect(before.json.sync).toMatchObject({ at: null, running: false }); // no calendar links yet: nothing to catch up
      await h.save("listing", { name: "Hill Flat", ical: [{ source: "Airbnb", url: "https://www.airbnb.co.in/calendar/ical/123.ics?s=abc" }] });

      // Opening the app with stale calendars starts a sync in the background.
      const open = await h.get("me");
      expect(open.json.sync.running).toBe(true);
      await vi.waitFor(async () => expect((await h.get("me")).json.sync.at).toBeGreaterThan(0));
      expect(fetched).toBe(1);
      expect((await h.get("items")).json.items.some((x: any) => x.kind === "booking" && x.start === addDays(today, 20))).toBe(true);

      // Fresh now: opening the app again doesn't sync again.
      expect((await h.get("me")).json.sync.running).toBe(false);
      expect(fetched).toBe(1);

      // "Sync now" still works and updates the time.
      const r = await h.post("sync", {});
      expect(r.status).toBe(200);
      expect(fetched).toBe(2);
    } finally { globalThis.fetch = realFetch; }
  });

  it("says plainly when the cron secret is missing", async () => {
    const keep = process.env.CRON_SECRET;
    delete process.env.CRON_SECRET;
    try {
      const r = await call("cron", { headers: { authorization: "Bearer anything" } });
      expect(r.status).toBe(503);
      expect(r.json.error).toContain("CRON_SECRET");
    } finally { process.env.CRON_SECRET = keep; }
    expect((await call("cron", { headers: { authorization: "Bearer cron-secret" } })).status).toBe(200);
    const g = await fakePayload.findGlobal({ slug: "hostbook-settings" } as any);
    expect(Date.parse((g as any).lastCronAt)).toBeGreaterThan(Date.now() - 60_000);
  });
});

describe("HostBook booking emails", () => {
  const start = addDays(today, 40), end = addDays(today, 43);
  let listing = "";
  beforeAll(async () => {
    listing = ((await as(owner).get("items")).json.items as any[]).find((x) => x.kind === "listing" && x.name === "Pine View 2BHK").id;
  });
  const d = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const email = (to: string, extra: Record<string, unknown> = {}) => ({
    to, from: "Airbnb <automated@airbnb.com>", subject: "Reservation confirmed - Riya Sharma arrives " + d(start), dmarcPass: true,
    text: ["Pine View 2BHK", "Check-in", d(start), "Checkout", d(end), "2 adults", "Confirmation code HMTEST1234", "Cleaning fee ₹800.00", "Host service fee -₹390.00", "You earn ₹10,900.00"].join("\n"),
    ...extra,
  });
  const inbound = (body: unknown, secret = "cron-secret") => call("inbound", { body, headers: { authorization: `Bearer ${secret}` } });

  it("gives paid hosts a private address, and only takes emails sent with the secret", async () => {
    const st = await as(owner).get("mail");
    expect(st.status).toBe(200);
    expect(st.json.address).toMatch(/^b-[a-z0-9]{12}@in\.pandoratemplates\.com$/);
    expect((await inbound(email(st.json.address), "wrong")).status).toBe(401);
    // Free plan: no address.
    const free = as(await signIn("mail-free@example.com"));
    expect((await free.get("mail")).json).toMatchObject({ on: false, address: "" });
  });

  it("adds the booking from Airbnb's email, then calendar sync links to it instead of adding it twice", async () => {
    const { address } = (await as(owner).get("mail")).json;
    const r = await inbound(email(address));
    expect(r.json).toMatchObject({ ok: true, result: "created" });
    const items = (await as(owner).get("items")).json.items as any[];
    const b = items.find((x) => x.kind === "booking" && x.ref === "HMTEST1234");
    expect(b).toMatchObject({ listingId: listing, start, end, guestName: "Riya Sharma", adults: 2, payout: 10900, cleaningFee: 800, platformFee: 390, source: "Airbnb" });
    expect(items.some((x) => x.kind === "notice" && /New Airbnb booking: Riya Sharma/.test(x.title))).toBe(true);

    // The calendar catches up: same code, so the email's booking gets the calendar link.
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => new Response(["BEGIN:VCALENDAR", "BEGIN:VEVENT", `DTSTART;VALUE=DATE:${start.replace(/-/g, "")}`, `DTEND;VALUE=DATE:${end.replace(/-/g, "")}`, "UID:abc@airbnb.com", "SUMMARY:Reserved", "DESCRIPTION:Reservation URL: https://www.airbnb.com/hosting/reservations/details/HMTEST1234", "END:VEVENT", "END:VCALENDAR"].join("\r\n"))) as typeof fetch;
    try {
      await as(owner).save("listing", { ical: [{ source: "Airbnb", url: "https://www.airbnb.co.in/calendar/ical/999.ics" }] }, listing);
      await as(owner).post("sync", {});
    } finally { globalThis.fetch = realFetch; }
    const after = ((await as(owner).get("items")).json.items as any[]).filter((x) => x.kind === "booking" && x.start === start && x.listingId === listing);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ ref: "HMTEST1234", icalUid: "abc@airbnb.com", payout: 10900 });
    await as(owner).save("listing", { ical: [] }, listing);
  });

  it("keeps the host's own edits, follows Airbnb's changes, and cancels", async () => {
    const { address } = (await as(owner).get("mail")).json;
    const b = ((await as(owner).get("items")).json.items as any[]).find((x) => x.kind === "booking" && x.ref === "HMTEST1234");
    await as(owner).save("booking", { payout: 11500 }, b.id); // the host corrected it
    const changed = email(address, { subject: "Reservation altered: Riya Sharma", text: email(address).text.replace("2 adults", "3 adults").replace("₹10,900.00", "₹13,000.00") });
    expect((await inbound(changed)).json.result).toBe("updated");
    let now = ((await as(owner).get("items")).json.items as any[]).find((x) => x.id === b.id);
    expect(now).toMatchObject({ adults: 3, payout: 11500 });

    expect((await inbound(email(address, { subject: "Reservation HMTEST1234 canceled", text: "Reservation HMTEST1234 was canceled by the guest." }))).json.result).toBe("cancelled");
    now = ((await as(owner).get("items")).json.items as any[]).find((x) => x.id === b.id);
    expect(now.status).toBe("cancelled");
  });

  it("holds emails it can't verify or place, until the host checks them", async () => {
    const { address } = (await as(owner).get("mail")).json;
    const fake = email(address, { dmarcPass: false, text: email(address).text.replace("HMTEST1234", "HMFAKE0001") });
    expect((await inbound(fake)).json.result).toBe("review");
    const st = (await as(owner).get("mail")).json;
    const row = st.log.find((x: any) => x.result === "review");
    expect(row.note).toMatch(/really came from Airbnb/);
    expect((await as(owner).post("mail/resolve", { id: row.id, dismiss: true })).status).toBe(200);
    expect((await as(owner).get("mail")).json.log.find((x: any) => x.id === row.id).result).toBe("ignored");
  });

  it("puts a new booking on the listing whose Airbnb calendar link has the email's listing number", async () => {
    const { address } = (await as(owner).get("mail")).json;
    const studio = ((await as(owner).get("items")).json.items as any[]).find((x) => x.kind === "listing" && x.name === "Studio" && !x.archived);
    await as(owner).save("listing", { ical: [{ source: "Airbnb", url: "https://www.airbnb.co.in/calendar/ical/5555555555555555555.ics?s=x" }] }, studio.id);
    const s1 = addDays(today, 60), e1 = addDays(today, 62);
    const r = await inbound(email(address, {
      subject: "Reservation confirmed - Kabir Rao arrives " + d(s1),
      text: ["https://www.airbnb.co.in/rooms/5555555555555555555", "COSY STUDIO NEAR THE LAKE", "Check-in Checkout", `${d(s1)} ${d(e1)}`, "GUESTS", "2 adults", "CONFIRMATION CODE", "HMTEST7777", "YOU EARN ₹4,000.00"].join("\n"),
    }));
    expect(r.json.result).toBe("created");
    const b = ((await as(owner).get("items")).json.items as any[]).find((x) => x.kind === "booking" && x.ref === "HMTEST7777");
    expect(b).toMatchObject({ listingId: studio.id, start: s1, end: e1, guestName: "Kabir Rao", payout: 4000 });
    await as(owner).save("listing", { ical: [] }, studio.id);
  });

  it("reads the whole raw email the Cloudflare Worker sends", async () => {
    const { address } = (await as(owner).get("mail")).json;
    const s2 = addDays(today, 70), e2 = addDays(today, 71);
    const raw = [
      "From: Airbnb <automated@airbnb.com>", `To: ${address}`, `Subject: Reservation confirmed - Meera Iyer arrives ${d(s2)}`, "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: 8bit", "",
      "Pine View 2BHK", "Check-in Checkout", `${d(s2)} ${d(e2)}`, "GUESTS", "2 adults", "CONFIRMATION CODE", "HMTEST8888", "YOU EARN ₹3,000.00", "",
    ].join("\r\n");
    const r = await inbound({ to: address, raw: Buffer.from(raw, "utf8").toString("base64"), dmarcPass: true });
    expect(r.json.result).toBe("created");
    const b = ((await as(owner).get("items")).json.items as any[]).find((x) => x.kind === "booking" && x.ref === "HMTEST8888");
    expect(b).toMatchObject({ start: s2, end: e2, guestName: "Meera Iyer", payout: 3000 });
  });

  it("shows Gmail's forwarding code to the host", async () => {
    const { address } = (await as(owner).get("mail")).json;
    await inbound({ to: address, from: "forwarding-noreply@google.com", subject: "(#987654321) Gmail Forwarding Confirmation - Receive Mail from host@gmail.com", text: "Confirmation code: 987654321" });
    expect((await as(owner).get("mail")).json.gmail).toMatchObject({ code: "987654321", for: "host@gmail.com" });
  });

  it("shows Gmail's confirm link only when Cloudflare verified the sender", async () => {
    const { address } = (await as(owner).get("mail")).json;
    const mail = { to: address, from: "forwarding-noreply@google.com", subject: "(Gmail Forwarding Confirmation - Receive Mail from host@gmail.com)", text: "Click https://mail-settings.google.com/mail/vf-abc-123 to confirm" };
    await inbound(mail);
    expect((await as(owner).get("mail")).json.gmail).toBeNull();
    await inbound({ ...mail, dmarcPass: true });
    expect((await as(owner).get("mail")).json.gmail).toMatchObject({ code: "", link: "https://mail-settings.google.com/mail/vf-abc-123", for: "host@gmail.com" });
  });

  it("drops emails to unknown addresses, and a new address stops the old one", async () => {
    const old = (await as(owner).get("mail")).json.address;
    expect((await inbound(email("b-doesnotexist1@in.pandoratemplates.com"))).json).toMatchObject({ ok: false });
    const fresh = (await as(owner).post("mail/rotate", {})).json.address;
    expect(fresh).not.toBe(old);
    expect((await inbound(email(old))).json).toMatchObject({ ok: false });
  });
});

describe("HostBook ID documents (PDF and Word)", () => {
  it("lets guests and hosts upload a PDF or Word file as an ID, and the host can open it", async () => {
    const h = as(await signIn("docs-host@example.com"));
    await h.post("account", { checkinRequired: ["phone", "id"] });
    const l = (await h.save("listing", { name: "Docs Villa" })).json.item.id;
    const b = (await h.save("booking", { listingId: l, start: addDays(today, 3), end: addDays(today, 5), guestName: "Meera" })).json.item;

    // A PDF is signed for Cloudinary's image upload, so every page is kept.
    const pdf = await call(`checkin/${b.checkinCode}/sign`, { body: { kind: "pdf" } });
    expect(pdf.json.url).toMatch(/\/image\/upload$/);
    expect(pdf.json.fields.allowed_formats).toContain("pdf");
    // A Word file goes up as a raw file, with its extension in the id.
    const docx = await call(`checkin/${b.checkinCode}/sign`, { body: { kind: "docx" } });
    expect(docx.json.url).toMatch(/\/raw\/upload$/);
    expect(docx.json.publicId).toMatch(/\.docx$/);
    expect(docx.json.fields.allowed_formats).toBe("docx");

    // One PDF under "front" covers the back of the ID too.
    const sent1 = await call(`checkin/${b.checkinCode}/submit`, { body: { agree: true, guests: [
      { name: "Meera Rao", phone: "98765 43210", idType: "Aadhaar", idNumber: "2341 2341 2346", nationality: "Indian", photos: [{ publicId: pdf.json.publicId, side: "front", format: "pdf" }] },
    ] } });
    expect(sent1.status).toBe(200);

    const guest = (await h.get("items")).json.items.find((x: any) => x.kind === "guest" && x.name === "Meera Rao");
    expect(guest.idPhotos).toEqual([expect.objectContaining({ side: "front", format: "pdf" })]);

    // The host adds a Word file as the visa page from the app.
    const hs = await h.post("ids/sign", { guestId: guest.id, kind: "docx" });
    expect(hs.json.publicId).toMatch(/\.docx$/);
    expect((await h.post("ids/add", { guestId: guest.id, publicId: hs.json.publicId, side: "visa", format: "docx" })).status).toBe(200);
    // Ids that don't look like ours are still refused.
    expect((await h.post("ids/add", { guestId: guest.id, publicId: `${hs.json.publicId}.exe`, side: "back" })).status).toBe(400);

    const links = (await h.post("ids/links", { guestId: guest.id })).json.photos;
    const front = links.find((p: any) => p.side === "front"), visa = links.find((p: any) => p.side === "visa");
    expect(front).toMatchObject({ format: "pdf" });
    expect(front.url).toContain("f=pdf&rt=image&dl=0");
    expect(visa).toMatchObject({ format: "docx" });
    expect(visa.url).toContain("rt=raw&dl=1");
  });
});

describe("HostBook quick check-in", () => {
  it("saves a guest with only an ID photo, marks what's missing, and clears it when the guest fills in the form", async () => {
    const h = as(await signIn("quick@example.com"));
    const l = (await h.save("listing", { name: "Quick Flat" })).json.item;
    const g = await h.save("guest", { name: "Guest 22 Dec", phone: "98765 43210", needsDetails: true });
    expect(g.status).toBe(200);
    const sig = await h.post("ids/sign", { guestId: g.json.item.id, kind: "image" });
    const added = await h.post("ids/add", { guestId: g.json.item.id, publicId: sig.json.publicId, side: "front", format: "jpg" });
    expect(added.json.item).toMatchObject({ needsDetails: true, idPhotos: [{ side: "front" }] });
    const b = (await h.save("booking", { listingId: l.id, start: today, end: addDays(today, 1), source: "Walk-in", guestId: g.json.item.id, guestIds: [g.json.item.id], guestName: "Guest 22 Dec" })).json.item;
    // Same phone, so the same guest is completed. A guest can't switch the mark on or off themselves.
    const sent = await call(`checkin/${b.checkinCode}/submit`, { body: { agree: true, guests: [{ name: "Meera Rao", phone: "98765 43210", idType: "Aadhaar", idNumber: "2341 2341 2346", needsDetails: true }] } });
    expect(sent.status).toBe(200);
    const guests = (await h.get("items")).json.items.filter((x: any) => x.kind === "guest");
    expect(guests).toHaveLength(1);
    expect(guests[0]).toMatchObject({ name: "Meera Rao", needsDetails: false });
  });
});
