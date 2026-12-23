/**
 * Pandora HostBook ID reading and quick check-in: pure helpers (no browser, no database), covered by tests/hostbook-quick.test.ts.
 * - `readIdText`: name, ID number, gender and age from the text a phone read off an ID photo.
 * - `fillFromId`: puts what was read into a guest form (booking, guest editor, online check-in).
 * - `quickBookings`, `matchGuest`…: which stay and which guest a quick check-in belongs to.
 */
import { addDays, checkId, dayDiff, isDay, isIndian, maskId, verhoeffOk, type Rec } from "./core";

/* ---------- reading an ID ---------- */

export type IdRead = {
  idType: string; idNumber: string; name: string; gender: string; age: number; nationality: string; passportExpiry: string;
  /** The back of a card: it carries an address (and maybe the number), but no name. */
  back: boolean;
};
const NOTHING: IdRead = { idType: "", idNumber: "", name: "", gender: "", age: 0, nationality: "", passportExpiry: "", back: false };

/** Words printed on ID cards that are never a person's name. */
const NOT_A_NAME = /\b(government|govt|india|indian|income|tax|department|permanent|account|number|card|signature|election|commission|elector|identity|driving|licen[cs]e|transport|authority|unique|identification|aadhaar|aadhar|enrol?ment|republic|passport|male|female|dob|birth|date|issue|issued|valid|validity|address|father|mother|husband|blood|group|union|state|download|vid|name|photo|age|sex|gender|year|motor|vehicles?|form|rule|help|www|uidai|proof|citizenship)\b/i;

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_, a, b) => a + b.toUpperCase());

/** A line that looks like a person's name, tidied; "" when it doesn't. */
function asName(line: string): string {
  const s = line.replace(/[^A-Za-z.' ]+/g, " ").replace(/\s+/g, " ").trim();
  if (NOT_A_NAME.test(s)) return "";
  // Specks and Hindi letters come out as stray short bits around the name: drop lone lowercase bits and dots at the ends.
  const words = s.split(" ").filter((w) => /[A-Za-z]/.test(w));
  const junk = (w: string) => /^[a-z]/.test(w) || /^[.']/.test(w);
  while (words.length && junk(words[0])) words.shift();
  while (words.length && junk(words[words.length - 1])) words.pop();
  const out = words.join(" ").replace(/^[.' ]+|[' ]+$/g, "");
  const letters = out.replace(/[^A-Za-z]/g, "");
  if (letters.length < 3 || words.length > 5 || words.some(junk) || !words.some((w) => w.replace(/\W/g, "").length >= 3)) return "";
  // Most of the line has to be the name, or it's a sentence or noise.
  if (letters.length < line.replace(/[\s\d]/g, "").length * 0.6) return "";
  // "RAVI KUMAR" and "Ravi Kumar" are names; "RaVi kUMar" is noise.
  if (words.some((w) => /[a-z][A-Z]/.test(w) && !/^(Mc|Mac|De|Di|La|Le)[A-Z]/.test(w))) return "";
  return titleCase(out);
}

function ageFrom(day: string, today: string) {
  if (!isDay(day) || !isDay(today) || day > today) return 0;
  const age = Number(today.slice(0, 4)) - Number(day.slice(0, 4)) - (today.slice(5) < day.slice(5) ? 1 : 0);
  return age > 0 && age < 120 ? age : 0;
}

const toDigits = (s: string) => s.replace(/[OQD]/g, "0").replace(/[IL|]/g, "1").replace(/Z/g, "2").replace(/S/g, "5").replace(/B/g, "8").replace(/G/g, "6");
const toLetters = (s: string) => s.replace(/0/g, "O").replace(/1/g, "I").replace(/5/g, "S").replace(/8/g, "B").replace(/2/g, "Z").replace(/6/g, "G");

/** Passport check digit (weights 7, 3, 1). */
function mrzDigit(s: string) {
  let n = 0;
  [...s].forEach((c, i) => { n += (c === "<" ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55) * [7, 3, 1][i % 3]; });
  return String(n % 10);
}
const MRZ_COUNTRY: Record<string, string> = {
  IND: "Indian", GBR: "British", USA: "American", CAN: "Canadian", AUS: "Australian", NZL: "New Zealander", FRA: "French", D: "German", DEU: "German", ITA: "Italian", ESP: "Spanish",
  NLD: "Dutch", CHE: "Swiss", RUS: "Russian", ISR: "Israeli", JPN: "Japanese", KOR: "South Korean", CHN: "Chinese", SGP: "Singaporean", MYS: "Malaysian", THA: "Thai", NPL: "Nepali",
  BGD: "Bangladeshi", LKA: "Sri Lankan", BTN: "Bhutanese", ARE: "Emirati", IRL: "Irish", SWE: "Swedish", NOR: "Norwegian", DNK: "Danish", BEL: "Belgian", AUT: "Austrian", ZAF: "South African",
};

/** The two lines of "<<<" at the bottom of a passport's photo page. */
function readMrz(text: string, today: string): IdRead | null {
  const lines = text.toUpperCase().split(/\n/).map((l) => l.replace(/[«‹]/g, "<").replace(/[^A-Z0-9<]/g, ""));
  const TOP = /P[A-Z<][A-Z]{3}[A-Z]+</;
  const nameIn = (top: string | undefined) => {
    if (!top) return "";
    const [last, first = ""] = top.slice(top.search(TOP) + 5).split(/<<+/);
    // The filler "<" is often misread as K, C or L at the end of the line, so those repeats are dropped.
    const words = (x: string) => x.split("<").filter((w) => w.length > 1 && !/^([KCLE])\1*$/.test(w)).join(" ");
    return titleCase([words(first), words(last)].filter(Boolean).join(" "));
  };
  const nation = (code: string) => { const c = toLetters(code).replace(/</g, ""); return MRZ_COUNTRY[c] ?? c; };
  for (let i = 0; i < lines.length; i++) {
    const m = /^([A-Z0-9<]{9})([0-9OQDISBZ<])([A-Z0-9<]{3})([0-9OQDISBZLG]{6})([0-9OQDISBZLG])([MFX<])([0-9OQDISBZLG]{6})([0-9OQDISBZLG])/.exec(lines[i].replace(/^<+/, ""));
    if (!m) continue;
    const check = toDigits(m[2]);
    // Indian numbers are a letter and 7 digits, so letters read among the digits can be put right.
    const tries = [m[1], m[1][0] + toDigits(m[1].slice(1))];
    const no = tries.find((n) => mrzDigit(n) === check);
    const dob = toDigits(m[4]), exp = toDigits(m[7]);
    const yy = Number(dob.slice(0, 2)), nowYy = Number(today.slice(2, 4));
    const born = `${yy > nowYy ? 19 : 20}${dob.slice(0, 2)}-${dob.slice(2, 4)}-${dob.slice(4)}`;
    const till = `20${exp.slice(0, 2)}-${exp.slice(2, 4)}-${exp.slice(4)}`;
    const name = nameIn(lines.slice(Math.max(0, i - 2), i).reverse().find((l) => TOP.test(l)));
    return {
      ...NOTHING, idType: "Passport", idNumber: no ? no.replace(/</g, "") : "", name, gender: m[6] === "M" ? "Male" : m[6] === "F" ? "Female" : "",
      age: mrzDigit(dob) === toDigits(m[5]) ? ageFrom(born, today) : 0, nationality: nation(m[3]), passportExpiry: mrzDigit(exp) === toDigits(m[8]) && isDay(till) ? till : "",
    };
  }
  // Only the name line came out: still worth having.
  const top = lines.find((l) => /^P[A-Z<][A-Z]{3}[A-Z]+<.*<<$/.test(l));
  return top ? { ...NOTHING, idType: "Passport", name: nameIn(top), nationality: nation(top.slice(2, 5)) } : null;
}

/** A 12-digit Aadhaar number with the right check digit. The 16-digit VID printed under it is skipped. */
function aadhaarIn(text: string) {
  for (const line of text.split("\n")) {
    for (const m of line.matchAll(/(?<!\d[ ]?)(\d{4})[ .-]{0,2}(\d{4})[ .-]{0,2}(\d{4})(?![ ]?\d)/g)) {
      const n = m[1] + m[2] + m[3];
      if (/^[2-9]/.test(n) && verhoeffOk(n)) return n;
    }
  }
  return "";
}

/** The value printed after a label ("Name : RAVI KUMAR"), or on the next line or two under it. */
function afterLabel(lines: string[], label: RegExp, not: RegExp) {
  for (let i = 0; i < lines.length; i++) {
    const m = label.exec(lines[i]);
    if (!m || not.test(lines[i])) continue;
    const same = asName(lines[i].slice(m.index + m[0].length).replace(/^[\s:;.\-=]+/, ""));
    if (same) return same;
    for (const next of lines.slice(i + 1, i + 3)) { if (not.test(next)) break; const n = asName(next); if (n) return n; }
  }
  return "";
}
const RELATIVE = /father|mother|husband|wife|guardian|relation|s\s*\/\s*[od]|d\s*\/\s*o|w\s*\/\s*o|[sdw]\/[sdw]/i;

/**
 * Details from the text read off a photo of an Indian ID or any passport. Only what it's fairly sure about is filled
 * in: a number has to pass the same check as the guest form. The host sees and can correct everything before saving.
 */
export function readIdText(text: string, today: string): IdRead {
  const lines = String(text ?? "").split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const all = lines.join("\n");
  const passport = readMrz(all, today);
  if (passport) return passport;
  const out: IdRead = { ...NOTHING };
  const upper = all.toUpperCase();
  const ok = (type: string, n: string) => { const r = checkId(type, n); return r.error ? "" : r.value; };

  // Every word that could be a number of `shape` (L letter, D digit), with look-alike characters put right.
  const shaped = (letters: number, digits: number, tail = 0) => {
    const len = letters + digits + tail;
    for (const w of upper.match(new RegExp(`\\b[A-Z0-9]{${len}}\\b`, "g")) ?? []) {
      const v = toLetters(w.slice(0, letters)) + toDigits(w.slice(letters, letters + digits)) + toLetters(w.slice(letters + digits));
      // At least some digits have to be real ones, so a word like "GOVERNMENT" can't turn into a number.
      if (new RegExp(`^[A-Z]{${letters}}\\d{${digits}}[A-Z]{${tail}}$`).test(v) && (w.match(/\d/g) ?? []).length >= digits - 2) return v;
    }
    return "";
  };

  if (/INCOME\s*TAX|PERMANENT\s*ACCOUNT/.test(upper)) { out.idType = "PAN"; out.idNumber = ok("PAN", shaped(5, 4, 1)); }
  else if (/ELECTION\s*COMMISSION|ELECTOR/.test(upper)) { out.idType = "Voter ID"; out.idNumber = ok("Voter ID", shaped(3, 7)); }
  else if (/DRIVING\s*LICEN|LICENCE\s*(NO|TO)|\bDL\s*NO/.test(upper)) {
    out.idType = "Driving licence";
    const m = /\b([A-Z]{2})[\s-]?(\d{2})[\s/-]{0,2}((?:19|20)\d{2})[\s/-]?(\d{7})\b/.exec(upper) ?? /\b([A-Z]{2})[\s-]?(\d{2})[\s/-]{0,2}([A-Z]?)[\s/-]?(\d{9,13})\b/.exec(upper);
    if (m) out.idNumber = ok("Driving licence", m.slice(1).join(""));
  } else if (aadhaarIn(all) || /AADHA+R|UIDAI|UNIQUE\s*IDENTIFICATION|(XXXX\s*){2}\d{4}/.test(upper)) {
    out.idType = "Aadhaar";
    // A masked Aadhaar (XXXX XXXX 1234) has no full number to read.
    out.idNumber = ok("Aadhaar", aadhaarIn(all));
  } else if (/REPUBLIC\s*OF\s*INDIA|PASSPORT/.test(upper)) { out.idType = "Passport"; out.idNumber = ok("Passport", shaped(1, 7)); }
  else {
    const pan = shaped(5, 4, 1);
    if (pan) { out.idType = "PAN"; out.idNumber = pan; }
  }

  const g = /\b(FEMALE|MALE|TRANSGENDER)\b/.exec(upper)?.[1] ?? /\b(?:SEX|GENDER)\s*[:/]?\s*([MF])\b/.exec(upper)?.[1];
  if (g) out.gender = g[0] === "F" ? "Female" : g[0] === "M" ? "Male" : "Other";

  // Date of birth: the line that says so. Other dates (issued, valid till) are ignored.
  const isBirth = (l: string) => /\bD\.?O\.?B\b|BIRTH|\bYOB\b/i.test(l);
  const birthAt = lines.findIndex(isBirth);
  if (birthAt >= 0) {
    for (const l of lines.slice(birthAt, birthAt + 3)) {
      const rest = l.replace(/^.*?(D\.?O\.?B\b|BIRTH|YOB\b)/i, "");
      const d = /(\d{2})\s*[/.-]\s*(\d{2})\s*[/.-]\s*((?:19|20)\d{2})/.exec(rest);
      const y = d ? null : /\b((?:19|20)\d{2})\b/.exec(rest);
      const day = d ? `${d[3]}-${d[2]}-${d[1]}` : y ? `${y[1]}-01-01` : "";
      if (ageFrom(day, today)) { out.age = ageFrom(day, today); break; }
    }
  }

  out.back = /\bADDRESS\b/i.test(all) && birthAt < 0 && out.idType === "Aadhaar" && !out.gender;
  if (out.idType && !out.back) {
    out.name = afterLabel(lines, /\bname\b/i, RELATIVE);
    // Aadhaar has no "Name" label: the name is the line just above the date of birth.
    if (!out.name && out.idType === "Aadhaar" && birthAt > 0) for (let i = birthAt - 1; i >= Math.max(0, birthAt - 3) && !out.name; i--) if (!RELATIVE.test(lines[i])) out.name = asName(lines[i]);
    // Older PAN cards print the name first, straight under the heading, then the father's name.
    if (!out.name && out.idType === "PAN") {
      const head = lines.findIndex((l) => /INCOME\s*TAX/i.test(l));
      for (const l of lines.slice(head + 1, head + 4)) { const n = asName(l); if (n) { out.name = n; break; } }
    }
  }
  return out;
}

/** How much was found, to choose between two tries at the same photo. */
export const readScore = (r: IdRead) => (r.idNumber ? 4 : 0) + (r.name ? 3 : 0) + (r.idType ? 1 : 0) + (r.age ? 1 : 0) + (r.gender ? 1 : 0);

/* ---------- which stay, which guest ---------- */

const digits10 = (p: unknown) => { const d = String(p ?? "").replace(/\D/g, "").slice(-10); return d.length === 10 ? d : ""; };
const compact = (s: unknown) => String(s ?? "").replace(/\s/g, "").toUpperCase();
const words = (s: unknown) => String(s ?? "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2);

/** Name given when the host skips it, e.g. "Guest 22 Dec" or "Guest 2, 22 Dec". */
export const quickName = (index: number, day: string) => {
  const mon = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(day.slice(5, 7)) - 1];
  return `Guest ${index > 0 ? `${index + 1}, ` : ""}${Number(day.slice(8))} ${mon}`;
};
export const isQuickName = (name: unknown) => /^Guest (\d+, )?\d{1,2} [A-Z][a-z]{2}$/.test(String(name ?? "").trim());
/** A real name on a booking, not a platform's stand-in ("Reserved") or a skipped one. */
export const realName = (name: unknown) => { const s = String(name ?? "").trim(); return s && !isQuickName(s) && !/^(reserved|airbnb.*|guest|blocked|closed.*|not available)$/i.test(s) ? s : ""; };
/** Could these be the same person? One of them blank, or a name in common ("Ravi" and "Ravi Kumar"). */
export const sameName = (a: unknown, b: unknown) => {
  const x = words(realName(a)), y = words(realName(b));
  return !x.length || !y.length || x.some((w) => y.includes(w));
};
/** Details still to be added to a guest saved in a hurry. */
export const stillNeeds = (g: { name?: unknown; idNumber?: unknown; idMasked?: unknown }) => !realName(g.name) || !(g.idNumber || g.idMasked);

/**
 * What an ID adds to a guest form: only fields that are still empty, so anything typed stays. A saved number the form
 * shows masked (`idMasked`) is kept, with its type, unless the photo is of a different ID.
 */
export function fillFromId(f: Record<string, unknown>, r: IdRead): Record<string, string> {
  const empty = (k: string) => !String(f[k] ?? "").trim() || f[k] === 0;
  const out: Record<string, string> = {};
  if (r.name && !realName(f.name)) out.name = r.name;
  if (r.gender && empty("gender")) out.gender = r.gender;
  if (r.age && empty("age")) out.age = String(r.age);
  if (!empty("idNumber")) return out;
  if (!r.idNumber) {
    if (r.idType && !f.idMasked) out.idType = r.idType;
    return out;
  }
  if (f.idMasked !== maskId(r.idNumber)) { out.idType = r.idType; out.idNumber = r.idNumber; }
  // Forms start on "Indian", so a passport from elsewhere may change that, but not a country the person typed.
  if (r.nationality && isIndian(f.nationality)) out.nationality = r.nationality;
  else if (empty("nationality") && r.idType !== "Passport") out.nationality = "Indian";
  if (r.idType === "Passport" && !isIndian(out.nationality ?? f.nationality)) {
    if (empty("passport") && f.passportMasked !== maskId(r.idNumber)) out.passport = r.idNumber;
    if (r.passportExpiry && empty("passportExpiry")) out.passportExpiry = r.passportExpiry;
  }
  return out;
}

type Form = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- form values
/** `f` with the photo's details filled in. What `photo` changed is kept in `_fills`, so `undoFill` can take it back. */
export function applyId(f: Form, r: IdRead, photo: string): Form {
  const got = fillFromId(f, r);
  return { ...f, ...got, _fills: { ...f._fills, [photo]: { got, was: Object.fromEntries(Object.keys(got).map((k) => [k, f[k]])) } } };
}
/** `f` without what `photo` filled in (it was removed or replaced), except what has been edited since. */
export function undoFill(f: Form, photo: string): Form {
  const { [photo]: fill, ...rest } = f._fills ?? {};
  if (!fill) return f;
  return { ...f, ...Object.fromEntries(Object.entries(fill.was).filter(([k]) => f[k] === fill.got[k])), _fills: rest };
}

const guestIdsOf = (b: Rec): string[] => (b.guestIds?.length ? b.guestIds : b.guestId ? [b.guestId] : []);

/**
 * Stays a quick check-in can go to: here now, or arriving by tomorrow, today's arrivals first. `suggested` is one that
 * arrived yesterday or today and has no ID on file yet (yesterday, because guests also turn up after midnight). One
 * already saved here without an ID isn't suggested again, or the next guest at the door would be added to it.
 */
export function quickBookings(bookings: Rec[], guest: (id: string) => Rec | undefined, today: string) {
  const list = bookings
    .filter((b) => b.status !== "cancelled" && b.status !== "blocked" && isDay(b.start) && isDay(b.end) && b.start <= addDays(today, 1) && b.end > today)
    .sort((a, b) => Math.abs(dayDiff(today, a.start)) - Math.abs(dayDiff(today, b.start)) || b.start.localeCompare(a.start));
  const hasId = (b: Rec) => guestIdsOf(b).some((id) => guest(id)?.idPhotos?.length || guest(id)?.needsDetails);
  const suggested = list.find((b) => b.start <= today && b.start >= addDays(today, -1) && !hasId(b) && b.checkinStatus !== "approved");
  return { list, suggested: suggested ?? null };
}

/**
 * The guest already on file that an ID belongs to, so nobody is added twice: the same ID number, then (main guest only)
 * the same phone, then the person the booking is under if they have no ID yet. A different name means a different
 * person: families often share one phone.
 */
export function matchGuest(p: { name: string; idNumber: string; phone: string }, guests: Rec[], booking: Rec | null, main: boolean, taken: Set<string>): Rec | null {
  const free = guests.filter((g) => !taken.has(g.id));
  const no = compact(p.idNumber);
  if (no) { const g = free.find((x) => compact(x.idNumber) === no); if (g) return g; }
  const d = main ? digits10(p.phone) : "";
  if (d) { const g = free.find((x) => (digits10(x.phone) === d || digits10(x.phone2) === d) && sameName(x.name, p.name)); if (g) return g; }
  const waiting = booking ? guestIdsOf(booking).map((id) => free.find((g) => g.id === id)).filter((g): g is Rec => Boolean(g && !g.idPhotos?.length)) : [];
  // Someone else only takes the place of a guest on the booking when the names clearly match.
  return waiting.find((g) => realName(p.name) && realName(g.name) && sameName(g.name, p.name)) ?? (main ? waiting.find((g) => sameName(g.name, p.name)) ?? null : null);
}
