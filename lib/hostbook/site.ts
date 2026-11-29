/**
 * HostBook booking websites: every host can switch on a public site at pandoratemplates.com/h/<name> that shows
 * their listings, photos and free dates. Guests send a booking enquiry to the host's WhatsApp (no online payment).
 *
 * This file is pure (no database), so the rules are unit-tested in tests/hostbook-site.test.ts:
 * which addresses are allowed, what a public listing may show (never the exact address, Wi-Fi, money or
 * owner details), which nights are taken, and the WhatsApp message a guest sends.
 */

export const SITE_PATH = "/h";

/** Addresses a host can't take, because they would look like ours or clash with words people expect. */
const RESERVED = new Set([
  "admin", "api", "app", "www", "help", "support", "pandora", "pandoratemplates", "hostbook", "stays", "stay", "booking", "bookings",
  "login", "signup", "account", "settings", "new", "edit", "about", "contact", "terms", "privacy", "refund", "blog",
]);

export const SITE_AMENITIES = [
  "Wi-Fi", "Air conditioning", "Heating", "Kitchen", "Washing machine", "Free parking", "Power backup", "Lift", "TV", "Workspace",
  "Hot water", "Refrigerator", "Microwave", "Balcony", "Garden", "Mountain view", "Pool", "Pets allowed", "Family friendly", "Self check-in",
];

export type SiteSettings = {
  on: boolean;
  title: string;
  tagline: string;
  about: string;
  whatsapp: string;
  heroUrl: string;
  instagram: string;
};

export const EMPTY_SITE: SiteSettings = { on: false, title: "", tagline: "", about: "", whatsapp: "", heroUrl: "", instagram: "" };

/** "Sunny Homes!" → "sunny-homes". Returns an error message instead when it can't be used. */
export function cleanSlug(raw: unknown): { slug: string } | { error: string } {
  const slug = String(raw ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug.length < 3) return { error: "Use at least 3 letters or numbers for your website address" };
  if (slug.length > 40) return { error: "Keep your website address to 40 characters or fewer" };
  if (RESERVED.has(slug)) return { error: `"${slug}" is reserved. Try your business name.` };
  return { slug };
}

/** Only photos uploaded through HostBook (our Cloudinary account, https) are shown on a public page. */
export const isSitePhoto = (u: unknown, cloudName?: string): u is string =>
  typeof u === "string" &&
  u.length < 400 &&
  /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/upload\/[^\s"'<>]+$/.test(u) &&
  (!cloudName || u.startsWith(`https://res.cloudinary.com/${cloudName}/`));

/** An Indian mobile (10 digits) gets +91; anything else must already have its country code. Digits only. */
export function cleanWhatsApp(raw: unknown): string {
  const d = String(raw ?? "").replace(/\D/g, "").replace(/^0+/, "");
  if (/^[6-9]\d{9}$/.test(d)) return "91" + d;
  return d.length >= 11 && d.length <= 15 ? d : "";
}

export function cleanSite(b: Record<string, unknown>, cloudName?: string): SiteSettings {
  const text = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  return {
    on: b.on === true,
    title: text(b.title, 80),
    tagline: text(b.tagline, 140),
    about: String(b.about ?? "").trim().slice(0, 2000),
    whatsapp: cleanWhatsApp(b.whatsapp),
    heroUrl: isSitePhoto(b.heroUrl, cloudName) ? String(b.heroUrl) : "",
    instagram: text(b.instagram, 60).replace(/^@/, "").replace(/[^\w.]/g, ""),
  };
}

/** Photo and video limits for one listing's page (videos need the "videos" plan feature). */
export const MAX_SITE_PHOTOS = 40;
export const MAX_SITE_VIDEOS = 5;
export const MAX_PHOTO_MB = 10;
export const MAX_VIDEO_MB = 100;
export const MAX_ROOMS = 12;
export const MAX_HIGHLIGHTS = 6;

/** A video uploaded through HostBook (our Cloudinary account, https). */
export const isSiteVideo = (u: unknown, cloudName?: string): u is string =>
  typeof u === "string" &&
  u.length < 400 &&
  /^https:\/\/res\.cloudinary\.com\/[\w-]+\/video\/upload\/[^\s"'<>]+$/.test(u) &&
  (!cloudName || u.startsWith(`https://res.cloudinary.com/${cloudName}/`));

/** How the website shows the map pin: moved a few hundred metres with an area circle, the real spot, or no map. */
export type MapMode = "approx" | "exact" | "off";
export const mapModeOf = (v: unknown): MapMode => (v === "exact" || v === "off" ? v : "approx");
export const validGeo = (g: unknown): g is { lat: number; lng: number } => {
  const o = g as { lat?: unknown; lng?: unknown } | null;
  return !!o && typeof o.lat === "number" && typeof o.lng === "number" && Number.isFinite(o.lat) && Number.isFinite(o.lng)
    && Math.abs(o.lat) <= 90 && Math.abs(o.lng) <= 180 && !(o.lat === 0 && o.lng === 0);
};
/** Reads "@30.7,76.8" or "q=30.7,76.8" / "ll=" out of a Google Maps link. Short links (maps.app.goo.gl) can't be read. */
export function geoFromMapUrl(url: unknown): { lat: number; lng: number } | null {
  const m = String(url ?? "").match(/(?:@|[?&](?:q|ll|query|destination)=)(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/);
  if (!m) return null;
  const g = { lat: Number(m[1]), lng: Number(m[2]) };
  return validGeo(g) ? g : null;
}

/** House-rule answers a host can give. Yes/no ones are "yes", "no" or "" (not said). */
export const POLICY_YESNO = [
  { key: "pets", label: "Pets allowed" },
  { key: "smoking", label: "Smoking allowed" },
  { key: "couples", label: "Couples welcome" },
  { key: "families", label: "Families with children welcome" },
  { key: "parties", label: "Parties or events allowed" },
] as const;
export const POLICY_TEXT = [
  { key: "earlyCheckIn", label: "Early check-in", placeholder: "e.g. On request, ₹500" },
  { key: "lateCheckout", label: "Late check-out", placeholder: "e.g. Till 1 PM if free" },
  { key: "idRequired", label: "ID needed at check-in", placeholder: "e.g. Aadhaar or passport for every adult" },
] as const;
export type Policies = Record<(typeof POLICY_YESNO)[number]["key"], "yes" | "no" | ""> & Record<(typeof POLICY_TEXT)[number]["key"], string>;
export function cleanPolicies(v: unknown): Policies {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const { key } of POLICY_YESNO) out[key] = o[key] === "yes" || o[key] === "no" ? (o[key] as string) : "";
  for (const { key } of POLICY_TEXT) out[key] = String(o[key] ?? "").slice(0, 120);
  return out as Policies;
}

export type SiteRoom = { id: string; name: string; description: string };
const roomIdOf = (v: unknown) => (/^[\w-]{1,20}$/.test(String(v ?? "")) ? String(v) : "");
export function cleanRooms(v: unknown): SiteRoom[] {
  return (Array.isArray(v) ? v : [])
    .map((r) => ({ id: roomIdOf(r?.id), name: String(r?.name ?? "").trim().slice(0, 60), description: String(r?.description ?? "").slice(0, 300) }))
    .filter((r) => r.id && r.name)
    .slice(0, MAX_ROOMS);
}
/** Caption and room for each photo/video, keyed by its URL: { [url]: { c: caption, r: room id } }. */
export type MediaInfo = Record<string, { c?: string; r?: string }>;
const infoOf = (media: unknown, url: string) => {
  const m = (media && typeof media === "object" ? (media as MediaInfo)[url] : null) ?? {};
  return { caption: String(m.c ?? "").slice(0, 120), roomId: roomIdOf(m.r) };
};

export type MediaEntry = { url: string; caption: string; roomId: string };

/** The listing fields a guest may see. The exact address, Wi-Fi, guidebook, money and owner details stay private. */
export type PublicListing = {
  id: string;
  name: string;
  city: string;
  area: string;
  headline: string;
  description: string;
  photos: string[];
  /** The same photos with their captions and rooms, for the gallery and photo tour. */
  gallery: MediaEntry[];
  videos: MediaEntry[];
  /** Only when the host groups photos by room. */
  rooms: SiteRoom[];
  highlights: string[];
  price: number;
  priceWeekend: number;
  maxGuests: number;
  bedrooms: number;
  beds: number;
  bedConfig: string;
  bathrooms: number;
  amenities: string[];
  checkIn: string;
  checkOut: string;
  rules: string;
  policies: Policies;
  /** Where the map pin goes. `exact: false` means it was moved and the page draws an area circle. Null = no map. */
  map: { lat: number; lng: number; exact: boolean } | null;
};

const num = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);

export type PublicOpts = {
  /** The plan has the "videos" feature. Without it, saved videos stay saved but aren't shown. */
  videos?: boolean;
  /** Moves the pin for "approx" listings (server-only: it needs the secret). Without it, approx listings get no map. */
  approx?: (id: string, lat: number, lng: number) => { lat: number; lng: number } | null;
};

export function publicListing(l: Record<string, unknown>, cloudName?: string, opts: PublicOpts = {}): PublicListing {
  const str = (v: unknown, n = 300) => String(v ?? "").slice(0, n);
  const id = String(l._id ?? l.id ?? "");
  const photos = (Array.isArray(l.photos) ? l.photos : []).filter((u) => isSitePhoto(u, cloudName)).slice(0, MAX_SITE_PHOTOS) as string[];
  const videos = opts.videos ? ((Array.isArray(l.videos) ? l.videos : []).filter((u) => isSiteVideo(u, cloudName)).slice(0, MAX_SITE_VIDEOS) as string[]) : [];
  const rooms = l.roomsOn === true ? cleanRooms(l.rooms) : [];
  const known = new Set(rooms.map((r) => r.id));
  const withInfo = (url: string): MediaEntry => {
    const i = infoOf(l.media, url);
    return { url, caption: i.caption, roomId: known.has(i.roomId) ? i.roomId : "" };
  };
  const mode = mapModeOf(l.mapMode);
  const g = validGeo(l.geo) ? l.geo : null;
  let map: PublicListing["map"] = null;
  if (g && mode === "exact") map = { lat: Math.round(g.lat * 1e5) / 1e5, lng: Math.round(g.lng * 1e5) / 1e5, exact: true };
  else if (g && mode === "approx") {
    const a = opts.approx?.(id, g.lat, g.lng);
    if (a) map = { lat: a.lat, lng: a.lng, exact: false };
  }
  return {
    id,
    name: str(l.name, 120),
    city: str(l.city, 80),
    area: str(l.area, 120),
    headline: str(l.headline, 200),
    description: str(l.description, 5000),
    photos,
    gallery: photos.map(withInfo),
    videos: videos.map(withInfo),
    rooms,
    highlights: (Array.isArray(l.highlights) ? l.highlights : []).map((h) => String(h ?? "").trim().slice(0, 80)).filter(Boolean).slice(0, MAX_HIGHLIGHTS),
    price: num(l.price),
    priceWeekend: num(l.priceWeekend),
    maxGuests: num(l.maxGuests),
    bedrooms: num(l.bedrooms),
    beds: num(l.beds),
    bedConfig: str(l.bedConfig, 120),
    bathrooms: num(l.bathrooms),
    amenities: (Array.isArray(l.amenities) ? l.amenities : []).map(String).filter((a) => SITE_AMENITIES.includes(a)),
    checkIn: str(l.checkIn, 40),
    checkOut: str(l.checkOut, 40),
    rules: str(l.rules, 5000),
    policies: cleanPolicies(l.policies),
    map,
  };
}

/** Price of a stay: Friday and Saturday nights at the weekend price (when set), the rest at the nightly price. */
export function stayTotal(start: string, end: string, price: number, weekend = 0) {
  const n = nightsBetween(start, end);
  let total = 0, weekendNights = 0;
  for (let i = 0; i < n; i++) {
    const day = new Date(Date.parse(start + "T00:00:00Z") + i * 864e5).getUTCDay();
    const w = weekend > 0 && (day === 5 || day === 6);
    if (w) weekendNights++;
    total += w ? weekend : price;
  }
  return { nights: n, weekendNights, total };
}

/** Whether a listing record belongs on the public site. */
export const showsOnSite = (l: Record<string, unknown>) => l.onSite === true && l.archived !== true && l.deleted !== true;

/** "Sea View 2BHK" + "a1b2" → "sea-view-2bhk--a1b2" (the id after "--" finds it; the name is for people and search). */
export const listingPath = (l: { id: string; name: string }) => {
  const words = l.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${words ? words + "--" : ""}${l.id}`;
};
export const listingIdFromPath = (p: string) => decodeURIComponent(p).split("--").pop() ?? "";

const DAY = 864e5;
const isDay = (s: unknown): s is string => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const dayAdd = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);

/**
 * The nights that are taken for one listing between `from` and `from + days`: every night of a booking that is
 * not cancelled (check-in night included, check-out day free). Only dates leave the server, never who booked.
 */
export function busyNights(bookings: Record<string, unknown>[], listingId: string, from: string, days = 120): string[] {
  const end = dayAdd(from, days);
  const out = new Set<string>();
  for (const b of bookings) {
    if (b.listingId !== listingId || b.status === "cancelled" || b.deleted === true || !isDay(b.start) || !isDay(b.end)) continue;
    for (let d = b.start < from ? from : b.start; d < b.end && d < end; d = dayAdd(d, 1)) out.add(d);
  }
  return [...out].sort();
}

/** True when every night from check-in up to (not including) check-out is free. */
export const datesFree = (busy: string[], start: string, end: string) => {
  if (!isDay(start) || !isDay(end) || end <= start) return false;
  const taken = new Set(busy);
  for (let d = start; d < end; d = dayAdd(d, 1)) if (taken.has(d)) return false;
  return true;
};

export const nightsBetween = (start: string, end: string) => (isDay(start) && isDay(end) && end > start ? Math.round((Date.parse(end) - Date.parse(start)) / DAY) : 0);

const fmt = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** The message a guest sends to the host on WhatsApp. */
export function enquiryText(o: { site: string; listing: string; start?: string; end?: string; guests?: number; name?: string; url?: string }) {
  const n = o.start && o.end ? nightsBetween(o.start, o.end) : 0;
  const lines = [
    `Hi${o.site ? ` ${o.site}` : ""}! I'd like to book ${o.listing}.`,
    n ? `Dates: ${fmt(o.start!)} to ${fmt(o.end!)} (${n} night${n === 1 ? "" : "s"})` : "Dates: flexible, please share what's free",
    o.guests ? `Guests: ${o.guests}` : "",
    o.name ? `Name: ${o.name}` : "",
    o.url ? `(from ${o.url})` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

export const waLink = (number: string, text: string) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
