import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { findAmount, findDate, findDates, fromAirbnb, htmlToText, icalCode, mailAddress, mailUpdate, parseMail, tokenFromAddress } from "../lib/hostbook/mail";

// Sample emails written in Airbnb's usual wording (labels, confirmation code). Not copies of real emails.
const confirmed = {
  to: "b-k2m9x7q4ab12@in.pandoratemplates.com",
  from: "Airbnb <automated@airbnb.com>",
  subject: "Reservation confirmed - Riya Sharma arrives Dec 12",
  date: "Thu, 20 Nov 2026 10:00:00 +0530",
  text: [
    "New booking confirmed! Riya arrives Dec 12.",
    "Pine View 2BHK",
    "Check-in", "Sat, Dec 12", "2:00 PM",
    "Checkout", "Tue, Dec 15", "11:00 AM",
    "Guests", "2 adults, 1 child",
    "Confirmation code", "HMABC12345",
    "Guest paid",
    "₹3,500.00 x 3 nights ₹10,500.00",
    "Cleaning fee ₹800.00",
    "Guest service fee ₹1,594.00",
    "Total (INR) ₹12,894.00",
    "Host payout",
    "Host service fee (3.0% + GST) -₹391.62",
    "You earn ₹10,908.38",
  ].join("\n"),
  dmarcPass: true,
};

// Real Airbnb email layouts (from a host's inbox, Nov 2026), with names, codes, listing numbers and messages replaced.
const fx = (f: string) => readFileSync(join(__dirname, "fixtures", "airbnb", f), "utf8");
const real = (file: string, subject: string, date = "2026-11-27T15:26:57Z") => ({ to: "b-k2m9x7q4ab12@in.pandoratemplates.com", from: "Airbnb <automated@airbnb.com>", subject, date, text: fx(file), dmarcPass: true });

describe("reading Airbnb's real booking emails", () => {
  it("confirmation (2026 layout)", () => {
    expect(parseMail(real("confirmed.txt", "Reservation confirmed - Riya Sharma arrives Dec 1"))).toMatchObject({
      source: "Airbnb", kind: "confirmed", code: "HMTEST0001", roomId: "1111111111111111111", guestName: "Riya Sharma",
      start: "2026-12-01", end: "2026-12-03", adults: 5, children: 2,
      gross: 12512.44, taxes: 595.84, platformFee: 1847.07, payout: 10069.53, cleaningFee: 0,
    });
  });

  it("confirmation (day-first dates, whole rupees, occupancy taxes)", () => {
    expect(parseMail(real("confirmed-2025.txt", "Reservation confirmed - Vikram Mehta arrives 26 Feb", "2026-02-26T15:38:11Z"))).toMatchObject({
      kind: "confirmed", code: "HMTEST0002", roomId: "2222222222222222222", guestName: "Vikram Mehta", start: "2026-02-26", end: "2026-02-27",
      adults: 1, gross: 1000.64, taxes: 47.64, platformFee: 147.72, payout: 805.28,
    });
  });

  it("booking request", () => {
    expect(parseMail(real("request.txt", "Pending: Reservation Request at The Calm Stay - A Peaceful 2 BHK Only for families for Nov 28 – 30, 2026", "2026-11-28T15:06:15Z"))).toMatchObject({
      kind: "request", code: "HMTEST0003", guestName: "Ananya", start: "2026-11-28", end: "2026-11-30", adults: 4, potentialPayout: 4740, payout: 0,
    });
  });

  it("cancellation", () => {
    expect(parseMail(real("canceled.txt", "Canceled: Reservation HMTEST0004 for Nov 29 – Dec 8, 2026", "2026-07-25T06:09:31Z"))).toMatchObject({
      kind: "cancelled", code: "HMTEST0004", roomId: "4444444444444444444", start: "2026-11-29", end: "2026-12-08",
    });
    // Older wording and day-first ranges.
    expect(parseMail({ ...real("canceled.txt", "Cancelled: Reservation HMTEST0004 for 12–30 Mar 2026"), text: "Reservation HMTEST0004" })).toMatchObject({ kind: "cancelled", start: "2026-03-12", end: "2026-03-30" });
  });

  it("a request across two months, and an older cancellation layout", () => {
    const req = fx("request.txt").replace("Sat, Nov 28 Mon, Nov 30", "Sat, Oct 31 Sun, Nov 1");
    expect(parseMail({ ...real("request.txt", "Pending: Reservation Request at The Calm Stay for Oct 31 – Nov 1, 2026", "2026-10-30T14:44:26Z"), text: req })).toMatchObject({ start: "2026-10-31", end: "2026-11-01" });
    const old = "RESERVATION CANCELLED\nhttps://www.airbnb.co.in/hosting/reservations/canceled?confirmationCode=HMTEST0006&email_cta=x The Calm Stay\nListing #6666666666666666666\n14–15 Dec, 2 guests";
    expect(parseMail({ ...real("canceled.txt", "Cancelled: Reservation HMTEST0006 for 14–15 Dec 2025", "2025-12-09T04:56:03Z"), text: old })).toMatchObject({
      kind: "cancelled", code: "HMTEST0006", roomId: "6666666666666666666", start: "2025-12-14", end: "2025-12-15",
    });
  });

  it("'Reservation updated' carries only the code", () => {
    expect(parseMail(real("updated.txt", "Reservation updated", "2026-06-26T07:24:34Z"))).toMatchObject({ kind: "changed", code: "HMTEST0005", start: "", end: "" });
  });

  it("guest-chat digests and reminders aren't booking changes", () => {
    const digest = parseMail({ ...real("message-digest.txt", "RE: Reservation for The Calm Stay - A Peaceful 2 BHK Only for families, Nov 28 – 30"), from: "Airbnb <express@airbnb.com>" });
    expect(digest).toMatchObject({ kind: "other", code: "" });
    expect(parseMail(real("confirmed.txt", "Reservation reminder: Riya is coming soon!")).kind).toBe("other");
    expect(parseMail({ ...real("updated.txt", "Manav has cancelled their ₹10,000 INR reimbursement request"), text: "No code here" }).kind).toBe("other");
  });
});

describe("reading Airbnb booking emails", () => {
  it("reads a confirmation: guest, dates, guests, money, code", () => {
    const p = parseMail(confirmed);
    expect(p).toMatchObject({
      source: "Airbnb", kind: "confirmed", code: "HMABC12345", guestName: "Riya Sharma", start: "2026-12-12", end: "2026-12-15",
      adults: 2, children: 1, cleaningFee: 800, platformFee: 391.62, payout: 10908.38, gross: 12894,
    });
  });

  it("reads the same email from HTML, and through a manual forward", () => {
    const html = confirmed.text.split("\n").map((l) => `<tr><td>${l.replace("₹", "&#8377;")}</td></tr>`).join("");
    const p = parseMail({ ...confirmed, text: "", html: `<table>${html}</table>`, subject: "Fwd: " + confirmed.subject, from: "Akhil <me@gmail.com>" });
    expect(p).toMatchObject({ kind: "confirmed", code: "HMABC12345", payout: 10908.38, start: "2026-12-12" });
  });

  it("knows cancellations, changes and requests", () => {
    expect(parseMail({ ...confirmed, subject: "Reservation HMABC12345 canceled", text: "Your reservation HMABC12345 was canceled." }).kind).toBe("cancelled");
    expect(parseMail({ ...confirmed, subject: "Reservation altered: Riya Sharma" }).kind).toBe("changed");
    expect(parseMail({ ...confirmed, subject: "Booking request from Riya Sharma" }).kind).toBe("request");
  });

  it("skips emails that aren't Airbnb's", () => {
    expect(parseMail({ to: confirmed.to, from: "shop@example.com", subject: "Your order", text: "Thanks for shopping" }).source).toBe("");
  });

  it("reads Gmail's forwarding confirmation code", () => {
    const p = parseMail({ to: confirmed.to, from: "Gmail Team <forwarding-noreply@google.com>", subject: "(#123456789) Gmail Forwarding Confirmation - Receive Mail from host@gmail.com", text: "Confirmation code: 123456789" });
    expect(p).toMatchObject({ kind: "gmail-confirm", gmailCode: "123456789", gmailFor: "host@gmail.com" });
  });

  it("reads the link from Gmail's newer, code-less forwarding email", () => {
    const html = `<p>To allow host@gmail.com to automatically forward mail to your address, please click the link below:</p><a href="https://mail-settings.google.com/mail/vf-%5BANGjdJ_abc%5D-xyz?a=1&amp;b=2">https://mail-settings.google.com/mail/vf-...</a>`;
    const p = parseMail({ to: confirmed.to, from: "Gmail Team <forwarding-noreply@google.com>", subject: "(Gmail Forwarding Confirmation - Receive Mail from host@gmail.com)", text: "", html });
    expect(p).toMatchObject({ kind: "gmail-confirm", gmailCode: "", gmailFor: "host@gmail.com", gmailLink: "https://mail-settings.google.com/mail/vf-%5BANGjdJ_abc%5D-xyz?a=1&b=2" });
    expect(parseMail({ to: confirmed.to, from: "forwarding-noreply@google.com", subject: "Gmail Forwarding Confirmation", text: "click https://evil.example/mail/vf-x" }).gmailLink).toBe("");
  });

  it("only trusts emails Cloudflare checked as really from airbnb.com", () => {
    expect(fromAirbnb(confirmed)).toBe(true);
    expect(fromAirbnb({ ...confirmed, dmarcPass: false })).toBe(false);
    expect(fromAirbnb({ ...confirmed, from: "airbnb-support@evil.example" })).toBe(false);
    expect(fromAirbnb({ ...confirmed, dmarcPass: false, authResults: ["mx.google.com; dkim=pass header.i=@airbnb.com header.s=s1"] })).toBe(true);
  });

  it("reads dates and amounts in the common formats", () => {
    const ref = new Date("2026-11-20T00:00:00Z");
    expect(findDate("Sat, Dec 12", ref)).toBe("2026-12-12");
    expect(findDate("12 January 2027", ref)).toBe("2027-01-12");
    expect(findDate("Jan 3", ref)).toBe("2027-01-03"); // no year: the next Jan 3
    expect(findDates("Tue, Dec 1 Thu, Dec 3", ref)).toEqual(["2026-12-01", "2026-12-03"]);
    expect(findDates("November 28, 2026 November 30, 2026", ref)).toEqual(["2026-11-28", "2026-11-30"]);
    expect(findAmount("You earn ₹10,908.38")).toBe(10908.38);
    expect(findAmount("-₹391.62")).toBe(391.62);
    expect(findAmount("INR 8,400")).toBe(8400);
    expect(findAmount("2 adults")).toBe(0);
    expect(htmlToText("<p>Total&nbsp;&#8377;1,200</p>")).toContain("Total ₹1,200");
  });

  it("finds the code in Airbnb's calendar description, and the token in the address", () => {
    expect(icalCode("Reservation URL: https://www.airbnb.com/hosting/reservations/details/HMXY12AB34\nPhone Number (Last 4 Digits): 1234")).toBe("HMXY12AB34");
    expect(tokenFromAddress(`HostBook <${mailAddress("k2m9x7q4ab12")}>`)).toBe("k2m9x7q4ab12");
    expect(tokenFromAddress("someone@else.com")).toBe("");
  });
});

describe("filling a booking from an email", () => {
  const p = parseMail(confirmed);

  it("fills empty fields and keeps what the host typed", () => {
    const { set, filled } = mailUpdate({ guestName: "Reserved", payout: 9000, start: "2026-12-12", end: "2026-12-15" }, p);
    expect(set).toMatchObject({ guestName: "Riya Sharma", adults: 2, children: 1, cleaningFee: 800, ref: "HMABC12345" });
    expect(set).not.toHaveProperty("payout"); // the host's own payout figure stays
    expect(filled).not.toHaveProperty("payout");
  });

  it("updates its own earlier values when Airbnb sends a change", () => {
    const first = mailUpdate({}, p);
    const booking = { ...first.set, mailFilled: first.filled, start: "2026-12-12", end: "2026-12-15" };
    const changed = parseMail({ ...confirmed, subject: "Reservation altered: Riya Sharma", text: confirmed.text.replace("Tue, Dec 15", "Wed, Dec 16").replace("2 adults, 1 child", "3 adults").replace("₹10,908.38", "₹14,100.00") });
    const { set } = mailUpdate(booking, changed);
    expect(set).toMatchObject({ end: "2026-12-16", adults: 3, payout: 14100 });
  });

  it("cancels", () => {
    expect(mailUpdate({ status: "confirmed" }, { ...p, kind: "cancelled" }).set.status).toBe("cancelled");
  });
});
