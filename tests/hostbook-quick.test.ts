import { describe, it, expect } from "vitest";
import type { Rec } from "@/lib/hostbook/core";
import { applyId, fillFromId, isQuickName, matchGuest, quickBookings, quickName, readIdText, realName, sameName, stillNeeds, undoFill, type IdRead } from "@/lib/hostbook/quick";

// Made-up people and numbers; 2341 2341 2346 only has a valid check digit.
const today = "2026-12-22";
const read = (t: string) => readIdText(t, today);

describe("reading an ID", () => {
  it("Aadhaar front: name above the date of birth, with Hindi read as noise", () => {
    const r = read("HRA WHR\nGovernment of India\nafar FAR\nAsha Rao\nTF fafa/DOB: 14/08/1990\nAfeett / FEMALE\n2341 2341 2346\nVID : 9123 4567 8901 2345");
    expect(r).toMatchObject({ idType: "Aadhaar", idNumber: "2341 2341 2346", name: "Asha Rao", gender: "Female", age: 36, back: false });
  });
  it("never takes the VID or a number with a wrong check digit", () => {
    expect(read("Government of India\nAsha Rao\nDOB: 14/08/1990\nVID : 2341 2341 2346 2345\nAadhaar").idNumber).toBe("");
    expect(read("Aadhaar\nAsha Rao\nDOB: 14/08/1990\n2341 2341 2345").idNumber).toBe("");
  });
  it("a masked Aadhaar gives the name but no number", () => {
    expect(read("Government of India\nAsha Rao\nDOB: 14/08/1990\nMALE\nXXXX XXXX 2346")).toMatchObject({ idType: "Aadhaar", idNumber: "", name: "Asha Rao" });
  });
  it("Aadhaar back is known as a back, with no made-up name", () => {
    const r = read("Unique Identification Authority of India\nAddress: D/O Mohan Rao, House 12, Sector 20,\nPanchkula, Haryana - 134116\n2341 2341 2346");
    expect(r).toMatchObject({ idType: "Aadhaar", idNumber: "2341 2341 2346", back: true, name: "" });
  });
  it("PAN: new cards with labels, old cards without, and look-alike letters", () => {
    expect(read("INCOME TAX DEPARTMENT GOVT. OF INDIA\nPermanent Account Number Card\nABCDE1234F\nam / Name\nRAVI KUMAR\nfar @1 am / Father's Name\nMOHAN KUMAR\nDate of Birth\n02/01/1985"))
      .toMatchObject({ idType: "PAN", idNumber: "ABCDE1234F", name: "Ravi Kumar", age: 41 });
    expect(read("INCOME TAX DEPARTMENT\nRAVI KUMAR\nMOHAN KUMAR\n02/01/1985\nPermanent Account Number\nABCDEI234F")).toMatchObject({ idNumber: "ABCDE1234F", name: "Ravi Kumar" });
  });
  it("Voter ID and driving licence: the holder, not the father or husband", () => {
    expect(read("ELECTION COMMISSION OF INDIA\nABC1234567\nName : Sunita Devi\nHusband's Name : Ram Lal\nGender : Female")).toMatchObject({ idType: "Voter ID", idNumber: "ABC1234567", name: "Sunita Devi", gender: "Female" });
    expect(read("INDIAN UNION DRIVING LICENCE\nDL No : PB65 20110012345\nName : GURPREET SINGH\nS/D/W of : HARJIT SINGH\nDate of Birth : 05-06-1992")).toMatchObject({ idType: "Driving licence", idNumber: "PB6520110012345", name: "Gurpreet Singh", age: 34 });
  });
  it("passport: the two lines at the bottom, for any country", () => {
    const r = read("PASSPORT\nP<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898902C36UTO7408122F1204159ZE184226B<<<<<10");
    expect(r).toMatchObject({ idType: "Passport", idNumber: "L898902C3", name: "Anna Maria Eriksson", gender: "Female", age: 52, nationality: "UTO", passportExpiry: "2012-04-15" });
    // One wrong character: the number is left for the host to type.
    expect(read("P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL898903C36UTO7408122F1204159ZE184226B<<<<<10").idNumber).toBe("");
  });
  it("passport: specks, spaces and look-alike letters don't stop it, and the name alone still counts", () => {
    expect(read("P<UTOERIKSSON<<ANNA<MARIA<<<<<<<<<<<<<<<<<<<\nL.898902C36UT07408122F 1204159ZE184226B<<<<<10")).toMatchObject({ idNumber: "L898902C3", nationality: "UTO", age: 52 });
    expect(read("P<INDKUMAR<<RAVI<<<<<<<<<<<<<<<<<<<<<<<<<<<\n#### smudge")).toMatchObject({ idType: "Passport", idNumber: "", name: "Ravi Kumar", nationality: "Indian" });
  });
  it("gives nothing for a photo that isn't an ID", () => {
    expect(read("")).toMatchObject({ idType: "", idNumber: "", name: "" });
    expect(read("Welcome to our Hotel\nWifi Password\nThank You")).toMatchObject({ idType: "", idNumber: "", name: "" });
  });
});

const rec = (x: Partial<Rec>) => x as Rec;
const g = (id: string, x: Partial<Rec> = {}) => rec({ id, kind: "guest", ...x });
const b = (id: string, start: string, end: string, x: Partial<Rec> = {}) => rec({ id, kind: "booking", status: "confirmed", start, end, ...x });

describe("quick check-in: which stay", () => {
  const withId = g("done", { idPhotos: [{ side: "front" }] });
  const find = (id: string) => (id === "done" ? withId : undefined);
  it("suggests today's arrival, and lists people already here and tomorrow's", () => {
    const r = quickBookings([b("later", "2026-12-25", "2026-12-26"), b("tomorrow", "2026-12-23", "2026-12-24"), b("here", "2026-12-18", "2026-12-24"), b("now", today, "2026-12-24"), b("left", "2026-12-20", today), b("off", today, "2026-12-23", { status: "cancelled" })], find, today);
    expect(r.list.map((x) => x.id)).toEqual(["now", "tomorrow", "here"]);
    expect(r.suggested?.id).toBe("now");
  });
  it("suggests last night's arrival after midnight, but not a stay whose ID is in, nor tomorrow's", () => {
    expect(quickBookings([b("late", "2026-12-21", "2026-12-23")], find, today).suggested?.id).toBe("late");
    expect(quickBookings([b("in", today, "2026-12-23", { guestId: "done" }), b("tomorrow", "2026-12-23", "2026-12-24")], find, today).suggested).toBeNull();
  });
  it("doesn't suggest a stay already saved without an ID, so the next walk-in isn't added to it", () => {
    const hurried = (id: string) => (id === "ravi" ? g("ravi", { name: "Ravi", needsDetails: true }) : undefined);
    expect(quickBookings([b("in", today, "2026-12-23", { guestId: "ravi" })], hurried, today).suggested).toBeNull();
  });
});

describe("quick check-in: which guest", () => {
  const none = new Set<string>();
  const p = (x: Partial<{ name: string; idNumber: string; phone: string }>) => ({ name: "", idNumber: "", phone: "", ...x });
  it("finds a returning guest by ID number or phone", () => {
    const list = [g("a", { name: "Asha Rao", phone: "98765 43210", idNumber: "2341 2341 2346" })];
    expect(matchGuest(p({ idNumber: "234123412346" }), list, null, false, none)?.id).toBe("a");
    expect(matchGuest(p({ phone: "+91 98765 43210" }), list, null, true, none)?.id).toBe("a");
    expect(matchGuest(p({ phone: "9876543210", name: "Mohan Lal" }), list, null, true, none)).toBeNull(); // shared family phone
    expect(matchGuest(p({ phone: "9876543210" }), list, null, true, new Set(["a"]))).toBeNull();
  });
  it("fills in the person the booking is under, unless the ID is someone else's", () => {
    const list = [g("r", { name: "Ravi" })], bk = b("x", today, "2026-12-23", { guestId: "r" });
    expect(matchGuest(p({ name: "Ravi Kumar" }), list, bk, true, none)?.id).toBe("r");
    expect(matchGuest(p({}), list, bk, true, none)?.id).toBe("r");
    expect(matchGuest(p({ name: "Sunita Devi" }), list, bk, true, none)).toBeNull();
    expect(matchGuest(p({}), list, bk, false, none)).toBeNull();
    expect(matchGuest(p({ name: "Ravi Kumar" }), list, bk, false, none)?.id).toBe("r");
  });
  it("names: skipped ones are recognised, and platform stand-ins aren't names", () => {
    expect(quickName(0, today)).toBe("Guest 22 Dec");
    expect(quickName(1, today)).toBe("Guest 2, 22 Dec");
    expect(isQuickName("Guest 2, 22 Dec")).toBe(true);
    expect(isQuickName("Guest Kumar")).toBe(false);
    expect(realName("Reserved")).toBe("");
    expect(sameName("RAVI KUMAR", "Ravi")).toBe(true);
    expect(stillNeeds({ name: "Guest 22 Dec", idNumber: "x" })).toBe(true);
    expect(stillNeeds({ name: "Asha", idMasked: "•••• 2346" })).toBe(false);
  });
});

describe("filling a form from an ID", () => {
  const id = (x: Partial<IdRead>): IdRead => ({ idType: "Aadhaar", idNumber: "2341 2341 2346", name: "Asha Rao", gender: "Female", age: 36, nationality: "", passportExpiry: "", back: false, ...x });
  const passport = id({ idType: "Passport", idNumber: "X1234567", nationality: "British", passportExpiry: "2030-01-31" });
  it("fills what's empty and keeps what was typed", () => {
    expect(fillFromId({ name: "", idType: "PAN", idNumber: "", nationality: "" }, id({}))).toEqual({ name: "Asha Rao", gender: "Female", age: "36", idType: "Aadhaar", idNumber: "2341 2341 2346", nationality: "Indian" });
    expect(fillFromId({ name: "Asha", gender: "Other", age: 40, idType: "PAN", idNumber: "ABCDE1234F", nationality: "Indian" }, id({}))).toEqual({});
    // Stand-in names aren't something the host typed.
    expect(fillFromId({ name: "Guest 22 Dec" }, id({})).name).toBe("Asha Rao");
    expect(fillFromId({ name: "Reserved" }, id({})).name).toBe("Asha Rao");
  });
  it("a foreign passport also fills the passport fields, unless another country was typed", () => {
    expect(fillFromId({ nationality: "Indian" }, passport)).toMatchObject({ idType: "Passport", idNumber: "X1234567", nationality: "British", passport: "X1234567", passportExpiry: "2030-01-31" });
    expect(fillFromId({ nationality: "Irish" }, passport)).not.toHaveProperty("nationality");
    expect(fillFromId({ nationality: "Indian" }, id({ idType: "Passport", idNumber: "A1234567", nationality: "Indian" }))).not.toHaveProperty("passport");
  });
  it("keeps a saved number when the photo is of the same ID, or its number can't be read", () => {
    expect(fillFromId({ idType: "Aadhaar", idMasked: "•••• 2346" }, id({}))).not.toHaveProperty("idNumber");
    expect(fillFromId({ idType: "Aadhaar", idMasked: "•••• 2346" }, id({ idType: "PAN", idNumber: "" }))).not.toHaveProperty("idType");
    expect(fillFromId({ idType: "Aadhaar", idMasked: "•••• 9999" }, id({}))).toMatchObject({ idNumber: "2341 2341 2346" });
  });
  it("taking a photo out takes back what it filled in, but not what was edited since", () => {
    const start = { name: "", gender: "", idType: "PAN", idNumber: "", nationality: "Indian", age: "" };
    const f = applyId(start, id({}), "front");
    expect(undoFill({ ...f, name: "Asha R Rao" }, "front")).toMatchObject({ ...start, name: "Asha R Rao" });
    expect(undoFill(f, "back")).toBe(f);
  });
});
