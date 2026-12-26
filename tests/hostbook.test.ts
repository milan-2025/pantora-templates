import { describe, it, expect } from "vitest";
import {
  addMonths, buildReport, cleanRecord, fillTemplate, icalIsBlock, icalPhoneLast4, maskId, nextDue, nights, nightsIn, ownerStatement, reportEntries, parseIcal, planQuote, toCsv, waLink,
  type PlanLite, type Rec,
} from "@/lib/hostbook/core";
import { buildStatement, inr, checkEmail, checkGuest, checkId, checkPhone, checkTyped, TYPED_CHECKS, bookingIdGuests, cleanIdGuests, idGuestsLabel, idNeeded } from "@/lib/hostbook/core";
import { airbnbStayUrl, bankPayout, bookingIncome, syncedLast4, wantsAirbnbPhone } from "@/lib/hostbook/core";
import { DEFAULT_HOSTBOOK_PLANS, FEATURE_KEYS } from "@/lib/hostbook/features";
import { dealFor } from "@/lib/coupons";

const ICS = [
  "BEGIN:VCALENDAR", "VERSION:2.0",
  "BEGIN:VEVENT", "DTEND;VALUE=DATE:20261205", "DTSTART;VALUE=DATE:20261202", "UID:abc-1@airbnb.com", "DESCRIPTION:Reservation URL: https://www.airbnb.co.in/hosting/reservations/details/HM123\\nPhone Number (Last 4 Digits): 4417", "SUMMARY:Reserved", "END:VEVENT",
  "BEGIN:VEVENT", "DTEND;VALUE=DATE:20261212", "DTSTART;VALUE=DATE:20261210", "UID:abc-2@airbnb.com", "SUMMARY:Airbnb (Not available)", "END:VEVENT",
  "BEGIN:VEVENT", "DTSTART:20261220T140000Z", "DTEND:20261220T100000Z", "UID:bad", "SUMMARY:Ends before start", "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("iCal", () => {
  it("reads Airbnb bookings and blocks", () => {
    const ev = parseIcal(ICS);
    expect(ev).toHaveLength(2);
    expect(ev[0]).toMatchObject({ uid: "abc-1@airbnb.com", start: "2026-12-02", end: "2026-12-05", summary: "Reserved" });
    expect(icalPhoneLast4(ev[0])).toBe("4417");
    expect(icalIsBlock(ev[0])).toBe(false);
    expect(icalIsBlock(ev[1])).toBe(true);
  });
  it("handles folded lines", () => {
    const ev = parseIcal("BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20260101\r\nDTEND;VALUE=DATE:20260103\r\nSUMMARY:Long\r\n  name\r\nEND:VEVENT");
    expect(ev[0].summary).toBe("Long name");
  });
});

describe("dates & tasks", () => {
  it("keeps month ends sensible", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-11-15", 3)).toBe("2027-02-15");
  });
  it("moves a task to its next date", () => {
    expect(nextDue("2026-11-26", 3, "month")).toBe("2027-02-26");
    expect(nextDue("2026-11-26", 2, "week")).toBe("2026-12-10");
    expect(nextDue("2026-11-26", 1, "year")).toBe("2027-11-26");
    expect(nextDue("2026-11-26", 1, "once")).toBeNull();
  });
  it("counts nights inside a range", () => {
    const b = { start: "2026-11-29", end: "2026-12-03" };
    expect(nights(b)).toBe(4);
    expect(nightsIn(b, "2026-11-01", "2026-11-30")).toBe(2);
    expect(nightsIn(b, "2026-12-01", "2026-12-31")).toBe(2);
  });
});

describe("records", () => {
  const all = () => true;
  it("keeps only known fields and cleans them", () => {
    const r = cleanRecord("expense", { amount: "1200.555", date: "2026-11-02", category: "Cleaning", evil: "x", listingId: "../../etc" }, all);
    expect(r).toEqual({ amount: 1200.56, date: "2026-11-02", category: "Cleaning", listingId: "" });
  });
  it("drops fields of a locked feature", () => {
    const r = cleanRecord("guest", { name: "Asha", flag: "blocked", rating: 1 }, (f) => f !== "guestFlags");
    expect(r).toEqual({ name: "Asha" });
  });
  it("masks ID numbers", () => { expect(maskId("1234 5678 9012")).toBe("•••• 9012"); });
});

describe("plans", () => {
  const P = (planId: string): PlanLite => ({ ...(DEFAULT_HOSTBOOK_PLANS.find((p) => p.planId === planId) as unknown as PlanLite), id: planId });
  const now = Date.parse("2026-11-26T00:00:00Z");
  it("starting plans are cumulative and Business has everything", () => {
    const [f, s, p, b] = DEFAULT_HOSTBOOK_PLANS;
    for (const k of f.features) expect(s.features).toContain(k);
    for (const k of s.features) expect(p.features).toContain(k);
    expect(b.features.sort()).toEqual([...FEATURE_KEYS].sort());
    expect([s.price, p.price, b.price]).toEqual([999, 2499, 5999]);
  });
  it("new plan: full price plus extra listings, a year from today", () => {
    const q = planQuote({ current: P("free"), expiresAt: null, extraNow: 0, target: P("starter"), extra: 2, extraPrice: 299, now });
    expect(q).toMatchObject({ kind: "new", amount: 999 + 598 });
    expect(q.expiresAt.slice(0, 10)).toBe("2027-11-26");
  });
  it("upgrade pays only the difference and keeps the end date", () => {
    const q = planQuote({ current: P("starter"), expiresAt: "2027-06-01T00:00:00.000Z", extraNow: 1, target: P("pro"), extra: 2, extraPrice: 299, now });
    expect(q).toMatchObject({ kind: "upgrade", amount: 2499 - 999 + 299, expiresAt: "2027-06-01T00:00:00.000Z" });
  });
  it("renewal adds a year on top", () => {
    const q = planQuote({ current: P("pro"), expiresAt: "2027-01-10T00:00:00.000Z", extraNow: 0, target: P("pro"), extra: 0, extraPrice: 299, now });
    expect(q.kind).toBe("renew");
    expect(q.expiresAt.slice(0, 10)).toBe("2028-01-10");
  });
  it("coupon codes can target HostBook plans", () => {
    const code = { code: "HOST20", appliesTo: "selected", productDeals: [{ kind: "hostbook", hostbookPlan: "pro", type: "percent", value: 20 }] };
    expect(dealFor(code, { kind: "hostbook", id: "pro" })).toMatchObject({ type: "percent", value: 20 });
    expect(dealFor(code, { kind: "hostbook", id: "starter" })).toBeNull();
    expect(dealFor({ ...code, productDeals: [{ kind: "hostbook", type: "flat", value: 100 }] }, { kind: "hostbook", id: "starter" })).toMatchObject({ value: 100 });
  });
});

describe("reports", () => {
  const items: Rec[] = [
    { id: "l1", kind: "listing", name: "Pine View" },
    { id: "l2", kind: "listing", name: "Studio" },
    { id: "b1", kind: "booking", listingId: "l1", start: "2026-11-28", end: "2026-12-02", payout: 8000, source: "Airbnb", status: "confirmed", platformFee: 400 },
    { id: "b2", kind: "booking", listingId: "l2", start: "2026-11-10", end: "2026-11-12", gross: 5000, platformFee: 500, source: "Direct", status: "confirmed" },
    { id: "b3", kind: "booking", listingId: "l2", start: "2026-11-20", end: "2026-11-22", payout: 9999, status: "cancelled" },
    { id: "e1", kind: "expense", listingId: "l1", date: "2026-11-05", amount: 1000, category: "Cleaning" },
    { id: "e2", kind: "expense", listingId: "", date: "2026-11-06", amount: 600, category: "Internet" },
    { id: "i1", kind: "income", listingId: "l1", date: "2026-11-29", amount: 500, source: "Extra bed" },
  ] as Rec[];
  it("spreads a stay across months and skips cancelled ones", () => {
    const r = buildReport(items, "2026-11-01", "2026-11-30");
    // b1: 3 of 4 nights in Nov → 6000; b2: 5000 − 500 = 4500; other income 500
    expect(r.bookingIncome).toBe(10500);
    expect(r.income).toBe(11000);
    expect(r.expenses).toBe(1600);
    expect(r.profit).toBe(9400);
    expect(r.nights).toBe(5);
    expect(r.occupancy).toBe(Math.round((5 / 60) * 1000) / 10);
    expect(r.bySource[0]).toMatchObject({ name: "Airbnb", amount: 6000 });
  });
  it("splits shared expenses for one listing", () => {
    const r = buildReport(items, "2026-11-01", "2026-11-30", "l1");
    expect(r.expenses).toBe(1000 + 300);
    expect(r.income).toBe(6000 + 500);
  });
  it("one row per listing, adding up to the account total", () => {
    const more = [...items,
      { id: "l3", kind: "listing", name: "Old flat", archived: true }, { id: "l4", kind: "listing", name: "Unused", archived: true },
      { id: "e3", kind: "expense", listingId: "l3", date: "2026-11-07", amount: 250, category: "Laundry" },
      { id: "m1", kind: "maint", listingId: "", date: "2026-11-08", cost: 400, title: "Pump", status: "done" },
      { id: "i2", kind: "income", listingId: "", date: "2026-11-09", amount: 700, source: "Refund" },
      { id: "e4", kind: "expense", listingId: "gone", date: "2026-11-09", amount: 90, category: "Other" },
    ] as Rec[];
    const r = buildReport(more, "2026-11-01", "2026-11-30");
    expect(r.byListing.map((x) => [x.id, x.income, x.expenses, x.profit])).toEqual([["l1", 6500, 1500, 5000], ["l2", 4500, 500, 4000], ["l3", 0, 250, -250]]);
    expect(r.unlinked).toEqual({ income: 700, expenses: 90 });
    expect(r.byListing.reduce((t, x) => t + x.profit, 0) + 700 - 90).toBe(r.profit);
    // Opening a listing shows the same figures as its row, and its entries add up to them.
    for (const row of r.byListing) {
      const one = buildReport(more, "2026-11-01", "2026-11-30", row.id);
      expect(one).toMatchObject({ income: row.income, expenses: row.expenses, profit: row.profit, nights: row.nights });
      expect(one.byListing[0]).toMatchObject({ expenses: row.expenses });
      expect(reportEntries(more, "2026-11-01", "2026-11-30", row.id).reduce((t, x) => t + x.amount, 0)).toBe(row.profit);
    }
    expect(reportEntries(more, "2026-11-01", "2026-11-30").reduce((t, x) => t + x.amount, 0)).toBe(r.profit);
  });
  it("entries show the counted part and the whole amount", () => {
    const e = reportEntries(items, "2026-11-01", "2026-11-30", "l1");
    expect(e.map((x) => x.id)).toEqual(["i1", "b1", "e2", "e1"]);
    expect(e[1]).toMatchObject({ kind: "booking", nights: 3, amount: 6000, full: 8000 });
    expect(e[2]).toMatchObject({ shared: true, amount: -300, full: 600 });
  });
  it("owner statement", () => {
    const st = ownerStatement(items, "l1", "2026-11", 20);
    expect(st.income).toBe(6500);
    expect(st.commission).toBe(1300);
    expect(st.expenses).toBe(1000);
    expect(st.due).toBe(4200);
  });
});

describe("messages & export", () => {
  it("fills templates and leaves unknown blanks", () => {
    expect(fillTemplate("Hi {guest}, Wi-Fi {wifi}", { guest: "Riya" })).toBe("Hi Riya, Wi-Fi {wifi}");
    expect(waLink("98765 43210", "hi there")).toBe("https://wa.me/919876543210?text=hi%20there");
  });
  it("quotes CSV cells", () => { expect(toCsv([["a,b", 'say "hi"', 3]])).toBe('"a,b","say ""hi""",3'); });
});

describe("ID and phone checks", () => {
  it("Aadhaar: 12 digits with a valid check digit", () => {
    expect(checkId("Aadhaar", "2341 2341 2346")).toEqual({ value: "2341 2341 2346" });
    expect(checkId("Aadhaar", "234123412346").value).toBe("2341 2341 2346");
    expect(checkId("Aadhaar", "2341 2341 234").error).toMatch(/12 digits \(this has 11\)/);
    expect(checkId("Aadhaar", "2341 2341 2347").error).toMatch(/valid Aadhaar/);
    expect(checkId("Aadhaar", "1341 2341 2346").error).toBeTruthy(); // can't start with 0 or 1
    expect(checkId("Aadhaar", "2341-abcd-2346").error).toMatch(/only digits/);
  });
  it("PAN, voter ID, driving licence, passport", () => {
    expect(checkId("PAN", "abcde1234f")).toEqual({ value: "ABCDE1234F" });
    expect(checkId("PAN", "ABCD1234F").error).toBeTruthy();
    expect(checkId("Voter ID", "ABC 1234567")).toEqual({ value: "ABC1234567" });
    expect(checkId("Voter ID", "AB12345678").error).toBeTruthy();
    expect(checkId("Driving licence", "PB65 20110012345")).toEqual({ value: "PB6520110012345" });
    expect(checkId("Driving licence", "12345").error).toBeTruthy();
    expect(checkId("Passport", "a1234567")).toEqual({ value: "A1234567" });
    expect(checkId("Passport", "123456789", { indian: true }).error).toBeTruthy();
    expect(checkId("Passport", "123456789", { indian: false })).toEqual({ value: "123456789" });
    expect(checkId("Aadhaar", "")).toEqual({ value: "" });
  });
  it("phones and emails", () => {
    expect(checkPhone("+91 98765-43210")).toEqual({ value: "98765 43210" });
    expect(checkPhone("098765 43210")).toEqual({ value: "98765 43210" });
    expect(checkPhone("5876543210").error).toBeTruthy();
    expect(checkPhone("+44 7700 900123")).toEqual({ value: "+447700900123" });
    expect(checkEmail("A@B.co").value).toBe("a@b.co");
    expect(checkEmail("nope").error).toBeTruthy();
  });
  it("required fields apply to the main guest unless set for everyone", () => {
    const g = { name: "A", idType: "Aadhaar", idNumber: "" };
    expect(Object.keys(checkGuest(g, { required: ["phone", "id", "idFront"], all: false, main: true }))).toEqual(["phone", "idNumber", "idFront"]);
    expect(checkGuest(g, { required: ["phone", "id", "idFront"], all: false, main: false })).toEqual({});
    expect(Object.keys(checkGuest(g, { required: ["phone", "id", "address"], all: true, main: false }))).toEqual(["address", "idNumber"]);
    expect(checkGuest(g, { required: ["id", "idFront"], all: false, main: true, hadId: true, hadPhotos: ["front"] })).toEqual({});
    // The host's ID count decides the ID fields on their own: needed for guest 2 when IDs are needed from all guests…
    expect(Object.keys(checkGuest(g, { required: ["phone", "id", "idFront", "address"], all: false, main: false, idRequired: idNeeded(1, 0) }))).toEqual(["idNumber", "idFront"]);
    // …optional for guest 3 when only the first 2 must give one (formats are still checked).
    expect(checkGuest(g, { required: ["id", "idFront"], all: true, main: false, idRequired: idNeeded(2, 2) })).toEqual({});
    expect(Object.keys(checkGuest({ ...g, idType: "Aadhaar", idNumber: "1234" }, { required: ["id"], all: true, main: false, idRequired: false }))).toEqual(["idNumber"]);
    expect([idNeeded(5, 0), idNeeded(0, 1), idNeeded(1, 1), idNeeded(1, 2)]).toEqual([true, true, false, true]);
    expect([cleanIdGuests(undefined), cleanIdGuests(-3), cleanIdGuests("2"), cleanIdGuests(99)]).toEqual([0, 0, 2, 10]);
    // A booking's own choice wins over the account default; blank uses the default.
    expect([bookingIdGuests("", 2), bookingIdGuests(undefined, 2), bookingIdGuests("0", 2), bookingIdGuests("3", 0)]).toEqual([2, 2, 0, 3]);
    expect([idGuestsLabel(0), idGuestsLabel(1), idGuestsLabel(4)]).toEqual(["All guests", "Main guest only", "First 4 guests"]);
  });
});

describe("account statement", () => {
  const items = [
    { id: "l1", kind: "listing", name: "Pine View" },
    { id: "b0", kind: "booking", listingId: "l1", start: "2026-10-20", end: "2026-10-22", payout: 4000, status: "confirmed", guestName: "Old", source: "Airbnb" },
    { id: "e0", kind: "expense", listingId: "l1", date: "2026-10-25", amount: 1500, category: "Cleaning" },
    { id: "b1", kind: "booking", listingId: "l1", start: "2026-11-05", end: "2026-11-08", payout: 9000, platformFee: 450, status: "confirmed", guestName: "Riya", source: "Airbnb" },
    { id: "bx", kind: "booking", listingId: "l1", start: "2026-11-06", end: "2026-11-07", payout: 5000, status: "cancelled" },
    { id: "e1", kind: "expense", listingId: "", date: "2026-11-05", amount: 800, category: "Internet", vendor: "Airtel" },
    { id: "i1", kind: "income", listingId: "l1", date: "2026-11-10", amount: 500, source: "Extra bed" },
    { id: "m1", kind: "maint", listingId: "l1", date: "2026-11-12", cost: 1200, title: "Geyser", status: "done" },
    { id: "m2", kind: "maint", listingId: "l1", date: "2026-11-13", cost: 9999, title: "Paint", status: "planned" },
    { id: "e2", kind: "expense", listingId: "l1", date: "2026-12-01", amount: 300, category: "Laundry" },
  ] as Rec[];
  it("opening balance, running balance and closing balance", () => {
    const st = buildStatement(items, "2026-11-01", "2026-11-30");
    expect(st.opening).toBe(2500);
    expect(st.rows.map((r) => [r.date, r.title, r.moneyIn, r.moneyOut, r.balance])).toEqual([
      ["2026-11-05", "Booking: Riya", 9000, 0, 11500],
      ["2026-11-05", "Internet", 0, 800, 10700],
      ["2026-11-10", "Extra bed", 500, 0, 11200],
      ["2026-11-12", "Repair: Geyser", 0, 1200, 10000],
    ]);
    expect(st.rows[0].sub).toBe("Airbnb · 3 nights · fee ₹450");
    expect(st).toMatchObject({ moneyIn: 9500, moneyOut: 2000, closing: 10000 });
    expect(inr(-12000)).toBe("−₹12,000");
  });
  it("one listing leaves out shared expenses", () => {
    const st = buildStatement(items, "2026-11-01", "2026-11-30", { listingId: "l1" });
    expect(st.rows.some((r) => r.title === "Internet")).toBe(false);
    expect(st.closing).toBe(2500 + 9000 + 500 - 1200);
  });
});

describe("guest ID, phone and email checks while typing", () => {
  it("says right or wrong as the guest types, and nothing for an empty field", () => {
    expect(checkTyped("idNumber", { idType: "Aadhaar", idNumber: "2341 2341 2346" })).toEqual({ ok: true });
    expect(checkTyped("idNumber", { idType: "Aadhaar", idNumber: "2341 23" }).error).toMatch(/12 digits \(this has 6\)/);
    expect(checkTyped("idNumber", { idType: "PAN", idNumber: "abcde1234f" }).ok).toBe(true);
    expect(checkTyped("idNumber", { idType: "Aadhaar", idNumber: "  " })).toEqual({ ok: false });
    expect(checkTyped("phone", { phone: "98765 43210" }).ok).toBe(true);
    expect(checkTyped("phone", { phone: "12345" }).error).toBeTruthy();
    expect(checkTyped("email", { email: "a@b" }).error).toBeTruthy();
  });
  it("uses the nationality for passports, like the check on send", () => {
    expect(checkTyped("idNumber", { idType: "Passport", idNumber: "X12345" }).error).toMatch(/Indian passport/);
    expect(checkTyped("idNumber", { idType: "Passport", idNumber: "X12345", nationality: "French" }).ok).toBe(true);
    expect(checkTyped("passport", { passport: "X12345", nationality: "French" }).ok).toBe(true);
  });
  it("gives the same message as the check on send", () => {
    const g = { name: "Asha", idType: "Aadhaar", idNumber: "2341 2341 2347", phone: "123", email: "x@", passport: "zz" };
    const onSend = checkGuest(g, { required: [], all: true, main: true });
    for (const k of TYPED_CHECKS) expect(checkTyped(k, g).error).toBe(onSend[k]);
  });
});

describe("what only Airbnb's booking page shows", () => {
  const b = { id: "b1", kind: "booking", source: "Airbnb", ref: "HMABCD1234", status: "confirmed", start: "2026-12-25", end: "2026-12-26", payout: 2900 } as unknown as Rec;
  it("links to the stay only for Airbnb bookings with a real code", () => {
    expect(airbnbStayUrl(b)).toBe("https://www.airbnb.com/hosting/stay/HMABCD1234");
    expect(airbnbStayUrl({ ...b, source: "Direct" })).toBe("");
    expect(airbnbStayUrl({ ...b, ref: "" })).toBe("");
    expect(airbnbStayUrl({ ...b, ref: "HM12/../../x" })).toBe("");
  });
  it("reads the last 4 digits calendar sync left in the notes", () => {
    expect(syncedLast4("Late arrival\nPhone ends 4417 (from Airbnb)")).toBe("4417");
    expect(syncedLast4("Call 4417")).toBe("");
    expect(syncedLast4(undefined)).toBe("");
  });
  it("asks for the number until just after checkout, and only while it's missing", () => {
    expect(wantsAirbnbPhone(b, "", "2026-12-20")).toBe(true);
    expect(wantsAirbnbPhone(b, "", "2026-12-28")).toBe(true);
    expect(wantsAirbnbPhone(b, "", "2026-12-29")).toBe(false);
    expect(wantsAirbnbPhone(b, "98765 43210", "2026-12-20")).toBe(false);
    expect(wantsAirbnbPhone({ ...b, status: "cancelled" }, "", "2026-12-20")).toBe(false);
    expect(wantsAirbnbPhone({ ...b, status: "blocked" }, "", "2026-12-20")).toBe(false);
  });
  it("keeps tax held back out of income, and off what reaches the bank", () => {
    const taxed = { ...b, taxHeld: 3 } as Rec;
    expect(bookingIncome(taxed)).toBe(2900);
    expect(bankPayout(taxed)).toBe(2897);
    expect(bankPayout(b)).toBe(2900);
    expect(cleanRecord("booking", { taxHeld: "3.5" }, () => true)).toEqual({ taxHeld: 3.5 });
  });
});
