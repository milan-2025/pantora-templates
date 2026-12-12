import { describe, expect, it } from "vitest";
import { istMinutes, plannerIcs } from "@/lib/planner/calendar";
import type { State } from "@/lib/planner/core";

const state = {
  settings: { date: "2027-02-20", start: "2026-02-20" },
  functions: [
    { id: "f1", name: "Sangeet", date: "2027-02-18", time: "19:00", venue: "Lawns, Jaipur", dress: "Pastels" },
    { id: "f2", name: "Wedding", date: "2027-02-20", venue: "Hall" },
    { id: "f3", name: "Roka", active: "No", date: "2026-11-01" },
  ],
  runsheet: [
    { id: "r1", fn: "Sangeet", time: "19:00", activity: "Welcome drinks", who: "Mama ji", loc: "Gate" },
    { id: "r2", fn: "Sangeet", time: "7:30 pm", activity: "Family dances" },
    { id: "r3", fn: "Wedding", time: "", activity: "No time, left out" },
  ],
  tasks: [
    { id: "t1", task: "Book DJ", who: "Mama ji", daysBefore: 30, priority: "High" },
    { id: "t2", task: "Cards", who: "Priya", daysBefore: 60 },
    { id: "t3", task: "Done one", who: "Mama ji", daysBefore: 10, status: "Done" },
  ],
  payments: [
    { id: "p1", payee: "Caterer", desc: "Advance", amount: 50000, due: "2027-01-10" },
    { id: "p2", payee: "DJ", amount: 5000, due: "2027-01-12", status: "Paid" },
  ],
} as unknown as State;
const base = { name: "Asha & Ravi, wedding", payments: true, today: "2026-12-12", url: "https://example.com/planner", now: new Date("2026-12-12T00:00:00Z") };
const events = (ics: string) => ics.split("BEGIN:VEVENT").slice(1).map((e) => e.replace(/\r\n /g, ""));

describe("wedding calendar", () => {
  it("reads planner times as India time", () => {
    const day = Date.UTC(2027, 1, 18) / 864e5;
    expect(istMinutes(day, "19:00")).toBe(day * 1440 + 19 * 60 - 330);
    expect(istMinutes(day, "7:30 pm")).toBe(day * 1440 + 19 * 60 + 30 - 330);
    expect(istMinutes(day, "12:15 am")).toBe(day * 1440 + 15 - 330);
    expect(istMinutes(day, "")).toBeNull();
    expect(istMinutes(day, "25:00")).toBeNull();
  });

  it("has functions, run sheet, open tasks and unpaid payments", () => {
    const ics = plannerIcs(state, base);
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("X-WR-CALNAME:Asha & Ravi\\, wedding");
    const ev = events(ics);
    const sangeet = ev.find((e) => e.includes("SUMMARY:🎊 Sangeet"))!;
    expect(sangeet).toContain("DTSTART:20270218T133000Z"); // 7 pm India time
    expect(sangeet).toContain("LOCATION:Lawns\\, Jaipur");
    expect(ev.find((e) => e.includes("SUMMARY:🎊 Wedding"))).toContain("DTSTART;VALUE=DATE:20270220");
    expect(ics).not.toContain("Roka");
    const drinks = ev.find((e) => e.includes("Welcome drinks"))!;
    expect(drinks).toContain("DTEND:20270218T140000Z"); // until the next item at 7:30
    expect(drinks).toContain("Responsible: Mama ji");
    expect(ics).not.toContain("No time, left out");
    expect(ev.find((e) => e.includes("Book DJ"))).toContain("DTSTART;VALUE=DATE:20270121");
    expect(ics).toContain("Cards · Priya");
    expect(ics).not.toContain("Done one");
    expect(ics).toContain("SUMMARY:💳 Pay ₹50\\,000 Caterer · Advance");
    expect(ics).not.toContain("₹5\\,000");
    expect(ev).toHaveLength(7);
  });

  it("lists only my tasks once I picked my name, and leaves out payments when asked", () => {
    const ics = plannerIcs(state, { ...base, me: "mama JI", payments: false });
    expect(ics).toContain("SUMMARY:✅ Book DJ\r\n");
    expect(ics).not.toContain("Cards");
    expect(ics).not.toContain("💳");
  });

  it("keeps every line within 75 bytes", () => {
    const long = { ...state, tasks: [{ id: "x", task: "शादी के कार्ड छपवाना और बाँटना ".repeat(8), daysBefore: 5 }] } as unknown as State;
    for (const line of plannerIcs(long, base).split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });
});
