/**
 * Photo book rules with no database: what a saved book may contain, and who may download it.
 * The pages themselves are laid out and drawn in the couple's browser (public/photos/book.js), so a full-size
 * print file never goes through our server.
 */
export const DEFAULT_BOOK_PRICE = 999;
export const BOOK_SIZES = ["sq12", "sq8", "a4"] as const;
export const BOOK_STYLES = ["ivory", "white", "wine"] as const;
export const MAX_BOOK_PAGES = 120;
const PAGE_TYPES = ["cover", "chapter", "photos", "end"] as const;
const LAYOUTS = ["cover", "coverfull", "chapter", "end", "full", "frame", "duo", "stack", "left", "right", "trio", "row3", "quad", "six"];
const MAX_ON_PAGE = 6;

/** One photo on a page: its id, and where the crop is centred (0–1 across and down). */
export type BookPhoto = [string, number, number];
export type BookPage = { t: (typeof PAGE_TYPES)[number]; l: string; p: BookPhoto[]; c?: string; s?: string };
export type Book = { size: (typeof BOOK_SIZES)[number]; style: (typeof BOOK_STYLES)[number]; pages: BookPage[] };

const text = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const pick = <T extends string>(list: readonly T[], v: unknown): T => (list.includes(v as T) ? (v as T) : list[0]);
const unit = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000 : 0.5);

/** The book as the dashboard sent it, with anything unexpected dropped. Null when there is no book in it. */
export function cleanBook(raw: unknown): Book | null {
  const b = raw as { size?: unknown; style?: unknown; pages?: unknown } | null;
  if (!b || typeof b !== "object" || !Array.isArray(b.pages)) return null;
  const pages = b.pages.slice(0, MAX_BOOK_PAGES).flatMap((x): BookPage[] => {
    if (!x || typeof x !== "object" || !PAGE_TYPES.includes(x.t) || !LAYOUTS.includes(x.l)) return [];
    const p = (Array.isArray(x.p) ? x.p : []).slice(0, MAX_ON_PAGE)
      .filter((q: unknown): q is unknown[] => Array.isArray(q) && typeof q[0] === "string" && /^[a-z0-9]{1,40}$/i.test(q[0]))
      .map((q: unknown[]): BookPhoto => [q[0] as string, unit(q[1]), unit(q[2])]);
    const c = text(x.c, 160), s = text(x.s, 160);
    return [{ t: x.t, l: x.l, p, ...(c ? { c } : {}), ...(s ? { s } : {}) }];
  });
  return pages.length ? { size: pick(BOOK_SIZES, b.size), style: pick(BOOK_STYLES, b.style), pages } : null;
}

/** May this couple download the print file: their plan includes it, or they bought the book on its own. */
export const bookUnlocked = (g: { bookPaidAt?: string | null; paymentStatus?: string | null }, plan: { book: boolean }) =>
  Boolean(g.bookPaidAt) || (plan.book && g.paymentStatus === "paid");
