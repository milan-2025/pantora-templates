import "server-only";
/**
 * HostBook booking emails (server side): each host account gets a private address, b-<token>@in.pandoratemplates.com.
 * A Cloudflare Email Worker (cloudflare/hostbook-mail) posts every email sent there to /api/hostbook/inbound, and
 * receiveMail reads it (lib/hostbook/mail.ts) and fills in the matching booking.
 *
 * Storage, all in hb_items: `mailbox:<token>` → the account; `meta:<acct>` keeps the token, the last email time and
 * Gmail's forwarding code; one `maillog` record per email (kept 30 days) with what happened to it.
 */
import { randomBytes } from "crypto";
import type { Payload } from "payload";
import { HostBookError, accessOf, items, notify, rid, type Ctx } from "./server";
import { fromAirbnb, mailAddress, mailUpdate, parseMail, tokenFromAddress, type MailIn, type ParsedMail } from "./mail";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- MongoDB documents are read loosely here
type Doc = Record<string, any>;

export const MAILLOG_DAYS = 30;
const newToken = () => randomBytes(8).toString("hex").slice(0, 12);
const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

async function tokenFor(payload: Payload, acctId: string, rotate = false): Promise<string> {
  const c = await items(payload);
  const meta: Doc | null = await c.findOne({ _id: `meta:${acctId}` });
  if (meta?.mailToken && !rotate) return meta.mailToken;
  if (meta?.mailToken) await c.deleteOne({ _id: `mailbox:${meta.mailToken}` });
  const token = newToken();
  await c.insertOne({ _id: `mailbox:${token}`, kind: "mailbox", acct: acctId, createdAt: Date.now() });
  await c.updateOne({ _id: `meta:${acctId}` }, { $set: { acct: acctId, kind: "meta", mailToken: token } }, { upsert: true });
  return token;
}

const logView = (d: Doc) => ({
  id: String(d._id), at: d.at, subject: d.subject ?? "", result: d.result, note: d.note ?? "", bookingId: d.bookingId ?? "",
  needsListing: d.result === "review" && !!d.parsed, start: d.parsed?.start ?? "", end: d.parsed?.end ?? "", guestName: d.parsed?.guestName ?? "",
});

/** HostBook → Settings → Booking emails: the address, Gmail's code, and recent emails. Owner only. */
export async function mailStatus(payload: Payload, ctx: Ctx) {
  if (ctx.role !== "owner") throw new HostBookError("Only the owner can set up booking emails", 403);
  const acctId = String(ctx.acct.id);
  const on = ctx.has("emailImport");
  const c = await items(payload);
  const token = on ? await tokenFor(payload, acctId) : "";
  const meta: Doc | null = await c.findOne({ _id: `meta:${acctId}` });
  const log: Doc[] = (await c.find({ acct: acctId, kind: "maillog" }).toArray()).sort((a: Doc, b: Doc) => b.at - a.at).slice(0, 30);
  return {
    on,
    address: token ? mailAddress(token) : "",
    lastAt: meta?.mailLastAt ?? null,
    gmail: (meta?.gmailCode || meta?.gmailLink) && Date.now() - (meta.gmailAt ?? 0) < 7 * 864e5
      ? { code: meta.gmailCode ?? "", link: meta.gmailLink ?? "", for: meta.gmailFor ?? "", at: meta.gmailAt ?? null } : null,
    log: log.map(logView),
  };
}

export async function mailRotate(payload: Payload, ctx: Ctx) {
  if (ctx.role !== "owner") throw new HostBookError("Only the owner can set up booking emails", 403);
  if (!ctx.has("emailImport")) throw new HostBookError("Booking emails aren't on your plan", 402, { reason: "feature", feature: "emailImport" });
  await tokenFor(payload, String(ctx.acct.id), true);
  return mailStatus(payload, ctx);
}

/** The host picked the listing for an email HostBook couldn't place, or chose to apply an unverified one. */
export async function mailResolve(payload: Payload, ctx: Ctx, b: Doc) {
  if (!ctx.can("bookings")) throw new HostBookError("You don't have access to bookings", 403);
  if (!ctx.has("emailImport")) throw new HostBookError("Booking emails aren't on your plan", 402, { reason: "feature", feature: "emailImport" });
  const c = await items(payload);
  const acctId = String(ctx.acct.id);
  const log: Doc | null = await c.findOne({ _id: String(b.id ?? ""), acct: acctId, kind: "maillog" });
  if (!log || log.result !== "review" || !log.parsed) throw new HostBookError("This email has already been dealt with", 404);
  if (b.dismiss === true) {
    await c.updateOne({ _id: log._id }, { $set: { result: "ignored", note: "Dismissed", parsed: null } });
    return { ok: true };
  }
  const listing: Doc | null = b.listingId ? await c.findOne({ _id: String(b.listingId), acct: acctId, kind: "listing", deleted: { $ne: true } }) : null;
  const r = await apply(payload, acctId, ctx.access.features.includes("checkin"), log.parsed as ParsedMail, { listingId: listing ? String(listing._id) : undefined, trusted: true });
  await c.updateOne({ _id: log._id }, { $set: { result: r.result, note: r.note, bookingId: r.bookingId ?? "", ...(r.result === "review" ? {} : { parsed: null }) } });
  if (r.result === "review") throw new HostBookError(r.note);
  // Remember which HostBook listing this Airbnb listing is, so its next emails go straight there.
  if (listing && (log.parsed as ParsedMail).roomId) await c.updateOne({ _id: listing._id }, { $set: { airbnbRoomId: (log.parsed as ParsedMail).roomId } });
  return { ok: true, result: r.result, bookingId: r.bookingId };
}

type Applied = { result: "updated" | "created" | "cancelled" | "request" | "review" | "ignored"; note: string; bookingId?: string };

/** Puts one read email into the account's bookings. */
async function apply(payload: Payload, acctId: string, checkin: boolean, p: ParsedMail, opts: { listingId?: string; trusted: boolean; text?: string }): Promise<Applied> {
  const c = await items(payload);
  const now = Date.now();
  const live = { acct: acctId, kind: "booking", deleted: { $ne: true } };

  // 1. The booking with this confirmation code (saved by calendar sync or an earlier email).
  let b: Doc | null = p.code ? await c.findOne({ ...live, ref: p.code }) : null;
  // 2. An Airbnb booking with the same dates (synced before codes were saved).
  if (!b && p.start && p.end) {
    const same: Doc[] = (await c.find({ ...live, start: p.start, end: p.end }).toArray()).filter((x: Doc) => x.status !== "blocked" && (!x.ref || x.ref === p.code) && (!opts.listingId || x.listingId === opts.listingId));
    const airbnb = same.filter((x) => x.source === "Airbnb");
    b = airbnb.length === 1 ? airbnb[0] : same.length === 1 ? same[0] : null;
  }

  if (p.kind === "request") {
    await notify(payload, acctId, {
      to: "bookings", link: "bookings",
      title: `Airbnb booking request${p.guestName ? `: ${p.guestName}` : ""}`,
      text: [p.start && p.end ? `${p.start} to ${p.end}` : "", p.adults ? plural(p.adults + p.children, "guest") : "", p.potentialPayout || p.payout ? `you'd earn about ${inr(p.potentialPayout || p.payout)}` : ""].filter(Boolean).join(" · ") || "Open Airbnb to accept or decline.",
    });
    return { result: "request", note: "Booking request: accept or decline it on Airbnb", bookingId: b ? String(b._id) : undefined };
  }

  if (!opts.trusted) return { result: "review", note: "Couldn't confirm this email really came from Airbnb. Check it, then apply it." };

  if (b) {
    const { set, filled } = mailUpdate(b, p);
    if (!Object.keys(set).length) {
      const note = p.kind === "changed" ? "Airbnb changed this booking: calendar sync brings in new dates" : "Nothing new in this email";
      return { result: "ignored", note, bookingId: String(b._id) };
    }
    await c.updateOne({ _id: b._id }, { $set: { ...set, mailFilled: filled, updatedAt: now } });
    const who = String(set.guestName ?? b.guestName ?? "") || "Guest";
    if (set.status === "cancelled") {
      await notify(payload, acctId, { to: "bookings", link: `booking/${b._id}`, title: `Cancelled on Airbnb: ${who}`, text: `${b.start} to ${b.end}${p.code ? ` · ${p.code}` : ""}` });
      return { result: "cancelled", note: "Marked as cancelled", bookingId: String(b._id) };
    }
    const bits = [set.adults || set.children ? plural(Number(set.adults ?? b.adults ?? 0) + Number(set.children ?? b.children ?? 0), "guest") : "", set.payout ? `payout ${inr(Number(set.payout))}` : "", set.start ? `now ${set.start} to ${set.end}` : ""].filter(Boolean);
    await notify(payload, acctId, { to: "bookings", link: `booking/${b._id}`, title: `${p.kind === "changed" ? "Changed on Airbnb" : "Airbnb details added"}: ${who}`, text: bits.join(" · ") || "Guest and payout details filled in." });
    return { result: "updated", note: `Filled in: ${Object.keys(set).filter((k) => k !== "ref").join(", ") || "confirmation code"}`, bookingId: String(b._id) };
  }

  if (p.kind === "cancelled") return { result: "ignored", note: "No booking with this confirmation code" };
  // Only a confirmation adds a booking; an update or reminder for one we don't have waits for calendar sync.
  if (p.kind !== "confirmed") return { result: "ignored", note: "No booking with this confirmation code yet" };
  if (!(p.start && p.end && p.end > p.start)) return { result: "review", note: "Couldn't read the dates from this email" };

  // A new booking: which listing? The one the host picked; the one with Airbnb's listing number (in its calendar link, or
  // remembered from before); one whose name is in the email; or the only Airbnb-linked one.
  let listingId = opts.listingId;
  if (!listingId) {
    const listings: Doc[] = await c.find({ acct: acctId, kind: "listing", deleted: { $ne: true }, archived: { $ne: true } }).toArray();
    const feeds = (l: Doc) => (Array.isArray(l.ical) ? l.ical : []).map((f: Doc) => String(f?.url ?? "") + " " + String(f?.source ?? ""));
    const byRoom = p.roomId ? listings.filter((l) => l.airbnbRoomId === p.roomId || feeds(l).some((u) => new RegExp(`\\b${p.roomId}\\b`).test(u))) : [];
    const text = (opts.text ?? "").toLowerCase();
    const named = listings.filter((l) => String(l.name ?? "").length >= 4 && text.includes(String(l.name).toLowerCase()));
    const airbnbLinked = listings.filter((l) => feeds(l).some((u) => /airbnb/i.test(u)));
    const pick = byRoom.length === 1 ? byRoom : named.length === 1 ? named : airbnbLinked.length === 1 ? airbnbLinked : listings.length === 1 ? listings : [];
    if (pick.length !== 1) return { result: "review", note: "Pick which listing this booking is for" };
    listingId = String(pick[0]._id);
  }
  const { set, filled } = mailUpdate({}, p);
  const _id = rid();
  await c.insertOne({
    _id, acct: acctId, kind: "booking", listingId, start: p.start, end: p.end, status: "confirmed", source: "Airbnb", ...set, ...(p.code ? { ref: p.code } : {}),
    mailFilled: filled, ...(checkin ? { checkinCode: rid(8) } : {}), createdAt: now, updatedAt: now, by: "email",
  });
  await notify(payload, acctId, {
    to: "bookings", link: `booking/${_id}`, title: `New Airbnb booking: ${p.guestName || "Guest"}`,
    text: [`${p.start} to ${p.end}`, p.adults ? plural(p.adults + p.children, "guest") : "", p.payout ? `payout ${inr(p.payout)}` : ""].filter(Boolean).join(" · "),
  });
  return { result: "created", note: "New booking added", bookingId: _id };
}

/** The whole email as the Worker received it (base64 of the raw MIME message): sender, subject, text, HTML, date. */
export async function readRawMail(rawB64: string) {
  if (rawB64.length > 8_000_000) throw new HostBookError("Email too large", 413);
  const mod = await import("postal-mime");
  const PostalMime = (mod as unknown as { default: { parse: (b: Uint8Array) => Promise<Doc> } }).default;
  const mail = await PostalMime.parse(new Uint8Array(Buffer.from(rawB64, "base64")));
  return { from: String(mail.from?.address ?? ""), subject: String(mail.subject ?? ""), text: String(mail.text ?? ""), html: String(mail.html ?? ""), date: String(mail.date ?? "") };
}

/** An email arrived for b-<token>@in.pandoratemplates.com (from the Cloudflare Email Worker). */
export async function receiveMail(payload: Payload, m: MailIn) {
  const token = tokenFromAddress(m.to);
  if (!token) return { ok: false, reason: "address" };
  const c = await items(payload);
  const box: Doc | null = await c.findOne({ _id: `mailbox:${token}` });
  if (!box) return { ok: false, reason: "unknown address" };
  const acctId = String(box.acct);
  const acct = await payload.findByID({ collection: "hostbook-accounts" as never, id: acctId, depth: 0, overrideAccess: true }).catch(() => null) as Doc | null;
  if (!acct) return { ok: false, reason: "no account" };
  const access = await accessOf(payload, acct);
  const now = Date.now();
  const p = parseMail(m);
  const log = async (r: Applied, extra: Doc = {}) => {
    await c.insertOne({
      _id: rid(), acct: acctId, kind: "maillog", at: now, subject: String(m.subject ?? "").slice(0, 160), from: String(m.from ?? "").slice(0, 120),
      result: r.result, note: r.note, bookingId: r.bookingId ?? "", code: p.code, ...extra,
    });
    return { ok: true, result: r.result };
  };
  await c.updateOne({ _id: `meta:${acctId}` }, { $set: { acct: acctId, kind: "meta", mailLastAt: now } }, { upsert: true });

  if (p.kind === "gmail-confirm") {
    // The link is only kept when Cloudflare checked the email really came from google.com.
    const link = m.dmarcPass ? p.gmailLink : "";
    await c.updateOne({ _id: `meta:${acctId}` }, { $set: { gmailCode: p.gmailCode, gmailLink: link, gmailFor: p.gmailFor, gmailAt: now } });
    await notify(payload, acctId, p.gmailCode
      ? { to: "owner", link: "emails", title: `Gmail forwarding code: ${p.gmailCode}`, text: "Paste it in Gmail → Settings → Forwarding to finish setting up booking emails." }
      : { to: "owner", link: "emails", title: "Confirm Gmail forwarding", text: "Open Booking emails and tap Confirm in Gmail to finish setting up booking emails." });
    return log({ result: "ignored", note: p.gmailCode ? `Gmail forwarding code ${p.gmailCode}` : link ? "Gmail forwarding confirmation link" : "Gmail forwarding email (no code or link found)" });
  }
  if (p.source !== "Airbnb") return log({ result: "ignored", note: "Not an Airbnb booking email" });
  if (access.locked || !access.features.includes("emailImport")) return log({ result: "ignored", note: "Booking emails aren't on your plan" });
  // Every Airbnb booking email (confirmed, request, updated, canceled) carries the HM… code; messages, reminders without one,
  // payouts and reimbursement emails don't.
  if (!p.code) return log({ result: "ignored", note: "Not a booking email (no confirmation code)" });

  const trusted = fromAirbnb(m);
  const r = await apply(payload, acctId, access.features.includes("checkin"), p, { trusted, text: `${m.subject}\n${m.text ?? ""}\n${m.html ?? ""}` });
  return log(r, r.result === "review" ? { parsed: p } : {});
}
