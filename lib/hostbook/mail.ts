/**
 * HostBook booking emails: hosts forward Airbnb's emails to their own private address
 * (b-<token>@in.pandoratemplates.com) and HostBook fills in the booking: guest name, guest count, price, fees, payout.
 *
 * Pure (no database), so it's unit-tested in tests/hostbook-mail.test.ts. Airbnb changes its email layout now and then,
 * so the reader looks for labels ("Check-in", "You earn", "Cleaning fee"…) rather than exact positions, and the
 * confirmation code (HM + 8 letters/digits) is what ties an email to a booking. Anything it isn't sure of is left out.
 */

export const MAIL_DOMAIN = "in.pandoratemplates.com";
export const mailAddress = (token: string) => `b-${token}@${MAIL_DOMAIN}`;
/** "b-k2m9x7q4ab@in.pandoratemplates.com" (or "Name <…>") → "k2m9x7q4ab". */
export function tokenFromAddress(to: unknown): string {
  const m = /\bb-([a-z0-9]{8,32})@/i.exec(String(to ?? ""));
  return m ? m[1].toLowerCase() : "";
}

export type MailIn = {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
  /** Authentication-Results / ARC-Authentication-Results header values, as received. */
  authResults?: string[];
  /** Cloudflare Email Routing's own check (its "mx.cloudflare.net" Authentication-Results line) said dmarc=pass. */
  dmarcPass?: boolean;
  /** When the email was sent (for dates written without a year). */
  date?: string;
};

export type MailKind = "confirmed" | "changed" | "cancelled" | "request" | "gmail-confirm" | "other";

export type ParsedMail = {
  source: "Airbnb" | "Gmail" | "";
  kind: MailKind;
  code: string;
  guestName: string;
  start: string;
  end: string;
  adults: number;
  children: number;
  infants: number;
  gross: number;
  payout: number;
  platformFee: number;
  cleaningFee: number;
  taxes: number;
  /** Gmail forwarding confirmation code, shown to the host so they can finish setting up forwarding. */
  gmailCode: string;
  gmailFor: string;
};

const EMPTY: ParsedMail = {
  source: "", kind: "other", code: "", guestName: "", start: "", end: "", adults: 0, children: 0, infants: 0,
  gross: 0, payout: 0, platformFee: 0, cleaningFee: 0, taxes: 0, gmailCode: "", gmailFor: "",
};

/** Plain text from an HTML email: block tags become line breaks, entities decoded, blank lines collapsed. */
export function htmlToText(html: string): string {
  return String(html ?? "")
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|td|th|li|h[1-6]|table|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#8377;|&#x20b9;/gi, "₹")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

const linesOf = (s: string) => s.split(/\r?\n/).map((l) => l.replace(/[ \t ]+/g, " ").trim()).filter(Boolean);

/** The email's sender domain passed DKIM (checked by our mail server; a forward from Gmail keeps Airbnb's signature). */
export function dkimPassFor(authResults: string[] | undefined, domain: string): boolean {
  const d = domain.replace(/\./g, "\\.");
  const re = new RegExp(`dkim=pass[^;]*header\\.(?:d|i)=@?(?:[\\w-]+\\.)*${d}\\b`, "i");
  return (authResults ?? []).some((h) => re.test(String(h)));
}
/**
 * Really from Airbnb: Cloudflare passed DMARC for the From address and that address is airbnb.com (a Gmail forward keeps
 * Airbnb's DKIM signature, so it still passes), or a DKIM pass for airbnb.com is on record.
 */
export const fromAirbnb = (m: MailIn) => (m.dmarcPass === true && isDomain(fromDomain(m.from), "airbnb.com")) || dkimPassFor(m.authResults, "airbnb.com");
export const fromDomain = (from: string) => (/@([\w.-]+)>?\s*$/.exec(String(from ?? "").trim())?.[1] ?? "").toLowerCase();
const isDomain = (host: string, d: string) => host === d || host.endsWith("." + d);

/* ---------- dates and money ---------- */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MON = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const DATE_RES = [
  new RegExp(`\\b${MON}\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`, "i"), // Dec 12, 2026 / December 12
  new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${MON}(?:,?\\s+(\\d{4}))?`, "i"), // 12 Dec 2026
];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** First date in the text, as YYYY-MM-DD. With no year, the next such date on or after `ref` (allowing 60 days back). */
export function findDate(s: string, ref: Date): string {
  // Whichever format comes first in the text.
  const hits = DATE_RES.map((re, k) => ({ k, m: re.exec(s) })).filter((h): h is { k: number; m: RegExpExecArray } => !!h.m).sort((a, b) => a.m.index - b.m.index);
  for (const { k, m } of hits) {
    const [mon, day, year] = k === 0 ? [m[1], m[2], m[3]] : [m[2], m[1], m[3]];
    const mi = MONTHS.indexOf(mon.toLowerCase().slice(0, 3));
    const d = Number(day);
    if (mi < 0 || d < 1 || d > 31) continue;
    if (year) return iso(Number(year), mi, d);
    let y = ref.getUTCFullYear();
    if (Date.UTC(y, mi, d) < ref.getTime() - 60 * 864e5) y++;
    return iso(y, mi, d);
  }
  return "";
}

/** "₹8,400.50", "INR 8,400", "-₹1,200", "₹ 8 400" → 8400.5. 0 when there's no amount. */
export function findAmount(s: string): number {
  // Digit groups: 8,400 / 1,00,000 (Indian) / 8 400.
  const m = /(?:₹|rs\.?|inr|\$|€|£)\s*(\d{1,3}(?:[,\s]?\d{2,3})*(?:\.\d{1,2})?)|(\d{1,3}(?:,?\d{2,3})*(?:\.\d{1,2})?)\s*(?:₹|inr)/i.exec(s);
  if (!m) return 0;
  const n = Number((m[1] ?? m[2]).replace(/[,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/**
 * The value next to a label: on the same line after it, or on the following line(s) that `next` accepts (for money:
 * a line that is only an amount, so a section heading like "Host payout" doesn't grab the next item's amount).
 */
function after(lines: string[], label: RegExp, pick: (s: string) => string | number, look = 2, next: (s: string) => boolean = () => true) {
  for (let i = 0; i < lines.length; i++) {
    const m = label.exec(lines[i]);
    if (!m) continue;
    const same = pick(lines[i].slice(m.index + m[0].length));
    if (same) return same;
    for (let j = 1; j <= look && i + j < lines.length; j++) {
      if (!next(lines[i + j])) break;
      const v = pick(lines[i + j]);
      if (v) return v;
    }
  }
  return pick("");
}

/* ---------- reading an email ---------- */

export function parseMail(m: MailIn): ParsedMail {
  const subject = String(m.subject ?? "").replace(/\s+/g, " ").trim();
  const body = m.text && m.text.trim() ? m.text : htmlToText(m.html ?? "");
  const all = `${subject}\n${body}`;
  const lines = linesOf(all);
  const host = fromDomain(m.from);
  const ref = m.date && !Number.isNaN(Date.parse(m.date)) ? new Date(Date.parse(m.date)) : new Date();

  // Gmail's "confirm forwarding" email: show the code to the host.
  if (isDomain(host, "google.com") && /forwarding confirmation/i.test(subject)) {
    const code = /\(#(\d{6,12})\)/.exec(subject)?.[1] ?? /confirmation code:\s*(\d{6,12})/i.exec(body)?.[1] ?? "";
    const forWho = /receive mail from\s+(\S+@\S+)/i.exec(subject)?.[1] ?? /\b([\w.+-]+@gmail\.com)\b/i.exec(body)?.[1] ?? "";
    return { ...EMPTY, source: "Gmail", kind: "gmail-confirm", gmailCode: code, gmailFor: forWho.replace(/[>.,]+$/, "") };
  }

  // Forwarded by hand ("Fwd: Reservation confirmed…") still counts, as long as it's Airbnb's text.
  const looksAirbnb = isDomain(host, "airbnb.com") || /airbnb/i.test(all) || /\bHM[A-Z0-9]{8}\b/.test(all);
  if (!looksAirbnb) return { ...EMPTY };

  const s = subject.replace(/^(fwd?|fw|re):\s*/i, "");
  const kind: MailKind =
    /cancel/i.test(s) ? "cancelled"
      : /(alter|chang|updat|modif)/i.test(s) ? "changed"
        : /(request|inquiry|enquiry|pending|pre-?approv)/i.test(s) ? "request"
          : /(confirm|new booking|booked|reservation for)/i.test(s) ? "confirmed"
            : "other";

  const code = /\b(HM[A-Z0-9]{8})\b/.exec(all)?.[1] ?? "";

  const guestName = (
    /[-–:!]\s*([A-Z][\p{L}'.-]*(?:\s+[A-Z][\p{L}'.-]*){0,3})\s+(?:arrives|is coming|will arrive|has (?:booked|requested|cancel))/u.exec(s)?.[1] ??
    /(?:^|\n)\s*([A-Z][\p{L}'.-]*(?:\s+[A-Z][\p{L}'.-]*){0,3})\s+(?:arrives|is coming|will arrive)\b/u.exec(body)?.[1] ??
    ""
  ).trim();

  const dateOf = (re: RegExp) => after(lines, re, (x) => findDate(x, ref), 3) as string;
  let start = dateOf(/\bcheck[- ]?in\b:?/i);
  let end = dateOf(/\bcheck[- ]?out\b:?/i);
  if (!start || !end) {
    // "Dec 12 – 15, 2026" / "Dec 12 - Dec 15"
    const range = new RegExp(`${MON}\\s+(\\d{1,2})\\s*[–-]\\s*(?:${MON}\\s+)?(\\d{1,2})(?:,?\\s+(\\d{4}))?`, "i").exec(all);
    if (range) {
      const y = range[5] ? `, ${range[5]}` : "";
      start ||= findDate(`${range[1]} ${range[2]}${y}`, ref);
      end ||= findDate(`${range[3] ?? range[1]} ${range[4]}${y}`, ref);
    }
  }
  if (start && end && end <= start) {
    // Checkout written without a year that falls in the next year (Dec 30 → Jan 2).
    const e = new Date(Date.parse(end + "T00:00:00Z"));
    e.setUTCFullYear(e.getUTCFullYear() + 1);
    end = e.toISOString().slice(0, 10);
  }

  const count = (re: RegExp) => { const x = re.exec(all); return x ? Math.min(50, Number(x[1])) : 0; };
  let adults = count(/(\d{1,2})\s+adults?\b/i);
  const children = count(/(\d{1,2})\s+(?:children|child|kids?)\b/i);
  const infants = count(/(\d{1,2})\s+infants?\b/i);
  if (!adults) adults = count(/(\d{1,2})\s+guests?\b/i);

  // Labels most specific first; the first one with an amount wins.
  const justAmount = (l: string) => /^[-–−]?\s*(?:₹|rs\.?|inr|\$|€|£)?\s*\d[\d,\s]*(?:\.\d{1,2})?\s*(?:₹|inr)?$/i.test(l);
  const money = (...res: RegExp[]) => {
    for (const re of res) {
      const v = Math.abs(Number(after(lines, re, findAmount, 1, justAmount)) || 0);
      if (v) return v;
    }
    return 0;
  };
  const payout = money(/\b(you earn|you'll earn|you will earn|total payout|your payout)\b/i, /\bhost payout\b/i, /\bpayout\b/i);
  const gross = money(/\btotal \([a-z]{3}\)/i, /\b(guest total|total paid|total guest paid)\b/i, /\bguest paid\b/i);
  const cleaningFee = money(/\bcleaning fee\b/i);
  const platformFee = money(/\bhost service fee\b/i, /\bairbnb service fee\b/i);
  const taxes = money(/\b(occupancy tax(?:es)?|taxes)\b/i);

  return { ...EMPTY, source: "Airbnb", kind, code, guestName, start, end, adults, children, infants, gross, payout, platformFee, cleaningFee, taxes };
}

/** Booking fields an email can fill, in the names the booking record uses. */
export const MAIL_FIELDS = ["guestName", "adults", "children", "gross", "payout", "platformFee", "cleaningFee", "taxes"] as const;
export type MailField = (typeof MAIL_FIELDS)[number];

/**
 * What to change on a booking. A field is filled when it's empty, or still holds the value the last email put there
 * (so an email never overwrites something the host typed in themselves). Dates follow Airbnb on a "changed" email.
 */
export function mailUpdate(booking: Record<string, unknown>, p: ParsedMail): { set: Record<string, unknown>; filled: Record<string, unknown> } {
  const prev = (booking.mailFilled ?? {}) as Record<string, unknown>;
  const set: Record<string, unknown> = {};
  const filled: Record<string, unknown> = { ...prev };
  const val: Record<MailField, string | number> = {
    guestName: p.guestName, adults: p.adults, children: p.children + p.infants, gross: p.gross, payout: p.payout,
    platformFee: p.platformFee, cleaningFee: p.cleaningFee, taxes: p.taxes,
  };
  for (const f of MAIL_FIELDS) {
    const v = val[f];
    if (!v) continue;
    const cur = booking[f];
    const empty = cur === undefined || cur === null || cur === "" || cur === 0 || (f === "guestName" && /^(reserved|airbnb|guest)$/i.test(String(cur)));
    if (empty || (f in prev && prev[f] === cur)) {
      if (cur !== v) set[f] = v;
      filled[f] = v;
    }
  }
  if (p.kind === "changed" && p.start && p.end && p.end > p.start && (booking.start !== p.start || booking.end !== p.end)) {
    set.start = p.start;
    set.end = p.end;
  }
  if (p.kind === "cancelled" && booking.status !== "cancelled") set.status = "cancelled";
  if (p.code && booking.ref !== p.code) set.ref = p.code;
  return { set, filled };
}

/** Airbnb's iCal description has "Reservation URL: https://www.airbnb.com/hosting/reservations/details/HMABC12345". */
export const icalCode = (description: string) => /\b(HM[A-Z0-9]{8})\b/.exec(String(description ?? ""))?.[1] ?? "";
