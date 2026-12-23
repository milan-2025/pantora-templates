/**
 * Automatic WhatsApp messages for the wedding planner, sent by Meta's WhatsApp Cloud API from Pandora's business number:
 * invitations with one-tap RSVP buttons, reminders, stay details, updates and thank-yous. Pure rules, shared by the
 * server and the tests. Until it is switched on in the admin, couples only see that it is coming soon.
 */
import { createHmac, timingSafeEqual } from "crypto";

export const WA_MODES = ["soon", "test", "on"] as const;
export type WaMode = (typeof WA_MODES)[number];
export type WaPack = { id: string; credits: number; price: number };
export type WaConfig = { mode: WaMode; testers: string[]; packs: WaPack[] };
/** Suggested prices, changed in Admin → WhatsApp messages. One credit is one message to one number. */
export const DEFAULT_PACKS: WaPack[] = [{ id: "s", credits: 500, price: 999 }, { id: "m", credits: 1500, price: 2499 }, { id: "l", credits: 4000, price: 4999 }];

export function cleanWaConfig(g: unknown): WaConfig {
  const r = (g && typeof g === "object" ? g : {}) as Record<string, unknown>;
  const packs = (Array.isArray(r.packs) ? r.packs : []).map((p, i) => ({ id: `p${i + 1}`, credits: Math.round(Number(p?.credits)), price: Math.round(Number(p?.price)) })).filter((p) => p.credits > 0 && p.price > 0);
  return {
    mode: (WA_MODES as readonly string[]).includes(String(r.mode)) ? (r.mode as WaMode) : "soon",
    testers: String(r.testers ?? "").toLowerCase().split(/[\s,;]+/).filter((x) => x.includes("@")),
    packs: packs.length ? packs : DEFAULT_PACKS,
  };
}
/** May this planner send? Everyone once it is on; only the listed testers while it is being tried out. */
export const waOpen = (c: WaConfig, ownerEmail: unknown) => c.mode === "on" || (c.mode === "test" && c.testers.includes(String(ownerEmail ?? "").trim().toLowerCase()));

/* ---------- the approved messages ---------- */
export type WaLang = "en" | "hi";
export type WaKind = "invite" | "remind" | "stay" | "update" | "thanks";
type Tpl = { name: string; label: string; hint: string; category: "MARKETING" | "UTILITY"; params: string[]; body: Record<WaLang, string>; buttons?: Record<WaLang, [string, string]>; sample: string[] };
/**
 * Meta approves the exact wording of each of these once (npm run wa-templates sends them for approval). Change a body
 * and it has to be approved again under a new name, so bump the number at the end of `name`.
 */
export const TEMPLATES: Record<WaKind, Tpl> = {
  invite: {
    name: "pandora_wedding_invite_1", label: "Invitation", hint: "Guests who haven't been invited yet. They answer with one tap.", category: "MARKETING",
    params: ["name", "couple", "date", "city", "link"],
    body: {
      en: "Namaste {{1}} 🙏\n\nWith the blessings of our families, *{{2}}* are getting married on {{3}} in {{4}}. We would love to have you with us.\n\n💌 Your invitation: {{5}}\n\nCan you make it? Tap a button to let the family know.",
      hi: "नमस्ते {{1}} 🙏\n\nपरिवार के आशीर्वाद से *{{2}}* का विवाह {{3}} को {{4}} में है। आप ज़रूर आइए।\n\n💌 आपका निमंत्रण: {{5}}\n\nक्या आप आ पाएँगे? बटन दबाकर परिवार को बताइए।",
    },
    buttons: { en: ["Yes we are coming", "Sorry cannot come"], hi: ["हाँ हम आ रहे हैं", "माफ़ कीजिए नहीं आ पाएँगे"] },
    sample: ["Sharma Family", "Riya & Kabir", "Sunday, 14 February 2027", "Chandigarh", "https://pandoratemplates.com/i/riya-kabir/sharma"],
  },
  remind: {
    name: "pandora_wedding_reminder_1", label: "RSVP reminder", hint: "Invited, but no answer yet.", category: "MARKETING",
    params: ["name", "couple", "date"],
    body: {
      en: "Namaste {{1}} 🙏\n\nA gentle reminder about the wedding of *{{2}}* on {{3}}. The family is counting plates and rooms, and would love to know if you are coming.\n\nTap a button to reply.",
      hi: "नमस्ते {{1}} 🙏\n\n*{{2}}* के विवाह ({{3}}) के बारे में एक छोटी सी याद। परिवार खाने और कमरों की गिनती कर रहा है। क्या आप आ रहे हैं?\n\nबटन दबाकर बताइए।",
    },
    buttons: { en: ["Yes we are coming", "Sorry cannot come"], hi: ["हाँ हम आ रहे हैं", "माफ़ कीजिए नहीं आ पाएँगे"] },
    sample: ["Sharma Family", "Riya & Kabir", "Sunday, 14 February 2027"],
  },
  stay: {
    name: "pandora_wedding_stay_1", label: "Stay & pickup details", hint: "Guests with a room or a pickup.", category: "UTILITY",
    params: ["name", "couple", "hotel", "checkin", "checkout", "pickup"],
    body: {
      en: "Namaste {{1}} 🙏\n\nYour stay for the wedding of *{{2}}* is arranged.\n\n🏨 {{3}}\n📅 Check-in: {{4}}\n📅 Check-out: {{5}}\n🚗 Pickup: {{6}}\n\nPlease call the family if anything changes.",
      hi: "नमस्ते {{1}} 🙏\n\n*{{2}}* के विवाह के लिए आपके ठहरने का इंतज़ाम हो गया है।\n\n🏨 {{3}}\n📅 चेक-इन: {{4}}\n📅 चेक-आउट: {{5}}\n🚗 पिकअप: {{6}}\n\nकोई बदलाव हो तो परिवार को फ़ोन कीजिए।",
    },
    sample: ["Sharma Family", "Riya & Kabir", "Hotel Mountview, Deluxe room", "13 Feb 2027", "15 Feb 2027", "Chandigarh airport, 10:30 am"],
  },
  update: {
    name: "pandora_wedding_update_1", label: "Update", hint: "A change everyone should know: timing, venue, weather.", category: "UTILITY",
    params: ["name", "couple", "text"],
    body: {
      en: "Namaste {{1}} 🙏\n\nAn update about the wedding of *{{2}}*:\n\n{{3}}\n\nThank you, and see you soon!",
      hi: "नमस्ते {{1}} 🙏\n\n*{{2}}* के विवाह के बारे में ज़रूरी सूचना:\n\n{{3}}\n\nधन्यवाद, जल्द मिलते हैं!",
    },
    sample: ["Sharma Family", "Riya & Kabir", "The sangeet now starts at 7 pm instead of 8 pm."],
  },
  thanks: {
    name: "pandora_wedding_thanks_1", label: "Thank-you", hint: "Guests who came.", category: "MARKETING",
    params: ["name", "couple"],
    body: {
      en: "Dear {{1}} 🙏\n\nThank you for being part of the wedding of *{{2}}*. Your love and blessings made it special.\n\nWith love from both families.",
      hi: "प्रिय {{1}} 🙏\n\n*{{2}}* के विवाह में शामिल होने के लिए दिल से धन्यवाद। आपके प्यार और आशीर्वाद ने इसे ख़ास बना दिया।\n\nदोनों परिवारों की ओर से प्यार।",
    },
    sample: ["Sharma Family", "Riya & Kabir"],
  },
};
export const waKind = (k: unknown): WaKind | null => (typeof k === "string" && Object.prototype.hasOwnProperty.call(TEMPLATES, k) ? (k as WaKind) : null);
/** What Meta is sent once, to approve a message. */
export const templateForApproval = (kind: WaKind, lang: WaLang) => {
  const t = TEMPLATES[kind];
  return {
    name: t.name, language: lang, category: t.category,
    components: [{ type: "BODY", text: t.body[lang], example: { body_text: [t.sample] } }, { type: "FOOTER", text: lang === "hi" ? "संदेश बंद करने के लिए STOP लिखें" : "Reply STOP to get no more messages" }, ...(t.buttons ? [{ type: "BUTTONS", buttons: t.buttons[lang].map((text) => ({ type: "QUICK_REPLY", text })) }] : [])],
  };
};

/** A value for a message: one line, since Meta refuses line breaks, tabs and long gaps inside them. Never empty. */
export const waParam = (v: unknown, max = 200) => String(v ?? "").replace(/[\r\n\t]+/g, " ").replace(/ {2,}/g, " ").trim().slice(0, max) || "-";
export const fillTemplate = (kind: WaKind, lang: WaLang, params: string[]) => TEMPLATES[kind].body[lang].replace(/\{\{(\d+)\}\}/g, (_, n) => params[+n - 1] ?? "-");

/** A number for WhatsApp: digits with the country code. Ten-digit Indian mobiles get 91. "" when it can't be right. */
export function waPhone(raw: unknown): string {
  const s = String(raw ?? "").trim(), plus = s.startsWith("+") || s.startsWith("00");
  let d = s.replace(/\D/g, "");
  if (s.startsWith("00")) d = d.slice(2);
  if (!plus) {
    if (/^0[6-9]\d{9}$/.test(d)) d = d.slice(1);
    if (/^[6-9]\d{9}$/.test(d)) return `91${d}`;
    if (!/^91[6-9]\d{9}$/.test(d)) return "";
    return d;
  }
  if (d.startsWith("91")) return /^91[6-9]\d{9}$/.test(d) ? d : "";
  return /^[1-9]\d{7,14}$/.test(d) ? d : "";
}

/* ---------- the RSVP buttons ---------- */
const sig = (secret: string, s: string) => createHmac("sha256", `${secret}:wa-rsvp`).update(s).digest("base64url").slice(0, 16);
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
/** What a button sends back: which message, yes or no, and a signature so nobody can answer for someone else. */
export const rsvpPayload = (secret: string, sendId: string, yes: boolean) => { const s = `r1.${sendId}.${yes ? "y" : "n"}`; return `${s}.${sig(secret, s)}`; };
export function readRsvp(secret: string, raw: unknown): { send: string; yes: boolean } | null {
  const m = /^(r1\.([\w-]{1,40})\.([yn]))\.([\w-]{16})$/.exec(String(raw ?? ""));
  return m && same(m[4], sig(secret, m[1])) ? { send: m[2], yes: m[3] === "y" } : null;
}

/** The request that sends one message. */
export function sendBody(o: { to: string; kind: WaKind; lang: WaLang; params: string[]; sendId: string; secret: string }) {
  const t = TEMPLATES[o.kind];
  const components: Record<string, unknown>[] = [{ type: "body", parameters: o.params.map((text) => ({ type: "text", text })) }];
  if (t.buttons) [true, false].forEach((yes, i) => components.push({ type: "button", sub_type: "quick_reply", index: String(i), parameters: [{ type: "payload", payload: rsvpPayload(o.secret, o.sendId, yes) }] }));
  return { messaging_product: "whatsapp", recipient_type: "individual", to: o.to, type: "template", template: { name: t.name, language: { code: o.lang }, components } };
}

/* ---------- what Meta tells us ---------- */
export const hookSigned = (appSecret: string, raw: string, header: unknown) => { const h = String(header ?? ""); return h.startsWith("sha256=") && same(h.slice(7), createHmac("sha256", appSecret).update(raw).digest("hex")); };
export type WaEvent = { t: "status"; id: string; status: "sent" | "delivered" | "read" | "failed"; error: string } | { t: "rsvp"; from: string; send: string; yes: boolean } | { t: "stop"; from: string } | { t: "start"; from: string };
const STOP = /^\s*(stop|unsubscribe|band karo|बंद|बंद करो|स्टॉप)\s*[.!]*\s*$/i, START = /^\s*(start|शुरू|स्टार्ट)\s*[.!]*\s*$/i;
/** The parts of a webhook we use. Anything else, including ordinary chat messages, is left alone. */
export function readHook(secret: string, body: unknown, phoneId?: string): WaEvent[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Meta's payload, read field by field
  const out: WaEvent[] = [], b = body as any;
  for (const e of Array.isArray(b?.entry) ? b.entry : []) for (const c of Array.isArray(e?.changes) ? e.changes : []) {
    const v = c?.value;
    if (!v || (phoneId && v.metadata?.phone_number_id && String(v.metadata.phone_number_id) !== phoneId)) continue;
    for (const s of Array.isArray(v.statuses) ? v.statuses : []) if (["sent", "delivered", "read", "failed"].includes(s?.status) && s.id) out.push({ t: "status", id: String(s.id), status: s.status, error: String(s.errors?.[0]?.title ?? s.errors?.[0]?.message ?? "").slice(0, 200) });
    for (const m of Array.isArray(v.messages) ? v.messages : []) {
      const from = String(m?.from ?? "").replace(/\D/g, ""), r = m?.type === "button" ? readRsvp(secret, m.button?.payload) : null, text = m?.type === "text" ? String(m.text?.body ?? "") : "";
      if (!from) continue;
      if (r) out.push({ t: "rsvp", from, ...r });
      else if (STOP.test(text)) out.push({ t: "stop", from });
      else if (START.test(text)) out.push({ t: "start", from });
    }
  }
  return out;
}

/* ---------- who gets what ---------- */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- planner rows are read field by field
type Row = Record<string, any>;
const rows = (s: Row | null | undefined, c: string): Row[] => (Array.isArray(s?.[c]) ? s![c] : []);
const gk = (g: Row) => String(g.group || g.name || "");
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const date = (v: unknown, long = false) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v ?? "")); if (!m) return ""; const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])); return `${long ? `${DAYS[d.getUTCDay()]}, ` : ""}${d.getUTCDate()} ${long ? MON[d.getUTCMonth()] : MON[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`; };
const clock = (v: unknown) => { const m = /^(\d\d?):(\d\d)/.exec(String(v ?? "")); return m ? `${+m[1] % 12 || 12}:${m[2]} ${+m[1] < 12 ? "am" : "pm"}` : ""; };

export type WaTarget = { phone: string; name: string; guests: string[]; params: string[] };
/** One message per phone number: a family that shares a number gets one, addressed to the family. */
export function targets(state: Row | null | undefined, kind: WaKind, o: { linkOf: (family: string) => string; text?: string; side?: string; now?: number }): WaTarget[] {
  const set = (state?.settings ?? {}) as Row, now = o.now ?? Date.now();
  const couple = set.bride || set.groom ? `${set.bride || "Bride"} & ${set.groom || "Groom"}` : "the couple";
  const last = rows(state, "functions").filter((f) => f.active !== "No").map((f) => String(f.date ?? "")).filter(Boolean).sort().pop() || String(set.date ?? "");
  const stays = new Map<string, { hotel: string; in: string; out: string }>(), trips = new Map<string, string>();
  for (const a of rows(state, "roomAlloc")) { const k = String(a.group ?? ""), x = stays.get(k); if (!k) continue; stays.set(k, { hotel: [...new Set([x?.hotel, String(a.hotelType ?? "").replace(" - ", ", ")].filter(Boolean))].join(" + "), in: [x?.in, a.in].filter(Boolean).sort()[0] ?? "", out: [x?.out, a.out].filter(Boolean).sort().pop() ?? "" }); }
  for (const a of rows(state, "transAlloc")) { const k = String(a.group ?? ""); if (k && !trips.has(k) && (a.arrFrom || a.arrDate || a.arrTime)) trips.set(k, [a.arrFrom, date(a.arrDate), clock(a.arrTime)].filter(Boolean).join(", ")); }
  const wants = (g: Row) => {
    if (o.side && g.side !== o.side) return false;
    if (kind === "invite") return g.invited !== "Yes" && g.rsvp !== "Declined";
    if (kind === "remind") return g.invited === "Yes" && g.rsvp !== "Confirmed" && g.rsvp !== "Declined" && !(g.remAt && Date.parse(g.remAt) > now - 3 * 864e5);
    if (kind === "stay") return g.rsvp !== "Declined" && (stays.has(gk(g)) || trips.has(gk(g)));
    if (kind === "thanks") return g.rsvp === "Confirmed" && Boolean(last) && Date.parse(last) < now;
    return g.rsvp !== "Declined" && g.invited === "Yes"; // an update goes to everyone invited
  };
  const by = new Map<string, Row[]>();
  for (const g of rows(state, "guests")) { const p = waPhone(g.phone); if (p && gk(g) && wants(g)) (by.get(p) ?? by.set(p, []).get(p)!).push(g); }
  return [...by].map(([phone, gs]) => {
    const g = gs[0], fam = gs.length > 1 && g.group ? String(g.group) : String(g.name || g.group), st = stays.get(gk(g));
    const v: Record<string, string> = { name: fam, couple, date: date(set.date, true), city: String(set.city ?? ""), link: o.linkOf(gk(g)), hotel: st?.hotel ?? "To be shared", checkin: date(st?.in) || "To be shared", checkout: date(st?.out) || "To be shared", pickup: trips.get(gk(g)) ?? "Not needed", text: o.text ?? "" };
    return { phone, name: fam.slice(0, 80), guests: gs.map((x) => String(x.id)), params: TEMPLATES[kind].params.map((p) => waParam(v[p], p === "text" ? 500 : 200)) };
  });
}
/** What is missing before a message can go out, in words for the couple. "" when it is ready. */
export function notReady(state: Row | null | undefined, kind: WaKind, o: { link: boolean; text?: string }) {
  const s = (state?.settings ?? {}) as Row;
  if (!s.bride || !s.groom) return "Add both your names in Setup first.";
  if ((kind === "invite" || kind === "remind") && !s.date) return "Add your wedding date in Setup first.";
  if (kind === "invite" && !s.city) return "Add the city in Setup first.";
  if (kind === "invite" && !o.link) return "Publish your wedding invite first: the message carries each family's link.";
  if (kind === "update" && String(o.text ?? "").trim().length < 5) return "Write the update first.";
  return "";
}
/** Messages go out only between 9 am and 8 pm in India, so nobody is woken up. */
export const sendingHours = (now = Date.now()) => { const h = new Date(now + 330 * 60_000).getUTCHours(); return h >= 9 && h < 20; };
